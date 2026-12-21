import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const tools = [
  "audit_catalog",
  "catalog_example",
  "compile_catalog",
  "inspect_feed",
  "explain_diagnostics",
  "read_catalog_result",
];
async function connect(key, budget = "0", fixture = false) {
  const client = new Client({
    name: "catalog-compiler-test",
    version: "1.0.0",
  });
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: [
        ...(fixture
          ? ["--import", new URL("./test-gateway.mjs", import.meta.url).href]
          : []),
        process.env.CATALOG_MCP_TEST_ENTRY ??
          fileURLToPath(new URL("./server.mjs", import.meta.url)),
      ],
      env: {
        PATH: process.env.PATH,
        RAPIDAPI_KEY: key,
        CATALOG_MAX_CALLS: budget,
      },
      stderr: "inherit",
    }),
  );
  return client;
}
async function call(client, name, args) {
  const answer = await client.callTool({ name, arguments: args });
  assert.ok(!answer.isError, answer.content[0]?.text);
  return JSON.parse(answer.content[0].text);
}
const offline = await connect("");
let example;
try {
  assert.deepEqual(
    (await offline.listTools()).tools.map((tool) => tool.name).sort(),
    [...tools].sort(),
  );
  example = (await call(offline, "catalog_example", {})).example;
  const denied = await offline.callTool({
    name: "compile_catalog",
    arguments: example,
  });
  assert.equal(denied.isError, true);
  assert.match(denied.content[0].text, /RAPIDAPI_KEY/);
  const good = await call(offline, "audit_catalog", example);
  assert.equal(good.ready, true);
  assert.equal(good.requestsSent, 0);
  assert.equal(good.nextCompile.requestFeesUSD, 0.01);
  const problem = structuredClone(example);
  delete problem.source.products[0].image_link;
  const audit = await call(offline, "audit_catalog", problem);
  assert.equal(audit.ready, false);
  assert.ok(audit.targets[0].firstIssues.some((i) => i.field === "image_link"));
  assert.equal(
    (
      await offline.callTool({
        name: "audit_catalog",
        arguments: {
          ...example,
          source: {
            ...example.source,
            products: Array(26).fill(example.source.products[0]),
          },
        },
      })
    ).isError,
    true,
  );
  console.log(
    "PASS MCP six tools, offline audit, limits, missing image and missing key.",
  );
} finally {
  await offline.close();
}
for (const [budget, reason] of [
  ["0", /No paid calls/],
  ["1", /approve/],
  ["-1", /No paid calls/],
]) {
  const restricted = await connect("invalid-offline-fixture", budget);
  try {
    const denied = await restricted.callTool({
      name: "compile_catalog",
      arguments: example,
    });
    assert.equal(denied.isError, true);
    assert.match(denied.content[0].text, reason);
  } finally {
    await restricted.close();
  }
}
console.log("PASS no paid tool without budget and confirmation");
const capped = await connect("offline-budget-fixture", "1", true);
try {
  const args = {
    name: "compile_catalog",
    arguments: { ...example, confirmPaid: true },
  };
  const [a, b] = await Promise.all([
    capped.callTool(args),
    capped.callTool(args),
  ]);
  assert.ok(a.isError && b.isError);
  const messages = [a, b].map((r) => r.content[0].text);
  assert.equal(messages.filter((m) => m.includes("HTTP 429")).length, 1);
  assert.equal(
    messages.filter((m) => m.includes("No paid calls available")).length,
    1,
  );
  const again = await capped.callTool(args);
  assert.match(again.content[0].text, /No paid calls available/);
  console.log(
    "PASS one shared attempt for concurrent calls and no automatic refund after HTTP 429",
  );
} finally {
  await capped.close();
}
if (process.env.CATALOG_MCP_LIVE_TEST === "1") {
  assert.ok(
    process.env.RAPIDAPI_KEY,
    "Set RAPIDAPI_KEY for the optional three-call live test.",
  );
  const live = await connect(process.env.RAPIDAPI_KEY, "3");
  example.confirmPaid = true;
  try {
    const invalid = await live.callTool({
      name: "compile_catalog",
      arguments: { ...example, source: { format: "json" } },
    });
    assert.equal(invalid.isError, true);
    const compiled = await call(live, "compile_catalog", example);
    assert.equal(compiled.targets.length, 3);
    for (const [targetIndex, target] of compiled.targets.entries()) {
      assert.equal(target.valid, 1);
      let offset = 0,
        text = "";
      do {
        const page = await call(live, "read_catalog_result", {
          runId: compiled.runId,
          targetIndex,
          part: "feed",
          offset,
          length: 100,
        });
        text += page.text;
        offset = page.nextOffset;
      } while (offset !== null);
      assert.match(text, /SHIRT-BLUE-M/);
    }
    const badSource = structuredClone(example.source);
    delete badSource.products[0].image_link;
    const inspected = await call(live, "inspect_feed", {
      confirmPaid: true,
      source: badSource,
      target: example.targets[0],
    });
    assert.equal(inspected.targets[0].invalid, 1);
    const issues = await call(live, "read_catalog_result", {
      runId: inspected.runId,
      part: "issues",
    });
    assert.ok(
      JSON.parse(issues.text).some((issue) => issue.field === "image_link"),
    );
    const explained = await call(live, "explain_diagnostics", {
      confirmPaid: true,
      issues: [{ channel: "google", message: "missing price" }],
    });
    const diagnoses = await call(live, "read_catalog_result", {
      runId: explained.runId,
      part: "diagnoses",
    });
    assert.equal(JSON.parse(diagnoses.text)[0].likelyField, "price");
    console.log(
      "PASS three live MCP calls, three channel files, pagination, missing image, diagnostic grouping and cached reads.",
    );
  } finally {
    await live.close();
  }
}

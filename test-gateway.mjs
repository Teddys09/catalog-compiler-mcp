// Injected only in a fixture subprocess, never packaged.
import assert from "node:assert/strict";
let attempts = 0;
globalThis.fetch = async (url, options) => {
  assert.equal(++attempts, 1);
  assert.equal(url, "https://catalog-compiler.p.rapidapi.com/v1/catalog/compile");
  assert.equal(options.headers["X-RapidAPI-Key"], "offline-budget-fixture");
  assert.equal("confirmPaid" in JSON.parse(options.body), false);
  return Response.json({message:"Simulated rate limit"}, {status:429});
};

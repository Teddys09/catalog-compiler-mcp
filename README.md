# Catalog Compiler MCP server

Give a local MCP-compatible AI agent the ability to generate and validate Google Merchant Center, Meta and TikTok product feeds from Shopify, WooCommerce or custom catalog exports. The server uses standard MCP over stdio. It runs on your machine and uses your own RapidAPI application key for live calls.

[Installation guide and example prompts](https://feeds.newbsscraping.com/guides/mcp-product-feeds/) · [Download the MCPB extension](https://github.com/Teddys09/catalog-compiler-mcp/releases/download/v1.1.0/catalog-compiler.mcpb) · [RapidAPI pricing](https://feeds.newbsscraping.com/go/github-pricing)

## Desktop extension 1.1.0

[Direct download](https://feeds.newbsscraping.com/resources/catalog-compiler.mcpb). Use audit_catalog with the example source and targets or up to 25 JSON products for local validation. Paid tools require a key, CATALOG_MAX_CALLS set to 1–100 and confirmPaid=true. Configure the client to approve every paid call. The counter limits attempts per server process, including failed requests. It resets on restart. These controls apply to this local server. The hosted connection uses your RapidAPI plan directly.

## Try the free sample

Open the desktop extension and leave the key blank. Paste this into your agent.

> Get the sample with catalog_example. Remove image_link from a copy of the first product. Use audit_catalog on the modified source and targets. Show the affected SKU and the fix. Stay offline.

The audit should flag the missing image for `SHIRT-BLUE-M` and report zero requests sent. Recheck the original sample to see a passing result.

## Connect a hosted client

RapidAPI also exposes the REST endpoints as hosted MCP tools. Open **MCP configuration** in the signed-in [RapidAPI playground](https://feeds.newbsscraping.com/go/github). For a streamable HTTP client that supports custom headers, use `https://mcp.rapidapi.com`, set `x-api-host` to `catalog-compiler.p.rapidapi.com` and provide your RapidAPI key in the secret `x-api-key` header. The hosted `v1catalogcompile` tool takes the example request and returns all requested feeds. The local tool table below applies to the desktop extension and stdio package.

## Connect a local client

Install the desktop extension in an MCPB-capable application, or add this entry in a stdio client. The command requires Node.js 22+ and Git.

```json
{
  "mcpServers": {
    "catalog-compiler": {
      "command": "npx",
      "args": ["-y", "github:Teddys09/catalog-compiler-mcp#v1.1.0"]
    }
  }
}
```

For clients using a `servers` section, put the same command and arguments there. The two offline tools work immediately. To allow a single paid attempt, set `CATALOG_MAX_CALLS` to `1` and supply `RAPIDAPI_KEY` through your client's secret settings. Restart the server after changing these settings. The desktop extension has corresponding fields for paid attempts and the key. Keep keys out of prompts and shared config files.

Alternatively, clone the repository, run `npm ci --ignore-scripts`, then configure the server command as `node` with the absolute path to `server.mjs`.

| Tool | Behavior | RapidAPI fees |
| --- | --- | --- |
| `catalog_example` | Return a fictional input, batch limits and price | Free, offline |
| `audit_catalog` | Validate 1–25 JSON products up to 100,000 bytes and get SKU-level fixes | Free, offline |
| `compile_catalog` | Generate up to three feeds and return a summary with SKU-level issues | $0.01 per call |
| `inspect_feed` | Check an existing feed for one target | $0.01 per call |
| `explain_diagnostics` | Explain error messages supplied by the caller | $0.01 per call |
| `read_catalog_result` | Read paginated feed text, issues or diagnoses from a previous call | Free, offline |

**Example prompt:** “Use catalog_example. I approve one $0.01 compile_catalog call with confirmPaid=true for Google and Meta. Read the Google TSV using the same run ID. Do not retry.”

One compile request can process up to 250 variants, 1 MB of source data, and three targets. The rate limit is 10 API requests per minute. Rejected requests can count. Live calls send the supplied catalog or diagnostics to the fixed RapidAPI gateway over HTTPS. The MCP server keeps results from the three most recent successful calls in process memory. It never automatically retries a paid call. Generated outputs must be hosted or uploaded by the caller. TikTok requires an eligible account.

## Workflows and samples

See [the example files](examples/README.md), [the n8n workflow](https://feeds.newbsscraping.com/guides/n8n-product-feeds/) and [the free feed preview](https://feeds.newbsscraping.com/preview/) to use the API directly or compare an export with actual outputs.

**Support:** [Catalog Compiler support](https://feeds.newbsscraping.com/support).

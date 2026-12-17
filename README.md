<img src="https://raw.githubusercontent.com/luissalve/luissalve/main/assets/miami.jpg" width="100%" alt="A sound wave merges into the Miami skyline, reflected in the water at night.">

<h1 align="center">Multi-Agent MCP</h1>

<p align="center">
  <strong>A TypeScript pipeline for routing tasks and sharing notes</strong><br>
  <a href="https://luissalve.github.io/multi-agent-mcp/">Try the interactive demo</a> &nbsp;·&nbsp;
  <a href="./src/orchestrator.ts">Orchestrator</a> &nbsp;·&nbsp;
  <a href="./src/mcp-server.ts">MCP server</a> &nbsp;·&nbsp;
  <a href="./tests/">Tests</a>
</p>

A support team asks for a draft reply. Should the writer start immediately or gather context first? The [router](./src/agents/router.ts) picks a route. The [orchestrator](./src/orchestrator.ts) decides which tools to call, and the [writer](./src/agents/writer.ts) reads the resulting notes through the Model Context Protocol (MCP).

## [Follow a request in your browser](https://luissalve.github.io/multi-agent-mcp/)

[![A route map connects the router to a simulated lookup, the MCP notebook and the writer.](./docs/preview.png)](https://luissalve.github.io/multi-agent-mcp/)

1. Choose **Research** and select **Run pipeline**. Click a step to pause and inspect its input, output and saved notes.
2. Change the simulated router reply to `direct — needs research`. Run it again. The leading label wins, so the lookup disappears from the trace.
3. Select **Writer** to compare the prompt with the note the writer received.

The [browser simulation](./docs/route.mjs) runs locally with editable sample replies and fixed drafts. It makes no model calls and opens no MCP connection. [Parity tests](./demo-tests/route-check.mjs) compare the browser parser with TypeScript and replay the tool calls against the repository's MCP server in memory.

## Test locally without an API key

Use Node.js 20 or later and npm.

```sh
git clone https://github.com/luissalve/multi-agent-mcp.git
cd multi-agent-mcp
npm ci
npm test
npm run typecheck
node --import tsx --test demo-tests/route-check.mjs
```

The [offline tests](./tests/) check route selection, tool input validation, the server entry point and text handling. They use a fake model client and an in-memory MCP connection.

- [Router tests](./tests/router.test.ts) cover route selection and the handling of model replies.
- [Server tests](./tests/mcp-server.test.ts) exercise the tools through an MCP client.
- [Entry point tests](./tests/direct-run.test.ts) check when the server should start.
- [Helper tests](./tests/orchestrator.test.ts) check route labels, redaction and text extraction.

<details>
<summary><strong>Save and read a note through MCP</strong></summary>

Run this example in Bash from the repository root. It connects a client to the project's server in memory, so you can try the tools without starting a subprocess or configuring a model.

```sh
node --import tsx --input-type=module <<'JS'
import { Client } from "@modelcontextprotocol/sdk/client/index.js"
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js"
import { buildServer } from "./src/mcp-server.ts"

const [local, remote] = InMemoryTransport.createLinkedPair()
const server = buildServer()
const client = new Client({ name: "notebook", version: "1.0.0" })

await server.connect(remote)
await client.connect(local)
try {
  await client.callTool({
    name: "save_note",
    arguments: { note: "Return window: 30 days." }
  })
  const result = await client.callTool({ name: "list_notes", arguments: {} })
  console.log(result.content[0].text)
} finally {
  await client.close()
  await server.close()
}
JS
```

The client prints `Return window: 30 days.` Each server instance keeps its own list of notes in memory.

</details>

## How a task moves through the system

<img src="./assets/routing.svg" width="100%" alt="The router sends research-heavy tasks through a simulated lookup. Direct and creative tasks skip it. Both paths save a note, which the writer reads before answering.">

- **`research_heavy`** · The [research step](./src/agents/research.ts) asks the model for one query, calls `web_lookup`, then asks the model to summarize the result. The lookup returns simulated text, so the answer has no live web evidence.
- **`direct` and `creative`** · The orchestrator skips the lookup and saves a short note identifying the route. Both paths use the same writer.

The model classifies and writes. TypeScript controls the order of MCP calls. You can inspect the [route parser](./src/lib/pure.ts) separately from the [tool definitions](./src/mcp-server.ts).

### The three tools

| Tool | Behavior |
| --- | --- |
| `web_lookup` | Returns a simulated result for the supplied query. |
| `save_note` | Appends one note to the list for this server instance. |
| `list_notes` | Returns all notes held by this server instance. |

The [input schemas](./src/lib/tool-schemas.ts) trim whitespace and reject empty strings. Queries can contain up to 1,000 characters and notes up to 8,000. The agents currently read tool responses as text without checking the MCP `isError` flag.

## Run the full pipeline

The command-line demo sends the task to the Anthropic API and may incur charges. Use a sample prompt and a model available to your account.

1. Copy [`.env.example`](./.env.example) to `.env`. Set `ANTHROPIC_API_KEY` and choose a supported model ID for `MODEL`. Keep the file local.
2. Run the demo from the repository root.

```sh
npm run demo -- "Draft a short reply confirming a support request."
```

The demo prints the route, the router’s explanation and the final answer. It launches its own MCP server over standard input and output. To run just the server, use `npm run mcp` from the same environment. The standalone server needs no model key.

The current transport is `stdio`. Setting `MCP_TRANSPORT` has no effect. [Architecture notes](./ARCHITECTURE.md) describe a possible remote deployment with HTTP and OAuth.

See the [development plan](./CHANGELOG-PROPOSAL.md) for the proposed changes to error handling and tool selection.

## Related project

[AI Engineering Cookbook](https://github.com/luissalve/ai-engineering-cookbook) includes a smaller MCP server with one validated tool and an evaluation loop you can run offline.

---

[**Luis Monsalve**](https://github.com/luissalve) &nbsp;·&nbsp; [LinkedIn](https://www.linkedin.com/in/luissalve/) &nbsp;·&nbsp; [NovAIFlow](https://novaiflow.com/) &nbsp;·&nbsp; [MIT License](./LICENSE)

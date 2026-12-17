<img src="https://raw.githubusercontent.com/luissalve/luissalve/main/assets/miami.jpg" width="100%" alt="A sound wave merges into the Miami skyline, reflected in the water at night.">

<h1 align="center">Multi-Agent MCP</h1>

<p align="center">
  <strong>A TypeScript pipeline for routing tasks and sharing notes</strong><br>
  <a href="./src/orchestrator.ts">Orchestrator</a> &nbsp;·&nbsp;
  <a href="./src/mcp-server.ts">MCP server</a> &nbsp;·&nbsp;
  <a href="./tests/orchestrator.test.ts">Tests</a>
</p>

A support team asks for a draft reply. Should the writer start immediately or gather context first? The [router](./src/agents/router.ts) picks a route. The [orchestrator](./src/orchestrator.ts) decides which tools to call, and the [writer](./src/agents/writer.ts) reads the resulting notes through the Model Context Protocol (MCP).

## Try it without an API key

Use Node.js 20 or later and npm.

```sh
git clone https://github.com/luissalve/multi-agent-mcp.git
cd multi-agent-mcp
npm install
npm test
npm run typecheck
```

The [eight tests](./tests/orchestrator.test.ts) exercise route selection, text redaction and extraction of text from MCP responses. They run locally without calling a model.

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
  const result = await client.callTool({ name: "list_notes" })
  console.log(result.content[0].text)
} finally {
  await client.close()
  await server.close()
}
JS
```

The client prints `Return window: 30 days.` The note disappears when this Node.js process ends.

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
| `save_note` | Appends one note to a list in server memory. |
| `list_notes` | Returns all notes held by that server process. |

## Run the full pipeline

The demo sends the task to the Anthropic API and may incur charges. Use a sample prompt and a model available to your account.

1. On Linux, macOS or WSL, use a checkout path without spaces. The current server entry point relies on a file URL comparison that fails on native Windows.
2. Copy [`.env.example`](./.env.example) to `.env`. Set `ANTHROPIC_API_KEY` and choose a supported model ID for `MODEL`. Keep the file local.
3. Run the demo from the repository root.

```sh
npm run demo -- "Draft a short reply confirming a support request."
```

The demo prints the route, the router’s explanation and the final answer. It launches its own MCP server over standard input and output. To run just the server, use `npm run mcp` from the same environment. The standalone server needs no model key.

The current transport is `stdio`. Setting `MCP_TRANSPORT` has no effect. [Architecture notes](./ARCHITECTURE.md) describe a possible remote deployment with HTTP and OAuth.

## Related project

[AI Engineering Cookbook](https://github.com/luissalve/ai-engineering-cookbook) includes a smaller MCP server with one validated tool and an evaluation loop you can run offline.

---

[**Luis Monsalve**](https://github.com/luissalve) &nbsp;·&nbsp; [LinkedIn](https://www.linkedin.com/in/luissalve/) &nbsp;·&nbsp; [NovAIFlow](https://novaiflow.com/) &nbsp;·&nbsp; [MIT License](./LICENSE)

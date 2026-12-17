import test from 'node:test';
import assert from 'node:assert/strict';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { parseRouterReply as parseOriginal } from '../src/lib/pure.ts';
import { buildServer } from '../src/mcp-server.ts';
import { examples, makeTrace, parseRouterReply } from '../docs/route.mjs';

test('browser parser matches the TypeScript parser on ambiguous or malformed replies', () => {
  for (const reply of [
    'direct — needs research', 'research-heavy – fact-based', 'Creative, not research',
    'direct— one-step', 'Route: research_heavy - verify', 'ALL CAPS DIRECT',
    'unknown - creative', 'creative -', 'research_heavy', '  ', '2 + 2', '',
  ]) {
    const { route, rationale } = parseRouterReply(reply);
    assert.deepEqual({ route, rationale }, parseOriginal(reply));
  }
});

test('each example matches the tool order and results of a fresh MCP server', async () => {
  for (const [route, example] of Object.entries(examples)) {
    const { steps, route: actualRoute } = makeTrace(example);
    assert.equal(actualRoute, route);
    const calls = steps.filter(step => step.call);
    assert.deepEqual(calls.map(step => step.call.name), route === 'research_heavy'
      ? ['web_lookup', 'save_note', 'list_notes'] : ['save_note', 'list_notes']);
    const [local, remote] = InMemoryTransport.createLinkedPair();
    const server = buildServer();
    const client = new Client({ name: 'browser-check', version: '1' });
    await server.connect(remote);
    await client.connect(local);
    try {
      for (const { call, output } of calls) {
        const result = await client.callTool(call);
        assert.ok(!result.isError);
        assert.equal(output, result.content[0].text);
      }
    } finally {
      await client.close();
      await server.close();
    }
    const note = calls.at(-1).output;
    assert.equal(steps.at(-1).input, `Task: ${example.task}\n\nResearch notes:\n${note}`);
    assert.equal(steps.at(-1).output, example.draft);
    if (route !== 'research_heavy') {
      assert.equal(note, `(${route}) answered from general knowledge; no external lookup needed.`);
    }
  }
});

test('the browser replans a lookup for edited text without treating it as live evidence', () => {
  const { steps } = makeTrace({ task: '  Has the ferry arrived? ', reply: 'research' });
  assert.equal(steps[1].call.arguments.query, 'Has the ferry arrived?');
  assert.match(steps.at(-1).output, /cannot verify/);
  assert.equal(steps[0].input, 'Has the ferry arrived?');
  assert.equal(steps[1].notes.length, 0);
  assert.deepEqual(steps.at(-1).notes, [steps[2].call.arguments.note]);
});

test('edits change the writer prompt and never reuse the previous response or notes', () => {
  const research = makeTrace(examples.research_heavy);
  for (const reply of ['direct', 'creative', '???']) {
    const { steps } = makeTrace({ task: examples.research_heavy.task, reply });
    assert.equal(steps.length, 4);
    assert.deepEqual(steps[0].notes, []);
    assert.equal(steps[1].output, 'saved note #1');
    assert.notDeepEqual(steps.at(-1).notes, research.steps.at(-1).notes);
    assert.notEqual(steps.at(-1).output, research.steps.at(-1).output);
    assert.ok(steps.at(-1).input.includes(examples.research_heavy.task));
  }
});

test('rejects empty, non-text and oversized input before starting', () => {
  for (const invalid of ['', '  ', null, 1, 'x'.repeat(1001)]) {
    assert.throws(() => makeTrace({ task: invalid, reply: 'direct' }), /Task/);
    assert.throws(() => makeTrace({ task: 'Draft', reply: invalid }), /Router reply/);
  }
  assert.equal(makeTrace({ task: 'x'.repeat(1000), reply: 'research' }).steps[1].call.arguments.query.length, 1000);
});

// The browser substitutes editable examples for model calls and makes no network requests.
export const examples = {
  research_heavy: {
    task: 'What is the pickup cutoff at the Miami warehouse today?',
    reply: 'research_heavy — Check the current schedule before replying.',
    query: 'Miami warehouse pickup cutoff today',
    draft: 'I can’t confirm today’s pickup cutoff. Please check with the Miami warehouse before sending a driver.',
  },
  direct: {
    task: 'Confirm that we received a customer’s support request.',
    reply: 'direct — A receipt is enough. No research is needed.',
    draft: 'Thanks for contacting support. We received your request and will follow up in this thread.',
  },
  creative: {
    task: 'Write a headline for an overnight delivery service.',
    reply: 'creative — The customer wants original copy.',
    draft: 'On the road while you sleep. At your door by morning.',
  },
};

// Kept in sync with src/lib/pure.ts by demo-tests/route-check.mjs.
export function parseRouterReply(text) {
  const reply = text.trim();
  const separator = /\s[-–—]|[-–—]\s/.exec(reply);
  const label = separator ? reply.slice(0, separator.index) : reply;
  const rationale = separator ? reply.slice(separator.index + separator[0].length).trim() : '';
  const keyword = /research|creative|direct/.exec(label.toLowerCase().replace(/[^a-z_]/g, ''))?.[0];
  return {
    route: keyword === 'research' ? 'research_heavy' : keyword ?? 'direct',
    rationale: rationale || reply,
    fallback: !keyword,
  };
}

function validate(value, name) {
  if (typeof value !== 'string' || !value.trim()) throw new Error(`${name} cannot be empty.`);
  if (value.trim().length > 1000) throw new Error(`${name} must fit in 1,000 characters.`);
  return value.trim();
}

function writerSample(route, task) {
  if (examples[route].task === task) return examples[route].draft;
  if (route === 'research_heavy') return 'I cannot verify this with the simulated lookup. Please consult a current source before replying.';
  return 'This custom task has no prewritten draft. Review the writer prompt or load an example to see a sample reply.';
}

function tool(name, args, output, notes, detail) {
  return {
    id: name, call: { name, arguments: args }, input: JSON.stringify(args, null, 2),
    output, notes, detail,
  };
}

export function makeTrace(request) {
  const task = validate(request.task, 'Task');
  const reply = validate(request.reply, 'Router reply');
  const { route, rationale, fallback } = parseRouterReply(reply);
  const needsLookup = route === 'research_heavy';
  const steps = [{
    id: 'router', input: task, output: reply, notes: [],
    detail: fallback ? 'Unknown route label. The parser defaults to direct and skips research.'
      : needsLookup ? 'The router selects research. A single lookup runs before the writer gets a note.'
        : 'This route skips the lookup. The orchestrator still records its decision for the writer.',
  }];

  let note;
  if (needsLookup) {
    const sample = examples.research_heavy;
    const query = sample.task === task ? sample.query : task;
    const result = `STUBBED RESULT for "${query}" — wire a search API here to return real snippets.`;
    steps.push(tool('web_lookup', { query }, result, [],
      'The research agent requests context. This lookup returns sample text without contacting a search service.'));
    note = `No verified facts for “${query}”. The lookup returned a placeholder.`;
  } else {
    note = `(${route}) answered from general knowledge; no external lookup needed.`;
  }

  steps.push(tool('save_note', { note }, 'saved note #1', [note],
    'The server appends one note to a fresh in-memory list for this run.'));
  steps.push(tool('list_notes', {}, note, [note],
    'The writer retrieves the full list from the same server. This run has one note.'));
  steps.push({
    id: 'writer', input: `Task: ${task}\n\nResearch notes:\n${note}`,
    output: writerSample(route, task), notes: [note],
    detail: 'The writer receives the task and the saved note. Drafts here use fixed examples.',
  });
  return { route, rationale, steps };
}

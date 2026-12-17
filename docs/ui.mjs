import { examples, makeTrace } from './route.mjs';

const field = id => document.getElementById(id);
const text = (id, value) => { field(id).textContent = value; };
const track = document.querySelector('.track');
const mapNodes = track.querySelectorAll('button');
const exampleButtons = document.querySelectorAll('[data-example]');
const inspection = document.querySelector('.inspection');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let trace;
let index = 0;
let timer;

function stopPlayback() {
  clearTimeout(timer);
  track.classList.remove('running');
}

function showStep(nextIndex) {
  const step = trace.steps[nextIndex];
  if (!step) return;
  index = nextIndex;
  const name = step.call ? step.id : step.id === 'router' ? 'Router' : 'Writer';
  const position = `${index + 1} of ${trace.steps.length}`;
  for (const node of mapNodes) {
    if (node.dataset.node === step.id) node.setAttribute('aria-current', 'step');
    else node.removeAttribute('aria-current');
  }
  field('previous').disabled = index === 0;
  field('next').disabled = index === trace.steps.length - 1;
  text('current', name);
  field('current').classList.toggle('tool', Boolean(step.call));
  text('position', position);
  text('detail', step.detail);
  text('in-label', step.call ? 'Arguments' : step.id === 'writer' ? 'Writer prompt' : 'Task');
  text('out-label', step.call ? 'Tool result' : step.id === 'writer' ? 'Sample output' : 'Router reply');
  text('input', step.input);
  text('output', step.output);
  field('input').classList.toggle('code', Boolean(step.call));
  field('output').classList.toggle('code', step.id === 'router');
  text('notes-count', `Shared notes (${step.notes.length})`);
  text('notes', step.notes[0] ?? 'The notebook stays empty until save_note runs.');
  text('status', `${trace.route}. Step ${position}. ${name}. ${step.detail}`);
}

function prepareRun() {
  stopPlayback();
  trace = makeTrace({ task: field('task').value, reply: field('reply').value });
  field('pending').hidden = true;
  inspection.hidden = false;
  track.inert = false;
  track.dataset.research = String(trace.route === 'research_heavy');
  for (const node of mapNodes) {
    node.disabled = !trace.steps.some(step => step.id === node.dataset.node);
  }
  text('route', trace.route);
  showStep(0);
}

function clearError() {
  field('task').removeAttribute('aria-invalid');
  field('reply').removeAttribute('aria-invalid');
  text('error', '');
}

function selectExample(route) {
  clearError();
  field('task').value = examples[route].task;
  field('reply').value = examples[route].reply;
  document.querySelector('details').open = false;
  for (const button of exampleButtons) {
    button.setAttribute('aria-pressed', String(button.dataset.example === route));
  }
  prepareRun();
}

function markChanged() {
  stopPlayback();
  clearError();
  for (const button of exampleButtons) button.setAttribute('aria-pressed', 'false');
  track.inert = true;
  inspection.hidden = true;
  field('pending').hidden = false;
  text('route', 'Edited');
  text('status', field('pending').textContent);
}

function play() {
  if (index === trace.steps.length - 1) {
    stopPlayback();
    return;
  }
  timer = setTimeout(() => {
    showStep(index + 1);
    play();
  }, 810);
}

function run(event) {
  event.preventDefault();
  clearError();
  try {
    prepareRun();
  } catch (error) {
    const invalid = field(error.message.startsWith('Task') ? 'task' : 'reply');
    invalid.setAttribute('aria-invalid', 'true');
    text('error', error.message);
    invalid.focus();
    return;
  }
  if (matchMedia('(max-width: 920px)').matches) {
    document.querySelector('.trace').scrollIntoView({ block: 'start' });
  }
  if (reducedMotion.matches) {
    showStep(trace.steps.length - 1);
  } else {
    track.classList.add('running');
    play();
  }
}

function inspect(nextIndex) {
  stopPlayback();
  showStep(nextIndex);
}

for (const button of exampleButtons) {
  button.addEventListener('click', () => selectExample(button.dataset.example));
}
for (const node of mapNodes) {
  node.addEventListener('click', () => inspect(trace.steps.findIndex(step => step.id === node.dataset.node)));
}
field('composer').addEventListener('submit', run);
field('composer').addEventListener('input', markChanged);
field('composer').addEventListener('reset', event => {
  event.preventDefault();
  selectExample('research_heavy');
});
field('previous').addEventListener('click', () => inspect(index - 1));
field('next').addEventListener('click', () => inspect(index + 1));
selectExample('research_heavy');

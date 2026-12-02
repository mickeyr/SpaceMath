import { generateProblem, countRegroups } from './problems.js';
import { bondRefusal } from './bonds.js';
import { previewProblem, stopModule, stopTopics, topicLabel, topicModule, topicProblem } from './topics.js';

const showsEverything = () => null;

// The regrouped split (52 − 17 → 40 and 12) waits until Mars, so before then break apart takes away only plain splits.
const splitsRegrouping = (progress) => progress.reached.includes('mars');

const breakApartRefusal = (problem, progress) =>
  problem.op === '-' && countRegroups(problem) > 0 && !splitsRegrouping(progress) ? { reason: 'breakapart-not-yet' } : null;

// Which method can show a problem: a new tool adds its entry here.
const METHODS = {
  numberline: showsEverything,
  disks: showsEverything,
  breakapart: breakApartRefusal,
  bonds: bondRefusal,
};

// The name on each method's button: a new tool adds its label here.
export const METHOD_LABELS = Object.freeze({
  numberline: 'Open number line',
  disks: 'Place value disks',
  breakapart: 'Break apart',
  bonds: 'Number bond',
});

const checkMethod = (method) => {
  if (!Object.hasOwn(METHODS, method)) {
    throw new Error(`Unknown method "${method}": use one of ${Object.keys(METHODS).join(', ')}.`);
  }
};

export function cantShow(method, problem, progress) {
  checkMethod(method);
  return METHODS[method](problem, progress);
}

// What tapping a method button in Mine opens: always the problem dealt, or a refusal, and never a lesson.
export function pickMethod(method, problem, progress) {
  const refusal = cantShow(method, problem, progress);
  return refusal ? { refusal } : { tool: method, problem, lesson: null };
}

// Every tenth current-topic problem Mine deals in a sitting is a preview of the next module instead.
const PREVIEW_EVERY = 10;

// Mine deals by the design's "Where he is / Mine deals" table: his current topic at its own module's stop, a later
// one or a review place, and review at the stop of a module he has finished, or everywhere once every topic is. Review
// draws one of the stop's topics, every one equally likely, then either operation. The label says on the play screen
// where the problem came from. `dealt` counts the current-topic problems dealt this sitting before this one, and comes
// back counting this one too; review never counts, and is never a preview. A preview has no topic, so it never counts
// toward finishing one.
export function dealProblem({ at, topic }, rng = Math.random, dealt = 0) {
  const module = stopModule(at);
  const current = topic !== null && (module === null || module >= topicModule(topic));
  const count = current ? dealt + 1 : dealt;
  const preview = current && count % PREVIEW_EVERY === 0 ? previewProblem(topicModule(topic), rng) : null;
  if (preview) return { problem: preview, topic: null, review: false, label: 'Preview', dealt: count };
  const topics = current ? [topic] : stopTopics(at);
  const drawn = topics[Math.floor(rng() * topics.length)];
  const problem = topicProblem(drawn, rng() < 0.5 ? '+' : '-', rng);
  return { problem, topic: drawn, review: !current, label: current ? topicLabel(topic) : 'Review', dealt: count };
}

// The level of the same number size whose take-aways never regroup.
const PLAIN_LEVEL = { 1: 1, 2: 1, 3: 3, 4: 3, 5: 3 };

// Practice picks the tool first, so draw until it can show the problem; tests/bonds.test.js shows that never takes long.
// Break apart taking away before Mars draws from the plain level instead, since every take-away at levels 2, 4 and 5
// regroups. An unknown level is left for generateProblem to refuse.
export function practiceProblem(level, op, method, progress, rng = Math.random) {
  const from = method === 'breakapart' && op === '-' && !splitsRegrouping(progress) ? PLAIN_LEVEL[level] ?? level : level;
  for (let i = 0; i < 500; i++) {
    const problem = generateProblem(from, op, rng);
    if (cantShow(method, problem, progress) === null) return problem;
  }
  throw new Error(`${method} found no problem it can show in 500 tries at level ${level} for ${op}: every level should have plenty.`);
}

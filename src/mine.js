import { countRegroups } from './problems.js';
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

// Practice picks the tool first, so draw from the topic until the tool can show the problem; every topic's take-aways
// may need no regrouping, so even break apart before Mars finds one quickly (tests/mine.test.js). An unknown topic is
// left for topicProblem to refuse.
export function practiceProblem(topic, op, method, progress, rng = Math.random) {
  for (let i = 0; i < 500; i++) {
    const problem = topicProblem(topic, op, rng);
    if (cantShow(method, problem, progress) === null) return problem;
  }
  throw new Error(`${method} found no problem it can show in 500 tries in topic ${topic} for ${op}: every topic should have plenty.`);
}

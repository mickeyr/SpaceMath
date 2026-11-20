import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CURRICULUM, STANDARDS, curriculumFor } from '../src/curriculum.js';
import { generateProblem } from '../src/problems.js';
import { seeded } from './rng.js';

const TOOLS = ['numberline', 'disks', 'breakapart', 'bonds'];

test('six entries, in order, for the four tools', () => {
  assert.deepEqual(CURRICULUM.map(({ tool, name }) => [tool, name]), [
    ['numberline', 'Number line'],
    ['breakapart', 'Break apart (two-digit)'],
    ['breakapart', 'Break apart (three-digit)'],
    ['disks', 'Disk table'],
    ['bonds', 'Number bonds: adding'],
    ['bonds', 'Number bonds: taking away'],
  ]);
});

test('every entry has a name, known standards and a short explanation', () => {
  for (const code of Object.keys(STANDARDS)) assert.ok(['2.NBT.B.5', '2.NBT.B.7'].includes(code), code);
  for (const { name, standards, explanation } of CURRICULUM) {
    assert.ok(name.trim().length > 0);
    assert.ok(standards.length >= 1, name);
    for (const code of standards) assert.ok(Object.hasOwn(STANDARDS, code), `${name}: ${code}`);
    assert.ok(explanation.trim().length > 0, name);
    assert.ok(explanation.trim().split(/\s+/).length <= 80, name);
  }
});

test('every written sum in an explanation is right', () => {
  let sums = 0;
  for (const { name, explanation } of CURRICULUM) {
    for (const [sum, a, op, b, answer] of explanation.matchAll(/(\d+) ([+−]) (\d+) = (\d+)/g)) {
      assert.equal(op === '+' ? +a + +b : a - b, +answer, `${name}: ${sum}`);
      sums++;
    }
  }
  assert.ok(sums >= 10, `only ${sums} sums found`);
});

test('every link is an https Illustrative Mathematics page', () => {
  for (const { name, link } of CURRICULUM.filter((entry) => entry.link !== null)) {
    const url = new URL(link);
    assert.equal(url.protocol, 'https:', name);
    assert.equal(url.hostname, 'im.kendallhunt.com', name);
  }
});

test('only number bonds taking away has no link', () => {
  assert.deepEqual(CURRICULUM.filter((entry) => entry.link === null), [CURRICULUM[5]]);
});

test('each link is the unit that teaches its method', () => {
  const units = ['unit-4', 'unit-2', 'unit-7', 'unit-2', 'unit-1'];
  units.forEach((unit, i) => {
    assert.ok(new URL(CURRICULUM[i].link).pathname.endsWith(`/grade-2/${unit}/family-materials.html`), CURRICULUM[i].name);
  });
});

test('curriculumFor picks the entry for the tool and problem on screen', () => {
  const cases = [
    ['numberline', { a: 34, b: 25, op: '+' }, 0],
    ['numberline', { a: 52, b: 47, op: '-' }, 0],
    ['numberline', { a: 352, b: 17, op: '-' }, 0],
    ['breakapart', { a: 43, b: 25, op: '+' }, 1],
    ['breakapart', { a: 87, b: 23, op: '-' }, 1],
    ['breakapart', { a: 243, b: 125, op: '+' }, 2],
    ['breakapart', { a: 352, b: 17, op: '-' }, 2],
    ['disks', { a: 38, b: 27, op: '+' }, 3],
    ['disks', { a: 352, b: 17, op: '-' }, 3],
    ['bonds', { a: 38, b: 25, op: '+' }, 4],
    ['bonds', { a: 52, b: 17, op: '-' }, 5],
  ];
  for (const [tool, p, index] of cases) {
    assert.equal(curriculumFor(tool, p), CURRICULUM[index], `${tool}: ${p.a} ${p.op} ${p.b}`);
  }
});

test('every tool has an entry for every level and operation', () => {
  for (const tool of TOOLS) {
    for (const level of [1, 2, 3, 4, 5]) {
      for (const op of ['+', '-']) {
        const rng = seeded(level * 13 + (op === '+' ? 5 : 6));
        for (let i = 0; i < 50; i++) {
          const p = generateProblem(level, op, rng);
          assert.equal(curriculumFor(tool, p).tool, tool, `${tool} level ${level}: ${p.a} ${p.op} ${p.b}`);
        }
      }
    }
  }
});

test('an unknown tool is a caller bug and throws', () => {
  assert.throws(() => curriculumFor('abacus', { a: 34, b: 25, op: '+' }), /Unknown tool "abacus": use one of numberline, disks, breakapart, bonds\./);
});

test('the list cannot be changed', () => {
  assert.throws(() => { CURRICULUM[0].link = 'https://example.com/'; }, TypeError);
  assert.throws(() => CURRICULUM.push({}), TypeError);
  assert.throws(() => CURRICULUM[1].standards.push('2.NBT.B.7'), TypeError);
  assert.throws(() => { STANDARDS['2.NBT.B.5'] = 'x'; }, TypeError);
});

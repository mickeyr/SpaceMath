import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CURRICULUM, STANDARDS, curriculumFor, curriculumLinks } from '../src/curriculum.js';
import { TOPICS, topicProblem } from '../src/topics.js';
import { seeded } from './rng.js';

const TOOLS = ['numberline', 'disks', 'breakapart', 'bonds'];

test('six entries, in order, for the four tools', () => {
  assert.deepEqual(CURRICULUM.map(({ tool, name }) => [tool, name]), [
    ['numberline', 'Open number line'],
    ['breakapart', 'Break apart (two-digit)'],
    ['breakapart', 'Break apart (three-digit)'],
    ['disks', 'Place value disks'],
    ['bonds', 'Number bond: adding'],
    ['bonds', 'Number bond: taking away'],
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

test('every entry links the Eureka Math tip sheet for its method', () => {
  const sheets = [
    'G2_M7_PTS/EM_G2_M7_TE_Parent_TipSheet.pdf',
    'G2_M1_PTS/EM_G2_M1_TB_Parent_TipSheet.pdf',
    'G2_M4_PTS/EM_G2_M4_TF_Parent_TipSheet.pdf',
    'G2_M4_PTS/EM_G2_M4_TC_Parent_TipSheet.pdf',
    'G2_M4_PTS/EM_G2_M4_TD_Parent_TipSheet.pdf',
    'G2_M1_PTS/EM_G2_M1_TB_Parent_TipSheet.pdf',
  ];
  assert.equal(CURRICULUM.length, sheets.length);
  sheets.forEach((sheet, i) => {
    const url = new URL(CURRICULUM[i].eureka);
    assert.equal(url.protocol, 'https:', CURRICULUM[i].name);
    assert.equal(url.hostname, 'greatminds.org', CURRICULUM[i].name);
    assert.ok(url.pathname.endsWith(`/G2_PTS/${sheet}`), CURRICULUM[i].name);
  });
});

test('the first four entries link the Illustrative Mathematics unit that shows their method', () => {
  const units = ['unit-4', 'unit-2', 'unit-7', 'unit-2'];
  units.forEach((unit, i) => {
    const url = new URL(CURRICULUM[i].im);
    assert.equal(url.protocol, 'https:', CURRICULUM[i].name);
    assert.equal(url.hostname, 'im.kendallhunt.com', CURRICULUM[i].name);
    assert.ok(url.pathname.endsWith(`/grade-2/${unit}/family-materials.html`), CURRICULUM[i].name);
  });
});

test('number bonds have no Illustrative Mathematics link, because it never uses them', () => {
  assert.deepEqual(CURRICULUM.filter((entry) => entry.im === null), [CURRICULUM[4], CURRICULUM[5]]);
});

test('the first five entries link the Khan Academy video of their own method', () => {
  const videos = [
    'correct-number-lines-for-addition-and-subtraction',
    'breaking-apart-two-digit-addition-problems',
    'breaking-apart-three-digit-addition-problems',
    'addition-with-regrouping',
    'adding-by-getting-to-group-of-10-first',
  ];
  videos.forEach((slug, i) => {
    const url = new URL(CURRICULUM[i].khan);
    assert.equal(url.protocol, 'https:', CURRICULUM[i].name);
    assert.equal(url.hostname, 'www.khanacademy.org', CURRICULUM[i].name);
    assert.ok(url.pathname.startsWith('/math/cc-2nd-grade-math/'), CURRICULUM[i].name);
    assert.ok(url.pathname.endsWith(`/v/${slug}`), CURRICULUM[i].name);
  });
});

test('number bonds: taking away has no Khan Academy video, because Khan has none of taking from a ten', () => {
  assert.deepEqual(CURRICULUM.filter((entry) => entry.khan === null), [CURRICULUM[5]]);
});

test('the disk table explanation says both the IM page and the Khan video use blocks', () => {
  const { explanation } = CURRICULUM[3];
  assert.ok(!explanation.includes('The linked page'));
  assert.ok(explanation.includes('Illustrative Mathematics page and the Khan Academy video use blocks'));
});

test('no entry keeps the old single link', () => {
  for (const entry of CURRICULUM) assert.ok(!Object.hasOwn(entry, 'link'), entry.name);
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

test('every tool has an entry for every topic and operation', () => {
  for (const tool of TOOLS) {
    for (const [t, topic] of TOPICS.entries()) {
      for (const op of ['+', '-']) {
        const rng = seeded(t * 13 + (op === '+' ? 5 : 6));
        for (let i = 0; i < 50; i++) {
          const p = topicProblem(topic, op, rng);
          assert.equal(curriculumFor(tool, p).tool, tool, `${tool} topic ${topic}: ${p.a} ${p.op} ${p.b}`);
        }
      }
    }
  }
});

test('an unknown tool is a caller bug and throws', () => {
  assert.throws(() => curriculumFor('abacus', { a: 34, b: 25, op: '+' }), /Unknown tool "abacus": use one of numberline, disks, breakapart, bonds\./);
});

test('curriculumLinks lists each card\'s links in page order and skips the missing ones', () => {
  assert.deepEqual(CURRICULUM.map((entry) => curriculumLinks(entry).length), [3, 3, 3, 3, 2, 1]);
  for (const entry of CURRICULUM) {
    const expected = [
      [entry.eureka, 'Eureka Math tip sheet (PDF)'],
      [entry.im, 'Illustrative Mathematics page'],
      [entry.khan, 'Khan Academy video'],
    ].filter(([href]) => href !== null);
    assert.deepEqual(curriculumLinks(entry).map(({ href, text }) => [href, text]), expected, entry.name);
  }
});

test('every card link\'s name says which method it is for and that it opens a new tab', () => {
  for (const entry of CURRICULUM) {
    for (const { text, label } of curriculumLinks(entry)) {
      assert.ok(label.startsWith(`${entry.name}: `), label);
      assert.ok(label.endsWith(' (opens in a new tab)'), label);
      assert.equal(label, `${entry.name}: ${text} (opens in a new tab)`);
    }
  }
  assert.deepEqual(curriculumLinks(CURRICULUM[0]).map(({ label }) => label), [
    'Open number line: Eureka Math tip sheet (PDF) (opens in a new tab)',
    'Open number line: Illustrative Mathematics page (opens in a new tab)',
    'Open number line: Khan Academy video (opens in a new tab)',
  ]);
});

test('no two links on the page for grown-ups share a name', () => {
  const labels = CURRICULUM.flatMap((entry) => curriculumLinks(entry).map(({ label }) => label));
  assert.equal(new Set(labels).size, labels.length);
});

test('the list cannot be changed', () => {
  assert.throws(() => { CURRICULUM[0].eureka = 'https://example.com/'; }, TypeError);
  assert.throws(() => CURRICULUM.push({}), TypeError);
  assert.throws(() => CURRICULUM[1].standards.push('2.NBT.B.7'), TypeError);
  assert.throws(() => { STANDARDS['2.NBT.B.5'] = 'x'; }, TypeError);
});

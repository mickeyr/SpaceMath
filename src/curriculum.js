const deepFreeze = (value) => {
  if (typeof value === 'object' && value !== null) {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }
  return value;
};

// The game links these pages and never copies or loads them, so a grown-up reads each method's source in its own words.
// Illustrative Mathematics K–5, grade 2, Unit 1 family materials (first edition, CC BY 4.0)
const UNIT_1_PAGE = 'https://im.kendallhunt.com/K5/families/grade-2/unit-1/family-materials.html';
// Illustrative Mathematics K–5, grade 2, Unit 2 family materials (first edition, CC BY 4.0)
const UNIT_2_PAGE = 'https://im.kendallhunt.com/K5/families/grade-2/unit-2/family-materials.html';
// Illustrative Mathematics K–5, grade 2, Unit 4 family materials (first edition, CC BY 4.0)
const UNIT_4_PAGE = 'https://im.kendallhunt.com/K5/families/grade-2/unit-4/family-materials.html';
// Illustrative Mathematics K–5, grade 2, Unit 7 family materials (first edition, CC BY 4.0)
const UNIT_7_PAGE = 'https://im.kendallhunt.com/K5/families/grade-2/unit-7/family-materials.html';

export const STANDARDS = deepFreeze({
  '2.NBT.B.5': 'Add and take away numbers up to 100 using tens and ones.',
  '2.NBT.B.7': 'Add and take away numbers up to 1000 using hundreds, tens and ones, making and breaking apart tens and hundreds.',
});

// One entry per method, in the order the page for grown-ups lists them. Number bonds taking away is Eureka Math's
// "take from a ten", which has no stable free page, so its link is null and nothing is shown in its place.
export const CURRICULUM = deepFreeze([
  {
    tool: 'numberline',
    name: 'Number line',
    standards: ['2.NBT.B.5', '2.NBT.B.7'],
    explanation: 'Start at the first number and hop. Hop the tens first, then the ones. 34 + 25: hop 20 to 54, then 5 to 59. '
      + 'To take away, hop back to the left. Or count up: from 47, hop 3 to 50, then 2 to 52. You hopped 5, so 52 − 47 = 5.',
    link: UNIT_4_PAGE,
  },
  {
    tool: 'breakapart',
    name: 'Break apart (two-digit)',
    standards: ['2.NBT.B.5'],
    explanation: 'Split each number into tens and ones. Add the tens. Add the ones. Then put the parts together. '
      + '43 + 25: 40 + 20 = 60 and 3 + 5 = 8, so 60 + 8 = 68. Taking away works the same way: 87 − 23 is 80 − 20 = 60 and 7 − 3 = 4, so 64.',
    link: UNIT_2_PAGE,
  },
  {
    tool: 'breakapart',
    name: 'Break apart (three-digit)',
    standards: ['2.NBT.B.7'],
    explanation: 'Big numbers split the same way, into hundreds, tens and ones. Work one place at a time, then put the parts together. '
      + '243 + 125: 200 + 100 = 300, 40 + 20 = 60 and 3 + 5 = 8, so 368.',
    link: UNIT_7_PAGE,
  },
  {
    tool: 'disks',
    name: 'Disk table',
    standards: ['2.NBT.B.5', '2.NBT.B.7'],
    explanation: 'Each disk is worth 1, 10 or 100. Ten 1s make one 10, so circle ten disks and move them up a column. '
      + 'To take away from a column that is short, break one disk from the next column into ten. '
      + '38 + 27 has 15 ones. That is 1 ten and 5 ones, so 6 tens and 5 ones: 65. '
      + 'The linked page uses blocks, not disks. They show the same tens and ones.',
    link: UNIT_2_PAGE,
  },
  {
    tool: 'bonds',
    name: 'Number bonds: adding',
    standards: ['2.NBT.B.5', '2.NBT.B.7'],
    explanation: 'Make the next ten, because adding to a ten is easy. 38 + 25: 38 needs 2 more to make 40. '
      + 'Split 25 into 2 and 23. 38 + 2 = 40, then 40 + 23 = 63.',
    link: UNIT_1_PAGE,
  },
  {
    tool: 'bonds',
    name: 'Number bonds: taking away',
    standards: ['2.NBT.B.5', '2.NBT.B.7'],
    explanation: 'Take from a ten, because taking from a ten is easy. 52 − 17: the ten just after 17 is 20. '
      + 'Split 52 into 20 and 32. 20 − 17 = 3, then 3 + 32 = 35.',
    link: null,
  },
]);

const [NUMBER_LINE, BREAK_APART_TENS, BREAK_APART_HUNDREDS, DISK_TABLE, BONDS_ADDING, BONDS_TAKING] = CURRICULUM;

// Which entry explains the problem on screen: a new tool adds its entry here.
const PICKS = {
  numberline: () => NUMBER_LINE,
  disks: () => DISK_TABLE,
  breakapart: ({ a, b }) => (a < 100 && b < 100 ? BREAK_APART_TENS : BREAK_APART_HUNDREDS),
  bonds: ({ op }) => (op === '+' ? BONDS_ADDING : BONDS_TAKING),
};

export function curriculumFor(toolId, problem) {
  if (!Object.hasOwn(PICKS, toolId)) {
    throw new Error(`Unknown tool "${toolId}": use one of ${Object.keys(PICKS).join(', ')}.`);
  }
  return PICKS[toolId](problem);
}

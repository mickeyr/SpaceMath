const deepFreeze = (value) => {
  if (typeof value === 'object' && value !== null) {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }
  return value;
};

// The game links these pages and never copies or loads them, so a grown-up reads each method's source in its own words.
// Original Eureka Math (Great Minds, A Story of Units), not Eureka Math², grade 2, Module 1, Topic B parent tip sheet;
// the module number is the original edition's (© 2016 Great Minds, linked only, not copied)
const M1_TOPIC_B_SHEET = 'https://greatminds.org/hubfs/3454910/knowledge/resources/math/EM_Parent_Tip_Sheets/G2_PTS/G2_M1_PTS/EM_G2_M1_TB_Parent_TipSheet.pdf';
// Original Eureka Math (Great Minds, A Story of Units), not Eureka Math², grade 2, Module 4, Topic C parent tip sheet;
// the module number is the original edition's (© 2016 Great Minds, linked only, not copied)
const M4_TOPIC_C_SHEET = 'https://greatminds.org/hubfs/3454910/knowledge/resources/math/EM_Parent_Tip_Sheets/G2_PTS/G2_M4_PTS/EM_G2_M4_TC_Parent_TipSheet.pdf';
// Original Eureka Math (Great Minds, A Story of Units), not Eureka Math², grade 2, Module 4, Topic D parent tip sheet;
// the module number is the original edition's (© 2016 Great Minds, linked only, not copied)
const M4_TOPIC_D_SHEET = 'https://greatminds.org/hubfs/3454910/knowledge/resources/math/EM_Parent_Tip_Sheets/G2_PTS/G2_M4_PTS/EM_G2_M4_TD_Parent_TipSheet.pdf';
// Original Eureka Math (Great Minds, A Story of Units), not Eureka Math², grade 2, Module 4, Topic F parent tip sheet;
// the module number is the original edition's (© 2016 Great Minds, linked only, not copied)
const M4_TOPIC_F_SHEET = 'https://greatminds.org/hubfs/3454910/knowledge/resources/math/EM_Parent_Tip_Sheets/G2_PTS/G2_M4_PTS/EM_G2_M4_TF_Parent_TipSheet.pdf';
// Original Eureka Math (Great Minds, A Story of Units), not Eureka Math², grade 2, Module 7, Topic E parent tip sheet;
// the module number is the original edition's (© 2016 Great Minds, linked only, not copied)
const M7_TOPIC_E_SHEET = 'https://greatminds.org/hubfs/3454910/knowledge/resources/math/EM_Parent_Tip_Sheets/G2_PTS/G2_M7_PTS/EM_G2_M7_TE_Parent_TipSheet.pdf';
// Illustrative Mathematics K–5, grade 2, Unit 2 family materials (first edition, CC BY 4.0)
const UNIT_2_PAGE = 'https://im.kendallhunt.com/K5/families/grade-2/unit-2/family-materials.html';
// Illustrative Mathematics K–5, grade 2, Unit 4 family materials (first edition, CC BY 4.0)
const UNIT_4_PAGE = 'https://im.kendallhunt.com/K5/families/grade-2/unit-4/family-materials.html';
// Illustrative Mathematics K–5, grade 2, Unit 7 family materials (first edition, CC BY 4.0)
const UNIT_7_PAGE = 'https://im.kendallhunt.com/K5/families/grade-2/unit-7/family-materials.html';
// Khan Academy, 2nd grade math, "Addition and subtraction with number lines" (linked only, not copied)
const NUMBER_LINES_VIDEO = 'https://www.khanacademy.org/math/cc-2nd-grade-math/cc-2nd-add-subtract-100/cc-2nd-add-100/v/correct-number-lines-for-addition-and-subtraction';
// Khan Academy, 2nd grade math, "Breaking apart 2-digit addition problems" (linked only, not copied)
const BREAK_APART_TWO_DIGIT_VIDEO = 'https://www.khanacademy.org/math/cc-2nd-grade-math/cc-2nd-add-subtract-100/cc-2nd-math-strategies-for-adding-within-100/v/breaking-apart-two-digit-addition-problems';
// Khan Academy, 2nd grade math, "Breaking apart 3-digit addition problems" (linked only, not copied)
const BREAK_APART_THREE_DIGIT_VIDEO = 'https://www.khanacademy.org/math/cc-2nd-grade-math/cc-2nd-add-subtract-1000/cc-2nd-strategies-for-adding-two-and-three-digit-numbers/v/breaking-apart-three-digit-addition-problems';
// Khan Academy, 2nd grade math, "Adding with regrouping" (linked only, not copied)
const REGROUPING_VIDEO = 'https://www.khanacademy.org/math/cc-2nd-grade-math/cc-2nd-add-subtract-100/cc-2nd-add-100/v/addition-with-regrouping';
// Khan Academy, 2nd grade math, "Adding by making a group of 10" (linked only, not copied)
const GROUP_OF_TEN_VIDEO = 'https://www.khanacademy.org/math/cc-2nd-grade-math/cc-2nd-add-subtract-100/cc-2nd-math-strategies-for-adding-within-100/v/adding-by-getting-to-group-of-10-first';

export const STANDARDS = deepFreeze({
  '2.NBT.B.5': 'Add and take away numbers up to 100 using tens and ones.',
  '2.NBT.B.7': 'Add and take away numbers up to 1000 using hundreds, tens and ones, making and breaking apart tens and hundreds.',
});

// The school teaches from Eureka Math² (Great Minds, 2021 and later). Its module titles, and 4C's, the one topic title
// verified, are from docs/research/eureka-math-squared-grade-2.md; no other topic title is shown.
const MODULE_2 = 'Module 2, “Addition and Subtraction within 200”';
const MODULE_4 = 'Module 4, “Addition and Subtraction within 1000”';
const TOPIC_4C = '“Simplifying Strategies for Subtracting Within 1000”';
const TAUGHT = 'Eureka Math² teaches it in';

// The tip sheets belong to the original edition, so every card says why their module numbers differ from the school's.
export const SHEET_NOTE = 'The tip sheet is from the original Eureka Math, so the module number printed on it is not the Eureka Math² one.';

// One entry per method, in the order the page for grown-ups lists them. Each names where Eureka Math² teaches its method
// (taught), and links the original Eureka Math edition's tip sheet for its method first, and an Illustrative Mathematics
// page second only where that page shows the same method, else im is null.
// A Khan Academy video comes last only where Khan has a video of the same method, else khan is null.
export const CURRICULUM = deepFreeze([
  {
    tool: 'numberline',
    name: 'Open number line',
    standards: ['2.NBT.B.5', '2.NBT.B.7'],
    explanation: 'Start at the first number on the open number line and hop. Hop the tens first, then the ones. '
      + '34 + 25: hop 20 to 54, then 5 to 59. To take away, hop back to the left. '
      + 'Or count up: from 47, hop 3 to 50, a benchmark number, then 2 to 52. You hopped 5, so 52 − 47 = 5.',
    taught: `${TAUGHT} ${MODULE_2}, Topics A (adding) and C (taking away).`,
    eureka: M7_TOPIC_E_SHEET,
    im: UNIT_4_PAGE,
    khan: NUMBER_LINES_VIDEO,
  },
  {
    tool: 'breakapart',
    name: 'Break apart (two-digit)',
    standards: ['2.NBT.B.5'],
    explanation: 'Break apart each number into tens and ones, then add like units: tens with tens, ones with ones. '
      + 'Then put the parts together. 43 + 25: 40 + 20 = 60 and 3 + 5 = 8, so 60 + 8 = 68. '
      + 'Taking away works the same way: 87 − 23 is 80 − 20 = 60 and 7 − 3 = 4, so 64.',
    taught: `${TAUGHT} ${MODULE_2}, Topic A (adding).`,
    eureka: M1_TOPIC_B_SHEET,
    im: UNIT_2_PAGE,
    khan: BREAK_APART_TWO_DIGIT_VIDEO,
  },
  {
    tool: 'breakapart',
    name: 'Break apart (three-digit)',
    standards: ['2.NBT.B.7'],
    explanation: 'Big numbers break apart the same way, into hundreds, tens and ones. '
      + 'Work with like units, one place at a time, then put the parts together. '
      + '243 + 125: 200 + 100 = 300, 40 + 20 = 60 and 3 + 5 = 8, so 368.',
    taught: `${TAUGHT} ${MODULE_2}, Topic A (adding).`,
    eureka: M4_TOPIC_F_SHEET,
    im: UNIT_7_PAGE,
    khan: BREAK_APART_THREE_DIGIT_VIDEO,
  },
  {
    tool: 'disks',
    name: 'Place value disks',
    standards: ['2.NBT.B.5', '2.NBT.B.7'],
    explanation: 'Each disk is worth 1, 10 or 100, by its column on the place value chart. '
      + 'Bundle ten disks into one in the next column left: circle them and drag. '
      + 'To take away from a short column, unbundle a disk from the next column into ten. '
      + '38 + 27 has 15 ones: bundle 10 to make 6 tens and 5 ones, 65. '
      + 'The Illustrative Mathematics page and the Khan Academy video use blocks, which show the same tens and ones.',
    taught: `${TAUGHT} ${MODULE_2}, Topics B (adding) and D (taking away), and in ${MODULE_4}, Topics B (adding) and D (taking away).`,
    eureka: M4_TOPIC_C_SHEET,
    im: UNIT_2_PAGE,
    khan: REGROUPING_VIDEO,
  },
  {
    tool: 'bonds',
    name: 'Number bond: adding',
    standards: ['2.NBT.B.5', '2.NBT.B.7'],
    explanation: 'Make the next ten, a benchmark number, because adding to a ten is easy. '
      + 'Start from the number closer to its next ten. 38 + 25: 38 needs 2 more to make 40. '
      + 'Decompose 25 into 2 and 23. 38 + 2 = 40, then 40 + 23 = 63.',
    taught: `${TAUGHT} ${MODULE_2}, Topic A, and in ${MODULE_4}, Topic B.`,
    eureka: M4_TOPIC_D_SHEET,
    im: null,
    khan: GROUP_OF_TEN_VIDEO,
  },
  {
    tool: 'bonds',
    name: 'Number bond: taking away',
    standards: ['2.NBT.B.5', '2.NBT.B.7'],
    explanation: 'Take from a ten, because taking from a ten is easy. 52 − 17: the benchmark number just after 17 is 20. '
      + 'Decompose 52 into 20 and 32. 20 − 17 = 3, then 3 + 32 = 35.',
    taught: `${TAUGHT} ${MODULE_2}, Topic C, and in ${MODULE_4}, Topic C, ${TOPIC_4C}.`,
    eureka: M1_TOPIC_B_SHEET,
    im: null,
    khan: null,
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

// The links open a new tab, so their spoken names say so; the page draws the same cue as a mark beside the words.
const NEW_TAB = ' (opens in a new tab)';

// A card's links in page order. Several cards share each visible text, so the label also says which method's page it is.
export function curriculumLinks({ name, eureka, im, khan }) {
  return [
    [eureka, 'Original Eureka Math tip sheet (PDF)'],
    [im, 'Illustrative Mathematics page'],
    [khan, 'Khan Academy video'],
  ].filter(([href]) => href !== null).map(([href, text]) => ({ href, text, label: `${name}: ${text}${NEW_TAB}` }));
}

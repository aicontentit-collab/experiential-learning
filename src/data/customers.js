/**
 * Three young-age student customer scenarios (zero elderly characters)
 * paired with studio-mastered continuous Neural MP3 voice clips, Rupee (₹) budgets,
 * and calibrated eyeglass anchors.
 */

const V = '?v=in2';

export const SHOPKEEPER_CLIPS = {
  welcome: `/assets/voices/shopkeeper_welcome.mp3${V}`,
  askBudget: `/assets/voices/shopkeeper_ask_budget.mp3${V}`,
  billForPrice(price) {
    const known = [290, 330, 360, 410, 460, 520];
    return known.includes(price)
      ? `/assets/voices/shopkeeper_bill_${price}.mp3${V}`
      : `/assets/voices/shopkeeper_bill_generic.mp3${V}`;
  }
};

export const CUSTOMERS = [
  {
    id: 'aarav',
    name: 'Aarav',
    role: 'Grade 6 Student',
    voiceProfile: 'aarav',
    portraitUrl: '/assets/aarav.jpg',
    heightPct: 58,
    glassesAnchor: { leftPct: 50.0, topPct: 33.9, widthPct: 25.5 },
    problemSummary: 'Distant chalkboard & far signs look blurry (close books are clear)',
    problemSpeech:
      '"Hi! When I sit on the back bench in class, the distant chalkboard looks super blurry. Help me find the perfect glasses!"',
    budgetSpeech: '"My budget for the lenses and frame is 340 rupees."',
    billConfirmSpeech: '"Yeah, you can do it! Every letter on the chart looks crystal clear now!"',
    billWarnSpeech: '"Okay, yeah you can bill it, thank you!"',
    voiceClips: {
      problem: `/assets/voices/aarav_problem.mp3${V}`,
      budget: `/assets/voices/aarav_budget.mp3${V}`,
      billOk: `/assets/voices/aarav_bill_ok.mp3${V}`,
      billWarn: `/assets/voices/aarav_bill_warn.mp3${V}`
    },
    complaint:
      '"Hi! When I sit on the back bench in class, the distant chalkboard looks super blurry. Help me find the perfect glasses!"',
    condition: 'Myopia',
    conditionFull: 'Myopia (Nearsightedness)',
    prescriptionD: -2.0,
    prescriptionLabel: '−2.0 D',
    maxBudget: 340,
    baseCost: 180,
    requiredLens: 'concave',
    requiredPower: 2.0,
    focusLocation: 'front',
    axialLengthMm: 25.0,
    viewType: 'distant',
    viewScene: 'chalkboard',
    bioHint: 'Aarav’s eyeball is elongated, so distant light rays focus in front of his retina.'
  },
  {
    id: 'rohan',
    name: 'Rohan',
    role: 'Grade 8 Student',
    voiceProfile: 'rohan',
    portraitUrl: '/assets/rohan.jpg',
    heightPct: 63,
    glassesAnchor: { leftPct: 50.0, topPct: 27.5, widthPct: 23.8 },
    problemSummary: 'Close-up books & notes blur together (distant view is clear)',
    problemSpeech:
      '"Hey! I can see across the ground clearly, but reading books and notes up close makes everything blurry. Help me find the perfect glasses!"',
    budgetSpeech: '"My budget for the lenses and frame is 420 rupees."',
    billConfirmSpeech: '"Yeah, you can do it! Reading up close feels super sharp and comfortable now!"',
    billWarnSpeech: '"Alright, yeah you can go ahead and bill it!"',
    voiceClips: {
      problem: `/assets/voices/rohan_problem.mp3${V}`,
      budget: `/assets/voices/rohan_budget.mp3${V}`,
      billOk: `/assets/voices/rohan_bill_ok.mp3${V}`,
      billWarn: `/assets/voices/rohan_bill_warn.mp3${V}`
    },
    complaint:
      '"Hey! I can see across the ground clearly, but reading books and notes up close makes everything blurry. Help me find the perfect glasses!"',
    condition: 'Hypermetropia',
    conditionFull: 'Hypermetropia (Farsightedness)',
    prescriptionD: +2.5,
    prescriptionLabel: '+2.5 D',
    maxBudget: 420,
    baseCost: 190,
    requiredLens: 'convex',
    requiredPower: 2.5,
    focusLocation: 'behind',
    axialLengthMm: 22.6,
    viewType: 'near',
    viewScene: 'notebook',
    bioHint: 'Near light focuses behind Rohan’s retina, so he needs a converging Convex (+) lens.'
  },
  {
    id: 'kabir',
    name: 'Kabir',
    role: 'Grade 9 Robotics Student',
    voiceProfile: 'kabir',
    portraitUrl: '/assets/kabir.jpg',
    heightPct: 62,
    glassesAnchor: { leftPct: 49.9, topPct: 31.8, widthPct: 25.0 },
    problemSummary: 'Far projector screen & distant lab boards look very blurry',
    problemSpeech:
      '"Hello! Across our robotics lab, the far projector screen and distant boards look really blurry. Help me find the perfect glasses!"',
    budgetSpeech: '"I have a budget of 500 rupees for my lenses and frame."',
    billConfirmSpeech: '"Yeah, you can do it! Even the smallest bottom row on the chart is razor sharp!"',
    billWarnSpeech: '"Sure, yeah you can go ahead and bill it!"',
    voiceClips: {
      problem: `/assets/voices/kabir_problem.mp3${V}`,
      budget: `/assets/voices/kabir_budget.mp3${V}`,
      billOk: `/assets/voices/kabir_bill_ok.mp3${V}`,
      billWarn: `/assets/voices/kabir_bill_warn.mp3${V}`
    },
    complaint:
      '"Hello! Across our robotics lab, the far projector screen and distant boards look really blurry. Help me find the perfect glasses!"',
    condition: 'Myopia',
    conditionFull: 'Myopia (Nearsightedness)',
    prescriptionD: -3.5,
    prescriptionLabel: '−3.5 D',
    maxBudget: 500,
    baseCost: 210,
    requiredLens: 'concave',
    requiredPower: 3.5,
    focusLocation: 'front',
    axialLengthMm: 25.9,
    viewType: 'distant',
    viewScene: 'scoreboard',
    bioHint: 'Kabir needs a −3.5 D Concave diverging lens to push focus back onto his retina.'
  }
];

export function generateWalkInCustomer(idx) {
  const base = CUSTOMERS[idx % CUSTOMERS.length];
  const youngNames = ['Vihaan', 'Arjun', 'Reyansh'];
  const youngRoles = ['Grade 7 Student', 'Junior Coder', 'School Athlete'];
  const isMyopia = idx % 2 === 0;
  const power = [1.5, 2.0, 3.0, 3.5][idx % 4];
  const rx = isMyopia ? -power : power;
  const budget = [340, 420, 500][idx % 3];
  const matchedVoiceCustomer = CUSTOMERS.find((c) => c.maxBudget === budget) || base;

  return {
    ...base,
    id: `walkin-${idx}`,
    name: youngNames[idx % youngNames.length],
    role: youngRoles[idx % youngRoles.length],
    problemSummary: isMyopia
      ? 'Distant classroom board & far signs look blurry'
      : 'Close-up textbooks & reading notes look blurry',
    problemSpeech: isMyopia
      ? CUSTOMERS[0].problemSpeech
      : CUSTOMERS[1].problemSpeech,
    budgetSpeech: matchedVoiceCustomer.budgetSpeech,
    billConfirmSpeech: isMyopia
      ? CUSTOMERS[0].billConfirmSpeech
      : CUSTOMERS[1].billConfirmSpeech,
    billWarnSpeech: matchedVoiceCustomer.billWarnSpeech,
    voiceClips: {
      problem: isMyopia ? CUSTOMERS[0].voiceClips.problem : CUSTOMERS[1].voiceClips.problem,
      budget: matchedVoiceCustomer.voiceClips.budget,
      billOk: isMyopia ? CUSTOMERS[0].voiceClips.billOk : CUSTOMERS[1].voiceClips.billOk,
      billWarn: matchedVoiceCustomer.voiceClips.billWarn
    },
    condition: isMyopia ? 'Myopia' : 'Hypermetropia',
    conditionFull: isMyopia ? 'Myopia (Nearsightedness)' : 'Hypermetropia (Farsightedness)',
    prescriptionD: rx,
    prescriptionLabel: `${rx > 0 ? '+' : '−'}${power.toFixed(1)} D`,
    maxBudget: budget,
    baseCost: 180,
    requiredLens: isMyopia ? 'concave' : 'convex',
    requiredPower: power,
    focusLocation: isMyopia ? 'front' : 'behind',
    viewType: isMyopia ? 'distant' : 'near'
  };
}

/**
 * Five progressive customer scenarios (Grades 5-8 MVP scope)
 * with pre-established prescriptions, Rupee (₹) budgets & costs,
 * custom illustrated portrait paths, calibrated glasses anchor coords,
 * plus endless walk-in generator after completing the 5 story customers.
 */

export const CUSTOMERS = [
  {
    id: 'aarav',
    name: 'Aarav',
    role: 'Grade 6 Student',
    portraitUrl: '/assets/aarav.jpg',
    heightPct: 58,
    glassesAnchor: { leftPct: 50.0, topPct: 33.9, widthPct: 25.5 },
    complaint:
      '"Hi! When I sit at the back of my classroom, the chalkboard and distant bus signs look super blurry!"',
    condition: 'Myopia',
    conditionFull: 'Myopia (Nearsightedness)',
    prescriptionD: -2.0,
    prescriptionLabel: '−2.0 D',
    maxBudget: 400,
    baseCost: 200,
    requiredLens: 'concave',
    requiredPower: 2.0,
    focusLocation: 'front',
    axialLengthMm: 25.0,
    viewType: 'distant',
    viewScene: 'chalkboard',
    bioHint: 'Aarav’s eyeball is slightly elongated, so distant light rays focus in front of his retina.'
  },
  {
    id: 'meera',
    name: 'Grandma Meera',
    role: 'Home Baker & Reader',
    portraitUrl: '/assets/meera.jpg',
    heightPct: 64,
    glassesAnchor: { leftPct: 50.0, topPct: 23.3, widthPct: 22.4 },
    complaint:
      '"Hello dear! I can see street trees outside clearly, but the tiny recipes in my cookbook blur right up close!"',
    condition: 'Hypermetropia',
    conditionFull: 'Hypermetropia (Farsightedness)',
    prescriptionD: +2.0,
    prescriptionLabel: '+2.0 D',
    maxBudget: 450,
    baseCost: 200,
    requiredLens: 'convex',
    requiredPower: 2.0,
    focusLocation: 'behind',
    axialLengthMm: 22.9,
    viewType: 'near',
    viewScene: 'cookbook',
    bioHint: 'Meera’s eye focuses near light behind the retina, so she needs extra converging power.'
  },
  {
    id: 'rohan',
    name: 'Rohan',
    role: 'Grade 8 Cricketer',
    portraitUrl: '/assets/rohan.jpg',
    heightPct: 63,
    glassesAnchor: { leftPct: 50.0, topPct: 27.5, widthPct: 23.8 },
    complaint:
      '"On the cricket ground, the distant scoreboard and boundary lights smear together! Can you sharpen my distance view?"',
    condition: 'Myopia',
    conditionFull: 'Myopia (Nearsightedness)',
    prescriptionD: -3.0,
    prescriptionLabel: '−3.0 D',
    maxBudget: 540,
    baseCost: 240,
    requiredLens: 'concave',
    requiredPower: 3.0,
    focusLocation: 'front',
    axialLengthMm: 25.6,
    viewType: 'distant',
    viewScene: 'scoreboard',
    bioHint: 'Light from the distant scoreboard converges deep in front of Rohan’s retina.'
  },
  {
    id: 'ananya',
    name: 'Ms. Ananya',
    role: 'Science Teacher',
    portraitUrl: '/assets/ananya.jpg',
    heightPct: 65,
    glassesAnchor: { leftPct: 49.8, topPct: 30.5, widthPct: 23.2 },
    complaint:
      '"Reading my students’ lab notebooks at my desk strains my eyes unless I stretch my arms way out!"',
    condition: 'Hypermetropia',
    conditionFull: 'Hypermetropia (Farsightedness)',
    prescriptionD: +3.0,
    prescriptionLabel: '+3.0 D',
    maxBudget: 600,
    baseCost: 240,
    requiredLens: 'convex',
    requiredPower: 3.0,
    focusLocation: 'behind',
    axialLengthMm: 22.4,
    viewType: 'near',
    viewScene: 'notebook',
    bioHint: 'Ms. Ananya needs a strong +3.0 D converging lens to pull near text focus forward onto the retina.'
  },
  {
    id: 'kabir',
    name: 'Kabir',
    role: 'Robotics Club Lead',
    portraitUrl: '/assets/kabir.jpg',
    heightPct: 62,
    glassesAnchor: { leftPct: 49.9, topPct: 31.8, widthPct: 25.0 },
    complaint:
      '"Across the robotics hall, the projection screen and far bus numbers are super fuzzy! My optometrist gave me −4.0 D."',
    condition: 'Myopia',
    conditionFull: 'High Myopia (Nearsightedness)',
    prescriptionD: -4.0,
    prescriptionLabel: '−4.0 D',
    maxBudget: 680,
    baseCost: 280,
    requiredLens: 'concave',
    requiredPower: 4.0,
    focusLocation: 'front',
    axialLengthMm: 26.2,
    viewType: 'distant',
    viewScene: 'bus',
    bioHint: 'At −4.0 D, Kabir’s elongated globe needs a strong diverging lens to push focus back onto the fovea.'
  }
];

export function generateWalkInCustomer(idx) {
  const templates = CUSTOMERS;
  const base = templates[idx % templates.length];
  const names = ['Diya', 'Vikram', 'Zoya', 'Ishaan', 'Tara', 'Nikhil'];
  const roles = ['Grade 7 Artist', 'Music Teacher', 'Badminton Player', 'Librarian', 'Chess Captain', 'Photographer'];
  const isMyopia = idx % 2 === 0;
  const power = [1.0, 2.0, 3.0, 4.0][(idx + 1) % 4];
  const rx = isMyopia ? -power : power;
  const baseCost = 180 + power * 25;

  return {
    ...base,
    id: `walkin-${idx}`,
    name: names[idx % names.length],
    role: roles[idx % roles.length],
    complaint: isMyopia
      ? `"Hi! Distant signs and street boards look fuzzy at ${power.toFixed(1)} D — can you fit the right glasses?"`
      : `"Hello! Close-up books and labels strain my eyes unless I hold them far away!"`,
    condition: isMyopia ? 'Myopia' : 'Hypermetropia',
    conditionFull: isMyopia ? 'Myopia (Nearsightedness)' : 'Hypermetropia (Farsightedness)',
    prescriptionD: rx,
    prescriptionLabel: `${rx > 0 ? '+' : '−'}${power.toFixed(1)} D`,
    maxBudget: baseCost + 190 + (idx % 3) * 60,
    baseCost,
    requiredLens: isMyopia ? 'concave' : 'convex',
    requiredPower: power,
    focusLocation: isMyopia ? 'front' : 'behind',
    axialLengthMm: isMyopia ? Number((24.0 + power * 0.5).toFixed(1)) : Number((24.0 - power * 0.45).toFixed(1)),
    viewType: isMyopia ? 'distant' : 'near',
    viewScene: isMyopia ? 'chalkboard' : 'cookbook'
  };
}

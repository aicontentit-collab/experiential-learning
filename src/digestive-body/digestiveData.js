export {
  buildDigestiveSystemGeometries,
  decodeGeometry,
  makeCmMatrix,
  makeCmToViewerMatrix
} from '../smart-shopper/anatomyGeometry.js';

export const ESOPHAGUS_CENTERLINE = [
  [-0.0028, 0.2656, 0.0185],
  [-0.0004, 0.23, 0.0116],
  [0.0012, 0.1944, 0.0043],
  [-0.0001, 0.1589, -0.0077],
  [-0.0008, 0.1233, -0.0128],
  [0.0026, 0.0877, -0.007],
  [0.0012, 0.0522, 0.0068],
  [0.0063, 0.0166, 0.0223]
];

export const FOOD_OPTIONS = [
  {
    id: 'apple',
    emoji: '🍎',
    name: 'Crisp Apple',
    tagline: 'Natural Sugars · Soluble Fibre · Water',
    biteColor: '#ef4444',
    crumbColor: '#fef3c7',
    nutrientColor: '#0284c7',
    fatLevel: 0.2,
    proteinLevel: 0.2,
    carbLevel: 0.9,
    notes: {
      mouth: 'Teeth crunch through firm plant cell walls while watery saliva moistens sugars and dietary fibre into a soft bolus.',
      esophagus: 'Smooth circular muscle waves gently squeeze the moist apple bolus down the esophagus lumen toward the stomach.',
      stomach: 'Hydrochloric acid (HCl, pH ~1.8) softens tough apple pectins and sterilizes any microbes as churning creates acidic chyme.',
      liver: 'The liver receives absorbed simple fruit sugars (fructose & glucose) via the hepatic portal vein to regulate blood energy.',
      pancreas: 'Bicarbonate (HCO₃⁻) neutralizes stomach acid immediately while pancreatic amylase finishes breaking down remaining apple starches.',
      smallIntestine: 'Glucose, vitamins, and soluble minerals pass directly across intestinal villi into the bloodstream.',
      largeIntestine: 'Apple pectin fibre feeds helpful gut bacteria as water absorbs smoothly across the colon wall.'
    }
  },
  {
    id: 'bread',
    emoji: '🍞',
    name: 'Whole Wheat Bread',
    tagline: 'Complex Starch · B-Vitamins · Bran Fibre',
    biteColor: '#d97706',
    crumbColor: '#fde68a',
    nutrientColor: '#d97706',
    fatLevel: 0.25,
    proteinLevel: 0.45,
    carbLevel: 1.0,
    notes: {
      mouth: 'Salivary amylase (ptyalin) from the parotid & submandibular glands immediately starts splitting long wheat starch chains into sweet maltose!',
      esophagus: 'Contraction rings behind the starchy bolus and relaxation ahead propel it safely inside the 1.6 cm esophageal tube.',
      stomach: 'Acid temporarily halts salivary amylase while mechanical churning breaks gluten proteins into smaller chyme droplets.',
      liver: 'After absorption, excess glucose from wheat starch is stored in liver cells as glycogen energy reserves.',
      pancreas: 'Pancreatic amylase floods into the duodenum to rapidly cleave every remaining starch chain into maltose & glucose.',
      smallIntestine: 'Brush-border enzymes finish glucose release, absorbing dense golden energy molecules into capillaries.',
      largeIntestine: 'Insoluble whole-wheat bran absorbs water and adds bulk, moving smoothly through the ascending, transverse & descending colon.'
    }
  },
  {
    id: 'egg',
    emoji: '🥚',
    name: 'Boiled Egg',
    tagline: 'Complete Proteins · Yolk Lipids · Minerals',
    biteColor: '#facc15',
    crumbColor: '#fef9c3',
    nutrientColor: '#e11d48',
    fatLevel: 0.65,
    proteinLevel: 1.0,
    carbLevel: 0.1,
    notes: {
      mouth: 'Molars crush dense cooked egg whites & crumbly yolk into tiny particles mixed with lubricating mucin saliva.',
      esophagus: 'Peristaltic muscle waves carry the protein-rich bolus smoothly downward through the chest and diaphragm.',
      stomach: 'Hydrochloric acid uncoils tightly folded egg proteins so active Pepsin enzymes can chop them into short peptide chains!',
      liver: 'Gallbladder bile emulsifies egg-yolk fats while liver cells later assemble absorbed amino acids into vital body proteins.',
      pancreas: 'Pancreatic Trypsin and Chymotrypsin snip remaining egg peptides while Lipase digests yolk lipids inside the duodenum.',
      smallIntestine: 'Individual amino acids and lipid nutrients absorb rapidly through the jejunum & ileum wall.',
      largeIntestine: 'Remaining trace minerals and water are reclaimed across the colon wall before elimination.'
    }
  },
  {
    id: 'cheese',
    emoji: '🧀',
    name: 'Butter & Cheese',
    tagline: 'Rich Lipids (Fats) · Casein Protein · Calcium',
    biteColor: '#f59e0b',
    crumbColor: '#fde047',
    nutrientColor: '#ca8a04',
    fatLevel: 1.0,
    proteinLevel: 0.75,
    carbLevel: 0.1,
    notes: {
      mouth: 'Chewing breaks soft cheese fat globules apart while lingual lipase & warm saliva coat the creamy bolus.',
      esophagus: 'Peristalsis glides the dense, lipid-rich bolus smoothly through the translucent esophageal tube into the stomach cardia.',
      stomach: 'Stomach acid + gastric lipase churn dairy curds; fats float into warm oily droplets while acid digests casein.',
      liver: 'Crucial step! The liver produces emerald green bile (stored in the gallbladder) that blasts large fat globs into tiny emulsified droplets!',
      pancreas: 'Pancreatic Lipase attacks those tiny bile-emulsified fat droplets, splitting triglycerides into absorbable fatty acids.',
      smallIntestine: 'Tiny fatty-acid micelles and calcium absorb steadily through the convoluted small intestine.',
      largeIntestine: 'Water and electrolytes reclaim smoothly along the colon arch, compacting remaining residue.'
    }
  },
  {
    id: 'salad',
    emoji: '🥗',
    name: 'Fresh Garden Salad',
    tagline: 'Plant Fibre · Vitamins · Hydration',
    biteColor: '#22c55e',
    crumbColor: '#bbf7d0',
    nutrientColor: '#059669',
    fatLevel: 0.2,
    proteinLevel: 0.25,
    carbLevel: 0.55,
    notes: {
      mouth: 'Extensive chewing grinds crisp leafy greens and raw veggies while salivary glands drench the fibrous particles.',
      esophagus: 'Coordinated contraction and relaxation rings escort the fibre-rich green bolus cleanly inside the esophagus.',
      stomach: 'Stomach churning & HCl soften cellulose walls and extract plant vitamins into tangy liquid chyme.',
      liver: 'Fat-soluble vitamins (A, E, K) require small bursts of gallbladder bile in the duodenum so they can absorb smoothly.',
      pancreas: 'Bicarbonate neutralizes acid and pancreatic enzymes digest plant sugars and proteins.',
      smallIntestine: 'Vitamins, minerals, and antioxidants absorb cleanly across the intestinal wall into blood & lymph.',
      largeIntestine: 'Plant fibre retains moisture while water absorbs through the colon wall, supporting healthy gut motility!'
    }
  }
];

export const DIGESTION_STAGES = [
  {
    id: 'overview',
    stepNum: 0,
    shortTitle: 'Full Body',
    title: 'Human Body & Digestive System — Continuous Outline',
    organTag: 'Step 0 · Full Body Overview',
    focusView: { yaw: 0.14, pitch: 0.02, dist: 2.34, pivot: [0, -0.33, 0.02] },
    legend: [
      { color: '#8b5e46', label: 'Continuous Human Body Outline' },
      { color: '#c94034', label: 'Digestive Organs Inside' },
      { color: '#16a34a', label: 'Liver & Gallbladder' }
    ],
    summary: 'Orbit the full seamless human body from head to toe with zero bones — revealing how the mouth, esophagus, stomach, liver, pancreas, and intestines sit inside the chest and belly.'
  },
  {
    id: 'mouth',
    stepNum: 1,
    shortTitle: '1. Mouth & Saliva',
    title: 'Chewing & Salivary Enzyme Mixing',
    organTag: 'Stage 1 · Face, Oral Cavity & Salivary Glands',
    focusView: { yaw: 0.50, pitch: 0.05, dist: 0.30, pivot: [0.0, 0.320, 0.075] },
    legend: [
      { color: '#fde68a', label: 'Selected Food & Crushed Bits' },
      { color: '#0284c7', label: 'Saliva & Amylase Drops' },
      { color: '#f4978e', label: 'Teeth, Tongue & Salivary Glands' }
    ],
    summary: 'Watch your selected food enter the face and mouth as the lips and teeth open and chew it into fine particles while salivary glands spray amylase-rich saliva.'
  },
  {
    id: 'esophagus',
    stepNum: 2,
    shortTitle: '2. Esophagus',
    title: 'Peristalsis Inside the Esophagus',
    organTag: 'Stage 2 · Neck & Chest Lumen (~1.6 cm Wide)',
    focusView: { yaw: 0.18, pitch: 0.04, dist: 0.48, pivot: [0, 0.145, 0.01] },
    legend: [
      { color: '#f59e0b', label: 'Chewed Bolus (Fits Inside Tube)' },
      { color: '#fb7185', label: 'Peristaltic Contraction Ring' },
      { color: '#c7433b', label: 'Translucent Esophagus Wall' }
    ],
    summary: 'Food moves smoothly down the neck and chest inside the translucent esophagus as muscle rings contract behind and relax ahead.'
  },
  {
    id: 'stomach',
    stepNum: 3,
    shortTitle: '3. Stomach',
    title: 'Acid Bath, Churning & Chemical Reaction',
    organTag: 'Stage 3 · Upper Belly Stomach Chamber',
    focusView: { yaw: 0.22, pitch: 0.04, dist: 0.36, pivot: [0.044, -0.028, 0.055] },
    legend: [
      { color: '#4dc928', label: 'HCl Gastric Acid & Pepsin (pH 1.8)' },
      { color: '#fef08a', label: 'Effervescent Chemical Bubbles' },
      { color: '#f97316', label: 'Churning Acidic Chyme' }
    ],
    summary: 'Inside the upper abdomen, strong green hydrochloric acid and churning waves fizz and dissolve chewed food particles into liquid chyme.'
  },
  {
    id: 'liver',
    stepNum: 4,
    shortTitle: '4. Liver & Bile',
    title: 'Liver Bile & Gallbladder Emulsification',
    organTag: 'Stage 4 · Liver, Gallbladder & Bile Ducts',
    focusView: { yaw: -0.20, pitch: 0.04, dist: 0.42, pivot: [-0.032, -0.045, 0.055] },
    legend: [
      { color: '#16a34a', label: 'Emerald Bile Drops' },
      { color: '#facc15', label: 'Fat Globs Breaking into Droplets' },
      { color: '#992e27', label: 'Liver (Bile Producer)' }
    ],
    summary: 'Beneath the chest wall, the liver produces emerald bile stored in the gallbladder and pours it into the duodenum to emulsify large fat droplets.'
  },
  {
    id: 'pancreas',
    stepNum: 5,
    shortTitle: '5. Pancreas',
    title: 'Pancreatic Enzymes & Acid Neutralization',
    organTag: 'Stage 5 · Pancreas & Duodenum C-Loop',
    focusView: { yaw: 0.14, pitch: 0.04, dist: 0.38, pivot: [-0.012, -0.092, 0.048] },
    legend: [
      { color: '#facc15', label: 'Amylase, Trypsin & Lipase' },
      { color: '#0284c7', label: 'Bicarbonate (HCO₃⁻) Neutralizing Fizz' },
      { color: '#eca18c', label: 'Duodenum C-Loop' }
    ],
    summary: 'Tucked deep behind the stomach, the golden pancreas releases alkaline bicarbonate and powerful digestive enzymes into the duodenum.'
  },
  {
    id: 'smallIntestine',
    stepNum: 6,
    shortTitle: '6. Small Intestine',
    title: 'Nutrient Absorption Across the Wall',
    organTag: 'Stage 6 · Central Belly Coils (Jejunum & Ileum)',
    focusView: { yaw: 0.14, pitch: 0.02, dist: 0.46, pivot: [0.002, -0.19, 0.05] },
    legend: [
      { color: '#0284c7', label: 'Absorbed Micro-Nutrients' },
      { color: '#fb7185', label: 'Passing Out to Bloodstream' },
      { color: '#c74c39', label: 'Translucent Intestinal Coils' }
    ],
    summary: 'Simple sugars, amino acids, fatty acids, and vitamins absorb across the coiled small intestine inside the belly straight into the bloodstream.'
  },
  {
    id: 'largeIntestine',
    stepNum: 7,
    shortTitle: '7. Large Intestine',
    title: 'Water Reabsorption & Fibre Compaction',
    organTag: 'Stage 7 · Colon, Appendix & Rectum in Hips',
    focusView: { yaw: 0.14, pitch: 0.02, dist: 0.56, pivot: [0.002, -0.20, 0.04] },
    legend: [
      { color: '#0284c7', label: 'Water (H₂O) Reabsorbed to Body' },
      { color: '#785a3a', label: 'Compacting Dietary Fibre' },
      { color: '#ad4534', label: 'Colon Arch & Rectum' }
    ],
    summary: 'Framing the abdomen inside the hips, the large intestine reabsorbs water back into the body while compacting remaining dietary fibre.'
  }
];

export const ORGAN_CALLOUTS = [
  { id: 'oral', label: 'Mouth & Teeth', anchorL: [0.0, 0.324, 0.072], stageIds: ['overview', 'mouth'] },
  { id: 'salivary', label: 'Salivary Glands', anchorL: [0.049, 0.338, 0.032], stageIds: ['overview', 'mouth'] },
  { id: 'pharynx', label: 'Pharynx', anchorL: [0.0, 0.30, 0.02], stageIds: ['overview', 'mouth', 'esophagus'] },
  { id: 'esophagus', label: 'Esophagus', anchorL: [0.002, 0.148, 0.0], stageIds: ['overview', 'esophagus'] },
  { id: 'liver', label: 'Liver', anchorL: [-0.056, -0.012, 0.068], stageIds: ['overview', 'liver'] },
  { id: 'gallbladder', label: 'Gallbladder', anchorL: [-0.055, -0.068, 0.078], stageIds: ['overview', 'liver'] },
  { id: 'stomach', label: 'Stomach', anchorL: [0.056, -0.024, 0.076], stageIds: ['overview', 'stomach'] },
  { id: 'duodenum', label: 'Duodenum', anchorL: [-0.052, -0.098, 0.052], stageIds: ['overview', 'liver', 'pancreas'] },
  { id: 'pancreas', label: 'Pancreas', anchorL: [0.018, -0.09, 0.054], stageIds: ['overview', 'pancreas'] },
  { id: 'smallIntestine', label: 'Small Intestine', anchorL: [0.012, -0.185, 0.088], stageIds: ['overview', 'smallIntestine'] },
  { id: 'largeIntestine', label: 'Large Intestine', anchorL: [-0.096, -0.180, 0.055], stageIds: ['overview', 'largeIntestine'] },
  { id: 'appendix', label: 'Appendix', anchorL: [-0.076, -0.265, 0.042], stageIds: ['overview', 'largeIntestine'] },
  { id: 'rectum', label: 'Rectum', anchorL: [0.0, -0.31, -0.012], stageIds: ['overview', 'largeIntestine'] }
];

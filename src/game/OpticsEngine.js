/**
 * Optics, Unit Economics, Store Upgrades & Case-Based Scoring Engine for Optic Emporium:
 * - 6 Convex (+) Frames & 6 Concave (−) Frames with explicit Selling Price, Frame Cost & Optical Lens Cost
 * - Store Upgrades (In-House Lens Edger, Anti-Glare Nano Coater, Boutique Display Mirrors) & Wholesale Crates
 * - Full scoring across Lens Diagnosis, Budget-Smart Frame Selection, and Optical Power Focus
 */

export const CONVEX_FRAMES = [
  { id: 'cvx-mint', lensType: 'convex', name: 'Mint Classic', color: '#0d9488', shape: 'wayfarer', price: 290, frameCost: 75, baseLensCost: 115 },
  { id: 'cvx-slate', lensType: 'convex', name: 'Slate Scholar', color: '#334155', shape: 'square', price: 330, frameCost: 90, baseLensCost: 115 },
  { id: 'cvx-amber', lensType: 'convex', name: 'Amber Round', color: '#b45309', shape: 'round', price: 360, frameCost: 100, baseLensCost: 120 },
  { id: 'cvx-rose', lensType: 'convex', name: 'Rosewood Oval', color: '#be185d', shape: 'cateye', price: 410, frameCost: 120, baseLensCost: 125 },
  { id: 'cvx-gold', lensType: 'convex', name: 'Vintage Gold', color: '#ca8a04', shape: 'round', price: 460, frameCost: 140, baseLensCost: 130 },
  { id: 'cvx-royal', lensType: 'convex', name: 'Royal Titanium', color: '#1d4ed8', shape: 'wayfarer', price: 520, frameCost: 165, baseLensCost: 140 }
];

export const CONCAVE_FRAMES = [
  { id: 'ccv-teal', lensType: 'concave', name: 'Teal Wayfarer', color: '#0f766e', shape: 'wayfarer', price: 290, frameCost: 75, baseLensCost: 115 },
  { id: 'ccv-aero', lensType: 'concave', name: 'Aero Classic', color: '#475569', shape: 'square', price: 330, frameCost: 90, baseLensCost: 115 },
  { id: 'ccv-copper', lensType: 'concave', name: 'Copper Round', color: '#c2410c', shape: 'round', price: 360, frameCost: 100, baseLensCost: 120 },
  { id: 'ccv-plum', lensType: 'concave', name: 'Plum Cat-Eye', color: '#7e22ce', shape: 'cateye', price: 410, frameCost: 120, baseLensCost: 125 },
  { id: 'ccv-sky', lensType: 'concave', name: 'Sky Sport Pro', color: '#0284c7', shape: 'square', price: 460, frameCost: 140, baseLensCost: 130 },
  { id: 'ccv-crimson', lensType: 'concave', name: 'Crimson Edge', color: '#b91c1c', shape: 'wayfarer', price: 520, frameCost: 165, baseLensCost: 140 }
];

export const ALL_CATALOG_FRAMES = [...CONVEX_FRAMES, ...CONCAVE_FRAMES];
export const SHELF_FRAMES = ALL_CATALOG_FRAMES;

export const STORE_UPGRADES = [
  {
    id: 'edger',
    name: 'In-House Lens Edger',
    badge: '−₹35 Lens Cost',
    cost: 220,
    description: 'Grind optical lenses inside your shop — lowers every lens cost by ₹35 to boost net profit!'
  },
  {
    id: 'coater',
    name: 'Anti-Glare UV Coater',
    badge: '+₹50 Customer Budget',
    cost: 250,
    description: 'Adds scratch & blue-light protection — raises every customer’s eyewear budget by +₹50!'
  },
  {
    id: 'lighting',
    name: 'Boutique Try-On Mirrors',
    badge: '+₹30 Tip & +120 Pts',
    cost: 280,
    description: 'Warm showroom mirrors delight happy customers for a +₹30 cash tip & +120 bonus score!'
  }
];

export const BULK_PACK = {
  units: 3,
  pricePerPack: 240,
  unitCost: 80,
  savingsPerLens: 40
};

export function getFrameById(frameId) {
  return ALL_CATALOG_FRAMES.find((f) => f.id === frameId) || CONCAVE_FRAMES[0];
}

export function getSignedPower(lensShape, magnitude) {
  if (!lensShape || !magnitude) return 0;
  return lensShape === 'concave' ? -Math.abs(magnitude) : Math.abs(magnitude);
}

/**
 * Calculates full unit economics for hovering/selecting any Lens + Frame card:
 * - Optical Lens Cost (accounting for Wholesale Crate stock & In-House Lens Edger upgrade)
 * - Eyeglass Frame Cost
 * - Total Cost of Glasses (Lens + Frame)
 * - Selling Price, Effective Customer Budget, Tip Bonus & Net Profit
 */
export function computeFrameEconomics(frame, customer, { upgrades = new Set(), inventory = { concave: 0, convex: 0 } } = {}) {
  const sellingPrice = frame.price;
  const frameCost = frame.frameCost;
  const baseLensCost = frame.baseLensCost;
  const usingCrate = (inventory?.[frame.lensType] || 0) > 0;
  const crateDiscount = usingCrate ? BULK_PACK.savingsPerLens : 0;
  const edgerDiscount = upgrades.has('edger') ? 35 : 0;

  const lensCost = Math.max(40, baseLensCost - crateDiscount - edgerDiscount);
  const lensSavings = baseLensCost - lensCost;
  const totalGlassesCost = lensCost + frameCost;

  const effectiveBudget = (customer?.maxBudget || 340) + (upgrades.has('coater') ? 50 : 0);
  const withinBudget = sellingPrice <= effectiveBudget;
  const tipBonus = upgrades.has('lighting') && withinBudget ? 30 : 0;
  const netProfit = sellingPrice - totalGlassesCost + tipBonus;

  return {
    lensTypeLabel: frame.lensType === 'convex' ? 'Convex (+) Lens' : 'Concave (−) Lens',
    sellingPrice,
    baseLensCost,
    lensCost,
    lensSavings,
    usingCrate,
    frameCost,
    totalGlassesCost,
    effectiveBudget,
    withinBudget,
    tipBonus,
    netProfit
  };
}

/**
 * Computes focal error, clarity %, Snellen chart readability (lines 1..5),
 * and optical ray explanation for the Reading Chart & Lens Focus Studio.
 */
export function simulateVisionCorrection(customer, lensShape, magnitude, alignmentOffset = 0) {
  const targetRx = customer.prescriptionD;
  const fittedRx = getSignedPower(lensShape, magnitude);

  const residualD = Math.abs(fittedRx - targetRx);
  const alignPenalty = Math.abs(alignmentOffset) * 0.12;
  const effectiveBlurD = residualD + alignPenalty;

  const isExactMatch = Boolean(lensShape && magnitude > 0 && Math.abs(fittedRx - targetRx) < 0.05);
  const isWrongSign = Boolean(
    lensShape &&
      magnitude > 0 &&
      ((targetRx < 0 && lensShape === 'convex') || (targetRx > 0 && lensShape === 'concave'))
  );

  const clarityPct = Math.max(8, Math.round(100 * Math.exp(-effectiveBlurD * 0.62)));
  const focalShiftD = targetRx - fittedRx;
  const lensZoom = 1 + fittedRx * 0.022;

  let readableLines = 1;
  if (isExactMatch) readableLines = 5;
  else if (effectiveBlurD <= 0.6) readableLines = 4;
  else if (effectiveBlurD <= 1.2) readableLines = 3;
  else if (effectiveBlurD <= 2.2) readableLines = 2;
  else if (isWrongSign) readableLines = 0;

  let statusText = 'Adjust Power Slider';
  let rayCaption =
    targetRx < 0
      ? 'Uncorrected Myopia: Rays focus in front of retina'
      : 'Uncorrected Hypermetropia: Rays focus behind retina';
  let povQuote = '"The chart & reading card look blurry — adjust the power slider!"';

  if (lensShape && magnitude > 0) {
    if (isExactMatch) {
      statusText = '20/20 Sharp Focus ✓';
      rayCaption =
        lensShape === 'concave'
          ? '✓ Concave lens diverges rays cleanly onto the Retina!'
          : '✓ Convex lens converges rays cleanly onto the Retina!';
      povQuote = '"Whoa! Both the 20/20 letter chart and reading lines are razor sharp!"';
    } else if (isWrongSign) {
      statusText = 'Wrong Lens Type!';
      rayCaption =
        lensShape === 'convex'
          ? '✗ Convex bends rays inward — focus moves further in front of retina!'
          : '✗ Concave spreads rays outward — focus moves further behind retina!';
      povQuote = '"Ouch! That lens direction makes everything even blurrier!"';
    } else if (Math.abs(fittedRx) < Math.abs(targetRx)) {
      statusText = 'Under-Corrected — Increase Power';
      rayCaption =
        lensShape === 'concave'
          ? 'Power is still low — rays still cross slightly in front of retina.'
          : 'Power is still low — focal point is still slightly behind retina.';
      povQuote =
        readableLines >= 3
          ? '"Getting sharper! Big letters are clear, smaller reading lines still soft..."'
          : '"A little better — keep sliding the lens power!"';
    } else {
      statusText = 'Over-Corrected — Lower Power';
      rayCaption = 'Power is too strong — focal point overshot past the retina!';
      povQuote = '"Too strong! My eyes feel strained — lower the power slightly."';
    }
  }

  return {
    fittedRx,
    residualD,
    effectiveBlurD,
    clarityPct,
    focalShiftD,
    lensZoom,
    readableLines,
    isExactMatch,
    isWrongSign,
    statusText,
    rayCaption,
    povQuote
  };
}

/**
 * Evaluates EVERY case of the student's choices for full transparent scoring:
 *  1. Lens Type Selection (Convex vs Concave): 0..350 pts
 *  2. Frame Price vs Customer Effective Budget: 0..300 pts
 *  3. Optical Power Slider Focus Accuracy:     0..350 pts
 *  + Boutique Mirrors Bonus (+120 pts) if owned & customer is satisfied!
 */
export function evaluateComprehensiveCaseScore(
  customer,
  { initialLensShape, finalLensShape, powerMag, selectedFrame, upgrades = new Set(), inventory = { concave: 0, convex: 0 } }
) {
  const sim = simulateVisionCorrection(customer, finalLensShape, powerMag);
  const econ = computeFrameEconomics(selectedFrame, customer, { upgrades, inventory });
  const price = econ.sellingPrice;
  const budget = econ.effectiveBudget;

  // Case 1: Lens Type Diagnosis (0..350)
  let lensPts = 0;
  let lensLabel = '';
  let lensTone = 'bad';
  const finalCorrectLens = finalLensShape === customer.requiredLens;
  const initialCorrectLens = initialLensShape === customer.requiredLens;

  if (finalCorrectLens && initialCorrectLens) {
    lensPts = 350;
    lensLabel = `✓ Right Lens (${finalLensShape === 'concave' ? 'Concave −' : 'Convex +'}) on 1st Try`;
    lensTone = 'good';
  } else if (finalCorrectLens) {
    lensPts = 190;
    lensLabel = `✓ Corrected to ${finalLensShape === 'concave' ? 'Concave (−)' : 'Convex (+)'}`;
    lensTone = 'warn';
  } else {
    lensPts = 0;
    lensLabel = `✗ Picked ${finalLensShape === 'concave' ? 'Concave (−)' : 'Convex (+)'} (Needed ${
      customer.requiredLens === 'concave' ? 'Concave −' : 'Convex +'
    })`;
    lensTone = 'bad';
  }

  // Case 2: Budget & Profit Fit Selection (0..300)
  let budgetPts = 0;
  let budgetLabel = '';
  let budgetTone = 'good';

  if (price <= budget && price >= Math.round(budget * 0.8)) {
    budgetPts = 300;
    budgetLabel = `✓ Optimal Budget & Profit Pick (₹${price} within ₹${budget} • Profit +₹${econ.netProfit})`;
    budgetTone = 'good';
  } else if (price < Math.round(budget * 0.8)) {
    budgetPts = 245;
    budgetLabel = `✓ Economy Pick Within Budget (₹${price} / ₹${budget} • Profit +₹${econ.netProfit})`;
    budgetTone = 'good';
  } else if (price <= budget + 45) {
    budgetPts = 110;
    budgetLabel = `⚠ Slightly Over Budget (₹${price} vs ₹${budget})`;
    budgetTone = 'warn';
  } else {
    budgetPts = 20;
    budgetLabel = `✗ Exceeded Customer Budget (₹${price} vs ₹${budget})`;
    budgetTone = 'bad';
  }

  // Case 3: Power Focus Accuracy (0..350)
  let focusPts = 0;
  let focusLabel = '';
  let focusTone = 'bad';

  if (sim.isExactMatch) {
    focusPts = 350;
    focusLabel = `✓ Exact Power (${customer.prescriptionLabel}) • 20/20 Retina Focus`;
    focusTone = 'good';
  } else if (!sim.isWrongSign && sim.residualD <= 0.5) {
    focusPts = 220;
    focusLabel = `⚠ Close Power (Off by ${sim.residualD.toFixed(1)} D)`;
    focusTone = 'warn';
  } else if (!sim.isWrongSign && sim.residualD <= 1.0) {
    focusPts = 110;
    focusLabel = `⚠ Partial Focus (Off by ${sim.residualD.toFixed(1)} D)`;
    focusTone = 'warn';
  } else {
    focusPts = 0;
    focusLabel = `✗ Blurry Focus (${sim.fittedRx > 0 ? '+' : ''}${sim.fittedRx.toFixed(1)} D vs ${
      customer.prescriptionLabel
    })`;
    focusTone = 'bad';
  }

  const upgradeBonusPts = upgrades.has('lighting') && sim.isExactMatch && econ.withinBudget ? 120 : 0;
  const totalPoints = lensPts + budgetPts + focusPts + upgradeBonusPts;
  const satisfaction = Math.max(
    25,
    Math.min(100, Math.round(((lensPts + budgetPts + focusPts) / 1000) * 100))
  );

  return {
    sim,
    econ,
    price,
    cost: econ.totalGlassesCost,
    lensCost: econ.lensCost,
    frameCost: econ.frameCost,
    tipBonus: econ.tipBonus,
    usingCrate: econ.usingCrate,
    budget,
    netProfit: econ.netProfit,
    satisfaction,
    lensPts,
    lensLabel,
    lensTone,
    budgetPts,
    budgetLabel,
    budgetTone,
    focusPts,
    focusLabel,
    focusTone,
    upgradeBonusPts,
    totalPoints
  };
}

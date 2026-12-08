/**
 * Simplified, scientifically validated Optics & Store Economics Engine
 * for Grades 5-8 ("Optic Emporium — The Eyewear Entrepreneur").
 */

export const SHELF_FRAMES = [
  // Top shelf (left to right)
  { id: 'teal-wayfarer', name: 'Teal Wayfarer', color: '#0f766e', shape: 'wayfarer', extraCost: 0, extraValue: 0, x: 13.0, y: 11.4, w: 9.2, h: 6.4 },
  { id: 'rose-cateye', name: 'Blush Cat-Eye', color: '#be185d', shape: 'cateye', extraCost: 20, extraValue: 40, x: 20.6, y: 14.5, w: 8.6, h: 6.0 },
  { id: 'plum-flare', name: 'Plum Cat-Eye', color: '#7e22ce', shape: 'cateye', extraCost: 30, extraValue: 50, x: 28.4, y: 17.2, w: 7.4, h: 5.5 },
  // Middle shelf (left to right)
  { id: 'mint-square', name: 'Mint Square', color: '#0d9488', shape: 'square', extraCost: 0, extraValue: 0, x: 11.2, y: 36.2, w: 9.2, h: 6.2 },
  { id: 'lavender-round', name: 'Rosewood Oval', color: '#9d174d', shape: 'round', extraCost: 20, extraValue: 35, x: 19.0, y: 37.2, w: 6.6, h: 5.0 },
  { id: 'gold-round', name: 'Vintage Gold', color: '#b45309', shape: 'round', extraCost: 30, extraValue: 55, x: 25.0, y: 38.0, w: 5.8, h: 4.5 },
  { id: 'amber-square', name: 'Amber Scholar', color: '#78350f', shape: 'square', extraCost: 20, extraValue: 35, x: 30.5, y: 38.6, w: 5.6, h: 4.5 },
  // Bottom shelf (left to right)
  { id: 'slate-wayfarer', name: 'Slate Classic', color: '#334155', shape: 'wayfarer', extraCost: 10, extraValue: 20, x: 10.8, y: 60.5, w: 9.2, h: 6.5 },
  { id: 'copper-round', name: 'Copper Round', color: '#c2410c', shape: 'round', extraCost: 20, extraValue: 40, x: 18.8, y: 59.0, w: 6.5, h: 5.4 },
  { id: 'sky-sport', name: 'Sky Sport', color: '#0284c7', shape: 'square', extraCost: 30, extraValue: 50, x: 24.8, y: 57.2, w: 6.2, h: 5.0 },
  { id: 'crimson-edge', name: 'Crimson Edge', color: '#b91c1c', shape: 'wayfarer', extraCost: 30, extraValue: 55, x: 30.2, y: 55.8, w: 5.8, h: 4.8 },
  // Counter demo pair
  { id: 'counter-teal', name: 'Counter Teal', color: '#0f766e', shape: 'wayfarer', extraCost: 0, extraValue: 0, x: 11.8, y: 83.2, w: 16.5, h: 10.5 }
];

export const FRAME_CHOICES = SHELF_FRAMES.slice(0, 4);

export const STORE_UPGRADES = [
  {
    id: 'wholesale',
    name: 'Wholesale Lens Partner',
    cost: 220,
    badge: '-₹40 Cost / Lens',
    description: 'Partner with a wholesale lab to lower on-demand lens cost by ₹40 per customer.'
  },
  {
    id: 'coating',
    name: 'Blue-Light & Anti-Glare Lab',
    cost: 280,
    badge: '+₹60 Value & +8% Sat.',
    description: 'Offer scratch-resistant anti-glare coating (+₹20 cost, boosts customer budget by ₹60!).'
  },
  {
    id: 'rack',
    name: 'Designer Frame Showcase',
    cost: 340,
    badge: '+₹80 Max Budget',
    description: 'Upgrade display lighting, attracting higher-budget buyers.'
  },
  {
    id: 'scanner',
    name: 'Digital Retinal Focus Scanner',
    cost: 400,
    badge: '+6% Satisfaction',
    description: 'Precision fitting confidence & higher customer satisfaction.'
  }
];

export const BULK_PACK = {
  units: 3,
  pricePerPack: 480,
  unitCost: 160
};

export const POWER_STEPS = [1.0, 2.0, 3.0, 4.0];

export function getSignedPower(lensShape, magnitude) {
  if (!lensShape || !magnitude) return 0;
  return lensShape === 'concave' ? -Math.abs(magnitude) : Math.abs(magnitude);
}

/**
 * Computes focal error, clarity %, Snellen chart readability (lines 1..5),
 * and optical magnification scale for the POV reader.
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
      ((targetRx < 0 && lensShape === 'convex') || (targetRx > 0 && lensShape === 'concave'))
  );

  const clarityPct = Math.max(8, Math.round(100 * Math.exp(-effectiveBlurD * 0.62)));
  const focalShiftD = targetRx - fittedRx;
  const lensZoom = 1 + fittedRx * 0.032;

  let readableLines = 1;
  if (isExactMatch) readableLines = 5;
  else if (effectiveBlurD <= 0.6) readableLines = 4;
  else if (effectiveBlurD <= 1.2) readableLines = 3;
  else if (effectiveBlurD <= 2.2) readableLines = 2;
  else if (isWrongSign) readableLines = 0;

  let statusText = 'No Lens Fitted';
  let rayCaption =
    targetRx < 0
      ? 'Uncorrected Myopia: Focus falls in front of retina'
      : 'Uncorrected Hypermetropia: Focus falls behind retina';
  let povQuote =
    customer.viewType === 'distant'
      ? '"I can barely make out the big E on the wall chart..."'
      : '"The small lines on the reading chart blur together..."';

  if (lensShape && magnitude > 0) {
    if (isExactMatch) {
      statusText = '20/20 Crystal Clear ✓';
      rayCaption =
        lensShape === 'concave'
          ? 'Concave lens diverges rays cleanly onto the retina!'
          : 'Convex lens converges rays cleanly onto the retina!';
      povQuote =
        customer.viewType === 'distant'
          ? '"Whoa! I can read the bottom line: P-E-C-F-D!"'
          : '"Crystal clear! Every word in my book is sharp!"';
    } else if (isWrongSign) {
      statusText = 'Worse Blur!';
      rayCaption =
        lensShape === 'convex'
          ? 'Convex bends rays MORE — focus moves farther in front!'
          : 'Concave spreads rays — focus moves farther behind!';
      povQuote = '"Ouch, even the top letter E just smeared out!"';
    } else if (Math.abs(fittedRx) < Math.abs(targetRx)) {
      statusText = 'Getting Clearer — Keep Tuning';
      rayCaption = 'Power is still a bit low — focus has not reached the retina.';
      povQuote =
        readableLines >= 3
          ? '"Better! I can read E-F-P and T-O-Z, bottom lines still fuzzy..."'
          : '"Slightly sharper, keep increasing the lens power!"';
    } else {
      statusText = 'Over-Corrected (Strained)';
      rayCaption = 'Power is too strong — focus overshot past the retina!';
      povQuote = '"Too strong! Everything looks squeezed and strained!"';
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

export function evaluateSale(customer, { unitCost, sellingPrice, maxBudget, isExactMatch, upgrades, applyCoating }) {
  const rawProfit = sellingPrice - unitCost;

  let sat = isExactMatch ? 50 : 12;
  const budgetRatio = sellingPrice / maxBudget;
  if (budgetRatio <= 0.78) sat += 44;
  else if (budgetRatio <= 0.88) sat += 40;
  else if (budgetRatio <= 1.0) sat += 32;
  else if (budgetRatio <= 1.12) sat += 16;
  else sat += 4;

  if (upgrades.has('coating') && applyCoating) sat += 6;
  if (upgrades.has('scanner')) sat += 6;

  const satisfaction = Math.max(15, Math.min(100, sat));
  const accepted = isExactMatch && sellingPrice <= Math.round(maxBudget * 1.12);

  let priceTag = 'Great Value • High Rating';
  let priceTone = 'good';

  if (rawProfit < 0) {
    priceTag = 'Selling at a Loss!';
    priceTone = 'bad';
  } else if (rawProfit === 0) {
    priceTag = 'Break-Even (₹0 Profit)';
    priceTone = 'warn';
  } else if (sellingPrice > Math.round(maxBudget * 1.12)) {
    priceTag = 'Way Over Budget — Will Walk!';
    priceTone = 'bad';
  } else if (sellingPrice > maxBudget) {
    priceTag = 'Above Budget • Lower Rating';
    priceTone = 'warn';
  } else if (budgetRatio >= 0.89) {
    priceTag = 'Fair Margin • Happy Customer';
    priceTone = 'warn';
  }

  return {
    accepted,
    unitCost,
    sellingPrice,
    unitProfit: accepted ? rawProfit : 0,
    rawProfit,
    satisfaction,
    priceTag,
    priceTone
  };
}

/**
 * 3D Optical Bench helper: computes meridian focal error (in Diopters)
 * relative to the retina for 3D light-ray simulation.
 */
export function computeFocalOffsets(customer, effectiveRx) {
  const targetSphere = customer.targetSphere ?? customer.prescriptionD ?? -2.0;
  const targetCyl = customer.targetCylinder ?? 0;
  const fittedSphere = effectiveRx?.sphere ?? 0;
  const fittedCyl = effectiveRx?.cylinder ?? 0;

  // Positive offsetD = behind retina (+X); Negative = in front (-X)
  const meridian1OffsetD = targetSphere - fittedSphere;
  const meridian2OffsetD = targetSphere + targetCyl - (fittedSphere + fittedCyl);
  const totalBlurD = (Math.abs(meridian1OffsetD) + Math.abs(meridian2OffsetD)) * 0.5;

  return {
    meridian1OffsetD,
    meridian2OffsetD,
    residual: { totalBlurD }
  };
}

/**
 * 3D Lathe lens profile helper: computes realistic center vs edge thickness (mm)
 * for Concave (-) vs Convex (+) lenses scaled by refractive index.
 */
export function computeLensThicknessMm(powerD = 0, cylinderD = 0, refractiveIndex = 1.5) {
  const p = powerD + (cylinderD || 0) * 0.5;
  const indexFactor = 0.5 / Math.max(0.45, refractiveIndex - 1.0);
  if (p < -0.05) {
    return {
      centerMm: 1.5,
      edgeMm: Math.min(7.5, 1.8 + Math.abs(p) * 1.15 * indexFactor)
    };
  }
  if (p > 0.05) {
    return {
      centerMm: Math.min(7.5, 1.8 + Math.abs(p) * 1.15 * indexFactor),
      edgeMm: 1.4
    };
  }
  return { centerMm: 1.8, edgeMm: 1.8 };
}

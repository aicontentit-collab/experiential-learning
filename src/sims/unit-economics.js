import './unit-economics.css';
import { attachSimScoreWidget } from '../utils/SimScoreWidget.js';

const scoreWidget = attachSimScoreWidget({ gameId: 'unit-economics' });
let interactionSteps = 0;
let bestNetProfit = 0;

const inputs = {
  lens: document.getElementById('in-lens'),
  frame: document.getElementById('in-frame'),
  price: document.getElementById('in-price'),
  fixed: document.getElementById('in-fixed'),
  daily: document.getElementById('in-daily')
};

const canvas = document.getElementById('breakeven-canvas');
const ctx = canvas.getContext('2d');

function drawChart(unitCost, price, fixedCost, monthlyUnits, breakEvenUnits) {
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  ctx.fillStyle = '#fffdf8';
  ctx.fillRect(0, 0, w, h);

  const padL = 58;
  const padR = 20;
  const padT = 22;
  const padB = 34;
  const cw = w - padL - padR;
  const ch = h - padT - padB;

  const maxUnits = Math.max(monthlyUnits * 1.4, (breakEvenUnits || 120) * 1.35, 100);
  const maxMoney = Math.max(maxUnits * price, fixedCost + maxUnits * unitCost, 20000);

  const toX = (u) => padL + (u / maxUnits) * cw;
  const toY = (m) => padT + ch - (m / maxMoney) * ch;

  // Grid lines
  ctx.strokeStyle = '#e7dcc9';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const y = padT + (i / 4) * ch;
    ctx.beginPath();
    ctx.moveTo(padL, y);
    ctx.lineTo(w - padR, y);
    ctx.stroke();

    const val = Math.round(maxMoney * (1 - i / 4));
    ctx.fillStyle = '#64748b';
    ctx.font = '700 10px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`₹${(val / 1000).toFixed(0)}k`, padL - 8, y + 3);
  }

  // Axes
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(padL, padT);
  ctx.lineTo(padL, h - padB);
  ctx.lineTo(w - padR, h - padB);
  ctx.stroke();

  // Total Cost line
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(toX(0), toY(fixedCost));
  ctx.lineTo(toX(maxUnits), toY(fixedCost + maxUnits * unitCost));
  ctx.stroke();

  // Total Revenue line
  ctx.strokeStyle = '#0f766e';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(toX(0), toY(0));
  ctx.lineTo(toX(maxUnits), toY(maxUnits * price));
  ctx.stroke();

  // Break-even dot
  if (breakEvenUnits && breakEvenUnits <= maxUnits) {
    const bx = toX(breakEvenUnits);
    const by = toY(breakEvenUnits * price);
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(bx, by, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.fillStyle = '#92400e';
    ctx.font = '800 10.5px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`Break-Even: ${breakEvenUnits}`, bx, Math.max(16, by - 11));
  }

  // Current monthly sales marker
  const cx = toX(monthlyUnits);
  ctx.strokeStyle = '#0284c7';
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(cx, padT);
  ctx.lineTo(cx, h - padB);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = '#0369a1';
  ctx.font = '800 10.5px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`Your Sales (${monthlyUnits}/mo)`, cx, h - 10);

  // Legend
  ctx.textAlign = 'left';
  ctx.fillStyle = '#0f766e';
  ctx.fillText('— Revenue', padL + 10, padT + 14);
  ctx.fillStyle = '#dc2626';
  ctx.fillText('— Total Cost', padL + 92, padT + 14);
}

function update() {
  const lens = parseInt(inputs.lens.value, 10);
  const frame = parseInt(inputs.frame.value, 10);
  const price = parseInt(inputs.price.value, 10);
  const fixed = parseInt(inputs.fixed.value, 10);
  const daily = parseInt(inputs.daily.value, 10);

  document.getElementById('out-lens').textContent = `₹${lens}`;
  document.getElementById('out-frame').textContent = `₹${frame}`;
  document.getElementById('out-price').textContent = `₹${price}`;
  document.getElementById('out-fixed').textContent = `₹${fixed.toLocaleString('en-IN')}`;
  document.getElementById('out-daily').textContent = `${daily} / day`;

  const unitCost = lens + frame;
  const unitProfit = price - unitCost;
  const marginPct = price > 0 ? Math.round((unitProfit / price) * 100) : 0;
  const monthlyUnits = daily * 30;
  const monthlyRev = monthlyUnits * price;
  const monthlyNet = monthlyUnits * unitProfit - fixed;
  const breakEven = unitProfit > 0 ? Math.ceil(fixed / unitProfit) : null;

  const kpiUnit = document.getElementById('kpi-unit');
  kpiUnit.textContent = `${unitProfit >= 0 ? '+' : '−'}₹${Math.abs(unitProfit)}`;
  kpiUnit.style.color = unitProfit > 0 ? '#15803d' : '#b91c1c';
  document.getElementById('kpi-margin').textContent = `${marginPct}% gross margin`;

  document.getElementById('kpi-breakeven').textContent = breakEven ? `${breakEven} pairs` : 'Never (Loss!)';
  document.getElementById('kpi-be-daily').textContent = breakEven
    ? `~${(breakEven / 30).toFixed(1)} pairs / day`
    : 'Raise selling price';

  const kpiNet = document.getElementById('kpi-net');
  kpiNet.textContent = `${monthlyNet >= 0 ? '+' : '−'}₹${Math.abs(monthlyNet).toLocaleString('en-IN')}`;
  kpiNet.style.color = monthlyNet >= 0 ? '#15803d' : '#b91c1c';
  document.getElementById('kpi-rev').textContent = `Revenue ₹${monthlyRev.toLocaleString('en-IN')}`;

  const insight = document.getElementById('econ-insight');
  if (unitProfit <= 0) {
    insight.className = 'econ-insight bad';
    insight.textContent = 'Selling below unit cost! Increase Selling Price or lower Lens/Frame cost to make a positive margin.';
  } else if (monthlyNet < 0) {
    insight.className = 'econ-insight warn';
    insight.textContent = `Positive unit profit (+₹${unitProfit}), but ${monthlyUnits} sales/mo is below the ${breakEven}-pair break-even point!`;
  } else {
    insight.className = 'econ-insight good';
    insight.textContent = `Profitable shop! After covering ₹${fixed.toLocaleString('en-IN')} fixed rent at ${breakEven} pairs, you earn ₹${monthlyNet.toLocaleString('en-IN')}/mo net profit.`;
  }

  drawChart(unitCost, price, fixed, monthlyUnits, breakEven);

  let masteryScore = 200 + Math.min(5, interactionSteps) * 40;
  if (unitProfit > 0) masteryScore += 150;
  if (marginPct >= 35 && marginPct <= 70) masteryScore += 150;
  if (monthlyNet > 0) masteryScore += 150;
  if (monthlyNet >= 15000 && breakEven && breakEven <= 120) masteryScore += 150;
  bestNetProfit = Math.max(bestNetProfit, monthlyNet);

  scoreWidget.updateMetrics({
    score: Math.min(1000, masteryScore),
    accuracyPct: Math.min(100, Math.round(masteryScore / 10)),
    netProfit: bestNetProfit
  });
}

Object.values(inputs).forEach((el) =>
  el.addEventListener('input', () => {
    interactionSteps += 1;
    update();
  })
);
update();

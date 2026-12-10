/**
 * Botanical data, 3 seed species, and 10 weekly Plant Growth Diary stages
 * matching "Little Botanist Garden — From Seed to Plant".
 */

export const SEEDS = {
  bean: {
    id: 'bean',
    name: 'Magic Bean',
    shortName: 'Bean',
    emoji: '🫘',
    seedColor: '#d97706',
    seedAccent: '#fde68a',
    stemColor: '#22a447',
    flowerColor: '#f472b6',
    fruitName: 'Magic Bean Pod',
    fruitEmoji: '🫛',
    fruitColor: '#4ade80',
    maxHeightCm: 48
  },
  sunflower: {
    id: 'sunflower',
    name: 'Sunflower',
    shortName: 'Sunflower',
    emoji: '🌻',
    seedColor: '#475569',
    seedAccent: '#e2e8f0',
    stemColor: '#1e8e3e',
    flowerColor: '#facc15',
    fruitName: 'Sunflower Seed Head',
    fruitEmoji: '🌻',
    fruitColor: '#b45309',
    maxHeightCm: 64
  },
  tomato: {
    id: 'tomato',
    name: 'Tomato',
    shortName: 'Tomato',
    emoji: '🍅',
    seedColor: '#eab308',
    seedAccent: '#fef08a',
    stemColor: '#1f9d4c',
    flowerColor: '#fde047',
    fruitName: 'Juicy Red Tomato',
    fruitEmoji: '🍅',
    fruitColor: '#ef4444',
    maxHeightCm: 52
  }
};

export const GROWTH_STAGES = [
  {
    week: 0,
    icon: '🌰',
    title: 'Cozy Seed',
    diary: 'The seed sits safely underground and drinks up water to wake up.',
    heightPct: 0,
    leaves: 0
  },
  {
    week: 1,
    icon: '🌱',
    title: 'First Root',
    diary: 'Roots always grow first to anchor the plant and sip water.',
    heightPct: 0.04,
    leaves: 0
  },
  {
    week: 2,
    icon: '🌿',
    title: 'Deep Roots',
    diary: 'Long branching roots spread underground to find water and nutrients.',
    heightPct: 0.08,
    leaves: 0
  },
  {
    week: 3,
    icon: '🌱',
    title: 'Tiny Shoot',
    diary: 'The little shoot pushes up through the dirt to reach the sunlight.',
    heightPct: 0.19,
    leaves: 2
  },
  {
    week: 4,
    icon: '🪴',
    title: 'Growing Stem',
    diary: 'The stem carries water up from the roots and holds the plant upright.',
    heightPct: 0.34,
    leaves: 4
  },
  {
    week: 5,
    icon: '🍃',
    title: 'First Leaves',
    diary: 'Leaves catch sunlight and fresh air to make food for the plant.',
    heightPct: 0.48,
    leaves: 6
  },
  {
    week: 6,
    icon: '🌿',
    title: 'Leafy Plant',
    diary: 'More leaves help the plant make lots of energy to grow bigger.',
    heightPct: 0.65,
    leaves: 8
  },
  {
    week: 7,
    icon: '🌷',
    title: 'Flower Bud',
    diary: 'A cozy bud protects the new flower petals while they get ready to open.',
    heightPct: 0.78,
    leaves: 9
  },
  {
    week: 8,
    icon: '🌼',
    title: 'Blooming Flower',
    diary: 'The flower opens wide in the sunshine. Soon it will make fruit!',
    heightPct: 0.90,
    leaves: 10
  },
  {
    week: 9,
    icon: '🍅',
    title: 'Fruit & Seeds',
    diary: 'Fruit holds brand-new seeds inside so the plant life cycle can start again!',
    heightPct: 0.96,
    leaves: 10
  },
  {
    week: 10,
    icon: '🎉',
    title: 'Fruit & Seeds',
    diary: 'Your plant is fully grown! Tap the fruit to peek at the brand-new seeds inside!',
    heightPct: 1.0,
    leaves: 10
  }
];

export function evaluateEnvironment(env) {
  const issues = [];
  let healthPenalty = 0;

  if (env.water === 'too_much') {
    issues.push('Too much water can make the roots unhappy. Try Enough water!');
    healthPenalty += 38;
  } else if (env.water === 'low') {
    issues.push('Your plant is thirsty! Try giving it Enough water.');
    healthPenalty += 32;
  }

  if (env.sunlight === 'low') {
    issues.push('Your plant needs more sunlight to make food! Set Sunlight to On.');
    healthPenalty += 28;
  } else if (env.sunlight === 'high') {
    issues.push('Whoa, super strong sunlight! Keep an eye on water so leaves stay cool.');
    healthPenalty += 10;
  }

  if (env.air === 'low') {
    issues.push('Leaves need fresh air (CO₂) to breathe and grow! Set Air to Enough.');
    healthPenalty += 28;
  }

  const healthPct = Math.max(12, Math.min(100, 100 - healthPenalty));
  let healthLabel = 'Happy';
  let healthTone = 'happy';
  if (healthPct < 45) {
    healthLabel = 'Wilting';
    healthTone = 'wilting';
  } else if (healthPct < 80) {
    healthLabel = 'Needs Care';
    healthTone = 'care';
  }

  return {
    issues,
    healthPct,
    healthLabel,
    healthTone,
    isOptimal: healthPenalty === 0
  };
}

/**
 * Grade 1–2 Photorealistic Plant Growth & 1–30 Counting Lab Data.
 * Uses simple, kid-friendly words (Seed, Baby Sprout, Green Leaves, Flower, Petals)
 * paired with real DSLR photography and auto-zoom targets.
 */

export const GROWTH_STAGES = [
  {
    id: 'grow_seed',
    tabLabel: '1. Plant Seeds',
    badge: 'Step 1 · Plant in Soil',
    title: 'Plant Little Seeds',
    photoUrl: '/assets/plant-real/stage-1-seed.jpg',
    voiceClip: '/assets/plant-real-voices/step_seed.mp3',
    description:
      'First, we tuck little seeds into soft dark garden soil and give them a drink of water.',
    banner: 'Look inside the dark soil — water wakes up the cozy seed!',
    actionLabel: '💧 Water Seed & Watch Sprout →',
    zoom: 1.55,
    targetX: 48,
    targetY: 48,
    pin: { x: 48, y: 49, label: 'Cozy Seed in Soil' }
  },
  {
    id: 'grow_sprout',
    tabLabel: '2. Baby Sprout',
    badge: 'Step 2 · Waking Up',
    title: 'Tiny Baby Sprout Pops Out',
    photoUrl: '/assets/plant-real/stage-1-seed.jpg',
    voiceClip: '/assets/plant-real-voices/step_sprout.mp3',
    description:
      'A tiny green baby sprout pushes upward out of the seed to reach the warm morning sky!',
    banner: 'Zoomed in! See the tender green baby sprout reaching up!',
    actionLabel: '☀️ Give Sunshine & Grow Leaves →',
    zoom: 2.25,
    targetX: 55,
    targetY: 31,
    pin: { x: 56, y: 28, label: 'Baby Green Sprout' }
  },
  {
    id: 'grow_leaves',
    tabLabel: '3. Green Leaves',
    badge: 'Step 3 · Growing Tall',
    title: 'Fresh Green Leaves Open Up',
    photoUrl: '/assets/plant-real/stage-3-leaves.jpg',
    voiceClip: '/assets/plant-real-voices/step_leaves.mp3',
    description:
      'Your little plants grow strong green stems and sunny green leaves that drink warm sunlight!',
    banner: 'Zoomed onto the fresh green leaves soaking up sunshine!',
    actionLabel: '🌸 Bloom 5 Pretty Flowers →',
    zoom: 1.75,
    targetX: 50,
    targetY: 44,
    pin: { x: 59, y: 24, label: 'Sunny Green Leaves' }
  },
  {
    id: 'grow_bloom',
    tabLabel: '4. 5 Flowers!',
    badge: 'Step 4 · Sunny Garden',
    title: '5 Pretty Flowers Have Bloomed!',
    photoUrl: '/assets/plant-real/garden-5-flowers.jpg',
    voiceClip: '/assets/plant-real-voices/step_bloom.mp3',
    description:
      'Yay! Five colorful flowers bloomed side-by-side in your sunny garden bed. Ready to count them all?',
    banner: 'Wow! Look at all 5 blooming flowers in your sunny garden!',
    actionLabel: '🔢 Count Flowers (1–5) →',
    zoom: 1.04,
    targetX: 50,
    targetY: 50,
    pin: null
  }
];

export const GARDEN_FLOWERS = [
  { id: 'pink', name: 'Pink Flower', cx: 13.5, cy: 36.2, stemY: 59.0 },
  { id: 'red', name: 'Red Flower', cx: 31.5, cy: 34.8, stemY: 58.0 },
  { id: 'orange', name: 'Orange Flower', cx: 50.0, cy: 32.0, stemY: 57.0 },
  { id: 'yellow', name: 'Yellow Flower', cx: 68.5, cy: 34.5, stemY: 59.0 },
  { id: 'magenta', name: 'Purple-Pink Flower', cx: 86.5, cy: 35.5, stemY: 59.0 }
];

// 4 leaves per flower stem -> 20 crisp green leaves total
const LEAF_GROUPS = [
  {
    flowerIdx: 0,
    focus: { zoom: 2.25, targetX: 16.5, targetY: 59.0 },
    leaves: [
      { id: 'f1_l1', x: 10.5, y: 52.0, name: 'Pink Flower Leaf 1' },
      { id: 'f1_l2', x: 18.5, y: 52.5, name: 'Pink Flower Leaf 2' },
      { id: 'f1_l3', x: 11.5, y: 69.5, name: 'Pink Flower Leaf 3' },
      { id: 'f1_l4', x: 18.2, y: 65.5, name: 'Pink Flower Leaf 4' }
    ]
  },
  {
    flowerIdx: 1,
    focus: { zoom: 2.25, targetX: 32.0, targetY: 58.5 },
    leaves: [
      { id: 'f2_l1', x: 27.5, y: 50.0, name: 'Red Flower Leaf 1' },
      { id: 'f2_l2', x: 36.5, y: 52.0, name: 'Red Flower Leaf 2' },
      { id: 'f2_l3', x: 29.0, y: 69.0, name: 'Red Flower Leaf 3' },
      { id: 'f2_l4', x: 35.2, y: 64.5, name: 'Red Flower Leaf 4' }
    ]
  },
  {
    flowerIdx: 2,
    focus: { zoom: 2.25, targetX: 50.0, targetY: 57.5 },
    leaves: [
      { id: 'f3_l1', x: 45.5, y: 49.0, name: 'Orange Flower Leaf 1' },
      { id: 'f3_l2', x: 54.8, y: 51.5, name: 'Orange Flower Leaf 2' },
      { id: 'f3_l3', x: 46.2, y: 68.0, name: 'Orange Flower Leaf 3' },
      { id: 'f3_l4', x: 53.2, y: 63.8, name: 'Orange Flower Leaf 4' }
    ]
  },
  {
    flowerIdx: 3,
    focus: { zoom: 2.25, targetX: 68.0, targetY: 59.0 },
    leaves: [
      { id: 'f4_l1', x: 63.5, y: 50.0, name: 'Yellow Flower Leaf 1' },
      { id: 'f4_l2', x: 72.5, y: 53.0, name: 'Yellow Flower Leaf 2' },
      { id: 'f4_l3', x: 65.0, y: 70.0, name: 'Yellow Flower Leaf 3' },
      { id: 'f4_l4', x: 71.5, y: 65.5, name: 'Yellow Flower Leaf 4' }
    ]
  },
  {
    flowerIdx: 4,
    focus: { zoom: 2.25, targetX: 83.5, targetY: 59.0 },
    leaves: [
      { id: 'f5_l1', x: 81.5, y: 50.5, name: 'Magenta Flower Leaf 1' },
      { id: 'f5_l2', x: 89.5, y: 55.0, name: 'Magenta Flower Leaf 2' },
      { id: 'f5_l3', x: 81.8, y: 69.5, name: 'Magenta Flower Leaf 3' },
      { id: 'f5_l4', x: 88.8, y: 66.0, name: 'Magenta Flower Leaf 4' }
    ]
  }
];

// 6 petals per flower bloom -> 30 petals total (counting up to 30!)
const PETAL_GROUPS = GARDEN_FLOWERS.map((fl, fIdx) => {
  const rx = 4.3;
  const ryMain = 8.4;
  const ryDiag = 4.2;
  return {
    flowerIdx: fIdx,
    focus: {
      zoom: 2.65,
      targetX: Math.max(19, Math.min(81, fl.cx)),
      targetY: fl.cy
    },
    petals: [
      { id: `p${fIdx}_1`, x: fl.cx, y: fl.cy - ryMain, name: `${fl.name} Top Petal` },
      { id: `p${fIdx}_2`, x: fl.cx + rx, y: fl.cy - ryDiag, name: `${fl.name} Top-Right Petal` },
      { id: `p${fIdx}_3`, x: fl.cx + rx, y: fl.cy + ryDiag, name: `${fl.name} Bottom-Right Petal` },
      { id: `p${fIdx}_4`, x: fl.cx, y: fl.cy + ryMain, name: `${fl.name} Bottom Petal` },
      { id: `p${fIdx}_5`, x: fl.cx - rx, y: fl.cy + ryDiag, name: `${fl.name} Bottom-Left Petal` },
      { id: `p${fIdx}_6`, x: fl.cx - rx, y: fl.cy - ryDiag, name: `${fl.name} Top-Left Petal` }
    ]
  };
});

export const COUNT_MISSIONS = [
  {
    id: 'count_flowers',
    tabLabel: '5. Count Flowers',
    badge: 'Game 1 · Count Flowers (1–5)',
    title: 'Count All 5 Flowers!',
    photoUrl: '/assets/plant-real/garden-5-flowers.jpg',
    voiceClip: '/assets/plant-real-voices/prompt_flowers.mp3',
    prompt: 'Tap each flower one by one: 1, 2, 3, 4, 5!',
    noun: 'flowers',
    targetCount: 5,
    groups: [
      {
        flowerIdx: -1,
        focus: { zoom: 1.05, targetX: 50, targetY: 50 },
        items: GARDEN_FLOWERS.map((fl, idx) => ({
          id: `fl_${idx}`,
          x: fl.cx,
          y: fl.cy,
          name: fl.name
        }))
      }
    ],
    nextLabel: '🍃 Next: Count Leaves (1–20) →'
  },
  {
    id: 'count_leaves',
    tabLabel: '6. Count Leaves',
    badge: 'Game 2 · Count Leaves (1–20)',
    title: 'Now Let’s Count Leaves on All Flowers!',
    photoUrl: '/assets/plant-real/garden-5-flowers.jpg',
    voiceClip: '/assets/plant-real-voices/prompt_leaves.mp3',
    prompt: 'Tap the 4 green leaves on each flower (20 leaves total)!',
    noun: 'leaves',
    targetCount: 20,
    groups: LEAF_GROUPS.map((g) => ({
      flowerIdx: g.flowerIdx,
      focus: g.focus,
      items: g.leaves
    })),
    nextLabel: '🌸 Next: Count Petals to 30 →'
  },
  {
    id: 'count_petals',
    tabLabel: '7. Petals to 30',
    badge: 'Game 3 · Count Petals (1–30)',
    title: 'Count All the Petals Up to 30!',
    photoUrl: '/assets/plant-real/garden-5-flowers.jpg',
    voiceClip: '/assets/plant-real-voices/prompt_petals.mp3',
    prompt: 'Tap every colorful petal on each zoomed-in flower: 1 to 30!',
    noun: 'petals',
    targetCount: 30,
    groups: PETAL_GROUPS.map((g) => ({
      flowerIdx: g.flowerIdx,
      focus: g.focus,
      items: g.petals
    })),
    nextLabel: '🏆 Finish Garden!'
  }
];

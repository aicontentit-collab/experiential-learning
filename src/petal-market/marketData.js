/**
 * Realistic Flower Catalog (₹1 to ₹5), Mom's Progressive Missions (₹5..₹20 & 5..20 flowers),
 * Indian Currency Coins/Notes, and ElevenLabs Raju/Sia Voice Asset Paths.
 */

export const FLOWERS = [
  {
    id: 'marigold',
    name: 'Marigold',
    hindiHint: 'Genda',
    price: 1,
    photo: '/assets/flower-shop/flower-marigold.jpg',
    colorTag: '#ea580c',
    note: 'Bright golden-orange petals'
  },
  {
    id: 'jasmine',
    name: 'Jasmine',
    hindiHint: 'Mogra',
    price: 2,
    photo: '/assets/flower-shop/flower-jasmine.jpg',
    colorTag: '#0f766e',
    note: 'Sweet fragrant white blooms'
  },
  {
    id: 'sunflower',
    name: 'Sunflower',
    hindiHint: 'Surajmukhi',
    price: 3,
    photo: '/assets/flower-shop/flower-sunflower.jpg',
    colorTag: '#ca8a04',
    note: 'Sunny golden rays'
  },
  {
    id: 'rose',
    name: 'Pink Rose',
    hindiHint: 'Gulab',
    price: 4,
    photo: '/assets/flower-shop/flower-rose.jpg',
    colorTag: '#db2777',
    note: 'Soft velvety dew petals'
  },
  {
    id: 'orchid',
    name: 'Purple Orchid',
    hindiHint: 'Orchid',
    price: 5,
    photo: '/assets/flower-shop/flower-orchid.jpg',
    colorTag: '#7c3aed',
    note: 'Royal exotic petals'
  }
];

export const MISSIONS = [
  {
    id: 1,
    title: 'Morning Pooja Basket',
    wallet: 10,
    targetCount: 5,
    momLine: 'Beta, here is ₹10. Please bring 5 fresh flowers from the flower shop!',
    voiceClip: '/assets/flower-voices/mom_1.mp3',
    hint: 'Pick any 5 flowers whose total cost is ₹10 or less (for example, 5 × ₹2 Jasmine or a mix!).'
  },
  {
    id: 2,
    title: 'Colorful Table Vase',
    wallet: 15,
    targetCount: 6,
    momLine: 'Here is ₹15. Please bring 6 colorful flowers for our home vase!',
    voiceClip: '/assets/flower-voices/mom_2.mp3',
    hint: 'Need 6 flowers within ₹15. Try mixing ₹1, ₹2, ₹3, or ₹4 flowers!'
  },
  {
    id: 3,
    title: 'Sunny Bouquet Order',
    wallet: 20,
    targetCount: 10,
    momLine: 'Take ₹20! Can you bring 10 lovely flowers and save any extra coins?',
    voiceClip: '/assets/flower-voices/mom_3.mp3',
    hint: '10 flowers for at most ₹20 means your average flower cost should be ₹2 or less!'
  },
  {
    id: 4,
    title: 'Festival Garland Challenge',
    wallet: 20,
    targetCount: 15,
    momLine: 'Here is ₹20. We need 15 flowers to string a festival garland!',
    voiceClip: '/assets/flower-voices/mom_4.mp3',
    hint: 'Watch your budget! Use mostly ₹1 Marigolds plus up to five ₹2 Jasmine flowers.'
  },
  {
    id: 5,
    title: 'Grand 20-Flower Finale',
    wallet: 20,
    targetCount: 20,
    momLine: 'Final big order! With ₹20, bring me 20 flowers from the shop!',
    voiceClip: '/assets/flower-voices/mom_5.mp3',
    hint: 'Think smart: ₹20 divided among 20 flowers = ₹1 per flower! Choose 20 × ₹1 Marigolds.'
  }
];

export const DENOMINATIONS = [
  { value: 1, kind: 'coin', label: '₹1' },
  { value: 2, kind: 'coin', label: '₹2' },
  { value: 5, kind: 'coin', label: '₹5' },
  { value: 10, kind: 'note', label: '₹10' },
  { value: 20, kind: 'note', label: '₹20' }
];

export const NUMBER_WORDS = [
  'One', 'Two', 'Three', 'Four', 'Five',
  'Six', 'Seven', 'Eight', 'Nine', 'Ten',
  'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen',
  'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen', 'Twenty'
];

export function generateEndlessMission(roundNum, customWallet = null, customTarget = null) {
  const presets = [
    { wallet: 5, targetCount: 5 },
    { wallet: 10, targetCount: 7 },
    { wallet: 10, targetCount: 10 },
    { wallet: 15, targetCount: 12 },
    { wallet: 20, targetCount: 16 }
  ];
  const pick = customWallet && customTarget
    ? { wallet: customWallet, targetCount: customTarget }
    : presets[(roundNum - 1) % presets.length];

  return {
    id: roundNum,
    title: `Bonus Market Run #${roundNum}`,
    wallet: pick.wallet,
    targetCount: pick.targetCount,
    momLine: `Here is ₹${pick.wallet}! Please bring ${pick.targetCount} fresh flowers and count every one at the shop!`,
    voiceClip: null,
    hint: `Choose ${pick.targetCount} flowers keeping total cost ₹${pick.wallet} or less.`
  };
}

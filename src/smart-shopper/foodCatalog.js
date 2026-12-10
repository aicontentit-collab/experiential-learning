/**
 * Structured catalog of aisles, 29 food items, 3 progressive levels,
 * 8 earnable badges, and scoring logic for The Smart Food Shopper.
 */

export const AISLES = [
  {
    id: 'produce',
    name: 'Fruits & Veg',
    fullName: 'Fruits & Vegetables',
    icon: '🥬',
    color: '#1b7a53',
    tint: '#e6f7ef',
    posX: -5.2,
    posZ: -3.2
  },
  {
    id: 'grains',
    name: 'Grains',
    fullName: 'Grains & Cereals',
    icon: '🌾',
    color: '#c97b18',
    tint: '#fef5e6',
    posX: 0,
    posZ: -3.2
  },
  {
    id: 'dairy',
    name: 'Dairy',
    fullName: 'Dairy Products',
    icon: '🥛',
    color: '#1f6feb',
    tint: '#eaf3ff',
    posX: 5.2,
    posZ: -3.2
  },
  {
    id: 'protein',
    name: 'Protein',
    fullName: 'Protein-Rich Foods',
    icon: '🫘',
    color: '#d94e34',
    tint: '#fdeee9',
    posX: -5.2,
    posZ: 2.0
  },
  {
    id: 'snacks',
    name: 'Snacks',
    fullName: 'Packaged Snacks',
    icon: '🥨',
    color: '#b45309',
    tint: '#fef3c7',
    posX: 0,
    posZ: 2.0
  },
  {
    id: 'sweets',
    name: 'Sweets & Drinks',
    fullName: 'Sweets & Beverages',
    icon: '🥤',
    color: '#7c3aed',
    tint: '#f3e8ff',
    posX: 5.2,
    posZ: 2.0
  }
];

export const FOODS = [
  // Fruits & Vegetables
  {
    id: 'apple',
    name: 'Apple',
    aisle: 'produce',
    serving: '1 piece',
    price: 20,
    emoji: '🍎',
    color: '#dc2626',
    shape: 'apple',
    everydayGroup: 'produce',
    crunchy: true,
    colourfulVeg: false,
    hydrating: true,
    fibreRich: true,
    nutrients: { carbs: 2, protein: 1, fats: 0, vitamins: 3, fibre: 3, water: 3 },
    blurb: 'Crisp natural sweetness packed with soluble fibre and vitamin C for steady energy.'
  },
  {
    id: 'banana',
    name: 'Banana',
    aisle: 'produce',
    serving: '1 piece',
    price: 10,
    emoji: '🍌',
    color: '#facc15',
    shape: 'banana',
    everydayGroup: 'produce',
    crunchy: false,
    colourfulVeg: false,
    hydrating: false,
    fibreRich: true,
    nutrients: { carbs: 3, protein: 1, fats: 0, vitamins: 2, fibre: 2, water: 2 },
    blurb: 'Quick, tummy-friendly energy with potassium to keep muscles active all morning.'
  },
  {
    id: 'mixed-veg',
    name: 'Mixed Vegetables',
    aisle: 'produce',
    serving: '1 serving',
    price: 30,
    emoji: '🥗',
    color: '#16a34a',
    shape: 'bowl',
    everydayGroup: 'produce',
    crunchy: true,
    colourfulVeg: true,
    hydrating: true,
    fibreRich: true,
    nutrients: { carbs: 1, protein: 1, fats: 0, vitamins: 3, fibre: 3, water: 3 },
    blurb: 'Rainbow medley of carrots, peas, and beans loaded with protective vitamins & fibre.'
  },
  {
    id: 'spinach',
    name: 'Spinach (Palak)',
    aisle: 'produce',
    serving: '1 bowl',
    price: 15,
    emoji: '🥬',
    color: '#15803d',
    shape: 'leafy',
    everydayGroup: 'produce',
    crunchy: false,
    colourfulVeg: true,
    hydrating: true,
    fibreRich: true,
    nutrients: { carbs: 1, protein: 1, fats: 0, vitamins: 3, fibre: 3, water: 3 },
    blurb: 'Iron- and vitamin-rich leafy greens that help blood carry oxygen smoothly.'
  },
  {
    id: 'carrot',
    name: 'Carrot',
    aisle: 'produce',
    serving: '2 pieces',
    price: 10,
    emoji: '🥕',
    color: '#ea580c',
    shape: 'carrot',
    everydayGroup: 'produce',
    crunchy: true,
    colourfulVeg: true,
    hydrating: true,
    fibreRich: true,
    nutrients: { carbs: 1, protein: 1, fats: 0, vitamins: 3, fibre: 3, water: 2 },
    blurb: 'Crunchy orange roots rich in beta-carotene for sharp eyesight and glowing skin.'
  },
  {
    id: 'orange',
    name: 'Orange',
    aisle: 'produce',
    serving: '1 piece',
    price: 15,
    emoji: '🍊',
    color: '#f97316',
    shape: 'citrus',
    everydayGroup: 'produce',
    crunchy: false,
    colourfulVeg: false,
    hydrating: true,
    fibreRich: true,
    nutrients: { carbs: 2, protein: 1, fats: 0, vitamins: 3, fibre: 2, water: 3 },
    blurb: 'Juicy citrus bursts with vitamin C and refreshing natural hydration.'
  },

  // Grains & Cereals
  {
    id: 'rice',
    name: 'Rice',
    aisle: 'grains',
    serving: '1 serving',
    price: 25,
    emoji: '🍚',
    color: '#f8fafc',
    shape: 'bowl',
    everydayGroup: 'grains',
    crunchy: false,
    warmGrain: true,
    hydrating: false,
    fibreRich: false,
    nutrients: { carbs: 3, protein: 1, fats: 0, vitamins: 1, fibre: 1, water: 1 },
    blurb: 'Soft comforting carbohydrates that fuel your brain and body through the day.'
  },
  {
    id: 'roti',
    name: 'Roti',
    aisle: 'grains',
    serving: '2 pieces',
    price: 15,
    emoji: '🫓',
    color: '#d97706',
    shape: 'disc',
    everydayGroup: 'grains',
    crunchy: false,
    warmGrain: true,
    hydrating: false,
    fibreRich: true,
    nutrients: { carbs: 3, protein: 1, fats: 1, vitamins: 1, fibre: 3, water: 1 },
    blurb: 'Whole-wheat flatbreads offering slow-release energy and budget-friendly fibre.'
  },
  {
    id: 'oats',
    name: 'Oats Porridge',
    aisle: 'grains',
    serving: '1 bowl',
    price: 20,
    emoji: '🥣',
    color: '#eab308',
    shape: 'bowl',
    everydayGroup: 'grains',
    crunchy: false,
    warmGrain: true,
    hydrating: true,
    fibreRich: true,
    nutrients: { carbs: 3, protein: 2, fats: 1, vitamins: 2, fibre: 3, water: 2 },
    blurb: 'Warm beta-glucan fibre keeps you full and energized all through morning classes.'
  },
  {
    id: 'bread',
    name: 'Whole-Wheat Bread',
    aisle: 'grains',
    serving: '2 slices',
    price: 25,
    emoji: '🍞',
    color: '#b45309',
    shape: 'loaf',
    everydayGroup: 'grains',
    crunchy: false,
    warmGrain: true,
    hydrating: false,
    fibreRich: true,
    nutrients: { carbs: 3, protein: 2, fats: 1, vitamins: 1, fibre: 2, water: 1 },
    blurb: 'Hearty whole-grain slices rich in B-vitamins and steady complex carbs.'
  },
  {
    id: 'poha',
    name: 'Vegetable Poha',
    aisle: 'grains',
    serving: '1 plate',
    price: 20,
    emoji: '🍲',
    color: '#f59e0b',
    shape: 'bowl',
    everydayGroup: 'grains',
    crunchy: false,
    warmGrain: true,
    colourfulVeg: true,
    hydrating: false,
    fibreRich: true,
    nutrients: { carbs: 3, protein: 1, fats: 1, vitamins: 2, fibre: 2, water: 1 },
    blurb: 'Light flattened rice tossed with peas and spices — quick, tasty morning fuel.'
  },

  // Dairy Products
  {
    id: 'milk',
    name: 'Milk',
    aisle: 'dairy',
    serving: '1 glass',
    price: 25,
    emoji: '🥛',
    color: '#f1f5f9',
    shape: 'cup',
    everydayGroup: 'dairy',
    hydrating: true,
    fibreRich: false,
    nutrients: { carbs: 1, protein: 3, fats: 2, vitamins: 3, fibre: 0, water: 3 },
    blurb: 'Creamy calcium and protein powerhouse that builds strong growing bones and teeth.'
  },
  {
    id: 'curd',
    name: 'Curd (Dahi)',
    aisle: 'dairy',
    serving: '1 bowl',
    price: 20,
    emoji: '🥣',
    color: '#fefce8',
    shape: 'bowl',
    everydayGroup: 'dairy',
    hydrating: true,
    fibreRich: false,
    nutrients: { carbs: 1, protein: 2, fats: 2, vitamins: 2, fibre: 0, water: 2 },
    blurb: 'Cool probiotic yogurt that helps friendly gut bacteria keep digestion happy.'
  },
  {
    id: 'paneer',
    name: 'Paneer',
    aisle: 'dairy',
    serving: '1 serving',
    price: 40,
    emoji: '🧀',
    color: '#fef9c3',
    shape: 'cube',
    everydayGroup: 'dairy',
    hydrating: false,
    fibreRich: false,
    nutrients: { carbs: 1, protein: 3, fats: 3, vitamins: 2, fibre: 0, water: 1 },
    blurb: 'Protein-dense fresh cottage cheese great for muscle repair and growth.'
  },
  {
    id: 'chaas',
    name: 'Buttermilk (Chaas)',
    aisle: 'dairy',
    serving: '1 glass',
    price: 15,
    emoji: '🥛',
    color: '#e0f2fe',
    shape: 'cup',
    everydayGroup: 'dairy',
    hydrating: true,
    fibreRich: false,
    nutrients: { carbs: 1, protein: 2, fats: 1, vitamins: 2, fibre: 0, water: 3 },
    blurb: 'Refreshing spiced dairy drink that hydrates and cools digestion effortlessly.'
  },
  {
    id: 'lassi',
    name: 'Sweet Lassi',
    aisle: 'dairy',
    serving: '1 glass',
    price: 25,
    emoji: '🥤',
    color: '#fde68a',
    shape: 'cup',
    everydayGroup: 'dairy',
    hydrating: true,
    fibreRich: false,
    nutrients: { carbs: 2, protein: 2, fats: 2, vitamins: 2, fibre: 0, water: 3 },
    blurb: 'Thick yogurt smoothie blending probiotics with quick energy.'
  },

  // Protein-Rich Foods
  {
    id: 'dal',
    name: 'Dal (Lentils)',
    aisle: 'protein',
    serving: '1 serving',
    price: 30,
    emoji: '🍛',
    color: '#f59e0b',
    shape: 'bowl',
    everydayGroup: 'protein',
    warmGrain: true,
    hydrating: true,
    fibreRich: true,
    nutrients: { carbs: 2, protein: 3, fats: 1, vitamins: 2, fibre: 3, water: 2 },
    blurb: 'Warm plant-protein lentils packed with gut-friendly fibre and iron.'
  },
  {
    id: 'egg',
    name: 'Egg',
    aisle: 'protein',
    serving: '1 piece',
    price: 15,
    emoji: '🥚',
    color: '#fef3c7',
    shape: 'egg',
    everydayGroup: 'protein',
    hydrating: false,
    fibreRich: false,
    nutrients: { carbs: 0, protein: 3, fats: 2, vitamins: 3, fibre: 0, water: 1 },
    blurb: 'Complete amino-acid protein plus brain-boosting vitamins at a tiny ₹15 price.'
  },
  {
    id: 'sprouts',
    name: 'Moong Sprouts',
    aisle: 'protein',
    serving: '1 bowl',
    price: 20,
    emoji: '🥗',
    color: '#65a30d',
    shape: 'bowl',
    everydayGroup: 'protein',
    crunchy: true,
    hydrating: true,
    fibreRich: true,
    nutrients: { carbs: 2, protein: 3, fats: 0, vitamins: 3, fibre: 3, water: 2 },
    blurb: 'Crunchy sprouted beans bursting with plant protein, enzymes, and fibre.'
  },
  {
    id: 'chana',
    name: 'Chickpeas (Chana)',
    aisle: 'protein',
    serving: '1 serving',
    price: 25,
    emoji: '🫘',
    color: '#b45309',
    shape: 'bowl',
    everydayGroup: 'protein',
    hydrating: false,
    fibreRich: true,
    nutrients: { carbs: 2, protein: 3, fats: 1, vitamins: 2, fibre: 3, water: 1 },
    blurb: 'Hearty protein legumes that keep energy steady for hours without sugar spikes.'
  },
  {
    id: 'peanuts',
    name: 'Roasted Peanuts',
    aisle: 'protein',
    serving: '1 small bowl',
    price: 20,
    emoji: '🥜',
    color: '#92400e',
    shape: 'bowl',
    everydayGroup: 'protein',
    crunchy: true,
    hydrating: false,
    fibreRich: true,
    nutrients: { carbs: 1, protein: 3, fats: 3, vitamins: 2, fibre: 2, water: 0 },
    blurb: 'Crunchy healthy fats and protein for sustained afternoon concentration.'
  },

  // Packaged Snacks
  {
    id: 'burger',
    name: 'Burger',
    aisle: 'snacks',
    serving: '1 piece',
    price: 60,
    emoji: '🍔',
    color: '#d97706',
    shape: 'burger',
    everydayGroup: null,
    hydrating: false,
    fibreRich: false,
    nutrients: { carbs: 3, protein: 2, fats: 3, vitamins: 1, fibre: 1, water: 0 },
    blurb: 'Tasty treat, but high in fats & salt and costs ₹60 — enjoy occasionally!'
  },
  {
    id: 'pizza',
    name: 'Pizza',
    aisle: 'snacks',
    serving: '1 serving',
    price: 80,
    emoji: '🍕',
    color: '#ea580c',
    shape: 'pizza',
    everydayGroup: null,
    hydrating: false,
    fibreRich: false,
    nutrients: { carbs: 3, protein: 2, fats: 3, vitamins: 1, fibre: 1, water: 0 },
    blurb: 'Cheesy comfort slice, though pricey (₹80) and low in daily fibre.'
  },
  {
    id: 'chips',
    name: 'Chips',
    aisle: 'snacks',
    serving: '1 packet',
    price: 25,
    emoji: '🥔',
    color: '#eab308',
    shape: 'bag',
    everydayGroup: null,
    crunchy: true,
    hydrating: false,
    fibreRich: false,
    nutrients: { carbs: 2, protein: 0, fats: 3, vitamins: 0, fibre: 1, water: 0 },
    blurb: 'Salty crunch with very few vitamins or hydration — pair carefully!'
  },

  // Sweets & Beverages
  {
    id: 'chocolate',
    name: 'Chocolate',
    aisle: 'sweets',
    serving: '1 bar',
    price: 40,
    emoji: '🍫',
    color: '#581c87',
    shape: 'bar',
    everydayGroup: null,
    hydrating: false,
    fibreRich: false,
    nutrients: { carbs: 3, protein: 0, fats: 3, vitamins: 0, fibre: 0, water: 0 },
    blurb: 'Sweet instant sugar rush, low in vitamins and protein — best as a rare treat.'
  },
  {
    id: 'soft-drink',
    name: 'Soft Drink',
    aisle: 'sweets',
    serving: '1 bottle',
    price: 30,
    emoji: '🥤',
    color: '#9333ea',
    shape: 'bottle',
    everydayGroup: null,
    hydrating: false,
    fibreRich: false,
    nutrients: { carbs: 3, protein: 0, fats: 0, vitamins: 0, fibre: 0, water: 1 },
    blurb: 'Sugary fizz adds empty calories without real nutrition; water hydrates much better!'
  },
  {
    id: 'ice-cream',
    name: 'Ice Cream',
    aisle: 'sweets',
    serving: '1 serving',
    price: 35,
    emoji: '🍨',
    color: '#f472b6',
    shape: 'cone',
    everydayGroup: null,
    hydrating: false,
    fibreRich: false,
    nutrients: { carbs: 3, protein: 1, fats: 3, vitamins: 1, fibre: 0, water: 1 },
    blurb: 'Cool sweet dessert with high sugar & fat — save room for everyday foods first!'
  },
  {
    id: 'water',
    name: 'Water',
    aisle: 'sweets',
    serving: 'Drinking water',
    price: 0,
    emoji: '💧',
    color: '#38bdf8',
    shape: 'bottle',
    everydayGroup: null,
    hydrating: true,
    fibreRich: false,
    nutrients: { carbs: 0, protein: 0, fats: 0, vitamins: 0, fibre: 0, water: 3 },
    blurb: 'FREE & essential! Water carries nutrients to every cell and keeps digestion flowing.'
  },
  {
    id: 'coconut-water',
    name: 'Coconut Water',
    aisle: 'sweets',
    serving: '1 glass',
    price: 20,
    emoji: '🥥',
    color: '#0d9488',
    shape: 'cup',
    everydayGroup: null,
    hydrating: true,
    fibreRich: false,
    nutrients: { carbs: 1, protein: 0, fats: 0, vitamins: 2, fibre: 0, water: 3 },
    blurb: 'Natural electrolytes and refreshing hydration without heavy added sugars.'
  }
];

export const LEVELS = [
  {
    id: 1,
    name: 'Smart Shopper',
    tagline: '3 Varied Meals',
    budget: 200,
    description: 'Shop within ₹200 and build balanced Breakfast, Lunch, and Dinner plates.',
    plates: [
      { id: 'breakfast', title: 'Breakfast', icon: '🌅', hint: 'Start the day with energy & freshness' },
      { id: 'lunch', title: 'Lunch', icon: '☀️', hint: 'Midday fuel with variety & protein' },
      { id: 'dinner', title: 'Dinner', icon: '🌙', hint: 'Comforting evening meal & hydration' }
    ]
  },
  {
    id: 2,
    name: 'Budget Master',
    tagline: 'Smart Value',
    budget: 150,
    description: 'Stretch a tighter ₹150 budget! Compare prices to keep every meal nutritious.',
    plates: [
      { id: 'breakfast', title: 'Breakfast', icon: '🌅', hint: 'Compare prices for smart morning fuel' },
      { id: 'lunch', title: 'Lunch', icon: '☀️', hint: 'Stretch ₹150 with protein & veggies' },
      { id: 'dinner', title: 'Dinner', icon: '🌙', hint: 'Complete the day without overspending' }
    ]
  },
  {
    id: 3,
    name: 'Family Food Planner',
    tagline: 'Shared Meal for 4',
    budget: 400,
    description: 'Plan a ₹400 family dinner tailored to Aarav, Meera, Grandpa & Mom!',
    plates: [
      {
        id: 'aarav',
        title: "Aarav's Plate",
        icon: '🧒',
        hint: 'Loves crunchy veggies or fruit',
        prefCheck: (items) => items.some((f) => f.crunchy && f.everydayGroup === 'produce')
      },
      {
        id: 'meera',
        title: "Meera's Plate",
        icon: '👧',
        hint: 'Needs warm grains & protein',
        prefCheck: (items) =>
          items.some((f) => f.everydayGroup === 'grains') &&
          items.some((f) => f.everydayGroup === 'protein')
      },
      {
        id: 'grandpa',
        title: "Grandpa's Plate",
        icon: '👴',
        hint: 'Prefers fibre-rich food & hydration',
        prefCheck: (items) => items.some((f) => f.fibreRich) && items.some((f) => f.hydrating)
      },
      {
        id: 'mom',
        title: "Mom's Plate",
        icon: '👩',
        hint: 'Enjoys dairy & colourful veggies',
        prefCheck: (items) =>
          items.some((f) => f.everydayGroup === 'dairy') &&
          items.some((f) => f.colourfulVeg)
      }
    ]
  }
];

export const NUTRIENT_GUIDE = [
  {
    id: 'all',
    name: 'All Nutrients Together',
    icon: '🌟',
    color: '#1b7a53',
    mouth: 'Teeth chew food into small pieces while salivary glands release enzymes to start digesting starches.',
    esophagus: 'Smooth muscular waves (peristalsis) gently push chewed food down from the throat into the stomach.',
    stomach: 'Stomach acid and enzymes churn food into a smooth nutrient soup called chyme.',
    liver: 'The liver produces bile (stored in the green gallbladder) to break down fats and processes absorbed nutrients.',
    pancreas: 'The golden pancreas releases powerful enzymes & bicarbonate juice to digest carbs, proteins, and fats.',
    smallIntestine: 'Tiny finger-like villi absorb carbs, proteins, fats, vitamins, and minerals into the bloodstream!',
    largeIntestine: 'Water is absorbed back into your body while fibre keeps your tummy moving cleanly.'
  },
  {
    id: 'carbs',
    name: 'Carbohydrates',
    icon: '⚡',
    color: '#d97706',
    mouth: 'Salivary amylase begins turning complex grain starches into simple sweet sugars.',
    esophagus: 'Swallowed starches glide smoothly down the esophagus in 5–8 seconds.',
    stomach: 'Gentle churning mixes softened grains before releasing them steadily.',
    liver: 'The liver stores extra glucose as glycogen and releases steady blood sugar when you play!',
    pancreas: 'Pancreatic amylase finishes breaking starches into glucose, and insulin helps cells use it.',
    smallIntestine: 'Glucose slips through intestinal villi into your bloodstream for instant brain & play energy!',
    largeIntestine: 'Resistant starches feed friendly gut microbes.'
  },
  {
    id: 'protein',
    name: 'Proteins',
    icon: '💪',
    color: '#dc2626',
    mouth: 'Chewing breaks apart lentils, dairy, or eggs so digestive juices can reach every strand.',
    esophagus: 'Carries chewed protein bites safely into the acidic stomach.',
    stomach: 'Stomach acid + pepsin uncoil tight protein chains into shorter peptides.',
    liver: 'Liver cells rearrange absorbed amino acids into vital body proteins.',
    pancreas: 'Pancreatic trypsin & chymotrypsin snip peptide chains into individual amino acids.',
    smallIntestine: 'Amino acids absorb through villi — the building bricks for growing muscles!',
    largeIntestine: 'Minimal protein remains once healthy absorption finishes.'
  },
  {
    id: 'fats',
    name: 'Fats',
    icon: '🔥',
    color: '#ea580c',
    mouth: 'Chewing warms and coats fats gently before swallowing.',
    esophagus: 'Transports food smoothly toward the stomach.',
    stomach: 'Fats float lightly near the top and trickle slowly into the duodenum.',
    liver: 'Liver & gallbladder squirt green bile salts to emulsify large fat blobs into tiny droplets!',
    pancreas: 'Pancreatic lipase breaks emulsified fat droplets into absorbable fatty acids.',
    smallIntestine: 'Villi absorb fatty acids for long-lasting energy and healthy cell membranes.',
    largeIntestine: 'Almost all healthy fats are absorbed upstream.'
  },
  {
    id: 'vitamins',
    name: 'Vitamins & Minerals',
    icon: '✨',
    color: '#7c3aed',
    mouth: 'Crushing crunchy fruits & colourful veggies unlocks trapped micronutrients.',
    esophagus: 'Delivers vitamin-rich foods quickly into the stomach.',
    stomach: 'Acid releases minerals like iron and calcium so your body can absorb them.',
    liver: 'The liver acts as a vitamin vault, storing Vitamins A, D, B12, and iron!',
    pancreas: 'Releases gentle alkaline juice so acid-sensitive vitamins stay protected in the intestine.',
    smallIntestine: 'Vitamins A, C, B & calcium cross right into blood vessels to guard immunity & bones!',
    largeIntestine: 'Gut microbes even craft extra helpful B and K vitamins here.'
  },
  {
    id: 'fibre',
    name: 'Fibre',
    icon: '🌿',
    color: '#15803d',
    mouth: 'Crunchy plant fibres exercise teeth and gums while slowing down eating.',
    esophagus: 'Fibre-rich bites trigger healthy swallowing waves down the esophagus.',
    stomach: 'Fibre swells softly with water, helping your tummy feel satisfied and steady.',
    liver: 'Soluble fibre binds excess cholesterol-rich bile so the liver keeps blood healthy.',
    pancreas: 'Fibre slows sugar release, keeping the pancreas’s insulin work calm and balanced.',
    smallIntestine: 'Acts like a gentle broom, slowing sugar rushes as nutrients absorb evenly.',
    largeIntestine: 'Fibre feeds helpful gut bacteria and sweeps waste smoothly out!'
  },
  {
    id: 'water',
    name: 'Water',
    icon: '💧',
    color: '#0284c7',
    mouth: 'Water moistens dry grains and powers saliva right from the first sip.',
    esophagus: 'Liquids slide down the esophagus in about 1–2 seconds.',
    stomach: 'Helps enzymes mix and liquefy food effortlessly.',
    liver: 'Water keeps blood flowing cleanly through the liver’s filtration network.',
    pancreas: 'Pancreatic juice is ~98% water, carrying enzymes smoothly into the duodenum!',
    smallIntestine: 'Dissolved vitamins & sugars ride water straight through villi into blood.',
    largeIntestine: 'The large intestine reclaims water so your whole body stays hydrated & alert!'
  }
];

export const BADGE_DEFS = [
  { id: 'rainbow', name: 'Rainbow Basket', icon: '🌈', desc: 'Included all 4 everyday food groups!' },
  { id: 'fibre', name: 'Fibre Friend', icon: '🥦', desc: 'Packed 3+ fibre-rich items!' },
  { id: 'budget', name: 'Budget Whiz', icon: '🪙', desc: 'Used 75%–100% of budget smartly!' },
  { id: 'zerowaste', name: 'Zero-Waste Hero', icon: '♻️', desc: 'Placed every bought item on plates!' },
  { id: 'architect', name: 'Meal Architect', icon: '🍽️', desc: 'Filled every meal plate thoughtfully!' },
  { id: 'comparer', name: 'Smart Comparer', icon: '⚖️', desc: 'Compared 2 foods side-by-side!' },
  { id: 'hydration', name: 'Hydration Hero', icon: '💧', desc: 'Included plain Water or 2+ hydrators!' },
  { id: 'familychef', name: 'Family Masterchef', icon: '👨‍👩‍👧‍👦', desc: 'Satisfied family plate preferences in Lv.3!' }
];

export function evaluateBasket(level, cartMap, plateAssignments, usedCompare) {
  const purchasedItems = [];
  let totalSpent = 0;
  Object.entries(cartMap).forEach(([foodId, qty]) => {
    const food = FOODS.find((f) => f.id === foodId);
    if (!food || qty <= 0) return;
    for (let i = 0; i < qty; i++) {
      purchasedItems.push(food);
      totalSpent += food.price;
    }
  });

  const placedFoodIds = [];
  level.plates.forEach((p) => {
    const arr = plateAssignments[p.id] || [];
    arr.forEach((fid) => placedFoodIds.push(fid));
  });

  // 1. Food-Group Variety (everyday groups: produce, grains, dairy, protein)
  const groupsFound = new Set(purchasedItems.map((f) => f.everydayGroup).filter(Boolean));
  const varietyPct = Math.round((groupsFound.size / 4) * 100);

  // 2. Meal Planning (plates filled + Lv3 preference bonus)
  let filledPlates = 0;
  let prefsMet = 0;
  level.plates.forEach((p) => {
    const items = (plateAssignments[p.id] || []).map((id) => FOODS.find((f) => f.id === id)).filter(Boolean);
    if (items.length > 0) filledPlates += 1;
    if (p.prefCheck && p.prefCheck(items)) prefsMet += 1;
  });
  let planningPct = Math.round((filledPlates / level.plates.length) * 100);
  if (level.id === 3) {
    planningPct = Math.round(((filledPlates / 4) * 0.5 + (prefsMet / 4) * 0.5) * 100);
  }

  // 3. Fibre-Rich Choices
  const fibreCount = purchasedItems.filter((f) => f.fibreRich).length;
  const fibrePct = Math.min(100, Math.round((fibreCount / 3) * 100));

  // 4. Hydration
  const hasPlainWater = (cartMap['water'] || 0) > 0;
  const hydratingCount = purchasedItems.filter((f) => f.hydrating).length;
  const hydrationPct = hasPlainWater
    ? Math.min(100, 70 + hydratingCount * 10)
    : Math.min(80, hydratingCount * 25);

  // 5. Budget Management
  const spendRatio = totalSpent / level.budget;
  let budgetPct = 100;
  if (totalSpent > level.budget) budgetPct = 20;
  else if (spendRatio >= 0.75) budgetPct = 100;
  else if (spendRatio >= 0.45) budgetPct = 82;
  else budgetPct = 60;

  // 6. Food Wastage
  const unplacedCount = Math.max(0, purchasedItems.length - placedFoodIds.length);
  const wastePct = purchasedItems.length === 0 ? 0 : Math.max(20, 100 - unplacedCount * 15);

  const totalScore = Math.round(
    varietyPct * 0.24 +
      planningPct * 0.22 +
      fibrePct * 0.16 +
      hydrationPct * 0.14 +
      budgetPct * 0.12 +
      wastePct * 0.12
  );

  const stars = totalScore >= 85 ? 3 : totalScore >= 62 ? 2 : 1;

  // Earned Badges
  const earnedBadges = [];
  if (groupsFound.size === 4) earnedBadges.push('rainbow');
  if (fibreCount >= 3) earnedBadges.push('fibre');
  if (totalSpent <= level.budget && spendRatio >= 0.75) earnedBadges.push('budget');
  if (purchasedItems.length > 0 && unplacedCount === 0) earnedBadges.push('zerowaste');
  if (filledPlates === level.plates.length) earnedBadges.push('architect');
  if (usedCompare) earnedBadges.push('comparer');
  if (hasPlainWater || hydratingCount >= 2) earnedBadges.push('hydration');
  if (level.id === 3 && prefsMet >= 3) earnedBadges.push('familychef');

  // Personalised Feedback
  const feedback = [];
  if (groupsFound.size === 4) {
    feedback.push('Fantastic variety — you included all 4 everyday food groups (Fruits/Veg, Grains, Dairy, Protein)!');
  } else {
    const missing = ['produce', 'grains', 'dairy', 'protein'].filter((g) => !groupsFound.has(g));
    feedback.push(`Try adding items from missing everyday group(s): ${missing.join(', ')}.`);
  }
  if (!hasPlainWater) {
    feedback.push('Tip: Drinking Water is ₹0 (FREE) in Sweets & Drinks and boosts hydration cleanly!');
  }
  if (unplacedCount > 0) {
    feedback.push(`${unplacedCount} item(s) stayed unplaced in the pantry — assign every item to cut food waste.`);
  }
  if (level.id === 3) {
    feedback.push(`Family preferences satisfied: ${prefsMet} / 4 plates matched each family member's wish.`);
  }
  const junkCount = purchasedItems.filter((f) => f.everydayGroup === null && !f.hydrating).length;
  if (junkCount >= 2) {
    feedback.push('Watch out for packaged snacks/sweets — swapping one for fruit or sprouts boosts nutrition & saves ₹!');
  }

  return {
    totalScore,
    stars,
    totalSpent,
    unplacedCount,
    groupsCount: groupsFound.size,
    fibreCount,
    prefsMet,
    metrics: [
      { label: '🌈 Food-Group Variety', pct: varietyPct, note: `${groupsFound.size}/4 everyday groups` },
      { label: level.id === 3 ? '👨‍👩‍👧‍👦 Family Meal Plan' : '🍽️ Meal Planning', pct: planningPct, note: level.id === 3 ? `${prefsMet}/4 prefs met` : `${filledPlates}/${level.plates.length} plates filled` },
      { label: '🥦 Fibre-Rich Choices', pct: fibrePct, note: `${fibreCount} fibre servings` },
      { label: '💧 Hydration', pct: hydrationPct, note: hasPlainWater ? 'Water included!' : `${hydratingCount} hydrator(s)` },
      { label: '🪙 Budget Management', pct: budgetPct, note: `₹${totalSpent} / ₹${level.budget}` },
      { label: '♻️ Food Wastage', pct: wastePct, note: unplacedCount === 0 ? 'Zero leftovers!' : `${unplacedCount} unplaced` }
    ],
    earnedBadges,
    feedback
  };
}

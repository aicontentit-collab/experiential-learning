/**
 * Photorealistic Botanical Specimen & Counting Lab Data
 * All 7 stages pair DSLR botanical macro photographs (16:9) with auto-zoom focus targets
 * (`targetX`, `targetY` in % photo space) and clickable counting hotspots calibrated directly
 * onto the photographed plant parts.
 */

export const BOTANY_STAGES = [
  {
    id: 'seed',
    stepNum: 1,
    tabLabel: '1. Seed',
    badge: 'Stage 1 · Germination & Embryo',
    title: 'Sprouting Seed & Cotyledons',
    photoUrl: '/assets/plant-real/stage-1-seed.jpg',
    description:
      'Water softens the brown seed coat so the stored-food halves (cotyledons) split open and fuel the very first white root and green shoot.',
    bannerDefault: 'Inspect the splitting seed & primary root, then count both cotyledon halves!',
    focusSteps: [
      {
        id: 'wide',
        label: '🔭 Macro Seed Overview (Count Halves)',
        hint: 'Zoomed onto the splitting seed so you can tap both cotyledon halves to count!',
        zoom: 1.55,
        targetX: 50,
        targetY: 48,
        pin: null
      },
      {
        id: 'coat',
        label: '🔍 Zoom: Splitting Seed Coat & Halves',
        hint: 'Look closely at the torn brown seed coat revealing two plump creamy-tan cotyledons.',
        zoom: 2.25,
        targetX: 48,
        targetY: 49,
        pin: { x: 48, y: 48, label: 'Seed Coat & 2 Cotyledons' }
      },
      {
        id: 'radicle',
        label: '🔍 Zoom: Emerging Radicle Root Tip',
        hint: 'The crisp ivory-white primary radicle root grows downward first to anchor and sip water.',
        zoom: 2.35,
        targetX: 55,
        targetY: 71,
        pin: { x: 55, y: 71, label: 'Primary Radicle Root' }
      },
      {
        id: 'shoot',
        label: '🔍 Zoom: Tender Green Hook Shoot',
        hint: 'The curved green shoot lifts tiny folded leaves upward toward morning sunlight.',
        zoom: 2.35,
        targetX: 56,
        targetY: 30,
        pin: { x: 56, y: 27, label: 'Young Green Hook Shoot' }
      }
    ],
    countTask: {
      prompt: 'Tap both stored-food seed halves (cotyledons) inside the split seed:',
      nounSingular: 'cotyledon',
      nounPlural: 'cotyledons',
      targetCount: 2,
      choices: [1, 2, 3],
      hotspots: [
        { id: 'c1', x: 50, y: 42, name: 'Upper Cotyledon Half' },
        { id: 'c2', x: 49, y: 55, name: 'Lower Cotyledon Half' }
      ]
    },
    fact: 'Dicot seeds like beans and peas split into 2 nutrient-packed halves (cotyledons) that fuel early growth before green leaves appear!'
  },
  {
    id: 'roots',
    stepNum: 2,
    tabLabel: '2. Roots',
    badge: 'Stage 2 · Underground Root Network',
    title: 'Taproot, Lateral Roots & Root Hairs',
    photoUrl: '/assets/plant-real/stage-2-roots.jpg',
    description:
      'Underground roots branch outward through moist dark soil, using microscopic root hairs and clinging water droplets to feed the plant.',
    bannerDefault: 'Zoom into the glistening root hairs and tap all 6 major side roots!',
    focusSteps: [
      {
        id: 'wide',
        label: '🔭 Macro Root Overview (Count Roots)',
        hint: 'Framed cleanly on the underground root system—tap all 6 side roots to count!',
        zoom: 1.25,
        targetX: 50,
        targetY: 52,
        pin: null
      },
      {
        id: 'taproot',
        label: '🔍 Zoom: Central Taproot & Stem Base',
        hint: 'Follow the thick central taproot lifting absorbed water straight into the green stem.',
        zoom: 2.2,
        targetX: 50,
        targetY: 36,
        pin: { x: 50, y: 34, label: 'Central Taproot Transport' }
      },
      {
        id: 'hairs',
        label: '🔍 Zoom: Fine Root Hairs & Dew Drops',
        hint: 'Notice delicate hair-like rootlets and tiny water droplets clinging along the soil.',
        zoom: 2.5,
        targetX: 35,
        targetY: 56,
        pin: { x: 35, y: 57, label: 'Root Hairs & Water Droplets' }
      }
    ],
    countTask: {
      prompt: 'Tap all 6 major branching side roots spreading left and right:',
      nounSingular: 'lateral root',
      nounPlural: 'lateral roots',
      targetCount: 6,
      choices: [4, 6, 8],
      hotspots: [
        { id: 'r1', x: 34, y: 41, name: 'Upper-Left Lateral Root' },
        { id: 'r2', x: 34, y: 59, name: 'Mid-Left Lateral Root' },
        { id: 'r3', x: 40, y: 73, name: 'Lower-Left Lateral Root' },
        { id: 'r4', x: 66, y: 39, name: 'Upper-Right Lateral Root' },
        { id: 'r5', x: 66, y: 53, name: 'Mid-Right Lateral Root' },
        { id: 'r6', x: 62, y: 70, name: 'Lower-Right Lateral Root' }
      ]
    },
    fact: 'Fine root hairs multiply underground surface area by more than 10x so the plant can sip water even from damp soil grains!'
  },
  {
    id: 'leaves',
    stepNum: 3,
    tabLabel: '3. Leaves',
    badge: 'Stage 3 · Stem Nodes & Photosynthesis',
    title: 'Growing Stem & Sunlight-Catching Leaves',
    photoUrl: '/assets/plant-real/stage-3-leaves.jpg',
    description:
      'Firm green stems hold textured serrated leaves outward like solar panels so vascular leaf veins and chlorophyll can turn sunlight into sugar.',
    bannerDefault: 'Zoom in on crisp leaf veins & stem nodes, then count all 6 true leaves!',
    focusSteps: [
      {
        id: 'wide',
        label: '🔭 Macro Seedling View (Count Leaves)',
        hint: 'See all 6 balanced green leaves clearly—tap each leaf one by one to count!',
        zoom: 1.22,
        targetX: 50,
        targetY: 46,
        pin: null
      },
      {
        id: 'veins',
        label: '🔍 Zoom: Leaf Veins & Morning Dew',
        hint: 'Macro view showing branching leaf veins delivering water across the sunlit leaf blade.',
        zoom: 2.35,
        targetX: 62,
        targetY: 43,
        pin: { x: 63, y: 43, label: 'Leaf Veins (Xylem & Phloem)' }
      },
      {
        id: 'node',
        label: '🔍 Zoom: Upright Stem & Leaf Petioles',
        hint: 'Each pair of leaves grows cleanly from a stem node via a slender petiole stalk.',
        zoom: 2.35,
        targetX: 50,
        targetY: 56,
        pin: { x: 50, y: 55, label: 'Stem Node & Petioles' }
      }
    ],
    countTask: {
      prompt: 'Tap every true green leaf on this young plant one by one:',
      nounSingular: 'leaf',
      nounPlural: 'leaves',
      targetCount: 6,
      choices: [5, 6, 7],
      hotspots: [
        { id: 'l1', x: 41, y: 22, name: 'Top-Left Leaf' },
        { id: 'l2', x: 59, y: 22, name: 'Top-Right Leaf' },
        { id: 'l3', x: 36, y: 42, name: 'Mid-Left Leaf' },
        { id: 'l4', x: 64, y: 43, name: 'Mid-Right Leaf' },
        { id: 'l5', x: 38, y: 65, name: 'Lower-Left Leaf' },
        { id: 'l6', x: 61, y: 65, name: 'Lower-Right Leaf' }
      ]
    },
    fact: 'Counting leaves tracks plant vigor—more sunlit green leaves produce more glucose fuel for buds, flowers, and fruit!'
  },
  {
    id: 'bud',
    stepNum: 4,
    tabLabel: '4. Bud',
    badge: 'Stage 4 · Protected Flower Bud',
    title: 'Closed Flower Bud & Protective Sepals',
    photoUrl: '/assets/plant-real/stage-4-bud.jpg',
    description:
      'Before blooming open, sharp pointed green sepals wrap tightly around delicate developing coral-pink petals inside the bud.',
    bannerDefault: 'Zoom closely onto the unfolding bud tip and count all 5 green sepals!',
    focusSteps: [
      {
        id: 'wide',
        label: '🔭 Macro Bud View (Count Sepals)',
        hint: 'Framed tightly on the flower bud—tap all 5 pointed green sepals around its base!',
        zoom: 1.45,
        targetX: 50,
        targetY: 44,
        pin: null
      },
      {
        id: 'tip',
        label: '🔍 Zoom: Folded Coral-Pink Petal Tip',
        hint: 'Macro focus onto tightly spiraled petals peeking cleanly through the top opening.',
        zoom: 2.45,
        targetX: 49.5,
        targetY: 31,
        pin: { x: 49.5, y: 30, label: 'Unfolding Petal Spiral' }
      },
      {
        id: 'calyx',
        label: '🔍 Zoom: 5 Protective Green Sepals (Calyx)',
        hint: 'Five green pointed sepals form a protective crown shielding the bud.',
        zoom: 2.15,
        targetX: 50,
        targetY: 46,
        pin: { x: 50, y: 50, label: 'Protective Green Sepals' }
      }
    ],
    countTask: {
      prompt: 'Tap each of the 5 pointed green sepals cradling the bud:',
      nounSingular: 'sepal',
      nounPlural: 'sepals',
      targetCount: 5,
      choices: [4, 5, 6],
      hotspots: [
        { id: 's1', x: 36, y: 39, name: 'Outer-Left Sepal' },
        { id: 's2', x: 43.5, y: 46, name: 'Front-Left Sepal' },
        { id: 's3', x: 54.5, y: 46, name: 'Front-Right Sepal' },
        { id: 's4', x: 56.5, y: 26, name: 'Back-Right Sepal Tip' },
        { id: 's5', x: 64.5, y: 38, name: 'Outer-Right Sepal' }
      ]
    },
    fact: 'All the green sepals together form the "calyx"—a sturdy green shield that protects baby petals from cold dew and hungry insects!'
  },
  {
    id: 'hibiscus',
    stepNum: 5,
    tabLabel: '5. Hibiscus (5)',
    badge: 'Stage 5 · Petal Counting Lab I',
    title: 'Blooming Hibiscus — Count 5 Petals',
    photoUrl: '/assets/plant-real/stage-5-hibiscus.jpg',
    description:
      'Vibrant red-coral petals attract pollinators inward toward nectar, while the central stamen holds golden pollen grains and crimson stigma pads.',
    bannerDefault: 'Zoom to the golden pollen stamen, then tap all 5 Hibiscus petals!',
    focusSteps: [
      {
        id: 'wide',
        label: '🔭 Full 5-Petal Bloom (Count Petals)',
        hint: 'See all 5 symmetrical coral-red petals—tap each petal directly to count!',
        zoom: 1.18,
        targetX: 50,
        targetY: 50,
        pin: null
      },
      {
        id: 'stamen',
        label: '🔍 Zoom: Golden Pollen Anthers & Stigma',
        hint: 'Macro view of bright yellow pollen anthers dusting the central floral column.',
        zoom: 2.6,
        targetX: 50,
        targetY: 49,
        pin: { x: 50, y: 49, label: 'Pollen Anthers & Stigma Pads' }
      },
      {
        id: 'petal',
        label: '🔍 Zoom: Top Petal Veins & Nectar Guide',
        hint: 'Notice dark crimson landing lines near the throat guiding bees straight toward pollen.',
        zoom: 2.1,
        targetX: 50,
        targetY: 28,
        pin: { x: 50, y: 24, label: 'Silky Petal Veins' }
      }
    ],
    countTask: {
      prompt: 'Tap every coral-red petal directly on the Hibiscus photograph:',
      nounSingular: 'petal',
      nounPlural: 'petals',
      targetCount: 5,
      choices: [4, 5, 6],
      hotspots: [
        { id: 'h1', x: 50, y: 23, name: 'Top Petal' },
        { id: 'h2', x: 65, y: 43, name: 'Right Petal' },
        { id: 'h3', x: 59, y: 74, name: 'Bottom-Right Petal' },
        { id: 'h4', x: 41, y: 74, name: 'Bottom-Left Petal' },
        { id: 'h5', x: 35, y: 43, name: 'Left Petal' }
      ]
    },
    fact: 'Many dicot flowers like hibiscus, apple blossoms, and wild roses grow petals in natural sets of 5!'
  },
  {
    id: 'cosmos',
    stepNum: 6,
    tabLabel: '6. Cosmos (8)',
    badge: 'Stage 6 · Petal Counting Lab II',
    title: 'Blooming Cosmos — Count 8 Petals',
    photoUrl: '/assets/plant-real/stage-6-cosmos.jpg',
    description:
      'Different flowering plants arrange petals in unique mathematical symmetry! Compare this 8-petal Cosmos ring against the 5-petal Hibiscus.',
    bannerDefault: 'Zoom to the golden disc florets, then count all 8 Cosmos petals!',
    focusSteps: [
      {
        id: 'wide',
        label: '🔭 Full 8-Petal Ring (Count Petals)',
        hint: 'All 8 Cosmos petals framed cleanly—tap around the circle to count all 8!',
        zoom: 1.18,
        targetX: 50,
        targetY: 50,
        pin: null
      },
      {
        id: 'disc',
        label: '🔍 Zoom: Golden Pollen Disc Florets',
        hint: 'Up close, the yellow button center is a honeycomb of dozens of tiny nectar-rich florets!',
        zoom: 2.65,
        targetX: 50,
        targetY: 50,
        pin: { x: 50, y: 50, label: 'Tiny Pollen Disc Florets' }
      }
    ],
    countTask: {
      prompt: 'Tap all 8 Cosmos petals around the ring one by one to count them:',
      nounSingular: 'petal',
      nounPlural: 'petals',
      targetCount: 8,
      choices: [6, 8, 10],
      hotspots: [
        { id: 'd1', x: 50, y: 24, name: 'Top (12 o’clock) Petal' },
        { id: 'd2', x: 60.5, y: 31, name: 'Top-Right Petal' },
        { id: 'd3', x: 65, y: 50.5, name: 'Right (3 o’clock) Petal' },
        { id: 'd4', x: 60.5, y: 70, name: 'Bottom-Right Petal' },
        { id: 'd5', x: 50, y: 77, name: 'Bottom (6 o’clock) Petal' },
        { id: 'd6', x: 39.5, y: 70, name: 'Bottom-Left Petal' },
        { id: 'd7', x: 35, y: 50, name: 'Left (9 o’clock) Petal' },
        { id: 'd8', x: 39.5, y: 31, name: 'Top-Left Petal' }
      ]
    },
    fact: 'Both 5 (Hibiscus) and 8 (Cosmos) are classic Fibonacci numbers—nature uses them to pack petals & seeds without crowding!'
  },
  {
    id: 'pod',
    stepNum: 7,
    tabLabel: '7. Pea Pod Seeds',
    badge: 'Stage 7 · Fruit & Next-Generation Seeds',
    title: 'Open Pea Pod — Count the Seeds Inside',
    photoUrl: '/assets/plant-real/stage-7-pod.jpg',
    description:
      'After pollination succeeds, the flower base matures into a protective fruit pod packed with plump new seeds ready to sprout another generation.',
    bannerDefault: 'Zoom right inside the open green pea pod and count all 6 plump seeds!',
    focusSteps: [
      {
        id: 'wide',
        label: '🔭 Open Pea Pod (Count 6 Seeds)',
        hint: 'Zoomed cleanly on the open green pod—tap each plump green pea seed to count!',
        zoom: 1.38,
        targetX: 52,
        targetY: 50,
        pin: null
      },
      {
        id: 'seeds',
        label: '🔍 Zoom: Plump Seeds Along Pod Seam',
        hint: 'Look along the bottom seam of the pod to see the tiny stalk connecting each pea seed.',
        zoom: 2.2,
        targetX: 52,
        targetY: 50,
        pin: { x: 52, y: 50, label: 'Seed Row & Seam Attachment' }
      }
    ],
    countTask: {
      prompt: 'Tap every round green pea seed sitting inside the open pod:',
      nounSingular: 'seed',
      nounPlural: 'seeds',
      targetCount: 6,
      choices: [5, 6, 7],
      hotspots: [
        { id: 'p1', x: 29.8, y: 50.5, name: 'Pea Seed #1' },
        { id: 'p2', x: 38.6, y: 49.5, name: 'Pea Seed #2' },
        { id: 'p3', x: 47.4, y: 49.8, name: 'Pea Seed #3' },
        { id: 'p4', x: 56.2, y: 50.2, name: 'Pea Seed #4' },
        { id: 'p5', x: 65.0, y: 50.5, name: 'Pea Seed #5' },
        { id: 'p6', x: 74.2, y: 51.0, name: 'Pea Seed #6' }
      ]
    },
    fact: 'Counting the seeds in one fruit shows multiplication in nature: 6 peas can sprout 6 whole new plants—each growing dozens of pods!'
  }
];

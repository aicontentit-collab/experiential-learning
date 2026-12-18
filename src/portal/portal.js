import '@fontsource/nunito/600.css';
import '@fontsource/nunito/700.css';
import '@fontsource/nunito/800.css';
import '@fontsource/nunito/900.css';
import './portal.css';
import { getActiveInviteCode } from '../utils/LeaderboardClient.js';

const PORTAL_APPS = [
  {
    id: 'eyewear-entrepreneur',
    title: 'Optic Emporium — The Eyewear Entrepreneur',
    href: '/games/eyewear-entrepreneur.html',
    category: 'game',
    categories: ['game'],
    featured: true,
    badge: 'FINAL GAME • PLAYABLE',
    subject: 'Science + Maths + Entrepreneurship',
    coverUrl: '/assets/covers/eyewear-entrepreneur.jpg',
    description:
      'Run your own eyewear store! Greet customers, try 12 real shelf frames, look through their eyes in full-screen POV on the E F P T O Z wall chart, tune Concave (−) & Convex (+) focus, manage crates, and price for profit & satisfaction.',
    outcomes: ['Myopia & Hypermetropia', 'Customer POV Focus', 'Unit Economics & Upgrades'],
    cta: 'Play Final Game →'
  },
  {
    id: 'little-botanist-garden',
    title: 'Little Botanist Garden — From Seed to Plant',
    href: '/games/little-botanist-garden.html',
    category: 'game',
    categories: ['game', 'nature'],
    featured: false,
    badge: 'INTERACTIVE GAME • GRADES 1–2',
    subject: 'Nature Explorer • Plant Life Cycle',
    coverUrl: '/assets/covers/little-botanist-garden.jpg',
    description:
      'Plant a Magic Bean, Sunflower, or Tomato seed! Dig, cover, and water the soil, balance Sunlight, Water & Air across a 10-week Day/Night cycle, measure growth with a ruler, and unlock all 10 Plant Diary stages.',
    outcomes: ['10-Week Life Cycle', 'Sunlight, Water & Air', 'Growth Diary & Ruler'],
    cta: 'Play Garden Game →'
  },
  {
    id: 'real-botany-lab',
    title: 'Real Botanist Lab — Photo Plant Cycle & Counter (1–30)',
    href: '/games/real-botany-lab.html',
    category: 'game',
    categories: ['game', 'nature', 'maths'],
    featured: false,
    badge: 'REAL PHOTO GAME • GRADES 1–2',
    subject: 'Nature + Counting (1–30)',
    coverUrl: '/assets/covers/real-botany-lab.jpg',
    description:
      'Plant seeds, watch your baby sprout and green leaves grow in real garden photos, then tap to count 5 blooming flowers, 20 leaves across all flowers, and 30 colorful petals out loud!',
    outcomes: ['Grow 5 Real Flowers', 'Count 20 Leaves', 'Count Petals 1–30'],
    cta: 'Play Photo Plant Game →'
  },
  {
    id: 'petal-market',
    title: 'Petal Market — Flower Shop Maths & Counting',
    href: '/games/petal-market.html',
    category: 'game',
    categories: ['game', 'nature', 'maths'],
    featured: false,
    badge: 'REAL PHOTO SHOP • GRADES 1–4',
    subject: 'Maths + Money + Counting',
    coverUrl: '/assets/covers/petal-market.jpg',
    description:
      'Take Mom’s ₹10 or ₹20 pocket money to a sunlit flower shop! Pick from 5 real flowers (₹1 to ₹5), pay with coins & notes for change, and count every single flower out loud (1, 2, 3...) before stepping out!',
    outcomes: ['₹1–₹5 Budget Shopping', 'Coins & Change Maths', 'Voice-Guided 1–20 Counting'],
    cta: 'Play Flower Shop →'
  },
  {
    id: 'smart-food-shopper',
    title: 'The Smart Food Shopper — Supermarket Adventure',
    href: '/games/smart-food-shopper.html',
    category: 'game',
    categories: ['game', 'nature', 'maths'],
    featured: false,
    badge: '3D GAME • GRADES 4–5',
    subject: 'Nutrition + Digestion + Budget Math',
    coverUrl: '/assets/covers/smart-food-shopper.jpg',
    description:
      'Explore a smooth 3D supermarket across 6 colour-coded aisles, compare foods side-by-side within your ₹ budget, plate balanced meals, watch glowing nutrients travel through the 3D digestive system, and earn 8 badges!',
    outcomes: ['6 Supermarket Aisles', '3D Digestive Flow', 'Budget & Nutrition Score'],
    cta: 'Play Food Shopper →'
  },
  {
    id: 'hydro-power-game',
    title: 'Hydro Power Quest — Water to Electricity (3D)',
    href: '/games/hydro-power-game.html',
    category: 'game',
    categories: ['game', 'sim3d', 'nature'],
    featured: false,
    badge: '3D PHYSICS GAME • STEP-BY-STEP',
    subject: 'Science + Energy • Dam to City Grid',
    coverUrl: '/assets/covers/hydro-power-game.jpg',
    description:
      'Explore a live 3D hydroelectric power plant cutaway! Follow an 8-step guided tour from reservoir to city grid, control intake, wicket & spillway flood gates, inspect pressure heatmaps, and watch reservoir drain and downstream riverside flooding in real time.',
    outcomes: ['8-Step Guided Tour', 'X-Ray Cutaway & Heatmap', 'Spillway & Flood Physics'],
    cta: 'Open HydroForge 3D →'
  },
  {
    id: 'eye-explorer',
    title: '3D Human Eye Model',
    href: '/sims/eye-explorer.html',
    category: 'sim3d',
    categories: ['sim3d'],
    featured: false,
    badge: '3D MODEL • HIGH GRAPHIC',
    subject: 'Biology • Eye Anatomy',
    coverUrl: '/assets/covers/eye-explorer.jpg',
    description:
      'Orbit a bright, high-graphic 3D model of the human eye. Switch between Cutaway & Full Eye, compare Normal, Myopia, and Hypermetropia shapes, and click any structure to inspect it.',
    outcomes: ['3D Cutaway', 'Cornea & Retina', 'Eye Shapes'],
    cta: 'Open 3D Eye →'
  },
  {
    id: 'plant-explorer',
    title: 'Plant Explorer 3D — Interactive Plant Model',
    href: '/sims/plant-explorer.html',
    category: 'sim3d',
    categories: ['sim3d', 'nature'],
    featured: false,
    badge: '3D MODEL • HIGH GRAPHIC',
    subject: 'Biology • Plant Science',
    coverUrl: '/assets/covers/plant-explorer.jpg',
    description:
      'Spin, zoom, and peek underground in a sunlit 3D garden! Explore all 8 plant parts — Seed, Roots, Stem, Leaves, Bud, Flower, Fruit & Seeds — with 5 live animations and voice narration.',
    outcomes: ['8 Plant Parts', 'Peek Underground Soil', '5 Live Animations'],
    cta: 'Open 3D Plant →'
  },
  {
    id: 'digestive-explorer',
    title: '3D Human Digestive System — Interactive Model',
    href: '/sims/digestive-explorer.html',
    category: 'sim3d',
    categories: ['sim3d', 'nature'],
    featured: false,
    badge: '3D MODEL • HIGH GRAPHIC',
    subject: 'Biology • Digestive Anatomy',
    coverUrl: '/assets/covers/digestive-explorer.jpg',
    description:
      'Orbit a bright, studio-lit 3D model of the human digestive system. Click the bottom organ buttons or labels to zoom directly onto the Mouth, Esophagus, Stomach, Liver, Pancreas, Small Intestine, and Large Intestine.',
    outcomes: ['7 Digestive Organs', 'Click-to-Zoom Parts', 'Clean Studio View'],
    cta: 'Open 3D Digestive System →'
  },
  {
    id: 'digestive-process',
    title: '3D Digestion System Complete Process',
    href: '/sims/digestive-process.html',
    category: 'sim3d',
    categories: ['sim3d', 'nature'],
    featured: false,
    badge: '3D SIMULATION • STEP-BY-STEP',
    subject: 'Biology • Complete Digestion Process',
    coverUrl: '/assets/covers/digestive-process.jpg',
    description:
      'Pick 1 of 5 foods and watch the complete digestion process step-by-step in 3D: chewing & saliva mixing, peristalsis inside the esophagus, stomach HCl acid reactions, liver bile, pancreas enzymes & intestinal absorption.',
    outcomes: ['5 Foods · 7 Steps', 'Animated Digestion Process', 'Clean Studio View'],
    cta: 'Open Complete Process →'
  },
  {
    id: 'digestive-skeleton',
    title: '3D Digestive System & Skeleton — Full Atlas',
    href: '/sims/digestive-skeleton.html',
    category: 'sim3d',
    categories: ['sim3d', 'nature'],
    featured: false,
    badge: '3D ATLAS • SKELETON + DIGESTION',
    subject: 'Biology • Anatomy & Digestion',
    coverUrl: '/assets/covers/digestive-skeleton.jpg',
    description:
      'Explore the complete 3D human skeleton (cranium, hinged chewing jaw, ribcage, spine, pelvis & limbs) together with the 7-step digestive process and 13 labeled anatomical callouts on a bright studio backdrop.',
    outcomes: ['Full Skeleton + Organs', '7-Step Digestion', '13 Interactive Labels'],
    cta: 'Open Full Atlas →'
  },
  {
    id: 'digestive-body',
    title: '3D Human Body & Digestion — Full Silhouette',
    href: '/sims/digestive-body.html',
    category: 'sim3d',
    categories: ['sim3d', 'nature'],
    featured: false,
    badge: '3D BODY • NO BONES',
    subject: 'Biology • Human Body & Digestion',
    coverUrl: '/assets/covers/digestive-body.jpg',
    description:
      'Explore a seamless, continuous full human body silhouette from face, neck, chest, belly, arms & hands down to hips, legs & feet — with zero bones and the complete 7-step digestion process inside.',
    outcomes: ['Continuous Body Outline', 'Head-to-Foot Silhouette', '7-Step Digestion Inside'],
    cta: 'Open Full Body 3D →'
  },
  {
    id: 'unit-economics',
    title: 'Unit Economics & Break-Even Lab',
    href: '/sims/unit-economics.html',
    category: 'maths',
    categories: ['maths'],
    featured: false,
    badge: 'INTERACTIVE LAB',
    subject: 'Maths • Financial Literacy',
    coverUrl: '/assets/covers/unit-economics.jpg',
    description:
      'Experiment with lens cost, frame cost, selling price, fixed monthly rent, and daily customer volume to master unit profit, gross margin %, and break-even curves.',
    outcomes: ['Cost & Margin', 'Break-Even Point', 'Monthly Profit'],
    cta: 'Open Economics Lab →'
  }
];

function renderCatalog(filterCat = 'all') {
  const activeInvite = getActiveInviteCode();
  const inviteBanner = document.getElementById('invite-active-banner');
  if (inviteBanner) {
    if (activeInvite) {
      inviteBanner.classList.remove('hidden');
      inviteBanner.innerHTML = `
        <span>🎯 Challenge Invite Active: <strong>${activeInvite}</strong> — Choose a game or simulation &amp; submit your score to the leaderboard!</span>
        <a class="admin-nav-pill" href="/games/eyewear-entrepreneur.html?invite=${encodeURIComponent(activeInvite)}">Play Optic Emporium →</a>
      `;
    } else {
      inviteBanner.classList.add('hidden');
    }
  }

  const grid = document.getElementById('catalog-grid');
  const items =
    filterCat === 'all'
      ? PORTAL_APPS
      : PORTAL_APPS.filter((a) => (a.categories ? a.categories.includes(filterCat) : a.category === filterCat));
  const nonFeaturedCount = items.filter((a) => !a.featured).length;
  grid.classList.toggle('two-col', nonFeaturedCount === 2 || nonFeaturedCount === 4);

  grid.innerHTML = items
    .map((app) => {
      const appHref = activeInvite
        ? `${app.href}?invite=${encodeURIComponent(activeInvite)}`
        : app.href;

      return `
        <article class="app-card ${app.featured ? 'featured-card' : ''}">
          <div class="card-thumb">
            <img class="card-cover-img" src="${app.coverUrl}" alt="${app.title}" loading="${app.featured ? 'eager' : 'lazy'}" />
            <span class="card-badge ${app.featured ? 'final' : 'light-badge'}">${app.badge}</span>
          </div>
          <div class="card-body">
            <div class="card-subject">${app.subject}</div>
            <h2>${app.title}</h2>
            <p>${app.description}</p>
            <div class="outcome-pills">
              ${app.outcomes.map((o) => `<span>${o}</span>`).join('')}
            </div>
            <a class="launch-btn ${app.featured ? 'primary' : ''}" href="${appHref}">${app.cta}</a>
          </div>
        </article>
      `;
    })
    .join('');

  document.querySelectorAll('.launch-btn').forEach((link) => {
    link.addEventListener('click', () => {
      if (window.innerWidth <= 920 && link.getAttribute('href')?.includes('eyewear-entrepreneur')) {
        if (screen.orientation && typeof screen.orientation.lock === 'function') {
          screen.orientation.lock('landscape').catch(() => {});
        }
      }
    });
  });
}

document.querySelectorAll('.filter-tab').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.filter-tab').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    renderCatalog(btn.dataset.cat);
  });
});

renderCatalog('all');

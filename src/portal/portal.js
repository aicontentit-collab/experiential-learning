import '@fontsource/nunito/600.css';
import '@fontsource/nunito/700.css';
import '@fontsource/nunito/800.css';
import '@fontsource/nunito/900.css';
import './portal.css';
import { getTransparentCharacterSprite } from '../utils/SpriteKeyer.js';
import { getActiveInviteCode } from '../utils/LeaderboardClient.js';

function eyeModelSVG() {
  return `
    <svg class="light-thumb-svg" viewBox="0 0 360 190" aria-hidden="true">
      <defs>
        <radialGradient id="sclera3d" cx="42%" cy="38%" r="60%">
          <stop offset="0%" stop-color="#ffffff"/>
          <stop offset="70%" stop-color="#eef2f7"/>
          <stop offset="100%" stop-color="#cbd5e1"/>
        </radialGradient>
        <radialGradient id="iris3d" cx="45%" cy="40%" r="55%">
          <stop offset="0%" stop-color="#9a6b3b"/>
          <stop offset="65%" stop-color="#4a2e1b"/>
          <stop offset="100%" stop-color="#27170d"/>
        </radialGradient>
        <linearGradient id="corneaGlass" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#e0f2fe" stop-opacity="0.9"/>
          <stop offset="100%" stop-color="#7dd3fc" stop-opacity="0.35"/>
        </linearGradient>
      </defs>
      <!-- Soft shadow on studio floor -->
      <ellipse cx="180" cy="166" rx="76" ry="12" fill="#cbbfae" opacity="0.55"/>
      <!-- Optic nerve -->
      <path d="M 244,96 Q 282,102 312,114" fill="none" stroke="#e4b98c" stroke-width="18" stroke-linecap="round"/>
      <!-- Main eyeball globe -->
      <circle cx="180" cy="92" r="64" fill="url(#sclera3d)" stroke="#94a3b8" stroke-width="2"/>
      <!-- Cutaway retina interior slice -->
      <path d="M 180,28 A 64,64 0 0,1 244,92 A 64,64 0 0,1 180,156 Z" fill="#9f2a30" stroke="#7f1d1d" stroke-width="2"/>
      <path d="M 180,35 A 57,57 0 0,1 237,92 A 57,57 0 0,1 180,149 Z" fill="#c94b3b"/>
      <!-- Cornea dome + Iris + Crystalline lens -->
      <ellipse cx="122" cy="92" rx="16" ry="38" fill="url(#corneaGlass)" stroke="#38bdf8" stroke-width="2"/>
      <ellipse cx="136" cy="92" rx="10" ry="32" fill="url(#iris3d)"/>
      <ellipse cx="136" cy="92" rx="4.5" ry="14" fill="#0f172a"/>
      <ellipse cx="155" cy="92" rx="11" ry="25" fill="#bae6fd" opacity="0.88" stroke="#0284c7" stroke-width="1.6"/>
      <!-- Specular catchlight -->
      <ellipse cx="120" cy="76" rx="4" ry="8" fill="#ffffff" opacity="0.9"/>
    </svg>
  `;
}

function digestiveModelSVG() {
  return `
    <svg class="light-thumb-svg" viewBox="0 0 360 190" aria-hidden="true">
      <defs>
        <radialGradient id="digBgGlow" cx="50%" cy="50%" r="55%">
          <stop offset="0%" stop-color="#e0d6c6" stop-opacity="0.85"/>
          <stop offset="100%" stop-color="#c9bfb0" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="torsoGlass" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#f0f9ff" stop-opacity="0.78"/>
          <stop offset="100%" stop-color="#bae6fd" stop-opacity="0.28"/>
        </linearGradient>
        <linearGradient id="liverGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#8b2630"/>
          <stop offset="100%" stop-color="#4c1016"/>
        </linearGradient>
        <linearGradient id="stomachGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#cf535e"/>
          <stop offset="100%" stop-color="#85222c"/>
        </linearGradient>
        <linearGradient id="colonGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#963e44"/>
          <stop offset="100%" stop-color="#5c1d22"/>
        </linearGradient>
      </defs>
      <ellipse cx="180" cy="96" rx="112" ry="82" fill="url(#digBgGlow)"/>
      <ellipse cx="180" cy="176" rx="68" ry="8" fill="#bfb29f" opacity="0.55"/>
      <!-- Translucent 3D Human Torso Silhouette -->
      <path d="M156,18 C156,9 204,9 204,18 L202,34 C224,38 238,52 236,76 L232,158 C231,168 129,168 128,158 L124,76 C122,52 136,38 158,34 Z"
        fill="url(#torsoGlass)" stroke="#94a3b8" stroke-width="1.6"/>
      <!-- Oesophagus -->
      <path d="M180,22 L180,68 C180,74 186,76 192,76" fill="none" stroke="#c7525b" stroke-width="7" stroke-linecap="round"/>
      <!-- Bi-lobed Deep Maroon Liver & Emerald Gallbladder -->
      <path d="M138,76 C138,62 162,60 184,68 C178,80 156,88 138,88 Z" fill="url(#liverGrad)" stroke="#3f0c12" stroke-width="1.2"/>
      <ellipse cx="160" cy="86" rx="7" ry="4.5" transform="rotate(-18 160 86)" fill="#1b7f4b"/>
      <!-- Golden Pancreas -->
      <ellipse cx="184" cy="96" rx="18" ry="6" transform="rotate(-8 184 96)" fill="#e0a445" stroke="#a16207" stroke-width="1"/>
      <!-- J-Shaped Crimson Stomach -->
      <path d="M188,70 C208,68 218,84 210,98 C202,110 182,106 175,98 C182,92 190,82 188,70 Z"
        fill="url(#stomachGrad)" stroke="#6e1922" stroke-width="1.3"/>
      <!-- Haustrated Large Intestine Frame + Rectum -->
      <path d="M148,150 L146,112 C146,104 214,104 214,112 L212,148 C212,154 180,152 180,158 L180,170"
        fill="none" stroke="url(#colonGrad)" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>
      <!-- Coiled Terracotta Small Intestine -->
      <path d="M162,118 C174,114 198,118 196,125 C194,132 164,127 164,134 C164,141 196,136 195,143 C194,149 166,148 160,146"
        fill="none" stroke="#d46b5e" stroke-width="7.5" stroke-linecap="round"/>
      <!-- Glowing Food Bolus & Nutrient Orbs -->
      <circle cx="180" cy="48" r="3.6" fill="#facc15"/>
      <circle cx="204" cy="86" r="4" fill="#a3e635"/>
      <circle cx="179" cy="130" r="3.2" fill="#38bdf8"/>
    </svg>
  `;
}

function econLabSVG() {
  return `
    <svg class="light-thumb-svg" viewBox="0 0 360 190" aria-hidden="true">
      <rect x="44" y="24" width="272" height="142" rx="14" fill="#ffffff" stroke="#e5d9c5" stroke-width="2.5"/>
      <line x1="74" y1="138" x2="292" y2="138" stroke="#cbd5e1" stroke-width="2"/>
      <line x1="74" y1="48" x2="74" y2="138" stroke="#cbd5e1" stroke-width="2"/>
      <!-- Cost & Revenue lines in Crimson & Deep Navy -->
      <line x1="74" y1="112" x2="286" y2="62" stroke="#D60B1A" stroke-width="3.5" stroke-linecap="round"/>
      <line x1="74" y1="138" x2="286" y2="44" stroke="#0B2D56" stroke-width="3.5" stroke-linecap="round"/>
      <!-- Break-even dot -->
      <circle cx="152" cy="94" r="7" fill="#D60B1A" stroke="#ffffff" stroke-width="2.2"/>
      <rect x="196" y="102" width="18" height="36" rx="4" fill="#dbe6f4"/>
      <rect x="224" y="84" width="18" height="54" rx="4" fill="#5e7ca3"/>
      <rect x="252" y="66" width="18" height="72" rx="4" fill="#0B2D56"/>
    </svg>
  `;
}

const PORTAL_APPS = [
  {
    id: 'eyewear-entrepreneur',
    title: 'Optic Emporium — The Eyewear Entrepreneur',
    href: '/games/eyewear-entrepreneur.html',
    category: 'game',
    featured: true,
    badge: 'FINAL GAME • PLAYABLE',
    subject: 'Science + Maths + Entrepreneurship',
    thumbType: 'image',
    thumbUrl: '/assets/store-bg.jpg',
    avatarUrl: '/assets/aarav.jpg',
    description:
      'Run your own eyewear store! Greet customers, try 12 real shelf frames, look through their eyes in full-screen POV on the E F P T O Z wall chart, tune Concave (−) & Convex (+) focus, manage crates, and price for profit & satisfaction.',
    outcomes: ['Myopia & Hypermetropia', 'Customer POV Focus', 'Unit Economics & Upgrades'],
    cta: 'Play Final Game →'
  },
  {
    id: 'eye-explorer',
    title: '3D Human Eye Model',
    href: '/sims/eye-explorer.html',
    category: 'sim3d',
    featured: false,
    badge: '3D MODEL • HIGH GRAPHIC',
    subject: 'Biology • Eye Anatomy',
    thumbType: 'svg',
    svgFn: eyeModelSVG,
    description:
      'Orbit a bright, high-graphic 3D model of the human eye. Switch between Cutaway & Full Eye, compare Normal, Myopia, and Hypermetropia shapes, and click any structure to inspect it.',
    outcomes: ['3D Cutaway', 'Cornea & Retina', 'Eye Shapes'],
    cta: 'Open 3D Eye →'
  },
  {
    id: 'digestive-explorer',
    title: '3D Human Digestive System',
    href: '/sims/digestive-explorer.html',
    category: 'sim3d',
    featured: false,
    badge: '3D MODEL • HIGH GRAPHIC',
    subject: 'Biology • Human Digestion',
    thumbType: 'svg',
    svgFn: digestiveModelSVG,
    description:
      'Feed 8 foods to a translucent 3D human body and trace every step — Mouth chewing & saliva, Oesophagus peristalsis, Stomach chyme, Small Intestine Villi zoom, and Colon water absorption.',
    outcomes: ['6-Stage Journey', 'Peristalsis & Chyme', '3D Villi Zoom'],
    cta: 'Open 3D Digestive →'
  },
  {
    id: 'unit-economics',
    title: 'Unit Economics & Break-Even Lab',
    href: '/sims/unit-economics.html',
    category: 'maths',
    featured: false,
    badge: 'INTERACTIVE LAB',
    subject: 'Maths • Financial Literacy',
    thumbType: 'svg',
    svgFn: econLabSVG,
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
  const items = filterCat === 'all' ? PORTAL_APPS : PORTAL_APPS.filter((a) => a.category === filterCat);
  const nonFeaturedCount = items.filter((a) => !a.featured).length;
  grid.classList.toggle('two-col', nonFeaturedCount === 2);

  grid.innerHTML = items
    .map((app) => {
      const appHref = activeInvite
        ? `${app.href}?invite=${encodeURIComponent(activeInvite)}`
        : app.href;
      const thumbHTML =
        app.thumbType === 'image'
          ? `
            <div class="card-thumb" style="background-image:url('${app.thumbUrl}');">
              <span class="card-badge final">${app.badge}</span>
              <img class="thumb-avatar" id="portal-hero-avatar" src="${app.avatarUrl}" alt="" />
            </div>
          `
          : `
            <div class="card-thumb light-thumb">
              <span class="card-badge light-badge">${app.badge}</span>
              ${app.svgFn()}
            </div>
          `;

      return `
        <article class="app-card ${app.featured ? 'featured-card' : ''}">
          ${thumbHTML}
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

  getTransparentCharacterSprite('/assets/aarav.jpg').then((pngSrc) => {
    const heroImg = document.getElementById('portal-hero-avatar');
    if (heroImg) heroImg.src = pngSrc;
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

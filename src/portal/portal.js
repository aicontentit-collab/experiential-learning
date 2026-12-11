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

function plantModelSVG() {
  return `
    <svg class="light-thumb-svg" viewBox="0 0 360 190" aria-hidden="true">
      <defs>
        <linearGradient id="skySun" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#bae6fd"/>
          <stop offset="68%" stop-color="#e0f7fa"/>
          <stop offset="100%" stop-color="#dcfce7"/>
        </linearGradient>
        <linearGradient id="soilCut" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#8d5b3e"/>
          <stop offset="100%" stop-color="#5c3824"/>
        </linearGradient>
        <radialGradient id="flowerCenter" cx="45%" cy="45%" r="55%">
          <stop offset="0%" stop-color="#fef08a"/>
          <stop offset="100%" stop-color="#f59e0b"/>
        </radialGradient>
        <radialGradient id="ripeFruit" cx="38%" cy="35%" r="60%">
          <stop offset="0%" stop-color="#ff7a7a"/>
          <stop offset="65%" stop-color="#e11d48"/>
          <stop offset="100%" stop-color="#9f1239"/>
        </radialGradient>
      </defs>
      <!-- Sunny Garden Sky Card Backdrop -->
      <rect x="44" y="16" width="272" height="158" rx="16" fill="url(#skySun)" stroke="#cbd5e1" stroke-width="2"/>
      <!-- Warm Sun & Sunbeams -->
      <circle cx="278" cy="46" r="18" fill="#fbbf24" opacity="0.92"/>
      <circle cx="278" cy="46" r="24" fill="#fde68a" opacity="0.35"/>
      <!-- Grass Meadow Strip -->
      <rect x="45" y="114" width="270" height="11" fill="#4ade80"/>
      <!-- Underground Cutaway Soil Box -->
      <path d="M45,124 L315,124 L315,158 C315,166 308,173 300,173 L60,173 C52,173 45,166 45,158 Z" fill="url(#soilCut)"/>
      <!-- Branching Underground Roots, Sprouted Seed & Water Drops -->
      <path d="M180,124 L180,164 M180,136 Q158,145 144,160 M180,142 Q204,151 218,164 M180,150 Q165,159 158,168"
        fill="none" stroke="#f3e5ab" stroke-width="3.2" stroke-linecap="round"/>
      <ellipse cx="187" cy="134" rx="7" ry="5" transform="rotate(-18 187 134)" fill="#d97706" stroke="#fde68a" stroke-width="1.2"/>
      <circle cx="136" cy="148" r="3.2" fill="#38bdf8"/>
      <circle cx="226" cy="146" r="3.2" fill="#38bdf8"/>
      <circle cx="202" cy="162" r="2.8" fill="#38bdf8"/>
      <!-- Sturdy Green Stem & Branches -->
      <path d="M180,124 Q179,88 180,52" fill="none" stroke="#1e7a43" stroke-width="7" stroke-linecap="round"/>
      <path d="M180,96 Q206,88 218,78" fill="none" stroke="#2e9e5b" stroke-width="4.5" stroke-linecap="round"/>
      <path d="M180,76 Q155,68 145,60" fill="none" stroke="#2e9e5b" stroke-width="4" stroke-linecap="round"/>
      <!-- Lush Sculpted Leaves -->
      <path d="M178,102 C148,98 134,80 144,72 C158,72 174,84 178,102 Z" fill="#2e9e5b" stroke="#166534" stroke-width="1.3"/>
      <path d="M182,92 C212,88 228,70 216,62 C202,62 186,74 182,92 Z" fill="#34d399" stroke="#15803d" stroke-width="1.3"/>
      <!-- Flower Bud -->
      <ellipse cx="143" cy="57" rx="7" ry="9" transform="rotate(-28 143 57)" fill="#f472b6" stroke="#15803d" stroke-width="1.5"/>
      <!-- Shiny Ripe Red Fruit with Golden Seeds Peek -->
      <circle cx="222" cy="82" r="13" fill="url(#ripeFruit)" stroke="#881337" stroke-width="1.4"/>
      <ellipse cx="218" cy="77" rx="3" ry="1.8" fill="#ffffff" opacity="0.75"/>
      <circle cx="225" cy="84" r="1.8" fill="#fde047"/>
      <circle cx="221" cy="87" r="1.8" fill="#fde047"/>
      <!-- Blooming 3D Flower Crown -->
      <g transform="translate(180, 44)">
        <circle cx="0" cy="-14" r="9" fill="#fb7185"/>
        <circle cx="13" cy="-5" r="9" fill="#f43f5e"/>
        <circle cx="8" cy="11" r="9" fill="#fb7185"/>
        <circle cx="-8" cy="11" r="9" fill="#f43f5e"/>
        <circle cx="-13" cy="-5" r="9" fill="#fb7185"/>
        <circle cx="0" cy="0" r="9.5" fill="url(#flowerCenter)" stroke="#d97706" stroke-width="1.4"/>
      </g>
    </svg>
  `;
}

function digestiveModelSVG() {
  return `
    <svg class="light-thumb-svg" viewBox="0 0 360 190" aria-hidden="true">
      <defs>
        <radialGradient id="dgStageBg" cx="50%" cy="45%" r="65%">
          <stop offset="0%" stop-color="#35535f"/>
          <stop offset="100%" stop-color="#223740"/>
        </radialGradient>
      </defs>
      <!-- High-Contrast Dark Medical Atlas Backdrop -->
      <rect x="38" y="14" width="284" height="162" rx="16" fill="url(#dgStageBg)" stroke="#38bdf8" stroke-width="2"/>
      <!-- Translucent Cyan X-Ray Human Torso Silhouette -->
      <path d="M168,26 C158,26 154,36 164,42 L164,52 C142,56 132,68 134,92 L138,162 L222,162 L226,92 C228,68 218,56 196,52 L196,42 C206,36 202,26 192,26 Z"
        fill="#38bdf8" fill-opacity="0.14" stroke="#38bdf8" stroke-opacity="0.6" stroke-width="1.6"/>
      <!-- Oral Cavity & Esophagus -->
      <path d="M165,35 L180,38 L180,78" fill="none" stroke="#fb7185" stroke-width="5" stroke-linecap="round"/>
      <!-- Salivary Gland -->
      <circle cx="187" cy="37" r="4.5" fill="#fbbf24"/>
      <!-- Crimson Liver + Emerald Gallbladder -->
      <path d="M148,74 C148,64 176,65 182,76 C172,84 152,88 148,74 Z" fill="#dc2626" stroke="#fca5a5" stroke-width="1"/>
      <ellipse cx="163" cy="87" rx="5.5" ry="3.6" transform="rotate(-25 163 87)" fill="#10b981"/>
      <!-- J-Shaped Orange Cutaway Stomach + Lime Acid Pool -->
      <path d="M181,74 C198,70 208,82 202,95 C197,104 182,103 176,97" fill="#ea580c" stroke="#fdba74" stroke-width="1.3"/>
      <ellipse cx="195" cy="92" rx="7" ry="4.5" fill="#84cc16"/>
      <!-- Golden Pancreas -->
      <path d="M174,102 Q190,99 203,103" fill="none" stroke="#facc15" stroke-width="5" stroke-linecap="round"/>
      <!-- Violet Haustrated Colon Arch -->
      <path d="M153,146 L152,112 Q180,106 208,112 L207,144 Q192,150 180,158"
        fill="none" stroke="#a855f7" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M153,146 L152,112 Q180,106 208,112 L207,144"
        fill="none" stroke="#fde68a" stroke-width="1.6" stroke-dasharray="4 3"/>
      <!-- Coral Small Intestine Coils -->
      <path d="M165,118 Q180,114 195,120 Q164,126 194,132 Q165,138 192,143"
        fill="none" stroke="#fb923c" stroke-width="5.5" stroke-linecap="round"/>
      <!-- Callout Tags matching the 3D BodyParts3D Explorer -->
      <line x1="156" y1="74" x2="112" y2="64" stroke="#f87171" stroke-width="1.4" stroke-dasharray="3 2"/>
      <rect x="54" y="55" width="56" height="16" rx="5" fill="#091526" stroke="#f87171" stroke-width="1.2"/>
      <text x="82" y="66" text-anchor="middle" font-size="8.5" font-weight="900" fill="#ffffff">LIVER LOBES</text>

      <line x1="201" y1="86" x2="244" y2="74" stroke="#fb923c" stroke-width="1.4" stroke-dasharray="3 2"/>
      <rect x="246" y="65" width="62" height="16" rx="5" fill="#091526" stroke="#fb923c" stroke-width="1.2"/>
      <text x="277" y="76" text-anchor="middle" font-size="8.5" font-weight="900" fill="#ffffff">STOMACH</text>

      <line x1="195" y1="132" x2="244" y2="136" stroke="#38bdf8" stroke-width="1.4" stroke-dasharray="3 2"/>
      <rect x="246" y="128" width="62" height="16" rx="5" fill="#091526" stroke="#38bdf8" stroke-width="1.2"/>
      <text x="277" y="139" text-anchor="middle" font-size="8.5" font-weight="900" fill="#ffffff">GI + SKELETON</text>
    </svg>
  `;
}

function digestiveProcessSVG() {
  return `
    <svg class="light-thumb-svg" viewBox="0 0 360 190" aria-hidden="true">
      <defs>
        <radialGradient id="dpStudioBg" cx="48%" cy="46%" r="68%">
          <stop offset="0%" stop-color="#e5ddd0"/>
          <stop offset="65%" stop-color="#cec4b5"/>
          <stop offset="100%" stop-color="#b8ac9b"/>
        </radialGradient>
      </defs>
      <rect x="38" y="14" width="284" height="162" rx="16" fill="url(#dpStudioBg)" stroke="#cbbfa8" stroke-width="2"/>
      <!-- Oral Cavity & Esophagus -->
      <path d="M164,34 L180,38 L180,78" fill="none" stroke="#dc5b56" stroke-width="6" stroke-linecap="round"/>
      <circle cx="176" cy="54" r="3.5" fill="#f59e0b"/>
      <!-- Liver + Emerald Gallbladder -->
      <path d="M148,74 C148,64 176,65 182,76 C172,84 152,88 148,74 Z" fill="#992e27" stroke="#f87171" stroke-width="1"/>
      <ellipse cx="163" cy="87" rx="5.5" ry="3.6" transform="rotate(-25 163 87)" fill="#16a34a"/>
      <!-- Translucent Stomach + Fizzing Acid Pool -->
      <path d="M181,74 C198,70 208,82 202,95 C197,104 182,103 176,97" fill="#d95145" fill-opacity="0.82" stroke="#fde047" stroke-width="1.5"/>
      <ellipse cx="194" cy="92" rx="7" ry="4.5" fill="#84cc16"/>
      <!-- Golden Pancreas -->
      <path d="M174,102 Q190,99 203,103" fill="none" stroke="#e8b64c" stroke-width="5" stroke-linecap="round"/>
      <!-- Large Intestine Arch + Small Intestine Coils -->
      <path d="M153,146 L152,112 Q180,106 208,112 L207,144 Q192,150 180,158"
        fill="none" stroke="#b34c3a" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M165,118 Q180,114 195,120 Q164,126 194,132 Q165,138 192,143"
        fill="none" stroke="#cf5645" stroke-width="5.5" stroke-linecap="round"/>
      <!-- Step Pills -->
      <rect x="48" y="34" width="66" height="17" rx="6" fill="#fffdf9" stroke="#cbbfa8" stroke-width="1.2"/>
      <text x="81" y="45" text-anchor="middle" font-size="8" font-weight="900" fill="#0f766e">1. CHEW &amp; SALIVA</text>
      <rect x="242" y="74" width="70" height="17" rx="6" fill="#fffdf9" stroke="#cbbfa8" stroke-width="1.2"/>
      <text x="277" y="85" text-anchor="middle" font-size="8" font-weight="900" fill="#1e293b">3. HCl ACID</text>
      <rect x="242" y="128" width="70" height="17" rx="6" fill="#fffdf9" stroke="#cbbfa8" stroke-width="1.2"/>
      <text x="277" y="139" text-anchor="middle" font-size="8" font-weight="900" fill="#1e293b">6-7. ABSORB</text>
    </svg>
  `;
}

function digestiveSkeletonSVG() {
  return `
    <svg class="light-thumb-svg" viewBox="0 0 360 190" aria-hidden="true">
      <defs>
        <radialGradient id="dsStudioBg" cx="48%" cy="46%" r="68%">
          <stop offset="0%" stop-color="#e5ddd0"/>
          <stop offset="65%" stop-color="#cec4b5"/>
          <stop offset="100%" stop-color="#b8ac9b"/>
        </radialGradient>
      </defs>
      <rect x="38" y="14" width="284" height="162" rx="16" fill="url(#dsStudioBg)" stroke="#cbbfa8" stroke-width="2"/>
      <!-- Cranium, Spine, Ribcage & Pelvis Bones -->
      <circle cx="180" cy="36" r="11" fill="#d9ceb6" fill-opacity="0.55" stroke="#b6a686" stroke-width="1.4"/>
      <line x1="180" y1="47" x2="180" y2="148" stroke="#cfc2a6" stroke-width="4" stroke-linecap="round"/>
      <ellipse cx="180" cy="78" rx="22" ry="18" fill="none" stroke="#cfc2a6" stroke-width="2.2" stroke-dasharray="5 3"/>
      <path d="M158,136 Q180,152 202,136" fill="none" stroke="#cfc2a6" stroke-width="4.5" stroke-linecap="round"/>
      <!-- Oral Cavity & Esophagus -->
      <path d="M168,36 L180,40 L180,78" fill="none" stroke="#dc5b56" stroke-width="4.5" stroke-linecap="round"/>
      <!-- Liver + Gallbladder + Stomach + Intestines -->
      <path d="M152,75 C152,66 176,67 182,77 C172,84 156,87 152,75 Z" fill="#992e27"/>
      <ellipse cx="164" cy="86" rx="4.5" ry="3" fill="#16a34a"/>
      <path d="M181,74 C196,71 205,82 200,94 C195,102 182,101 177,95" fill="#d95145" stroke="#fde047" stroke-width="1.3"/>
      <path d="M158,136 L157,112 Q180,107 203,112 L202,135" fill="none" stroke="#a1402f" stroke-width="8" stroke-linecap="round"/>
      <path d="M167,116 Q180,113 193,118 Q167,123 192,128 Q168,133 190,137" fill="none" stroke="#cf5645" stroke-width="4.5" stroke-linecap="round"/>
      <!-- Callout Pills -->
      <rect x="48" y="34" width="66" height="17" rx="6" fill="#fffdf9" stroke="#cbbfa8" stroke-width="1.2"/>
      <text x="81" y="45" text-anchor="middle" font-size="8" font-weight="900" fill="#0f766e">JAW &amp; SALIVA</text>
      <rect x="242" y="128" width="70" height="17" rx="6" fill="#fffdf9" stroke="#cbbfa8" stroke-width="1.2"/>
      <text x="277" y="139" text-anchor="middle" font-size="8" font-weight="900" fill="#1e293b">GI + BONES</text>
    </svg>
  `;
}

function digestiveBodySVG() {
  return `
    <svg class="light-thumb-svg" viewBox="0 0 360 190" aria-hidden="true">
      <defs>
        <radialGradient id="dbStudioBg" cx="48%" cy="46%" r="68%">
          <stop offset="0%" stop-color="#e5ddd0"/>
          <stop offset="65%" stop-color="#cec4b5"/>
          <stop offset="100%" stop-color="#b8ac9b"/>
        </radialGradient>
      </defs>
      <rect x="38" y="14" width="284" height="162" rx="16" fill="url(#dbStudioBg)" stroke="#cbbfa8" stroke-width="2"/>
      <!-- Continuous Full Human Body Outline (Head -> Neck -> Shoulders -> Chest -> Belly -> Hips -> Legs & Arms) -->
      <path d="M180,22 C170,22 167,33 173,41 L173,48 C154,51 143,58 140,74 L132,108 L139,110 L147,76 L151,106 L154,162 L171,162 L177,124 L183,124 L189,162 L206,162 L209,106 L213,76 L221,110 L228,108 L220,74 C217,58 206,51 187,48 L187,41 C193,33 190,22 180,22 Z"
        fill="#f0d8c6" fill-opacity="0.34" stroke="#7c503a" stroke-width="2.1" stroke-linejoin="round"/>
      <!-- Digestive Organs Inside Body Silhouette -->
      <path d="M172,34 L180,38 L180,68" fill="none" stroke="#dc5b56" stroke-width="4" stroke-linecap="round"/>
      <path d="M159,68 C159,61 177,62 181,70 C174,75 162,78 159,68 Z" fill="#992e27"/>
      <ellipse cx="168" cy="76" rx="3.8" ry="2.5" fill="#16a34a"/>
      <path d="M181,68 C192,65 199,74 195,83 C191,89 181,88 177,84" fill="#d95145" stroke="#fde047" stroke-width="1.2"/>
      <path d="M163,112 L162,94 Q180,90 198,94 L197,111" fill="none" stroke="#a1402f" stroke-width="6.5" stroke-linecap="round"/>
      <path d="M170,97 Q180,94 190,99 Q170,103 189,107 Q171,111 188,114" fill="none" stroke="#cf5645" stroke-width="3.8" stroke-linecap="round"/>
      <!-- Labels -->
      <rect x="46" y="34" width="70" height="17" rx="6" fill="#fffdf9" stroke="#cbbfa8" stroke-width="1.2"/>
      <text x="81" y="45" text-anchor="middle" font-size="8" font-weight="900" fill="#0f766e">FULL BODY</text>
      <rect x="242" y="128" width="72" height="17" rx="6" fill="#fffdf9" stroke="#cbbfa8" stroke-width="1.2"/>
      <text x="278" y="139" text-anchor="middle" font-size="8" font-weight="900" fill="#1e293b">NO BONES</text>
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

function smartShopperSVG() {
  return `
    <svg class="light-thumb-svg" viewBox="0 0 360 190" aria-hidden="true">
      <rect x="28" y="14" width="304" height="162" rx="16" fill="#f2f7f3" stroke="#d9d0c1" stroke-width="2.5"/>
      <!-- 3 Color-Coded Supermarket Aisles -->
      <g transform="translate(48, 30)">
        <rect x="0" y="0" width="76" height="84" rx="8" fill="#ffffff" stroke="#1b7a53" stroke-width="2.5"/>
        <rect x="0" y="0" width="76" height="22" rx="6" fill="#1b7a53"/>
        <text x="38" y="15" text-anchor="middle" font-size="9" font-weight="800" fill="#ffffff">FRUITS &amp; VEG</text>
        <circle cx="22" cy="42" r="9" fill="#dc2626"/>
        <circle cx="48" cy="42" r="9" fill="#f97316"/>
        <circle cx="35" cy="66" r="9" fill="#22c55e"/>
      </g>
      <g transform="translate(142, 30)">
        <rect x="0" y="0" width="76" height="84" rx="8" fill="#ffffff" stroke="#c97b18" stroke-width="2.5"/>
        <rect x="0" y="0" width="76" height="22" rx="6" fill="#c97b18"/>
        <text x="38" y="15" text-anchor="middle" font-size="9" font-weight="800" fill="#ffffff">GRAINS</text>
        <rect x="16" y="34" width="18" height="16" rx="4" fill="#d97706"/>
        <rect x="42" y="34" width="18" height="16" rx="4" fill="#eab308"/>
        <ellipse cx="38" cy="66" rx="18" ry="8" fill="#f59e0b"/>
      </g>
      <g transform="translate(236, 30)">
        <rect x="0" y="0" width="76" height="84" rx="8" fill="#ffffff" stroke="#1f6feb" stroke-width="2.5"/>
        <rect x="0" y="0" width="76" height="22" rx="6" fill="#1f6feb"/>
        <text x="38" y="15" text-anchor="middle" font-size="9" font-weight="800" fill="#ffffff">DAIRY</text>
        <rect x="18" y="32" width="15" height="24" rx="3" fill="#bae6fd" stroke="#0284c7" stroke-width="1.5"/>
        <rect x="44" y="38" width="16" height="16" rx="3" fill="#fef08a"/>
        <circle cx="38" cy="68" r="8" fill="#e0f2fe" stroke="#0284c7" stroke-width="1.5"/>
      </g>
      <!-- Rolling Shopping Cart + ₹ Budget Pill -->
      <g transform="translate(132, 124)">
        <polygon points="0,0 74,0 64,28 10,28" fill="#e2e8f0" stroke="#475569" stroke-width="2.5"/>
        <line x1="0" y1="0" x2="-12" y2="-10" stroke="#d94e34" stroke-width="4" stroke-linecap="round"/>
        <circle cx="16" cy="34" r="6" fill="#1e293b"/>
        <circle cx="58" cy="34" r="6" fill="#1e293b"/>
        <circle cx="24" cy="-3" r="8" fill="#dc2626"/>
        <circle cx="42" cy="-5" r="8" fill="#22c55e"/>
        <circle cx="56" cy="-2" r="7" fill="#facc15"/>
      </g>
      <rect x="234" y="130" width="74" height="26" rx="13" fill="#d94e34"/>
      <text x="271" y="147" text-anchor="middle" font-size="12" font-weight="900" fill="#ffffff">₹200 GOAL</text>
    </svg>
  `;
}

function littleBotanistSVG() {
  return `
    <svg class="light-thumb-svg" viewBox="0 0 360 190" aria-hidden="true">
      <rect x="34" y="14" width="292" height="162" rx="16" fill="#bae6fd" stroke="#d9c29c" stroke-width="2.5"/>
      <!-- Rolling Hill + Picket Fence -->
      <path d="M35,108 Q110,72 190,94 Q265,70 325,96 L325,112 L35,112 Z" fill="#4ade80"/>
      <rect x="35" y="106" width="290" height="8" fill="#22c55e"/>
      <!-- Smiling Sun -->
      <circle cx="272" cy="48" r="19" fill="#fde047" stroke="#f59e0b" stroke-width="2"/>
      <circle cx="266" cy="45" r="1.8" fill="#78350f"/>
      <circle cx="278" cy="45" r="1.8" fill="#78350f"/>
      <path d="M266,51 Q272,56 278,51" fill="none" stroke="#78350f" stroke-width="1.8" stroke-linecap="round"/>
      <!-- Soil Cutaway -->
      <path d="M35,114 L325,114 L325,160 C325,168 318,175 310,175 L50,175 C42,175 35,168 35,160 Z" fill="#6b3e24"/>
      <circle cx="95" cy="142" r="4" fill="#9c785c"/>
      <circle cx="255" cy="152" r="5" fill="#4e2b18"/>
      <circle cx="132" cy="158" r="3" fill="#b09176"/>
      <!-- Underground Roots + Seed -->
      <path d="M180,126 L180,165 M180,137 Q156,146 144,160 M180,143 Q204,152 216,164" fill="none" stroke="#fef3c7" stroke-width="3" stroke-linecap="round"/>
      <ellipse cx="180" cy="126" rx="8" ry="6" fill="#d97706" stroke="#fde68a" stroke-width="1.4"/>
      <circle cx="163" cy="147" r="2.6" fill="#38bdf8"/>
      <circle cx="198" cy="152" r="2.6" fill="#38bdf8"/>
      <!-- Plant Stem, Leaves & Blooming Flower -->
      <path d="M180,114 L180,55" stroke="#16a34a" stroke-width="5.5" stroke-linecap="round"/>
      <ellipse cx="163" cy="92" rx="14" ry="7" transform="rotate(-24 163 92)" fill="#4ade80" stroke="#15803d" stroke-width="1.5"/>
      <ellipse cx="197" cy="80" rx="14" ry="7" transform="rotate(24 197 80)" fill="#4ade80" stroke="#15803d" stroke-width="1.5"/>
      <g transform="translate(180,48)">
        <circle cx="0" cy="-11" r="7.5" fill="#facc15"/>
        <circle cx="11" cy="-3" r="7.5" fill="#facc15"/>
        <circle cx="7" cy="9" r="7.5" fill="#facc15"/>
        <circle cx="-7" cy="9" r="7.5" fill="#facc15"/>
        <circle cx="-11" cy="-3" r="7.5" fill="#facc15"/>
        <circle cx="0" cy="0" r="9" fill="#fb923c"/>
        <circle cx="-3" cy="-1.5" r="1.5" fill="#451a03"/>
        <circle cx="3" cy="-1.5" r="1.5" fill="#451a03"/>
        <path d="M-3,2.5 Q0,5.5 3,2.5" fill="none" stroke="#451a03" stroke-width="1.4" stroke-linecap="round"/>
      </g>
      <!-- Blue Watering Can -->
      <rect x="242" y="92" width="24" height="19" rx="5" fill="#38bdf8" stroke="#0284c7" stroke-width="1.8"/>
      <line x1="242" y1="100" x2="226" y2="88" stroke="#38bdf8" stroke-width="4" stroke-linecap="round"/>
    </svg>
  `;
}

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
    thumbType: 'image',
    thumbUrl: '/assets/store-bg.jpg',
    avatarUrl: '/assets/aarav.jpg',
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
    thumbType: 'svg',
    svgFn: littleBotanistSVG,
    description:
      'Plant a Magic Bean, Sunflower, or Tomato seed! Dig, cover, and water the soil, balance Sunlight, Water & Air across a 10-week Day/Night cycle, measure growth with a ruler, and unlock all 10 Plant Diary stages.',
    outcomes: ['10-Week Life Cycle', 'Sunlight, Water & Air', 'Growth Diary & Ruler'],
    cta: 'Play Garden Game →'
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
    thumbType: 'svg',
    svgFn: smartShopperSVG,
    description:
      'Explore a smooth 3D supermarket across 6 colour-coded aisles, compare foods side-by-side within your ₹ budget, plate balanced meals, watch glowing nutrients travel through the 3D digestive system, and earn 8 badges!',
    outcomes: ['6 Supermarket Aisles', '3D Digestive Flow', 'Budget & Nutrition Score'],
    cta: 'Play Food Shopper →'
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
    thumbType: 'svg',
    svgFn: eyeModelSVG,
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
    thumbType: 'svg',
    svgFn: plantModelSVG,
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
    thumbType: 'svg',
    svgFn: digestiveModelSVG,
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
    thumbType: 'svg',
    svgFn: digestiveProcessSVG,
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
    thumbType: 'svg',
    svgFn: digestiveSkeletonSVG,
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
    thumbType: 'svg',
    svgFn: digestiveBodySVG,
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

import '@fontsource/nunito/600.css';
import '@fontsource/nunito/700.css';
import '@fontsource/nunito/800.css';
import '@fontsource/nunito/900.css';
import './portal.css';

let portalApps = [];
let activeFilter = 'all';

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderCatalog(filterCat = 'all') {
  activeFilter = filterCat;
  const grid = document.getElementById('catalog-grid');
  const allTab = document.getElementById('tab-all-count');
  if (allTab) allTab.textContent = `All Modules (${portalApps.length})`;

  const items =
    filterCat === 'all'
      ? portalApps
      : portalApps.filter((a) =>
          Array.isArray(a.categories) ? a.categories.includes(filterCat) : a.category === filterCat
        );

  const nonFeaturedCount = items.filter((a) => !a.featured).length;
  grid.classList.toggle('two-col', nonFeaturedCount === 2 || nonFeaturedCount === 4);

  if (items.length === 0) {
    grid.innerHTML = `
      <div style="grid-column:1/-1;background:#fffdf9;border:2px solid #e4d7c3;border-radius:18px;padding:32px;text-align:center;color:#3b5374;font-weight:800;">
        No published packages in this category yet. Upload a <code>.zip</code> package inside the <a href="/admin.html" style="color:#d60b1a;">Admin Portal</a>!
      </div>
    `;
    return;
  }

  grid.innerHTML = items
    .map((app) => {
      const ver = Number(app.version) || 1;
      const pkgBase = `/pkg/${encodeURIComponent(app.id)}/v${ver}/`;
      const coverUrl = app.cover ? `${pkgBase}${app.cover}` : '';
      const outcomes = Array.isArray(app.outcomes) ? app.outcomes : [];

      return `
        <article class="app-card ${app.featured ? 'featured-card' : ''}">
          <div class="card-thumb">
            ${
              coverUrl
                ? `<img class="card-cover-img" src="${escapeHtml(coverUrl)}" alt="${escapeHtml(app.title)}" loading="${app.featured ? 'eager' : 'lazy'}" />`
                : `<div class="card-cover-img" style="display:grid;place-items:center;font-size:56px;background:linear-gradient(135deg,#eef3f9,#dbeafe);">${escapeHtml(app.icon || '📦')}</div>`
            }
            <span class="card-badge ${app.featured ? 'final' : 'light-badge'}">${escapeHtml(app.badge || 'PACKAGE')}</span>
          </div>
          <div class="card-body">
            <div class="card-subject">${escapeHtml(app.subject || 'Interactive Module')}</div>
            <h2>${escapeHtml(app.title)}</h2>
            <p>${escapeHtml(app.description || '')}</p>
            <div class="outcome-pills">
              ${outcomes.map((o) => `<span>${escapeHtml(o)}</span>`).join('')}
            </div>
            <a class="launch-btn ${app.featured ? 'primary' : ''}" href="${escapeHtml(pkgBase)}">${escapeHtml(app.cta || 'Launch Module →')}</a>
          </div>
        </article>
      `;
    })
    .join('');
}

async function loadPackages() {
  const grid = document.getElementById('catalog-grid');
  grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:32px;color:#3b5374;font-weight:800;">Loading published packages...</div>`;

  try {
    const res = await fetch('/api/packages?includeDrafts=0', { cache: 'no-store' });
    if (res.status === 401) {
      window.location.replace('/login.html?next=/');
      return;
    }
    const data = await res.json();
    portalApps = Array.isArray(data.packages) ? data.packages : [];
    renderCatalog(activeFilter);
  } catch (err) {
    console.error(err);
    grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:32px;color:#b91c1c;font-weight:800;">Failed to load packages. Please refresh.</div>`;
  }
}

document.querySelectorAll('#filter-bar .filter-tab').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#filter-bar .filter-tab').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    renderCatalog(btn.dataset.cat);
  });
});

document.getElementById('btn-signout')?.addEventListener('click', async () => {
  await fetch('/api/auth', { method: 'DELETE' }).catch(() => {});
  window.location.replace('/login.html');
});

void loadPackages();

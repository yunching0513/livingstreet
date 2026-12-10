/* 考察實景圖錄：讀取 data/atlas.json，依分類篩選、圖卡與地圖兩種檢視、逐張詳細說明 */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  let DATA = null, items = [], shown = [], map = null, layer = null, view = 'grid', current = -1;
  const state = { icon: null, tier: null, sec: null, city: null, district: null, road: null, zone: null, q: '' };
  let DIST = {};

  fetch('data/atlas.json').then((r) => r.json()).then((d) => {
    DATA = d; items = d.items;
    buildFilters(); readHash(); render();
  }).catch(() => { $('grid').innerHTML = '<p class="atlas-empty">資料載入失敗，請透過網站或本機伺服器開啟。</p>'; });

  function chip(container, key, value, label, count, icon) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'category-filter'; b.dataset.key = key; b.dataset.value = value;
    const ic = icon && ICON[icon] ? `<img class="chip-icon" src="${esc(ICON[icon].src)}" alt="" />` : '';
    b.innerHTML = `${ic}${esc(label)} <span>${count}</span>`;
    b.addEventListener('click', () => { state[key] = state[key] === value ? null : value; writeHash(); render(); });
    container.appendChild(b);
  }
  function countBy(fn) { const m = new Map(); items.forEach((it) => [].concat(fn(it) || []).forEach((v) => m.set(v, (m.get(v) || 0) + 1))); return m; }

  function iconImg(id, cls) { const d = ICON[id]; return d ? `<img class="${cls}" src="${esc(d.src)}" alt="${esc(d.name)}" title="${esc(d.name)}" loading="lazy" />` : ''; }
  let ICON = {};
  function buildFilters() {
    DATA.iconDefs.forEach((d) => { ICON[d.id] = d; });
    const icCount = countBy((it) => it.icons);
    ['交通管制', '空間改造'].forEach((g) => {
      const box = $('f-icon');
      const lab = document.createElement('div'); lab.className = 'icon-group-label'; lab.textContent = g; box.appendChild(lab);
      DATA.iconDefs.filter((d) => d.group === g && icCount.has(d.id)).forEach((d) => {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'category-filter icon-filter'; b.dataset.key = 'icon'; b.dataset.value = d.id; b.title = d.name;
        b.innerHTML = `<img src="${esc(d.src)}" alt="" /><em>${esc(d.name)}</em><span>${icCount.get(d.id)}</span>`;
        b.addEventListener('click', () => { state.icon = state.icon === d.id ? null : d.id; writeHash(); render(); });
        box.appendChild(b);
      });
    });
    const tiers = countBy((it) => it.tier);
    ['精選分析', '補充照片', '延伸照片'].filter((t) => tiers.has(t)).forEach((t) => chip($('f-tier'), 'tier', t, t, tiers.get(t)));
    const secCount = countBy((it) => it.sec);
    DATA.sections.forEach((s) => chip($(s.num.startsWith('7') ? 'f-sec7' : 'f-sec8'), 'sec', s.num, `${s.num} ${s.name}`, secCount.get(s.num) || 0, DATA.secIcons[s.num]));
    const cities = countBy((it) => it.city);
    DATA.cityOrder.filter((c) => cities.has(c)).forEach((c) => chip($('f-city'), 'city', c, c, cities.get(c)));
    (DATA.districts || []).forEach((d) => { DIST[d.id] = d; });
    const dcount = countBy((it) => it.district);
    const dbox = $('f-district');
    if (dbox) DATA.cityOrder.forEach((c) => {
      const list = (DATA.districts || []).filter((d) => d.city === c && dcount.has(d.id));
      if (!list.length) return;
      const lab = document.createElement('div'); lab.className = 'district-city'; lab.textContent = c; dbox.appendChild(lab);
      list.forEach((d) => chip(dbox, 'district', d.id, d.name, dcount.get(d.id)));
    });
    const roads = countBy((it) => it.road);
    DATA.roadOrder.filter((c) => roads.has(c)).forEach((c) => chip($('f-road'), 'road', c, c, roads.get(c)));
    const zones = countBy((it) => it.zones);
    DATA.zoneOrder.filter((c) => zones.has(c)).forEach((c) => chip($('f-zone'), 'zone', c, c, zones.get(c)));
    let t; $('f-q').addEventListener('input', (e) => { clearTimeout(t); t = setTimeout(() => { state.q = e.target.value.trim(); render(); }, 180); });
    $('f-reset').addEventListener('click', resetAll);
    $('f-reset2').addEventListener('click', resetAll);
    // 1024px以下：篩選抽屜
    $('filter-open').addEventListener('click', openDrawer);
    $('filter-close').addEventListener('click', closeDrawer);
    $('filter-apply').addEventListener('click', closeDrawer);
    $('drawer-backdrop').addEventListener('click', closeDrawer);
    const lede = $('atlas-lede'), tc = countBy((it) => it.tier);
    if (lede) lede.textContent = `依考察報告第七、八章的分類整理，收錄精選分析${tc.get('精選分析') || 0}張、補充照片${tc.get('補充照片') || 0}張` + (tc.get('延伸照片') ? `、延伸照片${tc.get('延伸照片')}張` : '') + '。精選照片附畫面所見、設計手法、適用條件、尺寸、法規對照與臺灣套用；補充與延伸照片附一段設計重點。';
    document.querySelectorAll('.view-tab').forEach((b) => b.addEventListener('click', () => setView(b.dataset.view)));
    $('refs-btn').addEventListener('click', openRefs);
    $('refs-list').innerHTML = DATA.refs.map((r) => `<li>${esc(r)}</li>`).join('');
    document.querySelectorAll('[data-close]').forEach((el) => el.addEventListener('click', closeAll));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { if ($('atlas-side').classList.contains('open')) closeDrawer(); else closeAll(); }
      if (!$('detail').hidden && e.key === 'ArrowRight') step(1);
      if (!$('detail').hidden && e.key === 'ArrowLeft') step(-1);
    });
    $('d-prev').addEventListener('click', () => step(-1));
    $('d-next').addEventListener('click', () => step(1));
    window.addEventListener('hashchange', () => { readHash(); render(); });
  }

  function matches(it, skip) {
    if (skip !== 'icon' && state.icon && !(it.icons || []).includes(state.icon)) return false;
    if (skip !== 'tier' && state.tier && it.tier !== state.tier) return false;
    if (skip !== 'sec' && state.sec && it.sec !== state.sec) return false;
    if (skip !== 'city' && state.city && it.city !== state.city) return false;
    if (skip !== 'district' && state.district && it.district !== state.district) return false;
    if (skip !== 'road' && state.road && it.road !== state.road) return false;
    if (skip !== 'zone' && state.zone && !(it.zones || []).includes(state.zone)) return false;
    if (state.q) {
      const hay = [it.title, it.caption, it.city, it.location, it.observe, it.method, it.taiwan, it.point, it.regulation, it.key, it.fid].join(' ').toLowerCase();
      if (!state.q.toLowerCase().split(/\s+/).every((w) => hay.includes(w))) return false;
    }
    return true;
  }

  function render() {
    shown = items.filter((it) => matches(it));
    // 動態計數：每個選項顯示「在其他條件下」可得的張數，0張者淡化，避免篩到空結果
    document.querySelectorAll('.category-filter').forEach((b) => {
      const k = b.dataset.key, v = b.dataset.value;
      const n = items.filter((it) => matches(it, k) && (k === 'zone' ? (it.zones || []).includes(v) : k === 'icon' ? (it.icons || []).includes(v) : it[k] === v)).length;
      const on = state[k] === v;
      b.classList.toggle('active', on);
      b.classList.toggle('empty', n === 0 && !on);
      b.disabled = n === 0 && !on;
      b.querySelector('span').textContent = n;
    });
    $('atlas-count').textContent = `${shown.length} 張`;
    $('result-count').textContent = `共 ${shown.length} 張`;
    $('filter-apply').textContent = `顯示 ${shown.length} 張`;
    renderActive();
    const s = state.sec && DATA.sections.find((x) => x.num === state.sec);
    const intro = $('sec-intro');
    const dd = state.district && DIST[state.district];
    if (s) { intro.hidden = false; intro.innerHTML = `<h2>${esc(s.num)}　${esc(s.name)}</h2>` + s.intro.map((p) => `<p>${esc(p)}</p>`).join(''); }
    else if (dd) {
      intro.hidden = false;
      intro.innerHTML = `<h2>${esc(dd.name)}</h2><p class="district-local">${esc(dd.city)}・${esc(dd.local)}</p>`
        + `<p>考察日期：${esc(dd.date || '未記錄')}｜本區照片${dd.count}張｜範圍約${dd.area_ha}公頃。範圍依照片GPS座標分群後人工合併劃出，代表考察團實際走訪的區域，不是行政區界。</p>`
        + (dd.topIcons.length ? `<div class="district-icons">常見手法：${dd.topIcons.map((id) => `<span class="d-icon">${iconImg(id, '')}<b>${esc(ICON[id] ? ICON[id].name : id)}</b></span>`).join('')}</div>` : '');
    }
    else intro.hidden = true;
    limit = PAGE; drawCards();
    $('atlas-empty').hidden = shown.length > 0;
    if (!shown.length) $('atlas-empty').textContent = '沒有符合所有條件的照片。各分類為「且」的關係，請取消其中一個條件，或按「清除篩選」。';
    const geo = shown.filter((it) => it.lat != null).length;
    $('view-note').textContent = !shown.length ? '沒有符合所有條件的照片，請取消其中一個條件。' : (view === 'map' ? `地圖顯示有定位資料的 ${geo} 張（共 ${shown.length} 張）` : '');
    if (view === 'map') drawMap();
  }

  function resetAll() {
    Object.assign(state, { icon: null, tier: null, sec: null, city: null, district: null, road: null, zone: null, q: '' });
    $('f-q').value = ''; writeHash(); render();
  }
  // 已選條件：顯示在照片上方，可逐一移除
  const KEYNAME = { icon: '手法', tier: '層級', sec: '分類', city: '城市', district: '街區', road: '道路', zone: '場域', q: '搜尋' };
  function labelOf(k, v) {
    if (k === 'icon') return ICON[v] ? ICON[v].name : v;
    if (k === 'district') return DIST[v] ? DIST[v].name : v;
    if (k === 'sec') { const s = DATA.sections.find((x) => x.num === v); return s ? `${s.num} ${s.name}` : v; }
    return v;
  }
  function renderActive() {
    const box = $('active-filters');
    const on = Object.keys(KEYNAME).filter((k) => state[k]);
    $('filter-badge').hidden = !on.length; $('filter-badge').textContent = on.length;
    box.innerHTML = on.map((k) => `<button class="af-chip" type="button" data-k="${k}" aria-label="移除條件：${esc(KEYNAME[k])} ${esc(labelOf(k, state[k]))}">${esc(KEYNAME[k])}：<b>${esc(labelOf(k, state[k]))}</b><span class="x" aria-hidden="true">×</span></button>`).join('')
      + (on.length > 1 ? '<button class="af-clear" type="button" data-clear>清除全部</button>' : '');
    box.querySelectorAll('.af-chip').forEach((b) => b.addEventListener('click', () => {
      const k = b.dataset.k; state[k] = k === 'q' ? '' : null; if (k === 'q') $('f-q').value = ''; writeHash(); render();
    }));
    const c = box.querySelector('[data-clear]'); if (c) c.addEventListener('click', resetAll);
  }
  let lastFocus = null;
  function openDrawer() {
    lastFocus = document.activeElement;
    $('atlas-side').classList.add('open'); $('drawer-backdrop').hidden = false;
    $('filter-open').setAttribute('aria-expanded', 'true'); document.body.style.overflow = 'hidden';
    setTimeout(() => $('filter-close').focus(), 50);
  }
  function closeDrawer() {
    $('atlas-side').classList.remove('open'); $('drawer-backdrop').hidden = true;
    $('filter-open').setAttribute('aria-expanded', 'false'); document.body.style.overflow = '';
    if (lastFocus) lastFocus.focus();
  }

  // 圖卡分段載入：每次60張，捲到底自動載入下一段
  const PAGE = 60; let limit = PAGE;
  const TIERTAG = { '補充照片': '補充', '延伸照片': '延伸' };
  function cardHTML(it, i) {
    const tag = TIERTAG[it.tier] ? `<span class="tier-badge${it.tier === '延伸照片' ? ' ext' : ''}">${TIERTAG[it.tier]}</span>` : '';
    return `
      <button class="card" type="button" data-i="${i}">
        <img loading="lazy" src="${esc(it.thumb)}" alt="${esc(it.caption || it.title)}" />
        <div class="card-body">
          <div class="card-fid">${esc(it.fid)}${it.secName ? '｜' + esc(it.secName) : ''}${tag}</div>
          <h3 class="card-title">${esc(it.title)}</h3>
          ${(it.icons || []).length ? `<div class="card-icons">${it.icons.map((id) => iconImg(id, 'card-icon')).join('')}</div>` : ''}
          <div class="card-meta">${esc(it.city)}${it.location ? '・' + esc(it.location) : ''}</div>
        </div>
      </button>`;
  }
  function drawCards() {
    const grid = $('grid');
    grid.innerHTML = shown.slice(0, limit).map(cardHTML).join('');
    grid.querySelectorAll('.card').forEach((c) => c.addEventListener('click', () => openDetail(+c.dataset.i)));
    const more = $('grid-more'), rest = shown.length - limit;
    more.hidden = rest <= 0 || view !== 'grid';
    more.textContent = `顯示更多（還有 ${rest} 張）`;
  }
  function loadMore() {
    if (limit >= shown.length) return;
    const start = limit; limit += PAGE;
    const grid = $('grid');
    grid.insertAdjacentHTML('beforeend', shown.slice(start, limit).map((it, j) => cardHTML(it, start + j)).join(''));
    [...grid.querySelectorAll('.card')].slice(start).forEach((c) => c.addEventListener('click', () => openDetail(+c.dataset.i)));
    const more = $('grid-more'), rest = shown.length - limit;
    more.hidden = rest <= 0; more.textContent = `顯示更多（還有 ${rest} 張）`;
  }
  $('grid-more').addEventListener('click', loadMore);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting) && view === 'grid') loadMore(); }, { rootMargin: '600px' }).observe($('grid-more'));
  }

  function setView(v) {
    view = v;
    document.querySelectorAll('.view-tab').forEach((b) => { const on = b.dataset.view === v; b.classList.toggle('active', on); b.setAttribute('aria-selected', on); });
    $('grid').hidden = v !== 'grid';
    $('grid-more').hidden = v !== 'grid' || limit >= shown.length;
    $('atlas-map-wrap').hidden = v !== 'map';
    render();
  }

  function drawMap() {
    if (!map) {
      map = L.map('atlas-map', { zoomControl: true });
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap contributors' }).addTo(map);
      distLayer = L.layerGroup().addTo(map);
      // 縮小時隱藏街區名稱，避免標籤互相重疊；滑過範圍仍可看到名稱
      const lab = () => map.getContainer().classList.toggle('hide-dlabels', map.getZoom() < 14);
      map.on('zoomend', lab);
      layer = (L.markerClusterGroup ? L.markerClusterGroup({ maxClusterRadius: 40 }) : L.layerGroup()).addTo(map);
    }
    drawDistricts();

    layer.clearLayers();
    const pts = [];
    shown.forEach((it, i) => {
      if (it.lat == null) return;
      const ic = it.icons && it.icons[0] && ICON[it.icons[0]];
      const m = L.marker([it.lat, it.lng], { icon: ic ? L.divIcon({ className: '', html: `<div class="atlas-pin-icon"><img src="${esc(ic.src)}" alt=""></div>`, iconSize: [36, 36], iconAnchor: [18, 18] }) : L.divIcon({ className: '', html: '<div class="atlas-pin"></div>', iconSize: [18, 18], iconAnchor: [9, 9] }), title: it.title });
      m.bindPopup(`<div class="atlas-pop"><img src="${esc(it.thumb)}" alt="${esc(it.caption)}"><b>${esc(it.fid)}　${esc(it.title)}</b><button class="btn btn-ghost" type="button" data-open="${i}">看說明</button></div>`);
      m.on('popupopen', (e) => { const b = e.popup.getElement().querySelector('[data-open]'); if (b) b.onclick = () => openDetail(+b.dataset.open); });
      m.addTo(layer); pts.push([it.lat, it.lng]);
    });
    const sel = state.district && DIST[state.district];
    setTimeout(() => {
      map.invalidateSize();
      if (sel) map.fitBounds(sel.polygon, { padding: [30, 30], maxZoom: 17 });
      else if (pts.length) map.fitBounds(pts, { padding: [40, 40], maxZoom: 16 }); else map.setView([52.2, 9], 6);
      map.getContainer().classList.toggle('hide-dlabels', map.getZoom() < 14);
    }, 60);
  }

  let distLayer = null;
  function drawDistricts() {
    distLayer.clearLayers();
    (DATA.districts || []).forEach((d) => {
      if (state.city && d.city !== state.city) return;
      const on = state.district === d.id, dim = state.district && !on;
      const poly = L.polygon(d.polygon, { color: '#2C6544', weight: on ? 3 : 1.5, opacity: dim ? 0.35 : 0.9, fillColor: '#2C6544', fillOpacity: on ? 0.12 : dim ? 0.02 : 0.06, dashArray: on ? null : '5 4' });
      poly.bindTooltip(`${esc(d.name)}（${d.count}張）`, { permanent: true, direction: 'center', className: 'district-label' + (dim ? ' dim' : '') });
      poly.on('click', () => { state.district = state.district === d.id ? null : d.id; writeHash(); render(); });
      poly.addTo(distLayer);
    });
  }

  function openDetail(i) {
    current = i; const it = shown[i]; if (!it) return;
    $('d-img').src = it.image; $('d-img').alt = it.caption;
    $('d-eyebrow').textContent = it.sec ? `${it.fid}｜${it.sec} ${it.secName}` : `${it.fid}｜${it.tier}`;
    $('d-title').textContent = it.title;
    $('d-icons').innerHTML = (it.icons || []).map((id) => `<span class="d-icon">${iconImg(id, '')}<b>${esc(ICON[id].name)}</b></span>`).join('');
    $('d-caption').textContent = it.caption || ''; $('d-caption').hidden = !it.caption;
    const rows = [['設計重點', it.point], ['畫面所見', it.observe], ['設計手法', it.method], ['適用條件', it.condition], ['尺寸資訊', it.dimension], ['法規對照', it.regulation], ['臺灣套用', it.taiwan]];
    $('d-fields').innerHTML = rows.filter((r) => r[1]).map((r) => `<dt>${r[0]}</dt><dd>${esc(r[1])}</dd>`).join('');
    const meta = [it.city, it.district && DIST[it.district] ? DIST[it.district].name : '', it.location, it.date, `照片編號${it.key}`, it.road, (it.zones || []).join('、')].filter(Boolean).join('｜');
    $('d-source').textContent = `${meta}。115A-036考察團隊拍攝。`;
    $('d-dl').href = it.image; $('d-dl').setAttribute('download', `${it.key}.jpg`);
    $('d-prev').disabled = i <= 0; $('d-next').disabled = i >= shown.length - 1;
    $('detail').hidden = false; document.body.style.overflow = 'hidden';
  }
  function step(d) { const n = current + d; if (n >= 0 && n < shown.length) openDetail(n); }
  function openRefs() { $('refs').hidden = false; document.body.style.overflow = 'hidden'; }
  function closeAll() { $('detail').hidden = true; $('refs').hidden = true; document.body.style.overflow = ''; }

  function writeHash() {
    const p = new URLSearchParams();
    ['icon', 'tier', 'sec', 'city', 'district', 'road', 'zone'].forEach((k) => state[k] && p.set(k, state[k]));
    const h = p.toString(); history.replaceState(null, '', h ? '#' + h : location.pathname);
  }
  function readHash() {
    const p = new URLSearchParams(location.hash.slice(1));
    ['icon', 'tier', 'sec', 'city', 'district', 'road', 'zone'].forEach((k) => { state[k] = p.get(k) || null; });
  }
})();

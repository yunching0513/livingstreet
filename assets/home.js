/* 首頁：由 data/atlas.json 計算照片數，並列出25個設計手法圖示（連到圖錄篩選） */
(function () {
  'use strict';
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const box = document.getElementById('methods');
  fetch('data/atlas.json').then((r) => r.json()).then((d) => {
    const items = d.items || [];
    const tiers = items.reduce((m, it) => (m[it.tier] = (m[it.tier] || 0) + 1, m), {});
    document.getElementById('st-items').textContent = items.length;
    document.getElementById('st-tiers').textContent = `精選${tiers['精選分析'] || 0}、補充${tiers['補充照片'] || 0}` + (tiers['延伸照片'] ? `、延伸${tiers['延伸照片']}張` : '張');
    const count = {};
    items.forEach((it) => (it.icons || []).forEach((id) => { count[id] = (count[id] || 0) + 1; }));
    const defs = (d.iconDefs || []).filter((x) => count[x.id]);
    document.getElementById('st-icons').textContent = (d.iconDefs || []).length;
    box.innerHTML = ['交通管制', '空間改造'].map((g) => {
      const list = defs.filter((x) => x.group === g);
      if (!list.length) return '';
      return `<div class="method-group"><h3>${esc(g)}</h3><div class="method-grid">${list.map((x) =>
        `<a class="method" href="atlas.html#icon=${encodeURIComponent(x.id)}"><img src="${esc(x.src)}" alt="" loading="lazy" /><b>${esc(x.name)}</b><span>${count[x.id]}張</span></a>`).join('')}</div></div>`;
    }).join('');
    const NAMES = { Utrecht: '烏特勒支', Delft: '台夫特', Rotterdam: '鹿特丹', Amsterdam: '阿姆斯特丹', Berlin: '柏林', Dresden: '德勒斯登' };
    const ds = d.districts || [], dbox = document.getElementById('districts');
    if (dbox) dbox.innerHTML = Object.keys(NAMES).map((c) => {
      const list = ds.filter((x) => x.city === c);
      if (!list.length) return '';
      return `<div class="district-group"><h3>${NAMES[c]}<span>${c}</span></h3><ul>${list.map((x) =>
        `<li><a href="atlas.html#district=${encodeURIComponent(x.id)}"><b>${esc(x.name)}</b><small>${esc(x.local)}</small><em>${x.count}張</em></a></li>`).join('')}</ul></div>`;
    }).join('');
  }).catch(() => { box.innerHTML = '<p class="methods-loading">圖示資料載入失敗，請直接前往<a href="atlas.html">實景圖錄</a>。</p>'; });
})();

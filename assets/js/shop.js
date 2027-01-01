/* Shop listing: category filter, search, sort */
(function () {
  'use strict';
  var A = window.DBApp, DB = window.DB;
  var grid = document.getElementById('shopGrid');
  if (!grid) return;
  var state = { cat: 'all', q: '', sort: 'default' };

  function basePrice(p) {
    // lowest possible starting price (first option of the price group)
    var c = A.calc(p, { tier: 0 });
    return c.quote ? Infinity : c.total;
  }
  function query() {
    try { return new URLSearchParams(location.search); } catch (e) { return null; }
  }
  var qp = query();
  if (qp) {
    var c0 = qp.get('cat'); if (c0 && (c0 === 'all' || A.catById(c0))) state.cat = c0;
    var q0 = qp.get('q'); if (q0) state.q = q0;
    var s0 = qp.get('sort'); if (s0) state.sort = s0;
  }
  var searchEl = document.getElementById('shopSearch');
  var sortEl = document.getElementById('shopSort');
  if (searchEl) searchEl.value = state.q;
  if (sortEl) sortEl.value = state.sort;

  function renderFilters() {
    var wrap = document.getElementById('filterList');
    var items = [{ id: 'all', title: 'همه محصولات و خدمات' }].concat(DB.cats);
    wrap.innerHTML = items.map(function (c) {
      var n = c.id === 'all' ? DB.products.length : DB.products.filter(function (p) { return p.cat === c.id; }).length;
      return '<button type="button" class="filter-btn' + (state.cat === c.id ? ' is-on' : '') + '" data-cat="' + c.id + '">' + c.title + '<span>' + A.fa(n) + '</span></button>';
    }).join('');
  }
  function haystack(p) {
    var cat = A.catById(p.cat);
    return [p.name, p.tag, p.desc, cat ? cat.title : '', p.specs.map(function (s) { return s[0] + ' ' + s[1]; }).join(' '), (p.groups || []).map(function (g) { return g.options.map(function (o) { return o.label; }).join(' '); }).join(' ')].join(' ');
  }
  function render() {
    var list = DB.products.filter(function (p) {
      if (state.cat !== 'all' && p.cat !== state.cat) return false;
      if (state.q) {
        var q = state.q.trim().replace(/\s+/g, ' ');
        if (q && haystack(p).indexOf(q) === -1) return false;
      }
      return true;
    });
    if (state.sort === 'asc') list = list.slice().sort(function (a, b) { return basePrice(a) - basePrice(b); });
    else if (state.sort === 'desc') list = list.slice().sort(function (a, b) { return (basePrice(b) === Infinity ? -1 : basePrice(b)) - (basePrice(a) === Infinity ? -1 : basePrice(a)); });
    else if (state.sort === 'name') list = list.slice().sort(function (a, b) { return a.name.localeCompare(b.name, 'fa'); });
    else if (state.sort === 'pop') list = list.slice().sort(function (a, b) { return (b.featured ? 1 : 0) - (a.featured ? 1 : 0) || (b.badge ? 1 : 0) - (a.badge ? 1 : 0); });

    var countEl = document.getElementById('shopCount');
    var catName = state.cat === 'all' ? '' : ' در دسته «' + A.catById(state.cat).title + '»';
    countEl.innerHTML = '<b>' + A.fa(list.length) + '</b> محصول' + catName + (state.q ? ' برای «' + A.esc(state.q) + '»' : '') + ' پیدا شد.';
    if (!list.length) {
      grid.innerHTML = '<div class="empty-box" style="grid-column:1/-1;background:var(--card);border:1.5px dashed var(--line);border-radius:20px"><div class="upload-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg></div><p>محصولی با این مشخصات پیدا نشد.<br>عبارت دیگری را جست‌وجو کنید یا دسته «همه محصولات» را انتخاب کنید.</p><button type="button" class="btn btn--ink btn--sm" id="resetFilters">پاک کردن فیلترها</button></div>';
      return;
    }
    grid.innerHTML = list.map(A.cardHtml).join('');
    // new cards: show immediately with a light stagger
    Array.prototype.forEach.call(grid.children, function (el, i) {
      el.classList.add('in');
      el.style.transitionDelay = Math.min(i, 8) * 35 + 'ms';
    });
  }
  function syncUrl() {
    if (!history.replaceState) return;
    var qs = [];
    if (state.cat !== 'all') qs.push('cat=' + encodeURIComponent(state.cat));
    if (state.q) qs.push('q=' + encodeURIComponent(state.q));
    if (state.sort !== 'default') qs.push('sort=' + encodeURIComponent(state.sort));
    history.replaceState(null, '', location.pathname + (qs.length ? '?' + qs.join('&') : '') + (location.hash || ''));
  }
  document.getElementById('filterList').addEventListener('click', function (e) {
    var b = e.target.closest('[data-cat]'); if (!b) return;
    state.cat = b.getAttribute('data-cat'); renderFilters(); render(); syncUrl();
    var top = document.querySelector('.shop-layout'); if (top && window.scrollY > top.offsetTop) window.scrollTo({ top: top.offsetTop - 90, behavior: 'smooth' });
  });
  if (searchEl) searchEl.addEventListener('input', function () { state.q = searchEl.value; render(); syncUrl(); });
  if (sortEl) sortEl.addEventListener('change', function () { state.sort = sortEl.value; render(); syncUrl(); });
  grid.addEventListener('click', function (e) {
    if (e.target.closest('#resetFilters')) {
      state.cat = 'all'; state.q = ''; state.sort = 'default';
      if (searchEl) searchEl.value = ''; if (sortEl) sortEl.value = 'default';
      renderFilters(); render(); syncUrl();
    }
  });
  renderFilters();
  render();
})();

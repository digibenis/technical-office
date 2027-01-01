/* Parsino Technical Office — shared shop logic (cart, pricing, modal, drawer, uploader) */
(function () {
  'use strict';
  var DB = window.DB;
  var FA = '۰۱۲۳۴۵۶۷۸۹';
  var CART_KEY = 'db_cart_v1', ORD_KEY = 'db_orders_v1';

  function fa(v) { return String(v).replace(/\d/g, function (d) { return FA[+d]; }); }
  function toEn(v) {
    return String(v).replace(/[۰-۹]/g, function (d) { return FA.indexOf(d); })
      .replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); });
  }
  function num(n) { return fa(Math.round(n).toLocaleString('en-US')).replace(/,/g, '٬'); }
  function money(n) { return num(n) + ' تومان'; }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; });
  }
  function byId(id) { for (var i = 0; i < DB.products.length; i++) if (DB.products[i].id === id) return DB.products[i]; return null; }
  function catById(id) { for (var i = 0; i < DB.cats.length; i++) if (DB.cats[i].id === id) return DB.cats[i]; return null; }
  function fileSize(b) {
    if (b < 1024) return fa(b) + ' بایت';
    if (b < 1048576) return fa((b / 1024).toFixed(0)) + ' کیلوبایت';
    return fa((b / 1048576).toFixed(1).replace('.', '٫')) + ' مگابایت';
  }

  /* ---------- pricing engine ---------- */
  function normalizeSel(p, sel) {
    var out = {};
    (p.groups || []).forEach(function (g) {
      var v = sel && sel[g.key];
      out[g.key] = g.options.some(function (o) { return o.id === v; }) ? v : g.options[0].id;
    });
    var n = (p.tiers || []).length || 1;
    out.tier = Math.min(Math.max(parseInt(sel && sel.tier, 10) || 0, 0), n - 1);
    return out;
  }
  function calc(p, rawSel) {
    var sel = normalizeSel(p, rawSel);
    var quote = !!p.quote, price = p.base || 0, chosen = [];
    (p.groups || []).forEach(function (g) {
      var o = g.options.filter(function (x) { return x.id === sel[g.key]; })[0] || g.options[0];
      if (o.quote) quote = true;
      else if (typeof o.price === 'number') price = o.price;
      chosen.push({ group: g, opt: o });
    });
    var tiers = p.tiers && p.tiers.length ? p.tiers : [{ qty: 1, mult: 1 }];
    var t = tiers[sel.tier];
    var total = Math.round(price * t.mult);
    var unit = t.qty ? total / t.qty : total;
    var baseUnit = price / (tiers[0].qty || 1);
    var disc = (!quote && baseUnit > 0) ? Math.max(0, Math.round((1 - unit / baseUnit) * 100)) : 0;
    return { sel: sel, quote: quote, price: price, total: total, unit: unit, qty: t.qty, disc: disc, tier: t, chosen: chosen };
  }
  function tierLabel(p, t) { return fa(t.qty) + ' ' + (p.unit || 'عدد'); }

  /* ---------- cart ---------- */
  function readJSON(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v || d; } catch (e) { return d; } }
  function getCart() { return readJSON(CART_KEY, []); }
  function saveCart(c) { localStorage.setItem(CART_KEY, JSON.stringify(c)); syncCart(); document.dispatchEvent(new CustomEvent('cart:change')); }
  function lineKey(pid, sel) { return pid + '|' + JSON.stringify(sel); }
  function addToCart(pid, rawSel, packs) {
    var p = byId(pid); if (!p) return;
    var sel = normalizeSel(p, rawSel), cart = getCart(), k = lineKey(pid, sel);
    var found = null;
    cart.forEach(function (l) { if (l.key === k) found = l; });
    if (found) found.packs += (packs || 1);
    else cart.push({ key: k, pid: pid, sel: sel, packs: packs || 1 });
    saveCart(cart);
    var c = calc(p, sel);
    toast('«' + p.name + '» به سبد خرید اضافه شد');
    openDrawer();
    return c;
  }
  function setPacks(k, d) {
    var cart = getCart();
    cart.forEach(function (l) { if (l.key === k) l.packs = Math.max(1, Math.min(99, l.packs + d)); });
    saveCart(cart);
  }
  function removeLine(k) { saveCart(getCart().filter(function (l) { return l.key !== k; })); }
  function cartSummary() {
    var cart = getCart(), lines = [], sum = 0, raw = 0, count = 0, quoteCount = 0;
    cart.forEach(function (l) {
      var p = byId(l.pid); if (!p) return;
      var c = calc(p, l.sel);
      var line = { key: l.key, pid: l.pid, packs: l.packs, p: p, c: c, total: c.total * l.packs, qty: c.qty * l.packs };
      lines.push(line); count += 1;
      if (!c.quote) { sum += line.total; raw += Math.round((c.price / ((p.tiers && p.tiers[0] && p.tiers[0].qty) || 1)) * line.qty); } else quoteCount += 1;
    });
    return { lines: lines, sum: sum, raw: raw, discount: Math.max(0, raw - sum), count: count, quoteCount: quoteCount };
  }
  function optionText(line) {
    var parts = [];
    line.c.chosen.forEach(function (ch) { if ((line.p.groups || []).length) parts.push(ch.opt.label); });
    parts.push('تیراژ ' + fa(line.c.qty) + ' ' + (line.p.unit || 'عدد'));
    return parts.join(' · ');
  }

  /* ---------- shared html builders ---------- */
  function priceHtml(p) {
    if (p.quote) return '<div class="price"><small>قیمت</small><b class="quote">استعلام قیمت</b></div>';
    var t = p.tiers[0], first = calc(p, { tier: 0 });
    return '<div class="price"><small>شروع از</small><b>' + money(first.total) + '</b></div>';
  }
  function badgeHtml(p) {
    if (!p.badge) return '';
    return '<span class="badge ' + (p.badgeKind || '') + '">' + esc(p.badge) + '</span>';
  }
  function cardHtml(p) {
    var cat = catById(p.cat);
    return '<article class="pcard reveal" data-pid="' + p.id + '">' +
      '<div class="pcard-media">' + badgeHtml(p) +
      '<img src="assets/img/' + p.img + '" alt="' + esc(p.alt) + '" loading="lazy" width="960" height="720">' +
      '</div>' +
      '<div class="pcard-body">' +
      '<span class="pcard-cat">' + esc(cat ? cat.title : '') + '</span>' +
      '<h3>' + esc(p.name) + '</h3>' +
      '<p class="pcard-desc">' + esc(p.tag) + '</p>' +
      '<div class="pcard-foot">' + priceHtml(p) +
      '<div class="quick">' +
      '<button class="btn btn--primary" type="button" data-open-product="' + p.id + '">انتخاب و قیمت</button>' +
      '<button class="icon-act" type="button" data-quick-add="' + p.id + '" aria-label="افزودن سریع ' + esc(p.name) + ' به سبد خرید" title="افزودن سریع">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="20" r="1.6"/><circle cx="18" cy="20" r="1.6"/><path d="M2.5 3h2.2l2.4 11.2a1.8 1.8 0 0 0 1.8 1.4h8.9a1.8 1.8 0 0 0 1.8-1.4L21 7H6"/><path d="M12 10h5M14.5 7.5v5"/></svg>' +
      '</button></div></div></div></article>';
  }

  /* ---------- shell: drawer, modal, toast ---------- */
  var shellReady = false, modalPid = null, modalSel = null;
  function ensureShell() {
    if (shellReady) return;
    shellReady = true;
    var d = document.createElement('div');
    d.innerHTML =
      '<div class="backdrop" id="backdrop"></div>' +
      '<aside class="drawer" id="cartDrawer" aria-label="سبد خرید" aria-hidden="true">' +
        '<div class="drawer-head"><h3>سبد خرید <span id="drawerCount"></span></h3>' +
        '<button class="x-btn" type="button" data-close-drawer aria-label="بستن سبد خرید"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M5 5l14 14M19 5L5 19"/></svg></button></div>' +
        '<div class="drawer-body" id="drawerBody"></div>' +
        '<div class="drawer-foot" id="drawerFoot"></div>' +
      '</aside>' +
      '<div class="modal" id="pModal" role="dialog" aria-modal="true" aria-label="جزئیات محصول">' +
        '<div class="modal-box"><button class="x-btn modal-close" type="button" data-close-modal aria-label="بستن پنجره محصول"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M5 5l14 14M19 5L5 19"/></svg></button>' +
        '<div id="modalBody"></div></div>' +
      '</div>' +
      '<div class="toasts" id="toasts" aria-live="polite"></div>';
    while (d.firstChild) document.body.appendChild(d.firstChild);
  }
  function openDrawer() {
    ensureShell();
    document.getElementById('cartDrawer').classList.add('is-open');
    document.getElementById('cartDrawer').setAttribute('aria-hidden', 'false');
    document.getElementById('backdrop').classList.add('is-open');
    document.body.style.overflow = 'hidden';
  }
  function closeAll() {
    var dr = document.getElementById('cartDrawer'), bd = document.getElementById('backdrop'), md = document.getElementById('pModal');
    if (dr) { dr.classList.remove('is-open'); dr.setAttribute('aria-hidden', 'true'); }
    if (md) md.classList.remove('is-open');
    if (bd) bd.classList.remove('is-open');
    document.body.style.overflow = '';
    if (modalPid) { modalPid = null; modalSel = null; if (history.replaceState) history.replaceState(null, '', location.pathname + location.search); }
  }
  function toast(msg) {
    ensureShell();
    var box = document.getElementById('toasts');
    var t = document.createElement('div');
    t.className = 'toast';
    t.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12.5l5 5L20 6.5"/></svg><span>' + esc(msg) + '</span>';
    box.appendChild(t);
    setTimeout(function () { t.style.transition = 'opacity .3s, transform .3s'; t.style.opacity = '0'; t.style.transform = 'translateY(8px)'; setTimeout(function () { t.remove(); }, 320); }, 2600);
  }

  /* ---------- product modal ---------- */
  function openProduct(pid, rawSel, push) {
    ensureShell();
    var p = byId(pid); if (!p) return;
    modalPid = pid; modalSel = normalizeSel(p, rawSel || {});
    renderModal();
    var md = document.getElementById('pModal');
    md.classList.add('is-open');
    document.getElementById('backdrop').classList.add('is-open');
    document.body.style.overflow = 'hidden';
    md.querySelector('.modal-box').scrollTop = 0;
    if (push !== false && history.replaceState) history.replaceState(null, '', location.pathname + location.search + '#p=' + pid);
  }
  function renderModal() {
    var p = byId(modalPid); if (!p) return;
    var c = calc(p, modalSel), cat = catById(p.cat);
    var h = '<div class="pmodal-grid"><div class="pmodal-media">' +
      '<div style="position:relative">' + badgeHtml(p) + '<img src="assets/img/' + p.img + '" alt="' + esc(p.alt) + '" width="960" height="720"></div>' +
      '<div class="pmodal-meta">' +
        '<span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>' + esc(p.days) + '</span>' +
        '<span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 7h16v13H4zM4 7l2-3h12l2 3M9 12h6"/></svg>' + (p.quote ? 'استعلام قیمت' : 'قیمت لحظه‌ای') + '</span>' +
        (p.featured ? '<span>پرفروش</span>' : '') +
      '</div></div><div class="pmodal-info">' +
      '<span class="pcard-cat">' + esc(cat ? cat.title : '') + '</span>' +
      '<h2 id="modalTitle">' + esc(p.name) + '</h2>' +
      '<p class="desc">' + p.desc + '</p>' +
      '<div class="specs">' + p.specs.map(function (s) { return '<div><small>' + esc(s[0]) + '</small><b>' + esc(s[1]) + '</b></div>'; }).join('') + '</div>';
    (p.groups || []).forEach(function (g) {
      h += '<div class="opt-group" data-group="' + g.key + '"><label>' + esc(g.label) + '</label><div class="chips">' +
        g.options.map(function (o) {
          return '<button type="button" class="chip' + (modalSel[g.key] === o.id ? ' is-on' : '') + '" data-opt="' + o.id + '" aria-pressed="' + (modalSel[g.key] === o.id) + '">' +
            '<span>' + esc(o.label) + (o.note ? '<small>' + esc(o.note) + '</small>' : '') + '</span></button>';
        }).join('') + '</div></div>';
    });
    var tiers = p.tiers || [{ qty: 1, mult: 1 }];
    if (tiers.length > 1) {
      h += '<div class="opt-group" data-group="tier"><label>' + (p.cat === 'digital' ? 'تعداد' : (p.unit === 'متر' || p.unit === 'ساعت' ? 'مقدار' : 'تیراژ')) + '<span>' + (p.quote ? 'قیمت پس از استعلام' : 'با تیراژ بالاتر ارزان‌تر') + '</span></label><div class="chips">' +
        tiers.map(function (t, i) {
          var cc = calc(p, Object.assign({}, modalSel, { tier: i }));
          var save = (!cc.quote && cc.disc > 0) ? '<span class="save">٪' + fa(cc.disc) + ' تخفیف</span>' : '';
          return '<button type="button" class="chip' + (modalSel.tier === i ? ' is-on' : '') + '" data-tier="' + i + '" aria-pressed="' + (modalSel.tier === i) + '">' +
            '<span>' + tierLabel(p, t) + save + '</span></button>';
        }).join('') + '</div></div>';
    }
    h += priceBoxHtml(p, c) +
      '<div class="pmodal-actions">' +
      '<button type="button" class="btn btn--primary btn--lg" data-add-modal>' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="20" r="1.6"/><circle cx="18" cy="20" r="1.6"/><path d="M2.5 3h2.2l2.4 11.2a1.8 1.8 0 0 0 1.8 1.4h8.9a1.8 1.8 0 0 0 1.8-1.4L21 7H6"/></svg>' +
      (c.quote ? 'ثبت درخواست استعلام' : 'افزودن به سبد خرید') + '</button>' +
      '<a class="btn btn--ghost btn--lg" href="checkout.html">مشاهده سبد خرید</a></div>' +
      '<p class="pb-note" style="margin-top:10px">فایل آماده دارید؟ بعد از ثبت سفارش، فایل را با قالب PDF، AI، PSD، JPG یا PNG در واتساپ یا تلگرام برای ما بفرستید.</p>' +
      '</div></div>';
    document.getElementById('modalBody').innerHTML = h;
  }
  function priceBoxHtml(p, c) {
    if (c.quote) {
      return '<div class="price-box"><div class="pb-row"><span>قیمت این سفارش</span><b class="quote" style="color:var(--gloss)">استعلام قیمت</b></div>' +
        '<div class="pb-note">این محصول قیمت ثابت ندارد. درخواست را ثبت کنید تا پس از بررسی فایل و گزینه‌ها، قیمت دقیق در واتساپ اعلام شود. سفارش استعلامی در سبد خرید ثبت می‌شود و مبلغ آن هنگام پرداخت محاسبه می‌شود.</div></div>';
    }
    var detail = '<div class="pb-row"><span>قیمت واحد</span><b>' + money(c.unit) + '</b></div>' +
      '<div class="pb-row"><span>' + (p.cat === 'digital' ? 'تعداد' : 'تیراژ') + ' انتخابی</span><b>' + tierLabel(p, c.tier) + '</b></div>';
    if (c.disc > 0) detail += '<div class="pb-row"><span>تخفیف تیراژ بالا</span><b style="color:var(--ok)">٪' + fa(c.disc) + ' نسبت به قیمت پایه</b></div>';
    return '<div class="price-box">' + detail +
      '<div class="pb-row pb-total"><span>قیمت کل</span><b>' + money(c.total) + '</b></div>' +
      '<div class="pb-note">قیمت‌ها بر اساس فهرست دی ماه ۱۴۰۵ است و سود پارسینو در آن لحاظ شده است. قیمت نهایی بعد از بررسی فایل و جنس کاغذ تأیید می‌شود. برای تیراژ بیش از گزینه‌های بالا استعلام بگیرید.</div></div>';
  }

  /* ---------- cart UI (drawer + any [data-cart-table]) ---------- */
  function syncCart() {
    var s = cartSummary();
    document.querySelectorAll('[data-cart-count]').forEach(function (el) { el.textContent = fa(s.count); });
    var drawer = document.getElementById('cartDrawer');
    if (drawer) {
      document.getElementById('drawerCount').textContent = s.count ? '(' + fa(s.count) + ' مورد)' : '';
      var body = document.getElementById('drawerBody'), foot = document.getElementById('drawerFoot');
      if (!s.lines.length) {
        body.innerHTML = '<div class="empty-box"><div class="upload-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="20" r="1.6"/><circle cx="18" cy="20" r="1.6"/><path d="M2.5 3h2.2l2.4 11.2a1.8 1.8 0 0 0 1.8 1.4h8.9a1.8 1.8 0 0 0 1.8-1.4L21 7H6"/></svg></div><p>سبد خرید شما خالی است.<br>از فروشگاه، محصول یا خدمت مورد نیازتان را انتخاب کنید.</p><a class="btn btn--ink btn--sm" href="shop.html">رفتن به فروشگاه</a></div>';
        foot.innerHTML = '';
        return;
      }
      body.innerHTML = s.lines.map(function (l) {
        return '<div class="citem"><img src="assets/img/' + l.p.img + '" alt="' + esc(l.p.alt) + '" width="78" height="66">' +
          '<div><h4>' + esc(l.p.name) + '</h4><p>' + esc(optionText(l)) + (l.packs > 1 ? ' · ' + fa(l.packs) + ' بسته' : '') + '</p>' +
          '<div class="qty" style="margin-top:6px"><button type="button" data-pack="' + esc(l.key) + '" data-d="-1" aria-label="کاهش">−</button><b>' + fa(l.packs) + '</b><button type="button" data-pack="' + esc(l.key) + '" data-d="1" aria-label="افزایش">+</button></div></div>' +
          '<div class="ci-price">' + (l.c.quote ? '<b style="color:var(--gloss)">استعلام قیمت</b>' : '<b>' + money(l.total) + '</b><small>واحد ' + money(l.c.unit) + '</small>') +
          '<button type="button" class="x-btn" style="width:28px;height:28px" data-remove="' + esc(l.key) + '" aria-label="حذف از سبد خرید"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 5l14 14M19 5L5 19"/></svg></button></div></div>';
      }).join('');
      foot.innerHTML = '<div class="row"><span>جمع کل' + (s.quoteCount ? ' (بدون موارد استعلامی)' : '') + '</span><b>' + money(s.sum) + '</b></div>' +
        (s.discount > 0 ? '<div class="row" style="color:var(--ok)"><span>تخفیف تیراژ</span><span>− ' + money(s.discount) + '</span></div>' : '') +
        '<a class="btn btn--primary btn--block btn--lg" href="checkout.html">ادامه و ثبت سفارش</a>' +
        '<button class="btn btn--ghost btn--block btn--sm" type="button" data-close-drawer>ادامه خرید</button>';
    }
  }

  /* ---------- uploader ---------- */
  var ACCEPT = ['pdf', 'ai', 'psd', 'jpg', 'jpeg', 'png'], MAX_SIZE = 20 * 1024 * 1024;
  function Uploader(root, onChange) {
    var input = root.querySelector('input[type=file]'), list = root.querySelector('[data-file-list]');
    var zone = root.querySelector('[data-upload-zone]');
    var files = [];
    function ext(name) { return (name.split('.').pop() || '').toLowerCase(); }
    function render() {
      if (!list) return;
      list.innerHTML = files.map(function (f, i) {
        return '<div class="file-item"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/></svg>' +
          '<b>' + esc(f.name) + '</b><small>' + fileSize(f.size) + '</small>' +
          '<button type="button" data-file-remove="' + i + '" aria-label="حذف فایل ' + esc(f.name) + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M5 5l14 14M19 5L5 19"/></svg></button></div>';
      }).join('');
      if (onChange) onChange(files.slice());
    }
    function add(fl) {
      var ok = 0, bad = 0;
      Array.prototype.forEach.call(fl, function (f) {
        if (ACCEPT.indexOf(ext(f.name)) === -1) { toast('قالب فایل «' + f.name + '» مجاز نیست'); bad++; return; }
        if (f.size > MAX_SIZE) { toast('حجم فایل «' + f.name + '» بیشتر از ۲۰ مگابایت است'); bad++; return; }
        if (files.length >= 8) { toast('حداکثر ۸ فایل را می‌توانید انتخاب کنید'); return; }
        files.push(f); ok++;
      });
      if (ok) toast(fa(ok) + ' فایل انتخاب شد');
      render();
    }
    if (input) {
      input.addEventListener('change', function () { add(input.files); input.value = ''; });
    }
    if (zone) {
      zone.addEventListener('click', function (e) { if (e.target.closest('button') || e.target.closest('label')) return; if (input) input.click(); });
      zone.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && input && e.target === zone) { e.preventDefault(); input.click(); } });
      ['dragenter', 'dragover'].forEach(function (ev) { zone.addEventListener(ev, function (e) { e.preventDefault(); zone.classList.add('is-drag'); }); });
      ['dragleave', 'drop'].forEach(function (ev) { zone.addEventListener(ev, function (e) { e.preventDefault(); zone.classList.remove('is-drag'); }); });
      zone.addEventListener('drop', function (e) { if (e.dataTransfer && e.dataTransfer.files) add(e.dataTransfer.files); });
    }
    if (list) {
      list.addEventListener('click', function (e) {
        var b = e.target.closest('[data-file-remove]');
        if (!b) return;
        files.splice(+b.getAttribute('data-file-remove'), 1); render();
      });
    }
    return { files: function () { return files.slice(); }, clear: function () { files = []; render(); } };
  }

  /* ---------- global events ---------- */
  document.addEventListener('click', function (e) {
    var t = e.target;
    var openBtn = t.closest('[data-open-product]');
    if (openBtn) { openProduct(openBtn.getAttribute('data-open-product')); return; }
    var quick = t.closest('[data-quick-add]');
    if (quick) { addToCart(quick.getAttribute('data-quick-add'), {}, 1); return; }
    if (t.closest('[data-cart-open]')) { openDrawer(); return; }
    if (t.closest('[data-close-drawer]') || t.closest('[data-close-modal]') || t.id === 'backdrop') { closeAll(); return; }
    var rm = t.closest('[data-remove]'); if (rm) { removeLine(rm.getAttribute('data-remove')); return; }
    var pk = t.closest('[data-pack]'); if (pk) { setPacks(pk.getAttribute('data-pack'), +pk.getAttribute('data-d')); return; }
    var opt = t.closest('#pModal [data-opt]');
    if (opt) { var g = opt.closest('.opt-group').getAttribute('data-group'); modalSel[g] = opt.getAttribute('data-opt'); renderModal(); return; }
    var tr = t.closest('#pModal [data-tier]');
    if (tr) { modalSel.tier = +tr.getAttribute('data-tier'); renderModal(); return; }
    if (t.closest('[data-add-modal]')) { addToCart(modalPid, modalSel, 1); if (document.getElementById('pModal')) document.getElementById('pModal').classList.remove('is-open'); return; }
    var navT = t.closest('[data-nav-toggle]');
    if (navT) { var nav = document.getElementById('nav'); if (nav) nav.classList.toggle('is-open'); return; }
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeAll();
    var nav = document.getElementById('nav');
    if (nav && nav.classList.contains('is-open') && e.key === 'Escape') nav.classList.remove('is-open');
  });

  function initReveal() {
    var els = document.querySelectorAll('.reveal');
    if (!('IntersectionObserver' in window)) { els.forEach(function (el) { el.classList.add('in'); }); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.06 });
    els.forEach(function (el) { io.observe(el); });
  }
  function initHeader() {
    var nav = document.getElementById('nav');
    if (nav) {
      nav.addEventListener('click', function (e) { if (e.target.closest('a')) nav.classList.remove('is-open'); });
      var page = document.body.getAttribute('data-page');
      var map = { home: 'index.html', shop: 'shop.html', checkout: 'checkout.html', track: 'track.html', contact: 'contact.html', articles: 'articles.html', article: 'articles.html' };
      if (page && map[page]) {
        Array.prototype.forEach.call(nav.querySelectorAll('a'), function (a) {
          if (a.getAttribute('href') === map[page]) a.classList.add('is-active');
        });
      }
    }
  }
  function openFromHash() {
    var m = /[#&]p=([a-z0-9-]+)/i.exec(location.hash);
    if (m && byId(m[1])) openProduct(m[1], null, false);
  }

  document.addEventListener('DOMContentLoaded', function () {
    ensureShell();
    syncCart();
    initHeader();
    initReveal();
    openFromHash();
    window.addEventListener('hashchange', openFromHash);
  });

  window.DBApp = {
    fa: fa, toEn: toEn, num: num, money: money, esc: esc, byId: byId, catById: catById,
    fileSize: fileSize, calc: calc, normalizeSel: normalizeSel, tierLabel: tierLabel,
    getCart: getCart, addToCart: addToCart, setPacks: setPacks, removeLine: removeLine,
    cartSummary: cartSummary, optionText: optionText, cardHtml: cardHtml, priceHtml: priceHtml,
    openProduct: openProduct, toast: toast, Uploader: Uploader, syncCart: syncCart, initReveal: initReveal,
    ORD_KEY: ORD_KEY, CART_KEY: CART_KEY, ACCEPT: ACCEPT, MAX_SIZE: MAX_SIZE
  };
})();

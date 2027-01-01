/* Order tracking by order code (orders stored in localStorage) */
(function () {
  'use strict';
  var A = window.DBApp, DB = window.DB;
  var form = document.getElementById('trackForm');
  if (!form) return;
  var input = document.getElementById('trackCode'), out = document.getElementById('trackResult'), recent = document.getElementById('recentOrders');
  var STEPS = ['ثبت سفارش', 'تأیید فایل', 'پرداخت', 'چاپ', 'تحویل'];
  var STATUS = ['ثبت شده — در انتظار بررسی فایل و پرداخت', 'فایل تأیید شد — در انتظار پرداخت', 'پرداخت تأیید شد — در صف چاپ', 'در حال چاپ و آماده‌سازی', 'آماده تحویل / ارسال شد'];

  function orders() { try { return JSON.parse(localStorage.getItem(A.ORD_KEY)) || []; } catch (e) { return []; } }
  function norm(v) {
    var s = A.toEn(String(v || '')).toUpperCase().replace(/[\s\u200c\u200f\u200e]/g, '');
    if (/^\d{6}$/.test(s)) s = 'DB-' + s;
    return s;
  }
  function date(ts) {
    try { return new Intl.DateTimeFormat('fa-IR', { calendar: 'persian', year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(ts)); }
    catch (e) { return A.fa(new Date(ts).toLocaleString('en-GB')); }
  }
  function show(code) {
    var list = orders(), o = list.filter(function (x) { return x.code === code; })[0];
    if (!o) {
      out.innerHTML = '<div class="track-card" style="text-align:center"><p style="font-size:14px;color:var(--ink-3);line-height:2;margin-bottom:14px">سفارشی با شماره <b dir="ltr">' + A.esc(A.fa(code)) + '</b> در این مرورگر پیدا نشد.<br>شماره سفارش را بررسی کنید یا برای پیگیری، در واتساپ پیام بدهید.</p>' +
        '<a class="btn btn--primary btn--sm" href="https://wa.me/989105929795?text=' + encodeURIComponent('سلام، برای پیگیری سفارشم نیاز به راهنمایی دارم.') + '" target="_blank" rel="noopener">پیگیری در واتساپ</a></div>';
      return;
    }
    var st = Math.min(Math.max(o.status || 0, 0), STEPS.length - 1);
    var tl = STEPS.map(function (s, i) {
      return '<div class="tl-step ' + (i < st ? 'is-done' : i === st ? 'is-now' : '') + '"><span>' + s + '</span></div>';
    }).join('');
    var rows = o.items.map(function (it) {
      return '<div class="row"><span>' + A.esc(it.name) + ' — ' + A.esc(it.opt) + (it.packs > 1 ? ' × ' + A.fa(it.packs) : '') + '</span><b>' + (it.quote ? 'استعلام قیمت' : A.money(it.total)) + '</b></div>';
    }).join('');
    rows += '<div class="row"><span>جمع کالاها</span><b>' + A.money(o.sum) + '</b></div>';
    if (o.discount > 0) rows += '<div class="row"><span>تخفیف تیراژ</span><b style="color:var(--ok)">− ' + A.money(o.discount) + '</b></div>';
    rows += '<div class="row"><span>نوع تحویل</span><b>' + A.esc(o.deliveryLabel) + ' · ' + A.esc(o.shipLabel) + '</b></div>';
    if (o.customer && o.customer.name) rows += '<div class="row"><span>ثبت به نام</span><b>' + A.esc(o.customer.name) + '</b></div>';
    if (o.customer && o.customer.city) rows += '<div class="row"><span>شهر</span><b>' + A.esc(o.customer.city) + '</b></div>';
    if (o.files && o.files.length) rows += '<div class="row"><span>فایل‌های انتخاب‌شده</span><b>' + o.files.map(function (f) { return A.esc(f.name) + ' (' + A.fileSize(f.size) + ')'; }).join('، ') + '</b></div>';
    if (o.customer && o.customer.note) rows += '<div class="row"><span>توضیحات</span><b>' + A.esc(o.customer.note) + '</b></div>';
    out.innerHTML = '<div class="track-card">' +
      '<div class="track-top"><div><b dir="ltr">' + A.esc(A.fa(o.code)) + '</b><div style="font-size:12px;color:var(--muted)">' + date(o.ts) + '</div></div><span class="status-pill">' + STATUS[st] + '</span></div>' +
      '<div class="timeline">' + tl + '</div>' +
      '<div class="track-lines">' + rows + '</div>' +
      '<div class="pay-note" style="margin:16px 0 0"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 8h.01M11 12h1v5h1"/></svg><span>وضعیت سفارش با تأیید فایل، پرداخت و پیشرفت چاپ به‌روزرسانی می‌شود. برای پیگیری سریع‌تر، شماره سفارش را در واتساپ بفرستید.</span></div>' +
      '<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:14px"><a class="btn btn--wa btn--sm" target="_blank" rel="noopener" href="https://wa.me/989105929795?text=' + encodeURIComponent('سلام، پیگیری سفارش ' + o.code + ' — ' + o.customer.name) + '">پیگیری در واتساپ</a>' +
      '<a class="btn btn--ghost btn--sm" href="shop.html">ثبت سفارش جدید</a></div></div>';
  }
  function renderRecent() {
    var list = orders();
    if (!list.length) { recent.innerHTML = '<p style="font-size:12.5px;color:var(--muted);text-align:center">هنوز سفارشی در این مرورگر ثبت نشده است. بعد از ثبت اولین سفارش، شماره آن همین‌جا نمایش داده می‌شود.</p>'; return; }
    recent.innerHTML = '<p style="font-size:12.5px;color:var(--muted);margin-bottom:8px">سفارش‌های این مرورگر:</p><div style="display:flex;gap:8px;flex-wrap:wrap">' +
      list.map(function (o) {
        return '<button type="button" class="chip" data-code="' + A.esc(o.code) + '"><span>' + A.fa(o.code) + '<small>' + date(o.ts) + '</small></span></button>';
      }).join('') + '</div>';
  }
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var code = norm(input.value);
    if (!code) { A.toast('شماره سفارش را وارد کنید'); input.focus(); return; }
    show(code);
  });
  recent.addEventListener('click', function (e) {
    var b = e.target.closest('[data-code]'); if (!b) return;
    input.value = A.fa(b.getAttribute('data-code'));
    show(b.getAttribute('data-code'));
  });
  renderRecent();
  try {
    var q = new URLSearchParams(location.search).get('code');
    if (q) { input.value = A.fa(norm(q)); show(norm(q)); }
  } catch (e) {}
})();

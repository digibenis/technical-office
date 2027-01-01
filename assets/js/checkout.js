/* Checkout page: cart review, customer form, file upload, order registration (card-to-card, WhatsApp/Telegram follow-up) */
(function () {
  'use strict';
  var A = window.DBApp, DB = window.DB;
  var form = document.getElementById('orderForm');
  if (!form) return;

  var DELIVERY = {
    pickup: { label: 'تحویل حضوری', ship: 'رایگان', note: 'با هماهنگی تلفنی' },
    post: { label: 'ارسال با پست', ship: 'پس‌کرایه (پرداخت هنگام تحویل)', note: 'به سراسر ایران' },
    online: { label: 'تحویل دیجیتال فایل', ship: 'رایگان', note: 'ارسال فایل در واتساپ یا ایمیل' }
  };
  var state = { delivery: 'pickup', files: [] };

  var uploader = new A.Uploader(document.querySelector('#orderForm [data-uploader]'), function (files) { state.files = files; });

  function persianDate(ts) {
    try {
      return new Intl.DateTimeFormat('fa-IR', { calendar: 'persian', year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(ts));
    } catch (e) { return A.fa(new Date(ts).toLocaleDateString('en-GB')); }
  }
  function lineHtml(l) {
    var p = l.p;
    return '<div class="citem" style="grid-template-columns:92px 1fr auto;padding:12px">' +
      '<img src="assets/img/' + p.img + '" alt="' + A.esc(p.alt) + '" width="92" height="72" style="width:92px;height:72px">' +
      '<div><h4 style="font-size:14.5px">' + A.esc(p.name) + '</h4><p>' + A.esc(A.optionText(l)) + (l.packs > 1 ? ' · ' + A.fa(l.packs) + ' بسته' : '') + '</p>' +
      '<div class="qty" style="margin-top:8px"><button type="button" data-pack="' + A.esc(l.key) + '" data-d="-1" aria-label="کاهش تعداد بسته">−</button><b>' + A.fa(l.packs) + '</b><button type="button" data-pack="' + A.esc(l.key) + '" data-d="1" aria-label="افزایش تعداد بسته">+</button>' +
      '<span style="font-size:11.5px;color:var(--muted);padding:0 8px">تعداد کل: ' + A.fa(l.qty) + ' ' + (p.unit || 'عدد') + '</span></div></div>' +
      '<div class="ci-price">' + (l.c.quote ? '<b style="color:var(--gloss)">استعلام قیمت</b><small>پس از بررسی فایل</small>' : '<b>' + A.money(l.total) + '</b><small>واحد ' + A.money(l.c.unit) + '</small>') +
      '<button type="button" class="x-btn" style="width:30px;height:30px" data-remove="' + A.esc(l.key) + '" aria-label="حذف از سبد خرید"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 5l14 14M19 5L5 19"/></svg></button></div></div>';
  }
  function render() {
    var s = A.cartSummary();
    var empty = document.getElementById('emptyCart'), wrap = document.getElementById('orderFormWrap');
    if (!s.lines.length) {
      empty.style.display = '';
      wrap.style.display = 'none';
      document.querySelector('.checkout-side').style.display = 'none';
      return;
    }
    empty.style.display = 'none';
    wrap.style.display = '';
    document.querySelector('.checkout-side').style.display = '';
    document.getElementById('cartLines').innerHTML = s.lines.map(lineHtml).join('');
    // ticket
    document.getElementById('ticketCount').textContent = A.fa(s.count) + ' مورد';
    document.getElementById('ticketBody').innerHTML = s.lines.map(function (l) {
      return '<div class="ticket-item"><div><span>' + A.esc(l.p.name) + (l.packs > 1 ? ' × ' + A.fa(l.packs) : '') + '</span><small>' + A.esc(A.optionText(l)) + '</small></div>' +
        '<b>' + (l.c.quote ? 'استعلام' : A.money(l.total)) + '</b></div>';
    }).join('');
    var d = DELIVERY[state.delivery];
    var sum = '<div class="row"><span>جمع کالاها' + (s.quoteCount ? ' (بدون ' + A.fa(s.quoteCount) + ' مورد استعلامی)' : '') + '</span><span>' + A.money(s.sum) + '</span></div>';
    if (s.discount > 0) sum += '<div class="row disc"><span>تخفیف تیراژ بالا</span><span>− ' + A.money(s.discount) + '</span></div>';
    sum += '<div class="row"><span>هزینه ارسال / تحویل</span><span>' + d.ship + '</span></div>';
    sum += '<div class="row total"><span>قابل پرداخت</span><b>' + A.money(s.sum) + '</b></div>';
    sum += '<p class="ticket-note">' + (s.quoteCount ? '<b>' + A.fa(s.quoteCount) + ' مورد استعلامی</b> در این سفارش است؛ مبلغ آن‌ها بعد از بررسی فایل در واتساپ اعلام و به جمع اضافه می‌شود. ' : '') +
      'پرداخت به‌صورت کارت‌به‌کارت انجام می‌شود و شماره کارت پس از تأیید سفارش ارسال می‌گردد.</p>';
    document.getElementById('ticketSum').innerHTML = sum;
  }

  /* delivery radios */
  var dg = document.getElementById('deliveryGrid');
  dg.addEventListener('change', function (e) {
    var r = e.target.closest('input[name=delivery]'); if (!r) return;
    state.delivery = r.value;
    Array.prototype.forEach.call(dg.querySelectorAll('.radio-card'), function (c) { c.classList.toggle('is-on', c.contains(r)); });
    render();
  });

  document.addEventListener('cart:change', render);

  /* clear a field error as soon as the customer edits it */
  form.addEventListener('input', function (e) {
    var f = e.target.closest('.field');
    if (f && f.classList.contains('has-err')) f.classList.remove('has-err');
  });

  /* validation */
  function setErr(id, on) {
    var f = document.getElementById(id).closest('.field');
    f.classList.toggle('has-err', !!on);
  }
  function validate() {
    var ok = true;
    var name = document.getElementById('fName').value.trim();
    var phone = A.toEn(document.getElementById('fPhone').value).replace(/[\s\-()]/g, '').replace(/^(\+98|0098|98)/, '0');
    var addr = document.getElementById('fAddress').value.trim();
    if (name.length < 3) { setErr('fName', true); ok = false; } else setErr('fName', false);
    if (!/^09\d{9}$/.test(phone)) { setErr('fPhone', true); ok = false; } else setErr('fPhone', false);
    if (state.delivery === 'post' && addr.length < 10) { setErr('fAddress', true); ok = false; } else setErr('fAddress', false);
    var firstBad = form.querySelector('.field.has-err');
    if (firstBad) firstBad.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return ok ? { name: name, phone: phone } : null;
  }

  function newCode(orders) {
    var code;
    do { code = 'DB-' + String(Math.floor(100000 + Math.random() * 900000)); }
    while (orders.some(function (o) { return o.code === code; }));
    return code;
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var s = A.cartSummary();
    if (!s.lines.length) { A.toast('سبد خرید خالی است'); return; }
    var v = validate();
    if (!v) { A.toast('لطفاً خطاهای فرم را برطرف کنید'); return; }
    var orders = [];
    try { orders = JSON.parse(localStorage.getItem(A.ORD_KEY)) || []; } catch (err) { orders = []; }
    var code = newCode(orders);
    var delivery = state.delivery, d = DELIVERY[delivery];
    var order = {
      code: code, ts: Date.now(), status: 0,
      customer: {
        name: v.name, phone: v.phone,
        city: document.getElementById('fCity').value.trim(),
        email: document.getElementById('fEmail').value.trim(),
        address: document.getElementById('fAddress').value.trim(),
        note: document.getElementById('fNote').value.trim()
      },
      delivery: delivery, deliveryLabel: d.label, shipLabel: d.ship,
      items: s.lines.map(function (l) {
        return { pid: l.pid, name: l.p.name, opt: A.optionText(l), packs: l.packs, qty: l.qty, unit: l.c.unit, total: l.total, quote: l.c.quote };
      }),
      sum: s.sum, discount: s.discount, raw: s.raw, quoteCount: s.quoteCount,
      files: state.files.map(function (f) { return { name: f.name, size: f.size }; })
    };
    orders.unshift(order);
    try { localStorage.setItem(A.ORD_KEY, JSON.stringify(orders.slice(0, 40))); } catch (err) {}
    localStorage.removeItem(A.CART_KEY);
    A.syncCart();
    showSuccess(order);
  });

  function showSuccess(o) {
    document.getElementById('orderFormWrap').style.display = 'none';
    document.getElementById('emptyCart').style.display = 'none';
    document.querySelector('.checkout-side').style.display = 'none';
    var box = document.getElementById('successBox');
    box.classList.add('is-on');
    document.getElementById('orderCode').textContent = A.fa(o.code);
    document.getElementById('successText').innerHTML = '<b>' + A.esc(o.customer.name) + '</b> عزیز، سفارش شما با موفقیت ثبت شد. برای ادامه، سفارش را در واتساپ یا تلگرام بفرستید و فایل‌ها' + (o.files.length ? ' («' + o.files.map(function (f) { return A.esc(f.name); }).join('»، «') + '»)' : '') + ' و رسید پرداخت را همان‌جا ارسال کنید.';
    var rows = o.items.map(function (it) {
      return '<div class="row"><span>' + A.esc(it.name) + ' — ' + A.esc(it.opt) + (it.packs > 1 ? ' × ' + A.fa(it.packs) : '') + '</span><b>' + (it.quote ? 'استعلام قیمت' : A.money(it.total)) + '</b></div>';
    }).join('');
    rows += '<div class="row"><span>نوع تحویل</span><b>' + o.deliveryLabel + ' · ' + o.shipLabel + '</b></div>';
    if (o.discount > 0) rows += '<div class="row"><span>تخفیف تیراژ</span><b style="color:var(--ok)">− ' + A.money(o.discount) + '</b></div>';
    rows += '<div class="row" style="font-size:1rem"><span>قابل پرداخت' + (o.quoteCount ? ' (بدون موارد استعلامی)' : '') + '</span><b>' + A.money(o.sum) + '</b></div>';
    rows += '<div class="row"><span>تاریخ ثبت</span><b>' + persianDate(o.ts) + '</b></div>';
    document.getElementById('successSummary').innerHTML = '<div class="track-lines" style="text-align:right;margin-bottom:16px">' + rows + '</div>';

    var lines = ['سلام، سفارش من در پارسینو ثبت شد.', 'شماره سفارش: ' + o.code, 'نام: ' + o.customer.name, 'اقلام سفارش:'];
    o.items.forEach(function (it) {
      lines.push('• ' + it.name + ' — ' + it.opt + (it.packs > 1 ? ' × ' + A.fa(it.packs) : '') + ' — ' + (it.quote ? 'استعلام قیمت' : A.money(it.total)));
    });
    lines.push('جمع قابل پرداخت: ' + A.money(o.sum) + (o.quoteCount ? ' (بدون ' + A.fa(o.quoteCount) + ' مورد استعلامی)' : ''));
    lines.push('نوع تحویل: ' + o.deliveryLabel + ' — ' + o.shipLabel);
    if (o.files.length) lines.push('فایل‌های انتخاب‌شده: ' + o.files.map(function (f) { return f.name; }).join('، '));
    if (o.customer.note) lines.push('توضیحات: ' + o.customer.note);
    lines.push('لطفاً شماره کارت برای پرداخت کارت‌به‌کارت را بفرستید.');
    var text = lines.join('\n');
    document.getElementById('waOrder').href = 'https://wa.me/989105929795?text=' + encodeURIComponent(text);
    document.getElementById('tgOrder').href = 'https://t.me/share/url?url=' + encodeURIComponent('https://digibenis.github.io/technical-office/') + '&text=' + encodeURIComponent(text);
    document.getElementById('trackLink').href = 'track.html?code=' + encodeURIComponent(o.code);
    box.scrollIntoView({ behavior: 'smooth', block: 'start' });
    window.scrollTo({ top: box.getBoundingClientRect().top + window.scrollY - 100, behavior: 'smooth' });
  }

  render();
  window.DBCheckout = { render: render };
})();

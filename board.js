/* Target board: hanging polaroids, finite RTL arrow navigation (stops at start & end), drag, lightbox */
(function () {
  'use strict';
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function el(tag, cls, txt) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt != null) e.textContent = txt;
    return e;
  }

  /* ---- lightbox (single instance) ---- */
  var lb, lbImg, lbGroup, lbTitle, lbSub, lastFocus;
  function buildLightbox() {
    lb = el('div', 'lb');
    lb.hidden = true;
    lb.setAttribute('role', 'dialog');
    lb.setAttribute('aria-modal', 'true');
    lb.setAttribute('aria-label', 'عرض البطاقة');
    var box = el('div', 'lb-box');
    var x = el('button', 'lb-x', '×');
    x.type = 'button';
    x.setAttribute('aria-label', 'إغلاق');
    lbImg = document.createElement('img');
    lbGroup = el('span', 'lb-grp');
    lbTitle = el('b');
    lbSub = el('span');
    box.appendChild(x); box.appendChild(lbImg); box.appendChild(lbGroup); box.appendChild(lbTitle); box.appendChild(lbSub);
    lb.appendChild(box);
    document.body.appendChild(lb);
    x.addEventListener('click', closeLb);
    lb.addEventListener('click', function (e) { if (e.target === lb) closeLb(); });
    document.addEventListener('keydown', function (e) {
      if (lb.hidden) return;
      if (e.key === 'Escape') { e.preventDefault(); closeLb(); }
      if (e.key === 'Tab') { e.preventDefault(); x.focus(); }
    });
  }
  function openLb(p, srcEl) {
    if (!lb) buildLightbox();
    lastFocus = srcEl || null;
    lbImg.src = p.img; lbImg.alt = p.alt || '';
    lbGroup.textContent = p.group || '';
    lbGroup.hidden = !p.group;
    lbTitle.textContent = p.title || '';
    lbSub.textContent = p.subtitle || '';
    lb.hidden = false;
    document.body.style.overflow = 'hidden';
    requestAnimationFrame(function () { lb.classList.add('open'); lb.querySelector('.lb-x').focus(); });
  }
  function closeLb() {
    lb.classList.remove('open');
    document.body.style.overflow = '';
    var lf = lastFocus; lastFocus = null;
    setTimeout(function () { lb.hidden = true; if (lf) lf.focus(); }, reduced ? 0 : 250);
  }

  /* ---- finite RTL board mount ---- */
  var cur = { photos: [] };
  function mount(photos) {
    cur.photos = photos;
    var sc = document.getElementById('board-sc');
    var vp = document.getElementById('board-vp');
    if (!sc || !vp) return;
    sc.textContent = '';
    if (!photos.length) return;

    var track = el('div', 'bd-track');
    var dragging = false, dragged = false;

    function makeCard(p, i) {
      var c = el('div', 'polaroid');
      c.style.setProperty('--rot', ((i * 137) % 9 - 4) + 'deg');
      c.style.setProperty('--dy', ((i * 89) % 14 - 7) + 'px');
      c.tabIndex = 0;
      c.setAttribute('role', 'button');
      c.setAttribute('aria-label', (p.title || '') + (p.subtitle ? ' — ' + p.subtitle : ''));
      if (p.group) c.appendChild(el('span', 'polaroid-grp', p.group));
      var img = document.createElement('img');
      img.src = p.img; img.alt = p.alt || ''; img.loading = 'lazy';
      img.draggable = false;
      c.appendChild(img);
      c.appendChild(el('b', '', p.title || ''));
      c.appendChild(el('span', 'polaroid-role', p.subtitle || ''));
      function open() { if (!dragged) openLb(p, c); }
      c.addEventListener('click', open);
      c.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); }
      });
      return c;
    }

    photos.forEach(function (p, i) { track.appendChild(makeCard(p, i)); });
    sc.appendChild(track);

    var offset = 0, maxOffset = 0;
    var dragStartX = 0, dragStartOff = 0;
    var prev = document.getElementById('bd-prev');
    var next = document.getElementById('bd-next');
    var OC = window.Board._onCleanup;
    function listen(t, ev, fn, opt) { t.addEventListener(ev, fn, opt); OC(function () { t.removeEventListener(ev, fn, opt); }); }

    function updateNav() {
      var atStart = offset <= 1;
      var atEnd = offset >= maxOffset - 1;
      if (prev) prev.disabled = atStart;
      if (next) next.disabled = atEnd;
    }
    function apply() {
      /* In RTL, start (card 1) is on the right edge at translateX(0); positive X shifts track right to bring later cards (left side) into view */
      track.style.transform = 'translateX(' + offset + 'px)';
      updateNav();
    }
    function clamp(v) {
      return Math.max(0, Math.min(maxOffset, v));
    }
    function measure() {
      maxOffset = Math.max(0, track.scrollWidth - sc.clientWidth);
      offset = clamp(offset);
      apply();
    }
    function step(dir) {
      measure();
      if ((dir < 0 && offset <= 0) || (dir > 0 && offset >= maxOffset)) return;
      var cardW = (window.innerWidth <= 560 ? 185 : 225) + 22;
      var visible = Math.max(1, Math.floor(sc.clientWidth / cardW));
      var jump = Math.max(cardW, Math.min(cardW * 2, visible * cardW));
      offset = clamp(offset + dir * jump);
      apply();
    }

    if (prev) {
      listen(prev, 'click', function () { step(-1); });
    }
    if (next) {
      listen(next, 'click', function () { step(1); });
    }

    listen(vp, 'keydown', function (e) {
      if (e.key === 'ArrowLeft') { e.preventDefault(); step(1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); step(-1); }
    });

    /* finite drag (clamped strictly to [0, maxOffset]) */
    listen(vp, 'pointerdown', function (e) {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      measure();
      dragging = true; dragged = false;
      dragStartX = e.clientX; dragStartOff = offset;
      track.classList.add('is-dragging');
      vp.classList.add('is-dragging');
      try { vp.setPointerCapture(e.pointerId); } catch (err) {}
    });
    listen(vp, 'pointermove', function (e) {
      if (!dragging) return;
      var dx = e.clientX - dragStartX;
      if (Math.abs(dx) > 6) dragged = true;
      /* In RTL: dragging finger/mouse RIGHT (dx > 0) reveals cards further to the LEFT (higher offset) */
      offset = clamp(dragStartOff + dx);
      apply();
    });
    function endDrag() {
      if (!dragging) return;
      dragging = false;
      track.classList.remove('is-dragging');
      vp.classList.remove('is-dragging');
      setTimeout(function () { dragged = false; }, 60);
    }
    listen(vp, 'pointerup', endDrag);
    listen(vp, 'pointercancel', endDrag);

    listen(window, 'resize', measure);
    measure();
    setTimeout(measure, 60);
    setTimeout(measure, 400);
  }

  var teardowns = [];
  function mountSafe(photos) {
    teardowns.forEach(function (fn) { try { fn(); } catch (e) {} });
    teardowns = [];
    mount(photos);
  }
  function onCleanup(fn) { teardowns.push(fn); }

  window.Board = { mount: mountSafe, _onCleanup: onCleanup };
})();

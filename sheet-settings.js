/* Resala Nasr City: footer contact + social links from "الإعدادات" and editable page texts from "النصوص" (read only).
   Empty or missing value = keep the page default. Edit the sheet, not this file. */
(function () {
  'use strict';
  var SHEET = '1qe-QJUxRk4DeXa25UrZ-LMzjyo8DBNop7C5Sunhq0Fg';
  if (!window.fetch) return;

  var S = {}, T = {};
  window.RNC_SETTINGS = S;
  window.RNC_TEXTS = T;

  function csv(t) {
    var rows = [], row = [], f = '', q = false, i, c;
    for (i = 0; i < t.length; i++) {
      c = t[i];
      if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
      else if (c === '"') q = true;
      else if (c === ',') { row.push(f); f = ''; }
      else if (c === '\n') { row.push(f); rows.push(row); row = []; f = ''; }
      else if (c !== '\r') f += c;
    }
    if (f !== '' || row.length) { row.push(f); rows.push(row); }
    return rows;
  }

  function okUrl(u) { return /^https:\/\/[^\s"'<>]+$/.test(u); }
  function digits(s) { return (s || '').replace(/[^\d+]/g, ''); }

  function fetchTab(tabName) {
    var url = 'https://docs.google.com/spreadsheets/d/' + SHEET + '/gviz/tq?tqx=out:csv&headers=1&sheet=' + encodeURIComponent(tabName);
    var ctl = window.AbortController ? new AbortController() : null;
    var to = setTimeout(function () { if (ctl) ctl.abort(); }, 10000);
    return fetch(url, ctl ? { signal: ctl.signal } : {}).then(function (r) {
      if (!r.ok) throw new Error('http ' + r.status);
      return r.text();
    }).then(function (t) {
      clearTimeout(to);
      if (!t || /^\s*</.test(t)) return null;
      return csv(t);
    }).catch(function () {
      clearTimeout(to);
      return null;
    });
  }

  function applyFooterSettings() {
    var list = document.querySelector('.f-contact');
    var social = document.querySelector('.f-brand .social');
    if (list) {
      var li = list.querySelectorAll('li');
      function replaceWithIcon(item, child) {
        if (!item || !child) return;
        var svgIcon = item.querySelector('svg');
        item.textContent = '';
        if (svgIcon) item.appendChild(svgIcon);
        item.appendChild(child);
      }
      function setText(item, val, ltr) {
        if (!item || !val) return;
        var s = document.createElement('span');
        if (ltr) s.setAttribute('dir', 'ltr');
        s.textContent = val;
        replaceWithIcon(item, s);
      }
      if (S.address) setText(li[0], 'العنوان: ' + S.address, false);
      if (S.phone) {
        var d = digits(S.phone);
        if (d) {
          var a = document.createElement('a');
          a.href = 'tel:' + d; a.setAttribute('dir', 'ltr'); a.textContent = S.phone;
          replaceWithIcon(li[1], a);
        }
      }
      if (S.email && /^[^\s@<>"']+@[^\s@<>"']+$/.test(S.email)) {
        var m = document.createElement('a');
        m.href = 'mailto:' + S.email; m.textContent = S.email;
        replaceWithIcon(li[2], m);
      }
      var w = digits(S.whatsapp).replace(/^\+/, '');
      if (w && /^\d{8,15}$/.test(w)) {
        var wa = document.createElement('a');
        wa.href = 'https://wa.me/' + w; wa.target = '_blank'; wa.rel = 'noopener'; wa.textContent = T.footer_wa_link || 'تواصل عبر واتساب';
        if (li[3]) {
          replaceWithIcon(li[3], wa);
        } else {
          var wi = document.createElement('li');
          var wIcon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
          wIcon.setAttribute('viewBox', '0 0 24 24');
          wIcon.setAttribute('fill', 'none');
          wIcon.setAttribute('stroke', 'currentColor');
          wIcon.setAttribute('stroke-width', '2');
          wIcon.setAttribute('stroke-linecap', 'round');
          wIcon.setAttribute('stroke-linejoin', 'round');
          wIcon.setAttribute('aria-hidden', 'true');
          var wPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
          wPath.setAttribute('d', 'M21 12a8 8 0 0 1-8 8H4l2.3-2.9A8 8 0 1 1 21 12Z');
          wIcon.appendChild(wPath);
          wi.appendChild(wIcon);
          wi.appendChild(wa); list.appendChild(wi);
        }
      }
    }
    if (social) {
      var map = [
        ['facebook', 'فيسبوك'],
        ['instagram', 'إنستجرام'],
        ['linkedin', 'لينكدإن'],
        ['tiktok', 'تيك توك']
      ];
      map.forEach(function (pair) {
        var key = pair[0], label = pair[1], urlVal = S[key] || '';
        if (!okUrl(urlVal)) return;
        var el = social.querySelector('[aria-label*="' + label + '"]');
        if (!el) return;
        if (el.tagName === 'A') {
          el.href = urlVal;
        } else {
          var a = document.createElement('a');
          a.href = urlVal; a.target = '_blank'; a.rel = 'noopener';
          a.setAttribute('aria-label', el.getAttribute('aria-label').replace(' (قريبًا)', ''));
          while (el.firstChild) a.appendChild(el.firstChild);
          el.parentNode.replaceChild(a, el);
        }
      });
    }
  }

  function applyTextsToRoot(root) {
    var scope = root || document;
    var nodes = scope.querySelectorAll('[data-set]');
    nodes.forEach(function (el) {
      var k = el.getAttribute('data-set');
      if (!k) return;
      var tv = (T[k] || '').trim();
      var sv = (S[k] || '').trim();
      var v = tv || sv;
      if (!v) return;
      var a = null;
      if (k === 'phone') {
        var d = digits(v);
        if (d) { a = document.createElement('a'); a.href = 'tel:' + d; a.setAttribute('dir', 'ltr'); a.textContent = v; }
      } else if (k === 'whatsapp') {
        var w = digits(v).replace(/^\+/, '');
        if (/^\d{8,15}$/.test(w)) { a = document.createElement('a'); a.href = 'https://wa.me/' + w; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'راسلنا على واتساب'; }
      } else if (k === 'email') {
        if (/^[^\s@<>"']+@[^\s@<>"']+$/.test(v)) { a = document.createElement('a'); a.href = 'mailto:' + v; a.textContent = v; }
      } else if (k === 'address') {
        el.textContent = v;
        return;
      } else if (!tv && okUrl(sv)) {
        a = document.createElement('a'); a.href = sv; a.target = '_blank'; a.rel = 'noopener'; a.textContent = sv;
      } else {
        el.textContent = v;
        return;
      }
      if (a) { el.textContent = ''; el.appendChild(a); }
    });
  }

  window.RNC_APPLY_TEXTS = applyTextsToRoot;

  fetchTab('الإعدادات').then(function (rows) {
    if (!rows || !rows.length) return;
    rows.slice(1).forEach(function (c) {
      var k = (c[0] || '').trim();
      if (k) S[k] = (c[1] || '').trim();
    });
    applyFooterSettings();
    applyTextsToRoot(document);
    if (typeof window.RNC_REFRESH_CONTACT === 'function') window.RNC_REFRESH_CONTACT();
  });

  fetchTab('النصوص').then(function (rows) {
    if (!rows || !rows.length) return;
    var r0a = (rows[0][0] || '').trim().toLowerCase();
    var r0b = (rows[0][1] || '').trim().toLowerCase();
    var hasKeyHeader = r0a === 'key' || r0a === 'المفتاح' || r0a === 'مفتاح';
    if (!hasKeyHeader && rows[0].length > 3) return;
    var dataRows = (hasKeyHeader || r0b === 'value' || r0b === 'القيمة' || r0b === 'النص') ? rows.slice(1) : rows;
    dataRows.forEach(function (c) {
      var k = (c[0] || '').trim();
      var v = (c[1] || '').trim();
      if (k && v) T[k] = v;
    });
    applyFooterSettings();
    applyTextsToRoot(document);
  });
})();


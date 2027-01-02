/* Resala Nasr City: yearly targets wheel from sheet tabs "التارجتات" and "قوافل السنوات" (read only),
   enriched with documented annual target reports (تارجت عهد ووصال 2024 و تارجت غيث 2025).
   التارجتات: السنة | اسم التارجت | وصف | المستفيدون | منشور
   قوافل السنوات: السنة | الاسم | الفترة | الأثر | نوع | منشور */
(function () {
  'use strict';
  var SHEET = '1qe-QJUxRk4DeXa25UrZ-LMzjyo8DBNop7C5Sunhq0Fg';
  var wrap = document.getElementById('yr-wheel');
  if (!wrap || !window.fetch) return;

  var TARGET_PRESETS = window.RNC_TARGET_PRESETS || {};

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
  function yes(v) { v = (v || '').trim().toLowerCase(); return v === 'نعم' || v === 'yes' || v === 'y' || v === 'true' || v === '1'; }
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function get(tab, cb) {
    var url = 'https://docs.google.com/spreadsheets/d/' + SHEET + '/gviz/tq?tqx=out:csv&headers=1&sheet=' + encodeURIComponent(tab);
    var ctl = window.AbortController ? new AbortController() : null;
    var to = setTimeout(function () { if (ctl) ctl.abort(); }, 10000);
    fetch(url, ctl ? { signal: ctl.signal } : {}).then(function (r) {
      if (!r.ok) throw new Error('http ' + r.status);
      return r.text();
    }).then(function (t) {
      clearTimeout(to);
      if (tab === 'قوافل السنوات') {
        try { sessionStorage.setItem('rnc_year_convoys_csv_v2', JSON.stringify({ ts: Date.now(), csv: t })); } catch (err) {}
      }
      cb(csv(t).slice(1), null);
    })
      .catch(function (e) { clearTimeout(to); cb(null, e); });
  }

  function updateArchiveTotals(rows) {
    if (typeof window.RNC_COMPUTE_TOTALS !== 'function') return;
    var totals = window.RNC_COMPUTE_TOTALS(rows);
    var statMap = { count: totals.count, convoy: totals.convoy, camp: totals.camp };
    Array.prototype.forEach.call(document.querySelectorAll('[data-live-stat]'), function (elm) {
      var key = elm.getAttribute('data-live-stat');
      if (!(key in statMap) || !statMap[key]) return;
      if (typeof window.RNC_SET_COUNT === 'function') window.RNC_SET_COUNT(elm, statMap[key]);
      else elm.setAttribute('data-count', String(statMap[key]));
    });
    var barsHost = document.getElementById('impact-chart1-bars');
    var yrs = Object.keys(totals.byYear).sort();
    if (barsHost && yrs.length) {
      var maxVal = yrs.reduce(function (mx, y) { return Math.max(mx, totals.byYear[y]); }, 1);
      barsHost.textContent = '';
      yrs.forEach(function (yr) {
        var val = totals.byYear[yr];
        var h = Math.max(12, Math.round((val / maxVal) * 100));
        var bar = el('div', 'bar');
        var fill = el('i');
        fill.setAttribute('data-h', String(h));
        fill.style.height = h + '%';
        var kLabel = val >= 1000 ? (val / 1000).toFixed(1) + 'K' : String(val);
        fill.appendChild(el('span', 'val', kLabel));
        bar.appendChild(fill);
        bar.appendChild(el('b', '', yr));
        barsHost.appendChild(bar);
      });
    }
  }

  function applyPreset(t) {
    var p = TARGET_PRESETS[t.year];
    if (!p) return t;
    return {
      year: t.year,
      name: p.name,
      desc: p.desc,
      chip: p.chip,
      benef: p.benef,
      quickStats: p.quickStats,
      report: p.report,
      boardSub: p.boardSub,
      boardMembers: p.boardMembers,
      pub: true
    };
  }

  function formatTargetHeading(name) {
    if (!name) return 'تارجت ';
    return /^تارجت(?:\s|$)/.test(name) ? name + ' ' : 'تارجت ' + name + ' ';
  }

  var targets = [], convoys = [], cur = 0;
  var needle = document.getElementById('w-needle'), yearBig = document.getElementById('w-year'), count = document.getElementById('w-count');
  var tName = document.getElementById('tg-name'), tSub = document.getElementById('tg-sub'), tChip = document.getElementById('tg-chip');
  var svg = document.getElementById('w-svg');

  function angle(i) { var n = targets.length; return n < 2 ? 0 : -70 + (140 / (n - 1)) * i; }
  function pos(ang, r) { var a = ang * Math.PI / 180; return [200 + r * Math.sin(a), 190 - r * Math.cos(a)]; }

  function buildSvg() {
    var ns = 'http://www.w3.org/2000/svg';
    var ticks = document.getElementById('w-ticks');
    ticks.textContent = '';
    for (var a = -75; a <= 75; a += 5) {
      var p1 = pos(a, 148), p2 = pos(a, a % 15 === 0 ? 136 : 142);
      var l = document.createElementNS(ns, 'line');
      l.setAttribute('x1', p1[0]); l.setAttribute('y1', p1[1]);
      l.setAttribute('x2', p2[0]); l.setAttribute('y2', p2[1]);
      l.setAttribute('stroke', 'var(--line-2)'); l.setAttribute('stroke-width', a % 15 === 0 ? '2' : '1');
      ticks.appendChild(l);
    }
    var ylab = document.getElementById('w-years');
    ylab.textContent = '';
    targets.forEach(function (t, i) {
      var p = pos(angle(i), 128);
      var tx = document.createElementNS(ns, 'text');
      tx.setAttribute('x', p[0]); tx.setAttribute('y', p[1]);
      tx.setAttribute('text-anchor', 'middle');
      tx.setAttribute('class', 'w-year' + (i === cur ? ' on' : ''));
      tx.setAttribute('font-size', '17');
      tx.style.cursor = 'pointer';
      tx.textContent = t.year;
      tx.addEventListener('click', function () {
        if (cur !== i) { cur = i; render(); }
      });
      ylab.appendChild(tx);
    });
  }

  function renderCardStats(t, rowsC) {
    var box = document.getElementById('tg-stats');
    if (!box) return;
    box.textContent = '';
    var items;
    if (t.quickStats && t.quickStats.length) {
      items = t.quickStats.map(function (it) {
        return { val: it.val, lbl: it.lbl, soon: false };
      });
    } else {
      items = [
        { val: t.benef || 'قيد التحديث', lbl: 'مستفيد في القوافل', soon: !t.benef },
        { val: rowsC.length ? String(rowsC.length) : 'قيد التحديث', lbl: 'قافلة وكامب', soon: !rowsC.length },
        { val: 'قيد التحديث', lbl: 'طبيب مشارك', soon: true },
        { val: 'قيد التحديث', lbl: 'متطوع', soon: true }
      ];
    }
    items.forEach(function (it) {
      var st = el('div', 'tg-st');
      st.appendChild(el('div', 'v' + (it.soon ? ' soon' : ''), it.val));
      st.appendChild(el('div', 'l', it.lbl));
      box.appendChild(st);
    });
  }

  function renderReport(report) {
    var host = document.getElementById('td-report');
    var tilesWrap = document.getElementById('td-tiles-wrap');
    if (!host) return;
    host.textContent = '';
    if (!report) {
      host.hidden = true;
      if (tilesWrap) tilesWrap.hidden = false;
      return;
    }
    host.hidden = false;
    if (tilesWrap) tilesWrap.hidden = true;

    /* 1. Hero Total Banner */
    var hero = el('div', 'tgr-hero');
    hero.appendChild(el('span', 'tgr-hero-k', report.heroKicker));
    hero.appendChild(el('div', 'tgr-hero-lbl', report.totalLbl));
    var numRow = el('div', 'tgr-hero-num');
    numRow.appendChild(el('b', 'tgr-hero-val', report.totalVal));
    numRow.appendChild(el('span', 'tgr-hero-unit', report.totalUnit));
    hero.appendChild(numRow);
    host.appendChild(hero);

    /* 2. All Headline Statistics Grid */
    var kpiGrid = el('div', 'tgr-kpis' + (report.kpis.length === 5 ? ' cols-5' : ''));
    report.kpis.forEach(function (k) {
      var c = el('div', 'tgr-kpi');
      c.appendChild(el('div', 'v', k.val));
      c.appendChild(el('div', 'l', k.lbl));
      if (k.sub) c.appendChild(el('div', 's', k.sub));
      kpiGrid.appendChild(c);
    });
    host.appendChild(kpiGrid);

    /* 3. Detailed Written Sections */
    var secGrid = el('div', 'tgr-sections');
    report.sections.forEach(function (s) {
      var card = el('article', 'tgr-sec' + (s.wide ? ' wide' : ''));
      var hd = el('div', 'tgr-sec-hd');
      hd.appendChild(el('h4', 'tgr-sec-title', s.title));
      if (s.badge) hd.appendChild(el('span', 'tgr-badge', s.badge));
      card.appendChild(hd);

      if (s.chips && s.chips.length) {
        var chWrap = el('div', 'tgr-chips');
        s.chips.forEach(function (ch) {
          chWrap.appendChild(el('span', 'tgr-chip', ch));
        });
        card.appendChild(chWrap);
      }

      if (s.subCols && s.subCols.length) {
        var cols = el('div', 'tgr-subcols');
        s.subCols.forEach(function (col) {
          var sub = el('div', 'tgr-subcol');
          var shd = el('div', 'tgr-subcol-hd');
          shd.appendChild(el('b', '', col.title));
          if (col.badge) shd.appendChild(el('span', 'tgr-badge', col.badge));
          sub.appendChild(shd);
          sub.appendChild(el('p', 'tgr-sec-p', col.text));
          cols.appendChild(sub);
        });
        card.appendChild(cols);
      }

      if (s.list && s.list.length) {
        var ul = el('ul', 'tgr-dev-list');
        s.list.forEach(function (item) {
          ul.appendChild(el('li', 'tgr-dev', item));
        });
        card.appendChild(ul);
      }

      if (s.text) card.appendChild(el('p', 'tgr-sec-p', s.text));
      if (s.callout) card.appendChild(el('div', 'tgr-callout', s.callout));
      secGrid.appendChild(card);
    });
    host.appendChild(secGrid);
  }

  function render() {
    var t = targets[cur];
    if (!t) return;
    needle.style.transform = 'rotate(' + angle(cur) + 'deg)';
    yearBig.textContent = t.year;
    count.textContent = 'السنة ' + (cur + 1) + ' من ' + targets.length;
    Array.prototype.forEach.call(document.querySelectorAll('.w-year'), function (y, i) { y.classList.toggle('on', i === cur); });
    tName.textContent = t.name || 'قيد التحديث';
    tSub.textContent = t.desc || 'وصف التارجت قيد التحديث — يُنشر فور اعتماده من الفرع.';
    tChip.textContent = t.chip || ((t.benef ? t.benef + ' ' : '') + 'مستفيد في القوافل' + (t.benef ? '' : ' — قيد التحديث'));
    var rowsC = convoys.filter(function (c) { return c.year === t.year; });
    renderCardStats(t, rowsC);
    var tgBtn = document.getElementById('tg-btn');
    if (tgBtn) tgBtn.textContent = t.name ? 'تفاصيل ' + (/^تارجت(?:\s|$)/.test(t.name) ? t.name : 'تارجت ' + t.name) + ' ←' : 'تفاصيل التارجت ←';
    var wPrev = document.getElementById('w-prev'), wNext = document.getElementById('w-next');
    if (wPrev) wPrev.disabled = cur >= targets.length - 1;
    if (wNext) wNext.disabled = cur <= 0;
    renderDetail();
  }

  function renderDetail() {
    var t = targets[cur];
    var rows = convoys.filter(function (c) { return c.year === t.year; });
    var tt = document.getElementById('td-title');
    tt.textContent = '';
    tt.appendChild(document.createTextNode(formatTargetHeading(t.name)));
    var ys = el('span', 'td-year', t.year);
    tt.appendChild(ys);

    var subEl = document.getElementById('td-sub');
    if (t.report && t.report.heroKicker) subEl.textContent = t.report.heroKicker;
    else subEl.textContent = t.name ? (t.desc || '') : 'اسم التارجت قيد التحديث';

    renderReport(t.report || null);

    var noteEl = document.getElementById('td-note');
    if (noteEl) {
      noteEl.textContent = (t.report && t.report.note)
        ? t.report.note
        : 'أرقام القوافل موثقة من تصميم إحصائيات كل قافلة، وأرقام الأطباء والمتطوعين قيد التوثيق';
    }

    /* convoys list */
    var cw = document.getElementById('td-convoys-wrap');
    var g = document.getElementById('td-list');
    g.textContent = '';
    if (cw) cw.hidden = !!(t.report && !rows.length);
    if (!rows.length) g.appendChild(el('p', 'cv-empty', 'قوافل السنة قيد التوثيق.'));
    rows.forEach(function (r) {
      var c = el('div', 'tcv');
      c.appendChild(el('b', '', r.name));
      var m = el('div', 'm');
      if (r.period) m.appendChild(el('span', '', 'الفترة: ' + r.period));
      m.appendChild(el('span', '', 'الأثر: ' + (r.impact || 'قيد التوثيق')));
      c.appendChild(m);
      c.appendChild(el('span', 'chip ' + (r.kind === 'كامب' ? 'dark' : 'blue'), r.kind));
      g.appendChild(c);
    });

    if (!t.report) {
      /* tiles with count-up */
      function countTile(elm, num, prefix) {
        var reducedM = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (!num) { elm.textContent = 'قيد التحديث'; elm.classList.add('soon'); return; }
        elm.classList.remove('soon');
        function fmt(v) { return (prefix || '') + Math.round(v).toLocaleString('en-US'); }
        function run() {
          if (reducedM || !('IntersectionObserver' in window)) { elm.textContent = fmt(num); return; }
          var io = new IntersectionObserver(function (en) {
            en.forEach(function (x) {
              if (!x.isIntersecting) return;
              io.unobserve(elm);
              var st = null, dur = 1400;
              function step(ts) { if (!st) st = ts; var p = Math.min((ts - st) / dur, 1), e = 1 - Math.pow(1 - p, 3); elm.textContent = fmt(num * e); if (p < 1) requestAnimationFrame(step); }
              requestAnimationFrame(step);
            });
          }, { threshold: .4 });
          io.observe(elm);
        }
        run();
      }
      countTile(document.getElementById('tl-benef'), t.benef ? parseFloat(String(t.benef).replace(/[^0-9.]/g, '')) : 0, '+');
      countTile(document.getElementById('tl-convoys'), rows.length, '');
    }

    /* photo board */
    var photos = [];
    var bdSubEl = document.getElementById('bd-sub');
    if (t.boardMembers && t.boardMembers.length) {
      if (bdSubEl) bdSubEl.textContent = t.boardSub || 'قادة الفرع وبورد اللجان';
      t.boardMembers.forEach(function (m, i) {
        photos.push({
          img: 'images/board/ph-' + (i % 8 + 1) + '.svg',
          group: m.group,
          title: m.name,
          subtitle: m.role,
          alt: m.name + ' — ' + m.role + ' (' + m.group + ')'
        });
      });
    } else {
      if (bdSubEl) bdSubEl.textContent = 'لحظات من العطاء.. وذكريات صنعت الأثر.';
      rows.forEach(function (r, i) {
        photos.push({
          img: 'images/board/ph-' + (i % 8 + 1) + '.svg',
          title: r.name,
          subtitle: 'صورة مؤقتة — تُستبدل بصور التوثيق',
          alt: 'صورة مؤقتة ل' + r.kind + ' ' + r.name
        });
      });
    }
    document.getElementById('board').hidden = !photos.length;
    if (window.Board) window.Board.mount(photos);
  }

  function go(d) { cur = Math.min(targets.length - 1, Math.max(0, cur + d)); render(); }
  document.getElementById('w-prev').addEventListener('click', function () { go(1); });
  document.getElementById('w-next').addEventListener('click', function () { go(-1); });
  wrap.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
    if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
    if (e.key === 'Home') { e.preventDefault(); cur = 0; render(); }
    if (e.key === 'End') { e.preventDefault(); cur = targets.length - 1; render(); }
  });

  /* drag */
  var drag = false;
  function angFromEvent(e) {
    var r = svg.getBoundingClientRect();
    var x = (e.clientX - r.left) / r.width * 400 - 200;
    var y = (e.clientY - r.top) / r.height * 210 - 190;
    return Math.atan2(x, -y) * 180 / Math.PI;
  }
  function nearest(a) {
    var best = 0, bd = 999;
    targets.forEach(function (t, i) { var d = Math.abs(angle(i) - a); if (d < bd) { bd = d; best = i; } });
    return best;
  }
  svg.addEventListener('pointerdown', function (e) { drag = true; svg.setPointerCapture(e.pointerId); var c = nearest(angFromEvent(e)); if (c !== cur) { cur = c; render(); } });
  svg.addEventListener('pointermove', function (e) { if (!drag) return; var c = nearest(angFromEvent(e)); if (c !== cur) { cur = c; render(); } });
  svg.addEventListener('pointerup', function () { drag = false; });
  svg.addEventListener('pointercancel', function () { drag = false; });

  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var sb = reduced ? 'auto' : 'smooth';
  document.getElementById('tg-btn').addEventListener('click', function () {
    document.getElementById('tdet').scrollIntoView({ behavior: sb, block: 'start' });
  });
  document.getElementById('td-back').addEventListener('click', function () {
    document.getElementById('yr-wheel').scrollIntoView({ behavior: sb, block: 'start' });
  });

  function pickInitialIndex(list) {
    var qy = '';
    try { qy = (new URLSearchParams(location.search)).get('year') || ''; } catch (e) {}
    if (qy) {
      for (var i = 0; i < list.length; i++) {
        if (list[i].year === qy) return i;
      }
    }
    for (var j = 0; j < list.length; j++) {
      if (list[j].name) return j;
    }
    return 0;
  }

  function ensurePresetYears(list) {
    var seen = {};
    list.forEach(function (t) { seen[t.year] = true; });
    Object.keys(TARGET_PRESETS).forEach(function (yr) {
      if (!seen[yr]) {
        list.push(applyPreset({ year: yr, name: '', desc: '', benef: '', pub: true }));
      }
    });
    return list.sort(function (a, b) { return b.year.localeCompare(a.year); });
  }

  get('التارجتات', function (trows, e1) {
    get('قوافل السنوات', function (crows) {
      if (e1 || !trows) {
        targets = ensurePresetYears([]);
      } else {
        targets = trows.map(function (c) { return { year: (c[0] || '').trim(), name: (c[1] || '').trim(), desc: (c[2] || '').trim(), benef: (c[3] || '').trim(), pub: yes(c[4]) }; })
          .filter(function (t) { return t.year && t.pub; })
          .map(applyPreset);
        targets = ensurePresetYears(targets);
      }
      convoys = (crows || []).map(function (c) { return { year: (c[0] || '').trim(), name: (c[1] || '').trim(), period: (c[2] || '').trim(), impact: (c[3] || '').trim(), kind: (c[4] || '').trim() || 'قافلة', pub: yes(c[5]) }; })
        .filter(function (c) { return c.year && c.name && c.pub; });
      updateArchiveTotals(convoys);
      cur = pickInitialIndex(targets);
      buildSvg();
      render();
    });
  });
})();

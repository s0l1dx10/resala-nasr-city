/* Resala Nasr City: news feed from Google Sheet (read only).
   Supports optional sheet columns for headline total, total label, and detailed breakdown. */
(function () {
  'use strict';
  var CFG = {
    sheetId: '1qe-QJUxRk4DeXa25UrZ-LMzjyo8DBNop7C5Sunhq0Fg',
    gid: '1570491129'
  };
  var box = document.querySelector('[data-cat-group="news"]');
  if (!box || !window.fetch) return;
  var note = box.parentNode.querySelector('p[style]');
  var CAT = {
    'غيث': ['gaith', 'blue'],
    'غراس': ['gharas', 'red'],
    'جوار': ['gewar', 'dark']
  };
  var MON = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  var fallback = box.innerHTML;

  function csv(t) {
    var rows = [], row = [], f = '', q = false, i, c;
    for (i = 0; i < t.length; i++) {
      c = t[i];
      if (q) {
        if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c;
      } else if (c === '"') q = true;
      else if (c === ',') { row.push(f); f = ''; }
      else if (c === '\n') { row.push(f); rows.push(row); row = []; f = ''; }
      else if (c !== '\r') f += c;
    }
    if (f !== '' || row.length) { row.push(f); rows.push(row); }
    return rows;
  }

  function yes(v) {
    v = (v || '').trim().toLowerCase();
    return v === 'نعم' || v === 'yes' || v === 'y' || v === 'true' || v === '1';
  }

  function driveId(s) {
    s = (s || '').trim();
    if (!s) return '';
    var m = s.match(/\/d\/([A-Za-z0-9_-]{15,})/) || s.match(/[?&]id=([A-Za-z0-9_-]{15,})/);
    if (m) return m[1];
    return /^[A-Za-z0-9_-]{15,}$/.test(s) ? s : '';
  }

  function ids(cell) {
    return (cell || '').split(/[\s,;،]+/).map(driveId).filter(Boolean);
  }

  function img(id, w) {
    return 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(id) + '&sz=w' + w;
  }

  function dateInfo(s) {
    var m = (s || '').trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (!m) return { key: 0, label: (s || '').trim() };
    return { key: +m[1] * 10000 + +m[2] * 100 + +m[3], label: +m[3] + ' ' + MON[+m[2] - 1] + ' ' + m[1] };
  }

  function el(tag, cls, txt) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt) e.textContent = txt;
    return e;
  }

  function normHdr(h) {
    return (h || '').trim().replace(/[:：؟?()]/g, ' ').replace(/\s+/g, ' ');
  }

  function detectColumns(headers) {
    var map = { totalLabel: -1, details: -1 };
    headers.forEach(function (raw, idx) {
      var h = normHdr(raw);
      if (!h) return;
      if (map.totalLabel === -1 && (h.indexOf('عنوان الإجمالي') !== -1 || h.indexOf('وصف الإجمالي') !== -1 || h.indexOf('تسمية الإجمالي') !== -1)) {
        map.totalLabel = idx;
      }
      if (map.details === -1 && (
        h.indexOf('الأرقام التفصيلية') !== -1 ||
        h.indexOf('الارقام التفصيلية') !== -1 ||
        h.indexOf('تفاصيل الأرقام') !== -1 ||
        h.indexOf('تفاصيل الارقام') !== -1 ||
        h.indexOf('الإحصائيات التفصيلية') !== -1 ||
        h.indexOf('الاحصائيات التفصيلية') !== -1 ||
        h.indexOf('تفصيل الإحصائيات') !== -1
      )) {
        map.details = idx;
      }
    });
    return map;
  }

  function isNumericToken(s) {
    return /^[0-9\u0660-\u0669][0-9\u0660-\u0669,،.+%]*$/.test((s || '').trim());
  }

  function parseSubStats(raw) {
    var out = [];
    if (!raw) return out;
    raw.split(/[\n|؛;]+/).forEach(function (chunk) {
      var line = chunk.trim().replace(/^[•\-*·]+\s*/, '');
      if (!line) return;
      var m = line.match(/^(.+?)\s*[:：=]\s*(.+)$/);
      if (m) {
        var left = m[1].trim(), right = m[2].trim();
        if (isNumericToken(left) && right) { out.push({ value: left, label: right }); return; }
        if (isNumericToken(right) && left) { out.push({ value: right, label: left }); return; }
      }
      m = line.match(/^([0-9\u0660-\u0669][0-9\u0660-\u0669,،.+%]*)\s+(.+)$/);
      if (m) { out.push({ value: m[1].trim(), label: m[2].trim() }); return; }
      m = line.match(/^(.+?)\s+([0-9\u0660-\u0669][0-9\u0660-\u0669,،.+%]*)$/);
      if (m) { out.push({ value: m[2].trim(), label: m[1].trim() }); }
    });
    return out;
  }

  function extractStatsAndDesc(r) {
    var rawDesc = (r.desc || '').trim();
    var cleanLines = [];
    var total = null;

    if (r.benef) {
      total = {
        value: r.benef.trim(),
        label: (r.totalLabel || '').trim() || 'إجمالي المستفيدين'
      };
    }

    var totalLineRe = /^\s*(إجمالي\s+(?:المستفيدين|الاستفادات|الحالات|الكشوفات|الخدمات)|إجمالي\s+[^\s:：]+)\s*[:：]\s*([0-9\u0660-\u0669][0-9\u0660-\u0669,،.]*)\s*(?:مستفيد[ًاا]*|مستفيدين|استفادة|حالة|كشف[ًاا]*)?\s*[.،]?\s*$/;

    rawDesc.split(/\r?\n/).forEach(function (line) {
      var trimmed = line.trim();
      if (!trimmed) return;
      var m = trimmed.match(totalLineRe);
      if (m && !total) {
        total = {
          value: m[2].trim(),
          label: (r.totalLabel || '').trim() || m[1].trim()
        };
        return;
      }
      if (m && total) {
        return;
      }
      cleanLines.push(trimmed);
    });

    var subStats = parseSubStats(r.details);
    if (r.vols) {
      var hasVols = subStats.some(function (s) { return s.label.indexOf('متطوع') !== -1; });
      if (!hasVols) subStats.push({ value: r.vols.trim(), label: 'متطوع' });
    }

    return {
      desc: cleanLines.join('\n'),
      total: total,
      subStats: subStats
    };
  }

  /* Reusable News Card Component — used for every news item in "أخبارنا" */
  function buildNewsCard(r, n) {
    var catName = (r.cat || '').trim() || 'أخبارنا';
    var cat = CAT[catName] || ['gaith', 'blue'];
    var photos = ids(r.photos);
    var statImg = ids(r.stat)[0] || '';
    var d = dateInfo(r.date);
    var parsed = extractStatsAndDesc(r);

    var cardEl = el('article', 'news-card rv in');
    cardEl.setAttribute('data-cat', cat[0]);

    var inlineDate = d.label ? el('span', 'news-date-inline', d.label) : null;

    /* 1. Full-width uncropped cover photo (if present) + single date pill */
    if (photos.length) {
      var coverBtn = el('button', 'news-cover gal-i');
      coverBtn.type = 'button';
      coverBtn.setAttribute('data-cap', r.title + (d.label ? ' — ' + d.label : ''));
      coverBtn.setAttribute('aria-label', 'تكبير صورة ' + r.title);

      var coverPh = el('span', 'ph news-lb-ph');
      var coverImg = el('img', 'ph-img gal-img');
      coverImg.src = img(photos[0], 900);
      coverImg.setAttribute('data-full', img(photos[0], 1600));
      coverImg.alt = r.title;
      coverImg.loading = n === 0 ? 'eager' : 'lazy';
      coverImg.decoding = 'async';
      if (n === 0) coverImg.fetchPriority = 'high';
      coverPh.appendChild(coverImg);
      coverBtn.appendChild(coverPh);

      if (r.demo) coverBtn.appendChild(el('span', 'demo-tag', 'محتوى تجريبي'));
      if (d.label) coverBtn.appendChild(el('span', 'news-date', d.label));

      coverImg.addEventListener('error', function () {
        coverBtn.remove();
        if (inlineDate) inlineDate.hidden = false;
      });

      cardEl.appendChild(coverBtn);
    }

    /* Card body */
    var body = el('div', 'news-body');

    /* 2. Tag, (optional place / inline date if no cover), Title, Description */
    var topRow = el('div', 'news-top');
    topRow.appendChild(el('span', 'chip ' + cat[1] + ' news-tag', catName));
    if (r.place) topRow.appendChild(el('span', 'news-place', r.place));
    if (inlineDate) {
      inlineDate.hidden = photos.length > 0;
      topRow.appendChild(inlineDate);
    }
    if (r.demo && !photos.length) topRow.appendChild(el('span', 'news-demo-inline', 'محتوى تجريبي'));
    body.appendChild(topRow);

    body.appendChild(el('h2', 'news-title', r.title));

    if (parsed.desc) {
      var descEl = el('p', 'news-desc', parsed.desc);
      body.appendChild(descEl);
    }

    /* 3. Total number (large) + Detailed breakdown boxes (4/row desktop, 2/row mobile) — only if real data exists */
    if (parsed.total || parsed.subStats.length) {
      var statsWrap = el('div', 'news-stats');

      if (parsed.total) {
        var totalWrap = el('div', 'news-total');
        totalWrap.appendChild(el('b', 'news-total-val', parsed.total.value));
        totalWrap.appendChild(el('span', 'news-total-lbl', parsed.total.label));
        statsWrap.appendChild(totalWrap);
      }

      if (parsed.subStats.length) {
        var subGrid = el('div', 'news-substats');
        parsed.subStats.forEach(function (item) {
          var tile = el('div', 'news-substat');
          tile.appendChild(el('b', 'news-substat-val', item.value));
          tile.appendChild(el('span', 'news-substat-lbl', item.label));
          subGrid.appendChild(tile);
        });
        statsWrap.appendChild(subGrid);
      }

      body.appendChild(statsWrap);
    }

    /* 4. Equal square gallery thumbnails (3/row desktop, 2/row mobile) — click to enlarge */
    var seenIds = {};
    var galleryIds = [];
    if (statImg) {
      seenIds[statImg] = true;
      galleryIds.push({ id: statImg, label: 'تصميم إحصائيات: ' + r.title });
    }
    photos.slice(1).forEach(function (id, idx) {
      if (!id || seenIds[id] || (photos[0] && id === photos[0])) return;
      seenIds[id] = true;
      galleryIds.push({ id: id, label: r.title + ' — صورة ' + (idx + 2) });
    });

    if (galleryIds.length) {
      var galEl = el('div', 'news-gallery');
      galleryIds.forEach(function (gItem) {
        var btn = el('button', 'news-gal-item gal-i');
        btn.type = 'button';
        btn.setAttribute('data-cap', gItem.label);
        btn.setAttribute('aria-label', 'تكبير ' + gItem.label);

        var ph = el('span', 'ph news-lb-ph');
        var im = el('img', 'ph-img gal-img');
        im.src = img(gItem.id, 480);
        im.width = 480;
        im.height = 480;
        im.setAttribute('data-full', img(gItem.id, 1600));
        im.alt = gItem.label;
        im.loading = 'lazy';
        im.decoding = 'async';
        im.addEventListener('error', function () {
          btn.remove();
          if (!galEl.children.length) galEl.remove();
        });
        ph.appendChild(im);
        btn.appendChild(ph);
        galEl.appendChild(btn);
      });
      body.appendChild(galEl);
    }

    /* Optional link to full article ONLY when full article/specs/services exist in sheet */
    if (r.article || (r.specs && r.specs.trim()) || (r.services && r.services.trim())) {
      var moreWrap = el('div', 'news-more-wrap');
      var moreA = el('a', 'news-more-link', 'اقرأ التفاصيل الكاملة');
      moreA.href = 'news.html?id=' + encodeURIComponent(r.code || d.key || ('x' + n));
      moreWrap.appendChild(moreA);
      body.appendChild(moreWrap);
    }

    cardEl.appendChild(body);
    return cardEl;
  }

  window.RNC_NEWS_CARD = buildNewsCard;

  var detailBox = document.getElementById('nd');
  function block(t) { var d = el('div', 'nd-block'); d.appendChild(el('h2', 'nd-h', t)); return d; }

  function renderDetail(rows, wantId) {
    var r = rows.filter(function (x, i) { return (x.code && x.code === wantId) || String(x.k) === wantId || ('x' + i) === wantId; })[0];
    box.hidden = true;
    if (note) note.hidden = true;
    detailBox.hidden = false;
    detailBox.textContent = '';
    if (!r) {
      detailBox.appendChild(el('p', 'cv-empty', 'لم نجد هذا الخبر.'));
      var bk = el('a', 'btn btn-blue'); bk.href = 'news.html'; bk.textContent = 'كل الأخبار';
      detailBox.appendChild(bk);
      return;
    }
    document.title = r.title + ' | قوافل طبية رسالة – فرع مدينة نصر';
    var d = dateInfo(r.date);
    var parsed = extractStatsAndDesc(r);

    var head = el('div', 'nd-head');
    if (r.cat.trim()) head.appendChild(el('span', 'chip blue', r.cat.trim()));
    head.appendChild(el('h1', 'nd-title', r.title));
    var meta = el('p', 'nd-meta');
    meta.textContent = (r.place ? r.place + ' · ' : '') + d.label;
    head.appendChild(meta);
    if (r.demo) head.appendChild(el('p', 'cd-demo', 'محتوى تجريبي للعرض.'));
    detailBox.appendChild(head);

    var photos = ids(r.photos), stat = ids(r.stat)[0] || '';
    if (photos.length) {
      var fig = el('figure', 'nd-cover');
      var im = el('img'); im.src = img(photos[0], 1000); im.alt = r.title; im.loading = 'eager'; im.decoding = 'async';
      fig.appendChild(im); detailBox.appendChild(fig);
    }

    var body = r.article || parsed.desc;
    if (body) {
      var art = block('تفاصيل القافلة');
      body.split(/\n+/).forEach(function (para) {
        if (!para.trim()) return;
        var p = el('p', 'nd-article'); p.textContent = para.trim();
        art.appendChild(p);
      });
      detailBox.appendChild(art);
    }

    function parts(s) { return (s || '').split(/[\n,،;]+/).map(function (x) { return x.trim(); }).filter(Boolean); }
    var stats = [];
    if (parsed.total) stats.push([parsed.total.label, parsed.total.value]);
    parsed.subStats.forEach(function (s) { stats.push([s.label, s.value]); });
    if (stats.length) {
      var stb = block('أثر القافلة');
      var sg = el('div', 'nd-stats');
      stats.forEach(function (s) {
        var c = el('div', 'nd-stat');
        c.appendChild(el('b', '', s[1])); c.appendChild(el('span', '', s[0]));
        sg.appendChild(c);
      });
      stb.appendChild(sg); detailBox.appendChild(stb);
    }

    var sp = parts(r.specs);
    if (sp.length) {
      var pb = block('التخصصات الطبية');
      var pg = el('div', 'nd-specs');
      sp.forEach(function (x) { pg.appendChild(el('span', 'chip blue', x)); });
      pb.appendChild(pg); detailBox.appendChild(pb);
    }

    var sv = parts(r.services);
    if (sv.length) {
      var vb = block('الخدمات المقدمة');
      var ul = el('ul', 'cd-svc');
      sv.forEach(function (x) { ul.appendChild(el('li', '', x)); });
      vb.appendChild(ul); detailBox.appendChild(vb);
    }

    if (stat) {
      var sb = block('أثر القافلة بالأرقام');
      var sf = el('figure', 'cv-stat');
      var si = el('img'); si.src = img(stat, 960); si.alt = 'تصميم إحصائيات: ' + r.title; si.loading = 'lazy'; si.decoding = 'async';
      si.addEventListener('error', function () { sf.classList.add('bad'); });
      sf.appendChild(si); sb.appendChild(sf); detailBox.appendChild(sb);
    }

    if (photos.length > 1) {
      var gb = block('صور من القافلة');
      var g = el('div', 'cv-photos nd-photos');
      photos.slice(1).forEach(function (id) {
        var pi = el('img', 'cv-photo');
        pi.src = img(id, 640); pi.alt = r.title; pi.loading = 'lazy'; pi.decoding = 'async';
        pi.addEventListener('error', function () { pi.classList.add('bad'); });
        g.appendChild(pi);
      });
      gb.appendChild(g); detailBox.appendChild(gb);
    }

    detailBox.appendChild(el('hr', 'nd-end'));
    var nav = el('div', 'nd-nav');
    var b1 = el('a', 'btn btn-blue'); b1.href = 'news.html'; b1.textContent = 'الرجوع إلى الأخبار';
    var b2 = el('a', 'nd-home'); b2.href = './'; b2.textContent = 'العودة للرئيسية';
    nav.appendChild(b1); nav.appendChild(b2);
    detailBox.appendChild(nav);
  }

  var CACHE_KEY = 'rnc_news_csv_v1';
  var CACHE_TTL = 5 * 60 * 1000;
  var url = 'https://docs.google.com/spreadsheets/d/' + CFG.sheetId + '/gviz/tq?tqx=out:csv&headers=1&gid=' + CFG.gid;

  function readCache() {
    try {
      var raw = sessionStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed.csv !== 'string' || !parsed.ts) return null;
      return parsed;
    } catch (e) { return null; }
  }
  function writeCache(text) {
    try { sessionStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), csv: text })); } catch (e) {}
  }

  function renderCsv(t) {
    var table = csv(t);
    var headers = table[0] || [];
    var colMap = detectColumns(headers);
    var rows = table.slice(1).map(function (c) {
      return {
        pub: c[0],
        date: c[1],
        cat: c[2] || '',
        title: (c[3] || '').trim(),
        place: (c[4] || '').trim(),
        desc: (c[5] || '').trim(),
        photos: c[6],
        stat: c[7],
        demo: yes(c[8]),
        code: (c[9] || '').trim(),
        article: (c[10] || '').trim(),
        benef: (c[11] || '').trim(),
        vols: (c[12] || '').trim(),
        specs: c[13],
        services: c[14],
        totalLabel: colMap.totalLabel !== -1 ? (c[colMap.totalLabel] || '').trim() : '',
        details: colMap.details !== -1 ? (c[colMap.details] || '').trim() : ''
      };
    }).filter(function (r) { return yes(r.pub) && r.title; });
    rows.forEach(function (r) { r.k = dateInfo(r.date).key; });
    rows.sort(function (a, b) { return b.k - a.k; });
    var wantId = new URLSearchParams(location.search).get('id');
    if (wantId && detailBox) { renderDetail(rows, wantId); return; }
    if (detailBox) detailBox.hidden = true;
    box.textContent = '';
    if (!rows.length) {
      box.appendChild(el('p', 'cv-empty', 'لا توجد أخبار منشورة حاليًا.'));
      return;
    }
    rows.forEach(function (r, i) { box.appendChild(buildNewsCard(r, i)); });
    if (note) {
      var anyReal = rows.some(function (r) { return !r.demo; });
      if (!anyReal) note.textContent = 'كل الأخبار والصور محتوى تجريبي للعرض.';
      else if (rows.some(function (r) { return r.demo; })) note.textContent = 'العناصر الموسومة «محتوى تجريبي» أمثلة للعرض فقط.';
      else note.hidden = true;
    }
    var on = document.querySelector('[data-group="news"] .f-chip.on');
    if (on && on.getAttribute('data-filter') !== 'all') on.click();
  }

  var lastCsv = '';
  function load(forceFresh) {
    var cached = !forceFresh ? readCache() : null;
    if (cached && cached.csv !== lastCsv) {
      lastCsv = cached.csv;
      renderCsv(cached.csv);
    }
    if (cached && (Date.now() - cached.ts) <= CACHE_TTL) return;

    var ctl = window.AbortController ? new AbortController() : null;
    var to = setTimeout(function () { if (ctl) ctl.abort(); }, 12000);
    var reqUrl = forceFresh ? (url + '&_=' + Date.now()) : url;
    fetch(reqUrl, ctl ? { signal: ctl.signal } : {}).then(function (r) {
      if (!r.ok) throw new Error('http ' + r.status);
      return r.text();
    }).then(function (t) {
      clearTimeout(to);
      if (t !== lastCsv) {
        lastCsv = t;
        renderCsv(t);
      }
      writeCache(t);
    }).catch(function () {
      clearTimeout(to);
      if (!lastCsv && !box.querySelector('[data-cat], .news-card, .ph')) box.innerHTML = fallback;
      if (note && !box.firstChild) note.textContent = 'تعذر تحميل آخر الأخبار الآن، والمعروض نسخة محفوظة تجريبية.';
    });
  }
  load(false);
  setInterval(function () { if (!document.hidden) load(true); }, 120000);
})();

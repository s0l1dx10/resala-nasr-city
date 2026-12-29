/* Resala Nasr City: homepage navigable news slider, live impact stats sync, and 4 non-doctor committee cards. */
(function () {
  'use strict';
  var CFG = { sheetId: '1qe-QJUxRk4DeXa25UrZ-LMzjyo8DBNop7C5Sunhq0Fg', gid: '1570491129' };
  var latest = document.getElementById('latest-news');
  var rolesGrid = document.getElementById('hm-roles-grid');
  var MON = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];

  function csv(t){var rows=[],row=[],f='',q=false,i,c;for(i=0;i<t.length;i++){c=t[i];if(q){if(c==='"'){if(t[i+1]==='"'){f+='"';i++;}else q=false;}else f+=c;}else if(c==='"')q=true;else if(c===','){row.push(f);f='';}else if(c==='\n'){row.push(f);rows.push(row);row=[];f='';}else if(c!=='\r')f+=c;}if(f!==''||row.length){row.push(f);rows.push(row);}return rows;}
  function yes(v){v=(v||'').trim().toLowerCase();return v==='نعم'||v==='yes'||v==='y'||v==='true'||v==='1';}
  function driveId(s){s=(s||'').trim();if(!s)return '';var m=s.match(/\/d\/([A-Za-z0-9_-]{15,})/)||s.match(/[?&]id=([A-Za-z0-9_-]{15,})/);if(m)return m[1];return /^[A-Za-z0-9_-]{15,}$/.test(s)?s:'';}
  function ids(cell){return (cell||'').split(/[\s,;،]+/).map(driveId).filter(Boolean);}
  function img(id,w){return 'https://drive.google.com/thumbnail?id='+encodeURIComponent(id)+'&sz=w'+w;}
  function dateInfo(s){var m=(s||'').trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);if(!m)return{key:0,label:(s||'').trim()};return{key:+m[1]*10000+(+m[2])*100+(+m[3]),label:(+m[3])+' '+MON[+m[2]-1]+' '+m[1]};}
  function el(tag,cls,txt){var e=document.createElement(tag);if(cls)e.className=cls;if(txt)e.textContent=txt;return e;}
  function detailUrl(r){return 'news.html?id='+encodeURIComponent(r.code||r.k);}
  /* ---- 0) Live homepage stats synced from documented annual reports (2024/2025) + "قوافل السنوات" (2026+) ---- */
  var statNodes = document.querySelectorAll('[data-live-stat]');
  if (statNodes.length && window.fetch) {
    var ST_CACHE_KEY = 'rnc_year_convoys_csv_v2';
    var ST_TTL = 5 * 60 * 1000;
    var stUrl = 'https://docs.google.com/spreadsheets/d/' + CFG.sheetId + '/gviz/tq?tqx=out:csv&headers=1&sheet=' + encodeURIComponent('قوافل السنوات');

    function applyLiveStats(csvText) {
      var rows = csvText ? csv(csvText).slice(1).map(function (c) {
        return {
          year: (c[0] || '').trim(),
          name: (c[1] || '').trim(),
          period: (c[2] || '').trim(),
          impact: (c[3] || '').trim(),
          kind: (c[4] || '').trim() || 'قافلة',
          pub: yes(c[5])
        };
      }).filter(function (r) {
        return r.year && r.name && r.pub;
      }) : [];

      var totals = (typeof window.RNC_COMPUTE_TOTALS === 'function')
        ? window.RNC_COMPUTE_TOTALS(rows)
        : null;
      if (!totals) return;
      var map = { count: totals.count, convoy: totals.convoy, camp: totals.camp };
      statNodes.forEach(function (elm) {
        var k = elm.getAttribute('data-live-stat');
        if (!(k in map) || !map[k]) return;
        if (typeof window.RNC_SET_COUNT === 'function') window.RNC_SET_COUNT(elm, map[k]);
        else elm.setAttribute('data-count', String(map[k]));
      });
    }

    var cachedSt = null;
    try {
      var rawSt = sessionStorage.getItem(ST_CACHE_KEY);
      if (rawSt) {
        var pSt = JSON.parse(rawSt);
        if (pSt && typeof pSt.csv === 'string' && pSt.ts) cachedSt = pSt;
      }
    } catch (e) {}
    if (cachedSt) applyLiveStats(cachedSt.csv);
    if (!cachedSt || (Date.now() - cachedSt.ts) > ST_TTL) {
      fetch(stUrl).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) {
        if (!cachedSt || cachedSt.csv !== t) applyLiveStats(t);
        try { sessionStorage.setItem(ST_CACHE_KEY, JSON.stringify({ ts: Date.now(), csv: t })); } catch (e) {}
      }).catch(function () {});
    }
  }

  /* ---- 1) Homepage news cards + RTL switching arrows ---- */
  if (latest && window.fetch) {
    var CACHE_KEY = 'rnc_news_csv_v1';
    var CACHE_TTL = 5 * 60 * 1000;
    var url = 'https://docs.google.com/spreadsheets/d/'+CFG.sheetId+'/gviz/tq?tqx=out:csv&headers=1&gid='+CFG.gid;
    var vp = document.getElementById('hp-news-vp');
    var prevBtn = document.getElementById('hp-news-prev');
    var nextBtn = document.getElementById('hp-news-next');
    var sliderCleanups = [];

    function clearSliderListeners() {
      sliderCleanups.forEach(function (fn) { try { fn(); } catch (e) {} });
      sliderCleanups = [];
    }
    function listenSlider(target, ev, fn, opt) {
      if (!target) return;
      target.addEventListener(ev, fn, opt);
      sliderCleanups.push(function () { target.removeEventListener(ev, fn, opt); });
    }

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

    function mountSlider(count) {
      clearSliderListeners();
      latest.classList.add('is-slider');
      latest.style.transform = 'translateX(0px)';
      if (!vp || !prevBtn || !nextBtn) return;

      var offset = 0, maxOffset = 0, drag = false, dragged = false, startX = 0, startOff = 0;

      function gapPx() {
        var cs = window.getComputedStyle ? window.getComputedStyle(latest) : null;
        var g = cs ? parseFloat(cs.columnGap || cs.gap || '21.6') : 21.6;
        return isNaN(g) ? 21.6 : g;
      }
      function cardStep() {
        var first = latest.querySelector('.hp-conv');
        return first ? (first.getBoundingClientRect().width + gapPx()) : 320;
      }
      function apply() {
        latest.style.transform = 'translateX(' + offset + 'px)';
        var hasOverflow = maxOffset > 2 && count > 1;
        prevBtn.hidden = !hasOverflow;
        nextBtn.hidden = !hasOverflow;
        prevBtn.disabled = offset <= 1;
        nextBtn.disabled = offset >= maxOffset - 1;
      }
      function measure() {
        maxOffset = Math.max(0, latest.scrollWidth - vp.clientWidth);
        offset = Math.max(0, Math.min(maxOffset, offset));
        apply();
      }
      function step(dir) {
        measure();
        if ((dir < 0 && offset <= 0) || (dir > 0 && offset >= maxOffset)) return;
        offset = Math.max(0, Math.min(maxOffset, offset + dir * cardStep()));
        apply();
      }

      listenSlider(prevBtn, 'click', function () { step(-1); });
      listenSlider(nextBtn, 'click', function () { step(1); });
      listenSlider(vp, 'keydown', function (e) {
        if (e.key === 'ArrowLeft') { e.preventDefault(); step(1); }
        else if (e.key === 'ArrowRight') { e.preventDefault(); step(-1); }
      });

      listenSlider(vp, 'pointerdown', function (e) {
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        if (e.target && e.target.closest && e.target.closest('a,button')) return;
        measure();
        drag = true; dragged = false; startX = e.clientX; startOff = offset;
        latest.classList.add('is-dragging');
        try { vp.setPointerCapture(e.pointerId); } catch (err) {}
      });
      listenSlider(vp, 'pointermove', function (e) {
        if (!drag) return;
        var dx = e.clientX - startX;
        if (Math.abs(dx) > 6) dragged = true;
        offset = Math.max(0, Math.min(maxOffset, startOff + dx));
        apply();
      });
      function endDrag() {
        if (!drag) return;
        drag = false;
        latest.classList.remove('is-dragging');
        setTimeout(function () { dragged = false; }, 60);
      }
      listenSlider(vp, 'pointerup', endDrag);
      listenSlider(vp, 'pointercancel', endDrag);
      listenSlider(latest, 'click', function (e) {
        if (dragged) e.preventDefault();
      }, true);

      listenSlider(window, 'resize', measure);
      measure();
      setTimeout(measure, 80);
      setTimeout(measure, 350);
    }

    function renderLatest(t) {
      var rows = csv(t).slice(1).map(function(c){
        return {pub:c[0],date:c[1],cat:(c[2]||'').trim(),title:(c[3]||'').trim(),place:(c[4]||'').trim(),desc:(c[5]||'').trim(),photos:ids(c[6]),demo:yes(c[8]),code:(c[9]||'').trim()};
      }).filter(function(r){return yes(r.pub)&&r.title;});
      rows.forEach(function(r){var d=dateInfo(r.date);r.k=d.key;r.dlabel=d.label;});
      rows.sort(function(a,b){return b.k-a.k;});

      latest.textContent = '';
      if (!rows.length) {
        clearSliderListeners();
        latest.classList.remove('is-slider');
        latest.style.transform = '';
        if (prevBtn) prevBtn.hidden = true;
        if (nextBtn) nextBtn.hidden = true;
        latest.appendChild(el('p','cv-empty','لا توجد أخبار منشورة حاليًا.'));
        return;
      }

      rows.forEach(function(r){
        var card = el('article','hp-conv rv in');
        var th = el('div','hp-conv-th');
        if (r.photos.length) {
          var im = el('img');
          im.src = img(r.photos[0],600);
          im.width = 600;
          im.height = 375;
          im.alt = r.title;
          im.loading = 'lazy';
          im.decoding = 'async';
          im.draggable = false;
          th.appendChild(im);
        } else {
          th.appendChild(el('div','ph v2'));
        }
        if (r.cat) th.appendChild(el('span','hp-conv-tag', r.cat));
        card.appendChild(th);

        var body = el('div','hp-conv-body');
        body.appendChild(el('h3','', r.title));

        var meta = el('div','hp-conv-meta');
        if (r.place) {
          var mp = el('span','hp-m-item');
          mp.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-7-5.4-7-11a7 7 0 1 1 14 0c0 5.6-7 11-7 11Z"/><circle cx="12" cy="10" r="2.6"/></svg>';
          mp.appendChild(document.createTextNode(r.place));
          meta.appendChild(mp);
        }
        if (r.dlabel) {
          var md = el('span','hp-m-item');
          md.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>';
          md.appendChild(document.createTextNode(r.dlabel));
          meta.appendChild(md);
        }
        if (meta.children.length) body.appendChild(meta);

        var a = el('a','btn btn-blue btn-sm hp-conv-btn','اقرأ التفاصيل');
        a.href = detailUrl(r);
        body.appendChild(a);
        card.appendChild(body);
        latest.appendChild(card);
      });
      mountSlider(rows.length);
    }

    var cached = readCache();
    if (cached) {
      renderLatest(cached.csv);
    }
    if (!cached || (Date.now() - cached.ts) > CACHE_TTL) {
      fetch(url).then(function(r){if(!r.ok)throw 0;return r.text();}).then(function(t){
        if (!cached || cached.csv !== t) {
          renderLatest(t);
        }
        writeCache(t);
      }).catch(function(){
        if (!cached) {
          clearSliderListeners();
          latest.textContent = '';
          latest.appendChild(el('p','cv-empty','تعذر تحميل الأخبار حاليًا.'));
        }
      });
    }
  }

  /* ---- 2) 4 non-doctor cards from "اللجان" tab ---- */
  if (rolesGrid && window.RNC_COMMITTEES && window.RNC_COMMITTEES.load) {
    var TARGETS = [
      { label: 'المعمل', keys: ['معمل', 'معامل'], svg: '<path d="M9 3h6M10 3v5l-4.8 9.4A2.4 2.4 0 0 0 7.3 21h9.4a2.4 2.4 0 0 0 2.1-3.6L14 8V3"/>' },
      { label: 'الاستقبال', keys: ['استقبال'], svg: '<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.6-3 2.9-4.5 5.5-4.5s4.9 1.5 5.5 4.5"/><path d="M16 11h5M18.5 8.5v5"/>' },
      { label: 'التنظيم', keys: ['تنظيم'], svg: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4.5V3h6v1.5M9 10h6M9 14h6M9 18h4"/>' },
      { label: 'الصيدلية', keys: ['صيدلي', 'صيدل', 'دواء'], svg: '<rect x="3" y="8" width="18" height="8" rx="4" transform="rotate(-35 12 12)"/><path d="m9.5 9.5 5 5"/>' }
    ];

    window.RNC_COMMITTEES.load(function (rows) {
      rolesGrid.textContent = '';
      TARGETS.forEach(function (t) {
        var hit = (rows || []).find(function (r) {
          var hay = (r.name + ' ' + r.intro).toLowerCase();
          return t.keys.some(function (k) { return hay.indexOf(k) !== -1; });
        });
        var card = el('a', 'hp-role');
        card.href = 'committees.html' + (hit ? ('#' + encodeURIComponent(hit.name)) : '');
        var ic = el('span', 'ic');
        ic.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + t.svg + '</svg>';
        card.appendChild(ic);
        card.appendChild(el('h3', '', hit ? hit.name : t.label));
        card.appendChild(el('p', '', (hit && hit.intro) ? hit.intro : 'وصف اللجنة قيد التحديث في دليل اللجان.'));
        card.appendChild(el('span', 'hp-role-go', 'افتح اللجنة ←'));
        rolesGrid.appendChild(card);
      });
    });
  }
})();

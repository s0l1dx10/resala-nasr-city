/* Resala Nasr City: committees from the Google Sheet tab "اللجان" (read only).
   Columns: اللجنة | التصنيف | نبذة | بتعمل إيه | مهارات مفيدة | هتتعلم إيه | لينك PDF | تجريبي | منشورة
   Edit the sheet, not this file. */
(function () {
  'use strict';
  var SHEET = '1qe-QJUxRk4DeXa25UrZ-LMzjyo8DBNop7C5Sunhq0Fg';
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
  var LOCAL_GUIDES = [
    {
      slug: 'awareness',
      name: 'لجنة التوعية',
      cat: 'ميداني',
      file: 'guides/awareness.pdf',
      keys: ['التوعية', 'توعية', 'awareness'],
      intro: 'توعية صحية داخل القافلة وخارجها وعلى السوشيال، مع قياس مبدئي للضغط والسكر.',
      does: 'توعية صحية داخل القافلة وخارجها وعلى السوشيال (عامة وإسعافات أولية، نسائية، أطفال، طب نبوي)، مع قياس مبدئي للضغط والسكر.',
      skills: 'الاستماع، تبسيط المعلومة، احترام معتقدات الناس، والبحث وكتابة المحتوى.',
      learn: 'معلومات عن الأمراض الشائعة والوقاية منها، الإسعافات الأولية، قياس الضغط والسكر، وإزاي تقنع حد يغير عادة غلط.'
    },
    {
      slug: 'clinics',
      name: 'لجنة العيادات',
      cat: 'طبي',
      file: 'guides/clinics.pdf',
      keys: ['العيادات', 'عيادات', 'clinics'],
      intro: 'تجهيز العيادات وبوكسات الأدوات قبل القافلة، ومساعدة الأطباء وجرد الأدوات.',
      does: 'تجهيز العيادات وبوكسات الأدوات قبل القافلة، ومساعدة الأطباء أثناءها، وجمع الأدوات وجردها بعدها.',
      skills: 'التنظيم والدقة، المبادرة، سرعة التصرف، والعمل مع باقي اللجان.',
      learn: 'أدوات كل تخصص طبي، إدارة المخزون، التعقيم ومكافحة العدوى، والتخلص الآمن من الأدوات الحادة.'
    },
    {
      slug: 'doctors',
      name: 'لجنة الدكاترة',
      cat: 'طبي',
      file: 'guides/doctors.pdf',
      keys: ['الدكاترة', 'دكاترة', 'الاطباء', 'اطباء', 'doctors'],
      intro: 'استقطاب الأطباء والتنسيق معاهم وتسكينهم في العيادات ومتابعتهم.',
      does: 'بتستقطب الأطباء وتنسق معاهم، تأكد حضورهم وتسكنهم في العيادات، وتشكرهم وتجمع تقييماتهم بعد القافلة.',
      skills: 'التواصل والتفاوض والإقناع، الالتزام بالمواعيد، تحديث الشيتات، وحل المشاكل.',
      learn: 'التعامل الاحترافي مع الأطباء، بناء شبكة علاقات، التصرف في الاعتذارات المفاجئة، ومتابعة مؤشرات الأداء.'
    },
    {
      slug: 'hr',
      name: 'لجنة HR',
      cat: 'إدارة',
      file: 'guides/hr.pdf',
      keys: ['hr', 'الموارد البشرية', 'موارد بشرية', 'اتش ار'],
      intro: 'متابعة المتطوعين ودمج الجدد ورفع الحماس وتقييم الأداء وحل المشاكل.',
      does: 'بتتابع المتطوعين من أول انضمامهم، تدمج الجدد، ترفع الحماس بأنشطة وألعاب، وتحل المشاكل وتقيّم الأداء.',
      skills: 'الاستماع، الملاحظة وتحليل المواقف، التحفيز، التنظيم، وحفظ السرية.',
      learn: 'إدارة الفرق والخلافات، تصميم الأنشطة، قواعد البيانات والتقارير، واكتشاف القيادات.'
    },
    {
      slug: 'lab',
      name: 'لجنة المعمل',
      cat: 'طبي',
      file: 'guides/lab.pdf',
      keys: ['المعمل', 'المعامل', 'معمل', 'معامل', 'lab'],
      intro: 'استقبال طلبات التحاليل وسحب العينات وإجراء الفحوصات الطبية وتسليم النتائج.',
      does: 'بتستقبل طلبات التحاليل، وتسحب العينات، وتجري الفحوصات (دم، كيمياء، مناعة، بول وبراز)، وتسلم النتائج بعد مراجعتها.',
      skills: 'الدقة، الالتزام بالسلامة ومكافحة العدوى، سرية بيانات المرضى، والبحث العلمي.',
      learn: 'تدريب تدريجي على سحب العينات والأجهزة والتحاليل، ومفيش تشغيل لأي جهاز قبل التأهيل وتحت إشراف.'
    },
    {
      slug: 'media',
      name: 'لجنة الميديا',
      cat: 'إعلام',
      file: 'guides/media.pdf',
      keys: ['الميديا', 'ميديا', 'media'],
      intro: 'توثيق القوافل والأنشطة وإدارة المحتوى المرئي والمكتوب على السوشيال.',
      does: 'بتوثق وتعلن عن القوافل والأنشطة على السوشيال، من خلال فرق التصميم والمونتاج والتصوير وكتابة المحتوى والفويس أوفر.',
      skills: 'مهارة من تخصصات الفرق، الالتزام بالتسليم والهوية البصرية، المرونة، ومراعاة خصوصية المرضى.',
      learn: 'صناعة المحتوى والحكي بالصورة، خطط النشر، العمل كفريق متكامل، وأرشفة الملفات.'
    },
    {
      slug: 'organization',
      name: 'لجنة التنظيم',
      cat: 'ميداني',
      file: 'guides/organization.pdf',
      keys: ['التنظيم', 'تنظيم', 'organization'],
      intro: 'توزيع المتطوعين وقطع التذاكر وتنظيم دخول المرضى وتجميع الإحصائيات.',
      does: 'بتبلغ المتطوعين وتوزعهم، تقطع التذاكر، تنظم دخول المرضى للعيادات، وتجمع الشيتات والإحصائيات.',
      skills: 'الهدوء تحت الزحمة، الانتباه للتفاصيل، التواصل الواضح، والالتزام بتعليمات الليدر.',
      learn: 'إدارة الحشود والأدوار، تجهيز القافلة خطوة بخطوة، وتحمل المسؤولية بالتدريج.'
    },
    {
      slug: 'dental',
      name: 'لجنة الأسنان',
      cat: 'طبي',
      file: 'guides/dental.pdf',
      keys: ['الاسنان', 'اسنان', 'dental'],
      intro: 'كشف وعلاج الأسنان وتجهيز الأدوات وتعقيمها وتوفير النواقص.',
      does: 'كشف وعلاج أسنان (حشو، عصب، إزالة جير، جراحة)، بجانب تجهيز الأدوات وتعقيمها وتوفير النواقص.',
      skills: 'العمل الجماعي، النظافة والدقة، احترام المرضى، والالتزام بتعليمات النواب والليدر.',
      learn: 'الجرد والتعقيم وإدارة الأدوات، ومعايشة حالات الأسنان على أرض الواقع.'
    },
    {
      slug: 'kids-party',
      name: 'لجنة حفلة الأطفال',
      cat: 'ميداني',
      file: 'guides/kids-party.pdf',
      keys: ['حفلة اطفال', 'حفلة الاطفال', 'حفله اطفال', 'الاطفال', 'kids-party'],
      intro: 'شغل وقت انتظار الأطفال بأنشطة ترفيهية وتعليمية متنوعة.',
      does: 'بتشغل وقت انتظار الأطفال بأنشطة: تلوين، رسم على الوش، حكايات، مسرح، ألعاب ومسابقات، وتعليم النظافة والوضوء.',
      skills: 'الصبر، التعامل مع الأطفال، الحكي والتمثيل، الرسم، وروح المرح.',
      learn: 'توصيل المعلومة باللعب، إدارة مجموعة أطفال، وتجهيز وجرد بوكس الأنشطة.'
    },
    {
      slug: 'pharmacy',
      name: 'لجنة الصيدلية',
      cat: 'طبي',
      file: 'guides/pharmacy.pdf',
      keys: ['الصيدلية', 'صيدلية', 'pharmacy'],
      intro: 'صرف أدوية الروشتة وتجميع الأصناف ومراجعة الجرعات وجرد الأدوية.',
      does: 'بتصرف أدوية الروشتة: استقبالها، تجميع الأصناف، كتابة الجرعات، ومراجعتها قبل التسليم، مع جرد الأدوية قبل القافلة.',
      skills: 'التركيز الشديد، الهدوء وحسن التواصل، والرجوع للصيدلي المسؤول عند أي شك أو بديل.',
      learn: 'أسماء الأدوية وأشكالها، قراءة الروشتة، ودورة صرف الدواء من أولها لآخرها.'
    }
  ];
  function normAr(s) {
    return String(s || '')
      .toLowerCase()
      .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
      .replace(/[أإآ]/g, 'ا')
      .replace(/ة/g, 'ه')
      .replace(/ى/g, 'ي')
      .replace(/\s+/g, ' ')
      .trim();
  }
  function findGuide(name) {
    var n = normAr(name);
    if (!n) return null;
    for (var i = 0; i < LOCAL_GUIDES.length; i++) {
      var g = LOCAL_GUIDES[i];
      for (var j = 0; j < g.keys.length; j++) {
        var k = normAr(g.keys[j]);
        if (k === 'hr') {
          if (/(?:^|\s)hr(?:\s|$)/.test(n)) return g;
        } else if (n.indexOf(k) !== -1) {
          return g;
        }
      }
    }
    return null;
  }
  function yes(v) { v = (v || '').trim().toLowerCase(); return v === 'نعم' || v === 'yes' || v === 'y' || v === 'true' || v === '1'; }
  function safeUrl(u) {
    u = (u || '').trim();
    if (/^https?:\/\/[^\s<>"']+$/i.test(u)) return u;
    if (/^guides\/[a-z0-9\-_]+\.pdf$/i.test(u)) return u;
    return '';
  }
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt) e.textContent = txt; return e; }
  var ICONS = [
    '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
    '<path d="M9 3h6M10 3v5l-4.8 9.4A2.4 2.4 0 0 0 7.3 21h9.4a2.4 2.4 0 0 0 2.1-3.6L14 8V3"/>',
    '<rect x="3" y="7" width="18" height="13" rx="3"/><circle cx="12" cy="13" r="3.4"/><path d="M9 7l1.4-2.6h3.2L15 7"/>',
    '<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.6-3 2.9-4.5 5.5-4.5s4.9 1.5 5.5 4.5"/><circle cx="17" cy="9" r="2.4"/><path d="M16 14.7c2.4.3 4 1.8 4.5 4.3"/>',
    '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4.5V3h6v1.5M9 10h6M9 14h6M9 18h4"/>',
    '<path d="M2 7h11v9H2zM13 10h5l3 3v3h-8"/><circle cx="7" cy="18" r="1.6"/><circle cx="17" cy="18" r="1.6"/>'
  ];
  var GUIDE_ICONS = {
    hr: '<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.6-3 2.9-4.5 5.5-4.5s4.9 1.5 5.5 4.5"/><circle cx="17" cy="9" r="2.4"/><path d="M16 14.7c2.4.3 4 1.8 4.5 4.3"/>',
    lab: '<path d="M9 3h6M10 3v5l-4.8 9.4A2.4 2.4 0 0 0 7.3 21h9.4a2.4 2.4 0 0 0 2.1-3.6L14 8V3"/>',
    media: '<rect x="3" y="7" width="18" height="13" rx="3"/><circle cx="12" cy="13" r="3.4"/><path d="M9 7l1.4-2.6h3.2L15 7"/>',
    dental: '<path d="M8.5 4.5c1.3 0 2.4.7 3.5.7s2.2-.7 3.5-.7C17.8 4.5 19.5 6.4 19.5 9c0 2.8-1 4.5-1.6 7-.5 2.1-1 3.5-2.1 3.5-1 0-1.4-1.2-1.8-2.8-.3-1.2-.8-2-2-2s-1.7.8-2 2c-.4 1.6-.8 2.8-1.8 2.8-1.1 0-1.6-1.4-2.1-3.5C5.5 13.5 4.5 11.8 4.5 9c0-2.6 1.7-4.5 4-4.5Z"/>',
    awareness: '<path d="M4 11v3a1 1 0 0 0 1 1h2l6 4V6L7 10H5a1 1 0 0 0-1 1Z"/><path d="M17 9.5a3.5 3.5 0 0 1 0 5M19.5 7a7 7 0 0 1 0 10"/>',
    organization: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4.5V3h6v1.5M9 10h6M9 14h6M9 18h4"/>',
    'kids-party': '<path d="M12 20.5C7 16.5 3.5 13.3 3.5 9.6A4.6 4.6 0 0 1 12 6.7a4.6 4.6 0 0 1 8.5 2.9c0 3.7-3.5 6.9-8.5 10.9Z"/>',
    doctors: '<path d="M4.5 3v5.5a4.5 4.5 0 0 0 9 0V3"/><path d="M7.5 3H4.5M13.5 3h-3"/><path d="M9 13v2a5 5 0 0 0 10 0v-2.5"/><circle cx="19" cy="10.5" r="2"/>',
    clinics: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
    pharmacy: '<rect x="3" y="8" width="18" height="8" rx="4" transform="rotate(-35 12 12)"/><path d="m9.5 9.5 5 5"/>'
  };
  function icon(i, slug) {
    var s = document.createElement('span'); s.className = 'ic';
    var svgPath = (slug && GUIDE_ICONS[slug]) ? GUIDE_ICONS[slug] : ICONS[i % ICONS.length];
    s.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + svgPath + '</svg>';
    return s;
  }
  function load(cb) {
    var url = 'https://docs.google.com/spreadsheets/d/' + SHEET + '/gviz/tq?tqx=out:csv&headers=1&sheet=' + encodeURIComponent('اللجان');
    var ctl = window.AbortController ? new AbortController() : null;
    var to = setTimeout(function () { if (ctl) ctl.abort(); }, 10000);
    fetch(url, ctl ? { signal: ctl.signal } : {}).then(function (r) {
      if (!r.ok) throw new Error('http ' + r.status);
      return r.text();
    }).then(function (t) {
      clearTimeout(to);
      var rows = csv(t).slice(1).map(function (c, i) {
        return { id: i, name: (c[0] || '').trim(), cat: (c[1] || '').trim() || 'عام', intro: (c[2] || '').trim(), does: (c[3] || '').trim(), skills: (c[4] || '').trim(), learn: (c[5] || '').trim(), pdf: safeUrl(c[6]), demo: yes(c[7]), pub: yes(c[8]) };
      }).filter(function (r) { return r.name && r.pub; });
      cb(rows, null);
    }).catch(function (e) { clearTimeout(to); cb(null, e); });
  }
  window.RNC_COMMITTEES = { load: load, icon: icon, el: el, findGuide: findGuide, guides: LOCAL_GUIDES };

  /* ---- committees guide page ---- */
  var guide = document.getElementById('cm-guide');
  if (!guide) return;

  function mergeWithGuides(sheetRows) {
    var rows = Array.isArray(sheetRows) ? sheetRows : [];
    var bySlug = {};
    var extra = [];
    rows.forEach(function (r) {
      var matched = findGuide(r.name);
      if (matched) {
        if (!bySlug[matched.slug]) bySlug[matched.slug] = r;
      } else if (!r.demo) {
        extra.push({
          slug: '',
          name: r.name,
          cat: r.cat || 'عام',
          intro: r.intro || '',
          pdf: r.pdf || '',
          guide: null,
          demo: false
        });
      }
    });

    var combined = LOCAL_GUIDES.map(function (g) {
      var r = bySlug[g.slug];
      return {
        slug: g.slug,
        name: g.name,
        cat: g.cat,
        intro: (r && r.intro) ? r.intro : (g.intro || ''),
        guide: g,
        demo: r ? !!r.demo : false
      };
    });
    return combined.concat(extra);
  }

  function scrollToHashCard() {
    var raw = (window.location.hash || '').replace(/^#/, '');
    if (!raw) return;
    var decoded = raw;
    try { decoded = decodeURIComponent(raw); } catch (e) {}
    var normTarget = normAr(decoded);
    var cards = guide.querySelectorAll('.cmt');
    var hit = null;
    for (var k = 0; k < cards.length; k++) {
      var card = cards[k];
      if (card.id === decoded || card.id === normTarget || normAr(card.getAttribute('data-name') || '') === normTarget) {
        hit = card;
        break;
      }
    }
    if (hit) {
      setTimeout(function () {
        hit.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 60);
    }
  }

  load(function (rows) {
    guide.textContent = '';
    var merged = mergeWithGuides(rows);
    var cats = [], byCat = {};
    merged.forEach(function (r) {
      if (!byCat[r.cat]) { byCat[r.cat] = []; cats.push(r.cat); }
      byCat[r.cat].push(r);
    });

    cats.forEach(function (cat) {
      var h = el('div', 'cat-head');
      h.appendChild(el('b', '', cat));
      h.appendChild(el('span', 'ln'));
      var n = byCat[cat].length;
      h.appendChild(el('span', 'chip blue', n + (n > 2 ? ' لجان' : (n === 2 ? ' لجنتان' : ' لجنة'))));
      guide.appendChild(h);

      var g = el('div', 'cmt-g');
      byCat[cat].forEach(function (r, i) {
        if (r.guide) {
          var card = el('a', 'cmt cmt-link');
          card.id = r.guide.slug;
          card.setAttribute('data-name', r.name);
          card.href = 'guide.html?c=' + encodeURIComponent(r.guide.slug);
          card.setAttribute('aria-label', 'فتح دليل ' + r.name);
          card.appendChild(icon(i, r.guide.slug));
          card.appendChild(el('h3', '', r.name));
          if (r.intro) card.appendChild(el('p', '', r.intro));
          var go = el('span', 'cmt-go', 'عرض الدليل ←');
          card.appendChild(go);
          g.appendChild(card);
        } else {
          var c = el('div', 'cmt');
          c.id = r.name;
          c.setAttribute('data-name', r.name);
          c.appendChild(icon(i));
          c.appendChild(el('h3', '', r.name));
          c.appendChild(el('p', '', r.intro || 'النبذة قيد التحديث.'));
          if (r.pdf) {
            var a = el('a', 'cmt-go', 'عرض الدليل ←');
            a.href = r.pdf; a.target = '_blank'; a.rel = 'noopener noreferrer';
            c.appendChild(a);
          }
          g.appendChild(c);
        }
      });
      guide.appendChild(g);
    });
    scrollToHashCard();
  });
  window.addEventListener('hashchange', scrollToHashCard);
})();

/* Resala Nasr City: 3-step volunteering flow (committees from sheet tab "اللجان").
   POSTs to window.RNC_FORM_ENDPOINT (shared Apps Script /exec URL in forms-config.js)
   using Content-Type: text/plain without no-cors, and shows success ONLY on { ok: true }. */
(function () {
  'use strict';
  function getEndpoint() {
    var eps = window.RNC_FORM_ENDPOINTS || {};
    return String(eps.volunteer || window.RNC_FORM_ENDPOINT || '').trim();
  }
  var VOL_ENDPOINT = getEndpoint();
  var flow = document.getElementById('vflow');
  if (!flow) return;
  var el = window.RNC_COMMITTEES.el, icon = window.RNC_COMMITTEES.icon;
  var steps = Array.prototype.slice.call(flow.querySelectorAll('.vstep'));
  var dots = Array.prototype.slice.call(flow.querySelectorAll('.steps .st'));
  var picked = null, data = [];

  function normalizeDigits(str) {
    return String(str || '').replace(/[٠-٩]/g, function (d) {
      return String('٠١٢٣٤٥٦٧٨٩'.indexOf(d));
    }).replace(/[۰-۹]/g, function (d) {
      return String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
    });
  }

  function cleanEgyptPhone(raw) {
    var s = normalizeDigits(raw).replace(/[\s\-().]/g, '');
    if (s.indexOf('+20') === 0) s = '0' + s.slice(3);
    else if (s.indexOf('0020') === 0) s = '0' + s.slice(4);
    else if (s.indexOf('20') === 0 && s.length === 12) s = '0' + s.slice(2);
    return s;
  }

  function isValidEgyptPhone(raw) {
    return /^01[0125]\d{8}$/.test(cleanEgyptPhone(raw));
  }

  function show(n) {
    steps.forEach(function (s) { s.hidden = s.getAttribute('data-step') !== String(n); });
    dots.forEach(function (d, i) {
      d.classList.toggle('on', i === n - 1);
      d.classList.toggle('done', i < n - 1);
    });
    var bar = flow.querySelector('.steps');
    if (bar) { var y = bar.getBoundingClientRect().top + window.scrollY - 90; window.scrollTo({ top: y, behavior: 'smooth' }); }
    var first = steps[n - 1].querySelector('button, input, select, a');
    if (first && n > 1) first.focus({ preventScroll: true });
  }

  /* step 1: committee cards */
  function renderGrid() {
    var g = document.getElementById('vf-grid');
    g.textContent = '';
    if (!data.length) { g.appendChild(el('p', 'cv-empty', 'قائمة اللجان قيد التحديث — تابعونا قريبًا.')); return; }
    var grid = el('div', 'cmt-g');
    data.forEach(function (r, i) {
      var c = el('button', 'cmt cmt-link');
      c.type = 'button';
      c.setAttribute('aria-label', 'عرض تفاصيل ' + r.name);
      c.appendChild(icon(i, r.slug));
      c.appendChild(el('h3', '', r.name));
      if (r.intro) c.appendChild(el('p', '', r.intro));
      c.addEventListener('click', function () { pick(r, true); });
      grid.appendChild(c);
    });
    g.appendChild(grid);
  }

  function splitItems(text) {
    var out = [], buf = '', depth = 0;
    var s = String(text || '').trim().replace(/\.+$/, '');
    for (var i = 0; i < s.length; i++) {
      var ch = s[i];
      if (ch === '(') depth++;
      else if (ch === ')' && depth > 0) depth--;
      if (ch === '،' && depth === 0) {
        var part = buf.trim();
        if (part) out.push(part);
        buf = '';
      } else {
        buf += ch;
      }
    }
    var tail = buf.trim();
    if (tail) out.push(tail);
    return out;
  }

  function renderStructuredCell(node, text) {
    if (!node) return;
    node.textContent = '';
    node.className = '';
    var raw = String(text || '').trim();
    if (!raw) {
      node.textContent = 'قيد التحديث';
      return;
    }
    var items = splitItems(raw);
    if (items.length <= 1) {
      node.textContent = raw;
      return;
    }
    node.className = 'cdet-list';
    items.forEach(function (item, idx) {
      var clean = (idx === items.length - 1) ? item.replace(/^و(?=\S)/, '') : item;
      var sp = document.createElement('span');
      sp.className = 'cdet-item';
      sp.textContent = clean;
      node.appendChild(sp);
    });
  }

  /* step 2: committee details */
  function pick(r, go) {
    picked = r;
    document.getElementById('vd-name').textContent = r.name;
    document.getElementById('vd-cat').textContent = r.cat;
    document.getElementById('vd-intro').textContent = r.intro || 'تعرّف على دور اللجنة ومهاراتها قبل الانضمام.';
    var doesEl = document.getElementById('vd-does');
    if (doesEl) doesEl.textContent = r.does || 'قيد التحديث';
    renderStructuredCell(document.getElementById('vd-skills'), r.skills);
    renderStructuredCell(document.getElementById('vd-learn'), r.learn);
    var cdet = flow.querySelector('.cdet .grid');
    if (cdet && cdet.children && cdet.children[3]) {
      var guideP = cdet.children[3].querySelector('p');
      if (guideP) {
        guideP.textContent = '';
        if (r.guide && r.guide.slug) {
          var a = document.createElement('a');
          a.className = 'cdet-guide-link';
          a.href = 'guide.html?c=' + encodeURIComponent(r.guide.slug);
          a.textContent = 'عرض الدليل التعريفي للجنة ←';
          guideP.appendChild(a);
        } else {
          guideP.textContent = 'الملف التعريفي متاح في دليل اللجان.';
        }
      }
    }
    if (go) show(2);
  }

  document.getElementById('vd-join').addEventListener('click', function () {
    document.getElementById('vf-picked-name').textContent = picked ? picked.name : '';
    show(3);
  });
  document.getElementById('vd-back').addEventListener('click', function () { show(1); });
  document.getElementById('vf-change').addEventListener('click', function () { show(1); });

  /* availability slider labels */
  var avail = document.getElementById('vf-avail'), availOut = document.getElementById('vf-avail-out');
  var AV = ['مش متاح حاليًا', 'يوم واحد', 'يومين', '3 أيام', '4 أيام أو أكثر'];
  function av() { availOut.textContent = AV[+avail.value] || AV[0]; }
  avail.addEventListener('input', av); av();

  /* graduate checkbox disables study field note */
  var grad = document.getElementById('vf-grad'), study = document.getElementById('vf-study');
  function syncGrad() {
    study.required = !grad.checked;
    study.disabled = grad.checked;
    study.placeholder = grad.checked ? 'خريج' : 'مثال: تالتة طب حلوان';
    if (grad.checked) study.value = '';
  }
  grad.addEventListener('change', syncGrad);

  /* conditional fields for "شاركت في قوافل قبل كده" & "اتطوعت قبل كده" */
  var form = document.getElementById('vform');
  var convoysDetWrap = document.getElementById('vf-convoys-det-wrap');
  var convoysDetInput = document.getElementById('vf-convoys-det');
  var volDetWrap = document.getElementById('vf-vol-det-wrap');
  var volDetInput = document.getElementById('vf-vol-det');

  function syncConvoysDet() {
    if (!convoysDetWrap || !convoysDetInput) return;
    var checked = form.querySelector('input[name="convoys"]:checked');
    var showDet = !!(checked && checked.value === 'نعم');
    convoysDetWrap.classList.toggle('f-hidden', !showDet);
    convoysDetInput.required = showDet;
    if (!showDet) {
      convoysDetInput.value = '';
      convoysDetInput.setCustomValidity('');
    }
  }

  function syncVolDet() {
    if (!volDetWrap || !volDetInput) return;
    var checked = form.querySelector('input[name="vol"]:checked');
    var showDet = !!(checked && checked.value === 'نعم');
    volDetWrap.classList.toggle('f-hidden', !showDet);
    volDetInput.required = showDet;
    if (!showDet) {
      volDetInput.value = '';
      volDetInput.setCustomValidity('');
    }
  }

  Array.prototype.slice.call(form.querySelectorAll('input[name="convoys"]')).forEach(function (r) {
    r.addEventListener('change', syncConvoysDet);
  });
  Array.prototype.slice.call(form.querySelectorAll('input[name="vol"]')).forEach(function (r) {
    r.addEventListener('change', syncVolDet);
  });
  syncConvoysDet();
  syncVolDet();

  /* clear custom validity while typing phone */
  var waInput = document.getElementById('vf-wa');
  waInput.addEventListener('input', function () {
    waInput.setCustomValidity('');
  });

  /* submit */
  var errEl = form.querySelector('.err');
  var pendEl = form.querySelector('.pend');
  var okEl = form.querySelector('.ok2');

  function hideStatus() {
    errEl.classList.remove('show');
    errEl.textContent = '';
    pendEl.classList.remove('show');
    okEl.classList.remove('show');
  }

  function showError(msg) {
    pendEl.classList.remove('show');
    okEl.classList.remove('show');
    errEl.textContent = msg;
    errEl.classList.add('show');
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    hideStatus();

    var nameVal = document.getElementById('vf-name').value.trim();
    var phoneRaw = waInput.value.trim();
    var phone = cleanEgyptPhone(phoneRaw);

    if (!nameVal) {
      showError('من فضلك أدخل الاسم بالكامل.');
      document.getElementById('vf-name').focus();
      return;
    }
    if (!isValidEgyptPhone(phoneRaw)) {
      waInput.setCustomValidity('أدخل رقم موبايل مصري صحيح (11 رقم يبدأ بـ 010 أو 011 أو 012 أو 015).');
      showError('من فضلك أدخل رقم واتساب مصري صحيح (مثال: 01012345678).');
      waInput.focus();
      return;
    }
    waInput.setCustomValidity('');

    var convoysChoice = (form.querySelector('input[name="convoys"]:checked') || {}).value || '';
    var volChoice = (form.querySelector('input[name="vol"]:checked') || {}).value || '';
    var convoysDet = convoysDetInput ? convoysDetInput.value.trim() : '';
    var volDet = volDetInput ? volDetInput.value.trim() : '';

    if (!convoysChoice || !volChoice) {
      showError('من فضلك جاوب على كل الأسئلة المطلوبة.');
      return;
    }
    if (convoysChoice === 'نعم' && convoysDetInput && !convoysDet) {
      showError('من فضلك اكتب شاركت في إيه.');
      convoysDetInput.focus();
      return;
    }
    if (volChoice === 'نعم' && volDetInput && !volDet) {
      showError('من فضلك اكتب اتطوعت في إيه.');
      volDetInput.focus();
      return;
    }

    if (!form.reportValidity()) return;

    var fd = {
      type: 'volunteer',
      committee: picked ? picked.name : '',
      name: nameVal,
      whatsapp: phone,
      age: document.getElementById('vf-age').value.trim(),
      gov: document.getElementById('vf-gov').value,
      study: grad.checked ? 'خريج' : study.value.trim(),
      graduate: grad.checked ? 'نعم' : 'لا',
      convoys: convoysChoice === 'نعم' && convoysDet ? ('نعم — ' + convoysDet) : convoysChoice,
      convoysDetails: convoysChoice === 'نعم' ? convoysDet : '',
      availability: AV[+avail.value],
      volunteered: volChoice === 'نعم' && volDet ? ('نعم — ' + volDet) : volChoice,
      volunteeredDetails: volChoice === 'نعم' ? volDet : '',
      heard: document.getElementById('vf-heard').value
    };

    var endpoint = VOL_ENDPOINT || getEndpoint();
    if (!endpoint) {
      pendEl.classList.add('show');
      return;
    }

    var btn = form.querySelector('button[type="submit"]');
    btn.disabled = true;
    btn.textContent = 'جارٍ الإرسال…';

    var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = ctl ? setTimeout(function () { ctl.abort(); }, 15000) : null;

    fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify(fd),
      signal: ctl ? ctl.signal : undefined
    })
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.text();
      })
      .then(function (text) {
        var json;
        try {
          json = JSON.parse(text);
        } catch (parseErr) {
          throw new Error('استجابة غير صالحة من الخادم.');
        }
        if (!json || json.ok !== true) {
          throw new Error((json && json.error) ? String(json.error) : 'لم يتم تأكيد حفظ البيانات.');
        }
        okEl.classList.add('show');
        form.reset();
        syncGrad();
        syncConvoysDet();
        syncVolDet();
        av();
      })
      .catch(function (reqErr) {
        var msg = (reqErr && reqErr.name === 'AbortError')
          ? 'انتهت مهلة الاتصال بالخادم — تأكد من الإنترنت وحاول مرة أخرى.'
          : 'تعذر حفظ بياناتك الآن — لم يتم تسجيل الطلب. حاول مرة أخرى أو تواصل معنا.';
        showError(msg);
      })
      .finally(function () {
        if (timer) clearTimeout(timer);
        btn.disabled = false;
        btn.textContent = 'أرسل الطلب';
        if (typeof window.RNC_APPLY_TEXTS === 'function') window.RNC_APPLY_TEXTS(form);
      });
  });

  function buildAllowedCommittees(sheetRows) {
    var allowed = Array.isArray(window.RNC_COMMITTEES.guides) ? window.RNC_COMMITTEES.guides : [];
    var findGuide = window.RNC_COMMITTEES.findGuide;
    var bySlug = {};
    (Array.isArray(sheetRows) ? sheetRows : []).forEach(function (r) {
      var matched = findGuide ? findGuide(r.name) : null;
      if (matched && !bySlug[matched.slug]) {
        bySlug[matched.slug] = r;
      }
    });
    return allowed.map(function (g) {
      var r = bySlug[g.slug];
      return {
        slug: g.slug,
        name: g.name,
        cat: g.cat,
        intro: g.intro || (r ? r.intro : '') || '',
        does: g.does || (r ? r.does : '') || '',
        skills: g.skills || (r ? r.skills : '') || '',
        learn: g.learn || (r ? r.learn : '') || '',
        guide: g
      };
    });
  }

  window.RNC_COMMITTEES.load(function (rows) {
    data = buildAllowedCommittees(rows);
    renderGrid();
  });
  show(1);
})();

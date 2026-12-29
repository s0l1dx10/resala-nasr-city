/* Resala Nasr City: Doctor registration form.
   POSTs to window.RNC_FORM_ENDPOINT (shared Apps Script /exec URL in forms-config.js)
   saving to the Doctors sheet. NEVER shows success unless response is HTTP OK with { ok: true }. */
(function () {
  'use strict';

  function getEndpoint() {
    var eps = window.RNC_FORM_ENDPOINTS || {};
    return String(eps.doctor || window.RNC_FORM_ENDPOINT || '').trim();
  }
  var DOC_ENDPOINT = getEndpoint();

  var form = document.getElementById('dform');
  if (!form) return;

  var errEl = form.querySelector('.err');
  var pendEl = form.querySelector('.pend');
  var okEl = form.querySelector('.ok2');
  var submitBtn = form.querySelector('button[type="submit"]');
  var specSel = document.getElementById('df-spec');
  var specOtherWrap = document.getElementById('df-spec-other-wrap');
  var specOther = document.getElementById('df-spec-other');
  var phoneInput = document.getElementById('df-wa');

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

  /* toggle custom specialty field */
  function syncSpecOther() {
    var isOther = specSel.value === 'تخصص آخر';
    specOtherWrap.classList.toggle('f-hidden', !isOther);
    specOther.required = isOther;
    if (!isOther) specOther.value = '';
  }
  specSel.addEventListener('change', syncSpecOther);
  syncSpecOther();

  /* clear custom validity while typing phone */
  phoneInput.addEventListener('input', function () {
    phoneInput.setCustomValidity('');
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    hideStatus();

    var name = document.getElementById('df-name').value.trim();
    var phoneRaw = phoneInput.value.trim();
    var phone = cleanEgyptPhone(phoneRaw);
    var spec = specSel.value === 'تخصص آخر' ? specOther.value.trim() : specSel.value;
    var degreeEl = form.querySelector('input[name="degree"]:checked');
    var degree = degreeEl ? degreeEl.value : '';
    var gov = document.getElementById('df-gov').value;
    var notes = document.getElementById('df-notes').value.trim();

    if (!name) {
      showError('من فضلك أدخل الاسم بالكامل.');
      document.getElementById('df-name').focus();
      return;
    }
    if (!isValidEgyptPhone(phoneRaw)) {
      phoneInput.setCustomValidity('أدخل رقم موبايل مصري صحيح (11 رقم يبدأ بـ 010 أو 011 أو 012 أو 015).');
      showError('من فضلك أدخل رقم موبايل / واتساب مصري صحيح (مثال: 01012345678).');
      phoneInput.focus();
      return;
    }
    phoneInput.setCustomValidity('');

    if (!specSel.value || (specSel.value === 'تخصص آخر' && !spec)) {
      showError('من فضلك اختر التخصص الطبي.');
      (specSel.value === 'تخصص آخر' ? specOther : specSel).focus();
      return;
    }
    if (!degree) {
      showError('من فضلك اختر الدرجة العلمية / المهنية.');
      var firstDeg = form.querySelector('input[name="degree"]');
      if (firstDeg) firstDeg.focus();
      return;
    }
    if (!gov) {
      showError('من فضلك اختر المحافظة.');
      document.getElementById('df-gov').focus();
      return;
    }

    var endpoint = DOC_ENDPOINT || getEndpoint();
    if (!endpoint) {
      pendEl.classList.add('show');
      return;
    }

    var payload = {
      type: 'doctor',
      sheet: 'الأطباء',
      name: name,
      whatsapp: phone,
      specialty: spec,
      degree: degree,
      gov: gov,
      availableDays: '',
      notes: notes,
      submittedAt: new Date().toISOString()
    };

    submitBtn.disabled = true;
    submitBtn.textContent = 'جارٍ الإرسال…';

    var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = ctl ? setTimeout(function () { ctl.abort(); }, 15000) : null;

    fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify(payload),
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
        } catch (err) {
          throw new Error('استجابة غير صالحة من الخادم.');
        }
        if (!json || json.ok !== true) {
          throw new Error((json && json.error) ? String(json.error) : 'لم يتم تأكيد حفظ البيانات.');
        }
        okEl.classList.add('show');
        form.reset();
        syncSpecOther();
      })
      .catch(function (err) {
        var msg = (err && err.name === 'AbortError')
          ? 'انتهت مهلة الاتصال بالخادم — تأكد من الإنترنت وحاول مرة أخرى.'
          : 'تعذر حفظ بياناتك الآن — لم يتم تسجيل الطلب. حاول مرة أخرى بعد قليل أو تواصل معنا.';
        showError(msg);
      })
      .finally(function () {
        if (timer) clearTimeout(timer);
        submitBtn.disabled = false;
        submitBtn.textContent = 'أرسل الطلب';
        if (typeof window.RNC_APPLY_TEXTS === 'function') window.RNC_APPLY_TEXTS(form);
      });
  });
})();

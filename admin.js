/* Resala Nasr City Admin Portal (in-memory token auth, RBAC, User Management + Site Texts view). */
(function () {
  'use strict';

  var EP_STORAGE_KEY = 'rnc_admin_exec_url';
  var appRoot = document.getElementById('adm-root');
  if (!appRoot) return;

  var pageMode = document.body.getAttribute('data-admin-page') === 'texts' ? 'texts' : 'dashboard';

  // الجلسة محفوظة في الذاكرة فقط (لا تُحفظ في localStorage أو sessionStorage)
  var state = {
    endpoint: resolveInitialEndpoint(),
    token: '',
    user: null,
    view: 'texts', // 'texts' | 'users'
    checking: true,
    needsBootstrap: false,
    authError: '',
    showEndpointBox: false,
    usersData: null,
    usersLoading: false,
    usersError: '',
    usersOk: '',
    resetTarget: ''
  };

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = String(text);
    return n;
  }

  function svgIcon(paths, size) {
    var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 24 24');
    s.setAttribute('width', String(size || 18));
    s.setAttribute('height', String(size || 18));
    s.setAttribute('fill', 'none');
    s.setAttribute('stroke', 'currentColor');
    s.setAttribute('stroke-width', '2.1');
    s.setAttribute('stroke-linecap', 'round');
    s.setAttribute('stroke-linejoin', 'round');
    s.setAttribute('aria-hidden', 'true');
    paths.forEach(function (d) {
      var p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      p.setAttribute('d', d);
      s.appendChild(p);
    });
    return s;
  }

  function isValidAppsScriptUrl(url) {
    return /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec(?:\?.*)?$/.test(String(url || '').trim());
  }

  function resolveInitialEndpoint() {
    var eps = window.RNC_FORM_ENDPOINTS || {};
    var cfg = String(eps.admin || '').trim();
    if (isValidAppsScriptUrl(cfg)) return cfg;
    try {
      var saved = String(localStorage.getItem(EP_STORAGE_KEY) || '').trim();
      if (isValidAppsScriptUrl(saved)) return saved;
    } catch (e) {}
    return '';
  }

  function saveEndpoint(url) {
    var clean = String(url || '').trim();
    if (!isValidAppsScriptUrl(clean)) {
      return 'أدخل رابط نشر Google Apps Script صحيح (يبدأ بـ https://script.google.com/macros/s/ وينتهي بـ /exec).';
    }
    state.endpoint = clean;
    try { localStorage.setItem(EP_STORAGE_KEY, clean); } catch (e) {}
    return '';
  }

  function apiCall(action, payload) {
    if (!state.endpoint) {
      return Promise.resolve({ ok: false, error: 'لم يتم ضبط رابط خادم الإدارة (Code.gs) بعد.' });
    }
    var body = Object.assign({}, payload || {}, { action: action });
    if (state.token) body.token = state.token;

    var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = ctl ? setTimeout(function () { ctl.abort(); }, 18000) : null;

    return fetch(state.endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify(body),
      signal: ctl ? ctl.signal : undefined
    })
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.text();
      })
      .then(function (t) {
        var json;
        try {
          json = JSON.parse(t);
        } catch (err) {
          throw new Error('استجابة غير صالحة من الخادم — تأكد من نشر Web App بصلاحية Anyone.');
        }
        if (json && json.unauthorized) {
          state.token = '';
          state.user = null;
          state.authError = json.error || 'انتهت الجلسة. يرجى تسجيل الدخول.';
          render();
        }
        return json;
      })
      .catch(function (err) {
        var msg = (err && err.name === 'AbortError')
          ? 'انتهت مهلة الاتصال بخادم Google Apps Script.'
          : ((err && err.message) ? err.message : 'تعذر الاتصال بالخادم.');
        return { ok: false, error: msg };
      })
      .finally(function () {
        if (timer) clearTimeout(timer);
      });
  }

  function isDark() {
    return document.documentElement.classList.contains('dark');
  }

  function toggleTheme(btn) {
    var next = !isDark();
    document.documentElement.classList.toggle('dark', next);
    try { localStorage.setItem('theme', next ? 'dark' : 'light'); } catch (e) {}
    if (btn) btn.textContent = next ? 'الوضع الفاتح' : 'الوضع الداكن';
  }

  function checkBootstrap() {
    if (!state.endpoint) {
      state.checking = false;
      state.needsBootstrap = false;
      state.showEndpointBox = true;
      render();
      return;
    }
    state.checking = true;
    state.authError = '';
    render();
    apiCall('auth_status', {}).then(function (res) {
      state.checking = false;
      if (!res || res.ok !== true) {
        state.authError = (res && res.error) ? res.error : 'تعذر فحص حالة الخادم.';
        state.showEndpointBox = true;
      } else {
        state.needsBootstrap = !!res.needsBootstrap;
      }
      render();
    });
  }

  function renderAuthScreen() {
    var wrap = el('div', 'adm-auth-wrap');
    var card = el('div', 'adm-auth-card');

    var hd = el('div', 'adm-auth-head');
    var logo = el('img');
    logo.src = 'logo-160.png?v=39';
    logo.alt = 'شعار قوافل طبية رسالة';
    var hdTxt = el('div');
    hdTxt.appendChild(el('h1', '', pageMode === 'texts' ? 'نصوص الموقع — الإدارة' : 'لوحة إدارة الفرع'));
    hdTxt.appendChild(el('p', '', 'قوافل طبية رسالة – فرع مدينة نصر'));
    hd.appendChild(logo);
    hd.appendChild(hdTxt);
    card.appendChild(hd);

    var stack = el('div', 'adm-stack');

    if (state.authError) {
      stack.appendChild(el('div', 'adm-alert err', state.authError));
    }

    if (state.checking) {
      stack.appendChild(el('div', 'adm-alert info', 'جارٍ التحقق من جاهزية خادم الإدارة...'));
    } else if (!state.endpoint) {
      stack.appendChild(el('div', 'adm-alert info', 'أدخل رابط نشر Code.gs (Web App URL) للبدء في تسجيل الدخول.'));
    } else if (state.needsBootstrap) {
      stack.appendChild(el('div', 'adm-alert info', 'لم يُنشأ أي حساب بعد — أنشئ حساب قائد الفرع الأول لإقفال الإعداد الأولي.'));
      var bForm = el('form', 'adm-stack');
      bForm.appendChild(makeField('الاسم الكامل', 'adm-b-name', 'text', '', 'مثال: عبدالله دياب'));
      bForm.appendChild(makeField('اسم المستخدم (إنجليزي)', 'adm-b-user', 'text', 'ltr', 'admin_leader'));
      bForm.appendChild(makeField('كلمة المرور (8 أحرف فأكثر)', 'adm-b-pass', 'password', 'ltr', ''));
      var bBtn = el('button', 'btn btn-blue', 'إنشاء حساب قائد الفرع والدخول');
      bBtn.type = 'submit';
      bForm.appendChild(bBtn);

      bForm.addEventListener('submit', function (e) {
        e.preventDefault();
        bBtn.disabled = true;
        bBtn.textContent = 'جارٍ الإعداد...';
        state.authError = '';
        apiCall('bootstrap_admin', {
          name: document.getElementById('adm-b-name').value.trim(),
          username: document.getElementById('adm-b-user').value.trim(),
          password: document.getElementById('adm-b-pass').value
        }).then(function (res) {
          bBtn.disabled = false;
          bBtn.textContent = 'إنشاء حساب قائد الفرع والدخول';
          if (!res || res.ok !== true) {
            state.authError = (res && res.error) ? res.error : 'تعذر إنشاء الحساب.';
            render();
            return;
          }
          state.token = String(res.token || '');
          state.user = res.user;
          state.needsBootstrap = false;
          state.view = 'texts';
          render();
        });
      });
      stack.appendChild(bForm);
    } else {
      var lForm = el('form', 'adm-stack');
      lForm.appendChild(makeField('اسم المستخدم', 'adm-l-user', 'text', 'ltr', ''));
      lForm.appendChild(makeField('كلمة المرور', 'adm-l-pass', 'password', 'ltr', ''));
      var lBtn = el('button', 'btn btn-blue', 'تسجيل الدخول');
      lBtn.type = 'submit';
      lForm.appendChild(lBtn);

      lForm.addEventListener('submit', function (e) {
        e.preventDefault();
        lBtn.disabled = true;
        lBtn.textContent = 'جارٍ التحقق...';
        state.authError = '';
        apiCall('login', {
          username: document.getElementById('adm-l-user').value.trim(),
          password: document.getElementById('adm-l-pass').value
        }).then(function (res) {
          lBtn.disabled = false;
          lBtn.textContent = 'تسجيل الدخول';
          if (!res || res.ok !== true) {
            state.authError = (res && res.error) ? res.error : 'فشل تسجيل الدخول.';
            render();
            return;
          }
          state.token = String(res.token || '');
          state.user = res.user;
          state.view = 'texts';
          render();
        });
      });
      stack.appendChild(lForm);
    }

    // صندوق إعداد رابط Code.gs
    var epBox = el('div', 'adm-ep-box');
    var epToggle = el('button', 'adm-ep-toggle', state.showEndpointBox ? 'إخفاء إعداد رابط الخادم' : 'إعداد رابط خادم الإدارة (Code.gs)');
    epToggle.type = 'button';
    epToggle.addEventListener('click', function () {
      state.showEndpointBox = !state.showEndpointBox;
      render();
    });
    epBox.appendChild(epToggle);

    if (state.showEndpointBox || !state.endpoint) {
      var epForm = el('form', 'adm-stack');
      epForm.style.marginTop = '.75rem';
      var epField = makeField('رابط Web App (Code.gs)', 'adm-ep-url', 'url', 'ltr', 'https://script.google.com/macros/s/.../exec');
      epField.querySelector('input').value = state.endpoint;
      var epSave = el('button', 'btn btn-ghost btn-sm', 'حفظ الرابط والاتصال');
      epSave.type = 'submit';
      epForm.appendChild(epField);
      epForm.appendChild(epSave);
      epForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var val = document.getElementById('adm-ep-url').value;
        var err = saveEndpoint(val);
        if (err) {
          state.authError = err;
          render();
          return;
        }
        state.authError = '';
        state.showEndpointBox = false;
        checkBootstrap();
      });
      epBox.appendChild(epForm);
    }

    var footerRow = el('div', 'adm-top-acts');
    footerRow.style.marginTop = '1.1rem';
    footerRow.style.justifyContent = 'space-between';
    var homeLink = el('a', 'btn btn-ghost btn-sm', 'العودة للموقع');
    homeLink.href = './';
    var themeBtn = el('button', 'btn btn-ghost btn-sm', isDark() ? 'الوضع الفاتح' : 'الوضع الداكن');
    themeBtn.type = 'button';
    themeBtn.addEventListener('click', function () { toggleTheme(themeBtn); });
    footerRow.appendChild(homeLink);
    footerRow.appendChild(themeBtn);

    card.appendChild(stack);
    card.appendChild(epBox);
    card.appendChild(footerRow);
    wrap.appendChild(card);
    appRoot.appendChild(wrap);
  }

  function makeField(labelText, id, type, dir, placeholder) {
    var f = el('div', 'adm-field');
    var lbl = el('label', '', labelText);
    lbl.setAttribute('for', id);
    var inp = el('input', 'adm-input');
    inp.id = id;
    inp.type = type || 'text';
    inp.required = true;
    if (dir) inp.setAttribute('dir', dir);
    if (placeholder) inp.placeholder = placeholder;
    f.appendChild(lbl);
    f.appendChild(inp);
    return f;
  }

  function canAccessTexts() {
    return state.user && (state.user.role === 'قادة الفرع' || state.user.role === 'قادة الميديا');
  }

  function canManageUsers() {
    return state.user && state.user.role === 'قادة الفرع';
  }

  function renderUsersView(contentEl) {
    contentEl.textContent = '';
    var hd = el('div', 'adm-page-hd');
    var hdT = el('div');
    hdT.appendChild(el('h2', '', 'إدارة المستخدمين'));
    hdT.appendChild(el('p', '', 'إضافة حسابات قادة الفرع وقادة الميديا وليدرز اللجان، وتفعيل أو إيقاف الحسابات.'));
    hd.appendChild(hdT);
    contentEl.appendChild(hd);

    if (state.usersError) contentEl.appendChild(el('div', 'adm-alert err', state.usersError));
    if (state.usersOk) contentEl.appendChild(el('div', 'adm-alert ok', state.usersOk));

    // بطاقة إضافة مستخدم جديد
    var addCard = el('div', 'adm-card');
    addCard.appendChild(el('h3', '', 'إضافة مستخدم جديد'));
    var form = el('form', 'adm-form-grid');
    form.appendChild(makeField('الاسم', 'adm-u-name', 'text', '', 'الاسم الكامل'));
    form.appendChild(makeField('اسم المستخدم', 'adm-u-user', 'text', 'ltr', 'username'));

    var roleWrap = el('div', 'adm-field');
    var roleLbl = el('label', '', 'الصلاحية');
    roleLbl.setAttribute('for', 'adm-u-role');
    var roleSel = el('select', 'adm-select');
    roleSel.id = 'adm-u-role';
    ['قادة الفرع', 'قادة الميديا', 'ليدر اللجنة'].forEach(function (r) {
      var o = el('option', '', r);
      o.value = r;
      roleSel.appendChild(o);
    });
    roleWrap.appendChild(roleLbl);
    roleWrap.appendChild(roleSel);
    form.appendChild(roleWrap);

    var cmtWrap = el('div', 'adm-field');
    var cmtLbl = el('label', '', 'اللجنة (لليدر اللجنة)');
    cmtLbl.setAttribute('for', 'adm-u-cmt');
    var cmtSel = el('select', 'adm-select');
    cmtSel.id = 'adm-u-cmt';
    ['HR', 'المعمل', 'الميديا', 'الأسنان', 'التوعية', 'التنظيم', 'حفلة الأطفال', 'الدكاترة', 'العيادات', 'الصيدلية'].forEach(function (c) {
      var o = el('option', '', c);
      o.value = c;
      cmtSel.appendChild(o);
    });
    cmtWrap.appendChild(cmtLbl);
    cmtWrap.appendChild(cmtSel);
    form.appendChild(cmtWrap);

    function syncCmt() {
      var isLead = roleSel.value === 'ليدر اللجنة';
      cmtWrap.hidden = !isLead;
      cmtSel.disabled = !isLead;
    }
    roleSel.addEventListener('change', syncCmt);
    syncCmt();

    form.appendChild(makeField('كلمة المرور (8+)', 'adm-u-pass', 'password', 'ltr', ''));

    var addBtn = el('button', 'btn btn-blue btn-sm', 'إضافة المستخدم');
    addBtn.type = 'submit';
    form.appendChild(addBtn);

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      addBtn.disabled = true;
      addBtn.textContent = 'جارٍ الإضافة...';
      state.usersError = '';
      state.usersOk = '';
      apiCall('users_create', {
        name: document.getElementById('adm-u-name').value.trim(),
        username: document.getElementById('adm-u-user').value.trim(),
        role: roleSel.value,
        committee: roleSel.value === 'ليدر اللجنة' ? cmtSel.value : '',
        password: document.getElementById('adm-u-pass').value
      }).then(function (res) {
        addBtn.disabled = false;
        addBtn.textContent = 'إضافة المستخدم';
        if (!res || res.ok !== true) {
          state.usersError = (res && res.error) ? res.error : 'تعذر إضافة المستخدم.';
          renderUsersView(contentEl);
          return;
        }
        state.usersOk = 'تم إنشاء الحساب بنجاح.';
        loadUsers(contentEl);
      });
    });

    addCard.appendChild(form);
    contentEl.appendChild(addCard);

    // جدول المستخدمين
    var listCard = el('div', 'adm-card');
    listCard.appendChild(el('h3', '', 'الحسابات المسجّلة'));
    if (state.usersLoading) {
      var sk = el('div', 'adm-skel-list');
      for (var i = 0; i < 3; i++) sk.appendChild(el('div', 'adm-skel-row'));
      listCard.appendChild(sk);
    } else if (!state.usersData || !state.usersData.length) {
      listCard.appendChild(el('p', '', 'لا توجد حسابات مسجلة.'));
    } else {
      var tblWrap = el('div', 'adm-tbl-wrap');
      var tbl = el('table', 'adm-tbl');
      var thead = el('thead');
      var trH = el('tr');
      ['الاسم', 'اسم المستخدم', 'الصلاحية', 'اللجنة', 'الحالة', 'إجراءات'].forEach(function (h) {
        trH.appendChild(el('th', '', h));
      });
      thead.appendChild(trH);
      tbl.appendChild(thead);

      var tbody = el('tbody');
      state.usersData.forEach(function (u) {
        var tr = el('tr');
        tr.appendChild(el('td', '', u.name));
        var tdUser = el('td');
        tdUser.appendChild(el('code', 'adm-key-code', u.username));
        tr.appendChild(tdUser);
        tr.appendChild(el('td', '', u.role));
        tr.appendChild(el('td', '', u.committee || '—'));
        var statusTxt = !u.active ? 'موقوف' : (u.locked ? 'مقفول مؤقتًا' : 'نشط');
        tr.appendChild(el('td', '', statusTxt));

        var tdAct = el('td');
        var actWrap = el('div', 'adm-top-acts');
        if (u.username !== state.user.username) {
          var togBtn = el('button', 'btn btn-ghost btn-sm', u.active ? 'إيقاف' : 'تفعيل');
          togBtn.type = 'button';
          togBtn.addEventListener('click', function () {
            togBtn.disabled = true;
            apiCall('users_toggle', { username: u.username }).then(function (res) {
              if (!res || res.ok !== true) {
                state.usersError = (res && res.error) ? res.error : 'تعذر تحديث حالة الحساب.';
                renderUsersView(contentEl);
                return;
              }
              state.usersOk = 'تم تحديث حالة الحساب.';
              loadUsers(contentEl);
            });
          });
          actWrap.appendChild(togBtn);
        }
        var rstBtn = el('button', 'btn btn-ghost btn-sm', 'كلمة مرور جديدة');
        rstBtn.type = 'button';
        rstBtn.addEventListener('click', function () {
          state.resetTarget = (state.resetTarget === u.username) ? '' : u.username;
          renderUsersView(contentEl);
        });
        actWrap.appendChild(rstBtn);
        tdAct.appendChild(actWrap);

        if (state.resetTarget === u.username) {
          var rForm = el('form', 'adm-top-acts');
          rForm.style.marginTop = '.5rem';
          var rInp = el('input', 'adm-input');
          rInp.type = 'password';
          rInp.required = true;
          rInp.placeholder = 'كلمة المرور الجديدة (8+)';
          rInp.setAttribute('dir', 'ltr');
          var rSave = el('button', 'btn btn-blue btn-sm', 'حفظ');
          rSave.type = 'submit';
          rForm.appendChild(rInp);
          rForm.appendChild(rSave);
          rForm.addEventListener('submit', function (ev) {
            ev.preventDefault();
            rSave.disabled = true;
            apiCall('users_reset_password', { username: u.username, password: rInp.value }).then(function (res) {
              if (!res || res.ok !== true) {
                state.usersError = (res && res.error) ? res.error : 'تعذر تغيير كلمة المرور.';
                renderUsersView(contentEl);
                return;
              }
              state.resetTarget = '';
              state.usersOk = 'تم تعيين كلمة المرور الجديدة بنجاح.';
              loadUsers(contentEl);
            });
          });
          tdAct.appendChild(rForm);
        }

        tr.appendChild(tdAct);
        tbody.appendChild(tr);
      });
      tbl.appendChild(tbody);
      tblWrap.appendChild(tbl);
      listCard.appendChild(tblWrap);
    }
    contentEl.appendChild(listCard);
  }

  function loadUsers(contentEl) {
    state.usersLoading = true;
    renderUsersView(contentEl);
    apiCall('users_list', {}).then(function (res) {
      state.usersLoading = false;
      if (!res || res.ok !== true) {
        state.usersError = (res && res.error) ? res.error : 'تعذر تحميل المستخدمين.';
      } else {
        state.usersData = Array.isArray(res.users) ? res.users : [];
      }
      renderUsersView(contentEl);
    });
  }

  function renderDashboard() {
    var shell = el('div', 'adm-shell');

    // الشريط الجانبي
    var side = el('aside', 'adm-side');
    var brand = el('div', 'adm-brand');
    var bImg = el('img');
    bImg.src = 'logo-160.png?v=39';
    bImg.alt = 'شعار قوافل طبية رسالة';
    var bTxt = el('div');
    bTxt.appendChild(el('b', '', 'إدارة الفرع'));
    bTxt.appendChild(el('span', '', 'قوافل طبية رسالة – مدينة نصر'));
    brand.appendChild(bImg);
    brand.appendChild(bTxt);
    side.appendChild(brand);

    var nav = el('nav', 'adm-nav');
    nav.setAttribute('aria-label', 'قائمة لوحة الإدارة');

    if (canAccessTexts()) {
      var btnTexts = el('button', 'adm-nav-btn' + (state.view === 'texts' ? ' is-active' : ''));
      btnTexts.type = 'button';
      btnTexts.appendChild(svgIcon(['M4 6h16', 'M4 12h10', 'M4 18h14']));
      btnTexts.appendChild(document.createTextNode('نصوص الموقع'));
      btnTexts.addEventListener('click', function () {
        state.view = 'texts';
        render();
      });
      nav.appendChild(btnTexts);
    }

    if (canManageUsers()) {
      var btnUsers = el('button', 'adm-nav-btn' + (state.view === 'users' ? ' is-active' : ''));
      btnUsers.type = 'button';
      btnUsers.appendChild(svgIcon(['M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2', 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z', 'M22 21v-2a4 4 0 0 0-3-3.87', 'M16 3.13a4 4 0 0 1 0 7.75']));
      btnUsers.appendChild(document.createTextNode('المستخدمين'));
      btnUsers.addEventListener('click', function () {
        state.view = 'users';
        render();
      });
      nav.appendChild(btnUsers);
    }

    var siteLink = el('a', 'adm-nav-link');
    siteLink.href = './';
    siteLink.appendChild(svgIcon(['M3 12l9-9 9 9', 'M5 10v10h14V10']));
    siteLink.appendChild(document.createTextNode('معاينة الموقع'));
    nav.appendChild(siteLink);
    side.appendChild(nav);

    var sideFoot = el('div', 'adm-side-foot');
    var uMeta = el('div', 'adm-user-meta');
    uMeta.appendChild(el('b', '', state.user.name || state.user.username));
    uMeta.appendChild(document.createTextNode(state.user.role + (state.user.committee ? (' · ' + state.user.committee) : '')));
    var outBtn = el('button', 'btn btn-ghost btn-sm', 'تسجيل الخروج');
    outBtn.type = 'button';
    outBtn.addEventListener('click', doLogout);
    sideFoot.appendChild(uMeta);
    sideFoot.appendChild(outBtn);
    side.appendChild(sideFoot);

    // المنطقة الرئيسية
    var main = el('div', 'adm-main');

    var top = el('header', 'adm-top');
    var crumb = el('div', 'adm-crumb');
    crumb.appendChild(document.createTextNode('لوحة الإدارة'));
    crumb.appendChild(el('span', 'sep', '/'));
    crumb.appendChild(document.createTextNode(state.view === 'users' ? 'المستخدمين' : 'نصوص الموقع'));

    var topActs = el('div', 'adm-top-acts');
    var themeBtn = el('button', 'btn btn-ghost btn-sm', isDark() ? 'الوضع الفاتح' : 'الوضع الداكن');
    themeBtn.type = 'button';
    themeBtn.addEventListener('click', function () { toggleTheme(themeBtn); });
    topActs.appendChild(themeBtn);

    if (pageMode === 'texts' && canManageUsers()) {
      var dashLink = el('a', 'btn btn-ghost btn-sm', 'لوحة الإدارة');
      dashLink.href = 'admin.html';
      topActs.appendChild(dashLink);
    }

    var topOut = el('button', 'btn btn-ghost btn-sm', 'خروج');
    topOut.type = 'button';
    topOut.addEventListener('click', doLogout);
    topActs.appendChild(topOut);

    top.appendChild(crumb);
    top.appendChild(topActs);
    main.appendChild(top);

    // شريط التنقل للموبايل
    var mobNav = el('div', 'adm-mob-nav');
    if (canAccessTexts()) {
      var mbT = el('button', 'adm-grp-tab' + (state.view === 'texts' ? ' is-on' : ''), 'نصوص الموقع');
      mbT.type = 'button';
      mbT.addEventListener('click', function () { state.view = 'texts'; render(); });
      mobNav.appendChild(mbT);
    }
    if (canManageUsers()) {
      var mbU = el('button', 'adm-grp-tab' + (state.view === 'users' ? ' is-on' : ''), 'المستخدمين');
      mbU.type = 'button';
      mbU.addEventListener('click', function () { state.view = 'users'; render(); });
      mobNav.appendChild(mbU);
    }
    main.appendChild(mobNav);

    var content = el('main', 'adm-content');
    main.appendChild(content);

    shell.appendChild(side);
    shell.appendChild(main);
    appRoot.appendChild(shell);

    if (!canAccessTexts() && !canManageUsers()) {
      var noPerm = el('div', 'adm-empty');
      noPerm.appendChild(el('h3', '', 'مرحبًا ' + (state.user.name || state.user.username)));
      noPerm.appendChild(el('p', '', 'صلاحية «' + state.user.role + '» مخصّصة لمتابعة بيانات اللجنة فقط، ولا تشمل تعديل نصوص الموقع.'));
      content.appendChild(noPerm);
      return;
    }

    if (state.view === 'users' && canManageUsers()) {
      loadUsers(content);
      return;
    }

    if (canAccessTexts() && window.RNC_ADMIN_TEXTS) {
      window.RNC_ADMIN_TEXTS.mount(content, { apiCall: apiCall });
    }
  }

  function doLogout() {
    var tok = state.token;
    state.token = '';
    state.user = null;
    state.usersData = null;
    state.authError = '';
    if (tok && state.endpoint) {
      fetch(state.endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify({ action: 'logout', token: tok })
      }).catch(function () {});
    }
    render();
  }

  function render() {
    appRoot.textContent = '';
    if (!state.token || !state.user) {
      renderAuthScreen();
      return;
    }
    renderDashboard();
  }

  checkBootstrap();
})();

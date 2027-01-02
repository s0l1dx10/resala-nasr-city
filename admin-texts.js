/* Resala Nasr City Admin — "نصوص الموقع" editor module.
   Reads from & saves to tab "النصوص" (Column A = key [locked], Column B = value [editable])
   via authenticated Apps Script requests. No add/delete; saves ONLY changed cells. */
(function () {
  'use strict';

  var PREFIX_GROUPS = [
    { id: 'nav', prefixes: ['nav', 'brand', 'skip'], title: 'التنقل والشعار والهيدر' },
    { id: 'home', prefixes: ['home'], title: 'الصفحة الرئيسية' },
    { id: 'convoys', prefixes: ['convoys'], title: 'صفحة القوافل' },
    { id: 'impact', prefixes: ['impact'], title: 'الإنجازات والأرقام' },
    { id: 'committees', prefixes: ['committees'], title: 'الفرق واللجان' },
    { id: 'guide', prefixes: ['guide'], title: 'عارض دليل اللجنة' },
    { id: 'news', prefixes: ['news'], title: 'الأخبار' },
    { id: 'gallery', prefixes: ['gallery', 'gal'], title: 'معرض الصور' },
    { id: 'partners', prefixes: ['partners'], title: 'الشراكات' },
    { id: 'about', prefixes: ['about'], title: 'عن الفرع' },
    { id: 'donate', prefixes: ['donate', 'contact'], title: 'التواصل والمشاركة' },
    { id: 'vol', prefixes: ['vol'], title: 'استمارة التطوع' },
    { id: 'doc', prefixes: ['doc'], title: 'استمارة الأطباء' },
    { id: 'footer', prefixes: ['footer', 'fab', 'lightbox'], title: 'الفوتر والأزرار العائمة' },
    { id: 'common', prefixes: ['common'], title: 'نصوص عامة مشتركة' },
    { id: 'notfound', prefixes: ['notfound'], title: 'صفحة غير موجودة (404)' }
  ];

  var PREFIX_TO_GROUP = {};
  PREFIX_GROUPS.forEach(function (g) {
    g.prefixes.forEach(function (p) { PREFIX_TO_GROUP[p] = g; });
  });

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
    s.setAttribute('stroke-width', '2.2');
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

  function normSearch(str) {
    return String(str || '')
      .toLowerCase()
      .replace(/[\u064B-\u065F\u0670]/g, '')
      .replace(/[أإآ]/g, 'ا')
      .replace(/ة/g, 'ه')
      .replace(/ى/g, 'ي')
      .trim();
  }

  function resolveGroup(key) {
    var prefix = String(key || '').split('_')[0].toLowerCase();
    if (PREFIX_TO_GROUP[prefix]) return PREFIX_TO_GROUP[prefix];
    return { id: 'other_' + (prefix || 'misc'), prefixes: [prefix], title: 'نصوص أخرى (' + (prefix || 'عام') + ')' };
  }

  function autoSizeTextarea(ta) {
    ta.style.height = 'auto';
    var nextH = Math.max(44, Math.min(240, ta.scrollHeight + 2));
    ta.style.height = nextH + 'px';
  }

  function mount(container, opts) {
    if (!container || !opts || typeof opts.apiCall !== 'function') return;

    var state = {
      loading: true,
      saving: false,
      error: '',
      statusOk: '',
      items: [],          // [{ row, key, originalValue }]
      draft: {},          // key -> string
      search: '',
      onlyChanged: false,
      activeGroup: 'all',
      collapsed: {}
    };

    container.textContent = '';

    var head = el('div', 'adm-page-hd');
    var headText = el('div');
    headText.appendChild(el('h2', '', 'نصوص الموقع'));
    headText.appendChild(el('p', '', 'تعديل نصوص الصفحات من تاب «النصوص» في شيت المحتوى — المفاتيح مقفلة للتعديل ويُحفظ فقط ما تم تغييره.'));
    var reloadBtn = el('button', 'btn btn-ghost btn-sm', 'تحديث من الشيت');
    reloadBtn.type = 'button';
    var reloadConfirm = false;
    var reloadTimer = null;
    reloadBtn.addEventListener('click', function () {
      if (getChangedItems().length && !reloadConfirm) {
        reloadConfirm = true;
        reloadBtn.textContent = 'تأكيد إعادة التحميل؟';
        clearTimeout(reloadTimer);
        reloadTimer = setTimeout(function () {
          reloadConfirm = false;
          reloadBtn.textContent = 'تحديث من الشيت';
        }, 3500);
        return;
      }
      reloadConfirm = false;
      clearTimeout(reloadTimer);
      reloadBtn.textContent = 'تحديث من الشيت';
      loadTexts();
    });
    head.appendChild(headText);
    head.appendChild(reloadBtn);

    var bannerSlot = el('div');
    var toolbar = el('div', 'adm-txt-toolbar');
    var controls = el('div', 'adm-txt-controls');

    var searchWrap = el('div', 'adm-search-wrap');
    searchWrap.appendChild(svgIcon(['M21 21l-4.3-4.3', 'M11 18a7 7 0 1 1 0-14 7 7 0 0 1 0 14Z'], 17));
    var searchInput = el('input', 'adm-input adm-search-input');
    searchInput.type = 'search';
    searchInput.placeholder = 'ابحث بالنص العربي أو بالمفتاح (مثال: nav_home أو قوافل)...';
    searchInput.setAttribute('aria-label', 'بحث في نصوص الموقع');
    var searchClear = el('button', 'adm-search-clear');
    searchClear.type = 'button';
    searchClear.setAttribute('aria-label', 'مسح البحث');
    searchClear.textContent = '✕';
    searchClear.hidden = true;
    searchWrap.appendChild(searchInput);
    searchWrap.appendChild(searchClear);

    var seg = el('div', 'adm-seg');
    var segAll = el('button', 'is-on', 'كل النصوص');
    segAll.type = 'button';
    var segChanged = el('button', '', 'المعدّلة فقط (0)');
    segChanged.type = 'button';
    seg.appendChild(segAll);
    seg.appendChild(segChanged);

    controls.appendChild(searchWrap);
    controls.appendChild(seg);
    toolbar.appendChild(controls);

    var grpTabs = el('div', 'adm-grp-tabs');
    toolbar.appendChild(grpTabs);

    var saveBar = el('div', 'adm-save-bar');
    var saveInfo = el('div', 'adm-save-info');
    var saveBtns = el('div', 'adm-save-btns');
    var discardBtn = el('button', 'btn btn-ghost btn-sm', 'تراجع عن الكل');
    discardBtn.type = 'button';
    var saveBtn = el('button', 'btn btn-blue btn-sm', 'حفظ التغييرات');
    saveBtn.type = 'button';
    saveBtns.appendChild(discardBtn);
    saveBtns.appendChild(saveBtn);
    saveBar.appendChild(saveInfo);
    saveBar.appendChild(saveBtns);

    var listSlot = el('div');

    container.appendChild(head);
    container.appendChild(bannerSlot);
    container.appendChild(toolbar);
    container.appendChild(saveBar);
    container.appendChild(listSlot);

    function getChangedItems() {
      var out = [];
      for (var i = 0; i < state.items.length; i++) {
        var it = state.items[i];
        var cur = state.draft[it.key];
        if (cur !== it.originalValue) {
          out.push({ key: it.key, value: cur, originalValue: it.originalValue });
        }
      }
      return out;
    }

    function updateBanner() {
      bannerSlot.textContent = '';
      if (state.error) {
        bannerSlot.appendChild(el('div', 'adm-alert err', state.error));
      } else if (state.statusOk) {
        bannerSlot.appendChild(el('div', 'adm-alert ok', state.statusOk));
      }
    }

    function updateSaveBar() {
      var changed = getChangedItems();
      var n = changed.length;
      saveBar.classList.toggle('has-changes', n > 0);
      saveInfo.textContent = '';
      if (state.loading) {
        saveInfo.textContent = 'جاري تحميل النصوص من تاب «النصوص»...';
      } else if (n === 0) {
        saveInfo.textContent = 'إجمالي النصوص: ' + state.items.length + ' · لا توجد تغييرات غير محفوظة';
      } else {
        saveInfo.appendChild(document.createTextNode('تغييرات جاهزة للحفظ: '));
        saveInfo.appendChild(el('b', '', String(n)));
        saveInfo.appendChild(document.createTextNode(' من أصل ' + state.items.length + ' (سيتم حفظ الخلايا المعدّلة فقط)'));
      }
      segAll.textContent = 'كل النصوص (' + state.items.length + ')';
      segChanged.textContent = 'المعدّلة فقط (' + n + ')';
      saveBtn.disabled = state.loading || state.saving || n === 0;
      saveBtn.textContent = state.saving ? 'جارٍ الحفظ...' : (n > 0 ? ('حفظ التغييرات (' + n + ')') : 'حفظ التغييرات');
      discardBtn.disabled = state.loading || state.saving || n === 0;
      reloadBtn.disabled = state.loading || state.saving;
    }

    function buildGroups() {
      var byId = {};
      var order = [];
      PREFIX_GROUPS.forEach(function (g) {
        byId[g.id] = { id: g.id, title: g.title, items: [], dirtyCount: 0 };
        order.push(byId[g.id]);
      });

      for (var i = 0; i < state.items.length; i++) {
        var it = state.items[i];
        var gMeta = resolveGroup(it.key);
        if (!byId[gMeta.id]) {
          byId[gMeta.id] = { id: gMeta.id, title: gMeta.title, items: [], dirtyCount: 0 };
          order.push(byId[gMeta.id]);
        }
        var isDirty = state.draft[it.key] !== it.originalValue;
        byId[gMeta.id].items.push({
          row: it.row,
          key: it.key,
          originalValue: it.originalValue,
          currentValue: state.draft[it.key],
          dirty: isDirty
        });
        if (isDirty) byId[gMeta.id].dirtyCount++;
      }

      return order.filter(function (g) { return g.items.length > 0; });
    }

    function renderGroupTabs(groups) {
      grpTabs.textContent = '';
      if (!groups.length) return;

      var allBtn = el('button', 'adm-grp-tab' + (state.activeGroup === 'all' ? ' is-on' : ''));
      allBtn.type = 'button';
      allBtn.textContent = 'جميع الأقسام';
      allBtn.appendChild(el('span', 'cnt', '(' + state.items.length + ')'));
      allBtn.addEventListener('click', function () {
        state.activeGroup = 'all';
        renderBody();
      });
      grpTabs.appendChild(allBtn);

      groups.forEach(function (g) {
        var btn = el('button', 'adm-grp-tab' + (state.activeGroup === g.id ? ' is-on' : ''));
        btn.type = 'button';
        btn.textContent = g.title;
        btn.appendChild(el('span', 'cnt', '(' + g.items.length + (g.dirtyCount ? ' · ' + g.dirtyCount + ' معدّل' : '') + ')'));
        btn.addEventListener('click', function () {
          state.activeGroup = g.id;
          renderBody();
        });
        grpTabs.appendChild(btn);
      });
    }

    function renderBody() {
      updateBanner();
      updateSaveBar();
      listSlot.textContent = '';

      if (state.loading) {
        var skel = el('div', 'adm-skel-list');
        for (var s = 0; s < 5; s++) skel.appendChild(el('div', 'adm-skel-row'));
        listSlot.appendChild(skel);
        return;
      }

      if (!state.items.length) {
        var emp = el('div', 'adm-empty');
        emp.appendChild(el('h3', '', 'لا توجد نصوص في تاب «النصوص» بعد'));
        emp.appendChild(el('p', '', 'أضف صفوف (key, value) في تاب «النصوص» داخل شيت المحتوى ثم اضغط «تحديث من الشيت». الإضافة والحذف غير متاحين من هذه الصفحة حفاظًا على مفاتيح الموقع.'));
        listSlot.appendChild(emp);
        return;
      }

      var groups = buildGroups();
      renderGroupTabs(groups);

      var q = normSearch(state.search);
      var filteredGroups = [];

      groups.forEach(function (g) {
        if (state.activeGroup !== 'all' && g.id !== state.activeGroup) return;
        var grpMatchesTitle = q ? normSearch(g.title).indexOf(q) !== -1 : false;
        var matched = g.items.filter(function (it) {
          if (state.onlyChanged && !it.dirty) return false;
          if (!q || grpMatchesTitle) return true;
          return (
            normSearch(it.key).indexOf(q) !== -1 ||
            normSearch(it.currentValue).indexOf(q) !== -1 ||
            normSearch(it.originalValue).indexOf(q) !== -1
          );
        });
        if (matched.length) {
          filteredGroups.push({ id: g.id, title: g.title, items: matched, dirtyCount: g.dirtyCount, totalCount: g.items.length });
        }
      });

      if (!filteredGroups.length) {
        var noMatch = el('div', 'adm-empty');
        noMatch.appendChild(el('h3', '', 'لا توجد نتائج مطابقة'));
        noMatch.appendChild(el('p', '', state.onlyChanged ? 'لم تقم بتعديل أي نص يطابق هذا البحث.' : 'جرّب البحث بكلمة أخرى أو اختر «جميع الأقسام».'));
        listSlot.appendChild(noMatch);
        return;
      }

      var groupsWrap = el('div', 'adm-groups');

      filteredGroups.forEach(function (g) {
        var isCollapsed = !q && !state.onlyChanged && !!state.collapsed[g.id];
        var sec = el('section', 'adm-group' + (isCollapsed ? ' is-collapsed' : ''));
        sec.setAttribute('data-group-id', g.id);

        var hd = el('button', 'adm-group-hd');
        hd.type = 'button';
        hd.setAttribute('aria-expanded', isCollapsed ? 'false' : 'true');

        var titleWrap = el('div', 'adm-group-title');
        titleWrap.appendChild(el('h3', '', g.title));
        var meta = el('span', 'adm-group-meta', g.items.length + ' عنصر');
        titleWrap.appendChild(meta);
        if (g.dirtyCount > 0) {
          titleWrap.appendChild(el('span', 'adm-group-meta adm-group-mod', '· ' + g.dirtyCount + ' معدّل'));
        }

        var chev = svgIcon(['m6 9 6 6 6-6'], 18);
        chev.setAttribute('class', 'adm-group-chev');
        hd.appendChild(titleWrap);
        hd.appendChild(chev);

        hd.addEventListener('click', function () {
          state.collapsed[g.id] = !state.collapsed[g.id];
          var nowCollapsed = !!state.collapsed[g.id];
          sec.classList.toggle('is-collapsed', nowCollapsed);
          hd.setAttribute('aria-expanded', nowCollapsed ? 'false' : 'true');
        });

        var rowsWrap = el('div', 'adm-group-rows');

        g.items.forEach(function (it) {
          var row = el('div', 'adm-row' + (it.dirty ? ' is-dirty' : ''));

          var keyCol = el('div', 'adm-key-col');
          var codeEl = el('code', 'adm-key-code', it.key);
          codeEl.setAttribute('dir', 'ltr');
          keyCol.appendChild(codeEl);
          keyCol.appendChild(el('span', 'adm-key-note', 'صف ' + it.row + ' · مفتاح مقفل'));

          var valCol = el('div', 'adm-val-col');
          var ta = el('textarea', 'adm-textarea');
          ta.rows = 1;
          ta.value = it.currentValue;
          ta.setAttribute('aria-label', 'قيمة النص للمفتاح ' + it.key);
          var origNote = el('div', 'adm-val-orig');
          origNote.hidden = !it.dirty;
          if (it.dirty) origNote.textContent = 'النص الأصلي: ' + (it.originalValue || '(فارغ)');

          var actCol = el('div', 'adm-row-act');
          var undoBtn = el('button', 'adm-undo-btn', 'استعادة الأصلي');
          undoBtn.type = 'button';
          undoBtn.hidden = !it.dirty;

          function syncRowUI() {
            var nowDirty = state.draft[it.key] !== it.originalValue;
            row.classList.toggle('is-dirty', nowDirty);
            origNote.hidden = !nowDirty;
            if (nowDirty) origNote.textContent = 'النص الأصلي: ' + (it.originalValue || '(فارغ)');
            undoBtn.hidden = !nowDirty;
          }

          ta.addEventListener('input', function () {
            state.statusOk = '';
            state.error = '';
            state.draft[it.key] = ta.value;
            autoSizeTextarea(ta);
            syncRowUI();
            updateBanner();
            updateSaveBar();
            // تحديث عداد التعديلات داخل رأس المجموعة والتبويبات بدون إعادة بناء الـ DOM وفقدان التركيز
            var dirtyInGroup = 0;
            g.items.forEach(function (gi) {
              if (state.draft[gi.key] !== gi.originalValue) dirtyInGroup++;
            });
            var existingMod = titleWrap.querySelector('.adm-group-mod');
            if (dirtyInGroup > 0) {
              if (!existingMod) {
                existingMod = el('span', 'adm-group-meta adm-group-mod');
                titleWrap.appendChild(existingMod);
              }
              existingMod.textContent = '· ' + dirtyInGroup + ' معدّل';
            } else if (existingMod) {
              existingMod.remove();
            }
          });

          undoBtn.addEventListener('click', function () {
            state.draft[it.key] = it.originalValue;
            ta.value = it.originalValue;
            autoSizeTextarea(ta);
            renderBody();
          });

          valCol.appendChild(ta);
          valCol.appendChild(origNote);
          actCol.appendChild(undoBtn);

          row.appendChild(keyCol);
          row.appendChild(valCol);
          row.appendChild(actCol);
          rowsWrap.appendChild(row);

          requestAnimationFrame(function () { autoSizeTextarea(ta); });
        });

        sec.appendChild(hd);
        sec.appendChild(rowsWrap);
        groupsWrap.appendChild(sec);
      });

      listSlot.appendChild(groupsWrap);
    }

    function loadTexts() {
      state.loading = true;
      state.error = '';
      state.statusOk = '';
      renderBody();

      opts.apiCall('texts_get', {}).then(function (res) {
        state.loading = false;
        if (!res || res.ok !== true) {
          state.error = (res && res.error) ? res.error : 'تعذر تحميل نصوص الموقع.';
          renderBody();
          return;
        }
        var items = Array.isArray(res.items) ? res.items : [];
        state.items = items.map(function (r) {
          return {
            row: r.row,
            key: String(r.key || ''),
            originalValue: r.value === null || r.value === undefined ? '' : String(r.value)
          };
        });
        state.draft = {};
        state.items.forEach(function (it) { state.draft[it.key] = it.originalValue; });
        renderBody();
      }).catch(function (err) {
        state.loading = false;
        state.error = (err && err.message) ? err.message : 'تعذر الاتصال بخادم الإدارة.';
        renderBody();
      });
    }

    function saveChanges() {
      var changed = getChangedItems();
      if (!changed.length || state.saving) return;

      state.saving = true;
      state.error = '';
      state.statusOk = '';
      updateBanner();
      updateSaveBar();

      var payload = {
        changes: changed.map(function (c) {
          return { key: c.key, value: c.value };
        })
      };

      opts.apiCall('texts_save', payload).then(function (res) {
        state.saving = false;
        if (!res || res.ok !== true) {
          state.error = (res && res.error) ? res.error : 'تعذر حفظ التعديلات.';
          updateBanner();
          updateSaveBar();
          return;
        }
        var updatedSet = {};
        (Array.isArray(res.updatedKeys) ? res.updatedKeys : []).forEach(function (k) {
          updatedSet[k] = true;
        });
        state.items.forEach(function (it) {
          if (updatedSet[it.key]) {
            it.originalValue = state.draft[it.key];
          }
        });
        var cnt = Number(res.updatedCount || 0);
        state.statusOk = cnt > 0
          ? ('تم حفظ ' + cnt + ' خلية معدّلة في تاب «النصوص» بنجاح.')
          : 'لم توجد تغييرات جديدة للحفظ.';
        renderBody();
      }).catch(function (err) {
        state.saving = false;
        state.error = (err && err.message) ? err.message : 'حدث خطأ أثناء الحفظ.';
        updateBanner();
        updateSaveBar();
      });
    }

    searchInput.addEventListener('input', function () {
      state.search = searchInput.value;
      searchClear.hidden = !state.search;
      renderBody();
    });
    searchClear.addEventListener('click', function () {
      state.search = '';
      searchInput.value = '';
      searchClear.hidden = true;
      searchInput.focus();
      renderBody();
    });

    segAll.addEventListener('click', function () {
      state.onlyChanged = false;
      segAll.classList.add('is-on');
      segChanged.classList.remove('is-on');
      renderBody();
    });
    segChanged.addEventListener('click', function () {
      state.onlyChanged = true;
      segChanged.classList.add('is-on');
      segAll.classList.remove('is-on');
      renderBody();
    });

    var discardConfirm = false;
    var discardTimer = null;
    discardBtn.addEventListener('click', function () {
      if (!getChangedItems().length) return;
      if (!discardConfirm) {
        discardConfirm = true;
        discardBtn.textContent = 'تأكيد التراجع؟';
        clearTimeout(discardTimer);
        discardTimer = setTimeout(function () {
          discardConfirm = false;
          discardBtn.textContent = 'تراجع عن الكل';
        }, 3500);
        return;
      }
      discardConfirm = false;
      clearTimeout(discardTimer);
      discardBtn.textContent = 'تراجع عن الكل';
      state.items.forEach(function (it) { state.draft[it.key] = it.originalValue; });
      state.statusOk = '';
      renderBody();
    });
    saveBtn.addEventListener('click', saveChanges);

    loadTexts();
  }

  window.RNC_ADMIN_TEXTS = {
    mount: mount,
    PREFIX_GROUPS: PREFIX_GROUPS
  };
})();

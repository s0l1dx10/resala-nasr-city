/**
 * لوحة إدارة قوافل طبية رسالة – فرع مدينة نصر
 * Google Apps Script Backend (Code.gs)
 *
 * ملاحظات الإعداد:
 * 1) افتح شيت خاص بالإدارة (لا يُشارك للعامة) ثم Extensions > Apps Script والصق هذا الكود.
 *    (أو في حالة السكربت المستقل: أضف خاصية ADMIN_SHEET_ID في Project Settings > Script Properties).
 * 2) ينشئ السكربت تلقائيًا تاب "المستخدمين" و"الجلسات" في الشيت الخاص بالإدارة.
 * 3) يُقرأ ويُعدَّل محتوى تاب "النصوص" من شيت المحتوى (CONTENT_SHEET_ID) بعد التحقق من الجلسة والصلاحية.
 * 4) انشر عبر Deploy > New deployment > Web app (Execute as: Me, Who has access: Anyone).
 */

var CONTENT_SHEET_ID = '1qe-QJUxRk4DeXa25UrZ-LMzjyo8DBNop7C5Sunhq0Fg';
var TEXTS_TAB_NAME = 'النصوص';
var USERS_TAB_NAME = 'المستخدمين';
var SESSIONS_TAB_NAME = 'الجلسات';

var SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 ساعة
var MAX_FAILED_ATTEMPTS = 5;
var LOCK_DURATION_MS = 15 * 60 * 1000; // 15 دقيقة

var ALLOWED_ROLES = ['قادة الفرع', 'قادة الميديا', 'ليدر اللجنة'];
var ALLOWED_COMMITTEES = [
  'HR',
  'المعمل',
  'الميديا',
  'الأسنان',
  'التوعية',
  'التنظيم',
  'حفلة الأطفال',
  'الدكاترة',
  'العيادات',
  'الصيدلية'
];

function doGet() {
  return jsonOut({ ok: true, service: 'rnc-admin-api' });
}

function doPost(e) {
  try {
    var raw = (e && e.postData && e.postData.contents) ? String(e.postData.contents) : '{}';
    var body = {};
    try {
      body = JSON.parse(raw);
    } catch (parseErr) {
      return jsonOut({ ok: false, error: 'صيغة الطلب غير صالحة.' });
    }

    var action = String(body.action || '').trim();
    if (!action) return jsonOut({ ok: false, error: 'الإجراء غير محدد.' });

    if (action === 'auth_status') return handleAuthStatus();
    if (action === 'bootstrap_admin') return handleBootstrapAdmin(body);
    if (action === 'login') return handleLogin(body);
    if (action === 'logout') return handleLogout(body);
    if (action === 'me') return handleMe(body);

    // جميع الإجراءات التالية تتطلب جلسة صالحة
    var auth = requireSession(body.token);
    if (!auth.ok) return jsonOut({ ok: false, error: auth.error, unauthorized: true });

    if (action === 'texts_get') return handleTextsGet(auth.user);
    if (action === 'texts_save') return handleTextsSave(auth.user, body);

    if (action === 'users_list') return handleUsersList(auth.user);
    if (action === 'users_create') return handleUsersCreate(auth.user, body);
    if (action === 'users_toggle') return handleUsersToggle(auth.user, body);
    if (action === 'users_reset_password') return handleUsersResetPassword(auth.user, body);

    return jsonOut({ ok: false, error: 'إجراء غير معروف.' });
  } catch (err) {
    return jsonOut({ ok: false, error: (err && err.message) ? String(err.message) : 'حدث خطأ غير متوقع في الخادم.' });
  }
}

function jsonOut(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/* ==================== قاعدة بيانات الإدارة الخاصة ==================== */

function getAdminSpreadsheet() {
  var propId = '';
  try {
    propId = String(PropertiesService.getScriptProperties().getProperty('ADMIN_SHEET_ID') || '').trim();
  } catch (e) {}

  if (propId) {
    if (propId === CONTENT_SHEET_ID) {
      throw new Error('لا يجوز استخدام شيت المحتوى العام لحفظ بيانات المستخدمين.');
    }
    return SpreadsheetApp.openById(propId);
  }

  var active = SpreadsheetApp.getActiveSpreadsheet();
  if (active && active.getId() !== CONTENT_SHEET_ID) {
    return active;
  }

  throw new Error('يرجى ربط السكربت بشيت خاص بالإدارة أو ضبط ADMIN_SHEET_ID في Script Properties.');
}

function ensureAdminTabs() {
  var ss = getAdminSpreadsheet();

  var usersSheet = ss.getSheetByName(USERS_TAB_NAME);
  if (!usersSheet) {
    usersSheet = ss.insertSheet(USERS_TAB_NAME);
    usersSheet.appendRow([
      'username', 'name', 'role', 'committee', 'active',
      'salt', 'passwordHash', 'failedAttempts', 'lockedUntil', 'createdAt'
    ]);
    usersSheet.getRange(1, 1, 1, 10).setNumberFormat('@');
  }

  var sessSheet = ss.getSheetByName(SESSIONS_TAB_NAME);
  if (!sessSheet) {
    sessSheet = ss.insertSheet(SESSIONS_TAB_NAME);
    sessSheet.appendRow(['tokenHash', 'username', 'expiresAt', 'createdAt']);
    sessSheet.getRange(1, 1, 1, 4).setNumberFormat('@');
  }

  return { usersSheet: usersSheet, sessSheet: sessSheet };
}

/* ==================== التشفير والتحقق ==================== */

function randomHex(byteLen) {
  var chars = '0123456789abcdef';
  var out = '';
  for (var i = 0; i < byteLen * 2; i++) {
    var r = Math.floor(Math.random() * 16);
    out += chars.charAt(r);
  }
  return out;
}

function bytesToHex(bytes) {
  var hex = [];
  for (var i = 0; i < bytes.length; i++) {
    var b = (bytes[i] < 0) ? bytes[i] + 256 : bytes[i];
    var h = b.toString(16);
    hex.push(h.length === 1 ? '0' + h : h);
  }
  return hex.join('');
}

function sha256Hex(text) {
  var raw = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(text), Utilities.Charset.UTF_8);
  return bytesToHex(raw);
}

function hashPassword(password, salt) {
  // تكرار SHA-256 مع salt لتقوية التشفير داخل Apps Script
  var current = String(salt) + ':' + String(password);
  for (var i = 0; i < 200; i++) {
    current = sha256Hex(current + ':' + salt);
  }
  return current;
}

function safeEqual(a, b) {
  var sa = String(a || '');
  var sb = String(b || '');
  if (sa.length !== sb.length) return false;
  var diff = 0;
  for (var i = 0; i < sa.length; i++) {
    diff |= sa.charCodeAt(i) ^ sb.charCodeAt(i);
  }
  return diff === 0;
}

function normalizeUsername(u) {
  return String(u || '').trim().toLowerCase();
}

function isValidUsername(u) {
  return /^[a-z0-9._-]{3,32}$/.test(u);
}

/* ==================== المصادقة وإدارة الجلسات ==================== */

function readAllUsers(usersSheet) {
  var lastRow = usersSheet.getLastRow();
  if (lastRow < 2) return [];
  var vals = usersSheet.getRange(2, 1, lastRow - 1, 10).getValues();
  var list = [];
  for (var i = 0; i < vals.length; i++) {
    var row = vals[i];
    var uname = normalizeUsername(row[0]);
    if (!uname) continue;
    list.push({
      rowNum: i + 2,
      username: uname,
      name: String(row[1] || '').trim(),
      role: String(row[2] || '').trim(),
      committee: String(row[3] || '').trim(),
      active: String(row[4]).toLowerCase() !== 'false' && row[4] !== false && String(row[4]) !== '0',
      salt: String(row[5] || '').trim(),
      passwordHash: String(row[6] || '').trim(),
      failedAttempts: Number(row[7] || 0) || 0,
      lockedUntil: Number(row[8] || 0) || 0,
      createdAt: String(row[9] || '').trim()
    });
  }
  return list;
}

function handleAuthStatus() {
  var tabs = ensureAdminTabs();
  var users = readAllUsers(tabs.usersSheet);
  return jsonOut({ ok: true, needsBootstrap: users.length === 0 });
}

function handleBootstrapAdmin(body) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var tabs = ensureAdminTabs();
    var users = readAllUsers(tabs.usersSheet);
    if (users.length > 0) {
      return jsonOut({ ok: false, error: 'تم إعداد حساب الإدارة مسبقًا. استخدم تسجيل الدخول.' });
    }

    var username = normalizeUsername(body.username);
    var name = String(body.name || '').trim();
    var password = String(body.password || '');

    if (!isValidUsername(username)) {
      return jsonOut({ ok: false, error: 'اسم المستخدم يجب أن يكون من 3 إلى 32 حرفًا إنجليزيًا أو رقمًا أو (. _ -).' });
    }
    if (!name || name.length < 2) {
      return jsonOut({ ok: false, error: 'يرجى إدخال الاسم الكامل.' });
    }
    if (password.length < 8) {
      return jsonOut({ ok: false, error: 'كلمة المرور يجب أن تكون 8 أحرف على الأقل.' });
    }

    var salt = Utilities.getUuid().replace(/-/g, '') + randomHex(8);
    var pwHash = hashPassword(password, salt);
    var nowIso = new Date().toISOString();

    var rowIdx = tabs.usersSheet.getLastRow() + 1;
    var rowRange = tabs.usersSheet.getRange(rowIdx, 1, 1, 10);
    rowRange.setNumberFormat('@');
    rowRange.setValues([[username, name, 'قادة الفرع', '', 'true', salt, pwHash, '0', '0', nowIso]]);

    var session = createSession(tabs.sessSheet, username);
    return jsonOut({
      ok: true,
      token: session.rawToken,
      expiresAt: session.expiresAt,
      user: { username: username, name: name, role: 'قادة الفرع', committee: '' }
    });
  } finally {
    lock.releaseLock();
  }
}

function createSession(sessSheet, username) {
  var rawToken = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
  var tokenHash = sha256Hex(rawToken);
  var now = Date.now();
  var expiresAt = now + SESSION_TTL_MS;

  // تنظيف الجلسات المنتهية القديمة
  purgeExpiredSessions(sessSheet, now);

  var rowIdx = sessSheet.getLastRow() + 1;
  var r = sessSheet.getRange(rowIdx, 1, 1, 4);
  r.setNumberFormat('@');
  r.setValues([[tokenHash, username, String(expiresAt), new Date(now).toISOString()]]);

  return { rawToken: rawToken, expiresAt: expiresAt };
}

function purgeExpiredSessions(sessSheet, nowMs) {
  var lastRow = sessSheet.getLastRow();
  if (lastRow < 2) return;
  var vals = sessSheet.getRange(2, 1, lastRow - 1, 4).getValues();
  for (var i = vals.length - 1; i >= 0; i--) {
    var exp = Number(vals[i][2] || 0) || 0;
    if (!exp || exp <= nowMs) {
      sessSheet.deleteRow(i + 2);
    }
  }
}

function requireSession(rawToken) {
  var tok = String(rawToken || '').trim();
  if (!tok || tok.length < 32) {
    return { ok: false, error: 'الجلسة غير صالحة أو منتهية. يرجى تسجيل الدخول.' };
  }
  var tokHash = sha256Hex(tok);
  var tabs = ensureAdminTabs();
  var lastRow = tabs.sessSheet.getLastRow();
  if (lastRow < 2) {
    return { ok: false, error: 'انتهت الجلسة. يرجى تسجيل الدخول مجددًا.' };
  }

  var now = Date.now();
  var vals = tabs.sessSheet.getRange(2, 1, lastRow - 1, 4).getValues();
  var matchedUser = null;
  var matchedExp = 0;

  for (var i = 0; i < vals.length; i++) {
    if (safeEqual(String(vals[i][0] || '').trim(), tokHash)) {
      matchedUser = normalizeUsername(vals[i][1]);
      matchedExp = Number(vals[i][2] || 0) || 0;
      if (matchedExp <= now) {
        tabs.sessSheet.deleteRow(i + 2);
        return { ok: false, error: 'انتهت صلاحية الجلسة. يرجى تسجيل الدخول مجددًا.' };
      }
      break;
    }
  }

  if (!matchedUser) {
    return { ok: false, error: 'الجلسة غير صالحة. يرجى تسجيل الدخول.' };
  }

  var users = readAllUsers(tabs.usersSheet);
  for (var j = 0; j < users.length; j++) {
    if (users[j].username === matchedUser) {
      if (!users[j].active) {
        return { ok: false, error: 'تم إيقاف هذا الحساب من قادة الفرع.' };
      }
      return { ok: true, user: users[j], expiresAt: matchedExp };
    }
  }

  return { ok: false, error: 'الحساب غير موجود.' };
}

function handleLogin(body) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var username = normalizeUsername(body.username);
    var password = String(body.password || '');
    if (!username || !password) {
      return jsonOut({ ok: false, error: 'أدخل اسم المستخدم وكلمة المرور.' });
    }

    var tabs = ensureAdminTabs();
    var users = readAllUsers(tabs.usersSheet);
    var target = null;
    for (var i = 0; i < users.length; i++) {
      if (users[i].username === username) {
        target = users[i];
        break;
      }
    }

    if (!target) {
      return jsonOut({ ok: false, error: 'اسم المستخدم أو كلمة المرور غير صحيحة.' });
    }
    if (!target.active) {
      return jsonOut({ ok: false, error: 'تم إيقاف هذا الحساب مؤقتًا.' });
    }

    var now = Date.now();
    if (target.lockedUntil > now) {
      var minsLeft = Math.ceil((target.lockedUntil - now) / 60000);
      return jsonOut({ ok: false, error: 'تم قفل الحساب مؤقتًا بسبب تكرار المحاولات الخاطئة. حاول بعد ' + minsLeft + ' دقيقة.' });
    }

    var computed = hashPassword(password, target.salt);
    if (!safeEqual(computed, target.passwordHash)) {
      var attempts = target.failedAttempts + 1;
      var lockUntil = 0;
      if (attempts >= MAX_FAILED_ATTEMPTS) {
        lockUntil = now + LOCK_DURATION_MS;
        attempts = 0;
      }
      tabs.usersSheet.getRange(target.rowNum, 8, 1, 2).setNumberFormat('@').setValues([[String(attempts), String(lockUntil)]]);
      if (lockUntil > 0) {
        return jsonOut({ ok: false, error: 'تم قفل الحساب لمدة 15 دقيقة بعد 5 محاولات خاطئة.' });
      }
      var remaining = MAX_FAILED_ATTEMPTS - attempts;
      return jsonOut({ ok: false, error: 'اسم المستخدم أو كلمة المرور غير صحيحة (متبقي ' + remaining + ' محاولات).' });
    }

    // تسجيل دخول ناجح: تصفير عداد المحاولات وإنشاء جلسة
    tabs.usersSheet.getRange(target.rowNum, 8, 1, 2).setNumberFormat('@').setValues([['0', '0']]);
    var session = createSession(tabs.sessSheet, target.username);
    return jsonOut({
      ok: true,
      token: session.rawToken,
      expiresAt: session.expiresAt,
      user: {
        username: target.username,
        name: target.name,
        role: target.role,
        committee: target.committee
      }
    });
  } finally {
    lock.releaseLock();
  }
}

function handleLogout(body) {
  var tok = String(body.token || '').trim();
  if (!tok) return jsonOut({ ok: true });
  var tokHash = sha256Hex(tok);
  var tabs = ensureAdminTabs();
  var lastRow = tabs.sessSheet.getLastRow();
  if (lastRow >= 2) {
    var vals = tabs.sessSheet.getRange(2, 1, lastRow - 1, 1).getValues();
    for (var i = vals.length - 1; i >= 0; i--) {
      if (safeEqual(String(vals[i][0] || '').trim(), tokHash)) {
        tabs.sessSheet.deleteRow(i + 2);
      }
    }
  }
  return jsonOut({ ok: true });
}

function handleMe(body) {
  var auth = requireSession(body.token);
  if (!auth.ok) return jsonOut({ ok: false, error: auth.error, unauthorized: true });
  return jsonOut({
    ok: true,
    expiresAt: auth.expiresAt,
    user: {
      username: auth.user.username,
      name: auth.user.name,
      role: auth.user.role,
      committee: auth.user.committee
    }
  });
}

/* ==================== نصوص الموقع (تاب "النصوص" في شيت المحتوى) ==================== */

function canManageTexts(user) {
  return user && (user.role === 'قادة الفرع' || user.role === 'قادة الميديا');
}

function getTextsSheet() {
  var ss = SpreadsheetApp.openById(CONTENT_SHEET_ID);
  var sheet = ss.getSheetByName(TEXTS_TAB_NAME);
  if (!sheet) {
    throw new Error('تاب "' + TEXTS_TAB_NAME + '" غير موجود في شيت المحتوى.');
  }
  return sheet;
}

function isTextsHeaderRow(colA, colB) {
  var a = String(colA || '').trim().toLowerCase();
  var b = String(colB || '').trim().toLowerCase();
  return a === 'key' || a === 'المفتاح' || a === 'مفتاح' || b === 'value' || b === 'القيمة' || b === 'النص';
}

function handleTextsGet(user) {
  if (!canManageTexts(user)) {
    return jsonOut({ ok: false, error: 'ليس لديك صلاحية للوصول إلى نصوص الموقع.' });
  }

  var sheet = getTextsSheet();
  var lastRow = sheet.getLastRow();
  if (lastRow < 1) {
    return jsonOut({ ok: true, items: [] });
  }

  var values = sheet.getRange(1, 1, lastRow, 2).getValues();
  var startIdx = 0;
  if (values.length > 0 && isTextsHeaderRow(values[0][0], values[0][1])) {
    startIdx = 1;
  }

  var items = [];
  for (var i = startIdx; i < values.length; i++) {
    var k = String(values[i][0] || '').trim();
    if (!k) continue;
    items.push({
      row: i + 1,
      key: k,
      value: values[i][1] === null || values[i][1] === undefined ? '' : String(values[i][1])
    });
  }

  return jsonOut({ ok: true, items: items });
}

function handleTextsSave(user, body) {
  if (!canManageTexts(user)) {
    return jsonOut({ ok: false, error: 'ليس لديك صلاحية لتعديل نصوص الموقع.' });
  }

  var changes = Array.isArray(body.changes) ? body.changes : [];
  if (!changes.length) {
    return jsonOut({ ok: true, updatedCount: 0, skippedCount: 0, updatedKeys: [] });
  }

  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var sheet = getTextsSheet();
    var lastRow = sheet.getLastRow();
    if (lastRow < 1) {
      return jsonOut({ ok: false, error: 'تاب "' + TEXTS_TAB_NAME + '" فارغ.' });
    }

    var values = sheet.getRange(1, 1, lastRow, 2).getValues();
    var startIdx = (values.length > 0 && isTextsHeaderRow(values[0][0], values[0][1])) ? 1 : 0;

    // بناء فهرس للمفاتيح الموجودة فقط (قفل المفاتيح: ممنوع الإضافة أو الحذف)
    var rowByKey = {};
    for (var i = startIdx; i < values.length; i++) {
      var k = String(values[i][0] || '').trim();
      if (!k || rowByKey[k]) continue;
      rowByKey[k] = {
        rowNum: i + 1,
        currentValue: values[i][1] === null || values[i][1] === undefined ? '' : String(values[i][1])
      };
    }

    var updatedKeys = [];
    var skippedCount = 0;

    for (var c = 0; c < changes.length; c++) {
      var item = changes[c];
      if (!item || typeof item !== 'object') {
        skippedCount++;
        continue;
      }
      var reqKey = String(item.key || '').trim();
      if (!reqKey || !rowByKey[reqKey]) {
        // رفض أي مفتاح غير موجود أصلًا في التاب
        skippedCount++;
        continue;
      }
      var newVal = item.value === null || item.value === undefined ? '' : String(item.value);
      var target = rowByKey[reqKey];

      // حفظ الخلايا المتغيرة فقط (العمود B فقط، العمود A مقفل)
      if (newVal === target.currentValue) {
        skippedCount++;
        continue;
      }

      var cell = sheet.getRange(target.rowNum, 2);
      cell.setNumberFormat('@');
      cell.setValue(newVal);
      target.currentValue = newVal;
      updatedKeys.push(reqKey);
    }

    return jsonOut({
      ok: true,
      updatedCount: updatedKeys.length,
      skippedCount: skippedCount,
      updatedKeys: updatedKeys
    });
  } finally {
    lock.releaseLock();
  }
}

/* ==================== إدارة المستخدمين (قادة الفرع فقط) ==================== */

function requireBranchLeader(user) {
  return user && user.role === 'قادة الفرع';
}

function handleUsersList(user) {
  if (!requireBranchLeader(user)) {
    return jsonOut({ ok: false, error: 'هذا القسم متاح لقادة الفرع فقط.' });
  }
  var tabs = ensureAdminTabs();
  var users = readAllUsers(tabs.usersSheet).map(function (u) {
    return {
      username: u.username,
      name: u.name,
      role: u.role,
      committee: u.committee,
      active: u.active,
      locked: u.lockedUntil > Date.now(),
      createdAt: u.createdAt
    };
  });
  return jsonOut({ ok: true, users: users, committees: ALLOWED_COMMITTEES, roles: ALLOWED_ROLES });
}

function handleUsersCreate(user, body) {
  if (!requireBranchLeader(user)) {
    return jsonOut({ ok: false, error: 'هذا القسم متاح لقادة الفرع فقط.' });
  }

  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var username = normalizeUsername(body.username);
    var name = String(body.name || '').trim();
    var role = String(body.role || '').trim();
    var committee = String(body.committee || '').trim();
    var password = String(body.password || '');

    if (!isValidUsername(username)) {
      return jsonOut({ ok: false, error: 'اسم المستخدم غير صالح (3 إلى 32 حرفًا إنجليزيًا أو رقمًا).' });
    }
    if (!name || name.length < 2) {
      return jsonOut({ ok: false, error: 'يرجى إدخال اسم المستخدم للعرض.' });
    }
    if (ALLOWED_ROLES.indexOf(role) === -1) {
      return jsonOut({ ok: false, error: 'الدور الوظيفي غير صالح.' });
    }
    if (role === 'ليدر اللجنة' && ALLOWED_COMMITTEES.indexOf(committee) === -1) {
      return jsonOut({ ok: false, error: 'يرجى اختيار لجنة صحيحة لليدر اللجنة.' });
    }
    if (role !== 'ليدر اللجنة') {
      committee = (role === 'قادة الميديا') ? 'الميديا' : '';
    }
    if (password.length < 8) {
      return jsonOut({ ok: false, error: 'كلمة المرور يجب أن تكون 8 أحرف على الأقل.' });
    }

    var tabs = ensureAdminTabs();
    var existing = readAllUsers(tabs.usersSheet);
    for (var i = 0; i < existing.length; i++) {
      if (existing[i].username === username) {
        return jsonOut({ ok: false, error: 'اسم المستخدم مسجّل بالفعل.' });
      }
    }

    var salt = Utilities.getUuid().replace(/-/g, '') + randomHex(8);
    var pwHash = hashPassword(password, salt);
    var rowIdx = tabs.usersSheet.getLastRow() + 1;
    var rowRange = tabs.usersSheet.getRange(rowIdx, 1, 1, 10);
    rowRange.setNumberFormat('@');
    rowRange.setValues([[username, name, role, committee, 'true', salt, pwHash, '0', '0', new Date().toISOString()]]);

    return jsonOut({ ok: true });
  } finally {
    lock.releaseLock();
  }
}

function handleUsersToggle(user, body) {
  if (!requireBranchLeader(user)) {
    return jsonOut({ ok: false, error: 'هذا القسم متاح لقادة الفرع فقط.' });
  }
  var targetName = normalizeUsername(body.username);
  if (!targetName) return jsonOut({ ok: false, error: 'اسم المستخدم مطلوب.' });
  if (targetName === user.username) {
    return jsonOut({ ok: false, error: 'لا يمكن إيقاف حسابك الحالي.' });
  }

  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var tabs = ensureAdminTabs();
    var users = readAllUsers(tabs.usersSheet);
    for (var i = 0; i < users.length; i++) {
      if (users[i].username === targetName) {
        var nextActive = !users[i].active;
        tabs.usersSheet.getRange(users[i].rowNum, 5).setNumberFormat('@').setValue(nextActive ? 'true' : 'false');
        return jsonOut({ ok: true, active: nextActive });
      }
    }
    return jsonOut({ ok: false, error: 'المستخدم غير موجود.' });
  } finally {
    lock.releaseLock();
  }
}

function handleUsersResetPassword(user, body) {
  if (!requireBranchLeader(user)) {
    return jsonOut({ ok: false, error: 'هذا القسم متاح لقادة الفرع فقط.' });
  }
  var targetName = normalizeUsername(body.username);
  var newPw = String(body.password || '');
  if (!targetName) return jsonOut({ ok: false, error: 'اسم المستخدم مطلوب.' });
  if (newPw.length < 8) return jsonOut({ ok: false, error: 'كلمة المرور يجب أن تكون 8 أحرف على الأقل.' });

  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var tabs = ensureAdminTabs();
    var users = readAllUsers(tabs.usersSheet);
    for (var i = 0; i < users.length; i++) {
      if (users[i].username === targetName) {
        var salt = Utilities.getUuid().replace(/-/g, '') + randomHex(8);
        var pwHash = hashPassword(newPw, salt);
        tabs.usersSheet.getRange(users[i].rowNum, 6, 1, 4).setNumberFormat('@').setValues([[salt, pwHash, '0', '0']]);
        return jsonOut({ ok: true });
      }
    }
    return jsonOut({ ok: false, error: 'المستخدم غير موجود.' });
  } finally {
    lock.releaseLock();
  }
}

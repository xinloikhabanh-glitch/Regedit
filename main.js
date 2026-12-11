const { app, BrowserWindow, Menu, ipcMain, shell, dialog, Tray, globalShortcut } = require('electron');
const path = require('path');
const fs = require('fs');

const settings = require('./lib/settings');
const store = require('./lib/store');
const sys = require('./lib/system');
const cleaner = require('./lib/cleaner');
const startup = require('./lib/startup');
const power = require('./lib/power');
const advanced = require('./lib/advanced');
const gamesLib = require('./lib/games');
const { createWatcher } = require('./lib/watcher');

let win = null;
let tray = null;
let isQuitting = false;
const SILENT = process.argv.includes('--silent');

function createWindow() {
  win = new BrowserWindow({
    width: 900,
    height: 700,
    minWidth: 820,
    minHeight: 600,
    show: !SILENT,
    title: 'Mouse & Keyboard Optimizer',
    backgroundColor: '#0b0f1a',
    icon: path.join(__dirname, 'build', 'icon.ico'),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      preload: path.join(__dirname, 'preload.js')
    }
  });
  win.setMenuBarVisibility(false);
  win.loadFile(path.join(__dirname, 'app', 'index.html'));
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http://') || url.startsWith('https://')) shell.openExternal(url);
    return { action: 'deny' };
  });
  // Bam X khong thoat app: thu nho xuong khay he thong de chay nen (Thoat that su qua menu khay).
  win.on('close', (e) => { if (!isQuitting) { e.preventDefault(); win.hide(); } });
  win.on('closed', () => { win = null; });
  Menu.setApplicationMenu(null);
}

// --- khay he thong: mo nhanh / ap lai cau hinh gan nhat / bat-tat tu khoi dong / thoat ---
function createTray() {
  if (tray) return;
  tray = new Tray(path.join(__dirname, 'build', 'icon.ico'));
  tray.setToolTip('Mouse & Keyboard Optimizer');
  tray.on('click', () => { if (!win) return; win.isVisible() ? win.hide() : (win.show(), win.focus()); });
  rebuildTrayMenu();
}
function rebuildTrayMenu() {
  if (!tray) return;
  const auto = app.getLoginItemSettings().openAtLogin;
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Mở Mouse & Keyboard Optimizer', click: () => { if (win) { win.show(); win.focus(); } } },
    { label: 'Áp dụng lại cấu hình gần nhất', click: () => quickApplyLastApplied() },
    { label: 'Bật/tắt nhanh gia tốc chuột (Ctrl+Alt+M)', click: () => quickToggleAcceleration() },
    { type: 'separator' },
    {
      label: 'Tự khởi động cùng Windows', type: 'checkbox', checked: auto,
      click: (item) => {
        app.setLoginItemSettings({ openAtLogin: item.checked, args: item.checked ? ['--silent'] : [] });
        notifySettingsChanged();
      }
    },
    { type: 'separator' },
    { label: 'Thoát', click: async () => { isQuitting = true; try { await watcher.restoreNow(); } catch { /* bo qua */ } app.quit(); } }
  ]));
}
function notifySettingsChanged() { try { if (win) win.webContents.send('mko:settings-changed'); } catch { /* cua so co the chua san sang */ } }
function balloon(content) { try { if (tray) tray.displayBalloon({ title: 'Mouse & Keyboard Optimizer', content }); } catch { /* khong co tren may khong phai Windows */ } }

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => { if (win) { win.show(); if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(async () => {
    // Duoc Windows tu mo khi dang nhap (--silent, xem autostart:set ben duoi): ap lai dung cau
    // hinh ap dung lan gan nhat trong im lang, khong hien cua so, phong khi 1 chuong trinh khac
    // hoac Windows Update ghi de cai dat chuot/ban phim.
    if (SILENT) {
      try {
        const d = store.load();
        if (d.lastApplied) await settings.apply(settings.normalize(d.lastApplied));
      } catch { /* im lang bo qua, khong lam gian doan luc dang nhap Windows */ }
      // Co game can theo doi -> o lai chay nen (khay he thong) de tu doi cau hinh khi mo game
      const dd = store.load();
      if (!(dd.gamesEnabled && dd.games.length)) { app.quit(); return; }
    }
    createWindow();
    createTray();
    scheduleWatcher();
    if (!globalShortcut.register('CommandOrControl+Alt+M', quickToggleAcceleration)) {
      console.error('Khong dang ky duoc phim tat Ctrl+Alt+M (co the da bi app khac dung).');
    }
    app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
  });
}
app.on('before-quit', () => { isQuitting = true; });
app.on('will-quit', () => { globalShortcut.unregisterAll(); });
app.on('window-all-closed', () => { if (process.platform !== 'darwin' && !SILENT) app.quit(); });

/* ============ IPC: moi handler tra ve { ok:true, ... } hoac { ok:false, error } ============ */
const h = (ch, fn) => ipcMain.handle('mko:' + ch, async (_e, ...a) => {
  try { return { ok: true, ...(await fn(...a)) }; }
  catch (e) { return { ok: false, error: e.message }; }
});

const HISTORY_MAX = 10;
async function snapshot(label) {
  try {
    const cur = await settings.getCurrent();
    const d = store.load();
    const last = d.history[d.history.length - 1];
    if (last && JSON.stringify(last.settings) === JSON.stringify(cur)) return;
    d.history.push({ at: Date.now(), label, settings: cur });
    d.history = d.history.slice(-HISTORY_MAX);
    store.save(d);
  } catch { /* khong co snapshot thi van ap dung binh thuong */ }
}

/* ============ GAME TU DONG: nhan dien game dang chay -> doi profile / uu tien CPU, dong game -> tra lai ============ */
function findProfile(id) {
  const b = settings.BUILTIN_PROFILES.find((p) => p.id === id);
  if (b) return { name: b.name, settings: settings.normalize(b.settings) };
  const c = store.load().profiles[id];
  return c ? { name: c.name, settings: settings.normalize(c.settings) } : null;
}
function notifyGamesChanged() { try { if (win) win.webContents.send('mko:games-changed'); } catch { /* cua so chua san sang */ } }
const watcher = createWatcher({
  getGames: () => { const d = store.load(); return d.gamesEnabled ? d.games : []; },
  getProfile: findProfile,
  getCurrent: () => settings.getCurrent(),
  apply: (s) => settings.apply(settings.normalize(s)), // khong dung rememberLastApplied: cau hinh "chinh" cua ban khong bi doi
  setPriority: gamesLib.setPriority,
  notify: (msg) => { balloon(msg); notifySettingsChanged(); notifyGamesChanged(); }
});
let watchTimer = null;
async function watchTick() { try { await watcher.tick(await gamesLib.listProcesses()); notifyGamesChanged(); } catch { /* tasklist loi thi thu lai o nhip sau */ } }
function scheduleWatcher() {
  const d = store.load();
  const want = d.gamesEnabled && d.games.length > 0;
  if (want && !watchTimer) { watchTimer = setInterval(watchTick, 4000); watchTick(); }
  else if (!want) {
    if (watchTimer) { clearInterval(watchTimer); watchTimer = null; }
    watcher.tick([]).catch(() => {}); // khong con game nao de theo doi: tra lai cai dat neu dang trong phien choi
  }
}

// --- cai dat ---
h('getCurrent', async () => ({ settings: await settings.getCurrent() }));

function rememberLastApplied(s) {
  try { const d = store.load(); d.lastApplied = s; store.save(d); } catch { /* khong quan trong */ }
}

// --- bat/tat nhanh gia toc chuot qua phim tat global hoac menu khay (khong can mo cua so app) ---
async function quickToggleAcceleration() {
  try {
    const cur = await settings.getCurrent();
    const next = settings.normalize({ ...cur, disableAcceleration: !cur.disableAcceleration });
    await snapshot('Trước khi bật/tắt nhanh gia tốc chuột');
    await settings.apply(next);
    rememberLastApplied(next);
    notifySettingsChanged();
    balloon(next.disableAcceleration ? 'Đã TẮT gia tốc chuột (chuột chạy 1:1).' : 'Đã BẬT lại gia tốc chuột mặc định.');
  } catch (e) { balloon('Lỗi: ' + e.message); }
}

async function quickApplyLastApplied() {
  try {
    const d = store.load();
    if (!d.lastApplied) { balloon('Chưa có cấu hình nào được áp dụng trước đó.'); return; }
    const s = settings.normalize(d.lastApplied);
    await snapshot('Trước khi áp dụng lại từ khay hệ thống');
    await settings.apply(s);
    rememberLastApplied(s);
    notifySettingsChanged();
    balloon('Đã áp dụng lại cấu hình gần nhất.');
  } catch (e) { balloon('Lỗi: ' + e.message); }
}

h('apply', async (raw) => {
  const s = settings.normalize(raw);
  await snapshot('Trước khi áp dụng');
  const r = await settings.apply(s);
  rememberLastApplied(s);
  return r;
});

h('restoreDefaults', async () => {
  await snapshot('Trước khi khôi phục mặc định');
  const r = await settings.apply({ ...settings.DEFAULTS });
  rememberLastApplied({ ...settings.DEFAULTS });
  return r;
});

h('undo', async () => {
  const d = store.load();
  const last = d.history.pop();
  if (!last) throw new Error('Chưa có bản sao lưu nào để hoàn tác.');
  const s = settings.normalize(last.settings);
  await settings.apply(s);
  store.save(d);
  rememberLastApplied(s);
  return { settings: await settings.getCurrent() };
});

h('history', async () => {
  const d = store.load();
  const last = d.history[d.history.length - 1];
  return { count: d.history.length, last: last ? last.at : null };
});

// --- profile ---
h('profiles:list', async () => {
  const d = store.load();
  const custom = Object.entries(d.profiles).map(([id, p]) => ({ id, name: p.name, settings: settings.normalize(p.settings), builtin: false }));
  return { profiles: [...settings.BUILTIN_PROFILES.map((p) => ({ ...p, builtin: true })), ...custom] };
});

function saveCustom(name, s) {
  name = String(name || '').trim().slice(0, 40);
  if (!name) throw new Error('Hãy nhập tên profile.');
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const id = 'u_' + (slug || Date.now().toString(36));
  const d = store.load();
  d.profiles[id] = { name, settings: settings.normalize(s) };
  store.save(d);
  return { id, name };
}
h('profiles:save', async (name, s) => saveCustom(name, s));

h('profiles:remove', async (id) => {
  const d = store.load();
  if (!String(id).startsWith('u_') || !d.profiles[id]) throw new Error('Không xoá được profile này.');
  delete d.profiles[id];
  store.save(d);
  return {};
});

h('profiles:export', async (name, s) => {
  const r = await dialog.showSaveDialog(win, {
    defaultPath: `${String(name || 'profile').replace(/[^\w\- ]+/g, '_')}.mko.json`,
    filters: [{ name: 'MKO profile', extensions: ['json'] }]
  });
  if (r.canceled || !r.filePath) return { canceled: true };
  fs.writeFileSync(r.filePath, JSON.stringify({ mko: 1, name, settings: settings.normalize(s) }, null, 2), 'utf8');
  return { path: r.filePath };
});

h('profiles:import', async () => {
  const r = await dialog.showOpenDialog(win, { properties: ['openFile'], filters: [{ name: 'MKO profile', extensions: ['json'] }] });
  if (r.canceled || !r.filePaths[0]) return { canceled: true };
  const f = r.filePaths[0];
  if (fs.statSync(f).size > 100 * 1024) throw new Error('File quá lớn, không phải profile hợp lệ.');
  const j = JSON.parse(fs.readFileSync(f, 'utf8'));
  if (!j || typeof j.settings !== 'object') throw new Error('File không phải profile của app này.');
  return saveCustom(j.name || path.basename(f, '.json'), j.settings);
});

// --- he thong ---
h('sys:info', async () => ({ info: sys.info() }));
h('sys:stats', async () => ({ stats: sys.stats() }));

// --- don dep ---
h('clean:scan', async () => ({ items: await cleaner.scan() }));
h('clean:run', async (ids) => cleaner.run(Array.isArray(ids) ? ids.map(String) : []));

// --- khoi dong ---
h('startup:list', async () => startup.list());
h('startup:toggle', async (name, enabled) => startup.toggle(name, !!enabled));

// --- nguon ---
h('power:list', async () => power.list());
h('power:set', async (guid) => power.set(guid));
h('power:ultimate', async () => power.addUltimate());

// --- tu khoi dong cung Windows (chinh app nay, de ap lai cau hinh gan nhat moi lan dang nhap) ---
h('autostart:get', async () => ({ enabled: app.getLoginItemSettings().openAtLogin }));
h('autostart:set', async (enabled) => {
  app.setLoginItemSettings({ openAtLogin: !!enabled, args: enabled ? ['--silent'] : [] });
  rebuildTrayMenu();
  return { enabled: !!enabled };
});

// --- nang cao (can Admin): buffer driver chuot/ban phim + tat Nagle's Algorithm ---
h('advanced:get', async () => {
  const [buffers, network] = await Promise.all([advanced.getBufferSizes(), advanced.getNetworkTweak()]);
  return { buffers, network };
});
h('advanced:setBuffers', async (mouse, keyboard) => ({ buffers: await advanced.setBufferSizes(mouse, keyboard) }));
h('advanced:setNetwork', async (enabled) => ({ network: (await advanced.setNetworkTweak(enabled)).enabled }));

// --- game tu dong ---
const newGameId = () => 'g_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
function gameView(d) { const act = new Set(watcher.activeIds()); return d.games.map((g) => ({ ...g, running: act.has(g.id) })); }
function addGameFromPath(p) {
  const v = gamesLib.validateExe(p);
  const d = store.load();
  const dup = d.games.find((g) => g.exe === v.exe);
  if (dup) throw new Error(`"${dup.name}" đã có trong danh sách.`);
  const g = { id: newGameId(), name: v.name, exe: v.exe, path: v.path, profileId: 'fps', priority: 'none', fsoOff: false };
  d.games.push(g); store.save(d); scheduleWatcher();
  return { game: g };
}
h('games:list', async () => { const d = store.load(); return { enabled: d.gamesEnabled, games: gameView(d) }; });
h('games:setEnabled', async (on) => { const d = store.load(); d.gamesEnabled = !!on; store.save(d); scheduleWatcher(); return { enabled: d.gamesEnabled }; });
h('games:running', async () => ({ apps: await gamesLib.running() }));
h('games:addPath', async (p) => addGameFromPath(p));
h('games:pick', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'Chọn file .exe của game', properties: ['openFile'], filters: [{ name: 'Ứng dụng', extensions: ['exe'] }] });
  if (r.canceled || !r.filePaths[0]) return { canceled: true };
  return addGameFromPath(r.filePaths[0]);
});
h('games:update', async (id, patch) => {
  patch = patch && typeof patch === 'object' ? patch : {};
  const d = store.load();
  const g = d.games.find((x) => x.id === id);
  if (!g) throw new Error('Không tìm thấy game này.');
  if ('profileId' in patch) {
    if (patch.profileId !== null && !findProfile(String(patch.profileId))) throw new Error('Profile không tồn tại.');
    g.profileId = patch.profileId === null ? null : String(patch.profileId);
  }
  if ('priority' in patch) {
    if (!gamesLib.PRIORITIES.includes(patch.priority)) throw new Error('Mức ưu tiên không hợp lệ.');
    g.priority = patch.priority;
  }
  if ('fsoOff' in patch) {
    const want = patch.fsoOff === true;
    await gamesLib.setFso(g.path, want); // loi (vd. khong ghi duoc registry) se bao ra, khong luu trang thai sai
    g.fsoOff = want;
  }
  store.save(d); scheduleWatcher();
  return { game: g };
});
h('games:remove', async (id) => {
  const d = store.load();
  const g = d.games.find((x) => x.id === id);
  if (!g) throw new Error('Không tìm thấy game này.');
  if (g.fsoOff) { try { await gamesLib.setFso(g.path, false); } catch { /* bo qua: chi la co tuong thich */ } }
  d.games = d.games.filter((x) => x.id !== id); store.save(d); scheduleWatcher();
  return {};
});

// --- sao luu / khoi phuc toan bo du lieu app (profile + lich su + cau hinh ap dung gan nhat) ---
h('backup:export', async () => {
  const d = store.load();
  const r = await dialog.showSaveDialog(win, {
    title: 'Sao lưu toàn bộ dữ liệu app',
    defaultPath: `mko-backup-${new Date().toISOString().slice(0, 10)}.json`,
    filters: [{ name: 'MKO backup', extensions: ['json'] }]
  });
  if (r.canceled || !r.filePath) return { canceled: true };
  fs.writeFileSync(r.filePath, JSON.stringify({ mkoBackup: 1, ...d }, null, 2), 'utf8');
  return { path: r.filePath };
});

h('backup:import', async () => {
  const r = await dialog.showOpenDialog(win, { properties: ['openFile'], filters: [{ name: 'MKO backup', extensions: ['json'] }] });
  if (r.canceled || !r.filePaths[0]) return { canceled: true };
  const f = r.filePaths[0];
  if (fs.statSync(f).size > 2 * 1024 * 1024) throw new Error('File quá lớn, không phải bản sao lưu hợp lệ.');
  const j = JSON.parse(fs.readFileSync(f, 'utf8'));
  if (!j || j.mkoBackup !== 1) throw new Error('File không phải bản sao lưu của app này.');
  store.save({
    profiles: j.profiles && typeof j.profiles === 'object' ? j.profiles : {},
    history: Array.isArray(j.history) ? j.history : [],
    lastApplied: j.lastApplied && typeof j.lastApplied === 'object' ? j.lastApplied : null,
    games: Array.isArray(j.games) ? j.games.filter((g) => g && typeof g.id === 'string' && typeof g.exe === 'string' && typeof g.path === 'string') : [],
    gamesEnabled: j.gamesEnabled !== false
  });
  scheduleWatcher();
  return {};
});

// --- bao cao chan doan: gop cai dat + thong tin may + khoi dong + power plan thanh 1 file .txt ---
function fmtBytesText(b) {
  return b < 1024 ? b + ' B' : b < 1048576 ? (b / 1024).toFixed(1) + ' KB' : b < 1073741824 ? (b / 1048576).toFixed(1) + ' MB' : (b / 1073741824).toFixed(2) + ' GB';
}
h('report:export', async () => {
  const [cur, info, startupList, powerList] = await Promise.all([
    settings.getCurrent(),
    Promise.resolve(sys.info()),
    startup.list().catch((e) => ({ items: [], error: e.message })),
    power.list().catch((e) => ({ schemes: [], error: e.message }))
  ]);
  const lines = [];
  lines.push('BÁO CÁO CHẨN ĐOÁN — Mouse & Keyboard Optimizer');
  lines.push('Tạo lúc: ' + new Date().toLocaleString('vi-VN'));
  lines.push('');
  lines.push('== Hệ thống ==');
  lines.push(`CPU: ${info.cpu}`);
  lines.push(`Số luồng: ${info.cores}`);
  lines.push(`RAM: ${fmtBytesText(info.memTotal)}`);
  lines.push(`Hệ điều hành: ${info.os} (${info.arch})`);
  lines.push('');
  lines.push('== Cài đặt chuột & bàn phím hiện tại ==');
  lines.push(`Tắt gia tốc chuột: ${cur.disableAcceleration ? 'Có' : 'Không'}`);
  lines.push(`Tốc độ con trỏ: ${cur.sensitivity}/20`);
  lines.push(`Độ trễ tooltip: ${cur.hoverTime} ms`);
  lines.push(`Tốc độ double-click: ${cur.doubleClick} ms`);
  lines.push(`Số dòng cuộn: ${cur.wheelLines}`);
  lines.push(`Độ trễ lặp phím: ${cur.kbDelay} | Tốc độ lặp phím: ${cur.kbSpeed}`);
  lines.push(`Độ trễ mở menu: ${cur.menuDelay} ms`);
  lines.push(`Tắt popup Accessibility: ${cur.noAccessibilityPopups ? 'Có' : 'Không'}`);
  lines.push(`Game Mode: ${cur.gameMode ? 'Bật' : 'Tắt'} | Game DVR: ${cur.disableGameDVR ? 'Đã tắt' : 'Đang bật'}`);
  lines.push(`Trong suốt: ${cur.disableTransparency ? 'Đã tắt' : 'Đang bật'} | Hiệu ứng động: ${cur.disableAnimations ? 'Đã tắt' : 'Đang bật'}`);
  lines.push('');
  lines.push('== Chế độ nguồn (Power plan) ==');
  if (powerList.schemes && powerList.schemes.length) {
    powerList.schemes.forEach((s) => lines.push(`${s.active ? '→ ' : '  '}${s.name}${s.active ? ' (đang dùng)' : ''}`));
  } else lines.push('(không đọc được: ' + (powerList.error || '?') + ')');
  lines.push('');
  lines.push('== Ứng dụng khởi động cùng Windows ==');
  if (startupList.items && startupList.items.length) {
    startupList.items.forEach((it) => lines.push(`[${it.enabled ? 'Bật' : 'Tắt'}] ${it.name} (${it.scope === 'HKLM' ? 'mọi người dùng' : 'tài khoản của bạn'})`));
  } else if (startupList.items) lines.push('(không có mục nào)');
  else lines.push('(không đọc được: ' + (startupList.error || '?') + ')');

  const text = lines.join('\r\n');
  const r = await dialog.showSaveDialog(win, {
    title: 'Lưu báo cáo chẩn đoán',
    defaultPath: `mko-bao-cao-${new Date().toISOString().slice(0, 10)}.txt`,
    filters: [{ name: 'Text file', extensions: ['txt'] }]
  });
  if (r.canceled || !r.filePath) return { canceled: true };
  fs.writeFileSync(r.filePath, '﻿' + text, 'utf8');
  return { path: r.filePath };
});

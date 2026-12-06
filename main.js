const { app, BrowserWindow, Menu, ipcMain, shell, dialog } = require('electron');
const path = require('path');
const fs = require('fs');

const settings = require('./lib/settings');
const store = require('./lib/store');
const sys = require('./lib/system');
const cleaner = require('./lib/cleaner');
const startup = require('./lib/startup');
const power = require('./lib/power');

let win = null;

function createWindow() {
  win = new BrowserWindow({
    width: 900,
    height: 700,
    minWidth: 820,
    minHeight: 600,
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
  win.on('closed', () => { win = null; });
  Menu.setApplicationMenu(null);
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(() => {
    createWindow();
    app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
  });
}
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });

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

// --- cai dat ---
h('getCurrent', async () => ({ settings: await settings.getCurrent() }));

h('apply', async (raw) => {
  const s = settings.normalize(raw);
  await snapshot('Trước khi áp dụng');
  return settings.apply(s);
});

h('restoreDefaults', async () => {
  await snapshot('Trước khi khôi phục mặc định');
  return settings.apply({ ...settings.DEFAULTS });
});

h('undo', async () => {
  const d = store.load();
  const last = d.history.pop();
  if (!last) throw new Error('Chưa có bản sao lưu nào để hoàn tác.');
  await settings.apply(settings.normalize(last.settings));
  store.save(d);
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

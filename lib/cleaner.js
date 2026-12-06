// Don dep: CHI cac thu muc trong danh sach trang (whitelist) duoi day, renderer chi gui id.
// Chi xoa file cu hon 1 gio (tranh dung file app dang dung), bo qua file bi khoa.
const fs = require('fs');
const os = require('os');
const path = require('path');

const MIN_AGE_MS = 60 * 60 * 1000;

function targets() {
  const local = process.env.LOCALAPPDATA || '';
  const j = (...p) => (local ? path.join(local, ...p) : null);
  return {
    temp:   { label: 'File tạm của người dùng (%TEMP%)', dirs: [os.tmpdir()] },
    d3d:    { label: 'Shader cache DirectX', note: 'Game sẽ build lại cache ở lần chạy đầu, có thể giật nhẹ 1 lần', dirs: [j('D3DSCache')] },
    nvidia: { label: 'Shader cache NVIDIA (DXCache / GLCache)', note: 'Game sẽ build lại cache ở lần chạy đầu, có thể giật nhẹ 1 lần', dirs: [j('NVIDIA', 'DXCache'), j('NVIDIA', 'GLCache')] },
    dumps:  { label: 'File báo lỗi (CrashDumps)', dirs: [j('CrashDumps')] }
  };
}

function safeDirs(t) {
  return t.dirs.filter((d) => d && path.isAbsolute(d) && path.parse(d).root !== d && path.resolve(d).split(path.sep).filter(Boolean).length >= 2);
}

async function walk(dir, files, dirs) {
  let ents;
  try { ents = await fs.promises.readdir(dir, { withFileTypes: true }); } catch { return; }
  for (const e of ents) {
    const p = path.join(dir, e.name);
    if (e.isSymbolicLink()) continue;
    if (e.isDirectory()) { dirs.push(p); await walk(p, files, dirs); }
    else if (e.isFile()) {
      try {
        const st = await fs.promises.stat(p);
        if (Date.now() - st.mtimeMs >= MIN_AGE_MS) files.push({ p, size: st.size });
      } catch {}
    }
  }
}

async function collect(id) {
  const t = targets()[id];
  const files = [], dirs = [];
  if (t) for (const d of safeDirs(t)) await walk(d, files, dirs);
  return { files, dirs };
}

async function scan() {
  const out = [];
  for (const [id, t] of Object.entries(targets())) {
    const { files } = await collect(id);
    out.push({ id, label: t.label, note: t.note || '', files: files.length, bytes: files.reduce((a, f) => a + f.size, 0) });
  }
  return out;
}

async function run(ids) {
  const all = targets();
  let freed = 0, removed = 0, skipped = 0;
  for (const id of [...new Set(ids)].filter((i) => all[i])) {
    const { files, dirs } = await collect(id);
    for (const f of files) {
      try { await fs.promises.unlink(f.p); freed += f.size; removed++; } catch { skipped++; }
    }
    for (const d of dirs.reverse()) { try { await fs.promises.rmdir(d); } catch {} }
  }
  return { freed, removed, skipped };
}

module.exports = { scan, run };

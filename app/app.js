(() => {
'use strict';
const api = window.mko;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

/* ---------- tien ich ---------- */
const fmtBytes = (b) => b < 1024 ? b + ' B' : b < 1048576 ? (b / 1024).toFixed(1) + ' KB' : b < 1073741824 ? (b / 1048576).toFixed(1) + ' MB' : (b / 1073741824).toFixed(2) + ' GB';
const fmtUp = (s) => { const d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60); return (d ? d + ' ngày ' : '') + h + ' giờ ' + m + ' phút'; };
const MULT = [0.03125, 0.0625, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1, 1.25, 1.5, 1.75, 2, 2.25, 2.5, 2.75, 3, 3.25, 3.5];
const FMT = {
  sensitivity: (v) => `${v}/20 (x${MULT[v - 1]})`,
  hoverTime: (v) => v + ' ms',
  doubleClick: (v) => v + ' ms',
  wheelLines: (v) => v + ' dòng',
  kbDelay: (v) => (250 + v * 250) + ' ms',
  kbSpeed: (v) => '≈ ' + (2.5 + v * 27.5 / 31).toFixed(1) + ' ký tự/giây',
  menuDelay: (v) => v + ' ms'
};

let statusTimer;
function setStatus(t, cls) {
  const e = $('#status'); e.textContent = t || ''; e.className = cls || '';
  clearTimeout(statusTimer);
  if (cls === 'ok') statusTimer = setTimeout(() => { if (e.textContent === t) e.textContent = ''; }, 8000);
}
let working = false;
async function guard(fn) {
  if (working) return;
  working = true; document.body.classList.add('busy');
  try { return await fn(); }
  catch (e) { setStatus('Lỗi: ' + e.message, 'err'); }
  finally { working = false; document.body.classList.remove('busy'); refreshUndo(); }
}

/* ---------- form <-> settings ---------- */
function readForm() {
  const o = {};
  $$('[data-k]').forEach((el) => { o[el.dataset.k] = el.type === 'checkbox' ? el.checked : Number(el.value); });
  return o;
}
function labels() {
  $$('input[type=range][data-k]').forEach((el) => { const f = FMT[el.dataset.k]; el.parentElement.querySelector('.val').textContent = f ? f(Number(el.value)) : el.value; });
  const sens = Number($('[data-k=sensitivity]').value), noAccel = $('[data-k=disableAcceleration]').checked;
  $('#sensWarn').textContent = sens !== 10 && noAccel ? 'Khác mức 10 (6/11) có thể làm game bỏ qua hoặc nhân đôi pixel — khi chơi game nên để 10 và chỉnh DPI trên chuột.' : '';
}
let baseline = '';
function markDirty() { $('#dirty').hidden = JSON.stringify(readForm()) === baseline; }
function fillForm(s, makeBaseline) {
  $$('[data-k]').forEach((el) => { const v = s[el.dataset.k]; if (v === undefined) return; if (el.type === 'checkbox') el.checked = !!v; else el.value = v; });
  labels();
  if (makeBaseline) baseline = JSON.stringify(readForm());
  markDirty();
}
$$('[data-k]').forEach((el) => el.addEventListener('input', () => { labels(); markDirty(); }));

/* ---------- diem toi uu ---------- */
const CHECKS = [
  ['Tắt gia tốc chuột', (s) => s.disableAcceleration],
  ['Tốc độ con trỏ 6/11 (chuẩn 1:1)', (s) => s.sensitivity === 10],
  ['Độ trễ lặp phím thấp nhất', (s) => s.kbDelay === 0],
  ['Tốc độ lặp phím tối đa', (s) => s.kbSpeed === 31],
  ['Tooltip & menu phản hồi nhanh', (s) => s.hoverTime <= 150 && s.menuDelay <= 50],
  ['Tắt popup Sticky/Filter/Toggle Keys', (s) => s.noAccessibilityPopups],
  ['Bật Game Mode', (s) => s.gameMode],
  ['Tắt Game DVR (quay nền)', (s) => s.disableGameDVR]
];
let applied = null; // cai dat thuc te dang ap dung tren Windows
function renderScore() {
  if (!applied) return;
  const res = CHECKS.map(([t, f]) => [t, !!f(applied)]);
  $('#score').textContent = Math.round(res.filter((r) => r[1]).length / res.length * 100);
  $('#checks').innerHTML = '';
  res.forEach(([t, ok]) => { const li = document.createElement('li'); li.className = ok ? 'y' : 'n'; li.textContent = t; $('#checks').appendChild(li); });
}

async function reload() {
  const r = await api.getCurrent();
  if (!r.ok) { setStatus('Không đọc được cài đặt hiện tại: ' + r.error, 'err'); return false; }
  applied = r.settings; fillForm(r.settings, true); renderScore(); return true;
}

/* ---------- ap dung / hoan tac / mac dinh ---------- */
async function refreshUndo() {
  const h = await api.history();
  const b = $('#bUndo'); b.disabled = !(h.ok && h.count > 0);
  b.title = h.ok && h.last ? `Quay về cài đặt trước lúc ${new Date(h.last).toLocaleString('vi-VN')}` : 'Chưa có bản sao lưu';
}
function doneMsg(r, okText) {
  if (r.fail && r.fail.length) setStatus(`${okText} (một vài mục sẽ có hiệu lực sau khi đăng nhập lại Windows)`, 'warn');
  else setStatus(okText, 'ok');
}
$('#bApply').addEventListener('click', () => guard(async () => {
  setStatus('Đang áp dụng…', 'warn');
  const r = await api.apply(readForm());
  if (!r.ok) return setStatus('Lỗi khi áp dụng: ' + r.error, 'err');
  await reload(); doneMsg(r, 'Đã áp dụng — có hiệu lực ngay. Có thể bấm Hoàn tác để quay lại.');
}));
$('#bRestore').addEventListener('click', () => guard(async () => {
  setStatus('Đang khôi phục mặc định…', 'warn');
  const r = await api.restoreDefaults();
  if (!r.ok) return setStatus('Lỗi: ' + r.error, 'err');
  await reload(); doneMsg(r, 'Đã khôi phục về mặc định Windows.');
}));
$('#bUndo').addEventListener('click', () => guard(async () => {
  const r = await api.undo();
  if (!r.ok) return setStatus('Lỗi: ' + r.error, 'err');
  applied = r.settings; fillForm(r.settings, true); renderScore(); setStatus('Đã hoàn tác về lần cài đặt trước.', 'ok');
}));
$('#bBoost').addEventListener('click', () => guard(async () => {
  const p = (profiles.find((x) => x.id === 'fps') || {}).settings;
  if (!p) return;
  const r = await api.apply(p);
  if (!r.ok) return setStatus('Lỗi: ' + r.error, 'err');
  await reload(); doneMsg(r, 'Đã áp dụng bộ đề xuất cho game (profile FPS).');
}));

/* ---------- profile ---------- */
let profiles = [];
async function loadProfiles(selectId) {
  const r = await api.profiles.list();
  if (!r.ok) return;
  profiles = r.profiles;
  const sel = $('#pSel'); sel.innerHTML = '';
  profiles.forEach((p) => { const o = document.createElement('option'); o.value = p.id; o.textContent = (p.builtin ? '' : '★ ') + p.name; sel.appendChild(o); });
  if (selectId) sel.value = selectId;
}
$('#pLoad').addEventListener('click', () => {
  const p = profiles.find((x) => x.id === $('#pSel').value);
  if (p) { fillForm(p.settings, false); setStatus(`Đã nạp "${p.name}" vào form — bấm "Áp dụng ngay" để thực sự đổi.`, 'warn'); }
});
$('#pSave').addEventListener('click', () => guard(async () => {
  const r = await api.profiles.save($('#pName').value, readForm());
  if (!r.ok) return setStatus('Lỗi: ' + r.error, 'err');
  $('#pName').value = ''; await loadProfiles(r.id); setStatus(`Đã lưu profile "${r.name}".`, 'ok');
}));
$('#pDel').addEventListener('click', () => guard(async () => {
  const r = await api.profiles.remove($('#pSel').value);
  if (!r.ok) return setStatus('Chỉ xoá được profile do bạn tạo (có dấu ★).', 'err');
  await loadProfiles(); setStatus('Đã xoá profile.', 'ok');
}));
$('#pExp').addEventListener('click', () => guard(async () => {
  const p = profiles.find((x) => x.id === $('#pSel').value);
  const r = await api.profiles.export(p ? p.name : 'profile', readForm());
  if (!r.ok) return setStatus('Lỗi: ' + r.error, 'err');
  if (!r.canceled) setStatus('Đã xuất cài đặt hiện tại ra file.', 'ok');
}));
$('#pImp').addEventListener('click', () => guard(async () => {
  const r = await api.profiles.import();
  if (!r.ok) return setStatus('Lỗi: ' + r.error, 'err');
  if (!r.canceled) { await loadProfiles(r.id); setStatus(`Đã nhập profile "${r.name}".`, 'ok'); }
}));

/* ---------- power plan ---------- */
function renderPower(r) {
  if (!r.ok) { $('#wSel').innerHTML = ''; setStatus('Không đọc được power plan: ' + r.error, 'err'); return; }
  const sel = $('#wSel'); sel.innerHTML = '';
  r.schemes.forEach((s) => { const o = document.createElement('option'); o.value = s.guid; o.textContent = s.name + (s.active ? '  (đang dùng)' : ''); if (s.active) o.selected = true; sel.appendChild(o); });
}
$('#wSet').addEventListener('click', () => guard(async () => {
  const r = await api.power.set($('#wSel').value); renderPower(r); if (r.ok) setStatus('Đã đổi chế độ nguồn.', 'ok');
}));
$('#wUlt').addEventListener('click', () => guard(async () => {
  const r = await api.power.ultimate(); renderPower(r);
  if (r.ok) setStatus('Đã thêm Ultimate Performance vào danh sách — chọn rồi bấm Kích hoạt.', 'ok');
}));

/* ---------- don dep ---------- */
async function scanClean() {
  $('#cleanList').textContent = 'Đang quét…'; $('#cRun').disabled = true;
  const r = await api.clean.scan();
  const box = $('#cleanList'); box.innerHTML = '';
  if (!r.ok) { box.textContent = 'Lỗi: ' + r.error; return; }
  r.items.forEach((it) => {
    const row = document.createElement('label'); row.className = 'item';
    const cb = document.createElement('input'); cb.type = 'checkbox'; cb.dataset.id = it.id; cb.checked = it.id === 'temp'; cb.disabled = it.files === 0;
    const nm = document.createElement('div'); nm.className = 'name';
    const b = document.createElement('b'); b.textContent = it.label;
    const sm = document.createElement('small'); sm.textContent = it.note || `${it.files} file có thể dọn`;
    nm.append(b, sm);
    const sz = document.createElement('span'); sz.className = 'size'; sz.textContent = fmtBytes(it.bytes);
    row.append(cb, nm, sz); box.appendChild(row);
    cb.addEventListener('change', syncCleanBtn);
  });
  syncCleanBtn();
}
function syncCleanBtn() { $('#cRun').disabled = !$$('#cleanList input:checked').length; }
$('#cScan').addEventListener('click', () => guard(scanClean));
$('#cRun').addEventListener('click', () => guard(async () => {
  const ids = $$('#cleanList input:checked').map((x) => x.dataset.id);
  setStatus('Đang dọn…', 'warn');
  const r = await api.clean.run(ids);
  if (!r.ok) return setStatus('Lỗi: ' + r.error, 'err');
  await scanClean();
  setStatus(`Đã dọn ${fmtBytes(r.freed)} (${r.removed} file${r.skipped ? `, bỏ qua ${r.skipped} file đang được dùng` : ''}).`, 'ok');
}));

/* ---------- khoi dong ---------- */
async function loadStartup() {
  const box = $('#startList'); box.textContent = 'Đang đọc…';
  const r = await api.startup.list(); box.innerHTML = '';
  if (!r.ok) { box.textContent = 'Lỗi: ' + r.error; return; }
  if (!r.items.length) { box.textContent = 'Không có ứng dụng nào trong mục khởi động (Run).'; return; }
  r.items.forEach((it) => {
    const row = document.createElement('label'); row.className = 'item';
    const nm = document.createElement('div'); nm.className = 'name';
    const b = document.createElement('b'); b.textContent = it.name;
    const sm = document.createElement('small'); sm.textContent = it.cmd; sm.title = it.cmd;
    nm.append(b, sm);
    const bd = document.createElement('span'); bd.className = 'badge'; bd.textContent = it.scope === 'HKLM' ? 'Mọi người dùng' : 'Của bạn';
    const cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = it.enabled;
    cb.addEventListener('change', () => guard(async () => {
      const t = await api.startup.toggle(it.name, cb.checked);
      if (!t.ok) { cb.checked = !cb.checked; return setStatus('Lỗi: ' + t.error, 'err'); }
      setStatus(`${cb.checked ? 'Bật' : 'Tắt'} khởi động cùng Windows: ${it.name}`, 'ok');
    }));
    row.append(nm, bd, cb); box.appendChild(row);
  });
}
$('#sRefresh').addEventListener('click', () => guard(loadStartup));

/* ---------- kiem tra: polling rate + CPS ---------- */
(() => {
  const pad = $('#pollPad'), stamps = []; let peak = 0, raf = 0;
  const ev = 'onpointerrawupdate' in window ? 'pointerrawupdate' : 'pointermove';
  pad.addEventListener(ev, (e) => {
    const list = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
    (list.length ? list : [e]).forEach((x) => stamps.push(x.timeStamp));
    const now = e.timeStamp; while (stamps.length && now - stamps[0] > 1000) stamps.shift();
    if (!raf) raf = requestAnimationFrame(() => { raf = 0; $('#hzNow').textContent = stamps.length; if (stamps.length > peak) { peak = stamps.length; $('#hzPeak').textContent = peak; } });
  });
  pad.addEventListener('pointerleave', () => { stamps.length = 0; $('#hzNow').textContent = 0; });
  $('#hzReset').addEventListener('click', () => { peak = 0; stamps.length = 0; $('#hzNow').textContent = 0; $('#hzPeak').textContent = 0; });

  const cp = $('#cpsPad'); let n = 0, t0 = 0, timer = 0; const DUR = 5000;
  function stop() { clearInterval(timer); timer = 0; t0 = 0; cp.textContent = `Xong! ${n} click — bấm để thử lại`; }
  cp.addEventListener('pointerdown', () => {
    if (!timer) { n = 0; t0 = performance.now(); cp.textContent = 'Bấm đi!'; timer = setInterval(() => { const left = Math.max(0, DUR - (performance.now() - t0)); $('#cpsLeft').textContent = (left / 1000).toFixed(1); if (left <= 0) stop(); }, 50); }
    n++; const el = Math.max(0.2, (performance.now() - t0) / 1000);
    $('#cpsCount').textContent = n; $('#cpsVal').textContent = (n / Math.min(el, DUR / 1000)).toFixed(1);
  });
})();

/* ---------- tong quan: he thong live ---------- */
let sysTimer = 0;
async function pollSys() {
  const r = await api.sys.stats(); if (!r.ok) return;
  const s = r.stats, mp = Math.round(s.memUsed / s.memTotal * 100);
  $('#bCpu').style.width = s.cpu + '%'; $('#tCpu').textContent = s.cpu + '%';
  $('#bRam').style.width = mp + '%'; $('#tRam').textContent = `${fmtBytes(s.memUsed)} (${mp}%)`;
  $('#tUp').textContent = 'Máy đã bật: ' + fmtUp(s.uptime);
}
function startSys() { if (!sysTimer) { pollSys(); sysTimer = setInterval(pollSys, 2000); } }
function stopSys() { clearInterval(sysTimer); sysTimer = 0; }

/* ---------- tu khoi dong cung Windows + bao cao chan doan ---------- */
(async () => {
  const r = await api.autostart.get();
  if (r.ok) $('#cAutostart').checked = r.enabled;
})();
$('#cAutostart').addEventListener('change', () => guard(async () => {
  const want = $('#cAutostart').checked;
  const r = await api.autostart.set(want);
  if (!r.ok) { $('#cAutostart').checked = !want; return setStatus('Lỗi: ' + r.error, 'err'); }
  setStatus(want ? 'Đã bật tự động áp dụng lại cấu hình mỗi khi khởi động Windows.' : 'Đã tắt tự động áp dụng lại.', 'ok');
}));
$('#bReport').addEventListener('click', () => guard(async () => {
  setStatus('Đang tạo báo cáo…', 'warn');
  const r = await api.report.export();
  if (!r.ok) return setStatus('Lỗi: ' + r.error, 'err');
  if (!r.canceled) setStatus('Đã lưu báo cáo: ' + r.path, 'ok');
}));
$('#bBackupExport').addEventListener('click', () => guard(async () => {
  setStatus('Đang sao lưu…', 'warn');
  const r = await api.backup.export();
  if (!r.ok) return setStatus('Lỗi: ' + r.error, 'err');
  if (!r.canceled) setStatus('Đã sao lưu: ' + r.path, 'ok');
}));
$('#bBackupImport').addEventListener('click', () => guard(async () => {
  if (!confirm('Khôi phục sẽ GHI ĐÈ toàn bộ profile và lịch sử hiện tại bằng nội dung trong file sao lưu. Tiếp tục?')) return;
  setStatus('Đang khôi phục…', 'warn');
  const r = await api.backup.import();
  if (!r.ok) return setStatus('Lỗi: ' + r.error, 'err');
  if (r.canceled) return;
  await loadProfiles();
  await reload();
  setStatus('Đã khôi phục xong.', 'ok');
}));
// Form duoc dong bo lai neu cai dat bi doi tu ngoai man hinh chinh (phim tat global / menu khay).
if (api.onSettingsChanged) api.onSettingsChanged(() => { if (!working) reload(); });

/* ---------- nang cao: buffer input + tat Nagle (can Admin) ---------- */
function syncAdvLabels() {
  $('#advMouseBufVal').textContent = $('#advMouseBuf').value;
  $('#advKbBufVal').textContent = $('#advKbBuf').value;
}
$('#advMouseBuf').addEventListener('input', syncAdvLabels);
$('#advKbBuf').addEventListener('input', syncAdvLabels);
async function loadAdvanced() {
  const r = await api.advanced.get();
  if (!r.ok) { setStatus('Lỗi đọc cấu hình nâng cao: ' + r.error, 'err'); return; }
  $('#advMouseBuf').value = r.buffers.mouse;
  $('#advKbBuf').value = r.buffers.keyboard;
  syncAdvLabels();
  $('#cNetworkTweak').checked = r.network;
}
$('#bAdvBufApply').addEventListener('click', () => guard(async () => {
  setStatus('Đang xin quyền Admin…', 'warn');
  const r = await api.advanced.setBuffers(Number($('#advMouseBuf').value), Number($('#advKbBuf').value));
  if (!r.ok) return setStatus('Lỗi: ' + r.error, 'err');
  setStatus(`Đã đổi bộ đệm thành ${r.buffers.mouse} / ${r.buffers.keyboard} — khởi động lại máy để có hiệu lực.`, 'ok');
}));
$('#bAdvBufReset').addEventListener('click', () => guard(async () => {
  setStatus('Đang xin quyền Admin…', 'warn');
  const r = await api.advanced.setBuffers(100, 100);
  if (!r.ok) return setStatus('Lỗi: ' + r.error, 'err');
  $('#advMouseBuf').value = 100; $('#advKbBuf').value = 100; syncAdvLabels();
  setStatus('Đã đặt lại bộ đệm mặc định — khởi động lại máy để có hiệu lực.', 'ok');
}));
$('#cNetworkTweak').addEventListener('change', () => guard(async () => {
  const want = $('#cNetworkTweak').checked;
  setStatus('Đang xin quyền Admin…', 'warn');
  const r = await api.advanced.setNetwork(want);
  if (!r.ok) { $('#cNetworkTweak').checked = !want; return setStatus('Lỗi: ' + r.error, 'err'); }
  setStatus(want ? "Đã tắt Nagle's Algorithm trên mọi card mạng." : 'Đã khôi phục mặc định Windows cho TCP.', 'ok');
}));

/* ---------- game tu dong ---------- */
const PRIO = [['none', 'Không đổi'], ['above', 'Cao hơn bình thường'], ['high', 'Cao']];
function opt(sel, value, text) { const o = document.createElement('option'); o.value = value; o.textContent = text; sel.appendChild(o); return o; }
function gameCard(g) {
  const card = document.createElement('div'); card.className = 'gcard' + (g.running ? ' live' : ''); card.dataset.id = g.id;
  const head = document.createElement('div'); head.className = 'ghead';
  const nm = document.createElement('div'); nm.className = 'name';
  const b = document.createElement('b'); b.textContent = g.name;
  const sm = document.createElement('small'); sm.textContent = g.path; sm.title = g.path;
  nm.append(b, sm);
  const live = document.createElement('span'); live.className = 'badge live'; live.textContent = 'Đang chạy'; live.hidden = !g.running;
  const del = document.createElement('button'); del.textContent = 'Xoá';
  head.append(nm, live, del);

  const ctl = document.createElement('div'); ctl.className = 'gctl';
  const l1 = document.createElement('label'); l1.textContent = 'Profile khi chơi game này';
  const sp = document.createElement('select'); opt(sp, '', 'Không đổi cấu hình');
  profiles.forEach((p) => opt(sp, p.id, (p.builtin ? '' : '★ ') + p.name));
  sp.value = g.profileId && profiles.some((p) => p.id === g.profileId) ? g.profileId : ''; l1.appendChild(sp);
  const l2 = document.createElement('label'); l2.textContent = 'Ưu tiên CPU cho game';
  const sq = document.createElement('select'); PRIO.forEach(([v, t]) => opt(sq, v, t)); sq.value = g.priority; l2.appendChild(sq);
  const l3 = document.createElement('label'); l3.className = 'chk';
  const fso = document.createElement('input'); fso.type = 'checkbox'; fso.checked = !!g.fsoOff;
  l3.append(fso, ' Tắt Fullscreen Optimizations cho game này');
  ctl.append(l1, l2, l3);
  card.append(head, ctl);

  const upd = (patch, ok) => guard(async () => {
    const r = await api.games.update(g.id, patch);
    if (!r.ok) { setStatus('Lỗi: ' + r.error, 'err'); return loadGames(); }
    setStatus(ok, 'ok');
  });
  sp.addEventListener('change', () => upd({ profileId: sp.value || null }, 'Đã lưu profile cho ' + g.name + '.'));
  sq.addEventListener('change', () => upd({ priority: sq.value }, 'Đã lưu mức ưu tiên CPU cho ' + g.name + '.'));
  fso.addEventListener('change', () => upd({ fsoOff: fso.checked }, (fso.checked ? 'Đã tắt' : 'Đã khôi phục') + ' Fullscreen Optimizations cho ' + g.name + ' — có hiệu lực ở lần mở game kế tiếp.'));
  del.addEventListener('click', () => guard(async () => {
    const r = await api.games.remove(g.id);
    if (!r.ok) return setStatus('Lỗi: ' + r.error, 'err');
    await loadGames(); setStatus('Đã xoá ' + g.name + ' khỏi danh sách.', 'ok');
  }));
  return card;
}
async function loadGames() {
  const r = await api.games.list();
  if (!r.ok) return setStatus('Lỗi: ' + r.error, 'err');
  $('#gEnabled').checked = r.enabled;
  const box = $('#gList'); box.innerHTML = '';
  if (!r.games.length) {
    const d = document.createElement('div'); d.className = 'card hint first-hint';
    d.textContent = 'Chưa có game nào. Mở game rồi bấm "Chọn từ ứng dụng đang chạy" ở trên, hoặc thêm thẳng file .exe.';
    box.appendChild(d); return;
  }
  r.games.forEach((g) => box.appendChild(gameCard(g)));
}
// Chi cap nhat nhan "Dang chay" (khong dung lai danh sach de khong dong dropdown nguoi dung dang mo)
async function refreshLive() {
  if (!$('#tab-games').classList.contains('active')) return;
  const r = await api.games.list(); if (!r.ok) return;
  r.games.forEach((g) => {
    const c = $(`.gcard[data-id="${g.id}"]`); if (!c) return;
    c.classList.toggle('live', g.running); $('.badge.live', c).hidden = !g.running;
  });
}
if (api.onGamesChanged) api.onGamesChanged(refreshLive);
$('#gEnabled').addEventListener('change', () => guard(async () => {
  const r = await api.games.setEnabled($('#gEnabled').checked);
  if (!r.ok) return setStatus('Lỗi: ' + r.error, 'err');
  setStatus(r.enabled ? 'Đã bật tự nhận diện game.' : 'Đã tắt tự nhận diện game (cài đặt gốc được trả lại nếu đang trong phiên chơi).', 'ok');
}));
$('#gAdd').addEventListener('click', () => guard(async () => {
  const r = await api.games.pick();
  if (!r.ok) return setStatus('Lỗi: ' + r.error, 'err');
  if (!r.canceled) { await loadGames(); setStatus(`Đã thêm ${r.game.name} (mặc định dùng profile FPS).`, 'ok'); }
}));
$('#gPickRun').addEventListener('click', () => guard(async () => {
  const box = $('#gRunning');
  setStatus('Đang quét ứng dụng đang mở…', 'warn');
  const r = await api.games.running();
  if (!r.ok) return setStatus('Lỗi: ' + r.error, 'err');
  box.innerHTML = ''; box.hidden = false;
  if (!r.apps.length) { box.textContent = 'Không thấy ứng dụng nào đang mở cửa sổ. Hãy mở game trước rồi thử lại.'; return setStatus('', ''); }
  const h = document.createElement('div'); h.className = 'hint first-hint'; h.textContent = 'Bấm "Thêm" ở game bạn đang mở:'; box.appendChild(h);
  r.apps.forEach((a) => {
    const row = document.createElement('div'); row.className = 'item';
    const nm = document.createElement('div'); nm.className = 'name';
    const b = document.createElement('b'); b.textContent = a.title || a.name;
    const sm = document.createElement('small'); sm.textContent = a.path; sm.title = a.path; nm.append(b, sm);
    const bt = document.createElement('button'); bt.textContent = 'Thêm';
    bt.addEventListener('click', () => guard(async () => {
      const x = await api.games.addPath(a.path);
      if (!x.ok) return setStatus('Lỗi: ' + x.error, 'err');
      box.hidden = true; await loadGames(); setStatus(`Đã thêm ${x.game.name} (mặc định dùng profile FPS).`, 'ok');
    }));
    row.append(nm, bt); box.appendChild(row);
  });
  setStatus('', '');
}));

/* ---------- kiem tra: chuot click dup loi (chatter) ---------- */
(() => {
  const pad = $('#chPad'), THRESH = 40;
  const st = [0, 1, 2].map(() => ({ n: 0, bad: 0, last: 0, min: Infinity }));
  function render() {
    let n = 0, bad = 0;
    st.forEach((b, i) => {
      $('#chN' + i).textContent = b.n; $('#chB' + i).textContent = b.bad;
      $('#chM' + i).textContent = Number.isFinite(b.min) ? b.min.toFixed(0) + ' ms' : '–';
      n += b.n; bad += b.bad;
    });
    const v = $('#chVerdict');
    if (!n) { v.className = 'verdict'; v.textContent = 'Chưa có dữ liệu.'; }
    else if (bad) { v.className = 'verdict bad'; v.textContent = `Có ${bad} lần 2 click cách nhau dưới ${THRESH} ms. Nếu bạn bấm chậm có chủ ý thì công tắc nút này nhiều khả năng đang bị chatter (mòn/bẩn) — thử chuột khác để so sánh.`; }
    else if (n >= 30) { v.className = 'verdict ok'; v.textContent = `Ổn: ${n} click, không có cặp click nào bất thường.`; }
    else { v.className = 'verdict'; v.textContent = `Chưa đủ dữ liệu (${n} click) — bấm thêm cho đủ khoảng 30 click mỗi nút.`; }
  }
  pad.addEventListener('contextmenu', (e) => e.preventDefault());
  pad.addEventListener('pointerdown', (e) => {
    const b = st[e.button]; if (!b || e.pointerType !== 'mouse') return;
    const t = e.timeStamp;
    if (b.last) { const dt = t - b.last; if (dt < b.min) b.min = dt; if (dt < THRESH) b.bad++; }
    b.last = t; b.n++; render();
  });
  $('#chReset').addEventListener('click', () => { st.forEach((b) => { b.n = 0; b.bad = 0; b.last = 0; b.min = Infinity; }); render(); });
})();

/* ---------- kiem tra: ban phim nhieu phim cung luc + doi phim ---------- */
(() => {
  const pad = $('#kbPad'), BOUNCE = 25;
  const down = new Set(), lastUp = new Map(); let peak = 0, count = 0, bounce = 0;
  function render() {
    $('#kbNow').textContent = down.size; $('#kbPeak').textContent = peak; $('#kbCount').textContent = count; $('#kbBounce').textContent = bounce;
    $('#kbKeys').textContent = 'Phím đang giữ: ' + (down.size ? [...down].join(' + ') : '–');
  }
  pad.addEventListener('keydown', (e) => {
    e.preventDefault();
    if (e.repeat || down.has(e.code)) return;
    const lu = lastUp.get(e.code);
    if (lu !== undefined && e.timeStamp - lu < BOUNCE) bounce++;
    down.add(e.code); count++; if (down.size > peak) peak = down.size; render();
  });
  pad.addEventListener('keyup', (e) => { e.preventDefault(); down.delete(e.code); lastUp.set(e.code, e.timeStamp); render(); });
  pad.addEventListener('blur', () => { down.clear(); render(); });
  $('#kbReset').addEventListener('click', () => { down.clear(); lastUp.clear(); peak = count = bounce = 0; render(); });
})();

/* ---------- tabs ---------- */
const loaded = {};
$$('.tab').forEach((t) => t.addEventListener('click', () => {
  $$('.tab').forEach((x) => x.classList.toggle('active', x === t));
  $$('.pane').forEach((p) => p.classList.toggle('active', p.id === 'tab-' + t.dataset.tab));
  $('#actions').hidden = !t.dataset.form;
  t.dataset.tab === 'overview' ? startSys() : stopSys();
  if (!loaded[t.dataset.tab]) {
    loaded[t.dataset.tab] = true;
    if (t.dataset.tab === 'clean') guard(scanClean);
    if (t.dataset.tab === 'startup') guard(loadStartup);
    if (t.dataset.tab === 'game') api.power.list().then(renderPower);
    if (t.dataset.tab === 'advanced') guard(loadAdvanced);
    if (t.dataset.tab === 'games') guard(loadGames);
  }
}));

/* ---------- khoi tao ---------- */
(async () => {
  setStatus('Đang đọc cài đặt hiện tại…', 'warn');
  const i = await api.sys.info();
  if (i.ok) $('#sysInfo').textContent = `${i.info.cpu} · ${i.info.cores} luồng · RAM ${fmtBytes(i.info.memTotal)} · ${i.info.os}`;
  await loadProfiles();
  const ok = await reload();
  if (ok) setStatus('Đã tải cài đặt hiện tại.', 'ok');
  else fillForm({ disableAcceleration: false, sensitivity: 10, hoverTime: 400, doubleClick: 500, wheelLines: 3, kbDelay: 1, kbSpeed: 31, menuDelay: 400, noAccessibilityPopups: false, gameMode: true, disableGameDVR: false, disableTransparency: false, disableAnimations: false }, true);
  refreshUndo(); startSys();
})();
})();

// May trang thai: khi 1 game trong danh sach bat dau chay -> ap dung profile cua game (nho cai dat cu),
// dat do uu tien CPU; khi game cuoi cung dong -> tra lai dung cai dat truoc khi choi.
// Tach rieng khoi Electron de test duoc (moi phu thuoc deu duoc truyen vao).
function createWatcher(deps) {
  const { getGames, getProfile, getCurrent, apply, setPriority, notify } = deps;
  const active = new Map(); // gameId -> { prio:Set<pid> }
  let prev = null;           // cai dat truoc khi bat dau phien choi
  let busy = false;

  async function restore(reason) {
    if (!prev) return;
    const p = prev; prev = null;
    try { await apply(p); notify(reason || 'Đã khôi phục cài đặt như trước khi chơi game.'); }
    catch (e) { notify('Không khôi phục được cài đặt: ' + e.message); }
  }

  async function onStart(g) {
    const profile = g.profileId ? getProfile(g.profileId) : null;
    if (!profile) { notify(`Đang chơi ${g.name}.`); return; }
    try {
      if (!prev) prev = await getCurrent();
      await apply(profile.settings);
      notify(`Đang chơi ${g.name}: đã bật profile "${profile.name}".`);
    } catch (e) { notify(`Không bật được profile cho ${g.name}: ${e.message}`); }
  }

  async function tick(procs) {
    if (busy) return;
    busy = true;
    try {
      const games = getGames();
      const byName = new Map();
      for (const p of procs) { if (!byName.has(p.name)) byName.set(p.name, []); byName.get(p.name).push(p.pid); }

      for (const g of games) {
        const pids = byName.get(g.exe);
        if (!pids) continue;
        let a = active.get(g.id);
        if (!a) { a = { prio: new Set() }; active.set(g.id, a); await onStart(g); }
        if (g.priority && g.priority !== 'none') {
          const fresh = pids.filter((p) => !a.prio.has(p));
          if (fresh.length) { fresh.forEach((p) => a.prio.add(p)); try { await setPriority(fresh, g.priority); } catch { /* game co the chan */ } }
        }
      }
      for (const id of [...active.keys()]) {
        const g = games.find((x) => x.id === id);
        if (!g || !byName.has(g.exe)) active.delete(id);
      }
      if (active.size === 0) await restore();
    } finally { busy = false; }
  }

  return { tick, restoreNow: () => restore('Đã khôi phục cài đặt trước khi thoát.'), activeIds: () => [...active.keys()], isSession: () => !!prev };
}

module.exports = { createWatcher };

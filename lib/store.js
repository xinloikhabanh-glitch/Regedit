// Luu profile tuy chinh + lich su (de Hoan tac) trong thu muc userData cua app
const { app } = require('electron');
const fs = require('fs');
const path = require('path');

const file = () => path.join(app.getPath('userData'), 'mko-data.json');

function load() {
  try {
    const j = JSON.parse(fs.readFileSync(file(), 'utf8'));
    return {
      profiles: j.profiles && typeof j.profiles === 'object' ? j.profiles : {},
      history: Array.isArray(j.history) ? j.history : [],
      lastApplied: j.lastApplied && typeof j.lastApplied === 'object' ? j.lastApplied : null,
      games: Array.isArray(j.games) ? j.games.filter((g) => g && typeof g.id === 'string' && typeof g.exe === 'string' && typeof g.path === 'string') : [],
      gamesEnabled: j.gamesEnabled !== false
    };
  } catch { return { profiles: {}, history: [], lastApplied: null, games: [], gamesEnabled: true }; }
}

function save(d) {
  fs.mkdirSync(path.dirname(file()), { recursive: true });
  fs.writeFileSync(file(), JSON.stringify(d, null, 2), 'utf8');
}

module.exports = { load, save };

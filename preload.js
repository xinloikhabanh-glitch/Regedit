const { contextBridge, ipcRenderer } = require('electron');

const inv = (ch) => (...a) => ipcRenderer.invoke('mko:' + ch, ...a);

contextBridge.exposeInMainWorld('mko', {
  getCurrent: inv('getCurrent'),
  apply: inv('apply'),
  restoreDefaults: inv('restoreDefaults'),
  undo: inv('undo'),
  history: inv('history'),
  profiles: {
    list: inv('profiles:list'),
    save: inv('profiles:save'),
    remove: inv('profiles:remove'),
    export: inv('profiles:export'),
    import: inv('profiles:import')
  },
  sys: { info: inv('sys:info'), stats: inv('sys:stats') },
  clean: { scan: inv('clean:scan'), run: inv('clean:run') },
  startup: { list: inv('startup:list'), toggle: inv('startup:toggle') },
  power: { list: inv('power:list'), set: inv('power:set'), ultimate: inv('power:ultimate') },
  autostart: { get: inv('autostart:get'), set: inv('autostart:set') },
  report: { export: inv('report:export') },
  backup: { export: inv('backup:export'), import: inv('backup:import') },
  advanced: { get: inv('advanced:get'), setBuffers: inv('advanced:setBuffers'), setNetwork: inv('advanced:setNetwork') },
  games: { list: inv('games:list'), setEnabled: inv('games:setEnabled'), running: inv('games:running'), addPath: inv('games:addPath'), pick: inv('games:pick'), update: inv('games:update'), remove: inv('games:remove') },
  onGamesChanged: (cb) => ipcRenderer.on('mko:games-changed', () => cb()),
  onSettingsChanged: (cb) => ipcRenderer.on('mko:settings-changed', () => cb())
});

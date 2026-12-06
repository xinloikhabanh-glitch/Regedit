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
  power: { list: inv('power:list'), set: inv('power:set'), ultimate: inv('power:ultimate') }
});

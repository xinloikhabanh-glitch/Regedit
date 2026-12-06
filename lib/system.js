const os = require('os');

let prev = os.cpus();
function cpuPercent() {
  const cur = os.cpus();
  let idle = 0, total = 0;
  cur.forEach((c, i) => {
    const p = prev[i] || c;
    for (const k in c.times) {
      const d = c.times[k] - (p.times[k] || 0);
      total += d;
      if (k === 'idle') idle += d;
    }
  });
  prev = cur;
  return total ? Math.round((1 - idle / total) * 100) : 0;
}

function stats() {
  const total = os.totalmem(), free = os.freemem();
  return { cpu: cpuPercent(), memUsed: total - free, memTotal: total, uptime: os.uptime() };
}

function info() {
  const c = os.cpus();
  return { cpu: (c[0] && c[0].model || '?').trim(), cores: c.length, memTotal: os.totalmem(), os: `${os.type()} ${os.release()}`, arch: os.arch() };
}

module.exports = { stats, info };

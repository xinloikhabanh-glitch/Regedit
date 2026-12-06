// Chay PowerShell bang file .ps1 tam (khong bi gioi han do dai command line, khong loi quoting)
const { execFile } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

let seq = 0;

function runPS(script, timeout = 30000) {
  if (process.platform !== 'win32') return Promise.reject(new Error('Tính năng này chỉ chạy trên Windows.'));
  const file = path.join(os.tmpdir(), `mko-${process.pid}-${Date.now()}-${seq++}.ps1`);
  const body = "$ProgressPreference='SilentlyContinue'\n[Console]::OutputEncoding=[System.Text.Encoding]::UTF8\n" + script;
  fs.writeFileSync(file, '\ufeff' + body, 'utf8');
  return new Promise((resolve, reject) => {
    execFile(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', file],
      { windowsHide: true, timeout, maxBuffer: 8 * 1024 * 1024, encoding: 'utf8' },
      (err, stdout, stderr) => {
        fs.unlink(file, () => {});
        if (err) return reject(new Error(String(stderr || err.message).trim()));
        resolve(String(stdout).replace(/^\ufeff/, '').trim());
      }
    );
  });
}

async function runJSON(script, timeout) {
  const out = await runPS(script, timeout);
  return out ? JSON.parse(out) : null;
}

module.exports = { runPS, runJSON };

// Tien ich cho tinh nang "Game tu dong": liet ke tien trinh, dat do uu tien CPU,
// tat Fullscreen Optimizations (HKCU, khong can Admin), chon game dang chay.
const { execFile } = require('child_process');
const fs = require('fs');
const path = require('path');
const { runPS, runJSON } = require('./ps');

const PRIORITIES = ['none', 'above', 'high'];
const PRIO_CLASS = { above: 'AboveNormal', high: 'High' };
const FSO_FLAG = 'DISABLEDXMAXIMIZEDWINDOWEDMODE';

function parseTasklist(out) {
  const res = [];
  for (const line of String(out).split(/\r?\n/)) {
    const m = line.match(/^"([^"]+)","(\d+)"/);
    if (m) res.push({ name: m[1].toLowerCase(), pid: Number(m[2]) });
  }
  return res;
}

function listProcesses() {
  if (process.platform !== 'win32') return Promise.reject(new Error('Tính năng này chỉ chạy trên Windows.'));
  return new Promise((resolve, reject) => {
    execFile('tasklist', ['/fo', 'csv', '/nh'], { windowsHide: true, timeout: 10000, maxBuffer: 8 * 1024 * 1024, encoding: 'utf8' },
      (e, out) => (e ? reject(e) : resolve(parseTasklist(out))));
  });
}

// Chi chap nhan duong dan tuyet doi, ton tai, la file .exe
function validateExe(p) {
  p = path.normalize(String(p || ''));
  if (!path.isAbsolute(p) || !/\.exe$/i.test(p)) throw new Error('Hãy chọn một file .exe.');
  let st; try { st = fs.statSync(p); } catch { throw new Error('Không tìm thấy file này.'); }
  if (!st.isFile()) throw new Error('Không phải file .exe hợp lệ.');
  const exe = path.basename(p).toLowerCase();
  return { path: p, exe, name: path.basename(p).replace(/\.exe$/i, '').slice(0, 40) };
}

const b64 = (s) => Buffer.from(String(s), 'utf8').toString('base64');

// Bat/tat co "Tat Fullscreen Optimizations" cho dung file exe nay. Giu nguyen cac co khac neu da co.
async function setFso(exePath, off) {
  const r = await runJSON(`
$ErrorActionPreference = 'Stop'
try {
  $p = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('${b64(exePath)}'))
  $flag = '${FSO_FLAG}'
  $key = [Microsoft.Win32.Registry]::CurrentUser.CreateSubKey('Software\\Microsoft\\Windows NT\\CurrentVersion\\AppCompatFlags\\Layers')
  $cur = $key.GetValue($p, $null)
  $tokens = @()
  if ($cur) { $tokens = @(([string]$cur).Split(' ') | Where-Object { $_ -and $_ -ne '~' -and $_ -ne $flag }) }
  if (${off ? '$true' : '$false'}) { $tokens += $flag }
  if ($tokens.Count -gt 0) { $key.SetValue($p, ('~ ' + ($tokens -join ' ')), [Microsoft.Win32.RegistryValueKind]::String) }
  else { $key.DeleteValue($p, $false) }
  $key.Close()
  Write-Output (@{ ok = $true } | ConvertTo-Json -Compress)
} catch { Write-Output (@{ ok = $false; error = $_.Exception.Message } | ConvertTo-Json -Compress) }
`);
  if (!r || !r.ok) throw new Error((r && r.error) || 'Không đổi được Fullscreen Optimizations');
}

// Dat do uu tien CPU cho cac PID (chi tien trinh cua chinh nguoi dung, khong can Admin)
async function setPriority(pids, key) {
  const cls = PRIO_CLASS[key];
  const ids = [...new Set(pids)].map(Number).filter((n) => Number.isInteger(n) && n > 4);
  if (!cls || !ids.length) return;
  await runPS(`foreach ($i in @(${ids.join(',')})) { try { (Get-Process -Id $i -ErrorAction Stop).PriorityClass = '${cls}' } catch { } }`);
}

// Ung dung dang mo cua so (de nguoi dung bam chon game thay vi tim file .exe)
async function running() {
  const r = await runJSON(`
$ErrorActionPreference = 'SilentlyContinue'
$skip = @('explorer','ApplicationFrameHost','TextInputHost','SystemSettings','ShellExperienceHost','SearchHost','StartMenuExperienceHost','Mouse & Keyboard Optimizer')
$r = @(Get-Process | Where-Object { $_.MainWindowTitle -and $_.Path -and ($skip -notcontains $_.Name) -and ($_.Path -notlike "$env:windir\\*") } |
  Sort-Object Name -Unique | ForEach-Object { [pscustomobject]@{ name = [string]$_.Name; path = [string]$_.Path; title = [string]$_.MainWindowTitle } })
ConvertTo-Json -InputObject $r -Compress
`);
  return Array.isArray(r) ? r : [];
}

module.exports = { PRIORITIES, parseTasklist, listProcesses, validateExe, setFso, setPriority, running, FSO_FLAG };

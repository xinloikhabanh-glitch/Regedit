// Tinh chinh sau o tang driver/he thong, can quyen Admin (HKLM). Khac voi lib/settings.js
// (chi ghi HKCU, khong can Admin). Nguon tham khao khi lam tinh nang nay:
// - Mac dinh MouseDataQueueSize/KeyboardDataQueueSize = 100, duoi
//   HKLM\SYSTEM\CurrentControlSet\Services\{mouclass,kbdclass}\Parameters (xac nhan qua
//   djdallmann.github.io/GamingPCSetup và tai lieu Windows Driver Kit).
// - Cong dong FPS/blurbusters.com khuyen nghi giam con ~20-50 (khong duoi ~16-20) de giam
//   do tre input voi chuot polling rate cao; giam qua thap co the lam mat du lieu chuot.
// - Tat Nagle's Algorithm (TcpAckFrequency=1, TCPNoDelay=1) tren tung network interface duoi
//   HKLM\...\Tcpip\Parameters\Interfaces\{GUID} la tweak pho bien de giam do tre goi tin
//   nho/thuong xuyen (game online), khong anh huong toc do tai file lon.
const { runJSON } = require('./ps');
const { runElevatedJSON } = require('./elevate');

const BUF_MIN = 8;
const BUF_MAX = 100;
const BUF_DEFAULT = 100;

function clampBuf(v) {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(BUF_MAX, Math.max(BUF_MIN, n)) : BUF_DEFAULT;
}

async function getBufferSizes() {
  const j = await runJSON(`
function G($p, $n, $d) {
  $v = (Get-ItemProperty -Path $p -Name $n -ErrorAction SilentlyContinue).$n
  if ($null -eq $v) { $d } else { [int]$v }
}
$o = [ordered]@{
  mouse    = (G 'HKLM:\\SYSTEM\\CurrentControlSet\\Services\\mouclass\\Parameters' 'MouseDataQueueSize' ${BUF_DEFAULT})
  keyboard = (G 'HKLM:\\SYSTEM\\CurrentControlSet\\Services\\kbdclass\\Parameters' 'KeyboardDataQueueSize' ${BUF_DEFAULT})
}
$o | ConvertTo-Json -Compress
`);
  return { mouse: clampBuf(j.mouse), keyboard: clampBuf(j.keyboard) };
}

async function setBufferSizes(mouse, keyboard) {
  mouse = clampBuf(mouse);
  keyboard = clampBuf(keyboard);
  await runElevatedJSON(`
function SetReg($p, $n, $v) {
  if (-not (Test-Path $p)) { New-Item -Path $p -Force | Out-Null }
  New-ItemProperty -Path $p -Name $n -Value $v -PropertyType DWord -Force | Out-Null
}
SetReg 'HKLM:\\SYSTEM\\CurrentControlSet\\Services\\mouclass\\Parameters' 'MouseDataQueueSize' ${mouse}
SetReg 'HKLM:\\SYSTEM\\CurrentControlSet\\Services\\kbdclass\\Parameters' 'KeyboardDataQueueSize' ${keyboard}
$result = @{ ok = $true }
`);
  return { mouse, keyboard };
}

async function getNetworkTweak() {
  const j = await runJSON(`
$base = 'HKLM:\\SYSTEM\\CurrentControlSet\\Services\\Tcpip\\Parameters\\Interfaces'
$on = $false
if (Test-Path $base) {
  Get-ChildItem $base -ErrorAction SilentlyContinue | ForEach-Object {
    $v = (Get-ItemProperty -Path $_.PsPath -Name TcpAckFrequency -ErrorAction SilentlyContinue).TcpAckFrequency
    if ($v -eq 1) { $script:on = $true }
  }
}
(@{ enabled = $on } | ConvertTo-Json -Compress)
`);
  return !!j.enabled;
}

async function setNetworkTweak(enabled) {
  enabled = !!enabled;
  const inner = enabled
    ? `
$base = 'HKLM:\\SYSTEM\\CurrentControlSet\\Services\\Tcpip\\Parameters\\Interfaces'
if (Test-Path $base) {
  Get-ChildItem $base -ErrorAction SilentlyContinue | ForEach-Object {
    New-ItemProperty -Path $_.PsPath -Name 'TcpAckFrequency' -Value 1 -PropertyType DWord -Force -ErrorAction SilentlyContinue | Out-Null
    New-ItemProperty -Path $_.PsPath -Name 'TCPNoDelay' -Value 1 -PropertyType DWord -Force -ErrorAction SilentlyContinue | Out-Null
  }
}
$result = @{ ok = $true }
`
    : `
$base = 'HKLM:\\SYSTEM\\CurrentControlSet\\Services\\Tcpip\\Parameters\\Interfaces'
if (Test-Path $base) {
  Get-ChildItem $base -ErrorAction SilentlyContinue | ForEach-Object {
    Remove-ItemProperty -Path $_.PsPath -Name 'TcpAckFrequency' -ErrorAction SilentlyContinue
    Remove-ItemProperty -Path $_.PsPath -Name 'TCPNoDelay' -ErrorAction SilentlyContinue
  }
}
$result = @{ ok = $true }
`;
  await runElevatedJSON(inner);
  return { enabled };
}

module.exports = { BUF_MIN, BUF_MAX, BUF_DEFAULT, getBufferSizes, setBufferSizes, getNetworkTweak, setNetworkTweak };

const { app, BrowserWindow, Menu, ipcMain, shell } = require('electron');
const { execFile } = require('child_process');
const path = require('path');

function createWindow() {
  const win = new BrowserWindow({
    width: 560,
    height: 720,
    resizable: false,
    title: 'Mouse & Keyboard Optimizer',
    icon: path.join(__dirname, 'build', 'icon.ico'),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      preload: path.join(__dirname, 'preload.js')
    }
  });
  win.setMenuBarVisibility(false);
  win.loadFile(path.join(__dirname, 'app', 'index.html'));
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http://') || url.startsWith('https://')) shell.openExternal(url);
    return { action: 'deny' };
  });
  Menu.setApplicationMenu(null);
}

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });

/* ================== chay PowerShell (chi sua HKCU, khong can quyen Administrator) ================== */
function runPowerShell(script) {
  return new Promise((resolve, reject) => {
    execFile(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script],
      { windowsHide: true, timeout: 15000 },
      (err, stdout, stderr) => {
        if (err) { reject(new Error(stderr || err.message)); return; }
        resolve(stdout.trim());
      }
    );
  });
}

// gioi han / lam tron gia tri nhan tu renderer truoc khi nhet vao script PowerShell,
// tranh truong hop gia tri la rac hoac co ky tu la (du renderer la UI minh tu viet, van nen chac chan)
function clampInt(v, min, max, def) {
  const n = Math.round(Number(v));
  if (!Number.isFinite(n)) return def;
  return Math.min(max, Math.max(min, n));
}

const PS_NATIVE_TYPE = `
if (-not ([System.Management.Automation.PSTypeName]'MKO.Native').Type) {
  Add-Type -Namespace MKO -Name Native -UsingNamespace 'System.Runtime.InteropServices' -MemberDefinition @'
[DllImport("user32.dll", SetLastError = true)]
public static extern bool SystemParametersInfo(uint uiAction, uint uiParam, int[] pvParam, uint fWinIni);
[DllImport("user32.dll", SetLastError = true)]
public static extern bool SystemParametersInfo(uint uiAction, uint uiParam, IntPtr pvParam, uint fWinIni);
[DllImport("user32.dll")]
public static extern bool SetDoubleClickTime(uint n);
'@
}
`;

function buildApplyScript(s) {
  // s da duoc clamp o ham applySettings() ben duoi, khong con nhan truc tiep tu renderer o day
  return `
$ErrorActionPreference = 'Stop'
try {
  New-Item -Path 'HKCU:\\Control Panel\\Mouse' -Force | Out-Null
  Set-ItemProperty -Path 'HKCU:\\Control Panel\\Mouse' -Name MouseSpeed -Value "${s.mouseSpeed}"
  Set-ItemProperty -Path 'HKCU:\\Control Panel\\Mouse' -Name MouseThreshold1 -Value "${s.th1}"
  Set-ItemProperty -Path 'HKCU:\\Control Panel\\Mouse' -Name MouseThreshold2 -Value "${s.th2}"
  Set-ItemProperty -Path 'HKCU:\\Control Panel\\Mouse' -Name MouseSensitivity -Value "${s.sensitivity}"
  Set-ItemProperty -Path 'HKCU:\\Control Panel\\Mouse' -Name MouseHoverTime -Value "${s.hoverTime}"
  Set-ItemProperty -Path 'HKCU:\\Control Panel\\Mouse' -Name DoubleClickSpeed -Value "${s.doubleClick}"
  Set-ItemProperty -Path 'HKCU:\\Control Panel\\Keyboard' -Name KeyboardDelay -Value "${s.kbDelay}"
  Set-ItemProperty -Path 'HKCU:\\Control Panel\\Keyboard' -Name KeyboardSpeed -Value "${s.kbSpeed}"
  Set-ItemProperty -Path 'HKCU:\\Control Panel\\Desktop' -Name MenuShowDelay -Value "${s.menuDelay}"

  ${PS_NATIVE_TYPE}
  $flags = 0x01 -bor 0x02  # SPIF_UPDATEINIFILE | SPIF_SENDCHANGE

  [int[]]$mouseArr = @(${s.th1}, ${s.th2}, ${s.mouseSpeed})
  [MKO.Native]::SystemParametersInfo(0x0004, 0, $mouseArr, $flags) | Out-Null          # SPI_SETMOUSE
  [int[]]$sensArr = @(${s.sensitivity})
  [MKO.Native]::SystemParametersInfo(0x0071, 0, $sensArr, $flags) | Out-Null           # SPI_SETMOUSESPEED
  [int[]]$hoverArr = @(${s.hoverTime})
  [MKO.Native]::SystemParametersInfo(0x6403, 0, $hoverArr, $flags) | Out-Null          # SPI_SETMOUSEHOVERTIME
  [MKO.Native]::SystemParametersInfo(0x0017, [uint32]${s.kbDelay}, [IntPtr]::Zero, $flags) | Out-Null  # SPI_SETKEYBOARDDELAY
  [MKO.Native]::SystemParametersInfo(0x000B, [uint32]${s.kbSpeed}, [IntPtr]::Zero, $flags) | Out-Null  # SPI_SETKEYBOARDSPEED
  [MKO.Native]::SetDoubleClickTime([uint32]${s.doubleClick}) | Out-Null

  Write-Output (@{ ok = $true } | ConvertTo-Json -Compress)
} catch {
  Write-Output (@{ ok = $false; error = $_.Exception.Message } | ConvertTo-Json -Compress)
}
`;
}

const DEFAULTS = {
  mouseSpeed: 1, th1: 6, th2: 10, sensitivity: 10, hoverTime: 400,
  doubleClick: 500, kbDelay: 1, kbSpeed: 31, menuDelay: 400
};

async function applySettings(raw) {
  const s = {
    mouseSpeed: raw.disableAcceleration ? 0 : 1,
    th1: raw.disableAcceleration ? 0 : 6,
    th2: raw.disableAcceleration ? 0 : 10,
    sensitivity: clampInt(raw.sensitivity, 1, 20, 10),
    hoverTime: clampInt(raw.hoverTime, 50, 400, 150),
    doubleClick: clampInt(raw.doubleClick, 200, 900, 500),
    kbDelay: clampInt(raw.kbDelay, 0, 3, 1),
    kbSpeed: clampInt(raw.kbSpeed, 0, 31, 31),
    menuDelay: clampInt(raw.menuDelay, 0, 400, 400)
  };
  const out = await runPowerShell(buildApplyScript(s));
  return JSON.parse(out);
}

async function getCurrentSettings() {
  const script = `
$ErrorActionPreference = 'SilentlyContinue'
function g($p,$n,$d){ $v = (Get-ItemProperty -Path $p -Name $n -ErrorAction SilentlyContinue).$n; if ($null -eq $v) { $d } else { $v } }
$o = [ordered]@{
  mouseSpeed  = [int](g 'HKCU:\\Control Panel\\Mouse' 'MouseSpeed' 1)
  sensitivity = [int](g 'HKCU:\\Control Panel\\Mouse' 'MouseSensitivity' 10)
  hoverTime   = [int](g 'HKCU:\\Control Panel\\Mouse' 'MouseHoverTime' 400)
  doubleClick = [int](g 'HKCU:\\Control Panel\\Mouse' 'DoubleClickSpeed' 500)
  kbDelay     = [int](g 'HKCU:\\Control Panel\\Keyboard' 'KeyboardDelay' 1)
  kbSpeed     = [int](g 'HKCU:\\Control Panel\\Keyboard' 'KeyboardSpeed' 31)
  menuDelay   = [int](g 'HKCU:\\Control Panel\\Desktop' 'MenuShowDelay' 400)
}
$o | ConvertTo-Json -Compress
`;
  const out = await runPowerShell(script);
  const j = JSON.parse(out);
  return {
    disableAcceleration: j.mouseSpeed === 0,
    sensitivity: j.sensitivity,
    hoverTime: j.hoverTime,
    doubleClick: j.doubleClick,
    kbDelay: j.kbDelay,
    kbSpeed: j.kbSpeed,
    menuDelay: j.menuDelay
  };
}

ipcMain.handle('mko:getCurrent', async () => {
  try { return { ok: true, settings: await getCurrentSettings() }; }
  catch (e) { return { ok: false, error: e.message }; }
});

ipcMain.handle('mko:apply', async (_evt, raw) => {
  try { const r = await applySettings(raw); return r; }
  catch (e) { return { ok: false, error: e.message }; }
});

ipcMain.handle('mko:restoreDefaults', async () => {
  try {
    const r = await applySettings({
      disableAcceleration: false, sensitivity: DEFAULTS.sensitivity, hoverTime: DEFAULTS.hoverTime,
      doubleClick: DEFAULTS.doubleClick, kbDelay: DEFAULTS.kbDelay, kbSpeed: DEFAULTS.kbSpeed, menuDelay: DEFAULTS.menuDelay
    });
    return r;
  } catch (e) { return { ok: false, error: e.message }; }
});

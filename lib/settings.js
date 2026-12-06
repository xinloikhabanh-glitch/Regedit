// Doc / ap dung cai dat chuot, ban phim, game, giao dien. Chi ghi HKCU (khong can Admin).
const { runJSON } = require('./ps');

const DEFAULTS = {
  disableAcceleration: false, sensitivity: 10, hoverTime: 400, doubleClick: 500, wheelLines: 3,
  kbDelay: 1, kbSpeed: 31, menuDelay: 400,
  noAccessibilityPopups: false, gameMode: true, disableGameDVR: false,
  disableTransparency: false, disableAnimations: false
};

const BUILTIN_PROFILES = [
  { id: 'fps', name: 'FPS / Game bắn súng', settings: {
    disableAcceleration: true, sensitivity: 10, hoverTime: 100, doubleClick: 400, wheelLines: 3,
    kbDelay: 0, kbSpeed: 31, menuDelay: 0,
    noAccessibilityPopups: true, gameMode: true, disableGameDVR: true,
    disableTransparency: false, disableAnimations: false } },
  { id: 'lowlag', name: 'Phản hồi nhanh (máy yếu)', settings: {
    disableAcceleration: true, sensitivity: 10, hoverTime: 50, doubleClick: 400, wheelLines: 3,
    kbDelay: 0, kbSpeed: 31, menuDelay: 0,
    noAccessibilityPopups: true, gameMode: true, disableGameDVR: true,
    disableTransparency: true, disableAnimations: true } },
  { id: 'office', name: 'Văn phòng / Thoải mái', settings: {
    disableAcceleration: false, sensitivity: 10, hoverTime: 300, doubleClick: 500, wheelLines: 3,
    kbDelay: 1, kbSpeed: 31, menuDelay: 200,
    noAccessibilityPopups: false, gameMode: true, disableGameDVR: false,
    disableTransparency: false, disableAnimations: false } },
  { id: 'default', name: 'Mặc định Windows', settings: { ...DEFAULTS } }
];

const int = (v, min, max, d) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : d;
};
const bool = (v, d) => (typeof v === 'boolean' ? v : d);

// Moi gia tri tu renderer deu bi ep kieu/gioi han truoc khi dua vao script -> khong the chen ma
function normalize(raw, base = DEFAULTS) {
  raw = raw && typeof raw === 'object' ? raw : {};
  return {
    disableAcceleration: bool(raw.disableAcceleration, base.disableAcceleration),
    sensitivity: int(raw.sensitivity, 1, 20, base.sensitivity),
    hoverTime: int(raw.hoverTime, 10, 400, base.hoverTime),
    doubleClick: int(raw.doubleClick, 200, 900, base.doubleClick),
    wheelLines: int(raw.wheelLines, 1, 20, base.wheelLines),
    kbDelay: int(raw.kbDelay, 0, 3, base.kbDelay),
    kbSpeed: int(raw.kbSpeed, 0, 31, base.kbSpeed),
    menuDelay: int(raw.menuDelay, 0, 400, base.menuDelay),
    noAccessibilityPopups: bool(raw.noAccessibilityPopups, base.noAccessibilityPopups),
    gameMode: bool(raw.gameMode, base.gameMode),
    disableGameDVR: bool(raw.disableGameDVR, base.disableGameDVR),
    disableTransparency: bool(raw.disableTransparency, base.disableTransparency),
    disableAnimations: bool(raw.disableAnimations, base.disableAnimations)
  };
}

const ps = (v) => (v ? '$true' : '$false');

function buildApplyScript(s) {
  const off = s.disableAcceleration;
  return `
$ErrorActionPreference = 'Stop'
$fail = @()
function SetReg($p, $n, $v, $t) {
  if (-not (Test-Path $p)) { New-Item -Path $p -Force | Out-Null }
  New-ItemProperty -Path $p -Name $n -Value $v -PropertyType $t -Force | Out-Null
}
function SetHotkey($p, $def, $disable) {
  if (-not (Test-Path $p)) { New-Item -Path $p -Force | Out-Null }
  $cur = (Get-ItemProperty -Path $p -Name Flags -ErrorAction SilentlyContinue).Flags
  $f = 0
  if ($cur -and [int]::TryParse([string]$cur, [ref]$f)) { } else { $f = $def }
  if ($disable) { $f = $f -band (-bnot 4) } else { $f = $f -bor 4 }
  SetReg $p 'Flags' ([string]$f) 'String'
}
try {
  $m = 'HKCU:\\Control Panel\\Mouse'
  SetReg $m 'MouseSpeed' '${off ? 0 : 1}' 'String'
  SetReg $m 'MouseThreshold1' '${off ? 0 : 6}' 'String'
  SetReg $m 'MouseThreshold2' '${off ? 0 : 10}' 'String'
  SetReg $m 'MouseSensitivity' '${s.sensitivity}' 'String'
  SetReg $m 'MouseHoverTime' '${s.hoverTime}' 'String'
  SetReg $m 'DoubleClickSpeed' '${s.doubleClick}' 'String'
  SetReg 'HKCU:\\Control Panel\\Keyboard' 'KeyboardDelay' '${s.kbDelay}' 'String'
  SetReg 'HKCU:\\Control Panel\\Keyboard' 'KeyboardSpeed' '${s.kbSpeed}' 'String'
  SetReg 'HKCU:\\Control Panel\\Desktop' 'MenuShowDelay' '${s.menuDelay}' 'String'
  SetReg 'HKCU:\\Control Panel\\Desktop' 'WheelScrollLines' '${s.wheelLines}' 'String'

  $acc = 'HKCU:\\Control Panel\\Accessibility'
  SetHotkey "$acc\\StickyKeys" 510 ${ps(s.noAccessibilityPopups)}
  SetHotkey "$acc\\Keyboard Response" 126 ${ps(s.noAccessibilityPopups)}
  SetHotkey "$acc\\ToggleKeys" 62 ${ps(s.noAccessibilityPopups)}

  SetReg 'HKCU:\\Software\\Microsoft\\GameBar' 'AutoGameModeEnabled' ${s.gameMode ? 1 : 0} 'DWord'
  SetReg 'HKCU:\\Software\\Microsoft\\GameBar' 'AllowAutoGameMode' ${s.gameMode ? 1 : 0} 'DWord'
  SetReg 'HKCU:\\System\\GameConfigStore' 'GameDVR_Enabled' ${s.disableGameDVR ? 0 : 1} 'DWord'
  SetReg 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\GameDVR' 'AppCaptureEnabled' ${s.disableGameDVR ? 0 : 1} 'DWord'
  SetReg 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize' 'EnableTransparency' ${s.disableTransparency ? 0 : 1} 'DWord'
  SetReg 'HKCU:\\Control Panel\\Desktop\\WindowMetrics' 'MinAnimate' '${s.disableAnimations ? 0 : 1}' 'String'

  if (-not ('MKO.Native' -as [type])) {
    Add-Type -Namespace MKO -Name Native -MemberDefinition @'
[DllImport("user32.dll", SetLastError = true)]
public static extern bool SystemParametersInfo(uint uiAction, uint uiParam, IntPtr pvParam, uint fWinIni);
[DllImport("user32.dll", SetLastError = true)]
public static extern bool SystemParametersInfo(uint uiAction, uint uiParam, int[] pvParam, uint fWinIni);
[DllImport("user32.dll")]
public static extern bool SetDoubleClickTime(uint n);
'@
  }
  # SPIF_UPDATEINIFILE | SPIF_SENDCHANGE
  function Spi($a, $b, $c) {
    if (-not [MKO.Native]::SystemParametersInfo([uint32]$a, [uint32]$b, $c, 3)) { $script:fail += ('0x{0:X}' -f $a) }
  }
  [int[]]$mouseArr = @(${off ? 0 : 6}, ${off ? 0 : 10}, ${off ? 0 : 1})
  Spi 0x0004 0 $mouseArr                               # SPI_SETMOUSE
  Spi 0x0071 0 ([IntPtr]${s.sensitivity})              # SPI_SETMOUSESPEED (gia tri nam trong pvParam)
  Spi 0x0067 ${s.hoverTime} ([IntPtr]::Zero)           # SPI_SETMOUSEHOVERTIME (gia tri nam trong uiParam)
  Spi 0x0069 ${s.wheelLines} ([IntPtr]::Zero)          # SPI_SETWHEELSCROLLLINES
  Spi 0x0017 ${s.kbDelay} ([IntPtr]::Zero)             # SPI_SETKEYBOARDDELAY
  Spi 0x000B ${s.kbSpeed} ([IntPtr]::Zero)             # SPI_SETKEYBOARDSPEED
  Spi 0x006B ${s.menuDelay} ([IntPtr]::Zero)           # SPI_SETMENUSHOWDELAY
  Spi 0x1043 0 ([IntPtr]${s.disableAnimations ? 0 : 1})  # SPI_SETCLIENTAREAANIMATION
  [MKO.Native]::SetDoubleClickTime([uint32]${s.doubleClick}) | Out-Null

  Write-Output (@{ ok = $true; fail = @($fail) } | ConvertTo-Json -Compress)
} catch {
  Write-Output (@{ ok = $false; error = $_.Exception.Message } | ConvertTo-Json -Compress)
}
`;
}

const CURRENT_SCRIPT = `
$ErrorActionPreference = 'SilentlyContinue'
function G($p, $n, $d) { $v = (Get-ItemProperty -Path $p -Name $n -ErrorAction SilentlyContinue).$n; if ($null -eq $v) { $d } else { $v } }
function HotkeyOff($p, $def) { $v = [int](G $p 'Flags' $def); (($v -band 4) -eq 0) }
$acc = 'HKCU:\\Control Panel\\Accessibility'
$o = [ordered]@{
  mouseSpeed  = [int](G 'HKCU:\\Control Panel\\Mouse' 'MouseSpeed' 1)
  sensitivity = [int](G 'HKCU:\\Control Panel\\Mouse' 'MouseSensitivity' 10)
  hoverTime   = [int](G 'HKCU:\\Control Panel\\Mouse' 'MouseHoverTime' 400)
  doubleClick = [int](G 'HKCU:\\Control Panel\\Mouse' 'DoubleClickSpeed' 500)
  wheelLines  = [int](G 'HKCU:\\Control Panel\\Desktop' 'WheelScrollLines' 3)
  kbDelay     = [int](G 'HKCU:\\Control Panel\\Keyboard' 'KeyboardDelay' 1)
  kbSpeed     = [int](G 'HKCU:\\Control Panel\\Keyboard' 'KeyboardSpeed' 31)
  menuDelay   = [int](G 'HKCU:\\Control Panel\\Desktop' 'MenuShowDelay' 400)
  noAccessibilityPopups = ((HotkeyOff "$acc\\StickyKeys" 510) -and (HotkeyOff "$acc\\Keyboard Response" 126) -and (HotkeyOff "$acc\\ToggleKeys" 62))
  gameMode    = ([int](G 'HKCU:\\Software\\Microsoft\\GameBar' 'AutoGameModeEnabled' 1) -ne 0)
  disableGameDVR      = ([int](G 'HKCU:\\System\\GameConfigStore' 'GameDVR_Enabled' 1) -eq 0)
  disableTransparency = ([int](G 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize' 'EnableTransparency' 1) -eq 0)
  disableAnimations   = ([string](G 'HKCU:\\Control Panel\\Desktop\\WindowMetrics' 'MinAnimate' '1') -eq '0')
}
$o | ConvertTo-Json -Compress
`;

async function getCurrent() {
  const j = await runJSON(CURRENT_SCRIPT);
  return normalize({ ...j, disableAcceleration: j.mouseSpeed === 0 });
}

async function apply(s) {
  const r = await runJSON(buildApplyScript(s));
  if (!r || !r.ok) throw new Error((r && r.error) || 'Không áp dụng được');
  return { fail: r.fail || [] };
}

module.exports = { DEFAULTS, BUILTIN_PROFILES, normalize, buildApplyScript, getCurrent, apply };

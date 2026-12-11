# Mouse & Keyboard Optimizer - Menu (ban PowerShell doc lap, khong can cai app Electron)
# Chi ghi vao HKEY_CURRENT_USER - KHONG can quyen Administrator.
# Logic/gia tri giong het lib/settings.js cua app GUI (da kiem chung: SPI_SETMOUSESPEED,
# SPI_SETMOUSEHOVERTIME dung ma, khong dung -UsingNamespace trung lap...).

$ErrorActionPreference = 'Stop'
try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch {}

$Defaults = @{
  disableAcceleration = $false; sensitivity = 10; hoverTime = 400; doubleClick = 500; wheelLines = 3
  kbDelay = 1; kbSpeed = 31; menuDelay = 400
  noAccessibilityPopups = $false; gameMode = $true; disableGameDVR = $false
  disableTransparency = $false; disableAnimations = $false
}

$ProfileFps = @{
  disableAcceleration = $true; sensitivity = 10; hoverTime = 100; doubleClick = 400; wheelLines = 3
  kbDelay = 0; kbSpeed = 31; menuDelay = 0
  noAccessibilityPopups = $true; gameMode = $true; disableGameDVR = $true
  disableTransparency = $false; disableAnimations = $false
}

$ProfileLowlag = @{
  disableAcceleration = $true; sensitivity = 10; hoverTime = 50; doubleClick = 400; wheelLines = 3
  kbDelay = 0; kbSpeed = 31; menuDelay = 0
  noAccessibilityPopups = $true; gameMode = $true; disableGameDVR = $true
  disableTransparency = $true; disableAnimations = $true
}

$ProfileOffice = @{
  disableAcceleration = $false; sensitivity = 10; hoverTime = 300; doubleClick = 500; wheelLines = 3
  kbDelay = 1; kbSpeed = 31; menuDelay = 200
  noAccessibilityPopups = $false; gameMode = $true; disableGameDVR = $false
  disableTransparency = $false; disableAnimations = $false
}

function SetReg($p, $n, $v, $t) {
  if (-not (Test-Path $p)) { New-Item -Path $p -Force | Out-Null }
  New-ItemProperty -Path $p -Name $n -Value $v -PropertyType $t -Force | Out-Null
}

function SetHotkey($p, $def, $disable) {
  if (-not (Test-Path $p)) { New-Item -Path $p -Force | Out-Null }
  $cur = (Get-ItemProperty -Path $p -Name Flags -ErrorAction SilentlyContinue).Flags
  $f = 0
  $parsed = 0
  if ($cur -and [int]::TryParse([string]$cur, [ref]$parsed)) { $f = $parsed } else { $f = $def }
  if ($disable) { $f = $f -band (-bnot 4) } else { $f = $f -bor 4 }
  SetReg $p 'Flags' ([string]$f) 'String'
}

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

function Apply-MkoSettings {
  param($s)
  $off = $s.disableAcceleration
  $m = 'HKCU:\Control Panel\Mouse'
  SetReg $m 'MouseSpeed' ([string]$(if ($off) { 0 } else { 1 })) 'String'
  SetReg $m 'MouseThreshold1' ([string]$(if ($off) { 0 } else { 6 })) 'String'
  SetReg $m 'MouseThreshold2' ([string]$(if ($off) { 0 } else { 10 })) 'String'
  SetReg $m 'MouseSensitivity' ([string]$s.sensitivity) 'String'
  SetReg $m 'MouseHoverTime' ([string]$s.hoverTime) 'String'
  SetReg $m 'DoubleClickSpeed' ([string]$s.doubleClick) 'String'
  SetReg 'HKCU:\Control Panel\Keyboard' 'KeyboardDelay' ([string]$s.kbDelay) 'String'
  SetReg 'HKCU:\Control Panel\Keyboard' 'KeyboardSpeed' ([string]$s.kbSpeed) 'String'
  SetReg 'HKCU:\Control Panel\Desktop' 'MenuShowDelay' ([string]$s.menuDelay) 'String'
  SetReg 'HKCU:\Control Panel\Desktop' 'WheelScrollLines' ([string]$s.wheelLines) 'String'

  $acc = 'HKCU:\Control Panel\Accessibility'
  SetHotkey "$acc\StickyKeys" 510 $s.noAccessibilityPopups
  SetHotkey "$acc\Keyboard Response" 126 $s.noAccessibilityPopups
  SetHotkey "$acc\ToggleKeys" 62 $s.noAccessibilityPopups

  SetReg 'HKCU:\Software\Microsoft\GameBar' 'AutoGameModeEnabled' ([int]$s.gameMode) 'DWord'
  SetReg 'HKCU:\Software\Microsoft\GameBar' 'AllowAutoGameMode' ([int]$s.gameMode) 'DWord'
  SetReg 'HKCU:\System\GameConfigStore' 'GameDVR_Enabled' ([int](-not $s.disableGameDVR)) 'DWord'
  SetReg 'HKCU:\Software\Microsoft\Windows\CurrentVersion\GameDVR' 'AppCaptureEnabled' ([int](-not $s.disableGameDVR)) 'DWord'
  SetReg 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Themes\Personalize' 'EnableTransparency' ([int](-not $s.disableTransparency)) 'DWord'
  SetReg 'HKCU:\Control Panel\Desktop\WindowMetrics' 'MinAnimate' ([string][int](-not $s.disableAnimations)) 'String'

  $script:fail = @()
  function Spi($a, $b, $c) {
    if (-not [MKO.Native]::SystemParametersInfo([uint32]$a, [uint32]$b, $c, 3)) { $script:fail += ('0x{0:X}' -f $a) }
  }
  $mouseArr = [int[]]@($(if ($off) { 0 } else { 6 }), $(if ($off) { 0 } else { 10 }), $(if ($off) { 0 } else { 1 }))
  Spi 0x0004 0 $mouseArr
  Spi 0x0071 0 ([IntPtr]$s.sensitivity)
  Spi 0x0067 $s.hoverTime ([IntPtr]::Zero)
  Spi 0x0069 $s.wheelLines ([IntPtr]::Zero)
  Spi 0x0017 $s.kbDelay ([IntPtr]::Zero)
  Spi 0x000B $s.kbSpeed ([IntPtr]::Zero)
  Spi 0x006B $s.menuDelay ([IntPtr]::Zero)
  Spi 0x1043 0 ([IntPtr][int](-not $s.disableAnimations))
  [MKO.Native]::SetDoubleClickTime([uint32]$s.doubleClick) | Out-Null

  if ($script:fail.Count -gt 0) {
    Write-Host ("Da ap dung xong - mot vai muc can dang xuat/dang nhap lai Windows: {0}" -f ($script:fail -join ', ')) -ForegroundColor Yellow
  } else {
    Write-Host 'Da ap dung thanh cong - co hieu luc ngay, khong can khoi dong lai!' -ForegroundColor Green
  }
}

function Show-MkoCurrent {
  function G($p, $n, $d) {
    $v = (Get-ItemProperty -Path $p -Name $n -ErrorAction SilentlyContinue).$n
    if ($null -eq $v) { $d } else { $v }
  }
  function HotkeyOff($p, $def) { $v = [int](G $p 'Flags' $def); (($v -band 4) -eq 0) }
  $acc = 'HKCU:\Control Panel\Accessibility'
  Write-Host ''
  Write-Host '== Cai dat hien tai ==' -ForegroundColor Cyan
  Write-Host ("Da tat gia toc chuot : {0}" -f ([int](G 'HKCU:\Control Panel\Mouse' 'MouseSpeed' 1) -eq 0))
  Write-Host ("Toc do con tro       : {0}/20" -f (G 'HKCU:\Control Panel\Mouse' 'MouseSensitivity' 10))
  Write-Host ("Do tre tooltip       : {0} ms" -f (G 'HKCU:\Control Panel\Mouse' 'MouseHoverTime' 400))
  Write-Host ("Toc do double-click  : {0} ms" -f (G 'HKCU:\Control Panel\Mouse' 'DoubleClickSpeed' 500))
  Write-Host ("Do tre lap phim      : {0}" -f (G 'HKCU:\Control Panel\Keyboard' 'KeyboardDelay' 1))
  Write-Host ("Toc do lap phim      : {0}" -f (G 'HKCU:\Control Panel\Keyboard' 'KeyboardSpeed' 31))
  Write-Host ("Tat popup tro nang   : {0}" -f ((HotkeyOff "$acc\StickyKeys" 510) -and (HotkeyOff "$acc\Keyboard Response" 126) -and (HotkeyOff "$acc\ToggleKeys" 62)))
  Write-Host ("Game Mode            : {0}" -f ([int](G 'HKCU:\Software\Microsoft\GameBar' 'AutoGameModeEnabled' 1) -ne 0))
  Write-Host ''
}

function Show-MkoMenu {
  Clear-Host
  Write-Host '========================================' -ForegroundColor Cyan
  Write-Host '   Mouse & Keyboard Optimizer - Menu' -ForegroundColor Cyan
  Write-Host '========================================' -ForegroundColor Cyan
  Write-Host ' 1. Ap dung profile: FPS / Game ban sung'
  Write-Host ' 2. Ap dung profile: Phan hoi nhanh (may yeu)'
  Write-Host ' 3. Ap dung profile: Van phong / Thoai mai'
  Write-Host ' 4. Khoi phuc mac dinh Windows'
  Write-Host ' 5. Xem cai dat hien tai'
  Write-Host ' 0. Thoat'
  Write-Host '========================================' -ForegroundColor Cyan
}

while ($true) {
  Show-MkoMenu
  $choice = Read-Host 'Chon so roi nhan Enter'
  switch ($choice) {
    '1' { Apply-MkoSettings $ProfileFps; Read-Host 'Nhan Enter de tiep tuc' | Out-Null }
    '2' { Apply-MkoSettings $ProfileLowlag; Read-Host 'Nhan Enter de tiep tuc' | Out-Null }
    '3' { Apply-MkoSettings $ProfileOffice; Read-Host 'Nhan Enter de tiep tuc' | Out-Null }
    '4' { Apply-MkoSettings $Defaults; Read-Host 'Nhan Enter de tiep tuc' | Out-Null }
    '5' { Show-MkoCurrent; Read-Host 'Nhan Enter de tiep tuc' | Out-Null }
    '0' { Write-Host 'Tam biet!' -ForegroundColor Cyan }
    default { Write-Host 'Lua chon khong hop le, thu lai.' -ForegroundColor Red; Start-Sleep -Seconds 1 }
  }
  if ($choice -eq '0') { break }
}

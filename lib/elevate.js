// Chay 1 doan PowerShell voi quyen Admin (UAC), tra ve JSON. Dung cho cac tweak HKLM
// (vd. buffer driver chuot/ban phim, tat Nagle's Algorithm) ma HKCU khong lam duoc.
// Co che: tien trinh khong-elevate ghi script that su ra file tam, roi tu Start-Process
// -Verb RunAs mo 1 PowerShell MOI co quyen Admin de chay file do; tien trinh Admin ghi
// ket qua JSON ra 1 file tam khac vi stdout cua no khong duoc tien trinh cha bat lai duoc;
// tien trinh cha doc file ket qua roi tra ve. Nguoi dung se thay hop thoai UAC hien len.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { runPS } = require('./ps');

let seq = 0;

async function runElevatedJSON(innerScript, timeout = 60000) {
  if (process.platform !== 'win32') throw new Error('Tính năng này chỉ chạy trên Windows.');
  const id = `${process.pid}-${Date.now()}-${seq++}`;
  const innerFile = path.join(os.tmpdir(), `mko-elev-in-${id}.ps1`);
  const outFile = path.join(os.tmpdir(), `mko-elev-out-${id}.json`);

  const innerBody = `
$ProgressPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$ErrorActionPreference = 'Stop'
$result = $null
try {
${innerScript}
} catch {
  $result = @{ ok = $false; error = $_.Exception.Message }
}
($result | ConvertTo-Json -Compress) | Out-File -FilePath '${outFile}' -Encoding utf8 -NoNewline
`;
  fs.writeFileSync(innerFile, '﻿' + innerBody, 'utf8');

  const outerScript = `
$inner = '${innerFile}'
$outFile = '${outFile}'
if (Test-Path $outFile) { Remove-Item -Path $outFile -Force -ErrorAction SilentlyContinue }
$result = $null
try {
  Start-Process -FilePath 'powershell.exe' -ArgumentList @('-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-WindowStyle','Hidden','-File',$inner) -Verb RunAs -WindowStyle Hidden -Wait
  if (Test-Path $outFile) {
    $result = Get-Content -Path $outFile -Raw
  } else {
    $result = (@{ ok = $false; error = 'Không nhận được phản hồi (có thể bạn đã bấm No trên hộp thoại UAC).' } | ConvertTo-Json -Compress)
  }
} catch {
  $result = (@{ ok = $false; error = 'Bạn đã từ chối cấp quyền Admin hoặc có lỗi khi mở hộp thoại UAC.' } | ConvertTo-Json -Compress)
}
Remove-Item -Path $inner -Force -ErrorAction SilentlyContinue
Remove-Item -Path $outFile -Force -ErrorAction SilentlyContinue
Write-Output $result
`;

  let out;
  try {
    out = await runPS(outerScript, timeout);
  } finally {
    fs.unlink(innerFile, () => {});
    fs.unlink(outFile, () => {});
  }
  if (!out) throw new Error('Không nhận được phản hồi từ tiến trình Admin.');
  let j;
  try { j = JSON.parse(out); } catch { throw new Error('Phản hồi không hợp lệ từ tiến trình Admin.'); }
  if (!j || !j.ok) throw new Error((j && j.error) || 'Không thực hiện được thao tác cần quyền Admin.');
  return j;
}

module.exports = { runElevatedJSON };

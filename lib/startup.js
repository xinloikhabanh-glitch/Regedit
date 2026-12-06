// Liet ke / bat-tat ung dung khoi dong cung Windows (Run key). Bat/tat giong Task Manager:
// ghi trang thai vao HKCU\...\Explorer\StartupApproved\Run, KHONG xoa muc goc, KHONG can Admin.
const { runJSON } = require('./ps');

const RUN = 'Software\\Microsoft\\Windows\\CurrentVersion\\Run';
const APPROVED = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\StartupApproved\\Run';

const LIST = `
$ErrorActionPreference = 'SilentlyContinue'
$ap = '${APPROVED}'
$skip = @('PSPath','PSParentPath','PSChildName','PSDrive','PSProvider')
$res = @()
foreach ($k in @(@('HKCU', 'HKCU:\\${RUN}'), @('HKLM', 'HKLM:\\${RUN}'))) {
  $props = Get-ItemProperty -Path $k[1]
  if (-not $props) { continue }
  foreach ($p in $props.PSObject.Properties) {
    if ($skip -contains $p.Name) { continue }
    $en = $true
    $b = (Get-ItemProperty -Path $ap -Name $p.Name).($p.Name)
    if ($b -is [byte[]] -and $b.Length -gt 0 -and (($b[0] -band 1) -eq 1)) { $en = $false }
    $res += [pscustomobject]@{ name = [string]$p.Name; scope = $k[0]; cmd = [string]$p.Value; enabled = $en }
  }
}
ConvertTo-Json -InputObject @($res) -Compress
`;

async function list() {
  const r = await runJSON(LIST);
  return { items: Array.isArray(r) ? r : [] };
}

async function toggle(name, enabled) {
  name = String(name || '');
  if (!name || name.length > 260) throw new Error('Tên không hợp lệ');
  const b64 = Buffer.from(name, 'utf8').toString('base64'); // truyen ten qua base64 -> khong chen ma duoc
  const r = await runJSON(`
$ErrorActionPreference = 'Stop'
try {
  $name = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('${b64}'))
  $a = Get-ItemProperty -Path 'HKCU:\\${RUN}' -Name $name -ErrorAction SilentlyContinue
  $b = Get-ItemProperty -Path 'HKLM:\\${RUN}' -Name $name -ErrorAction SilentlyContinue
  if (-not ($a -or $b)) { throw 'Không tìm thấy mục khởi động này' }
  $ap = '${APPROVED}'
  if (-not (Test-Path $ap)) { New-Item -Path $ap -Force | Out-Null }
  [byte[]]$bytes = New-Object byte[] 12
  if (${enabled ? '$false' : '$true'}) {
    $bytes[0] = 3
    $ft = [BitConverter]::GetBytes([DateTime]::UtcNow.ToFileTimeUtc())
    [Array]::Copy($ft, 0, $bytes, 4, 8)
  } else { $bytes[0] = 2 }
  New-ItemProperty -Path $ap -Name $name -PropertyType Binary -Value $bytes -Force | Out-Null
  Write-Output (@{ ok = $true } | ConvertTo-Json -Compress)
} catch { Write-Output (@{ ok = $false; error = $_.Exception.Message } | ConvertTo-Json -Compress) }
`);
  if (!r || !r.ok) throw new Error((r && r.error) || 'Không đổi được trạng thái');
  return {};
}

module.exports = { list, toggle };

const { execFile } = require('child_process');

const GUID_RE = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const ULTIMATE = 'e9a42b02-d5df-448d-aa00-03f14749eb61';

function pc(args) {
  if (process.platform !== 'win32') return Promise.reject(new Error('Tính năng này chỉ chạy trên Windows.'));
  return new Promise((resolve, reject) => {
    execFile('powercfg', args, { windowsHide: true, timeout: 15000, encoding: 'utf8' }, (e, out, err) =>
      e ? reject(new Error(String(err || e.message).trim())) : resolve(out));
  });
}

async function list() {
  const out = await pc(['/list']);
  const schemes = [];
  for (const line of out.split(/\r?\n/)) {
    const m = line.match(/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\s+\((.+?)\)(\s*\*)?\s*$/i);
    if (m) schemes.push({ guid: m[1].toLowerCase(), name: m[2], active: !!m[3] });
  }
  return { schemes };
}

async function set(guid) {
  if (!GUID_RE.test(String(guid))) throw new Error('GUID không hợp lệ');
  await pc(['/setactive', guid]);
  return list();
}

async function addUltimate() {
  await pc(['-duplicatescheme', ULTIMATE]);
  return list();
}

module.exports = { list, set, addUltimate };

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const ROOT = path.resolve(import.meta.dirname, '..');
const SRC = path.join(ROOT, 'src');
const DIST = path.join(ROOT, 'dist');

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

/**
 * Writes a deterministic ZIP archive with forward-slash entry names (safe for Firefox AMO & CWS).
 */
function writeZip(sourceDir, zipFilePath) {
  const entries = [];
  function walk(dir, relPrefix) {
    for (const dirent of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const full = path.join(dir, dirent.name);
      const rel = relPrefix ? `${relPrefix}/${dirent.name}` : dirent.name;
      if (dirent.isDirectory()) {
        walk(full, rel);
      } else {
        entries.push({ rel, data: fs.readFileSync(full) });
      }
    }
  }
  walk(sourceDir, '');

  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.rel, 'utf8');
    const uncompressed = entry.data;
    const compressed = zlib.deflateRawSync(uncompressed, { level: 9 });
    const useDeflate = compressed.length < uncompressed.length;
    const payload = useDeflate ? compressed : uncompressed;
    const method = useDeflate ? 8 : 0;
    const crc = crc32(uncompressed);

    const local = Buffer.alloc(30 + nameBuf.length);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6); // UTF-8
    local.writeUInt16LE(method, 8);
    local.writeUInt16LE(0, 10);
    local.writeUInt16LE(0x5421, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(payload.length, 18);
    local.writeUInt32LE(uncompressed.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);
    nameBuf.copy(local, 30);

    localParts.push(local, payload);

    const central = Buffer.alloc(46 + nameBuf.length);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(method, 10);
    central.writeUInt16LE(0, 12);
    central.writeUInt16LE(0x5421, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(payload.length, 20);
    central.writeUInt32LE(uncompressed.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE(0, 38);
    central.writeUInt32LE(offset, 42);
    nameBuf.copy(central, 46);

    centralParts.push(central);
    offset += local.length + payload.length;
  }

  const centralBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  fs.writeFileSync(zipFilePath, Buffer.concat([...localParts, centralBuf, eocd]));
}

function copyRuntimeFiles(targetDir) {
  fs.rmSync(targetDir, { recursive: true, force: true });
  fs.mkdirSync(targetDir, { recursive: true });
  const items = ['background.js', 'shared', 'content', 'options', 'icons'];
  for (const item of items) {
    fs.cpSync(path.join(SRC, item), path.join(targetDir, item), { recursive: true });
  }
}

const baseManifest = JSON.parse(fs.readFileSync(path.join(SRC, 'manifest.base.json'), 'utf8'));
const version = baseManifest.version;

fs.mkdirSync(DIST, { recursive: true });

// 1. Chrome / Edge / Brave target
const chromeDir = path.join(DIST, 'chrome');
copyRuntimeFiles(chromeDir);
const chromeManifest = {
  ...baseManifest,
  background: {
    service_worker: 'background.js'
  }
};
fs.writeFileSync(path.join(chromeDir, 'manifest.json'), JSON.stringify(chromeManifest, null, 2) + '\n');
const chromeZip = path.join(DIST, `uigrab-chrome-v${version}.zip`);
writeZip(chromeDir, chromeZip);

// 2. Firefox AMO target (strict MV3 + data_collection_permissions required since Nov 2025)
const firefoxDir = path.join(DIST, 'firefox');
copyRuntimeFiles(firefoxDir);
const firefoxManifest = {
  ...baseManifest,
  background: {
    scripts: ['background.js']
  },
  browser_specific_settings: {
    gecko: {
      id: 'uigrab@dekrov.com',
      strict_min_version: '142.0',
      data_collection_permissions: {
        required: ['none']
      }
    }
  }
};
fs.writeFileSync(path.join(firefoxDir, 'manifest.json'), JSON.stringify(firefoxManifest, null, 2) + '\n');
const firefoxZip = path.join(DIST, `uigrab-firefox-v${version}.zip`);
writeZip(firefoxDir, firefoxZip);

console.log(`Built Chrome bundle:  ${path.relative(ROOT, chromeZip)} (${fs.statSync(chromeZip).size} B)`);
console.log(`Built Firefox bundle: ${path.relative(ROOT, firefoxZip)} (${fs.statSync(firefoxZip).size} B)`);

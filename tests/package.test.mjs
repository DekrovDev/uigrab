import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');

function readPngDimensions(filePath) {
  const buf = fs.readFileSync(filePath);
  assert.equal(buf.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', `${filePath} must be PNG`);
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20)
  };
}

function readZipEntryNames(zipPath) {
  const buf = fs.readFileSync(zipPath);
  // Find End of Central Directory (0x06054b50)
  let eocdOffset = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65558); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  assert.notEqual(eocdOffset, -1, `${zipPath} must have EOCD`);
  const totalEntries = buf.readUInt16LE(eocdOffset + 10);
  let pos = buf.readUInt32LE(eocdOffset + 16);
  const names = [];
  for (let i = 0; i < totalEntries; i++) {
    assert.equal(buf.readUInt32LE(pos), 0x02014b50);
    const nameLen = buf.readUInt16LE(pos + 28);
    const extraLen = buf.readUInt16LE(pos + 30);
    const commentLen = buf.readUInt16LE(pos + 32);
    const name = buf.subarray(pos + 46, pos + 46 + nameLen).toString('utf8');
    names.push(name);
    pos += 46 + nameLen + extraLen + commentLen;
  }
  return names;
}

for (const target of ['chrome', 'firefox']) {
  test(`${target} manifest and package meet store MV3 rules`, () => {
    const dir = path.join(ROOT, 'dist', target);
    const manifestPath = path.join(dir, 'manifest.json');
    assert.ok(fs.existsSync(manifestPath), `${manifestPath} must exist`);
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

    assert.equal(manifest.manifest_version, 3);
    assert.ok(manifest.description.length <= 132, 'CWS short description max 132 chars');
    assert.ok(!manifest.permissions.includes('<all_urls>'));
    assert.deepEqual(manifest.permissions, ['activeTab', 'scripting', 'storage']);

    if (target === 'chrome') {
      assert.equal(manifest.background.service_worker, 'background.js');
      assert.equal(manifest.background.scripts, undefined);
    } else {
      assert.deepEqual(manifest.background.scripts, ['background.js']);
      assert.equal(manifest.background.service_worker, undefined);
      assert.equal(manifest.browser_specific_settings.gecko.id, 'uigrab@dekrov.com');
      assert.deepEqual(manifest.browser_specific_settings.gecko.data_collection_permissions.required, ['none']);
    }

    for (const [sizeStr, relPath] of Object.entries(manifest.icons)) {
      const fullIcon = path.join(dir, relPath);
      assert.ok(fs.existsSync(fullIcon), `Missing icon ${fullIcon}`);
      const dim = readPngDimensions(fullIcon);
      const expected = Number(sizeStr);
      assert.equal(dim.width, expected);
      assert.equal(dim.height, expected);
    }

    const zipPath = path.join(ROOT, 'dist', `uigrab-${target}-v${manifest.version}.zip`);
    assert.ok(fs.existsSync(zipPath), `${zipPath} must exist`);
    const entries = readZipEntryNames(zipPath);
    assert.ok(entries.includes('manifest.json'));
    assert.ok(entries.includes('background.js'));
    assert.ok(entries.includes('content/hud.js'));
    assert.ok(entries.includes('shared/extractor.js'));
    assert.ok(entries.every((name) => !name.includes('\\')), 'ZIP paths must use forward slashes');
    assert.ok(entries.every((name) => !name.includes('.git') && !name.includes('CHROMEWEBSTORE.md')));
  });
}

test('extension sources contain zero eval, new Function, or inline script tags', () => {
  const files = ['background.js', 'shared/extractor.js', 'content/hud.js', 'options/options.js'];
  for (const rel of files) {
    const src = fs.readFileSync(path.join(ROOT, 'src', rel), 'utf8');
    assert.equal(/\beval\s*\(/.test(src), false, `${rel} must not use eval()`);
    assert.equal(/\bnew\s+Function\b/.test(src), false, `${rel} must not use new Function()`);
  }
  const optHtml = fs.readFileSync(path.join(ROOT, 'src', 'options', 'options.html'), 'utf8');
  assert.equal(/onclick=|onload=|<script>\s*[^<]/i.test(optHtml), false, 'options.html must not contain inline JS');
});

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT_DIR = path.join(ROOT, 'src', 'icons');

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

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([len, typeBuf, data, crc]);
}

function encodePNG(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4 + 1;
  const raw = Buffer.alloc(height * stride);
  for (let y = 0; y < height; y++) {
    raw[y * stride] = 0;
    rgba.copy(raw, y * stride + 1, y * width * 4, (y + 1) * width * 4);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([sig, pngChunk('IHDR', ihdr), pngChunk('IDAT', idat), pngChunk('IEND', Buffer.alloc(0))]);
}

function sdRoundedRect(px, py, cx, cy, hw, hh, r) {
  const qx = Math.abs(px - cx) - (hw - r);
  const qy = Math.abs(py - cy) - (hh - r);
  const ox = Math.max(qx, 0);
  const oy = Math.max(qy, 0);
  return Math.hypot(ox, oy) + Math.min(Math.max(qx, qy), 0) - r;
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function blendPixel(buf, idx, r, g, b, a) {
  const sa = clamp01(a);
  if (sa <= 0) return;
  const da = buf[idx + 3] / 255;
  const outA = sa + da * (1 - sa);
  if (outA <= 0) return;
  buf[idx] = Math.round((r * sa + buf[idx] * da * (1 - sa)) / outA);
  buf[idx + 1] = Math.round((g * sa + buf[idx + 1] * da * (1 - sa)) / outA);
  buf[idx + 2] = Math.round((b * sa + buf[idx + 2] * da * (1 - sa)) / outA);
  buf[idx + 3] = Math.round(outA * 255);
}

/**
 * Generates an antialiased dark squircle UIGrab icon with glowing cyan-emerald UI corner brackets.
 */
function renderIcon(size) {
  const rgba = Buffer.alloc(size * size * 4);
  const ss = size <= 24 ? 4 : 3; // supersampling for sharp small icons
  const invSS2 = 1 / (ss * ss);

  const bgPad = size * 0.06;
  const bgR = size * 0.23;
  const innerPad = size * 0.255;
  const stroke = Math.max(1.3, size * 0.092);
  const bracketArm = size * 0.19;
  const dotR = Math.max(1.2, size * 0.095);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let accR = 0;
      let accG = 0;
      let accB = 0;
      let accA = 0;

      for (let sy = 0; sy < ss; sy++) {
        for (let sx = 0; sx < ss; sx++) {
          const px = x + (sx + 0.5) / ss;
          const py = y + (sy + 0.5) / ss;

          const dBg = sdRoundedRect(px, py, size / 2, size / 2, size / 2 - bgPad, size / 2 - bgPad, bgR);
          if (dBg > 0.7) continue;

          const covBg = clamp01(0.5 - dBg);
          const gy = clamp01(py / size);
          // Links_Dekrov obsidian gradient (#141417 -> #090909) with subtle top-left sheen
          const sheen = clamp01(1 - Math.hypot(px / size - 0.25, py / size - 0.18) * 1.45) * 0.08;
          let r = lerp(20, 9, gy) + 255 * sheen;
          let g = lerp(20, 9, gy) + 255 * sheen;
          let b = lerp(23, 10, gy) + 255 * sheen;

          // Specular metallic hairline border matching Links_Dekrov .avatar
          const borderDist = Math.abs(dBg + size * 0.025);
          if (borderDist < size * 0.025) {
            const ba = clamp01(1 - borderDist / (size * 0.025)) * lerp(0.32, 0.1, gy);
            r = lerp(r, 240, ba);
            g = lerp(g, 240, ba);
            b = lerp(b, 239, ba);
          }

          // Outer inspector selection brackets (4 corners) in metallic chrome (#b7bdc8 -> #ffffff -> #8d93a1)
          const minX = innerPad;
          const maxX = size - innerPad;
          const minY = innerPad;
          const maxY = size - innerPad;
          const hs = stroke * 0.5;

          const corners = [
            [minX, minY, 1, 1],
            [maxX, minY, -1, 1],
            [minX, maxY, 1, -1],
            [maxX, maxY, -1, -1]
          ];

          let bracketCov = 0;
          for (const [cx, cy, dx, dy] of corners) {
            const hCx = cx + dx * (bracketArm * 0.5);
            const hCy = cy;
            const dH = sdRoundedRect(px, py, hCx, hCy, bracketArm * 0.5 + hs, hs, hs * 0.6);

            const vCx = cx;
            const vCy = cy + dy * (bracketArm * 0.5);
            const dV = sdRoundedRect(px, py, vCx, vCy, hs, bracketArm * 0.5 + hs, hs * 0.6);

            const d = Math.min(dH, dV);
            bracketCov = Math.max(bracketCov, clamp01(0.5 - d));
          }

          if (bracketCov > 0) {
            const gradT = clamp01((px + py) / (2 * size));
            const br = lerp(245, 165, gradT);
            const bgC = lerp(245, 170, gradT);
            const bb = lerp(244, 180, gradT);
            r = lerp(r, br, bracketCov);
            g = lerp(g, bgC, bracketCov);
            b = lerp(b, bb, bracketCov);
          }

          // Center pearl-white UI card glyph + obsidian cutout dot
          const cardD = sdRoundedRect(px, py, size * 0.5, size * 0.5, size * 0.135, size * 0.105, size * 0.03);
          const cardCov = clamp01(0.5 - cardD);
          if (cardCov > 0) {
            r = lerp(r, 240, cardCov * 0.96);
            g = lerp(g, 240, cardCov * 0.96);
            b = lerp(b, 239, cardCov * 0.96);
          }

          const dotD = Math.hypot(px - size * 0.59, py - size * 0.58) - dotR;
          const dotCov = clamp01(0.5 - dotD);
          if (dotCov > 0) {
            r = lerp(r, 14, dotCov);
            g = lerp(g, 14, dotCov);
            b = lerp(b, 16, dotCov);
          }

          accR += r * covBg;
          accG += g * covBg;
          accB += b * covBg;
          accA += covBg;
        }
      }

      const idx = (y * size + x) * 4;
      const a = accA * invSS2;
      if (a > 0) {
        blendPixel(rgba, idx, accR / accA, accG / accA, accB / accA, a);
      }
    }
  }

  return rgba;
}

fs.mkdirSync(OUT_DIR, { recursive: true });
for (const size of [16, 48, 128]) {
  const rgba = renderIcon(size);
  const png = encodePNG(size, size, rgba);
  const target = path.join(OUT_DIR, `icon-${size}.png`);
  fs.writeFileSync(target, png);
  console.log(`Generated ${path.relative(ROOT, target)} (${size}x${size}, ${png.length} B)`);
}

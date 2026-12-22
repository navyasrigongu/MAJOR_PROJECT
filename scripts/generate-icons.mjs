import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

// Pure Node minimal PNG encoder for crisp solid-theme PWA icons with centered teal/amber mic emblem
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function generateIcon(size, maskable = false) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  const cx = size / 2;
  const cy = size / 2;
  const scale = maskable ? 0.72 : 0.88;

  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0; // filter none
    for (let x = 0; x < size; x++) {
      // Base #0D201E
      let r = 13, g = 32, b = 30, a = 255;

      const nx = (x - cx) / (size * 0.5 * scale);
      const ny = (y - cy) / (size * 0.5 * scale);
      const dist = Math.hypot(nx, ny);

      // Outer subtle ring #19332F
      if (dist > 0.76 && dist < 0.86) {
        r = 25; g = 51; b = 47;
      }
      // Mid soundwave ring #50C2B8
      if (dist > 0.58 && dist < 0.635) {
        r = 80; g = 194; b = 184;
      }
      // Microphone capsule #50C2B8
      const inMicRect = Math.abs(nx) < 0.16 && ny > -0.34 && ny < 0.08;
      const inMicTop = Math.hypot(nx, ny + 0.34) < 0.16;
      const inMicBot = Math.hypot(nx, ny - 0.08) < 0.16;
      if (inMicRect || inMicTop || inMicBot) {
        r = 80; g = 194; b = 184;
      }
      // Amber cradle arc #FBBF24
      const arcDist = Math.hypot(nx, ny - 0.02);
      if (ny >= -0.02 && arcDist > 0.25 && arcDist < 0.33) {
        r = 251; g = 191; b = 36;
      }
      // Stem & base #FBBF24
      if (Math.abs(nx) < 0.042 && ny >= 0.30 && ny <= 0.50) {
        r = 251; g = 191; b = 36;
      }
      if (Math.abs(nx) < 0.20 && ny >= 0.48 && ny <= 0.55) {
        r = 251; g = 191; b = 36;
      }

      const idx = rowStart + 1 + x * 4;
      raw[idx] = r;
      raw[idx + 1] = g;
      raw[idx + 2] = b;
      raw[idx + 3] = a;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', zlib.deflateSync(raw)),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

const outDir = path.resolve(process.cwd(), 'public');
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'pwa-192x192.png'), generateIcon(192, false));
fs.writeFileSync(path.join(outDir, 'pwa-512x512.png'), generateIcon(512, false));
fs.writeFileSync(path.join(outDir, 'pwa-maskable-512x512.png'), generateIcon(512, true));
fs.writeFileSync(path.join(outDir, 'apple-touch-icon.png'), generateIcon(180, true));
console.log('Generated PWA PNG icons in /public');

import fs from 'node:fs';
import path from 'node:path';

/**
 * Minimal pure-JS GIF89a encoder with LZW compression for generating
 * a crisp, looping animated "Thank You" sticker in public/thank-you-sticker.gif.
 */
function encodeGif89a(width, height, palette, frames, delayCs = 8) {
  const bytes = [];
  const pushStr = (s) => {
    for (let i = 0; i < s.length; i++) bytes.push(s.charCodeAt(i));
  };
  const push16 = (v) => {
    bytes.push(v & 0xff, (v >> 8) & 0xff);
  };

  // Header
  pushStr('GIF89a');
  // Logical Screen Descriptor
  push16(width);
  push16(height);
  // Global Color Table Flag (1), Color Res (7), Sort (0), Size of GCT (3 => 16 colors: 2^(3+1))
  bytes.push(0x80 | (7 << 4) | 3);
  bytes.push(0); // Background color index
  bytes.push(0); // Pixel aspect ratio

  // 16-color palette (padded to 16 entries)
  for (let i = 0; i < 16; i++) {
    const [r, g, b] = palette[i] || [0, 0, 0];
    bytes.push(r, g, b);
  }

  // Netscape 2.0 Application Extension for infinite looping
  bytes.push(0x21, 0xff, 11);
  pushStr('NETSCAPE2.0');
  bytes.push(3, 1, 0, 0, 0);

  for (const pixels of frames) {
    // Graphic Control Extension: transparent index 0, disposal 2 (restore to bg)
    bytes.push(0x21, 0xf9, 4);
    bytes.push((2 << 2) | 1); // disposal 2 + transparency flag 1
    push16(delayCs);
    bytes.push(0); // transparent color index 0
    bytes.push(0);

    // Image Descriptor
    bytes.push(0x2c);
    push16(0);
    push16(0);
    push16(width);
    push16(height);
    bytes.push(0); // No local color table

    // LZW Image Data (min code size = 4 for 16-color palette)
    const minCodeSize = 4;
    bytes.push(minCodeSize);
    const lzwBytes = lzwEncode(pixels, minCodeSize);
    for (let i = 0; i < lzwBytes.length; i += 255) {
      const chunk = lzwBytes.slice(i, i + 255);
      bytes.push(chunk.length, ...chunk);
    }
    bytes.push(0); // Block terminator
  }

  bytes.push(0x3b); // GIF Trailer
  return Buffer.from(bytes);
}

function lzwEncode(pixels, minCodeSize) {
  const clearCode = 1 << minCodeSize;
  const eoiCode = clearCode + 1;
  let codeSize = minCodeSize + 1;
  let nextCode = eoiCode + 1;
  let dict = new Map();

  const resetDict = () => {
    dict = new Map();
    for (let i = 0; i < clearCode; i++) {
      dict.set(String(i), i);
    }
    codeSize = minCodeSize + 1;
    nextCode = eoiCode + 1;
  };

  const out = [];
  let bitBuf = 0;
  let bitCount = 0;

  const writeBits = (code, size) => {
    bitBuf |= code << bitCount;
    bitCount += size;
    while (bitCount >= 8) {
      out.push(bitBuf & 0xff);
      bitBuf >>= 8;
      bitCount -= 8;
    }
  };

  resetDict();
  writeBits(clearCode, codeSize);

  let prefix = String(pixels[0]);
  for (let i = 1; i < pixels.length; i++) {
    const k = pixels[i];
    const combined = `${prefix},${k}`;
    if (dict.has(combined)) {
      prefix = combined;
    } else {
      writeBits(dict.get(prefix), codeSize);
      if (nextCode < 4096) {
        dict.set(combined, nextCode++);
        if (nextCode > 1 << codeSize && codeSize < 12) {
          codeSize++;
        }
      } else {
        writeBits(clearCode, codeSize);
        resetDict();
      }
      prefix = String(k);
    }
  }

  writeBits(dict.get(prefix), codeSize);
  writeBits(eoiCode, codeSize);
  if (bitCount > 0) out.push(bitBuf & 0xff);
  return out;
}

// 16-color vibrant sticker palette (index 0 = transparent)
const palette = [
  [0, 0, 0],         // 0: transparent
  [255, 255, 255],   // 1: crisp white sticker border
  [24, 24, 48],      // 2: deep navy outline
  [99, 102, 241],    // 3: indigo
  [139, 92, 246],    // 4: violet
  [236, 72, 153],    // 5: pink
  [251, 191, 36],    // 6: gold
  [253, 224, 71],    // 7: bright yellow
  [34, 211, 238],    // 8: cyan
  [52, 211, 153],    // 9: emerald
  [244, 114, 182],   // 10: soft pink
  [167, 139, 250],   // 11: lavender
  [254, 240, 138],   // 12: pale gold
  [15, 23, 42],      // 13: dark ink
  [248, 250, 252],   // 14: off-white highlight
  [244, 63, 94],     // 15: rose heart
];

const W = 200;
const H = 200;
const FRAME_COUNT = 20;

function drawCircle(buf, cx, cy, r, color) {
  const r2 = r * r;
  const x0 = Math.max(0, Math.floor(cx - r));
  const x1 = Math.min(W - 1, Math.ceil(cx + r));
  const y0 = Math.max(0, Math.floor(cy - r));
  const y1 = Math.min(H - 1, Math.ceil(cy + r));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy <= r2) {
        buf[y * W + x] = color;
      }
    }
  }
}

function drawStar(buf, cx, cy, outerR, color) {
  for (let y = Math.floor(cy - outerR); y <= Math.ceil(cy + outerR); y++) {
    for (let x = Math.floor(cx - outerR); x <= Math.ceil(cx + outerR); x++) {
      if (x < 0 || x >= W || y < 0 || y >= H) continue;
      const dx = Math.abs(x - cx);
      const dy = Math.abs(y - cy);
      if ((dx < outerR * 0.25 && dy <= outerR) || (dy < outerR * 0.25 && dx <= outerR) || dx + dy <= outerR * 0.55) {
        buf[y * W + x] = color;
      }
    }
  }
}

function drawHeart(buf, cx, cy, scale, color) {
  for (let y = Math.floor(cy - 1.5 * scale); y <= Math.ceil(cy + 1.5 * scale); y++) {
    for (let x = Math.floor(cx - 1.5 * scale); x <= Math.ceil(cx + 1.5 * scale); x++) {
      if (x < 0 || x >= W || y < 0 || y >= H) continue;
      const nx = (x - cx) / scale;
      const ny = -(y - cy) / scale;
      const v = Math.pow(nx * nx + ny * ny - 1, 3) - nx * nx * ny * ny * ny;
      if (v <= 0) {
        buf[y * W + x] = color;
      }
    }
  }
}

// Tiny 5x7 pixel bitmap font for "THANK YOU!"
const FONT = {
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  '!': ['00100', '00100', '00100', '00100', '00100', '00000', '00100'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
};

function drawText(buf, text, startX, startY, scale, color) {
  let cursorX = startX;
  for (const ch of text) {
    const glyph = FONT[ch] || FONT[' '];
    for (let row = 0; row < glyph.length; row++) {
      for (let col = 0; col < glyph[row].length; col++) {
        if (glyph[row][col] === '1') {
          for (let sy = 0; sy < scale; sy++) {
            for (let sx = 0; sx < scale; sx++) {
              const px = Math.round(cursorX + col * scale + sx);
              const py = Math.round(startY + row * scale + sy);
              if (px >= 0 && px < W && py >= 0 && py < H) {
                buf[py * W + px] = color;
              }
            }
          }
        }
      }
    }
    cursorX += 6 * scale;
  }
}

const frames = [];
for (let f = 0; f < FRAME_COUNT; f++) {
  const buf = new Uint8Array(W * H);
  const phase = (f / FRAME_COUNT) * Math.PI * 2;
  const bobY = Math.sin(phase) * 5;
  const heartPulse = 19 + Math.sin(phase * 2) * 2.5;

  // Outer sticker white border
  drawCircle(buf, 100, 100 + bobY, 72, 1);
  // Deep navy outline
  drawCircle(buf, 100, 100 + bobY, 66, 2);
  // Gradient-like layered badge body
  drawCircle(buf, 100, 100 + bobY, 62, 3);
  drawCircle(buf, 96, 94 + bobY, 54, 4);
  drawCircle(buf, 90, 88 + bobY, 36, 11);

  // Cute glowing heart emblem
  drawHeart(buf, 100, 79 + bobY, heartPulse + 2, 1);
  drawHeart(buf, 100, 79 + bobY, heartPulse, 15);
  drawCircle(buf, 93, 72 + bobY, 3.5, 14);

  // Ribbon banner for THANK YOU!
  const bannerY = Math.round(115 + bobY);
  for (let y = bannerY - 14; y <= bannerY + 14; y++) {
    for (let x = 22; x <= 178; x++) {
      if (y === bannerY - 14 || y === bannerY + 14 || x === 22 || x === 178) {
        buf[y * W + x] = 1;
      } else if (y === bannerY - 13 || y === bannerY + 13 || x === 23 || x === 177) {
        buf[y * W + x] = 2;
      } else {
        buf[y * W + x] = 6;
      }
    }
  }
  drawText(buf, 'THANK YOU!', 38, bannerY - 7, 2, 13);

  // Orbiting twinkling sparkles around the sticker
  const sparkles = [
    { a: phase, r: 82, c: 7, s: 7 + Math.sin(phase * 2) * 3 },
    { a: phase + Math.PI * 0.5, r: 84, c: 8, s: 6 + Math.cos(phase * 2) * 3 },
    { a: phase + Math.PI, r: 82, c: 10, s: 7 + Math.sin(phase * 2) * 3 },
    { a: phase + Math.PI * 1.5, r: 84, c: 9, s: 6 + Math.cos(phase * 2) * 3 },
  ];
  for (const sp of sparkles) {
    const sx = 100 + Math.cos(sp.a) * sp.r;
    const sy = 100 + Math.sin(sp.a) * sp.r * 0.88;
    drawStar(buf, sx, sy, sp.s, 1);
    drawStar(buf, sx, sy, Math.max(2, sp.s - 2), sp.c);
  }

  // Confetti dots
  const dots = [
    [35, 36 + Math.sin(phase + 1) * 5, 8],
    [166, 38 + Math.cos(phase + 2) * 5, 5],
    [32, 162 + Math.cos(phase) * 5, 6],
    [168, 160 + Math.sin(phase) * 5, 9],
  ];
  for (const [dx, dy, dc] of dots) {
    drawCircle(buf, dx, dy, 5, 1);
    drawCircle(buf, dx, dy, 3.5, dc);
  }

  frames.push(buf);
}

const outDir = path.resolve('public');
fs.mkdirSync(outDir, { recursive: true });
const outPath = path.join(outDir, 'thank-you-sticker.gif');
fs.writeFileSync(outPath, encodeGif89a(W, H, palette, frames, 7));
console.log(`Generated animated GIF sticker at ${outPath}`);

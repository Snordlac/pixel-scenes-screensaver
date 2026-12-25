import { deflateSync } from 'node:zlib';

/**
 * Pure-Node multi-size (16, 32, 48, 256px) PNG-in-ICO generator for retro pixel screensavers.
 * Zero npm dependencies; supports seasonal presets so future forks get matching icons automatically.
 */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodePngRgba(width, height, rgba) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowOff = y * (width * 4 + 1);
    raw[rowOff] = 0; // filter: None
    rgba.copy(raw, rowOff + 1, y * width * 4, (y + 1) * width * 4);
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const idat = deflateSync(raw, { level: 9 });
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    sig,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function hexToRgba(hex, alpha = 255) {
  const clean = hex.replace('#', '');
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
    alpha,
  ];
}

// 16x16 retro pixel-art Christmas tree under starry night sky (with snow & twinkling baubles)
const CHRISTMAS_ICON_16 = [
  '..KKKKKKKKKKKK..',
  '.KBBBBBBBBBBBBK.',
  'KBBWBBBYBBBBBWBK',
  'KBBBBBYGYBBBBBBK',
  'KBBBBBBYBBBBBBBK',
  'KBBBBBBGBBBBBBBK',
  'KBBBBBGrGBBBWBBK',
  'KBBBBGGGGGGBBBBK',
  'KBBBGGbGGyGGBBBK',
  'KBBGGGGGGGGGGKBK',
  'KBGGyGGrGGbGGGBK',
  'KGGGGGGGGGGGGGGK',
  'KWWWWWTTWWWWWWSK',
  'KWWWWWTTWWWWSSWK',
  '.KSSSSSSSSSSSSK.',
  '..KKKKKKKKKKKK..',
];

const WINTER_ICON_16 = [
  '..KKKKKKKKKKKK..',
  '.KBBBBBBBBBBBBK.',
  'KBBWBBBBBBBBBWBK',
  'KBBBBBBGBBBBBBBK',
  'KBBBBBGGGBBBBBBK',
  'KBBBBGGWGGGBBBBK',
  'KBBBGGGGGGGBWBBK',
  'KBBBBGGGGGGBBBBK',
  'KBBBGGWGGGGGBBBK',
  'KBBGGGGGGGGGGGBK',
  'KBGGGGGGWGGGGGBK',
  'KGGGGGGGGGGGGGGK',
  'KWWWWWTTWWWWWWSK',
  'KWWWWWTTWWWWSSWK',
  '.KSSSSSSSSSSSSK.',
  '..KKKKKKKKKKKK..',
];

const ICON_PRESETS = {
  christmas: {
    grid: CHRISTMAS_ICON_16,
    palette: {
      K: '#020617',
      B: '#0f172a',
      W: '#ffffff',
      S: '#dbeafe',
      G: '#3f6122',
      T: '#633714',
      Y: '#facc15',
      y: '#fde047',
      r: '#ef4444',
      b: '#38bdf8',
    },
  },
  winter: {
    grid: WINTER_ICON_16,
    palette: {
      K: '#020617',
      B: '#0f172a',
      W: '#ffffff',
      S: '#cbd5e1',
      G: '#2d5a4c',
      T: '#5c3a21',
    },
  },
};

function renderSpriteToRgba(grid, palette, targetSize) {
  const srcSize = grid.length;
  const rgba = Buffer.alloc(targetSize * targetSize * 4);
  for (let y = 0; y < targetSize; y++) {
    const sy = Math.min(srcSize - 1, Math.floor((y * srcSize) / targetSize));
    const row = grid[sy];
    for (let x = 0; x < targetSize; x++) {
      const sx = Math.min(srcSize - 1, Math.floor((x * srcSize) / targetSize));
      const ch = row[sx];
      const off = (y * targetSize + x) * 4;
      if (!ch || ch === '.') {
        rgba[off] = 0;
        rgba[off + 1] = 0;
        rgba[off + 2] = 0;
        rgba[off + 3] = 0;
      } else {
        const [r, g, b, a] = hexToRgba(palette[ch] ?? '#ffffff');
        rgba[off] = r;
        rgba[off + 1] = g;
        rgba[off + 2] = b;
        rgba[off + 3] = a;
      }
    }
  }
  return rgba;
}

/** Builds a crisp multi-resolution Windows .ico buffer using PNG-compressed icon frames. */
export function generatePixelIcoBuffer(presetName = 'christmas') {
  const preset = ICON_PRESETS[presetName] ?? ICON_PRESETS.christmas;
  const sizes = [16, 32, 48, 256];
  const pngFrames = sizes.map((sz) => ({
    size: sz,
    data: encodePngRgba(sz, sz, renderSpriteToRgba(preset.grid, preset.palette, sz)),
  }));

  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: ICO
  header.writeUInt16LE(pngFrames.length, 4);

  const dirEntries = [];
  let offset = 6 + pngFrames.length * 16;

  for (const frame of pngFrames) {
    const entry = Buffer.alloc(16);
    entry[0] = frame.size >= 256 ? 0 : frame.size;
    entry[1] = frame.size >= 256 ? 0 : frame.size;
    entry[2] = 0;
    entry[3] = 0;
    entry.writeUInt16LE(1, 4); // planes
    entry.writeUInt16LE(32, 6); // bpp
    entry.writeUInt32LE(frame.data.length, 8);
    entry.writeUInt32LE(offset, 12);
    dirEntries.push(entry);
    offset += frame.data.length;
  }

  return Buffer.concat([header, ...dirEntries, ...pngFrames.map((f) => f.data)]);
}

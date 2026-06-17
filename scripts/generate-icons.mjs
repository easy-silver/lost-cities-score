import { deflateSync } from 'zlib'
import { writeFileSync, mkdirSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const publicDir = join(__dirname, '..', 'public')
mkdirSync(publicDir, { recursive: true })

// ── PNG encoder (no deps) ──────────────────────────────────────────────────
const CRC_TABLE = (() => {
  const t = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1)
    t[n] = c
  }
  return t
})()

function crc32(buf) {
  let crc = 0xFFFFFFFF
  for (let i = 0; i < buf.length; i++) crc = (crc >>> 8) ^ CRC_TABLE[(crc ^ buf[i]) & 0xFF]
  return (crc ^ 0xFFFFFFFF) >>> 0
}

function pngChunk(type, data) {
  const t = Buffer.from(type, 'ascii')
  const lenBuf = Buffer.allocUnsafe(4); lenBuf.writeUInt32BE(data.length)
  const crcBuf = Buffer.allocUnsafe(4); crcBuf.writeUInt32BE(crc32(Buffer.concat([t, data])))
  return Buffer.concat([lenBuf, t, data, crcBuf])
}

function encodePNG(rgb, w, h) {
  const ihdr = Buffer.allocUnsafe(13)
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4)
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0

  const raw = Buffer.allocUnsafe(h * (1 + w * 3))
  for (let y = 0; y < h; y++) {
    raw[y * (1 + w * 3)] = 0
    for (let x = 0; x < w; x++) {
      const s = (y * w + x) * 3, d = y * (1 + w * 3) + 1 + x * 3
      raw[d] = rgb[s]; raw[d + 1] = rgb[s + 1]; raw[d + 2] = rgb[s + 2]
    }
  }

  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', deflateSync(raw, { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ])
}

// ── Drawing helpers ────────────────────────────────────────────────────────
function hex(c) { return [parseInt(c.slice(1,3),16), parseInt(c.slice(3,5),16), parseInt(c.slice(5,7),16)] }
const BG    = hex('#2C1A0A')
const GOLD  = hex('#DDB97A')
const MID   = hex('#3D2510')
const INNER = hex('#5C3A1A')

function setPixel(buf, w, x, y, c) {
  if (x < 0 || y < 0 || x >= w || y >= w) return
  const i = (y * w + x) * 3; buf[i] = c[0]; buf[i+1] = c[1]; buf[i+2] = c[2]
}

function fillRect(buf, w, x0, y0, x1, y1, c) {
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) setPixel(buf, w, x, y, c)
}

function fillCircle(buf, w, cx, cy, r, c) {
  const r2 = r * r
  for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++)
    for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++)
      if ((x - cx) ** 2 + (y - cy) ** 2 <= r2) setPixel(buf, w, x, y, c)
}

// 5×4 pixel-art glyphs
const GLYPHS = {
  L: [[1,0,0,0],[1,0,0,0],[1,0,0,0],[1,0,0,0],[1,1,1,1]],
  C: [[0,1,1,1],[1,0,0,0],[1,0,0,0],[1,0,0,0],[0,1,1,1]],
}

function drawChar(buf, w, char, ox, oy, scale, c) {
  const g = GLYPHS[char]; if (!g) return
  for (let row = 0; row < g.length; row++)
    for (let col = 0; col < g[row].length; col++)
      if (g[row][col])
        fillRect(buf, w, ox + col*scale, oy + row*scale, ox + (col+1)*scale, oy + (row+1)*scale, c)
}

// ── Icon renderer ──────────────────────────────────────────────────────────
function drawIcon(size) {
  const buf = new Uint8Array(size * size * 3)
  fillRect(buf, size, 0, 0, size, size, BG)

  const cx = size / 2, cy = size / 2
  const outerR = size * 0.43
  const ringW  = size * 0.045

  fillCircle(buf, size, cx, cy, outerR, GOLD)
  fillCircle(buf, size, cx, cy, outerR - ringW * 0.5, MID)
  fillCircle(buf, size, cx, cy, outerR - ringW, INNER)

  const scale  = Math.max(1, Math.round(size * 0.065))
  const charW  = 4 * scale
  const charH  = 5 * scale
  const gap    = Math.round(scale * 0.8)
  const startX = Math.round(cx - (charW * 2 + gap) / 2)
  const startY = Math.round(cy - charH / 2)

  drawChar(buf, size, 'L', startX, startY, scale, GOLD)
  drawChar(buf, size, 'C', startX + charW + gap, startY, scale, GOLD)

  return encodePNG(buf, size, size)
}

writeFileSync(join(publicDir, 'icon-192.png'), drawIcon(192))
writeFileSync(join(publicDir, 'icon-512.png'), drawIcon(512))
console.log('✓ icon-192.png, icon-512.png → public/')

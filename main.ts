// The Daily Record — a one-page newspaper summing up the world news of
// Saturday 5 December 2026, drawn pixel by pixel and saved as a PNG.
// Node standard library only. No clock, no randomness, no network:
// every run writes exactly the same bytes.

import { deflateSync } from "node:zlib";
import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

// ---------------------------------------------------------------- canvas

const PAGE_W = 1024;
const PAGE_H = 1024;

type Rgb = [number, number, number];

const PAPER: Rgb = [250, 247, 240];
const INK: Rgb = [22, 22, 22];
const NAVY: Rgb = [24, 42, 84];
const CRIMSON: Rgb = [172, 30, 30];
const GREY: Rgb = [96, 96, 96];
const WHITE: Rgb = [255, 255, 255];

const pixels = new Uint8Array(PAGE_W * PAGE_H * 3);

function paint(x: number, y: number, c: Rgb): void {
  if (x < 0 || y < 0 || x >= PAGE_W || y >= PAGE_H) return;
  const i = (y * PAGE_W + x) * 3;
  pixels[i] = c[0];
  pixels[i + 1] = c[1];
  pixels[i + 2] = c[2];
}

function rect(x: number, y: number, w: number, h: number, c: Rgb): void {
  for (let yy = y; yy < y + h; yy++)
    for (let xx = x; xx < x + w; xx++) paint(xx, yy, c);
}

function rule(x: number, y: number, w: number, thick: number, c: Rgb): void {
  rect(x, y, w, thick, c);
}

// ---------------------------------------------------------------- font
// A 5x7 bitmap typeface. Each glyph is seven rows of five bits.

const GLYPHS: Record<string, string[]> = {
  A: [".###.", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  B: ["####.", "#...#", "#...#", "####.", "#...#", "#...#", "####."],
  C: [".####", "#....", "#....", "#....", "#....", "#....", ".####"],
  D: ["####.", "#...#", "#...#", "#...#", "#...#", "#...#", "####."],
  E: ["#####", "#....", "#....", "####.", "#....", "#....", "#####"],
  F: ["#####", "#....", "#....", "####.", "#....", "#....", "#...."],
  G: [".####", "#....", "#....", "#.###", "#...#", "#...#", ".###."],
  H: ["#...#", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  I: [".###.", "..#..", "..#..", "..#..", "..#..", "..#..", ".###."],
  J: ["..###", "...#.", "...#.", "...#.", "...#.", "#..#.", ".##.."],
  K: ["#...#", "#..#.", "#.#..", "##...", "#.#..", "#..#.", "#...#"],
  L: ["#....", "#....", "#....", "#....", "#....", "#....", "#####"],
  M: ["#...#", "##.##", "#.#.#", "#.#.#", "#...#", "#...#", "#...#"],
  N: ["#...#", "##..#", "#.#.#", "#..##", "#...#", "#...#", "#...#"],
  O: [".###.", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  P: ["####.", "#...#", "#...#", "####.", "#....", "#....", "#...."],
  Q: [".###.", "#...#", "#...#", "#...#", "#.#.#", "#..#.", ".##.#"],
  R: ["####.", "#...#", "#...#", "####.", "#.#..", "#..#.", "#...#"],
  S: [".####", "#....", "#....", ".###.", "....#", "....#", "####."],
  T: ["#####", "..#..", "..#..", "..#..", "..#..", "..#..", "..#.."],
  U: ["#...#", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  V: ["#...#", "#...#", "#...#", "#...#", "#...#", ".#.#.", "..#.."],
  W: ["#...#", "#...#", "#...#", "#.#.#", "#.#.#", "##.##", "#...#"],
  X: ["#...#", ".#.#.", "..#..", "..#..", "..#..", ".#.#.", "#...#"],
  Y: ["#...#", ".#.#.", "..#..", "..#..", "..#..", "..#..", "..#.."],
  Z: ["#####", "....#", "...#.", "..#..", ".#...", "#....", "#####"],
  "0": [".###.", "#..##", "#.#.#", "##..#", "#...#", "#...#", ".###."],
  "1": ["..#..", ".##..", "..#..", "..#..", "..#..", "..#..", ".###."],
  "2": [".###.", "#...#", "....#", "...#.", "..#..", ".#...", "#####"],
  "3": ["####.", "....#", "....#", ".###.", "....#", "....#", "####."],
  "4": ["...#.", "..##.", ".#.#.", "#..#.", "#####", "...#.", "...#."],
  "5": ["#####", "#....", "####.", "....#", "....#", "#...#", ".###."],
  "6": [".###.", "#....", "#....", "####.", "#...#", "#...#", ".###."],
  "7": ["#####", "....#", "...#.", "..#..", "..#..", "..#..", "..#.."],
  "8": [".###.", "#...#", "#...#", ".###.", "#...#", "#...#", ".###."],
  "9": [".###.", "#...#", "#...#", ".####", "....#", "....#", ".###."],
  " ": [".....", ".....", ".....", ".....", ".....", ".....", "....."],
  ".": [".....", ".....", ".....", ".....", ".....", ".##..", ".##.."],
  ",": [".....", ".....", ".....", ".....", ".##..", ".##..", ".#..."],
  ";": [".....", ".##..", ".##..", ".....", ".##..", ".##..", ".#..."],
  ":": [".....", ".##..", ".##..", ".....", ".##..", ".##..", "....."],
  "-": [".....", ".....", ".....", "#####", ".....", ".....", "....."],
  "!": ["..#..", "..#..", "..#..", "..#..", "..#..", ".....", "..#.."],
  "?": [".###.", "#...#", "....#", "...#.", "..#..", ".....", "..#.."],
  "$": ["..#..", ".####", "#.#..", ".###.", "..#.#", "####.", "..#.."],
  "%": ["##...", "##..#", "....#", "...#.", "..#..", ".#...", "#..##"],
  "+": [".....", "..#..", "..#..", ".###.", "..#..", "..#..", "....."],
  "/": ["....#", "....#", "...#.", "..#..", ".#...", "#....", "#...."],
  "(": ["...#.", "..#..", ".#...", ".#...", ".#...", "..#..", "...#."],
  ")": [".#...", "..#..", "...#.", "...#.", "...#.", "..#..", ".#..."],
  "&": [".##..", "#..#.", "#.#..", ".#...", "#.#.#", "#..#.", ".##.#"],
  "'": [".##..", ".##..", ".#...", ".....", ".....", ".....", "....."],
};

const CELL_W = 6; // 5 px of glyph + 1 px of tracking, times the scale
const CELL_H = 9; // 7 px of glyph + 2 px of leading, times the scale

function textWidth(s: string, scale: number): number {
  return s.length * CELL_W * scale - scale;
}

function drawText(s: string, x: number, y: number, scale: number, c: Rgb): void {
  let cx = x;
  for (const ch of s.toUpperCase()) {
    const glyph = GLYPHS[ch] ?? GLYPHS["?"];
    for (let row = 0; row < 7; row++)
      for (let col = 0; col < 5; col++)
        if (glyph[row][col] === "#")
          rect(cx + col * scale, y + row * scale, scale, scale, c);
    cx += CELL_W * scale;
  }
}

function drawCentered(s: string, y: number, scale: number, c: Rgb): void {
  drawText(s, Math.round((PAGE_W - textWidth(s, scale)) / 2), y, scale, c);
}

function wrapWords(s: string, maxChars: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of s.split(" ")) {
    const next = line === "" ? word : line + " " + word;
    if (next.length > maxChars && line !== "") {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line !== "") lines.push(line);
  return lines;
}

// ---------------------------------------------------------------- png out

const crcTable: number[] = [];
for (let n = 0; n < 256; n++) {
  let v = n;
  for (let k = 0; k < 8; k++) v = v & 1 ? 0xedb88320 ^ (v >>> 1) : v >>> 1;
  crcTable.push(v >>> 0);
}

function crc32(buf: Buffer): number {
  let v = 0xffffffff;
  for (const byte of buf) v = crcTable[(v ^ byte) & 0xff] ^ (v >>> 8);
  return (v ^ 0xffffffff) >>> 0;
}

function chunk(kind: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(kind, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

function encodePng(): Buffer {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(PAGE_W, 0);
  header.writeUInt32BE(PAGE_H, 4);
  header[8] = 8; // bit depth
  header[9] = 2; // colour type: truecolour RGB
  const stride = PAGE_W * 3 + 1;
  const raw = Buffer.alloc(stride * PAGE_H);
  for (let y = 0; y < PAGE_H; y++) {
    raw[y * stride] = 0; // filter: none
    Buffer.from(pixels.buffer, y * PAGE_W * 3, PAGE_W * 3).copy(raw, y * stride + 1);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// ---------------------------------------------------------------- the page

const MARGIN = 36;
const COL_W = PAGE_W - MARGIN * 2; // 952

rect(0, 0, PAGE_W, PAGE_H, PAPER);
rect(14, 14, PAGE_W - 28, 3, INK);
rect(14, PAGE_H - 17, PAGE_W - 28, 3, INK);

let y = 30;

// Masthead
drawCentered("THE DAILY RECORD", y, 9, INK);
y += 7 * 9 + 8;
drawText("ALL THE NEWS OF ONE DAY, ON ONE PAGE", MARGIN, y, 2, GREY);
const volText = "VOL. 5 - NO. 340";
drawText(volText, PAGE_W - MARGIN - textWidth(volText, 2), y, 2, GREY);
y += CELL_H * 2 + 6;
rule(MARGIN, y, COL_W, 3, INK);
y += 12;

// Date band
rect(MARGIN, y, COL_W, 44, NAVY);
drawCentered("SATURDAY 5 DECEMBER 2026", y + 11, 3, WHITE);
y += 44 + 10;

// Lead story: the Hormuz crisis
drawText("STRAIT OF HORMUZ - MIDDLE EAST", MARGIN, y, 2, CRIMSON);
y += CELL_H * 2 + 6;
drawText("US F-16 DOWN NEAR HORMUZ", MARGIN, y, 5, INK);
y += 7 * 5 + 5;
drawText("PILOT SAFE, WAR FEARS GROW", MARGIN, y, 5, INK);
y += 7 * 5 + 8;
drawText("PILOT RESCUED AT SEA - STRIKES ON QESHM REPORTED", MARGIN, y, 3, CRIMSON);
y += CELL_H * 3 + 6;
for (const line of wrapWords(
  "A US F-16 crashed near the Strait of Hormuz; its pilot was rescued " +
    "by a drone boat off Oman, as Tehran warned the war could spin " +
    "out of control.",
  52
)) {
  drawText(line, MARGIN, y, 3, INK);
  y += CELL_H * 3;
}
y += 6;
rule(MARGIN, y, COL_W, 2, INK);
y += 12;

// Four stories in two columns
const HALF = (COL_W - 28) / 2; // 462

function story(
  x: number,
  top: number,
  kicker: string,
  headline: string[],
  body: string
): number {
  let cy = top;
  drawText(kicker, x, cy, 2, CRIMSON);
  cy += CELL_H * 2 + 4;
  for (const h of headline) {
    drawText(h, x, cy, 4, INK);
    cy += 7 * 4 + 2;
  }
  cy += 4;
  for (const line of wrapWords(body, 38)) {
    drawText(line, x, cy, 2, INK);
    cy += CELL_H * 2;
  }
  return cy;
}

const rowTop = y;
const leftEnd = story(
  MARGIN,
  rowTop,
  "CHINA",
  ["TUNNEL FIRE", "KILLS 26"],
  "A truck fire in a Fujian expressway tunnel killed 26 people, CCTV " +
    "said. The driver was arrested."
);
const rightEnd = story(
  MARGIN + HALF + 28,
  rowTop,
  "PAKISTAN",
  ["HOSTAGES SEIZED", "AT REKO DIQ MINE"],
  "Separatists seized 30 hostages at the mine; five people died and " +
    "about 950 were rescued."
);
y = Math.max(leftEnd, rightEnd) + 8;

const row2Top = y;
const left2End = story(
  MARGIN,
  row2Top,
  "UNITED STATES",
  ["FORT HOOD GUNMAN", "EXECUTED"],
  "The 2009 Fort Hood shooter died by firing squad - the first US " +
    "military execution since 1961."
);
const right2End = story(
  MARGIN + HALF + 28,
  row2Top,
  "UKRAINE",
  ["RUSSIAN STRIKES", "KILL FOUR IN KYIV"],
  "Russian missiles killed four in Kyiv as the West pressed Moscow " +
    "to name a date for peace talks."
);
y = Math.max(left2End, right2End) + 8;
rule(MARGIN, y, COL_W, 2, INK);
y += 10;

// In brief
drawText("THE WORLD IN BRIEF", MARGIN, y, 3, NAVY);
y += CELL_H * 3;

const briefs: Array<[string, string]> = [
  ["RUSSIA", "Blast at the Sarov federal nuclear centre kills five workers."],
  ["GAZA", "US to deploy some 500 troops by late January; floods wreck thousands of displacement tents."],
  ["CLIMATE", "WMO says a record super El Nino will run into 2027; 50 million more people face hunger risk."],
  ["HEALTH", "A twice-yearly HIV prevention jab at about $40 a year reaches patients in Zambia."],
  ["SPACE", "China's Tianwen-2 probe samples asteroid Kamoalewa."],
  ["GAMBIA", "Voters drop marbles into metal drums to choose their president."],
];

for (const [tag, text] of briefs) {
  drawText(tag, MARGIN, y, 2, CRIMSON);
  const tagW = textWidth(tag, 2) + 16;
  const lines = wrapWords(text, 66);
  drawText(lines[0], MARGIN + tagW, y, 2, INK);
  y += CELL_H * 2;
  for (const extra of lines.slice(1)) {
    drawText(extra, MARGIN + tagW, y, 2, INK);
    y += CELL_H * 2;
  }
  y += 2;
}

// Footer
const foot = "COMPILED FROM THE WIRE REPORTS OF SATURDAY 5 DECEMBER 2026";
rule(MARGIN, PAGE_H - 78, COL_W, 2, INK);
drawCentered(foot, PAGE_H - 62, 2, GREY);

// ---------------------------------------------------------------- write it

const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "out";
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "entry.png"), encodePng());

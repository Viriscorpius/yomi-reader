// Reproducible book icons with no image service or build dependency.
import { mkdir, writeFile } from "node:fs/promises";
import { deflateSync } from "node:zlib";
const directory = new URL("../public/icons/", import.meta.url);
await mkdir(directory, { recursive: true });
function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(name, data) {
  const type = Buffer.from(name), length = Buffer.alloc(4), crc = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  crc.writeUInt32BE(crc32(Buffer.concat([type, data])));
  return Buffer.concat([length, type, data, crc]);
}
for (const [name, size] of [["apple-touch-icon", 180], ["icon-192", 192], ["icon-512", 512], ["icon-maskable-512", 512]]) {
  const pixels = Buffer.alloc(size * (size * 3 + 1));
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size;
    let color = [238, 231, 217];
    const book = u > .24 && u < .76 && v > .29 && v < .70;
    if (book) color = [140, 89, 56];
    if (book && u > .265 && u < .735 && v > .315 && v < .665 && Math.abs(u - .5) > .012) color = [251, 236, 208];
    if (book && v > .37 && v < .59 && (v % .065) < .009 && ((u > .30 && u < .45) || (u > .55 && u < .70))) color = [140, 89, 56];
    pixels.set(color, y * (size * 3 + 1) + 1 + x * 3);
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0); header.writeUInt32BE(size, 4);
  header[8] = 8; header[9] = 2;
  await writeFile(new URL(`${name}.png`, directory), Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", header), chunk("IDAT", deflateSync(pixels)), chunk("IEND", Buffer.alloc(0)),
  ]));
}

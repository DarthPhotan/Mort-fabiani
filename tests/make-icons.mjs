// Génère les icônes (rideau et masque de théâtre) :  node tests/make-icons.mjs
import fs from 'node:fs';
import zlib from 'node:zlib';

function png(size) {
  const raw = Buffer.alloc((size * 3 + 1) * size);
  const inEllipse = (x, y, cx, cy, rx, ry) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const x = i / size, y = j / size;
      const fold = 0.85 + 0.15 * Math.cos(x * Math.PI * 12);
      let c = [110 * fold, 22 * fold, 38 * fold];
      if (inEllipse(x, y, 0.5, 0.48, 0.27, 0.33)) c = [232, 190, 92];
      const eye = inEllipse(x, y, 0.4, 0.42, 0.065, 0.038) || inEllipse(x, y, 0.6, 0.42, 0.065, 0.038);
      const mouth = inEllipse(x, y, 0.5, 0.6, 0.13, 0.085) && y > 0.6;
      if (eye || mouth) c = [60, 12, 20];
      raw.set(c.map(Math.round), j * (size * 3 + 1) + 1 + i * 3);
    }
  }
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const len = Buffer.alloc(4), crc = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    crc.writeUInt32BE(zlib.crc32(body));
    return Buffer.concat([len, body, crc]);
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(size, 0);
  head.writeUInt32BE(size, 4);
  head.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

for (const size of [180, 192, 512]) fs.writeFileSync(new URL(`../docs/icons/icon-${size}.png`, import.meta.url), png(size));

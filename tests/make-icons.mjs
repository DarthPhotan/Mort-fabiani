// Génère les icônes (une scène de théâtre) :  node tests/make-icons.mjs
import fs from 'node:fs';
import zlib from 'node:zlib';

// Couleur du point (x, y), entre 0 et 1 : une scène, ses rideaux et un projecteur.
function colorAt(x, y) {
  const fold = (u) => 0.82 + 0.18 * Math.cos(u * Math.PI * 22);
  const red = (k) => [170 * k, 28 * k, 55 * k];
  const gold = [240, 188, 70];
  // Cantonnière festonnée en haut.
  const hem = 0.2 + 0.045 * Math.abs(Math.sin(x * Math.PI * 5));
  if (y < hem) return y > hem - 0.022 ? gold : red(fold(x) * 0.9);
  // Rideaux ouverts, resserrés par une embrasse.
  const side = Math.min(x, 1 - x);
  const width = y < 0.56 ? 0.3 - 0.17 * ((y - 0.2) / 0.36) ** 2 : 0.13 + 0.1 * ((y - 0.56) / 0.22);
  if (y < 0.8 && side < width) {
    if (Math.abs(y - 0.56) < 0.018) return gold;
    return red(fold(side / width / 3.2));
  }
  // Plancher et bord de scène.
  if (y >= 0.78) {
    if (y > 0.9) return red(0.45);
    if (y > 0.875) return gold;
    const lit = ((x - 0.5) / 0.27) ** 2 + ((y - 0.815) / 0.045) ** 2 <= 1;
    const plank = Math.abs(Math.sin((x - 0.5) / (y - 0.55) * 9)) < 0.08 ? 0.75 : 1;
    return (lit ? [255, 214, 130] : [150, 95, 55]).map((c) => c * plank);
  }
  // Fond de scène et faisceau du projecteur.
  const beam = Math.abs(x - 0.5) < 0.05 + 0.3 * (y - 0.2);
  return beam ? [96 + 90 * y, 70 + 75 * y, 72 + 30 * y] : [38, 18, 34];
}

function png(size) {
  const raw = Buffer.alloc((size * 3 + 1) * size);
  const n = 3; // lissage : n × n échantillons par pixel
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const sum = [0, 0, 0];
      for (let a = 0; a < n * n; a++) {
        colorAt((i + ((a % n) + 0.5) / n) / size, (j + (Math.floor(a / n) + 0.5) / n) / size).forEach((c, k) => { sum[k] += c; });
      }
      raw.set(sum.map((c) => Math.min(255, Math.round(c / (n * n)))), j * (size * 3 + 1) + 1 + i * 3);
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

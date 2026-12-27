// Turns the source artwork in art-source/inyiak-harimau/ into the sizes the game loads, and records what exists.
// Run: npm run aset:inyiak
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import sharp from "sharp";

const FROM = "art-source/inyiak-harimau";
const TO = "public/assets/inyiak-harimau";
const PIECES = [
  { key: "coverLandscape", name: "cover-landscape", width: 2560, height: 1440, fit: "cover", quality: 80 },
  { key: "coverPortrait", name: "cover-portrait", width: 1200, height: 1800, fit: "cover", quality: 80 },
  { key: "logo", name: "logo", width: 1200, height: 800, fit: "inside", quality: 90, alpha: true },
  { key: "icon", name: "icon", width: 512, height: 512, fit: "cover", quality: 90 },
];

mkdirSync(TO, { recursive: true });
const manifest = {};
for (const { key, name, width, height, fit, quality, alpha } of PIECES) {
  const source = ["png", "webp", "jpg", "jpeg"].map((ext) => `${FROM}/${name}.${ext}`).find(existsSync);
  const out = `${TO}/${name}.webp`;
  if (source) {
    const meta = await sharp(source).metadata();
    if (alpha && !meta.hasAlpha) {
      console.warn(`${source}: tidak punya transparansi, dilewati. Hapus latar belakangnya dulu.`);
    } else {
      if (fit === "cover" && (meta.width < width || meta.height < height)) console.warn(`${source}: ${meta.width}x${meta.height} lebih kecil dari ${width}x${height}, akan diperbesar.`);
      const image = alpha ? sharp(source).trim() : sharp(source);
      await image.resize(width, height, { fit }).webp({ quality }).toFile(out);
    }
  }
  if (existsSync(out)) {
    const { width: w, height: h, size } = await sharp(out).metadata();
    manifest[key] = { src: `/assets/inyiak-harimau/${name}.webp`, width: w, height: h };
    console.log(`${name}: ${w}x${h}${size ? `, ${Math.round(size / 1024)} KB` : ""}`);
  } else {
    manifest[key] = null;
    console.log(`${name}: belum ada`);
  }
}
writeFileSync("src/config/inyiakArt.json", `${JSON.stringify(manifest, null, 2)}\n`);

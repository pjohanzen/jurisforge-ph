// Builds the installable-app icons from the Codal Cat artwork: node scripts/build-icons.mjs
import sharp from "sharp";

const SOURCE = "public/mascot/png/idle.png";
const CANVAS = "#F5F5F7";

async function icon(out, size, { scale, background }) {
  const inner = Math.round(size * scale);
  const cat = await sharp(SOURCE)
    .trim()
    .resize(inner, inner, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .toBuffer();
  await sharp({
    create: { width: size, height: size, channels: 4, background: background ?? { r: 0, g: 0, b: 0, alpha: 0 } },
  })
    .composite([{ input: cat, gravity: "centre" }])
    .png({ compressionLevel: 9 })
    .toFile(out);
  console.log(out);
}

for (const size of [192, 512]) {
  await icon(`public/icons/icon-${size}.png`, size, { scale: 0.96 });
  // Android may crop maskable icons to a circle 80% wide, so the cat stays well inside it.
  await icon(`public/icons/maskable-${size}.png`, size, { scale: 0.62, background: CANVAS });
}
await icon("src/app/icon.png", 64, { scale: 1 });
await icon("src/app/apple-icon.png", 180, { scale: 0.78, background: CANVAS });

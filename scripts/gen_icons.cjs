const fs = require('fs');
const sharp = require('sharp');

(async () => {
  fs.mkdirSync('assets', { recursive: true });

  if (fs.existsSync('assets/wku-logo.jpg')) {
    const roundedMask = Buffer.from(
      '<svg width="720" height="720"><rect x="0" y="0" width="720" height="720" rx="150" ry="150" fill="#ffffff"/></svg>'
    );
    const logoBadge = await sharp('assets/wku-logo.jpg')
      .resize(720, 720, { fit: 'cover' })
      .ensureAlpha()
      .composite([{ input: roundedMask, blend: 'dest-in' }])
      .png()
      .toBuffer();

    const iconRing = Buffer.from(
      '<svg width="1024" height="1024"><rect x="142" y="142" width="740" height="740" rx="160" ry="160" fill="none" stroke="#D4A24C" stroke-width="10" stroke-opacity="0.78"/></svg>'
    );
    await sharp({
      create: { width: 1024, height: 1024, channels: 4, background: '#183B2B' }
    })
      .composite([
        { input: logoBadge, left: 152, top: 152 },
        { input: iconRing, left: 0, top: 0 }
      ])
      .png()
      .toFile('assets/icon-only.png');
    console.log('✓ Built assets/icon-only.png from official WKU Gibi Gubae logo');

    const splashRing = Buffer.from(
      '<svg width="2732" height="2732"><rect x="996" y="996" width="740" height="740" rx="160" ry="160" fill="none" stroke="#D4A24C" stroke-width="10" stroke-opacity="0.78"/></svg>'
    );
    await sharp({
      create: { width: 2732, height: 2732, channels: 4, background: '#183B2B' }
    })
      .composite([
        { input: logoBadge, left: 1006, top: 1006 },
        { input: splashRing, left: 0, top: 0 }
      ])
      .png()
      .toFile('assets/splash.png');
    console.log('✓ Built assets/splash.png from official WKU Gibi Gubae logo');
  } else if (fs.existsSync('assets/logo.svg')) {
    await sharp('assets/logo.svg').resize(1024, 1024).png().toFile('assets/icon-only.png');
    if (fs.existsSync('assets/splash.svg')) {
      await sharp('assets/splash.svg').resize(2732, 2732).png().toFile('assets/splash.png');
    }
  }
})().catch((err) => {
  console.error(err);
  process.exit(1);
});

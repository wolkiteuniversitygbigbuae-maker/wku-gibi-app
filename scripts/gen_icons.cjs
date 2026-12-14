const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const PARCHMENT_BG = '#F5EFE6';

(async () => {
  fs.mkdirSync('assets', { recursive: true });

  const candidates = ['assets/app-icon.png', 'assets/app-icon.jpg', 'assets/app-icon.jpeg', 'assets/wku-logo.jpg'];
  const sourcePath = candidates.find((p) => fs.existsSync(p));
  if (!sourcePath) throw new Error('No icon source found in assets/');

  // 1. Master 1024x1024 full-bleed square icon
  const masterBuf = await sharp(sourcePath)
    .resize(1024, 1024, { fit: 'cover' })
    .png()
    .toBuffer();
  fs.writeFileSync('assets/icon-only.png', masterBuf);

  // 2. Seamless Android Adaptive Foreground (432x432) with soft radial blend onto #F5EFE6
  const softMask = Buffer.from(
    '<svg width="320" height="320">' +
      '<defs><radialGradient id="f" cx="50%" cy="50%" r="50%">' +
        '<stop offset="80%" stop-color="white" stop-opacity="1"/>' +
        '<stop offset="100%" stop-color="white" stop-opacity="0"/>' +
      '</radialGradient></defs>' +
      '<rect width="320" height="320" fill="url(#f)"/>' +
    '</svg>'
  );
  const fgInner = await sharp(masterBuf)
    .resize(320, 320, { fit: 'cover' })
    .ensureAlpha()
    .composite([{ input: softMask, blend: 'dest-in' }])
    .png()
    .toBuffer();

  const adaptiveFgMaster = await sharp({
    create: { width: 432, height: 432, channels: 4, background: { r: 245, g: 239, b: 230, alpha: 0 } }
  })
    .composite([{ input: fgInner, left: 56, top: 56 }])
    .png()
    .toBuffer();

  const resDir = 'android/app/src/main/res';

  // 3. Remove Capacitor default vector drawables that override PNG icons on Android 8+
  [
    'drawable/ic_launcher_background.xml',
    'drawable/ic_launcher_foreground.xml',
    'drawable-v24/ic_launcher_foreground.xml'
  ].forEach((rel) => {
    const full = path.join(resDir, rel);
    if (fs.existsSync(full)) fs.unlinkSync(full);
  });

  // 4. Write all Android mipmap densities
  const densities = [
    { dir: 'mipmap-mdpi', size: 48, fg: 108 },
    { dir: 'mipmap-hdpi', size: 72, fg: 162 },
    { dir: 'mipmap-xhdpi', size: 96, fg: 216 },
    { dir: 'mipmap-xxhdpi', size: 144, fg: 324 },
    { dir: 'mipmap-xxxhdpi', size: 192, fg: 432 }
  ];

  for (const d of densities) {
    const outDir = path.join(resDir, d.dir);
    fs.mkdirSync(outDir, { recursive: true });

    await sharp(masterBuf).resize(d.size, d.size).png().toFile(path.join(outDir, 'ic_launcher.png'));

    const rMask = Buffer.from(
      '<svg width="' + d.size + '" height="' + d.size + '"><circle cx="' + (d.size / 2) + '" cy="' + (d.size / 2) + '" r="' + (d.size / 2) + '" fill="#fff"/></svg>'
    );
    await sharp(masterBuf)
      .resize(d.size, d.size)
      .ensureAlpha()
      .composite([{ input: rMask, blend: 'dest-in' }])
      .png()
      .toFile(path.join(outDir, 'ic_launcher_round.png'));

    await sharp(adaptiveFgMaster)
      .resize(d.fg, d.fg)
      .png()
      .toFile(path.join(outDir, 'ic_launcher_foreground.png'));
  }

  // 5. Force Adaptive Icon XMLs to use Parchment (#F5EFE6) background + our PNG foreground
  const valuesDir = path.join(resDir, 'values');
  fs.mkdirSync(valuesDir, { recursive: true });
  fs.writeFileSync(
    path.join(valuesDir, 'ic_launcher_background.xml'),
    '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n  <color name="ic_launcher_background">' + PARCHMENT_BG + '</color>\n</resources>\n',
    'utf8'
  );

  const anydpiDir = path.join(resDir, 'mipmap-anydpi-v26');
  fs.mkdirSync(anydpiDir, { recursive: true });
  const adaptiveXml =
    '<?xml version="1.0" encoding="utf-8"?>\n' +
    '<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n' +
    '  <background android:drawable="@color/ic_launcher_background"/>\n' +
    '  <foreground android:drawable="@mipmap/ic_launcher_foreground"/>\n' +
    '</adaptive-icon>\n';
  fs.writeFileSync(path.join(anydpiDir, 'ic_launcher.xml'), adaptiveXml, 'utf8');
  fs.writeFileSync(path.join(anydpiDir, 'ic_launcher_round.xml'), adaptiveXml, 'utf8');

  // 6. Parchment Splash Screens (#F5EFE6) with centered emblem
  const splashMask = Buffer.from(
    '<svg width="760" height="760">' +
      '<defs><radialGradient id="s" cx="50%" cy="50%" r="50%">' +
        '<stop offset="80%" stop-color="white" stop-opacity="1"/>' +
        '<stop offset="100%" stop-color="white" stop-opacity="0"/>' +
      '</radialGradient></defs>' +
      '<rect width="760" height="760" fill="url(#s)"/>' +
    '</svg>'
  );
  const splashCenter = await sharp(masterBuf)
    .resize(760, 760, { fit: 'cover' })
    .ensureAlpha()
    .composite([{ input: splashMask, blend: 'dest-in' }])
    .png()
    .toBuffer();

  const splashBuf = await sharp({
    create: { width: 2732, height: 2732, channels: 4, background: PARCHMENT_BG }
  })
    .composite([{ input: splashCenter, left: 986, top: 986 }])
    .png()
    .toBuffer();

  const splashTargets = [
    ['drawable/splash.png', 480, 480],
    ['drawable-port-mdpi/splash.png', 320, 480],
    ['drawable-port-hdpi/splash.png', 480, 800],
    ['drawable-port-xhdpi/splash.png', 720, 1280],
    ['drawable-port-xxhdpi/splash.png', 960, 1600],
    ['drawable-port-xxxhdpi/splash.png', 1280, 1920],
    ['drawable-land-mdpi/splash.png', 480, 320],
    ['drawable-land-hdpi/splash.png', 800, 480],
    ['drawable-land-xhdpi/splash.png', 1280, 720],
    ['drawable-land-xxhdpi/splash.png', 1600, 960],
    ['drawable-land-xxxhdpi/splash.png', 1920, 1280]
  ];
  for (const [rel, w, h] of splashTargets) {
    const full = path.join(resDir, rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    await sharp(splashBuf).resize(w, h, { fit: 'cover' }).png().toFile(full);
  }

  console.log('✓ Replaced ALL Android launcher icons, adaptive XMLs (#F5EFE6) & splash screens from ' + sourcePath);
})().catch((err) => {
  console.error(err);
  process.exit(1);
});

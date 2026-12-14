const fs = require('fs');
const mode = process.argv[2] || 'web';
const num = process.env.GITHUB_RUN_NUMBER || '1';

if (mode === 'web') {
  const p = 'www/js/v5_profile_notify.js';
  let s = fs.readFileSync(p, 'utf8');
  s = s.replace(/const APP_BUILD_NUM = \d+;/, 'const APP_BUILD_NUM = ' + num + ';');
  s = s.replace(/const APP_VERSION_NAME = '[^']+';/, "const APP_VERSION_NAME = '5.0." + num + "';");
  fs.writeFileSync(p, s, 'utf8');
  console.log('✓ Stamped web version -> 5.0.' + num);
} else if (mode === 'android') {
  const g = 'android/app/build.gradle';
  let s = fs.readFileSync(g, 'utf8');
  s = s.replace(/versionCode\s+\d+/, 'versionCode ' + num);
  s = s.replace(/versionName\s+"[^"]+"/, 'versionName "5.0.' + num + '"');
  fs.writeFileSync(g, s, 'utf8');
  console.log('✓ Stamped Android versionCode=' + num + ', versionName=5.0.' + num);
}

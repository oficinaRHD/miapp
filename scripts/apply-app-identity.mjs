// Step 7a: app name "Asistente TCP-ONAT" + icon wiring. The image files come in the zip; this script only edits text files.
//  1. android/app/src/main/res/values/strings.xml: app_name and title_activity_main -> "Asistente TCP-ONAT" (the package id does NOT change, so updates still install over).
//  2. capacitor.config.ts / .json: appName.
//  3. .github/workflows/build-apk.yml: APK file and artifact name asistente-tcp-debug -> Asistente-TCP-ONAT (no spaces, safe in shell).
//  4. index.html: <link rel="icon" href="/output-image.ico" sizes="any">.
//  5. removes old launcher .webp files that would clash with the new .png ones.
// Run from the repository root:  node scripts/apply-app-identity.mjs
import { existsSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs';

const NAME = 'Asistente TCP-ONAT';
const problems = [];
const done = [];
function edit(path, fn, label) {
  if (!existsSync(path)) { problems.push(`${path} not found`); return; }
  const before = readFileSync(path, 'utf8');
  const after = fn(before);
  if (after === before) { console.log(`ALREADY  ${label}`); return; }
  writeFileSync(path, after);
  console.log(`PATCHED  ${label}`);
}

// 1. strings.xml
const STR = 'android/app/src/main/res/values/strings.xml';
if (!existsSync(STR)) problems.push(`${STR} not found`);
else {
  const s = readFileSync(STR, 'utf8');
  if (!/name="app_name"/.test(s)) problems.push('app_name not found in strings.xml');
  else edit(STR, (t) => t.replace(/(<string name="(?:app_name|title_activity_main)">)[^<]*(<\/string>)/g, `$1${NAME}$2`), 'strings.xml');
}

// 2. capacitor config
const cfg = ['capacitor.config.ts', 'capacitor.config.json'].filter(existsSync);
if (cfg.length === 0) problems.push('capacitor.config.* not found');
for (const c of cfg) edit(c, (t) => t.replace(/(appName\s*['"]?\s*:\s*)(['"])[^'"]*\2/, `$1$2${NAME}$2`), c);

// 3. workflow
edit('.github/workflows/build-apk.yml', (t) => t.replaceAll('asistente-tcp-debug', 'Asistente-TCP-ONAT'), 'build-apk.yml');

// 4. index.html favicon
edit('index.html', (t) => {
  const tag = '<link rel="icon" href="/output-image.ico" sizes="any">';
  if (t.includes(tag)) return t;
  if (/<link[^>]*rel=["']icon["'][^>]*>/.test(t)) return t.replace(/<link[^>]*rel=["']icon["'][^>]*>/, tag);
  return t.replace('</head>', `    ${tag}\n  </head>`);
}, 'index.html');

// 5. old webp launcher icons
const RES = 'android/app/src/main/res';
if (existsSync(RES)) {
  for (const d of readdirSync(RES).filter((x) => x.startsWith('mipmap-'))) {
    for (const f of readdirSync(`${RES}/${d}`)) {
      if (/^ic_launcher(_round|_foreground)?\.webp$/.test(f)) { unlinkSync(`${RES}/${d}/${f}`); done.push(`${d}/${f}`); }
    }
  }
}
console.log(done.length ? `REMOVED  ${done.length} old .webp icons` : 'ALREADY  no old .webp icons');

if (problems.length > 0) {
  console.log(`ERROR    ${problems.join('; ')}. Paste the file(s) named here.`);
  process.exit(1);
}
console.log('\nOK. Review with: git status && git diff --stat');

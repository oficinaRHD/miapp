// Step 8: signs the RELEASE build type with the same key as the debug one (signingConfigs.stable, from step 6c).
// Run once from the repository root:  node scripts/patch-release-signing.mjs
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const GR = 'android/app/build.gradle';
if (!existsSync(GR)) { console.log(`MISSING  ${GR}`); process.exit(1); }
let gr = readFileSync(GR, 'utf8');
if (!gr.includes('signingConfigs.stable')) {
  console.log('ERROR    signingConfigs.stable not found: apply m6-paso6c-v3 first (node scripts/patch-stable-install.mjs).');
  process.exit(1);
}
const re = /^([ \t]*)release\s*\{\s*\n/m;
const m = re.exec(gr);
if (!m) { console.log('ERROR    "release {" build type not found. Paste android/app/build.gradle.'); process.exit(1); }
const block = gr.slice(m.index, gr.indexOf('}', m.index + m[0].length + 400));
if (/signingConfig\s+signingConfigs\.stable/.test(gr.slice(m.index, m.index + 600).split('\n}\n')[0]) && block.includes('signingConfigs.stable')) {
  console.log('ALREADY  release signing');
  process.exit(0);
}
const i = m[1];
gr = gr.replace(re, (s) =>
  s +
  `${i}    if (System.getenv("KEYSTORE_PATH")) {\n` +
  `${i}        signingConfig signingConfigs.stable\n` +
  `${i}    }\n`);
writeFileSync(GR, gr);
console.log('PATCHED  release signing\n\nOK. Review with: git diff android');

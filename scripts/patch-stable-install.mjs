// Step 6c (v2): every APK is signed with YOUR keystore, so each new version installs OVER the previous one.
// Repository secrets used (names only here; values never leave GitHub):
//   ANDROID_KEYSTORE_BASE64, ANDROID_KEYSTORE_PASSWORD, ANDROID_KEY_ALIAS, ANDROID_KEY_PASSWORD (optional: defaults to the keystore password)
//  1. build-apk.yml: new step before "Build debug APK": decodes the keystore, exports env vars and VERSION_CODE=run_number.
//     The build FAILS if a required secret is missing (never a silent random key).
//  2. android/app/build.gradle: signingConfigs.stable (only when KEYSTORE_PATH is set), used by the debug build type; versionCode from VERSION_CODE.
//     Local builds (no env vars) behave as before.
// Run from the repository root:  node scripts/patch-stable-install.mjs
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const WF = '.github/workflows/build-apk.yml';
const GR = 'android/app/build.gradle';
for (const p of [WF, GR]) if (!existsSync(p)) { console.log(`MISSING  ${p}`); process.exit(1); }
let yml = readFileSync(WF, 'utf8');
let gr = readFileSync(GR, 'utf8');
const problems = [];

// --- 1. workflow
if (yml.includes('ANDROID_KEYSTORE_BASE64')) {
  console.log('ALREADY  workflow');
} else {
  const anchor = /( *)- name: Build debug APK\n/;
  const m = anchor.exec(yml);
  if (!m) problems.push('the "Build debug APK" step was not found');
  else {
    const i = m[1];
    const step =
      `${i}- name: Restore signing keystore\n` +
      `${i}  env:\n` +
      `${i}    ANDROID_KEYSTORE_BASE64: \${{ secrets.ANDROID_KEYSTORE_BASE64 }}\n` +
      `${i}    ANDROID_KEYSTORE_PASSWORD: \${{ secrets.ANDROID_KEYSTORE_PASSWORD }}\n` +
      `${i}    ANDROID_KEY_ALIAS: \${{ secrets.ANDROID_KEY_ALIAS }}\n` +
      `${i}    ANDROID_KEY_PASSWORD: \${{ secrets.ANDROID_KEY_PASSWORD }}\n` +
      `${i}  run: |\n` +
      `${i}    for v in ANDROID_KEYSTORE_BASE64 ANDROID_KEYSTORE_PASSWORD ANDROID_KEY_ALIAS; do\n` +
      `${i}      if [ -z "\${!v}" ]; then echo "::error::Secret $v is missing"; exit 1; fi\n` +
      `${i}    done\n` +
      `${i}    echo "$ANDROID_KEYSTORE_BASE64" | base64 -d > "$RUNNER_TEMP/signing.keystore"\n` +
      `${i}    echo "KEYSTORE_PATH=$RUNNER_TEMP/signing.keystore" >> "$GITHUB_ENV"\n` +
      `${i}    echo "KEYSTORE_PASSWORD=$ANDROID_KEYSTORE_PASSWORD" >> "$GITHUB_ENV"\n` +
      `${i}    echo "KEY_ALIAS=$ANDROID_KEY_ALIAS" >> "$GITHUB_ENV"\n` +
      `${i}    echo "KEY_PASSWORD=\${ANDROID_KEY_PASSWORD:-$ANDROID_KEYSTORE_PASSWORD}" >> "$GITHUB_ENV"\n` +
      `${i}    echo "VERSION_CODE=\${{ github.run_number }}" >> "$GITHUB_ENV"\n\n`;
    yml = yml.replace(anchor, step + m[0]);
    console.log('PATCHED  workflow');
  }
}

// --- 2. gradle
// NOTE: Groovy reads `versionCode (x).toInteger()` as `versionCode(x)` followed by `.toInteger()` on null, so parseInt is used.
const NEW_VC = 'versionCode Integer.parseInt(System.getenv("VERSION_CODE") ?: "1")';
const BROKEN_VC = 'versionCode (System.getenv("VERSION_CODE") ?: "1").toInteger()';
if (gr.includes(BROKEN_VC)) {
  gr = gr.replace(BROKEN_VC, NEW_VC);
  console.log('FIXED    versionCode (previous version of this script)');
}
if (gr.includes('KEYSTORE_PATH')) {
  console.log('ALREADY  signing in build.gradle');
} else {
  const hasDebug = /buildTypes\s*\{[\s\S]*?\bdebug\s*\{/.test(gr);
  const aOpen = /^android\s*\{\s*\n/m;
  const bOpen = /^([ \t]*)buildTypes\s*\{\s*\n/m;
  const vc = /versionCode\s+\d+/;
  if (hasDebug) problems.push('build.gradle already has a debug build type');
  if (!aOpen.test(gr)) problems.push('"android {" block not found');
  if (!bOpen.test(gr)) problems.push('"buildTypes {" block not found');
  if (!vc.test(gr)) problems.push('versionCode line not found');
  if (problems.length === 0) {
    gr = gr.replace(aOpen, (s) =>
      s +
      '    signingConfigs {\n' +
      '        stable {\n' +
      '            if (System.getenv("KEYSTORE_PATH")) {\n' +
      '                storeFile file(System.getenv("KEYSTORE_PATH"))\n' +
      '                storePassword System.getenv("KEYSTORE_PASSWORD")\n' +
      '                keyAlias System.getenv("KEY_ALIAS")\n' +
      '                keyPassword System.getenv("KEY_PASSWORD")\n' +
      '            }\n' +
      '        }\n' +
      '    }\n');
    gr = gr.replace(bOpen, (s, ind) =>
      s +
      `${ind}    debug {\n` +
      `${ind}        if (System.getenv("KEYSTORE_PATH")) {\n` +
      `${ind}            signingConfig signingConfigs.stable\n` +
      `${ind}        }\n` +
      `${ind}    }\n`);
    gr = gr.replace(vc, NEW_VC);
    console.log('PATCHED  build.gradle');
  }
}

if (problems.length > 0) {
  console.log(`ERROR    ${problems.join('; ')}. Nothing was changed; paste the file here.`);
  process.exit(1);
}
writeFileSync(WF, yml);
writeFileSync(GR, gr);
console.log('\nOK. Review with: git diff .github android');

// Bumps the app's patch version (package.json + app.json's expo.version) and
// the Android versionCode by one, run by .github/workflows/build-apk.yml on
// every push so each build gets its own version without anyone doing it by hand.
const fs = require('fs');

const pkgPath = 'package.json';
const appPath = 'app.json';
const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
const app = JSON.parse(fs.readFileSync(appPath, 'utf8'));

const bumpPatch = (v) => {
  const [major, minor, patch] = v.split('.').map(Number);
  return `${major}.${minor}.${(patch || 0) + 1}`;
};

const version = bumpPatch(pkg.version);
pkg.version = version;
app.expo.version = version;
app.expo.android = app.expo.android || {};
const versionCode = (app.expo.android.versionCode || 0) + 1;
app.expo.android.versionCode = versionCode;

fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n');
fs.writeFileSync(appPath, JSON.stringify(app, null, 2) + '\n');

console.log(`Bumped to version ${version} (versionCode ${versionCode})`);
if (process.env.GITHUB_OUTPUT) {
  fs.appendFileSync(process.env.GITHUB_OUTPUT, `version=${version}\nversionCode=${versionCode}\n`);
}

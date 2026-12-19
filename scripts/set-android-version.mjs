// Sets versionName (from package.json) and versionCode (the workflow run number) in the generated Android project.
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const { version } = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const code = Number(process.argv[2] || 1);
const gradle = path.join(root, 'android/app/build.gradle');
let text = fs.readFileSync(gradle, 'utf8');
text = text.replace(/versionCode \d+/, `versionCode ${code}`).replace(/versionName "[^"]*"/, `versionName "${version}"`);
fs.writeFileSync(gradle, text);
console.log(`Android version ${version} (${code})`);

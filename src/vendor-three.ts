// Copy three.js into ui/vendor/three so the browser can load it without a
// bundler. The UI is plain ES modules served as files, so the add-ons'
// `from 'three'` imports are rewritten to point at the copied build.
//
//   npm run vendor:three     (after changing the three version in package.json)

import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const from = join(root, 'node_modules', 'three');
const to = join(root, 'ui', 'vendor', 'three');

const build = ['build/three.module.js', 'build/three.core.js'];
const addons = ['examples/jsm/loaders/GLTFLoader.js', 'examples/jsm/utils/BufferGeometryUtils.js', 'examples/jsm/utils/SkeletonUtils.js'];

for (const file of build) {
  mkdirSync(dirname(join(to, file)), { recursive: true });
  copyFileSync(join(from, file), join(to, file));
}
for (const file of addons) {
  const out = join(to, file);
  mkdirSync(dirname(out), { recursive: true });
  const main = relative(dirname(out), join(to, 'build/three.module.js')).split('\\').join('/');
  const text = readFileSync(join(from, file), 'utf8').replace(/from\s+'three'/g, `from './${main}'`.replace('./../', '../'));
  writeFileSync(out, text);
}
copyFileSync(join(from, 'LICENSE'), join(to, 'LICENSE'));
const version = JSON.parse(readFileSync(join(from, 'package.json'), 'utf8')).version;
writeFileSync(join(to, 'VERSION'), `${version}\n`);
console.log(`three ${version} copied to ui/vendor/three (${build.length + addons.length} files).`);

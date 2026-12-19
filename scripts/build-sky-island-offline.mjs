import {build} from 'vite';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';

const root = new URL('../', import.meta.url);

const models = [
  'sky-island-school-seating.glb',
  'fantasy-mushroom-house.glb', 'stylized/Tree_Medium_Green.glb',
  'stylized/SM_Bush_01.glb', 'stylized/SM_Rose_Bush_Large_01.glb', 'stylized/SM_Lantern_Box.glb',
];
const encodedModels = await Promise.all(models.map(async name => [
  name,
  (await readFile(new URL('../public/models/' + name, import.meta.url))).toString('base64'),
]));
const [bundle] = await build({
  configFile: false,
  root: fileURLToPath(root),
  publicDir: false,
  build: {
    write: false,
    lib: {entry: fileURLToPath(new URL('src/courier.js', root)), name: 'SkyIsland', formats: ['iife']},
  },
});
const js = bundle.output.find(entry => entry.type === 'chunk')?.code;
const css = bundle.output.filter(entry=>entry.type==='asset'&&entry.fileName.endsWith('.css'))
  .map(entry=>entry.source).join('\n');
if (!js || !css) throw new Error('3D 空岛脚本或样式未成功构建。');
const license = await readFile(new URL('src/game/vendor/stylized-meadow/LICENSE', root), 'utf8');
const rockLicense = await readFile(new URL('src/game/vendor/rock-cliff-lab/LICENSE', root), 'utf8');
const threeLicense = await readFile(new URL('../LICENSE', import.meta.resolve('three')), 'utf8');
const script = `globalThis.skyIslandAssets = Object.fromEntries(${JSON.stringify(encodedModels)}.map(([name, data]) => {
  let bytes;
  if (Uint8Array.fromBase64) bytes = Uint8Array.fromBase64(data);
  else {
    const raw = atob(data);
    bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  }
  return [name, URL.createObjectURL(new Blob([bytes], {type: 'model/gltf-binary'}))];
}));\n${js}`;
const template = await readFile(new URL('sky-island.html', root), 'utf8');
const cover = await readFile(new URL('cover.png', root), 'base64');
const entry = /<script\b[^>]*\bsrc=["']\/?src\/courier\.js["'][^>]*>\s*<\/script>/i;
if (!entry.test(template)) throw new Error('找不到 3D 空岛入口脚本。');
const html = template
  .replace('src="./cover.png"', () => `src="data:image/png;base64,${cover}"`)
  .replace('</head>', () => `<!-- dedekpo/stylized-scene\n${license}\nmaxliebscher/threejs-procedural-rocks-cliffs\n${rockLicense}\nThree.js\n${threeLicense}-->\n<style>${css}</style></head>`)
  .replace(entry, () => `<script>${script.replace(/<\/script/gi, '<\\/script')}</script>`);
await mkdir(new URL('output/', root), {recursive: true});
await writeFile(new URL('output/sky-island-offline.html', root), html);
console.log('3D 空岛离线版已生成到 output/sky-island-offline.html');

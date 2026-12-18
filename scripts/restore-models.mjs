import {readFile, mkdir, writeFile} from 'node:fs/promises';
const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const prefix = 'globalThis.skyIslandAssets = Object.fromEntries(';
const start = html.indexOf(prefix) + prefix.length;
const end = html.indexOf('].map(', start) + 1;
if (html.indexOf(prefix) < 0 || end <= start) throw new Error('The release has no embedded model catalog.');
const root = new URL('../public/models/', import.meta.url);
for (const [name, data] of JSON.parse(html.slice(start, end))) {
  if (!/^[a-zA-Z0-9_/-]+\.glb$/.test(name) || name.includes('..') || name.startsWith('/')) throw new Error('Unexpected model name');
  const file = new URL(name, root);
  await mkdir(new URL('./', file), {recursive:true});
  await writeFile(file, Buffer.from(data, 'base64'));
}
console.log('Runtime models restored.');

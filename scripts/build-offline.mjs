import { readFile, readdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const project = new URL('../', import.meta.url);
const assetDirectory = new URL('assets/', project);
const assetUrls = {};
for (const name of (await readdir(assetDirectory)).filter(name => name.endsWith('.webp'))) {
  const bytes = await readFile(new URL(name, assetDirectory));
  assetUrls[name] = 'data:image/webp;base64,' + bytes.toString('base64');
}

const result = await build({
  entryPoints: [fileURLToPath(new URL('src/main.js', project))],
  bundle: true,
  write: false,
  format: 'iife',
  target: 'es2020',
  charset: 'utf8',
});
const script = result.outputFiles[0].text.replaceAll('</script', '<\\/script');

let styles = await readFile(new URL('styles.css', project), 'utf8');
let page = await readFile(new URL('index.html', project), 'utf8');
for (const [name, url] of Object.entries(assetUrls)) {
  styles = styles.replaceAll('assets/' + name, url);
  page = page.replaceAll('src="assets/' + name + '"', 'src="' + url + '"');
}
const scenery = Object.fromEntries(Object.entries(assetUrls)
  .filter(([name]) => [
    'wasteland.webp',
    'salt-canyon.webp',
    'radio-tower.webp',
  ].includes(name)));
page = page.replace('<link rel="stylesheet" href="styles.css">', () => '<style>\n' + styles + '\n</style>')
  .replace('<script type="module" src="src/main.js"></script>', '')
  .replace('</body>', () => '<script id="embedded-scenes" type="application/json">' +
    JSON.stringify(scenery) + '</script>\n<script>\n' + script + '\n</script>\n</body>');
await writeFile(new URL('игра.html', project), page);
process.stdout.write('Создана автономная игра.html.\n');

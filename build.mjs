import { readFileSync, writeFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
let html = readFileSync(join(root, 'template.html'), 'utf8');
const css = readFileSync(join(root, 'src/style.css'), 'utf8');
const jsFiles = ['data.js', 'sprites.js', 'iso.js', 'look.js', 'audio.js', 'game.js'];
const js = jsFiles.map(f => `/* ---- ${f} ---- */\n` + readFileSync(join(root, 'src', f), 'utf8')).join('\n\n');

html = html.replace('<link rel="stylesheet" href="src/style.css">', () => `<style>\n${css}\n</style>`);
html = html.replace('<!--SCRIPTS-->', () => `<script>\n${js}\n</script>`);
const out = join(root, 'index.html');
writeFileSync(out, html, 'utf8');
console.log(`built ${out} (${(statSync(out).size / 1024).toFixed(1)} KB)`);

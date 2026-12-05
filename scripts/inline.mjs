// Baut aus dist/ eine einzige index.html im Hauptordner (laeuft direkt auf GitHub Pages)
import {readFileSync, writeFileSync} from 'node:fs';
let html = readFileSync('dist/index.html', 'utf8');
const read = (p) => readFileSync('dist/' + p.replace(/^\.\//, ''), 'utf8');
let script = '';
html = html.replace(/<script type="module"[^>]*src="([^"]+)"[^>]*><\/script>/, (_, p) => {
  script = '<script type="module">' + read(p).replace(/<\/script/gi, '<\\/script') + '</script>';
  return '';
});
html = html.replace(/<link rel="stylesheet"[^>]*href="(\.\/[^"]+)"[^>]*>/g, (_, p) => '<style>' + read(p) + '</style>');
if (!script) throw new Error('Kein Skript gefunden');
html = html.replace('</body>', () => script + '\n</body>');
writeFileSync('index.html', html);

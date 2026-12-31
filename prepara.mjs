// Compone in _sito/ cio' che va online: pagine, libreria, caratteri e icone.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { Resvg } from '@resvg/resvg-js';

const S = '_sito', M = 'node_modules';
rmSync(S, { recursive: true, force: true });
for (const d of ['vendor', 'font', 'icone']) mkdirSync(`${S}/${d}`, { recursive: true });
for (const f of ['index.html', 'stile.css', 'manifest.webmanifest', 'sw.js', 'js', 'script', 'icone/icona.svg']) cpSync(f, `${S}/${f}`, { recursive: true });
cpSync(`${M}/@supabase/supabase-js/dist/umd/supabase.js`, `${S}/vendor/supabase.js`);
for (const [p, n] of [['bricolage-grotesque', 'bricolage'], ['instrument-sans', 'instrument']]) {
  cpSync(`${M}/@fontsource-variable/${p}/files/${p}-latin-wght-normal.woff2`, `${S}/font/${n}.woff2`);
  cpSync(`${M}/@fontsource-variable/${p}/LICENSE`, `${S}/font/LICENZA-${n}.txt`);
}
const svg = readFileSync('icone/icona.svg');
for (const lato of [180, 192, 512]) writeFileSync(`${S}/icone/icona-${lato}.png`, new Resvg(svg, { fitTo: { mode: 'width', value: lato } }).render().asPng());

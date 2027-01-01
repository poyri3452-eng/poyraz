// Oyunun tamamını tek bir index.html dosyasına toplar; çift tıklayınca internetsiz açılır.
// Kullanım: npm i --no-save esbuild && node tools/tek-dosya.mjs [çıktı yolu]
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const root = path.resolve(import.meta.dirname, '..'), out = path.resolve(process.argv[2] || path.join(root, 'dist/index.html'));
const esbuild = createRequire(path.join(process.env.ESBUILD_DIR || root, 'x.js'))('esbuild');
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
const T = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', json: 'application/json' };
const js = (await esbuild.build({ entryPoints: [root + '/js/giris.js'], bundle: true, minify: true, format: 'esm', target: 'es2022', charset: 'utf8', legalComments: 'inline', write: false, alias: { three: root + '/lib/three.module.min.js' } })).outputFiles[0].text.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
let html = fs.readFileSync(root + '/index.html', 'utf8');
// yazı tipleri (SIL OFL): yalnız latin ve latin-ext
const link = html.match(/<link rel="preconnect"[^>]*><link rel="stylesheet" href="([^"]+)">/); let css = '';
for (const m of (await (await fetch(link[1].replace(/&amp;/g, '&'), { headers: { 'user-agent': UA } })).text()).matchAll(/\/\* (latin|latin-ext) \*\/\s*(@font-face \{[^}]+\})/g)) { const u = m[2].match(/url\(([^)]+)\)/)[1], r = await fetch(u); if (!r.ok) throw new Error(u); css += m[2].replace(u, 'data:font/woff2;base64,' + Buffer.from(await r.arrayBuffer()).toString('base64')); }
if (!css) throw new Error('yazı tipi alınamadı');
const files = []; for (const d of ['data', 'data/ny', 'tex', 'tex/ny', 'cars', 'people']) for (const f of fs.readdirSync(path.join(root, d)).sort()) { const e = f.split('.').pop(); if (T[e] && !/^(sky_fog|t_leaf_)/.test(f)) files.push([d + '/' + f, e, fs.readFileSync(path.join(root, d, f))]); }
const packed = files.map(([p, e, b]) => `<script type="text/plain" data-f="${p}"${e === 'json' ? '' : ` data-t="${T[e]}"`}>${e === 'json' ? b.toString('utf8').replace(/</g, '\\u003c') : b.toString('base64')}</script>`).join('\n');
const pak = `globalThis.PAKET=p=>{const e=document.querySelector('script[data-f="'+p+'"]');if(!e)throw new Error(p+' pakette yok');const t=e.textContent;if(!e.dataset.t)return t;const s=atob(t),d=new Uint8Array(s.length);for(let i=0;i<d.length;i++)d[i]=s.charCodeAt(i);return URL.createObjectURL(new Blob([d],{type:e.dataset.t}))};`;
const put = (a, b) => { if (!html.includes(a)) throw new Error('bulunamadı: ' + a.slice(0, 60)); html = html.replace(a, () => b); };
put(link[0], `<style>${css}</style>`);
put(html.match(/<script type="importmap">.*?<\/script>\s*/s)[0], '');
const lic = `three.js (MIT)\n${fs.readFileSync(root + '/lib/' + fs.readdirSync(root + '/lib').find(f => /^LICENSE/.test(f)), 'utf8')}\nMicrosoft Rocketbox\n${fs.readFileSync(root + '/people/LICENSE.txt', 'utf8')}`.replace(/--/g, '- -');
put('<script type="module" src="./js/giris.js"></script>', `<!--\n${lic}\n-->\n${packed}\n<script>${pak}</script>\n<script type="module">${js}</script>`);
fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, html); console.log(out, (html.length / 1e6).toFixed(1) + ' MB', files.length + ' dosya');

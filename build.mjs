import { build } from 'esbuild'
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { album, chapters } from './src/album.js'

const read = (path) => readFileSync(path, 'utf8')
const covers = JSON.parse(read('assets/album/covers.json'))
if (new Set(album.map(({ id }) => id)).size !== album.length || Object.keys(covers).length !== album.length)
  throw Error('Album IDs and covers must match one-to-one')
if (chapters.some(chapter => chapter.items.length > chapters[0].items.length))
  throw Error('A page has more cards than there are positions on the tree')
mkdirSync('dist/album', { recursive: true })
for (const { id } of album) {
  const clip = id.startsWith('v')
  if (!covers[id]?.poster || Boolean(covers[id].seconds) !== clip) throw Error('Missing cover: ' + id)
  const name = id + (clip ? '.mp4' : '.webp')
  copyFileSync('assets/album/' + name, 'dist/album/' + name)
}
const bundle = await build({
  entryPoints: ['src/main.js'],
  write: false,
  bundle: true,
  define: { __ALBUM_COVERS__: JSON.stringify(covers) },
  format: 'iife',
  minify: true,
  target: 'es2020',
  legalComments: 'inline',
})
const licenses = [
  'node_modules/three/LICENSE',
  'licenses/attribution.txt',
  'licenses/greatvibes.txt',
  'licenses/longcang.txt',
  'licenses/notoserifsc.txt',
]
  .map(read)
  .join('\n\n')
const html = read('src/card.html')
  .replace('<div id="gifts"></div>', () => '<div id="gifts">' + read('src/gifts.svg') + '</div>')
  .replace('/* STYLES */', () => read('src/style.css'))
  .replace(/asset\(([\w-]+\.(webp|woff2))\)/g, (_, name, extension) => {
    const mime = extension === 'webp' ? 'image/webp' : 'font/woff2'
    return `data:${mime};base64,${readFileSync('assets/' + name).toString('base64')}`
  })
  .replace('/* CODE */', () => bundle.outputFiles[0].text.replace(/<\/script/gi, '<\\/script'))
  .replace('<!-- LICENSES -->', () => '<!--\n' + licenses.replaceAll('--', '—') + '\n-->')
writeFileSync('dist/index.html', html)
console.log(`dist/index.html · ${Buffer.byteLength(html)} bytes`)

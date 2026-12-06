// Varre public/models e gera src/modelos.json com tudo que você colocou lá.
// Rode sempre que adicionar/remover .glb:  npm run modelos
import fs from 'node:fs'
import path from 'node:path'
const base = 'public/models'
const res = {}
for (const pasta of fs.readdirSync(base)) {
  const dir = path.join(base, pasta)
  if (!fs.statSync(dir).isDirectory()) continue
  const lista = []
  const walk = (d) => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else if (/\.(glb|gltf)$/i.test(f)) lista.push('/' + path.relative('public', p).split(path.sep).join('/')) } }
  walk(dir)
  res[pasta] = lista
  console.log(`${pasta}: ${lista.length} modelos`)
}
fs.writeFileSync('src/modelos.json', JSON.stringify(res, null, 2))

// Varre public/models/** e põe cada .glb/.gltf novo no catálogo (public/data/catalogo.json) como RASCUNHO.
// Não apaga nem muda itens que já existem. Depois é só abrir o chat e dizer, por exemplo:
//   "preço <nome> 30"  e  "aprovar <nome>"
// Uso: npm run catalogar
import { readdirSync, readFileSync, writeFileSync, existsSync, statSync } from 'node:fs'
import { join, extname, basename, relative } from 'node:path'

const RAIZ = 'public/models', ARQ = 'public/data/catalogo.json'
const CATEGORIAS = { casas: 'casa', ruinas: 'ruina', natureza: 'natureza', criaturas: 'criatura', personagens: 'personagem' }
const LICENCAS = { casas: 'CC0 (Quaternius) — confira o pack', ruinas: 'CC0 (Quaternius) — confira o pack', natureza: 'CC0 (Quaternius) — confira o pack', criaturas: 'CC0 (Quaternius) — confira o pack', personagens: 'CC0 (Quaternius/KayKit) — confira o pack' }

function arquivos(dir) {
  if (!existsSync(dir)) return []
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n)
    return statSync(p).isDirectory() ? arquivos(p) : ['.glb', '.gltf'].includes(extname(n).toLowerCase()) ? [p] : []
  })
}
const slug = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '')
const bonito = (s) => { const t = s.replace(/[_-]+/g, ' ').trim(); return t[0].toUpperCase() + t.slice(1) }

const cat = existsSync(ARQ) ? JSON.parse(readFileSync(ARQ, 'utf8')) : { versao: 1, itens: [] }
const jaTem = new Set(cat.itens.map((i) => i.modelo).filter(Boolean))
const ids = new Set(cat.itens.map((i) => i.id))
let novos = 0
for (const f of arquivos(RAIZ)) {
  const url = '/models/' + relative(RAIZ, f).split('\\').join('/')
  if (jaTem.has(url)) continue
  const pasta = relative(RAIZ, f).split(/[\\/]/)[0]
  const nome = bonito(basename(f, extname(f)))
  let id = slug(nome), n = 2
  while (ids.has(id)) id = `${slug(nome)}_${n++}`
  ids.add(id)
  cat.itens.push({
    id, nome, categoria: CATEGORIAS[pasta] || 'decoracao', modelo: url, tamanho: [4, 4], craft: [], preco: null,
    fonte: `Pasta public/models/${pasta}`, licenca: LICENCAS[pasta] || 'verificar', status: 'rascunho',
  })
  novos++
}
writeFileSync(ARQ, JSON.stringify(cat, null, 1))
console.log(`${novos} modelo(s) novo(s) no catálogo (${cat.itens.length} no total) -> ${ARQ}`)
console.log('Dica: se você já abriu o jogo antes, digite "resetar catálogo" no chat para ele reler o arquivo.')

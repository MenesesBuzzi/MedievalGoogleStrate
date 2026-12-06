// Baixa o mapa real (OpenStreetMap) e converte para metros locais.
// Uso: npm run mapa            -> baixa todas as cidades
//      npm run mapa aquidauana -> baixa só uma
import fs from 'node:fs'

// bbox = [sul, oeste, norte, leste]. Ajuste à vontade.
const CIDADES = {
  aquidauana: { nome: 'Aquidauana + Anastácio', bbox: [-20.505, -55.835, -20.440, -55.760] },
  // Campo Grande inteira é enorme; começamos pelo Centro. Aumente o bbox se o PC aguentar.
  campogrande: { nome: 'Campo Grande (Centro)', bbox: [-20.475, -54.640, -20.440, -54.600] },
}

// Vários servidores: se um falhar ou devolver XML/HTML de erro, tenta o próximo.
const SERVIDORES = [
  process.env.OVERPASS,
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
].filter((v, i, a) => v && a.indexOf(v) === i)
const espera = (ms) => new Promise((r) => setTimeout(r, ms))

async function consultar(q) {
  for (let rodada = 1; rodada <= 3; rodada++) {
    for (const url of SERVIDORES) {
      try {
        const ctrl = new AbortController()
        const t = setTimeout(() => ctrl.abort(), 200000)
        const r = await fetch(url, {
          method: 'POST', signal: ctrl.signal,
          body: 'data=' + encodeURIComponent(q),
          headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'cidades-medievais/0.2 (jogo react)', Accept: 'application/json' },
        })
        clearTimeout(t)
        const texto = await r.text()
        if (r.ok && texto.trimStart().startsWith('{')) {
          const json = JSON.parse(texto)
          if (json.remark && !json.elements?.length) throw new Error(json.remark)
          return json
        }
        const motivo = (texto.match(/<remark>([\s\S]*?)<\/remark>/)?.[1] || texto.match(/<p>([\s\S]*?)<\/p>/)?.[1] || texto.slice(0, 120)).replace(/\s+/g, ' ').trim()
        console.warn(`    ${new URL(url).host} respondeu ${r.status}: ${motivo}`)
      } catch (e) {
        console.warn(`    ${new URL(url).host} falhou: ${e.name === 'AbortError' ? 'demorou demais' : e.message}`)
      }
    }
    console.warn(`    tentando de novo em ${rodada * 20}s...`)
    await espera(rodada * 20000)
  }
  throw new Error('Nenhum servidor Overpass respondeu. Tente mais tarde.')
}

// Divide o bbox em pedaços menores (servidor aceita melhor)
function pedacos([s, w, n, e], div = 2) {
  const out = []
  const dl = (n - s) / div, dw = (e - w) / div
  for (let i = 0; i < div; i++) for (let j = 0; j < div; j++)
    out.push([s + i * dl, w + j * dw, s + (i + 1) * dl, w + (j + 1) * dw].map((v) => +v.toFixed(5)))
  return out
}
const pedidas = process.argv.slice(2)
const alvo = pedidas.length ? pedidas : Object.keys(CIDADES)

function projetor(bbox) {
  const lat0 = (bbox[0] + bbox[2]) / 2, lon0 = (bbox[1] + bbox[3]) / 2
  const mLat = 111320, mLon = 111320 * Math.cos((lat0 * Math.PI) / 180)
  // x = leste, z = sul (convenção do three.js)
  return (lat, lon) => [+((lon - lon0) * mLon).toFixed(1), +(-(lat - lat0) * mLat).toFixed(1)]
}

function analisarPoligono(pts) {
  let cx = 0, cz = 0
  for (const [x, z] of pts) { cx += x; cz += z }
  cx /= pts.length; cz /= pts.length
  // aresta mais longa define a rotação
  let melhor = 0, ang = 0
  for (let i = 0; i < pts.length - 1; i++) {
    const dx = pts[i + 1][0] - pts[i][0], dz = pts[i + 1][1] - pts[i][1]
    const l = Math.hypot(dx, dz)
    if (l > melhor) { melhor = l; ang = Math.atan2(dz, dx) }
  }
  // tamanho aproximado no eixo da aresta
  const c = Math.cos(-ang), s = Math.sin(-ang)
  let minA = Infinity, maxA = -Infinity, minB = Infinity, maxB = -Infinity
  for (const [x, z] of pts) {
    const a = (x - cx) * c - (z - cz) * s, b = (x - cx) * s + (z - cz) * c
    minA = Math.min(minA, a); maxA = Math.max(maxA, a); minB = Math.min(minB, b); maxB = Math.max(maxB, b)
  }
  return { x: +cx.toFixed(1), z: +cz.toFixed(1), w: +(maxA - minA).toFixed(1), d: +(maxB - minB).toFixed(1), rot: +(-ang).toFixed(3) }
}

for (const id of alvo) {
  const cfg = CIDADES[id]
  if (!cfg) { console.error('Cidade desconhecida:', id); continue }
  console.log(`Baixando ${cfg.nome}...`)
  const vistos = new Set()
  const osm = { elements: [] }
  const partes = pedacos(cfg.bbox, Number(process.env.DIV || 2))
  for (const [k, [s, w, n, e]] of partes.entries()) {
    console.log(`  pedaço ${k + 1}/${partes.length}`)
    const q = `[out:json][timeout:180];(
    way["building"](${s},${w},${n},${e});
    way["highway"](${s},${w},${n},${e});
    way["natural"="water"](${s},${w},${n},${e});
    way["waterway"](${s},${w},${n},${e});
    way["leisure"="park"](${s},${w},${n},${e});
    way["landuse"~"grass|forest|meadow"](${s},${w},${n},${e});
    node["natural"="tree"](${s},${w},${n},${e});
  );out geom;`
    const res = await consultar(q)
    for (const el of res.elements) {
      const chave = el.type + el.id
      if (!vistos.has(chave)) { vistos.add(chave); osm.elements.push(el) }
    }
    await espera(3000)
  }
  const proj = projetor(cfg.bbox)
  const out = { nome: cfg.nome, bbox: cfg.bbox, casas: [], ruas: [], agua: [], verde: [], arvores: [] }
  for (const el of osm.elements) {
    if (el.type === 'node') { out.arvores.push(proj(el.lat, el.lon)); continue }
    if (!el.geometry) continue
    const pts = el.geometry.map((g) => proj(g.lat, g.lon))
    const t = el.tags || {}
    if (t.building) {
      const a = analisarPoligono(pts)
      if (a.w < 2 || a.d < 2) continue
      a.tipo = t.building
      out.casas.push(a)
    } else if (t.highway) {
      const larg = { motorway: 10, trunk: 9, primary: 8, secondary: 7, tertiary: 6, residential: 5, footway: 2, path: 1.5, track: 3 }[t.highway] ?? 4
      out.ruas.push({ l: larg, p: pts })
    } else if (t.natural === 'water' || t.waterway) {
      out.agua.push({ rio: !!t.waterway, l: t.waterway === 'river' ? 40 : 6, p: pts })
    } else {
      out.verde.push(pts)
    }
  }
  fs.writeFileSync(`public/data/${id}.json`, JSON.stringify(out))
  console.log(`  ok: ${out.casas.length} construções, ${out.ruas.length} ruas, ${out.agua.length} água, ${out.verde.length} áreas verdes`)
}

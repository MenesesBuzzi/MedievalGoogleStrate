// O OpenStreetMap das nossas cidades tem poucas casas mapeadas.
// Aqui completamos: casas ao longo das ruas onde não há nada, e muitas árvores nos terrenos vazios.
import { rng } from './estado.js'
import { criarGrade } from './colisao.js'
import { criarAgua, gradeLinhas } from './agua.js'

const RUAS_COM_CASA = new Set([4, 5, 6, 7]) // larguras de rua residencial/terciária/secundária/sem tipo

export function preencherMapa(mapa) {
  const r = rng(1234)
  const agua = criarAgua(mapa)
  const { distAgua } = agua
  const distRua = gradeLinhas(mapa.ruas)
  // REGRA: construção do mapa real que caiu dentro da água é descartada
  const casas = mapa.casas.filter((c) => distAgua(c.x, c.z) > 0).map((c) => ({ ...c, w: Math.min(c.w, 30), d: Math.min(c.d, 30) }))
  const ocup = criarGrade()
  for (const c of casas) ocup.caixa(c.x, c.z, c.w, c.d, c.rot)
  for (const p of agua.pontes) ocup.caixa(p.x, p.z, p.comp, p.larg + 4, p.rot)

  // 1) casas geradas dos dois lados das ruas
  const extras = []
  for (const rua of mapa.ruas) {
    if (!RUAS_COM_CASA.has(rua.l)) continue
    for (let i = 0; i < rua.p.length - 1; i++) {
      const [x1, z1] = rua.p[i], [x2, z2] = rua.p[i + 1]
      const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz)
      if (len < 10) continue
      const ux = dx / len, uz = dz / len, nx = -uz, nz = ux
      const rot = -Math.atan2(dz, dx)
      for (let t = 6; t < len - 6; t += 11 + r() * 6) for (const lado of [-1, 1]) {
        if (r() < 0.25) continue // terreno vazio
        const w = 7 + r() * 5, d = 6 + r() * 5, afast = rua.l / 2 + 2 + d / 2 + r() * 2
        const x = x1 + ux * t + nx * lado * afast, z = z1 + uz * t + nz * lado * afast
        // REGRAS: casa não fica em cima da rua, nem perto da água, nem encostada em outra
        if (distRua(x, z) < d / 2 + 1) continue
        if (distAgua(x, z) < Math.max(w, d) / 2 + 3) continue
        if (ocup.ocupado(x, z, Math.max(w, d) / 2 + 1)) continue
        const c = { x: +x.toFixed(1), z: +z.toFixed(1), w: +w.toFixed(1), d: +d.toFixed(1), rot: +rot.toFixed(3), tipo: 'gerada' }
        ocup.caixa(c.x, c.z, c.w, c.d, c.rot); extras.push(c)
      }
    }
  }
  const todas = casas.concat(extras).map((c, i) => ({ ...c, key: 'c' + i, seed: i }))

  // 2) árvores: as reais + muitas espalhadas no vazio + fileiras na beira das ruas
  const plantas = mapa.arvores.filter(([x, z]) => distAgua(x, z) > 0).map(([x, z]) => ({ x, z, t: 'arvore', s: 4 + r() * 4 }))
  for (const area of mapa.verde) for (let k = 0; k < Math.min(area.length * 6, 150); k++) {
    const a = area[Math.floor(r() * area.length)]
    const px = a[0] + (r() - 0.5) * 30, pz = a[1] + (r() - 0.5) * 30
    if (distAgua(px, pz) < 1) continue
    plantas.push({ x: px, z: pz, t: r() < 0.65 ? 'arvore' : 'arbusto', s: 1.5 + r() * 6 })
  }
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity
  for (const rua of mapa.ruas) for (const [x, z] of rua.p) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z) }
  if (!isFinite(minX)) { minX = minZ = -300; maxX = maxZ = 300 }
  // mapa grande = árvores um pouco mais espaçadas (máx. ~60 mil) para não pesar
  const area = (maxX - minX + 120) * (maxZ - minZ + 120)
  const PASSO = Math.max(9, Math.sqrt((area * 0.32) / 60000))
  for (let x = minX - 60; x < maxX + 60; x += PASSO) for (let z = minZ - 60; z < maxZ + 60; z += PASSO) {
    if (r() > 0.32) continue
    const px = x + r() * PASSO, pz = z + r() * PASSO
    if (distRua(px, pz) < 1.5 || distAgua(px, pz) < 1 || ocup.ocupado(px, pz, 1.5)) continue
    const tipo = r() < 0.6 ? 'arvore' : r() < 0.8 ? 'arbusto' : 'flor'
    plantas.push({ x: px, z: pz, t: tipo, s: tipo === 'arvore' ? 4 + r() * 6 : 0.6 + r() * 2 })
  }
  // mato e flores nascendo no meio das ruas abandonadas
  for (const rua of mapa.ruas) for (const [x, z] of rua.p) if (r() < 0.35 && distAgua(x, z) > 1)
    plantas.push({ x: x + (r() - 0.5) * rua.l, z: z + (r() - 0.5) * rua.l, t: r() < 0.35 ? 'flor' : 'arbusto', s: 0.5 + r() * 1.5 })

  // 3) colisões: casas + troncos das árvores
  plantas.forEach((p, i) => { p.key = 'p' + i; p.seed = i })
  const colisao = criarGrade()
  for (const c of todas) colisao.caixa(c.x, c.z, c.w, c.d, c.rot, c.key)
  for (const p of plantas) if (p.t === 'arvore') colisao.circulo(p.x, p.z, raioTronco(p), p.key)

  return { casas: todas, plantas, colisao, agua, distRua, extras: extras.length }
}

export const raioTronco = (p) => Math.max(0.35, p.s * 0.06)

// Junta as edições do admin (modo construção) com o mapa gerado.
export function aplicarEdicoes(base, ed) {
  const removidos = new Set(ed.removidos)
  const extra = criarGrade()
  const casas = base.casas.filter((c) => !removidos.has(c.key))
  const plantas = base.plantas.filter((p) => !removidos.has(p.key))
  const objetos = [] // itens do catálogo (cadeira, barril...) colocados pelo admin/Construtor
  for (const e of ed.adicionados) {
    const key = 'e' + e.id, seed = 1e6 + e.id
    if (e.tipo === 'objeto') { objetos.push(e); extra.circulo(e.x, e.z, Math.max(0.3, Math.min(e.w || 1, e.d || 1) / 2), key); continue }
    if (e.tipo === 'arvore') { const p = { x: e.x, z: e.z, t: 'arvore', s: e.s || 6, key, seed }; plantas.push(p); extra.circulo(p.x, p.z, raioTronco(p), key) }
    else { const c = { x: e.x, z: e.z, w: e.w, d: e.d, rot: e.rot, tipo: e.tipo, forma: e.tipo, key, seed }; casas.push(c); extra.caixa(c.x, c.z, c.w, c.d, c.rot, key) }
  }
  const colisao = {
    resolver(p, raio) { base.colisao.resolver(p, raio, removidos); extra.resolver(p, raio) },
    ocupado(x, z, folga) { return base.colisao.ocupado(x, z, folga, removidos) || extra.ocupado(x, z, folga) },
  }
  return { casas, plantas, colisao, objetos }
}

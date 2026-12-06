// Tudo sobre água: distância até rios/lagos, pontes automáticas e onde o jogador pode andar.
import { criarGrade } from './colisao.js'

// Grade de segmentos para medir rápido "quão longe estou da linha mais próxima" (ruas ou rios).
export function gradeLinhas(linhas) {
  const CEL = 25, g = new Map()
  for (const lin of linhas) for (let i = 0; i < lin.p.length - 1; i++) {
    const [x1, z1] = lin.p[i], [x2, z2] = lin.p[i + 1], seg = { x1, z1, x2, z2, m: lin.l / 2 }
    // insere o segmento (com sua largura) em todas as células que ele cruza
    const pad = Math.ceil(lin.l / 2 / CEL)
    const n = Math.ceil(Math.hypot(x2 - x1, z2 - z1) / (CEL / 2)) + 1
    const vistos = new Set()
    for (let k = 0; k <= n; k++) {
      const cx = Math.floor((x1 + ((x2 - x1) * k) / n) / CEL), cz = Math.floor((z1 + ((z2 - z1) * k) / n) / CEL)
      for (let a = -pad; a <= pad; a++) for (let b = -pad; b <= pad; b++) {
        const ch = cx + a + ',' + (cz + b)
        if (vistos.has(ch)) continue; vistos.add(ch)
        if (!g.has(ch)) g.set(ch, []); g.get(ch).push(seg)
      }
    }
  }
  // distância do ponto até a BORDA da linha mais próxima (negativo = em cima dela)
  return (x, z) => {
    let melhor = Infinity
    const cx = Math.floor(x / CEL), cz = Math.floor(z / CEL)
    for (let i = cx - 1; i <= cx + 1; i++) for (let j = cz - 1; j <= cz + 1; j++) for (const s of g.get(i + ',' + j) || []) {
      const dx = s.x2 - s.x1, dz = s.z2 - s.z1, l2 = dx * dx + dz * dz || 1
      const t = Math.max(0, Math.min(1, ((x - s.x1) * dx + (z - s.z1) * dz) / l2))
      melhor = Math.min(melhor, Math.hypot(x - (s.x1 + t * dx), z - (s.z1 + t * dz)) - s.m)
    }
    return melhor
  }
}

function dentroPoligono(x, z, p) {
  let dentro = false
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [xi, zi] = p[i], [xj, zj] = p[j]
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) dentro = !dentro
  }
  return dentro
}

function cruzamento(a1, a2, b1, b2) {
  const d1x = a2[0] - a1[0], d1z = a2[1] - a1[1], d2x = b2[0] - b1[0], d2z = b2[1] - b1[1]
  const den = d1x * d2z - d1z * d2x
  if (Math.abs(den) < 1e-9) return null
  const t = ((b1[0] - a1[0]) * d2z - (b1[1] - a1[1]) * d2x) / den
  const u = ((b1[0] - a1[0]) * d1z - (b1[1] - a1[1]) * d1x) / den
  if (t < 0 || t > 1 || u < 0 || u > 1) return null
  return { x: a1[0] + d1x * t, z: a1[1] + d1z * t }
}

export const PROFUNDIDADE = (largura) => Math.min(5, 1.5 + largura * 0.08)

export function criarAgua(mapa) {
  const rios = mapa.agua.filter((a) => a.rio)
  const lagos = mapa.agua.filter((a) => !a.rio && a.p.length > 3).map((a) => {
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity
    for (const [x, z] of a.p) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z) }
    return { p: a.p, minX, maxX, minZ, maxZ }
  })
  const distRio = gradeLinhas(rios)
  const distAgua = (x, z) => {
    for (const l of lagos) if (x > l.minX && x < l.maxX && z > l.minZ && z < l.maxZ && dentroPoligono(x, z, l.p)) return -1
    return distRio(x, z)
  }

  // Pontes: toda vez que um segmento de rua cruza um segmento de rio
  const pontes = []
  for (const rua of mapa.ruas) for (let i = 0; i < rua.p.length - 1; i++) {
    const a1 = rua.p[i], a2 = rua.p[i + 1]
    for (const rio of rios) for (let k = 0; k < rio.p.length - 1; k++) {
      const c = cruzamento(a1, a2, rio.p[k], rio.p[k + 1]); if (!c) continue
      if (pontes.some((p) => Math.hypot(p.x - c.x, p.z - c.z) < 12)) continue
      const ux = a2[0] - a1[0], uz = a2[1] - a1[1], ul = Math.hypot(ux, uz)
      const vx = rio.p[k + 1][0] - rio.p[k][0], vz = rio.p[k + 1][1] - rio.p[k][1], vl = Math.hypot(vx, vz)
      const seno = Math.abs((ux * vz - uz * vx) / (ul * vl)) || 1 // rua cruzando torta = ponte mais comprida
      pontes.push({ x: c.x, z: c.z, rot: -Math.atan2(uz, ux), comp: Math.min(rio.l / Math.max(seno, 0.35) + 10, 120), larg: Math.max(rua.l + 1.5, 3), fundo: PROFUNDIDADE(rio.l) })
    }
  }
  const gradePontes = criarGrade()
  for (const p of pontes) gradePontes.caixa(p.x, p.z, p.comp, p.larg, p.rot)
  const emPonte = (x, z) => gradePontes.ocupado(x, z, 0)

  return {
    rios, lagos, pontes, distAgua, emPonte,
    // o jogador não entra na água funda, só atravessa pela ponte
    bloqueia: (x, z) => distAgua(x, z) < -0.3 && !emPonte(x, z),
  }
}

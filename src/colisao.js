// Colisões simples em grade: caixas giradas (casas) e círculos (árvores).
const CEL = 20
export function criarGrade() {
  const g = new Map()
  const chave = (cx, cz) => cx + ',' + cz
  const inserir = (obj, raio) => {
    const x0 = Math.floor((obj.x - raio) / CEL), x1 = Math.floor((obj.x + raio) / CEL)
    const z0 = Math.floor((obj.z - raio) / CEL), z1 = Math.floor((obj.z + raio) / CEL)
    for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) {
      const k = chave(i, j); if (!g.has(k)) g.set(k, []); g.get(k).push(obj)
    }
  }
  const perto = (x, z) => {
    const out = new Set(), cx = Math.floor(x / CEL), cz = Math.floor(z / CEL)
    for (let i = cx - 1; i <= cx + 1; i++) for (let j = cz - 1; j <= cz + 1; j++) for (const o of g.get(chave(i, j)) || []) out.add(o)
    return out
  }
  return {
    caixa(x, z, w, d, rot, key) { inserir({ t: 'c', key, x, z, hw: w / 2, hd: d / 2, cos: Math.cos(rot), sin: Math.sin(rot) }, Math.hypot(w, d) / 2) },
    circulo(x, z, r, key) { inserir({ t: 'r', key, x, z, r }, r) },
    // objetos perto do ponto (para o modo construção achar o que apagar)
    perto,
    // true se um ponto (com folga) bate em algo
    ocupado(x, z, folga = 0, ignorar) {
      for (const o of perto(x, z)) if (!ignorar?.has(o.key) && bate(o, x, z, folga)) return true
      return false
    },
    // empurra a posição (objeto com x,z) para fora de tudo que encosta
    resolver(p, raio, ignorar) {
      for (let passo = 0; passo < 3; passo++) {
        let mexeu = false
        for (const o of perto(p.x, p.z)) {
          if (ignorar?.has(o.key)) continue
          const r = empurrar(o, p.x, p.z, raio)
          if (r) { p.x = r[0]; p.z = r[1]; mexeu = true }
        }
        if (!mexeu) break
      }
    },
  }
}

function local(o, x, z) {
  const dx = x - o.x, dz = z - o.z
  return [dx * o.cos - dz * o.sin, dx * o.sin + dz * o.cos]
}
function mundo(o, lx, lz) {
  return [o.x + lx * o.cos + lz * o.sin, o.z - lx * o.sin + lz * o.cos]
}
export function bate(o, x, z, folga) {
  if (o.t === 'r') return Math.hypot(x - o.x, z - o.z) < o.r + folga
  const [lx, lz] = local(o, x, z)
  return Math.abs(lx) < o.hw + folga && Math.abs(lz) < o.hd + folga
}
function empurrar(o, x, z, raio) {
  if (o.t === 'r') {
    const dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz), min = o.r + raio
    if (d >= min) return null
    if (d < 1e-4) return [o.x + min, z]
    return [o.x + (dx / d) * min, o.z + (dz / d) * min]
  }
  const [lx, lz] = local(o, x, z)
  const px = Math.max(-o.hw, Math.min(o.hw, lx)), pz = Math.max(-o.hd, Math.min(o.hd, lz))
  const dx = lx - px, dz = lz - pz, d = Math.hypot(dx, dz)
  if (d > 1e-4) {
    if (d >= raio) return null
    return mundo(o, px + (dx / d) * raio, pz + (dz / d) * raio)
  }
  // dentro da caixa: sai pelo lado mais próximo
  const sx = o.hw - Math.abs(lx), sz = o.hd - Math.abs(lz)
  if (sx < sz) return mundo(o, Math.sign(lx || 1) * (o.hw + raio), lz)
  return mundo(o, lx, Math.sign(lz || 1) * (o.hd + raio))
}

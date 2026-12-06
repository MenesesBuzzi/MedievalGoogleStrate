import { useEffect, useState } from 'react'
import * as THREE from 'three'
import { bate } from './colisao.js'

export const TAMANHOS = { P: [7, 6], M: [10, 8], G: [15, 11] }

// Modo construção (só admin): mostra um "fantasma" onde o mouse aponta.
// Verde = pode construir, vermelho = proibido (rua, água, ponte ou em cima de outra coisa).
// Clique = coloca / apaga. R = gira 15°.
export default function Construcao({ ferramenta, tamanho, casas, plantas, colisao, agua, distRua, edicoes, onEditar }) {
  const [mira, setMira] = useState(null)
  const [rot, setRot] = useState(0)
  useEffect(() => {
    const t = (e) => { if (e.target.tagName === 'INPUT') return; if (e.key.toLowerCase() === 'r') setRot((r) => r + Math.PI / 12) }
    addEventListener('keydown', t); return () => removeEventListener('keydown', t)
  }, [])

  const [w, d] = TAMANHOS[tamanho] || TAMANHOS.M
  const ehCasa = ferramenta === 'casa' || ferramenta === 'ruina'

  // REGRAS de onde pode construir
  function permitido(x, z) {
    if (ferramenta === 'apagar') return !!acharAlvo(x, z)
    const raio = ehCasa ? Math.max(w, d) / 2 : 0.8
    if (agua.distAgua(x, z) < raio + 2) return false        // longe da água
    if (agua.emPonte(x, z)) return false                      // nada em cima da ponte
    if (distRua(x, z) < (ehCasa ? Math.min(w, d) / 2 + 0.5 : 0.5)) return false // não bloqueia rua
    // não encosta em outra casa/árvore: testa o centro e os 4 cantos
    if (colisao.ocupado(x, z, 0.5)) return false
    if (ehCasa) {
      const c = Math.cos(rot), s = Math.sin(rot)
      for (const [a, b] of [[w / 2, d / 2], [-w / 2, d / 2], [w / 2, -d / 2], [-w / 2, -d / 2]])
        if (colisao.ocupado(x + a * c + b * s, z - a * s + b * c, 0.3)) return false
    }
    return true
  }

  function acharAlvo(x, z) {
    for (const c of casas) {
      if (Math.abs(c.x - x) > 40 || Math.abs(c.z - z) > 40) continue
      const o = { t: 'c', x: c.x, z: c.z, hw: c.w / 2, hd: c.d / 2, cos: Math.cos(c.rot), sin: Math.sin(c.rot) }
      if (bate(o, x, z, 0)) return c
    }
    let melhor = null, dm = 2.5
    for (const p of plantas) { const dd = Math.hypot(p.x - x, p.z - z); if (dd < dm) { dm = dd; melhor = p } }
    return melhor
  }

  function clicar(e) {
    e.stopPropagation()
    const { x, z } = e.point
    if (!permitido(x, z)) return
    const ed = { ...edicoes, removidos: [...edicoes.removidos], adicionados: [...edicoes.adicionados] }
    if (ferramenta === 'apagar') {
      const alvo = acharAlvo(x, z)
      if (alvo.key.startsWith('e')) ed.adicionados = ed.adicionados.filter((a) => 'e' + a.id !== alvo.key)
      else ed.removidos.push(alvo.key)
    } else {
      const id = ed.proxId || 1
      ed.proxId = id + 1
      ed.adicionados.push(ehCasa
        ? { id, tipo: ferramenta, x: +x.toFixed(1), z: +z.toFixed(1), w, d, rot: +rot.toFixed(3) }
        : { id, tipo: 'arvore', x: +x.toFixed(1), z: +z.toFixed(1), s: 5 + Math.random() * 4 })
    }
    onEditar(ed)
  }

  const ok = mira && permitido(mira.x, mira.z)
  const cor = ok ? '#4cff7a' : '#ff4c4c'
  return (
    <group>
      {/* plano invisível que recebe o mouse */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]}
        onPointerMove={(e) => setMira({ x: e.point.x, z: e.point.z })} onClick={clicar}>
        <planeGeometry args={[6000, 6000]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
      </mesh>
      {mira && (
        <group position={[mira.x, 0, mira.z]} rotation={[0, rot, 0]}>
          {ehCasa && <mesh position={[0, 2, 0]}><boxGeometry args={[w, 4, d]} /><meshBasicMaterial color={cor} transparent opacity={0.35} depthWrite={false} /></mesh>}
          {ferramenta === 'arvore' && <mesh position={[0, 3, 0]}><coneGeometry args={[2, 6, 6]} /><meshBasicMaterial color={cor} transparent opacity={0.4} depthWrite={false} /></mesh>}
          {ferramenta === 'apagar' && <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.1, 0]}><ringGeometry args={[1.5, 2.2, 24]} /><meshBasicMaterial color={ok ? '#ff9f1c' : '#888'} side={THREE.DoubleSide} /></mesh>}
        </group>
      )}
    </group>
  )
}

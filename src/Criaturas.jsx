import { Suspense, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import modelos from './modelos.json'
import Modelo from './Modelo.jsx'
import { jogador, rng } from './estado.js'
import { useCatalogo } from './catalogo.js'

const QTD = 24, CORES = ['#f5a3c7', '#9fd8f0', '#c7f09f', '#f0d79f', '#c9a3f5', '#f5c0a3']

// Bichinhos estranhos e fofos passeando perto do jogador
export default function Criaturas() {
  const r = useMemo(() => rng(7), [])
  const lista = useMemo(() => Array.from({ length: QTD }, (_, i) => ({ i, chave: i, cor: CORES[i % CORES.length], tam: 0.6 + r() * 1.4, olhos: 1 + Math.floor(r() * 3), orelhas: r() < 0.6 })), [r])
  // criaturas feitas pelo "Criador" ficam no catálogo e aparecem aqui (cada uma com a cor/olhos/tamanho que o admin pediu)
  const cat = useCatalogo()
  const feitas = useMemo(() => cat.filter((it) => it.categoria === 'criatura' && it.criatura)
    .map((it, k) => ({ i: 1000 + k, chave: 'cat-' + it.id, proc: !it.modelo, modelo: it.modelo, ...it.criatura })), [cat])
  return [...lista, ...feitas].map((c) => <Criatura key={c.chave} c={c} />)
}

function Criatura({ c }) {
  const ref = useRef(), corpo = useRef()
  const st = useMemo(() => ({ alvo: null, t: Math.random() * 10, vel: 1 + Math.random() * 2 }), [])
  useFrame((_, dt) => {
    const g = ref.current; if (!g) return
    st.t += dt
    if (!st.alvo || g.position.distanceTo(jogador.pos) > 120) {
      if (!st.alvo || g.position.distanceTo(jogador.pos) > 120) g.position.set(jogador.pos.x + (Math.random() - 0.5) * 100, 0, jogador.pos.z + (Math.random() - 0.5) * 100)
      st.alvo = { x: g.position.x + (Math.random() - 0.5) * 30, z: g.position.z + (Math.random() - 0.5) * 30 }
    }
    const dx = st.alvo.x - g.position.x, dz = st.alvo.z - g.position.z, d = Math.hypot(dx, dz)
    if (d < 1) st.alvo = { x: g.position.x + (Math.random() - 0.5) * 30, z: g.position.z + (Math.random() - 0.5) * 30 }
    else { g.position.x += (dx / d) * st.vel * dt; g.position.z += (dz / d) * st.vel * dt; g.rotation.y = Math.atan2(dx, dz) }
    if (corpo.current) corpo.current.position.y = Math.abs(Math.sin(st.t * 6)) * 0.3 * c.tam // pulinho
  })
  const url = c.modelo || (!c.proc && modelos.criaturas.length ? modelos.criaturas[c.i % modelos.criaturas.length] : null)
  return (
    <group ref={ref}>
      <group ref={corpo}>
        {url ? <Suspense fallback={null}><Modelo url={url} altura={c.tam * 1.5} /></Suspense> : (
          <group scale={c.tam}>
            <mesh position={[0, 0.5, 0]} castShadow><sphereGeometry args={[0.5, 12, 10]} /><meshStandardMaterial color={c.cor} /></mesh>
            {Array.from({ length: c.olhos }, (_, k) => (
              <mesh key={k} position={[(k - (c.olhos - 1) / 2) * 0.22, 0.65, 0.43]}><sphereGeometry args={[0.09, 8, 6]} /><meshStandardMaterial color="#1a1a1a" /></mesh>
            ))}
            {c.orelhas && [-1, 1].map((s) => (
              <mesh key={s} position={[s * 0.25, 1.05, 0]} rotation={[0, 0, -s * 0.3]}><coneGeometry args={[0.12, 0.4, 6]} /><meshStandardMaterial color={c.cor} /></mesh>
            ))}
          </group>
        )}
      </group>
    </group>
  )
}

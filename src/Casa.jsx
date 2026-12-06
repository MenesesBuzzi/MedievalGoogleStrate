import { Suspense, useMemo } from 'react'
import modelos from './modelos.json'
import Modelo from './Modelo.jsx'
import { rng } from './estado.js'

const PEDRA = '#8a8577', MADEIRA = '#6b4a2f', TELHADO = '#7a3b2e', MUSGO = '#4f7a35', HERA = '#3f6b2a'

// Uma construção real do mapa vira casa medieval — muitas abandonadas e tomadas pelo mato.
export default function Casa({ c, i }) {
  const r = useMemo(() => rng(i + 1), [i, c.forma])
  const v = useMemo(() => {
    let abandonada = r() < 0.65, ruina = abandonada && r() < 0.5
    if (c.forma === 'casa') { ruina = false } else if (c.forma === 'ruina') { abandonada = true; ruina = true }
    return { abandonada, ruina, tilt: abandonada ? (r() - 0.5) * 0.06 : 0, pick: r(), vinhas: abandonada ? 3 + Math.floor(r() * 6) : 0, seed: r() }
  }, [r, c.forma])
  const w = Math.min(c.w, 30), d = Math.min(c.d, 30)
  const lista = v.ruina && modelos.ruinas.length ? modelos.ruinas : modelos.casas
  const url = lista.length ? lista[Math.floor(v.pick * lista.length)] : null

  return (
    <group position={[c.x, 0, c.z]} rotation={[v.tilt, c.rot, v.tilt * 0.5]}>
      {url ? (
        <Suspense fallback={null}><Modelo url={url} largura={w} profundidade={d} /></Suspense>
      ) : (
        <CasaProcedural w={w} d={d} ruina={v.ruina} />
      )}
      {v.abandonada && <Mato w={w} d={d} n={v.vinhas} seed={v.seed} />}
    </group>
  )
}

function CasaProcedural({ w, d, ruina }) {
  const h = ruina ? 2.2 : 3 + Math.min(w, d) * 0.15
  return (
    <group>
      <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[w, h, d]} /><meshStandardMaterial color={ruina ? '#76716a' : PEDRA} roughness={1} />
      </mesh>
      {!ruina && (
        <>
          <mesh position={[0, h + 1.2, 0]} castShadow>
            <boxGeometry args={[w * 0.96, 2.4, d * 0.96]} /><meshStandardMaterial color={MADEIRA} roughness={1} />
          </mesh>
          <mesh position={[0, h + 2.4 + Math.min(w, d) * 0.25, 0]} rotation={[0, Math.PI / 4, 0]} scale={[w / Math.SQRT2 * 1.1, 1, d / Math.SQRT2 * 1.1]} castShadow>
            <coneGeometry args={[1, Math.min(w, d) * 0.5, 4]} /><meshStandardMaterial color={TELHADO} roughness={1} flatShading />
          </mesh>
        </>
      )}
    </group>
  )
}

// Hera, musgo e arbustos crescendo nas paredes
function Mato({ w, d, n, seed }) {
  const r = useMemo(() => rng(Math.floor(seed * 1e6)), [seed])
  const itens = useMemo(() => Array.from({ length: n }, () => {
    const lado = Math.floor(r() * 4), t = r() - 0.5
    const x = lado < 2 ? t * w : (lado === 2 ? -1 : 1) * (w / 2 + 0.2)
    const z = lado >= 2 ? t * d : (lado === 0 ? -1 : 1) * (d / 2 + 0.2)
    return { x, z, h: 1 + r() * 3, s: 0.6 + r() * 1.2, arbusto: r() < 0.5 }
  }), [r, w, d, n])
  const modelosNat = modelos.natureza
  return itens.map((m, k) => m.arbusto && modelosNat.length ? (
    <Suspense key={k} fallback={null}><Modelo url={modelosNat[k % modelosNat.length]} altura={m.s * 1.5} position={[m.x, 0, m.z]} /></Suspense>
  ) : (
    <mesh key={k} position={[m.x, m.arbusto ? m.s / 2 : m.h / 2, m.z]} castShadow>
      {m.arbusto ? <icosahedronGeometry args={[m.s, 0]} /> : <boxGeometry args={[0.4, m.h, 0.4]} />}
      <meshStandardMaterial color={m.arbusto ? MUSGO : HERA} roughness={1} flatShading />
    </mesh>
  ))
}

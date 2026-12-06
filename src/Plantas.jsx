import { useLayoutEffect, useRef } from 'react'
import * as THREE from 'three'

// Milhares de árvores/arbustos low poly baratos (InstancedMesh = 1 desenho por tipo).
const MAX = 6000
const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), pos = new THREE.Vector3(), esc = new THREE.Vector3(), cor = new THREE.Color()
const VERDES = ['#4a7f37', '#6b8f2f', '#3f6e33', '#5c8a3a', '#7a9a3a']
const FLORES = ['#e38fb4', '#f2d16b', '#a98be0', '#f0a07a']

export function PlantasInstanciadas({ lista }) {
  const tronco = useRef(), copa = useRef(), mato = useRef()
  useLayoutEffect(() => {
    let nt = 0, nm = 0
    for (const p of lista) {
      const i = p.seed
      const giro = (i * 2.399) % (Math.PI * 2)
      q.setFromEuler(e.set(0, giro, 0))
      if (p.t === 'arvore') {
        pos.set(p.x, p.s * 0.25, p.z); esc.set(1 + p.s * 0.05, p.s * 0.5, 1 + p.s * 0.05)
        tronco.current.setMatrixAt(nt, m.compose(pos, q, esc))
        pos.set(p.x, p.s * 0.7, p.z); esc.setScalar(p.s * 0.35)
        if (i % 4 === 0) esc.y *= 1.6 // umas mais pontudas (pinheiro)
        copa.current.setMatrixAt(nt, m.compose(pos, q, esc))
        copa.current.setColorAt(nt, cor.set(VERDES[i % VERDES.length]))
        nt++
      } else {
        pos.set(p.x, p.s * 0.3, p.z); esc.setScalar(p.s * 0.4)
        mato.current.setMatrixAt(nm, m.compose(pos, q, esc))
        mato.current.setColorAt(nm, cor.set(p.t === 'flor' ? FLORES[i % FLORES.length] : VERDES[(i + 2) % VERDES.length]))
        nm++
      }
    }
    for (const [ref, n] of [[tronco, nt], [copa, nt], [mato, nm]]) {
      ref.current.count = n
      ref.current.instanceMatrix.needsUpdate = true
      if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true
      ref.current.computeBoundingSphere()
    }
  }, [lista])
  return (
    <group>
      <instancedMesh ref={tronco} args={[null, null, MAX]} castShadow frustumCulled={false}>
        <cylinderGeometry args={[0.2, 0.35, 1, 6]} /><meshStandardMaterial color="#5a3d26" flatShading />
      </instancedMesh>
      <instancedMesh ref={copa} args={[null, null, MAX]} castShadow frustumCulled={false}>
        <icosahedronGeometry args={[1, 0]} /><meshStandardMaterial color="#ffffff" flatShading />
      </instancedMesh>
      <instancedMesh ref={mato} args={[null, null, MAX]} castShadow frustumCulled={false}>
        <icosahedronGeometry args={[1, 0]} /><meshStandardMaterial color="#ffffff" flatShading />
      </instancedMesh>
    </group>
  )
}

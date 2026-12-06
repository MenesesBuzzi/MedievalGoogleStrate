import { useMemo } from 'react'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js'

// Carrega um .glb, clona e ajusta para caber no tamanho pedido (largura x profundidade, ou altura).
export default function Modelo({ url, largura, profundidade, altura, ...props }) {
  const { scene } = useGLTF(url)
  const obj = useMemo(() => {
    const c = clone(scene)
    c.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true } })
    const box = new THREE.Box3().setFromObject(c), size = box.getSize(new THREE.Vector3())
    let s = 1
    if (altura) s = altura / Math.max(size.y, 0.001)
    else if (largura) s = Math.min(largura / Math.max(size.x, 0.001), (profundidade || largura) / Math.max(size.z, 0.001))
    c.scale.setScalar(s)
    const centro = box.getCenter(new THREE.Vector3())
    c.position.set(-centro.x * s, -box.min.y * s, -centro.z * s) // centraliza e apoia no chão
    const g = new THREE.Group(); g.add(c); return g
  }, [scene, largura, profundidade, altura])
  return <primitive object={obj} {...props} />
}

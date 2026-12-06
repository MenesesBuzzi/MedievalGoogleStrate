import { Suspense, useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF, useAnimations } from '@react-three/drei'
import * as THREE from 'three'
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js'
import modelos from './modelos.json'
import { jogador, input, camera as cam, mundo } from './estado.js'

const VEL = 9

const RAIO = 0.5, OLHO = 1.7, ALTURA_PONTE = 0.6
const alvo = new THREE.Vector3()

export default function Jogador() {
  const ref = useRef(), andando = useRef(false), corpo = useRef()
  // atalho de teste: no console do navegador digite  teleporte(100, -50)
  useEffect(() => { window.teleporte = (x, z) => ref.current?.position.set(x, 0, z) }, [])
  useFrame(({ camera }, dt) => {
    const g = ref.current; if (!g) return
    dt = Math.min(dt, 0.05)
    const l = Math.hypot(input.x, input.z)
    andando.current = l > 0.1
    if (andando.current) {
      // anda em relação para onde a câmera olha
      const s = Math.sin(cam.yaw), c = Math.cos(cam.yaw)
      const fx = -s, fz = -c, rx = c, rz = -s
      const ix = input.x / Math.max(l, 1), iz = -input.z / Math.max(l, 1)
      const mx = ix * rx + iz * fx, mz = ix * rz + iz * fz
      // água funda bloqueia (só passa pela ponte): testa cada eixo separado para deslizar na margem
      const ag = mundo.agua, preso = ag?.bloqueia(g.position.x, g.position.z), nx = g.position.x + mx * VEL * dt, nz = g.position.z + mz * VEL * dt
      if (!ag || preso || !ag.bloqueia(nx, g.position.z)) g.position.x = nx
      if (!ag || preso || !ag.bloqueia(g.position.x, nz)) g.position.z = nz
      g.rotation.y = Math.atan2(mx, mz)
    }
    // colisão com casas e árvores
    if (mundo.colisao) mundo.colisao.resolver(g.position, RAIO)
    // em cima da ponte o personagem sobe um pouquinho
    const alvoY = mundo.agua?.emPonte(g.position.x, g.position.z) ? ALTURA_PONTE : 0
    g.position.y += (alvoY - g.position.y) * Math.min(1, dt * 10)
    jogador.pos.copy(g.position)
    if (corpo.current) corpo.current.visible = cam.modo !== 'primeira'

    if (cam.modo === 'primeira') {
      camera.position.set(g.position.x, g.position.y + OLHO, g.position.z)
      camera.rotation.set(cam.olhar, cam.yaw, 0, 'YXZ')
    } else {
      const h = Math.cos(cam.pitch) * cam.dist
      alvo.set(g.position.x + Math.sin(cam.yaw) * h, g.position.y + 2 + Math.sin(cam.pitch) * cam.dist, g.position.z + Math.cos(cam.yaw) * h)
      camera.position.lerp(alvo, 1 - Math.pow(0.0005, dt))
      camera.lookAt(g.position.x, g.position.y + 1.5, g.position.z)
    }
  })
  const url = modelos.personagens[0]
  return (
    <group ref={ref}>
      <group ref={corpo}>
      {url ? <Suspense fallback={null}><Heroi url={url} andando={andando} /></Suspense> : (
        <group>
          <mesh position={[0, 0.9, 0]} castShadow><capsuleGeometry args={[0.4, 0.9, 4, 8]} /><meshStandardMaterial color="#c9b37a" /></mesh>
          <mesh position={[0, 1.9, 0]} castShadow><sphereGeometry args={[0.35, 12, 10]} /><meshStandardMaterial color="#9aa3ad" metalness={0.6} roughness={0.4} /></mesh>
        </group>
      )}
      </group>
    </group>
  )
}

// Personagem animado (procura animações com nome Idle / Walk / Run)
function Heroi({ url, andando }) {
  const { scene, animations } = useGLTF(url)
  const obj = useMemo(() => {
    const c = clone(scene); c.traverse((o) => { if (o.isMesh) o.castShadow = true })
    const s = new THREE.Box3().setFromObject(c).getSize(new THREE.Vector3()); c.scale.setScalar(1.8 / s.y); return c
  }, [scene])
  const { actions, names } = useAnimations(animations, obj)
  const achar = (re) => names.find((n) => re.test(n))
  const atual = useRef(null)
  useFrame(() => {
    const nome = andando.current ? achar(/walk|run/i) : achar(/idle/i)
    if (nome && nome !== atual.current) { actions[atual.current]?.fadeOut(0.2); actions[nome]?.reset().fadeIn(0.2).play(); atual.current = nome }
  })
  useEffect(() => () => Object.values(actions).forEach((a) => a?.stop()), [actions])
  return <primitive object={obj} />
}

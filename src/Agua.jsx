import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { PROFUNDIDADE } from './agua.js'

// COMO O RIO FICA FUNDO (truque do stencil):
// 1) Desenhamos o formato do rio numa "máscara" invisível (stencil = 1) ANTES de tudo.
// 2) O chão só é desenhado onde o stencil NÃO é 1 -> abre um buraco no chão.
// 3) Dentro do buraco desenhamos o leito (fundo), as margens (paredes) e a superfície da água um pouco abaixo do chão.
export const MATERIAL_CHAO_STENCIL = { stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc }

function faixas(rios, aoSegmento) {
  for (const rio of rios) {
    let dist = 0
    for (let i = 0; i < rio.p.length - 1; i++) {
      const [x1, z1] = rio.p[i], [x2, z2] = rio.p[i + 1]
      const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz) || 1
      const nx = (-dz / len) * rio.l / 2, nz = (dx / len) * rio.l / 2
      aoSegmento({ x1, z1, x2, z2, nx, nz, l: rio.l, u1: dist, u2: dist + len, prof: PROFUNDIDADE(rio.l) })
      dist += len
    }
  }
}

function geoRios(rios) {
  const mask = [], leito = [], margem = [], agua = [], uv = []
  faixas(rios, ({ x1, z1, x2, z2, nx, nz, u1, u2, prof }) => {
    const A = [x1 + nx, z1 + nz], B = [x2 + nx, z2 + nz], C = [x2 - nx, z2 - nz], D = [x1 - nx, z1 - nz]
    const quad = (arr, y, a = A, b = B, c = C, d = D) => arr.push(a[0], y, a[1], b[0], y, b[1], c[0], y, c[1], a[0], y, a[1], c[0], y, c[1], d[0], y, d[1])
    quad(mask, 0.01)
    quad(leito, -prof)
    quad(agua, -0.6)
    // uv da água: u = distância ao longo do rio (para a correnteza), v = 0..1 de uma margem à outra
    uv.push(u1, 1, u2, 1, u2, 0, u1, 1, u2, 0, u1, 0)
    // margens: parede inclinada da borda do chão até o leito
    const inset = Math.min(prof * 0.6, 3), k = inset / Math.hypot(nx, nz)
    for (const [P, Q, s] of [[A, B, -1], [D, C, 1]]) {
      const P2 = [P[0] + s * nx * k, P[1] + s * nz * k], Q2 = [Q[0] + s * nx * k, Q[1] + s * nz * k]
      margem.push(P[0], 0, P[1], Q[0], 0, Q[1], Q2[0], -prof, Q2[1], P[0], 0, P[1], Q2[0], -prof, Q2[1], P2[0], -prof, P2[1])
    }
  })
  const g = (pos, uvs) => {
    const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    if (uvs) b.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
    b.computeVertexNormals(); return b
  }
  return { mask: g(mask), leito: g(leito), margem: g(margem), agua: g(agua, uv) }
}

function geoLagos(lagos) {
  const formas = lagos.map((l) => new THREE.Shape(l.p.map(([x, z]) => new THREE.Vector2(x, -z))))
  if (!formas.length) return null
  const plano = (y) => { const g = new THREE.ShapeGeometry(formas); g.rotateX(-Math.PI / 2); g.translate(0, y, 0); return g }
  const agua = plano(-0.6)
  // uv dos lagos = posição no mundo (a água "respira" sem correnteza)
  const p = agua.attributes.position, uv = []
  for (let i = 0; i < p.count; i++) uv.push(p.getX(i) * 0.2, -1)
  agua.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  return { mask: plano(0.01), leito: plano(-3), agua }
}

const vert = /* glsl */ `
  uniform float tempo; varying vec2 vUv; varying vec3 vPos;
  #include <fog_pars_vertex>
  void main() {
    vUv = uv; vec3 p = position;
    p.y += sin(p.x * 0.35 + tempo * 1.7) * 0.07 + sin(p.z * 0.5 - tempo * 1.3) * 0.06; // ondinhas
    vPos = p;
    vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }`
const frag = /* glsl */ `
  uniform float tempo; varying vec2 vUv; varying vec3 vPos;
  #include <fog_pars_fragment>
  void main() {
    float rio = step(0.0, vUv.y);             // lagos têm v = -1
    float meio = rio > 0.5 ? 1.0 - abs(vUv.y - 0.5) * 2.0 : 0.7;
    vec3 fundo = vec3(0.10, 0.30, 0.36), raso = vec3(0.28, 0.55, 0.55);
    vec3 cor = mix(raso, fundo, smoothstep(0.0, 0.8, meio));
    // listras de espuma descendo o rio (correnteza)
    float corr = rio > 0.5 ? vUv.x * 0.35 - tempo * 2.2 : vUv.x + tempo * 0.3;
    float esp = sin(corr + sin(vUv.y * 14.0 + vPos.x * 0.05) * 1.6 + sin(vPos.z * 0.11) * 2.0);
    cor += smoothstep(0.93, 1.0, esp) * 0.35;
    cor += (1.0 - smoothstep(0.0, 0.12, min(vUv.y, 1.0 - vUv.y))) * 0.25 * rio; // espuma na margem
    gl_FragColor = vec4(cor, 0.82);
    #include <fog_fragment>
  }`

export default function Agua({ agua }) {
  const rios = useMemo(() => geoRios(agua.rios), [agua])
  const lagos = useMemo(() => geoLagos(agua.lagos), [agua])
  const mat = useMemo(() => new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { tempo: { value: 0 } }]),
    vertexShader: vert, fragmentShader: frag, transparent: true, fog: true, depthWrite: false,
  }), [])
  useFrame((_, dt) => { mat.uniforms.tempo.value += dt })
  const mascara = <meshBasicMaterial colorWrite={false} depthWrite={false} stencilWrite stencilRef={1} stencilZPass={THREE.ReplaceStencilOp} />
  return (
    <group>
      <mesh geometry={rios.mask} renderOrder={-10}>{mascara}</mesh>
      <mesh geometry={rios.leito} receiveShadow><meshStandardMaterial color="#4a3f2c" roughness={1} side={THREE.DoubleSide} /></mesh>
      <mesh geometry={rios.margem} receiveShadow><meshStandardMaterial color="#6b5a3d" roughness={1} side={THREE.DoubleSide} flatShading /></mesh>
      <mesh geometry={rios.agua} material={mat} renderOrder={5} />
      {lagos && <>
        <mesh geometry={lagos.mask} renderOrder={-10}>{mascara}</mesh>
        <mesh geometry={lagos.leito}><meshStandardMaterial color="#3d3a2a" roughness={1} side={THREE.DoubleSide} /></mesh>
        <mesh geometry={lagos.agua} material={mat} renderOrder={5} />
      </>}
    </group>
  )
}

// Pontes de pedra onde a rua cruza o rio
export function Pontes({ pontes }) {
  return pontes.map((p, i) => (
    <group key={i} position={[p.x, 0, p.z]} rotation={[0, p.rot, 0]}>
      <mesh position={[0, 0.3, 0]} castShadow receiveShadow><boxGeometry args={[p.comp, 0.6, p.larg]} /><meshStandardMaterial color="#8d8270" roughness={1} /></mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[0, 1, s * (p.larg / 2 - 0.2)]} castShadow><boxGeometry args={[p.comp, 0.9, 0.4]} /><meshStandardMaterial color="#7a705f" roughness={1} /></mesh>
      ))}
      {Array.from({ length: Math.max(2, Math.floor(p.comp / 12)) }, (_, k, a) => {
        const n = Math.max(2, Math.floor(p.comp / 12)), x = -p.comp / 2 + 4 + (k * (p.comp - 8)) / (n - 1)
        return <mesh key={k} position={[x, -p.fundo / 2, 0]} castShadow><boxGeometry args={[1.4, p.fundo + 0.2, p.larg * 0.8]} /><meshStandardMaterial color="#6f6656" roughness={1} /></mesh>
      })}
    </group>
  ))
}

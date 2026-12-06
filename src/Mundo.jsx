import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import Casa from './Casa.jsx'
import Criaturas from './Criaturas.jsx'
import Modelo from './Modelo.jsx'
import modelos from './modelos.json'
import { jogador, mundo, cortadas } from './estado.js'
import Objetos from './Objetos.jsx'
import { preencherMapa, aplicarEdicoes } from './preencher.js'
import Agua, { Pontes, MATERIAL_CHAO_STENCIL } from './Agua.jsx'
import Construcao from './Construcao.jsx'
import { PlantasInstanciadas } from './Plantas.jsx'

const RAIO_CASAS = 260, RAIO_PLANTAS = 140, RAIO_PLANTAS_SIMPLES = 300

function fita(linhas, cor, y) {
  // transforma polilinhas em faixas planas (ruas de terra / rios) numa só geometria
  const pos = []
  for (const { l, p } of linhas) for (let i = 0; i < p.length - 1; i++) {
    const [x1, z1] = p[i], [x2, z2] = p[i + 1]
    const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz) || 1
    const nx = (-dz / len) * l / 2, nz = (dx / len) * l / 2
    pos.push(x1 + nx, y, z1 + nz, x2 + nx, y, z2 + nz, x2 - nx, y, z2 - nz, x1 + nx, y, z1 + nz, x2 - nx, y, z2 - nz, x1 - nx, y, z1 - nz)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals()
  return <mesh geometry={g} receiveShadow><meshStandardMaterial color={cor} roughness={1} side={THREE.DoubleSide} /></mesh>
}

export default function Mundo({ mapa, edicoes, construcao, onEditar }) {
  const ruas = useMemo(() => fita(mapa.ruas, '#8b7355', 0.02), [mapa])

  // completa o mapa (casas nas ruas vazias, muitas árvores), calcula água/pontes e monta as colisões
  const base = useMemo(() => preencherMapa(mapa), [mapa])
  // edições do admin (modo construção) por cima do mapa gerado
  const { casas, plantas, colisao, objetos } = useMemo(() => aplicarEdicoes(base, edicoes), [base, edicoes])
  useEffect(() => {
    mundo.colisao = colisao; mundo.agua = base.agua; mundo.plantas = plantas
    // regras de onde pode construir (as mesmas do modo construção), usadas também pelos bots
    mundo.permitido = (x, z, w, d, rot = 0, casa = false) => {
      if (base.agua.distAgua(x, z) < Math.max(w, d) / 2 + 2) return false
      if (base.agua.emPonte(x, z)) return false
      if (base.distRua(x, z) < (casa ? Math.min(w, d) / 2 + 0.5 : 0.5)) return false
      if (colisao.ocupado(x, z, 0.5)) return false
      const c = Math.cos(rot), s = Math.sin(rot)
      for (const [a, b] of [[w / 2, d / 2], [-w / 2, d / 2], [w / 2, -d / 2], [-w / 2, -d / 2]])
        if (colisao.ocupado(x + a * c + b * s, z - a * s + b * c, 0.3)) return false
      return true
    }
    return () => { if (mundo.colisao === colisao) { mundo.colisao = null; mundo.agua = null; mundo.plantas = []; mundo.permitido = null } }
  }, [colisao, base, plantas])
  const usarModelos = modelos.natureza.length > 0

  const [perto, setPerto] = useState({ casas: [], plantas: [], tocos: [] })
  const ultimo = useRef(new THREE.Vector3(1e9, 0, 0))
  const versaoCortes = useRef(-1)
  useEffect(() => { ultimo.current.set(1e9, 0, 0) }, [casas, plantas]) // força recalcular o que está perto
  useFrame(() => {
    // recalcula ao andar 20 m OU quando alguém corta uma árvore (vira toco)
    if (jogador.pos.distanceTo(ultimo.current) < 20 && versaoCortes.current === cortadas.versao) return
    ultimo.current.copy(jogador.pos); versaoCortes.current = cortadas.versao
    const { x, z } = jogador.pos
    const raioP = usarModelos ? RAIO_PLANTAS : RAIO_PLANTAS_SIMPLES
    setPerto({
      casas: casas.filter((c) => Math.hypot(c.x - x, c.z - z) < RAIO_CASAS).slice(0, 700),
      plantas: plantas.filter((p) => !cortadas.set.has(p.key) && Math.hypot(p.x - x, p.z - z) < raioP).slice(0, usarModelos ? 600 : 6000),
      tocos: plantas.filter((p) => cortadas.set.has(p.key) && Math.hypot(p.x - x, p.z - z) < RAIO_PLANTAS_SIMPLES).slice(0, 400),
    })
  })

  return (
    <group>
      {/* chão: não é desenhado onde a máscara do rio marcou (stencil) -> buraco do rio */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[6000, 6000]} /><meshStandardMaterial color="#5d7a3e" roughness={1} {...MATERIAL_CHAO_STENCIL} />
      </mesh>
      {ruas}
      <Agua agua={base.agua} />
      <Pontes pontes={base.agua.pontes} />
      {perto.casas.map((c) => <Casa key={c.key} c={c} i={c.seed} />)}
      {usarModelos
        ? perto.plantas.map((p) => <Planta key={p.key} p={p} i={p.seed} />)
        : <PlantasInstanciadas lista={perto.plantas} />}
      {perto.tocos.map((p) => <Toco key={p.key} p={p} />)}
      <Objetos objetos={objetos} />
      <Criaturas />
      {construcao.ativo && <Construcao ferramenta={construcao.ferramenta} tamanho={construcao.tamanho} casas={casas} plantas={plantas}
        colisao={colisao} agua={base.agua} distRua={base.distRua} edicoes={edicoes} onEditar={onEditar} />}
    </group>
  )
}

// Toco que sobra quando a árvore é cortada
function Toco({ p }) {
  const r = Math.max(0.35, p.s * 0.06) + 0.1
  return (
    <group position={[p.x, 0, p.z]}>
      <mesh position={[0, 0.25, 0]} castShadow receiveShadow><cylinderGeometry args={[r * 0.9, r, 0.5, 7]} /><meshStandardMaterial color="#5a3d26" roughness={1} flatShading /></mesh>
      <mesh position={[0, 0.51, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[r * 0.9, 7]} /><meshStandardMaterial color="#b88a55" roughness={1} flatShading /></mesh>
    </group>
  )
}

function Planta({ p, i }) {
  const lista = modelos.natureza
  if (lista.length) return (
    <Suspense fallback={null}><Modelo url={lista[i % lista.length]} altura={p.s} position={[p.x, 0, p.z]} rotation={[0, i, 0]} /></Suspense>
  )
  return null
}

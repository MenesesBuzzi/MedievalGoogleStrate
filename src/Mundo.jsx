import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import Casa from './Casa.jsx'
import Criaturas from './Criaturas.jsx'
import Modelo from './Modelo.jsx'
import modelos from './modelos.json'
import { jogador, mundo } from './estado.js'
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
  const { casas, plantas, colisao } = useMemo(() => aplicarEdicoes(base, edicoes), [base, edicoes])
  useEffect(() => {
    mundo.colisao = colisao; mundo.agua = base.agua
    return () => { if (mundo.colisao === colisao) { mundo.colisao = null; mundo.agua = null } }
  }, [colisao, base])
  const usarModelos = modelos.natureza.length > 0

  const [perto, setPerto] = useState({ casas: [], plantas: [] })
  const ultimo = useRef(new THREE.Vector3(1e9, 0, 0))
  useEffect(() => { ultimo.current.set(1e9, 0, 0) }, [casas, plantas]) // força recalcular o que está perto
  useFrame(() => {
    if (jogador.pos.distanceTo(ultimo.current) < 20) return
    ultimo.current.copy(jogador.pos)
    const { x, z } = jogador.pos
    setPerto({
      casas: casas.filter((c) => Math.hypot(c.x - x, c.z - z) < RAIO_CASAS).slice(0, 700),
      plantas: plantas.filter((p) => Math.hypot(p.x - x, p.z - z) < (usarModelos ? RAIO_PLANTAS : RAIO_PLANTAS_SIMPLES)).slice(0, usarModelos ? 600 : 6000),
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
      <Criaturas />
      {construcao.ativo && <Construcao ferramenta={construcao.ferramenta} tamanho={construcao.tamanho} casas={casas} plantas={plantas}
        colisao={colisao} agua={base.agua} distRua={base.distRua} edicoes={edicoes} onEditar={onEditar} />}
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

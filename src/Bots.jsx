import { useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import { bots, jogador, mundo, cortadas, falar, inventario } from './estado.js'
import { acharAlvo, aplicarRegra, regras } from './interacoes.js'
import { colocarAgora, acharLivre } from './acoes.js'
import { porId } from './catalogo.js'
import { raioTronco } from './preencher.js'
import { emitir } from './n8n.js'

const VEL = 7

// Anda até (x,z). Devolve true ao chegar, 'preso' se não consegue chegar, false se ainda caminhando.
function mover(b, x, z, dt, parar) {
  const dx = x - b.pos.x, dz = z - b.pos.z, d = Math.hypot(dx, dz)
  if (d <= parar) return true
  if (b.melhor === undefined || d < b.melhor - 0.05) { b.melhor = d; b.preso = 0 } else b.preso += dt
  if (b.preso > 3) { b.preso = 0; b.melhor = undefined; return 'preso' }
  const v = Math.min(VEL * dt, d)
  const nx = b.pos.x + (dx / d) * v, nz = b.pos.z + (dz / d) * v, ag = mundo.agua
  if (!ag || !ag.bloqueia(nx, b.pos.z)) b.pos.x = nx
  if (!ag || !ag.bloqueia(b.pos.x, nz)) b.pos.z = nz
  mundo.colisao?.resolver(b.pos, 0.5)
  b.dir = Math.atan2(dx, dz); b.movendo = true
  return false
}
const concluir = (b) => { b.fila.shift(); b.melhor = undefined; b.preso = 0 }

function tarefa(b, t, dt) {
  switch (t.tipo) {
    case 'ir': {
      const r = mover(b, t.x, t.z, dt, 1.2)
      if (r === 'preso') falar(b.id, 'Estou preso, mestre... não consigo chegar lá.')
      if (r) concluir(b)
      break
    }
    case 'seguir': mover(b, jogador.pos.x, jogador.pos.z, dt, 3); break
    case 'colocar': {
      const r = mover(b, t.x, t.z, dt, 3.5)
      if (!r) break
      const item = porId(t.item)
      if (item) {
        const [w, d] = item.tamanho || [1, 1], casa = item.categoria === 'casa' || item.categoria === 'ruina'
        const lugar = acharLivre(t.x, t.z, w, d, t.rot, casa) // se o ponto estiver ocupado, procura ao redor
        if (!lugar) falar(b.id, `Não achei lugar livre para ${item.nome}.`)
        else if (colocarAgora(item, lugar[0], lugar[1], t.rot) && t.ultimo) falar(b.id, `Pronto, mestre! ${t.qtd > 1 ? t.qtd + '× ' : ''}${item.nome} colocado.`)
      }
      concluir(b); break
    }
    case 'cortar': {
      const regra = regras.find((r) => r.alvo === 'arvore') || regras[0]
      if (!t.alvo || cortadas.set.has(t.alvo.key)) {
        t.alvo = acharAlvo(b.pos.x, b.pos.z, 150, regra); t.golpes = 0
        if (!t.alvo) { falar(b.id, 'Não há árvores por perto, mestre.'); concluir(b); break }
      }
      const r = mover(b, t.alvo.x, t.alvo.z, dt, raioTronco(t.alvo) + 1.4)
      if (r === 'preso') { falar(b.id, 'Não consegui chegar na árvore...'); concluir(b); break }
      if (r !== true) break
      b.cortando = true; t.golpes += dt
      b.dir = Math.atan2(t.alvo.x - b.pos.x, t.alvo.z - b.pos.z)
      if (t.golpes >= regra.tempo * 1.5) {
        aplicarRegra(regra, t.alvo)
        t.alvo = null; t.feitas++; t.restante--
        if (t.restante <= 0) {
          falar(b.id, `Pronto! Cortei ${t.feitas} árvore${t.feitas > 1 ? 's' : ''}. Madeira no estoque: ${inventario.madeira || 0}.`)
          emitir('tarefa_concluida', { bot: b.id, tarefa: 'cortar', quantidade: t.feitas, madeira: inventario.madeira || 0 })
          concluir(b)
        }
      }
      break
    }
    default: concluir(b)
  }
}

export default function Bots() {
  return (
    <>
      <Bot id="construtor" cor="#d98e2b" deslocamento={[4, 4]}>
        <mesh position={[0, 2.2, 0]} castShadow><cylinderGeometry args={[0.36, 0.4, 0.22, 10]} /><meshStandardMaterial color="#f2c230" flatShading /></mesh>
        <mesh position={[0, 2.08, 0]}><cylinderGeometry args={[0.5, 0.5, 0.05, 10]} /><meshStandardMaterial color="#f2c230" flatShading /></mesh>
      </Bot>
      <Bot id="criador" cor="#7b4fb8" deslocamento={[-4, 4]}>
        <mesh position={[0, 2.5, 0]} castShadow><coneGeometry args={[0.42, 0.9, 8]} /><meshStandardMaterial color="#4b2c8c" flatShading /></mesh>
        <mesh position={[0, 2.08, 0]}><cylinderGeometry args={[0.55, 0.55, 0.05, 10]} /><meshStandardMaterial color="#4b2c8c" flatShading /></mesh>
      </Bot>
    </>
  )
}

function Bot({ id, cor, deslocamento, children }) {
  const g = useRef(), corpo = useRef(), ultimo = useRef(''), tempo = useRef(0)
  const [fala, setFala] = useState('')
  const b = bots[id]
  useFrame((_, dt) => {
    dt = Math.min(dt, 0.05); tempo.current += dt
    if (!b.iniciado) { b.pos.set(jogador.pos.x + deslocamento[0], 0, jogador.pos.z + deslocamento[1]); b.iniciado = true }
    b.movendo = false; b.cortando = false
    const t = b.fila[0]
    if (t) tarefa(b, t, dt)
    else if (b.pos.distanceTo(jogador.pos) > 250) b.pos.set(jogador.pos.x + deslocamento[0], 0, jogador.pos.z + deslocamento[1]) // jogador se teletransportou
    if (g.current) { g.current.position.copy(b.pos); g.current.rotation.y = b.dir }
    if (corpo.current) {
      corpo.current.position.y = b.movendo ? Math.abs(Math.sin(tempo.current * 10)) * 0.12 : 0
      corpo.current.rotation.x = b.cortando ? Math.sin(tempo.current * 14) * 0.25 : 0
    }
    const txt = performance.now() < b.falaAte ? b.fala : ''
    if (txt !== ultimo.current) { ultimo.current = txt; setFala(txt) }
  })
  return (
    <group ref={g}>
      <group ref={corpo}>
        <mesh position={[0, 0.9, 0]} castShadow><capsuleGeometry args={[0.4, 0.9, 4, 8]} /><meshStandardMaterial color={cor} flatShading /></mesh>
        <mesh position={[0, 1.85, 0]} castShadow><sphereGeometry args={[0.33, 10, 8]} /><meshStandardMaterial color="#e8c39e" flatShading /></mesh>
        {children}
      </group>
      <Html position={[0, 3.3, 0]} center distanceFactor={16} style={{ pointerEvents: 'none', whiteSpace: 'pre-line', textAlign: 'center' }}>
        <div style={{ fontFamily: 'serif', color: '#fff', textShadow: '0 1px 3px #000', fontSize: 14 }}>{b.nome}</div>
        {fala && <div style={{ marginTop: 4, maxWidth: 260, padding: '6px 10px', borderRadius: 10, background: 'rgba(245,235,205,.95)', color: '#2a2218', fontFamily: 'serif', fontSize: 13 }}>{fala}</div>}
      </Html>
    </group>
  )
}

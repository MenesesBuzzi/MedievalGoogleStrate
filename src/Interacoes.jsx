import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { interacao, jogador, bus } from './estado.js'
import { regras, temFerramenta, acharAlvo, aplicarRegra } from './interacoes.js'

const ALCANCE = 4 // metros até a árvore para poder cortar

// Dentro do <Canvas>: procura o que dá para interagir perto do jogador e executa quando aperta E (ou o botão da tela).
export default function Interacoes() {
  const acc = useRef(0)
  useFrame((_, dt) => {
    if (interacao.ativo) {
      const { alvo, regra } = interacao
      const longe = Math.hypot(jogador.pos.x - alvo.x, jogador.pos.z - alvo.z) > ALCANCE + 2
      interacao.progresso += dt / regra.tempo
      if (longe) { interacao.ativo = false; interacao.progresso = 0 }          // se afastou: cancela
      else if (interacao.progresso >= 1) {
        aplicarRegra(regra, alvo)
        interacao.ativo = false; interacao.progresso = 0; interacao.alvo = null; interacao.regra = null
      }
      return
    }
    acc.current += dt
    if (acc.current < 0.2) return
    acc.current = 0
    interacao.regra = null; interacao.alvo = null
    for (const r of regras) {
      if (!temFerramenta(r)) continue
      const alvo = acharAlvo(jogador.pos.x, jogador.pos.z, ALCANCE, r)
      if (alvo) { interacao.regra = r; interacao.alvo = alvo; break }
    }
  })
  useEffect(() => {
    const iniciar = () => { if (interacao.regra && interacao.alvo && !interacao.ativo) { interacao.ativo = true; interacao.progresso = 0 } }
    const tecla = (e) => { if (e.target.tagName === 'INPUT') return; if (e.key.toLowerCase() === 'e') iniciar() }
    addEventListener('keydown', tecla); bus.addEventListener('interagir', iniciar)
    return () => { removeEventListener('keydown', tecla); bus.removeEventListener('interagir', iniciar) }
  }, [])
  return null
}

// Estado compartilhado simples (sem re-render): posição do jogador, input, câmera e colisões.
import * as THREE from 'three'
export const jogador = { pos: new THREE.Vector3(0, 0, 0), dir: 0 }
export const input = { x: 0, z: 0 }
// modo: 'terceira' (atrás do personagem) ou 'primeira' (visão do olho)
export const camera = { modo: 'terceira', yaw: 0, pitch: 0.6, olhar: 0, dist: 22 }
// plantas = árvores/arbustos já com as edições; permitido(x,z,w,d,rot,casa) = regras de onde pode construir
export const mundo = { colisao: null, agua: null, plantas: [], permitido: null }

// Mochila do jogador/estoque do vilarejo (chave = id do item do catálogo). Começa com um machado.
export const inventario = { machado: 1, madeira: 0 }
// Árvores já cortadas (viram toco). `versao` sobe a cada corte para o mundo se redesenhar.
export const cortadas = { set: new Set(), versao: 0 }
// Interação em andamento do jogador (ex.: cortando uma árvore)
export const interacao = { regra: null, alvo: null, ativo: false, progresso: 0 }
// Ponte entre o React (edições do mapa) e os bots: App.jsx mantém isto atualizado.
export const ponte = { cidade: 'aquidauana', edicoes: null, onEditar: null }
// Eventos simples: 'fala' (bots falando), 'inventario', 'interagir'
export const bus = new EventTarget()

// NPCs de IA. `fila` = tarefas que o bot vai cumprindo uma por vez (ver acoes.js e Bots.jsx).
const novoBot = (id, nome) => ({ id, nome, pos: new THREE.Vector3(), dir: 0, fila: [], fala: '', falaAte: 0, iniciado: false, movendo: false, cortando: false, melhor: undefined, preso: 0 })
export const bots = { construtor: novoBot('construtor', 'Construtor'), criador: novoBot('criador', 'Criador') }
export function falar(botId, texto, ms = 7000) {
  const b = bots[botId]; if (!b) return
  b.fala = texto; b.falaAte = performance.now() + ms
  bus.dispatchEvent(new CustomEvent('fala', { detail: { bot: botId, texto } }))
}
// Aleatório determinístico: a mesma casa sempre vira a mesma ruína.
export function rng(seed) {
  let t = (seed * 2654435761) >>> 0
  return () => { t += 0x6d2b79f5; let r = Math.imul(t ^ (t >>> 15), 1 | t); r ^= r + Math.imul(r ^ (r >>> 7), 61 | r); return ((r ^ (r >>> 14)) >>> 0) / 4294967296 }
}

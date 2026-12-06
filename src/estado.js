// Estado compartilhado simples (sem re-render): posição do jogador, input, câmera e colisões.
import * as THREE from 'three'
export const jogador = { pos: new THREE.Vector3(0, 0, 0), dir: 0 }
export const input = { x: 0, z: 0 }
// modo: 'terceira' (atrás do personagem) ou 'primeira' (visão do olho)
export const camera = { modo: 'terceira', yaw: 0, pitch: 0.6, olhar: 0, dist: 22 }
export const mundo = { colisao: null, agua: null }
// Aleatório determinístico: a mesma casa sempre vira a mesma ruína.
export function rng(seed) {
  let t = (seed * 2654435761) >>> 0
  return () => { t += 0x6d2b79f5; let r = Math.imul(t ^ (t >>> 15), 1 | t); r ^= r + Math.imul(r ^ (r >>> 7), 61 | r); return ((r ^ (r >>> 14)) >>> 0) / 4294967296 }
}

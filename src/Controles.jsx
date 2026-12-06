import { useEffect, useState } from 'react'
import { camera as cam } from './estado.js'

// Girar a câmera: arrastar com o mouse (ou o dedo, na metade direita da tela).
// V ou o botão 👁 troca entre visão do olho (1ª pessoa) e atrás do personagem.
// Na visão do olho, clique na tela para travar o mouse (Esc solta). Roda do mouse = zoom.
export default function Controles() {
  const [modo, setModo] = useState(cam.modo)
  const trocar = () => {
    cam.modo = cam.modo === 'primeira' ? 'terceira' : 'primeira'
    if (cam.modo === 'terceira' && document.pointerLockElement) document.exitPointerLock()
    setModo(cam.modo)
  }
  useEffect(() => {
    const canvas = () => document.querySelector('canvas')
    let arrastando = false, ultimoToque = null
    const girar = (dx, dy) => {
      cam.yaw -= dx * 0.004
      if (cam.modo === 'primeira') cam.olhar = Math.max(-1.4, Math.min(1.4, cam.olhar - dy * 0.003))
      else cam.pitch = Math.max(0.08, Math.min(1.35, cam.pitch + dy * 0.004))
    }
    const down = (e) => {
      if (e.target !== canvas()) return
      if (cam.modo === 'primeira' && !document.pointerLockElement) canvas().requestPointerLock?.()
      arrastando = true
    }
    const move = (e) => { if (document.pointerLockElement || arrastando) girar(e.movementX, e.movementY) }
    const up = () => { arrastando = false }
    const roda = (e) => { if (cam.modo === 'terceira') cam.dist = Math.max(5, Math.min(60, cam.dist + e.deltaY * 0.02)) }
    const tecla = (e) => { if (e.target.tagName === 'INPUT') return; if (e.key.toLowerCase() === 'v') trocar() }
    const tStart = (e) => { for (const t of e.changedTouches) if (t.clientX > innerWidth / 2) ultimoToque = { id: t.identifier, x: t.clientX, y: t.clientY } }
    const tMove = (e) => {
      for (const t of e.changedTouches) if (ultimoToque && t.identifier === ultimoToque.id) {
        girar((t.clientX - ultimoToque.x) * 1.5, (t.clientY - ultimoToque.y) * 1.5); ultimoToque.x = t.clientX; ultimoToque.y = t.clientY
      }
    }
    const tEnd = (e) => { for (const t of e.changedTouches) if (ultimoToque && t.identifier === ultimoToque.id) ultimoToque = null }
    addEventListener('mousedown', down); addEventListener('mousemove', move); addEventListener('mouseup', up)
    addEventListener('wheel', roda, { passive: true }); addEventListener('keydown', tecla)
    addEventListener('touchstart', tStart); addEventListener('touchmove', tMove); addEventListener('touchend', tEnd)
    return () => {
      removeEventListener('mousedown', down); removeEventListener('mousemove', move); removeEventListener('mouseup', up)
      removeEventListener('wheel', roda); removeEventListener('keydown', tecla)
      removeEventListener('touchstart', tStart); removeEventListener('touchmove', tMove); removeEventListener('touchend', tEnd)
    }
  }, [])
  return (
    <>
      <button onClick={trocar} title="Trocar câmera (V)"
        style={{ position: 'absolute', zIndex: 2, bottom: 40, right: 30, width: 64, height: 64, borderRadius: '50%', border: 'none', fontSize: 28, background: 'rgba(255,255,255,.25)', cursor: 'pointer' }}>
        {modo === 'primeira' ? '🧍' : '👁'}
      </button>
      {modo === 'primeira' && <div style={{ position: 'absolute', zIndex: 2, left: '50%', top: '50%', width: 6, height: 6, margin: -3, borderRadius: '50%', background: 'rgba(255,255,255,.8)', pointerEvents: 'none' }} />}
    </>
  )
}

import { useEffect, useRef } from 'react'
import { input } from './estado.js'

export default function Joystick() {
  const base = useRef(), knob = useRef()
  useEffect(() => {
    const keys = {}
    const upd = () => {
      input.x = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0)
      input.z = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0)
    }
    const dn = (e) => { if (e.target.tagName === 'INPUT') return; keys[e.key.toLowerCase()] = true; upd() }
    const up = (e) => { keys[e.key.toLowerCase()] = false; upd() }
    addEventListener('keydown', dn); addEventListener('keyup', up)
    return () => { removeEventListener('keydown', dn); removeEventListener('keyup', up) }
  }, [])
  const mover = (e) => {
    const r = base.current.getBoundingClientRect(), t = e.touches ? e.touches[0] : e
    let dx = (t.clientX - r.left - r.width / 2) / (r.width / 2), dz = (t.clientY - r.top - r.height / 2) / (r.height / 2)
    const l = Math.hypot(dx, dz); if (l > 1) { dx /= l; dz /= l }
    input.x = dx; input.z = dz
    knob.current.style.transform = `translate(${dx * 35}px, ${dz * 35}px)`
  }
  const soltar = () => { input.x = 0; input.z = 0; knob.current.style.transform = 'none' }
  return (
    <div ref={base} onTouchStart={mover} onTouchMove={mover} onTouchEnd={soltar}
      style={{ position: 'absolute', zIndex: 2, bottom: 30, left: 30, width: 110, height: 110, borderRadius: '50%', background: 'rgba(255,255,255,.15)', touchAction: 'none' }}>
      <div ref={knob} style={{ position: 'absolute', left: 35, top: 35, width: 40, height: 40, borderRadius: '50%', background: 'rgba(255,255,255,.5)' }} />
    </div>
  )
}

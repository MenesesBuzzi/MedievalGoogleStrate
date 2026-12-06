import { useEffect, useState } from 'react'
import { inventario, interacao, bus } from './estado.js'

const NOMES = { madeira: '🪵 Madeira', machado: '🪓 Machado', pedra: '🪨 Pedra' }
const base = { position: 'absolute', zIndex: 2, fontFamily: 'sans-serif', color: '#f0e6cc' }

// Mochila (canto esquerdo) + aviso "E = cortar árvore" com barra de progresso (embaixo, no meio).
export default function HUD() {
  const [, tick] = useState(0)
  useEffect(() => { const i = setInterval(() => tick((t) => t + 1), 120); return () => clearInterval(i) }, [])
  const itens = Object.entries(inventario).filter(([, n]) => n > 0)
  const { regra, ativo, progresso } = interacao
  return (
    <>
      <div style={{ ...base, top: 78, left: 10, background: 'rgba(30,26,20,.7)', padding: '6px 10px', borderRadius: 8, fontSize: 13 }}>
        <b>🎒 Mochila</b>
        {itens.length ? itens.map(([k, n]) => <div key={k}>{NOMES[k] || k}: {n}</div>) : <div style={{ opacity: 0.7 }}>vazia</div>}
      </div>
      {regra && (
        <div style={{ ...base, bottom: 90, left: '50%', transform: 'translateX(-50%)', textAlign: 'center' }}>
          <button onClick={() => bus.dispatchEvent(new Event('interagir'))}
            style={{ padding: '8px 16px', borderRadius: 8, border: 'none', background: '#e0b04a', color: '#222', fontSize: 15, cursor: 'pointer' }}>
            [E] {regra.verbo}
          </button>
          {ativo && <div style={{ marginTop: 6, height: 8, width: 160, background: 'rgba(0,0,0,.5)', borderRadius: 4, overflow: 'hidden' }}>
            <div style={{ height: '100%', width: `${Math.min(100, progresso * 100)}%`, background: '#7bd66b' }} />
          </div>}
        </div>
      )}
    </>
  )
}

import { useEffect, useRef, useState } from 'react'
import { bus, falar } from './estado.js'
import { interpretar } from './comandos.js'
import { executarTodas } from './acoes.js'
import { n8nAtivo, perguntar } from './n8n.js'

const BOTS = { construtor: { nome: 'Construtor', icone: '🔨' }, criador: { nome: 'Criador', icone: '🧪' } }
const caixa = { position: 'absolute', zIndex: 3, bottom: 10, right: 10, width: 330, background: 'rgba(36,28,18,.92)', color: '#f0e6cc', borderRadius: 8, fontFamily: 'serif', fontSize: 14, border: '2px solid #8a6a3f' }
const btn = (ativo) => ({ margin: 2, padding: '4px 8px', borderRadius: 5, border: 'none', cursor: 'pointer', background: ativo ? '#e0b04a' : '#5a5040', color: ativo ? '#222' : '#f0e6cc' })

// Chat de RPG para o admin conversar com o Construtor e o Criador (só aparece logado como admin).
export default function ChatAdmin() {
  const [aberto, setAberto] = useState(true)
  const [bot, setBot] = useState('construtor')
  const [linhas, setLinhas] = useState([{ quem: 'construtor', t: 'Salve, mestre! Diga "ajuda" para ver o que sei fazer.' }])
  const [txt, setTxt] = useState('')
  const [pensando, setPensando] = useState(false)
  const fim = useRef()

  useEffect(() => {
    const f = (e) => setLinhas((l) => [...l.slice(-80), { quem: e.detail.bot, t: e.detail.texto }])
    bus.addEventListener('fala', f)
    return () => bus.removeEventListener('fala', f)
  }, [])
  useEffect(() => { fim.current?.scrollIntoView?.({ block: 'end' }) }, [linhas, aberto])

  async function enviar(e) {
    e.preventDefault()
    const t = txt.trim()
    if (!t || pensando) return
    setTxt('')
    setLinhas((l) => [...l.slice(-80), { quem: 'voce', t }])
    const r = interpretar(t, bot)
    if (r) return executarTodas(r.bot, r.acoes)
    if (!n8nAtivo()) return falar(bot, 'Não entendi, mestre. Digite "ajuda". (Para conversa livre com IA, configure o n8n — veja n8n/LEIAME-n8n.md.)')
    setPensando(true)
    try {
      const resp = await perguntar({ bot, texto: t })
      executarTodas(bot, [...(resp.fala ? [{ tipo: 'falar', texto: resp.fala }] : []), ...(resp.acoes || [])])
    } catch { falar(bot, 'Não consegui falar com o n8n... verifique o webhook.') }
    setPensando(false)
  }

  if (!aberto) return <button style={{ ...caixa, width: 'auto', padding: '6px 10px', cursor: 'pointer' }} onClick={() => setAberto(true)}>💬 Bots</button>
  return (
    <div style={caixa}>
      <div style={{ padding: '6px 8px', borderBottom: '1px solid #5a4630', display: 'flex', alignItems: 'center', gap: 4 }}>
        <b style={{ flex: 1 }}>Falar com:</b>
        {Object.entries(BOTS).map(([k, v]) => <button key={k} style={btn(bot === k)} onClick={() => setBot(k)}>{v.icone} {v.nome}</button>)}
        <button style={btn()} onClick={() => setAberto(false)}>–</button>
      </div>
      <div style={{ height: 210, overflowY: 'auto', padding: 8, whiteSpace: 'pre-line' }}>
        {linhas.map((l, i) => (
          <div key={i} style={{ marginBottom: 6, textAlign: l.quem === 'voce' ? 'right' : 'left' }}>
            <div style={{ fontSize: 11, opacity: 0.7 }}>{l.quem === 'voce' ? 'Você' : `${BOTS[l.quem]?.icone || ''} ${BOTS[l.quem]?.nome || l.quem}`}</div>
            <span style={{ display: 'inline-block', padding: '4px 8px', borderRadius: 8, background: l.quem === 'voce' ? '#6b4a2f' : '#3d3322' }}>{l.t}</span>
          </div>
        ))}
        {pensando && <div style={{ opacity: 0.7 }}>{BOTS[bot].nome} está pensando…</div>}
        <div ref={fim} />
      </div>
      <form onSubmit={enviar} style={{ display: 'flex', gap: 4, padding: 8, borderTop: '1px solid #5a4630' }}>
        <input value={txt} onChange={(e) => setTxt(e.target.value)} placeholder={`Fale com o ${BOTS[bot].nome}...`} style={{ flex: 1, padding: 6, borderRadius: 5, border: 'none' }} />
        <button style={btn(true)}>Enviar</button>
      </form>
    </div>
  )
}

import { useState } from 'react'
import { adminConfigurado, entrar, sair } from './auth.js'
import { TAMANHOS } from './Construcao.jsx'
import { exportar as exportarCatalogo } from './catalogo.js'

const caixa = { position: 'absolute', zIndex: 3, top: 10, right: 10, background: 'rgba(30,26,20,.85)', color: '#f0e6cc', padding: 10, borderRadius: 8, fontSize: 13, fontFamily: 'sans-serif', minWidth: 190 }
const btn = (ativo) => ({ margin: 2, padding: '5px 8px', borderRadius: 5, border: 'none', cursor: 'pointer', background: ativo ? '#e0b04a' : '#5a5040', color: ativo ? '#222' : '#f0e6cc' })

// Painel do admin: login + ferramentas do modo construção + salvar/exportar.
export default function Admin({ logado, setLogado, construcao, setConstrucao, edicoes, onEditar, cidade }) {
  const [abrir, setAbrir] = useState(false), [u, setU] = useState(''), [s, setS] = useState(''), [erro, setErro] = useState('')

  if (!logado) return abrir ? (
    <form style={caixa} onSubmit={async (e) => {
      e.preventDefault()
      if (!adminConfigurado()) return setErro('Admin não configurado. Rode: npm run senha -- usuario senha')
      if (await entrar(u, s)) { setLogado(true); setAbrir(false); setS('') } else setErro('Usuário ou senha errados')
    }}>
      <b>Login do admin</b><br />
      <input placeholder="usuário" value={u} onChange={(e) => setU(e.target.value)} style={{ width: '100%', marginTop: 6 }} /><br />
      <input placeholder="senha" type="password" value={s} onChange={(e) => setS(e.target.value)} style={{ width: '100%', marginTop: 4 }} /><br />
      <button style={btn(true)}>Entrar</button><button type="button" style={btn()} onClick={() => setAbrir(false)}>Cancelar</button>
      {erro && <div style={{ color: '#ffb4a0', marginTop: 4 }}>{erro}</div>}
    </form>
  ) : <button style={{ ...caixa, padding: '6px 10px', minWidth: 0, cursor: 'pointer', border: 'none' }} onClick={() => setAbrir(true)}>🔒 Admin</button>

  const set = (k, v) => setConstrucao({ ...construcao, [k]: v })
  const exportar = () => {
    const blob = new Blob([JSON.stringify(edicoes, null, 1)], { type: 'application/json' })
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${cidade}-edicoes.json`; a.click()
  }
  return (
    <div style={caixa}>
      <b>🛠 Admin</b> <button style={btn()} onClick={() => { sair(); setLogado(false); set('ativo', false) }}>Sair</button>
      <div style={{ marginTop: 6 }}>
        <button style={btn(construcao.ativo)} onClick={() => set('ativo', !construcao.ativo)}>{construcao.ativo ? 'Modo construção: LIGADO' : 'Ligar modo construção'}</button>
      </div>
      {construcao.ativo && <>
        <div style={{ marginTop: 6 }}>
          {[['casa', '🏠 Casa'], ['ruina', '🏚 Ruína'], ['arvore', '🌳 Árvore'], ['apagar', '🗑 Apagar']].map(([k, n]) => (
            <button key={k} style={btn(construcao.ferramenta === k)} onClick={() => set('ferramenta', k)}>{n}</button>
          ))}
        </div>
        <div>Tamanho: {Object.keys(TAMANHOS).map((k) => <button key={k} style={btn(construcao.tamanho === k)} onClick={() => set('tamanho', k)}>{k}</button>)}</div>
        <div style={{ opacity: 0.8, marginTop: 4 }}>Clique = colocar · R = girar · arraste = câmera<br />Verde pode, vermelho é proibido</div>
      </>}
      <div style={{ marginTop: 6 }}>
        {edicoes.adicionados.length} adicionados · {edicoes.removidos.length} apagados<br />
        <button style={btn()} onClick={exportar}>💾 Exportar JSON</button>
        <button style={btn()} onClick={exportarCatalogo}>📦 Exportar catálogo</button>
        <button style={btn()} onClick={() => { if (confirm('Desfazer todas as edições deste navegador?')) onEditar(null) }}>↩ Descartar</button>
      </div>
    </div>
  )
}

import { Suspense, useEffect, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { Sky } from '@react-three/drei'
import Mundo from './Mundo.jsx'
import Jogador from './Jogador.jsx'
import Joystick from './Joystick.jsx'
import Controles from './Controles.jsx'
import Admin from './Admin.jsx'
import { estaLogado } from './auth.js'
import { camera as cam, ponte } from './estado.js'
import ChatAdmin from './ChatAdmin.jsx'
import HUD from './HUD.jsx'
import Bots from './Bots.jsx'
import Interacoes from './Interacoes.jsx'
import { iniciarCatalogo } from './catalogo.js'
import { carregarRegras, carregarEstado } from './interacoes.js'

const VAZIO = { versao: 1, proxId: 1, removidos: [], adicionados: [] }

const CIDADES = { demo: 'Vila demo (sem mapa)', aquidauana: 'Aquidauana + Anastácio', campogrande: 'Campo Grande (Centro)' }

export default function App() {
  const [cidade, setCidade] = useState('aquidauana')
  const [mapa, setMapa] = useState(null)
  const [erro, setErro] = useState(null)
  const [logado, setLogado] = useState(estaLogado())
  const [construcao, setConstrucao] = useState({ ativo: false, ferramenta: 'casa', tamanho: 'M' })
  const [edicoes, setEdicoes] = useState(VAZIO)

  // Edições: primeiro o arquivo oficial public/data/<cidade>-edicoes.json (todo mundo vê),
  // depois as edições locais do admin neste navegador (localStorage), se houver.
  useEffect(() => {
    setEdicoes(VAZIO)
    const local = localStorage.getItem('edicoes:' + cidade)
    if (local) { setEdicoes(JSON.parse(local)); return }
    fetch(`/data/${cidade}-edicoes.json`).then((r) => r.json()).then((j) => setEdicoes({ ...VAZIO, ...j })).catch(() => {})
  }, [cidade])
  const onEditar = (ed) => {
    if (!ed) { localStorage.removeItem('edicoes:' + cidade); setEdicoes(VAZIO); return }
    localStorage.setItem('edicoes:' + cidade, JSON.stringify(ed)); setEdicoes(ed)
  }
  useEffect(() => { if (construcao.ativo) cam.modo = 'terceira' }, [construcao.ativo])

  // Os bots (Construtor/Criador) editam o mapa pelo mesmo caminho do modo construção.
  useEffect(() => { ponte.edicoes = edicoes; ponte.onEditar = onEditar })
  useEffect(() => { iniciarCatalogo(); carregarRegras() }, [])
  useEffect(() => { ponte.cidade = cidade; carregarEstado(cidade) }, [cidade]) // árvores cortadas + mochila

  useEffect(() => {
    setMapa(null); setErro(null)
    fetch(`/data/${cidade}.json`).then((r) => { if (!r.ok) throw new Error(); return r.json() })
      .then(setMapa).catch(() => setErro(`Mapa não encontrado. Rode:  npm run mapa ${cidade}`))
  }, [cidade])

  return (
    <>
      <div style={{ position: 'absolute', zIndex: 2, top: 10, left: 10, color: '#e8e2c8' }}>
        <select value={cidade} onChange={(e) => setCidade(e.target.value)}>
          {Object.entries(CIDADES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <div style={{ fontSize: 12, marginTop: 4, opacity: 0.8 }}>WASD / setas ou joystick para andar · arraste para girar a câmera · V = visão do olho · roda = zoom</div>
        {erro && <div style={{ color: '#ffb4a0', marginTop: 6 }}>{erro}</div>}
      </div>
      <Joystick />
      <Controles />
      <Admin logado={logado} setLogado={setLogado} construcao={construcao} setConstrucao={setConstrucao} edicoes={edicoes} onEditar={onEditar} cidade={cidade} />
      <HUD />
      {logado && <ChatAdmin />}
      <Canvas shadows gl={{ stencil: true }} camera={{ fov: 60, near: 0.1, far: 1500, position: [0, 30, 40] }}>
        <Sky sunPosition={[100, 40, 80]} turbidity={8} rayleigh={1.5} />
        <fog attach="fog" args={['#b9c7a5', 60, 420]} />
        <hemisphereLight args={['#fff3d6', '#3d5a2a', 0.7]} />
        <directionalLight position={[80, 120, 60]} intensity={1.6} castShadow shadow-mapSize={[2048, 2048]}
          shadow-camera-left={-120} shadow-camera-right={120} shadow-camera-top={120} shadow-camera-bottom={-120} />
        <Suspense fallback={null}>
          {mapa && <Mundo key={cidade} mapa={mapa} edicoes={edicoes} construcao={{ ...construcao, ativo: logado && construcao.ativo }} onEditar={onEditar} />}
          <Jogador />
          <Interacoes />
          <Bots />
        </Suspense>
      </Canvas>
    </>
  )
}

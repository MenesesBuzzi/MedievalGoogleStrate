import { Suspense } from 'react'
import Modelo from './Modelo.jsx'
import { useCatalogo } from './catalogo.js'

// Itens do catálogo colocados no mapa (cadeira, barril, poço...). Desenha o modelo .glb se o item tiver,
// senão monta o objeto com as peças simples (partes) guardadas no catálogo.
export default function Objetos({ objetos }) {
  const cat = useCatalogo()
  return objetos.map((o) => <Objeto key={o.id} o={o} item={cat.find((i) => i.id === o.item)} />)
}

function Peca({ p }) {
  const mat = <meshStandardMaterial color={p.cor || '#8a6a3f'} roughness={1} flatShading />
  if (p.g === 'o') return <mesh position={p.p} castShadow receiveShadow><cylinderGeometry args={[p.r, p.r, p.h, 8]} />{mat}</mesh>
  if (p.g === 'k') return <mesh position={p.p} castShadow><coneGeometry args={[p.r, p.h, 8]} />{mat}</mesh>
  return <mesh position={p.p} castShadow receiveShadow><boxGeometry args={p.s} />{mat}</mesh>
}

function Objeto({ o, item }) {
  return (
    <group position={[o.x, 0, o.z]} rotation={[0, o.rot || 0, 0]}>
      {item?.modelo
        ? <Suspense fallback={null}><Modelo url={item.modelo} largura={o.w} profundidade={o.d} /></Suspense>
        : (item?.partes || [{ g: 'c', p: [0, 0.6, 0], s: [o.w || 1, 1.2, o.d || 1], cor: '#9a8a6a' }]).map((p, k) => <Peca key={k} p={p} />)}
    </group>
  )
}

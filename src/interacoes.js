// Interações com o mundo, guiadas por regras em public/data/interacoes.json.
// Exemplo de regra: machado + árvore -> a árvore vira toco e dá 3 a 5 madeiras.
//   { "id": "cortar_arvore", "alvo": "arvore", "ferramenta": "machado", "verbo": "Cortar árvore",
//     "tempo": 1.2, "da": { "madeira": [3, 5] }, "deixa": "toco" }
// Hoje o alvo "arvore" existe no mapa (plantas com t === 'arvore'). Para novos alvos (pedra, mina...) é preciso
// criá-los no mapa; as regras e a mochila já aceitam qualquer item.
import { inventario, cortadas, mundo, bus, ponte } from './estado.js'

export const REGRAS_PADRAO = [
  { id: 'cortar_arvore', alvo: 'arvore', ferramenta: 'machado', verbo: 'Cortar árvore', tempo: 1.2, da: { madeira: [3, 5] }, deixa: 'toco' },
]
export let regras = REGRAS_PADRAO

export async function carregarRegras() {
  try {
    const r = await fetch('/data/interacoes.json')
    if (r.ok) { const j = await r.json(); if (Array.isArray(j.regras) && j.regras.length) regras = j.regras }
  } catch { /* usa as regras padrão */ }
}

const lerLocal = (k, vazio) => { try { return JSON.parse(localStorage.getItem(k)) ?? vazio } catch { return vazio } }
const gravarLocal = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* ok */ } }

// Carrega o que já foi cortado nesta cidade e a mochila (salvos no navegador).
export function carregarEstado(cidade) {
  cortadas.set = new Set(lerLocal('cortadas:' + cidade, []))
  cortadas.versao++
  Object.assign(inventario, lerLocal('inventario', {}))
  if (!(inventario.machado > 0)) inventario.machado = 1 // todo jogador começa com um machado (por enquanto)
  bus.dispatchEvent(new Event('inventario'))
}

export function dar(item, n) {
  inventario[item] = (inventario[item] || 0) + n
  gravarLocal('inventario', inventario)
  bus.dispatchEvent(new Event('inventario'))
}
export function gastar(item, n) {
  if ((inventario[item] || 0) < n) return false
  inventario[item] -= n
  gravarLocal('inventario', inventario)
  bus.dispatchEvent(new Event('inventario'))
  return true
}

export const temFerramenta = (regra) => !regra.ferramenta || (inventario[regra.ferramenta] || 0) > 0

// Árvore ainda em pé mais próxima de (x,z) dentro do alcance
export function acharAlvo(x, z, alcance, regra = regras[0]) {
  let melhor = null, dm = alcance
  for (const p of mundo.plantas) {
    if (p.t !== regra.alvo || cortadas.set.has(p.key)) continue
    if (Math.abs(p.x - x) > dm || Math.abs(p.z - z) > dm) continue
    const d = Math.hypot(p.x - x, p.z - z)
    if (d < dm) { dm = d; melhor = p }
  }
  return melhor
}

// Aplica a regra: marca como cortada (vira toco) e entrega os recursos. Retorna o que foi ganho, ou null.
export function aplicarRegra(regra, alvo) {
  if (!alvo || cortadas.set.has(alvo.key)) return null
  cortadas.set.add(alvo.key)
  cortadas.versao++
  gravarLocal('cortadas:' + ponte.cidade, [...cortadas.set])
  const ganhos = {}
  for (const [item, [a, b]] of Object.entries(regra.da || {})) {
    // sorteio fixo por árvore: a mesma árvore sempre rende o mesmo
    const frac = Math.abs(Math.sin((alvo.seed + 1) * 12.9898)) % 1
    const n = a + Math.floor(frac * (b - a + 1))
    ganhos[item] = n
    dar(item, n)
  }
  return ganhos
}

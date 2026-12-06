// Catálogo de tudo que existe no jogo: casas, decoração, recursos, ferramentas, criaturas.
// Cada item guarda de onde veio (fonte/licença), receita de craft (craft) e preço (preco, null = ainda não à venda).
// Fonte inicial: public/data/catalogo.json. As mudanças do Construtor/Criador ficam no navegador do admin
// (localStorage) até você clicar em "📦 Exportar catálogo" e colocar o arquivo de volta em public/data/.
import { useSyncExternalStore } from 'react'

const CHAVE = 'catalogo:v1'
let itens = []
let pronto = false
const ouvintes = new Set()
const avisar = () => ouvintes.forEach((f) => f())
const salvar = () => { try { localStorage.setItem(CHAVE, JSON.stringify(itens)) } catch { /* sem localStorage: segue em memória */ } }

export const norm = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
const sing = (w) => (w.length > 3 && w.endsWith('s') ? w.slice(0, -1) : w)
const palavras = (s) => norm(s).split(/[^a-z0-9]+/).filter(Boolean).map(sing)
export const slug = (s) => norm(s).replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'item'

export async function iniciarCatalogo() {
  if (pronto) return
  pronto = true
  try {
    const local = localStorage.getItem(CHAVE)
    if (local) { itens = JSON.parse(local); avisar(); return }
  } catch { /* ignora e carrega o arquivo */ }
  try {
    const r = await fetch('/data/catalogo.json')
    if (r.ok) { itens = (await r.json()).itens || []; avisar() }
  } catch { /* sem catálogo inicial */ }
}

export async function resetarCatalogo() {
  try { localStorage.removeItem(CHAVE) } catch { /* ok */ }
  pronto = false; itens = []; avisar()
  await iniciarCatalogo()
}

export const listar = () => itens
export const porId = (id) => itens.find((i) => i.id === id) || null

// Acha o item cujo nome aparece no texto ("coloque 3 cadeiras" -> Cadeira). Nome com mais palavras ganha.
// plurais em português: barris->barril, lampioes->lampiao, flores->flor, luzes->luz, bancos->banco
const variantes = (w) => {
  const v = new Set([w, sing(w)])
  if (/(oes|aes)$/.test(w)) v.add(w.slice(0, -3) + 'ao')
  if (w.length > 3 && w.endsWith('is')) { v.add(w.slice(0, -2) + 'il'); v.add(w.slice(0, -2) + 'l') } // barris->barril, animais->animal
  if (/(res|zes)$/.test(w)) v.add(w.slice(0, -2))
  if (w.endsWith('ns')) v.add(w.slice(0, -2) + 'm')
  return [...v]
}
export function achar(texto, categorias) {
  const ws = new Set(norm(texto).split(/[^a-z0-9]+/).filter(Boolean).flatMap(variantes))
  let melhor = null, pm = 0
  for (const it of itens) {
    if (categorias && !categorias.includes(it.categoria)) continue
    const pi = palavras(it.nome)
    if (pi.length && pi.every((w) => ws.has(w)) && pi.length > pm) { melhor = it; pm = pi.length }
  }
  return melhor
}
export const resolver = (ref, categorias) => porId(ref) || achar(ref, categorias)

export function adicionar(item) {
  const base = item.id || slug(item.nome)
  let id = base, n = 2
  while (itens.some((i) => i.id === id)) id = `${base}_${n++}`
  const novo = { categoria: 'decoracao', tamanho: [1, 1], fonte: '', licenca: '', craft: [], preco: null, status: 'rascunho', ...item, id }
  itens = [...itens, novo]; salvar(); avisar()
  return novo
}
export function atualizar(id, patch) {
  itens = itens.map((i) => (i.id === id ? { ...i, ...patch } : i)); salvar(); avisar()
}

export function exportar() {
  const blob = new Blob([JSON.stringify({ versao: 1, itens }, null, 1)], { type: 'application/json' })
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'catalogo.json'; a.click()
}

export function useCatalogo() {
  return useSyncExternalStore((f) => { ouvintes.add(f); return () => ouvintes.delete(f) }, () => itens)
}

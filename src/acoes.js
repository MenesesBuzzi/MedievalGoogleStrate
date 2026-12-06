// Executor de ações dos bots. As ações vêm de DOIS lugares e têm o mesmo formato:
//   1) comandos.js (regras locais, sem internet)   2) o n8n/IA (resposta { fala, acoes: [...] })
// Só os tipos da lista abaixo são aceitos: o que vier do n8n é sempre filtrado aqui.
//
// Ações: falar{texto} · ir{x,z} · seguir · parar · colocar{item,qtd?,x?,z?,rot?} · cortar{n?}
//        preco{item,valor} · aprovar{item} · criar_item{nome,categoria?,tamanho?,partes?,modelo?,fonte?,licenca?,craft?}
//        criar_criatura{nome?,cor?,tam?,olhos?,orelhas?} · fabricar{item,qtd?} · catalogo{categoria?} · estoque · resetar_catalogo
import { bots, jogador, camera as cam, ponte, mundo, inventario, falar } from './estado.js'
import * as cat from './catalogo.js'
import { gastar, dar } from './interacoes.js'
import { emitir } from './n8n.js'

const TIPOS = new Set(['falar', 'ir', 'seguir', 'parar', 'colocar', 'cortar', 'preco', 'aprovar', 'criar_item', 'criar_criatura', 'fabricar', 'catalogo', 'estoque', 'resetar_catalogo'])
export const COLOCAVEIS = ['casa', 'ruina', 'decoracao', 'natureza', 'objeto']

const OK = {
  construtor: ['Sim, mestre! Mãos à obra.', 'Pode deixar, já vou!', 'Marteladas a caminho!'],
  criador: ['Hehe, que ideia deliciosa!', 'Deixe comigo, mestre...', 'Que a criação comece!'],
}
const sorte = (b) => { const l = OK[b] || OK.construtor; return l[Math.floor(Math.random() * l.length)] }
const num = (v) => (v === null || v === undefined || v === '' ? NaN : Number(v))

export function sanitizar(acoes) {
  return (Array.isArray(acoes) ? acoes : []).filter((a) => a && typeof a === 'object' && TIPOS.has(a.tipo)).slice(0, 20)
}

// Ponto à frente do jogador (para onde a câmera olha)
export const frente = (dist) => [jogador.pos.x - Math.sin(cam.yaw) * dist, jogador.pos.z - Math.cos(cam.yaw) * dist]

// Procura um lugar livre (regras do mundo) perto de (x,z), em círculos crescentes.
export function acharLivre(x, z, w, d, rot, casa) {
  const ok = (px, pz) => !mundo.permitido || mundo.permitido(px, pz, w, d, rot, casa)
  if (ok(x, z)) return [x, z]
  for (let r = 2.5; r <= 40; r += 2.5) {
    const n = Math.ceil(r * 2)
    for (let k = 0; k < n; k++) {
      const an = (k / n) * Math.PI * 2, px = x + Math.cos(an) * r, pz = z + Math.sin(an) * r
      if (ok(px, pz)) return [px, pz]
    }
  }
  return null
}

// Coloca de fato (grava nas edições do mapa, no mesmo formato do modo construção).
export function colocarAgora(item, x, z, rot) {
  const ed = ponte.edicoes
  if (!ed || !ponte.onEditar) return false
  const novo = { ...ed, adicionados: [...ed.adicionados], removidos: [...ed.removidos] }
  const id = novo.proxId || 1
  novo.proxId = id + 1
  const [w, d] = item.tamanho || [1, 1]
  const base = { id, x: +x.toFixed(1), z: +z.toFixed(1), rot: +rot.toFixed(3), w, d }
  if (item.categoria === 'casa' || item.categoria === 'ruina') novo.adicionados.push({ ...base, tipo: item.categoria })
  else novo.adicionados.push({ ...base, tipo: 'objeto', item: item.id })
  ponte.edicoes = novo // já vale para a próxima ação, antes de o React redesenhar
  ponte.onEditar(novo)
  emitir('item_colocado', { item: item.id, nome: item.nome, x: base.x, z: base.z })
  return true
}

const CRIATURAS_NOMES = ['Bolinho', 'Fofucho', 'Tico', 'Nuvem', 'Pipoca', 'Gominha', 'Mochi', 'Pudim']

export function executar(padrao, a) {
  const botId = bots[a.bot] ? a.bot : padrao
  const b = bots[botId]
  switch (a.tipo) {
    case 'falar': falar(botId, String(a.texto ?? '').slice(0, 600)); break

    case 'ir': {
      const x = num(a.x), z = num(a.z)
      if (!isFinite(x) || !isFinite(z)) return falar(botId, 'Para onde, mestre? Preciso de x e z.')
      b.fila.push({ tipo: 'ir', x, z }); break
    }
    case 'seguir': b.fila.length = 0; b.melhor = undefined; b.fila.push({ tipo: 'seguir' }); break
    case 'parar': b.fila.length = 0; b.melhor = undefined; break

    case 'colocar': {
      const item = cat.resolver(String(a.item ?? ''), COLOCAVEIS)
      if (!item) return falar(botId, `Não conheço "${a.item}" no catálogo. Diga "catálogo" para ver o que tenho.`)
      const qtd = Math.max(1, Math.min(20, Math.floor(num(a.qtd) || 1)))
      const [bx, bz] = isFinite(num(a.x)) && isFinite(num(a.z)) ? [num(a.x), num(a.z)] : frente(6)
      const [w, d] = item.tamanho || [1, 1]
      const passo = Math.max(w, d) + 1.2, lat = [Math.cos(cam.yaw), -Math.sin(cam.yaw)]
      for (let k = 0; k < qtd; k++) {
        const off = (k - (qtd - 1) / 2) * passo
        b.fila.push({ tipo: 'colocar', item: item.id, x: bx + lat[0] * off, z: bz + lat[1] * off, rot: num(a.rot) || 0, ultimo: k === qtd - 1, qtd })
      }
      falar(botId, `${sorte(botId)} ${qtd}× ${item.nome}.`); break
    }

    case 'cortar': {
      const n = Math.max(1, Math.min(30, Math.floor(num(a.n) || 1)))
      b.fila.push({ tipo: 'cortar', restante: n, total: n, feitas: 0 })
      falar(botId, `${sorte(botId)} Vou cortar ${n} árvore${n > 1 ? 's' : ''}.`); break
    }

    case 'preco': {
      const item = cat.resolver(String(a.item ?? ''))
      const v = num(a.valor)
      if (!item || !isFinite(v) || v < 0) return falar(botId, 'Qual item e qual preço, mestre? Ex.: "preço cadeira 25".')
      cat.atualizar(item.id, { preco: v })
      emitir('preco_definido', { item: item.id, nome: item.nome, preco: v })
      falar(botId, `Anotado: ${item.nome} custa ${v} moedas.`); break
    }
    case 'aprovar': {
      const item = cat.resolver(String(a.item ?? ''))
      if (!item) return falar(botId, 'Qual item devo aprovar?')
      cat.atualizar(item.id, { status: 'aprovado' })
      emitir('item_aprovado', { item: item.id, nome: item.nome, preco: item.preco })
      falar(botId, `${item.nome} aprovado e pronto para o catálogo!`); break
    }

    case 'criar_item': {
      const nome = String(a.nome ?? '').trim().slice(0, 40)
      if (!nome) return falar(botId, 'Qual o nome do modelo?')
      const [w, d] = Array.isArray(a.tamanho) ? a.tamanho.map(Number) : [1.2, 1.2]
      const partes = Array.isArray(a.partes) && a.partes.length ? a.partes.slice(0, 40)
        : [{ g: 'c', p: [0, 0.6, 0], s: [w || 1.2, 1.2, d || 1.2], cor: '#9a8a6a' }] // caixa provisória
      const item = cat.adicionar({
        nome, categoria: a.categoria || 'decoracao', tamanho: [w || 1.2, d || 1.2], partes,
        modelo: a.modelo || null, fonte: a.fonte || 'Construtor (provisório, aguardando modelo)', licenca: a.licenca || 'própria',
        craft: Array.isArray(a.craft) ? a.craft : [],
      })
      emitir('item_criado', { item: item.id, nome: item.nome, categoria: item.categoria })
      falar(botId, `Criei "${item.nome}" no catálogo como rascunho. Diga "coloque ${item.nome.toLowerCase()} aqui" para testar.`); break
    }
    case 'criar_criatura': {
      const nome = String(a.nome || '').trim() || CRIATURAS_NOMES[cat.listar().filter((i) => i.categoria === 'criatura').length % CRIATURAS_NOMES.length]
      const criatura = {
        cor: /^#[0-9a-f]{6}$/i.test(a.cor) ? a.cor : '#c9a3f5',
        tam: Math.max(0.3, Math.min(3, num(a.tam) || 1)),
        olhos: Math.max(1, Math.min(5, Math.floor(num(a.olhos) || 2))),
        orelhas: !!a.orelhas,
      }
      const item = cat.adicionar({ nome, categoria: 'criatura', criatura, fonte: 'Criador (IA)', licenca: 'própria', tamanho: [1, 1] })
      emitir('criatura_criada', { item: item.id, nome: item.nome, ...criatura })
      falar(botId, `Nasceu ${item.nome}! ${criatura.olhos} olho${criatura.olhos > 1 ? 's' : ''}${criatura.orelhas ? ', com orelhinhas' : ''}. Já está passeando por aí.`); break
    }

    case 'fabricar': {
      const item = cat.resolver(String(a.item ?? ''))
      const qtd = Math.max(1, Math.min(50, Math.floor(num(a.qtd) || 1)))
      if (!item) return falar(botId, 'Fabricar o quê, mestre?')
      if (!item.craft?.length) return falar(botId, `${item.nome} não tem receita de craft.`)
      const falta = item.craft.filter((c) => (inventario[c.item] || 0) < c.qtd * qtd)
      if (falta.length) return falar(botId, `Faltam materiais: ${falta.map((c) => `${c.qtd * qtd - (inventario[c.item] || 0)} ${c.item}`).join(', ')}.`)
      item.craft.forEach((c) => gastar(c.item, c.qtd * qtd))
      dar(item.id, qtd)
      falar(botId, `Fabriquei ${qtd}× ${item.nome}!`); break
    }

    case 'catalogo': {
      const filtro = a.categoria ? cat.norm(a.categoria) : null
      const lista = cat.listar().filter((i) => !filtro || cat.norm(i.categoria).startsWith(filtro.slice(0, 5)))
      if (!lista.length) return falar(botId, 'Catálogo vazio nessa categoria.')
      falar(botId, lista.slice(0, 40).map((i) => `• ${i.nome} [${i.categoria}] ${i.preco != null ? i.preco + ' moedas' : 'sem preço'}${i.status === 'rascunho' ? ' (rascunho)' : ''}`).join('\n'), 15000); break
    }
    case 'estoque': {
      const l = Object.entries(inventario).filter(([, n]) => n > 0).map(([k, n]) => `${k}: ${n}`)
      falar(botId, l.length ? 'No estoque: ' + l.join(' · ') : 'O estoque está vazio.'); break
    }
    case 'resetar_catalogo': cat.resetarCatalogo().then(() => falar(botId, 'Catálogo restaurado do arquivo original.')); break
  }
}

export function executarTodas(padrao, acoes) {
  for (const a of sanitizar(acoes)) executar(padrao, a)
}

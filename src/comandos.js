// Entende frases do admin SEM internet (regras simples em português) e devolve ações para acoes.js.
// Se não entender, devolve null -> o chat manda para o n8n (IA), se estiver configurado.
import { achar, norm, listar } from './catalogo.js'
import { COLOCAVEIS } from './acoes.js'

export const AJUDA = `Fale com @construtor ou @criador (ou escolha nos botões). Exemplos:
• "venha aqui" · "vai para 120 -40" · "pare"
• "coloque 3 cadeiras aqui" · "construa uma casa grande em 50 20"
• "corte 5 árvores" · "estoque" · "fabrique cadeira"
• "catálogo" · "preço cadeira 25" · "aprovar cadeira"
• "crie um modelo de estátua"
• "crie uma criatura azul de 3 olhos chamada Bolinho"`

const NUM = '(-?\\d+(?:[.,]\\d+)?)'
const num = (s) => parseFloat(String(s).replace(',', '.'))
const PAL_NUM = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10 }
const COORD = new RegExp(`(?:em|para|pra|ate|ponto|x)\\s*[(]?\\s*(?:x\\s*[:=]?\\s*)?${NUM}\\s*[, ]\\s*(?:z\\s*[:=]?\\s*)?${NUM}`)
const CORES = [['rosa', '#f5a3c7'], ['azul', '#9fd8f0'], ['verde', '#c7f09f'], ['amarel', '#f0d79f'], ['roxo', '#c9a3f5'], ['lilas', '#c9a3f5'],
  ['laranja', '#f5c0a3'], ['vermelh', '#e86a5f'], ['branc', '#f2f2f2'], ['pret', '#3a3a3a'], ['cinza', '#9aa3ad'], ['marrom', '#8b6b4a'], ['dourad', '#e0b04a']]

function quantidade(n) {
  const m = n.match(/\b(\d{1,2})\b/)
  if (m) return +m[1]
  const w = n.split(/[^a-z]+/).find((x) => PAL_NUM[x])
  return w ? PAL_NUM[w] : 1
}

export function interpretar(texto, botSel = 'construtor') {
  let n = norm(texto).trim()
  let bot = botSel
  const m = n.match(/^@?(construtor|criador)\b[\s,:;-]*/)
  if (m) { bot = m[1]; n = n.slice(m[0].length) }
  const fala = (b, t) => ({ tipo: 'falar', bot: b, texto: t })
  const R = (...acoes) => ({ bot, acoes })

  if (/^(ajuda|help|comandos|\?)/.test(n)) return R(fala(bot, AJUDA))
  if (/\b(inventario|estoque|mochila)\b|o que (eu )?tenho/.test(n)) return R({ tipo: 'estoque', bot })
  if (/resetar (o )?catalogo/.test(n)) return R({ tipo: 'resetar_catalogo', bot })
  if (/\bcatalogo\b|lista de itens|o que (voce )?(tem|sabe fazer)/.test(n)) {
    const cate = ['casa', 'ruina', 'decoracao', 'natureza', 'criatura', 'recurso', 'ferramenta'].find((c) => n.includes(c))
    return R({ tipo: 'catalogo', bot, categoria: cate })
  }

  // coordenadas "em 50 20" (e tira do texto para não confundir com quantidade/preço)
  let coord = null
  const mc = n.match(COORD)
  if (mc) { coord = { x: num(mc[1]), z: num(mc[2]) }; n = n.replace(mc[0], ' ') }

  if (/\b(preco|valor|custa|custar)\b/.test(n)) {
    const item = achar(n), v = [...n.matchAll(/(\d+(?:[.,]\d+)?)/g)].map((x) => num(x[1])).pop()
    if (item && isFinite(v)) return R({ tipo: 'preco', bot, item: item.id, valor: v })
    return R(fala(bot, 'Qual item e quanto? Ex.: "preço cadeira 25".'))
  }
  if (/\b(aprov\w+|libere|publique)\b/.test(n)) {
    const item = achar(n)
    return R(item ? { tipo: 'aprovar', bot, item: item.id } : fala(bot, 'Qual item devo aprovar?'))
  }
  if (/\b(fabriqu\w+|craft\w*|produz\w+)\b/.test(n)) {
    const item = achar(n)
    return R(item ? { tipo: 'fabricar', bot, item: item.id, qtd: quantidade(n) } : fala(bot, 'Fabricar o quê?'))
  }

  // Criador: criaturas
  if (/\b(criatura|monstro|bicho|bichinho|pet)s?\b/.test(n) && /\b(crie|cria|criar|faca|fazer|invente|gere|gerar|quero)\b/.test(n)) {
    const cor = CORES.find(([k]) => n.includes(k))?.[1]
    const mo = n.match(/(\d+|um|uma|dois|duas|tres|quatro|cinco)\s+olhos?/)
    const olhos = mo ? (PAL_NUM[mo[1]] || +mo[1]) : (/\bolho\b/.test(n) ? 1 : undefined)
    const nome = texto.match(/(?:chamad[oa]|de nome|nome)\s+([\p{L}\d]+)/iu)?.[1]
    return R({
      tipo: 'criar_criatura', bot: 'criador', nome: nome && nome[0].toUpperCase() + nome.slice(1), cor,
      tam: /\b(gigante|grande|enorme)\b/.test(n) ? 1.8 : /\b(pequen\w*|mini\w*|minuscul\w*)\b/.test(n) ? 0.5 : 1,
      olhos, orelhas: /orelha/.test(n) && !/sem orelha/.test(n),
    })
  }

  // cortar árvores / coletar madeira
  if (/\b(cort\w+|derrub\w+|colet\w+|pegue|junte|traga)\b.*\b(arvore\w*|madeira|lenha|tronco\w*)/.test(n))
    return R({ tipo: 'cortar', bot: 'construtor', n: quantidade(n) })

  // criar um modelo novo no catálogo
  const mm = texto.match(/\b(?:crie|cria|criar|invente|modele|desenhe|gere)\b.*?\b(?:modelo|item|objeto)s?\s+(?:de |da |do |d[ao]s )?(.+)$/i)
  if (mm) return R({ tipo: 'criar_item', bot: 'construtor', nome: mm[1].trim().replace(/[.!?]+$/, '') })

  // construir / colocar algo do catálogo
  if (/\b(constru\w+|coloqu\w+|ponha|posicion\w+|monte|erga|plante|instale|crie|cria|faca)\b/.test(n)) {
    const item = achar(n, COLOCAVEIS)
    if (item) return R({ tipo: 'colocar', bot: 'construtor', item: item.id, qtd: quantidade(n), ...(coord || {}) })
    const nomes = listar().filter((i) => COLOCAVEIS.includes(i.categoria)).map((i) => i.nome).slice(0, 12).join(', ')
    return R(fala('construtor', `Não tenho isso no catálogo. Posso colocar: ${nomes}. Ou diga "crie um modelo de ..." para eu criar um rascunho.`))
  }

  // movimento
  if (/\b(vem|venha|vir|me siga|siga me|segue)\b/.test(n)) return R({ tipo: 'seguir', bot })
  if (/\b(va|vai|ande|anda|caminhe|corra)\b/.test(n)) {
    if (coord) return R({ tipo: 'ir', bot, ...coord })
    return R(fala(bot, 'Para onde? Ex.: "vai para 120 -40" (x e z).'))
  }
  if (/\b(pare|parar|fique|espere|descanse|cancele)\b/.test(n)) return R({ tipo: 'parar', bot }, fala(bot, 'Parado, mestre.'))

  return null
}

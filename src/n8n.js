// Ponte com o n8n (opcional). Configure em .env.local:
//   VITE_N8N_WEBHOOK_URL=https://seu-n8n/webhook/jogo
//   VITE_N8N_TOKEN=um-segredo-qualquer   (enviado no cabeçalho X-Token; confira no n8n)
// Duas mensagens saem do jogo para o MESMO webhook (campo "tipo"):
//   "comando": o admin escreveu algo que as regras locais não entenderam -> o n8n (com IA) responde { fala, acoes }
//   "evento":  algo aconteceu no jogo (item colocado, preço mudou, criatura criada...) -> o n8n faz vendas/marketing/melhorias
// Sem URL configurada, nada disso é enviado e o jogo funciona normalmente.
import { listar } from './catalogo.js'
import { bots, inventario, jogador, ponte } from './estado.js'

const URL_N8N = import.meta.env.VITE_N8N_WEBHOOK_URL
const TOKEN = import.meta.env.VITE_N8N_TOKEN
export const n8nAtivo = () => !!URL_N8N

const cabecalho = () => ({ 'Content-Type': 'application/json', ...(TOKEN ? { 'X-Token': TOKEN } : {}) })

export async function perguntar({ bot, texto }) {
  const b = bots[bot]
  const contexto = {
    cidade: ponte.cidade,
    jogador: { x: +jogador.pos.x.toFixed(1), z: +jogador.pos.z.toFixed(1) },
    bot: { id: bot, x: +b.pos.x.toFixed(1), z: +b.pos.z.toFixed(1), fila: b.fila.length },
    inventario: { ...inventario },
    catalogo: listar().map(({ id, nome, categoria, preco, status }) => ({ id, nome, categoria, preco, status })),
  }
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 25000)
  try {
    const r = await fetch(URL_N8N, { method: 'POST', headers: cabecalho(), body: JSON.stringify({ tipo: 'comando', bot, texto, contexto }), signal: ctl.signal })
    if (!r.ok) throw new Error('n8n ' + r.status)
    return await r.json() // { fala?: string, acoes?: [...] }
  } finally { clearTimeout(t) }
}

export function emitir(evento, dados = {}) {
  if (!URL_N8N) return
  fetch(URL_N8N, { method: 'POST', headers: cabecalho(), keepalive: true, body: JSON.stringify({ tipo: 'evento', evento, dados, cidade: ponte.cidade, ts: Date.now() }) }).catch(() => {})
}

# n8n + bots (Construtor e Criador)

O jogo conversa com **um único webhook** do n8n. Sem `VITE_N8N_WEBHOOK_URL` o jogo funciona igual, só sem IA e sem eventos.

## Configurar
1. No n8n, crie um workflow com o nó **Webhook** (método `POST`, *Respond*: "Using 'Respond to Webhook' Node").
2. Em `.env.local` do jogo:
   ```
   VITE_N8N_WEBHOOK_URL=https://SEU-N8N/webhook/jogo
   VITE_N8N_TOKEN=um-segredo-qualquer
   ```
3. No nó Webhook, em *Options → Allowed Origins (CORS)*, coloque o endereço do jogo (ex.: `http://localhost:5173`).
4. Confira o cabeçalho `X-Token` no n8n (nó IF) e recuse se não bater.

> Tudo que começa com `VITE_` vai para o navegador e qualquer um consegue ler. O token só evita curiosos. Para jogo online de verdade,
> coloque um servidor entre o jogo e o n8n (que guarda o segredo e confere se quem manda é admin).

## 1) Mensagens `tipo: "comando"` — conversa livre com IA
Quando o admin escreve algo que as regras locais (`src/comandos.js`) não entendem, o jogo envia:
```json
{ "tipo": "comando", "bot": "construtor", "texto": "ache um modelo de moinho de vento e coloque perto do rio",
  "contexto": { "cidade": "aquidauana", "jogador": {"x": 12.3, "z": -40.1}, "bot": {"id": "construtor", "x": 8, "z": -30, "fila": 0},
                "inventario": {"madeira": 12, "machado": 1},
                "catalogo": [{"id": "cadeira", "nome": "Cadeira", "categoria": "decoracao", "preco": 25, "status": "aprovado"}] } }
```
E espera de volta (nó **Respond to Webhook**):
```json
{ "fala": "Boa ideia, mestre! Vou criar um rascunho do moinho.",
  "acoes": [ { "tipo": "criar_item", "nome": "Moinho de vento", "categoria": "decoracao", "tamanho": [4, 4],
               "fonte": "https://...", "licenca": "CC0" },
             { "tipo": "colocar", "item": "moinho_de_vento", "x": 30, "z": -10 } ] }
```
Ações aceitas (qualquer outra é ignorada pelo jogo, ver `src/acoes.js`):

| tipo | campos |
|---|---|
| `falar` | `texto` |
| `ir` | `x`, `z` |
| `seguir`, `parar` | — |
| `colocar` | `item` (id ou nome), `qtd?`, `x?`, `z?` (sem x/z = à frente do jogador), `rot?` |
| `cortar` | `n?` |
| `criar_item` | `nome`, `categoria?`, `tamanho?` `[w,d]`, `partes?`, `modelo?` (URL de .glb), `fonte?`, `licenca?`, `craft?` `[{item,qtd}]` |
| `criar_criatura` | `nome?`, `cor?` (`#rrggbb`), `tam?`, `olhos?`, `orelhas?` |
| `preco` | `item`, `valor` |
| `aprovar` | `item` |
| `fabricar` | `item`, `qtd?` |
| `catalogo`, `estoque`, `resetar_catalogo` | — |

Use `"bot": "criador"` dentro da ação para escolher quem executa.

### Prompt sugerido para o nó AI Agent
> Você é o {{ $json.body.bot }} de um jogo medieval low poly. Responda SEMPRE em JSON `{ "fala": string, "acoes": [...] }` usando só as ações da tabela.
> Fale como personagem de RPG, em português, curto. O Construtor cuida de casas, decoração e craft; o Criador, de criaturas.
> Use o catálogo do contexto; se faltar o item, crie um rascunho (`criar_item`) e nunca marque como aprovado sozinho.
> Para achar modelos na internet use só fontes com licença livre (Quaternius, Kenney: CC0; poly.pizza: confira cada modelo) e preencha `fonte` e `licenca`.

## 2) Mensagens `tipo: "evento"` — vendas, marketing e melhorias
O jogo avisa o n8n (sem esperar resposta):
```json
{ "tipo": "evento", "evento": "item_aprovado", "dados": { "item": "cadeira", "nome": "Cadeira", "preco": 25 }, "cidade": "aquidauana", "ts": 1765000000000 }
```
Eventos hoje: `item_colocado`, `item_criado`, `item_aprovado`, `preco_definido`, `criatura_criada`, `tarefa_concluida`.
Use um nó **Switch** em `{{$json.body.evento}}` para, por exemplo:
- `item_aprovado` → gerar texto de divulgação e postar nas redes / enviar para uma planilha de lançamentos;
- `preco_definido` → atualizar a tabela da loja;
- `tarefa_concluida` → registrar quanto de madeira foi coletado e sugerir melhorias.

Para esses eventos o fluxo termina com **Respond to Webhook** devolvendo `{ "ok": true }`.

## Venda para jogadores (próximo passo)
O catálogo já guarda `preco` e `status` (`rascunho` / `aprovado`). Para vender de verdade falta uma **loja** no jogo e um **servidor** que
confirme o pagamento e a posse dos itens. O n8n pode receber o pagamento (Stripe/Mercado Pago) e liberar o item pelo servidor.

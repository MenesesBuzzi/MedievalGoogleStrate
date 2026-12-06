# Cidades Medievais — Aquidauana, Anastácio e Campo Grande

Jogo em React (Vite + react-three-fiber) que transforma o mapa real (OpenStreetMap) das cidades
em vilas medievais abandonadas, tomadas por plantas e com bichinhos estranhos e fofos.
Tudo funciona **já sem modelos** (formas low poly geradas no código). Quando você coloca os .glb
nas pastas, o jogo troca sozinho.

## 1. Rodar
```
npm install
npm run mapa          # baixa Aquidauana+Anastácio e Campo Grande (Centro) do OpenStreetMap
npm run dev           # abre em http://localhost:5173
```
Se o `npm run mapa` der erro 502/504, o servidor Overpass está cheio: espere 1 min ou use outro:
`OVERPASS=https://overpass.kumi.systems/api/interpreter npm run mapa`
(No Windows PowerShell: `$env:OVERPASS="https://overpass.kumi.systems/api/interpreter"; npm run mapa`)

A "Vila demo" já vem pronta para testar sem internet.
Para mudar a área (ex.: Campo Grande maior), edite os `bbox` em `scripts/fetch-osm.mjs`.

## 2. Modelos low poly grátis (todos CC0 — pode usar em jogo comercial, sem crédito obrigatório)
Baixe a versão **glTF** quando houver e jogue os `.glb`/`.gltf` nas pastas:

| Pasta | Pack | Link |
|---|---|---|
| `public/models/casas` | Quaternius — Medieval Village MegaKit (300+ peças) | https://quaternius.com/packs/medievalvillagemegakit.html |
| `public/models/ruinas` | Quaternius — Ultimate Modular Ruins (**só FBX/Blend → precisa Blender**) | https://quaternius.com/packs/ultimatemodularruins.html |
| `public/models/natureza` | Quaternius — Stylized Nature MegaKit | https://quaternius.com/packs/stylizednaturemegakit.html |
| `public/models/criaturas` | Quaternius — Cute Monsters / Ultimate Monsters / Ultimate Animated Animals | https://quaternius.com/packs/cutemonsters.html · https://quaternius.com/packs/ultimatemonsters.html · https://quaternius.com/packs/ultimateanimatedanimals.html |
| `public/models/personagens` | Quaternius — RPG Characters (ou KayKit Adventurers) | https://quaternius.com/packs/rpgcharacters.html · https://kaylousberg.itch.io/kaykit-adventurers |

Extras opcionais: Kenney Fantasy Town Kit e Nature Kit (kenney.nl, CC0) e poly.pizza (confira a licença de cada modelo).

Depois de copiar os arquivos:
```
npm run modelos       # gera src/modelos.json com tudo que achou nas pastas
```
Dica: na pasta `casas` coloque só casas inteiras (não paredes soltas do kit modular), senão aparecem
paredes avulsas no lugar das casas. O primeiro arquivo de `personagens` vira o jogador
(animações com nome Idle / Walk / Run são tocadas automaticamente).

## 3. Quando precisa do Blender (versão 4.x, grátis)
Só em 2 casos:
1. **Ruínas (FBX → GLB):** File › Import › FBX → File › Export › glTF 2.0, formato *glTF Binary (.glb)*.
2. **Montar casas do kit modular** (MegaKit vem em peças): junte paredes+telhado numa casa, selecione tudo,
   Export › glTF Binary com *Selected Objects* marcado. Faça umas 5–10 casas diferentes e 3–5 ruínas
   (casa sem telhado, parede quebrada). Pra ficar "abandonada": telhado faltando, porta torta, tábuas.
Personagens, monstros e natureza já vêm em glTF — **não precisa de Blender pra eles**.

## Como funciona
- `scripts/fetch-osm.mjs`: baixa construções, ruas, rios, áreas verdes e árvores do OSM e converte em metros.
- Cada construção real vira uma casa; ~65% ficam abandonadas (inclinadas, com hera e arbustos) e metade delas vira ruína.
  É determinístico: a mesma casa sempre fica igual.
- Só renderiza o que está perto do jogador (casas 260 m, plantas 140 m) para rodar leve.
- Ruas viram trilhas de terra, o rio Aquidauana vira faixa d'água, mato nasce no meio das ruas.
- 24 criaturas passeiam e dão pulinhos perto do jogador.
- O OSM daqui tem poucas casas mapeadas, então `src/preencher.js` completa: casas dos dois lados das ruas onde não há nada
  e dezenas de milhares de árvores nos terrenos vazios (desenhadas com InstancedMesh, bem leve).
- Colisão (`src/colisao.js`): o jogador bate nas casas, ruínas e troncos das árvores.
- Controles: WASD/setas ou joystick na tela (celular). Arraste o mouse (ou o dedo na metade direita) para girar a câmera,
  roda do mouse = zoom, **V** ou o botão 👁 = visão do olho (1ª pessoa; clique para travar o mouse, Esc solta).

Próximos passos fáceis: missões, sons, dia/noite.

## Como funciona (pra você aprender e mexer)

### Rio fundo e "líquido" (`src/Agua.jsx`)
O chão é um plano reto, então o truque é **abrir um buraco nele** com o *stencil buffer*:
1. Desenha o formato do rio numa **máscara invisível** primeiro (`renderOrder={-10}`, `colorWrite={false}`), que grava 1 no stencil.
2. O material do chão tem `stencilFunc: NotEqualStencilFunc` → ele **não é desenhado** onde está 1. Pronto, buraco.
3. Dentro do buraco: **leito** (fundo marrom em `-PROFUNDIDADE`), **margens** inclinadas e a **água** em `y = -0.6`.
4. A água é um `ShaderMaterial`: o vertex shader faz ondinhas (`sin` com o tempo) e o fragment shader faz
   cor mais escura no meio, espuma na margem e listras que descem o rio (o `uv.x` é a distância ao longo do rio).
- Mais fundo: mude `PROFUNDIDADE` em `src/agua.js`. Cor da água: `fundo` e `raso` no shader.
- Lagos (`natural=water` do OSM) usam `THREE.Shape` com o mesmo truque.

### Pontes (`src/agua.js` → `criarAgua`)
Para cada segmento de rua × segmento de rio calcula a **interseção de dois segmentos**. Onde cruza, cria uma ponte
alinhada com a rua, com comprimento = largura do rio ÷ seno do ângulo (rua torta = ponte maior), pilares e mureta.
O jogador **não entra na água funda** (`bloqueia`) — só passa por cima da ponte (`emPonte`), e sobe um pouquinho nela.

### Regras de onde pode ter casa (`src/preencher.js`)
Funções de distância rápidas (grade de 25 m): `distRua(x,z)` e `distAgua(x,z)` (negativo = em cima).
- Casa do mapa real dentro da água é descartada.
- Casa gerada: longe da rua (`d/2 + 1`), longe da água (`raio + 3`), não em cima de ponte, não encostando em outra.
- Árvore: fora da rua e da água. Quer regra nova (ex.: nada perto da igreja)? Adicione um `if (...) continue` ali.

### Login do admin e modo construção (`src/auth.js`, `src/Admin.jsx`, `src/Construcao.jsx`)
1. Crie a senha: `npm run senha -- admin SuaSenhaForte` (gera `.env.local`, que NÃO vai pro git). Reinicie o `npm run dev`.
2. No jogo: botão **🔒 Admin** (canto superior direito) → entrar → **Ligar modo construção**.
3. Ferramentas: Casa, Ruína, Árvore, Apagar; tamanho P/M/G; **R** gira; clique coloca.
   O fantasma fica **verde** onde pode e **vermelho** onde é proibido (mesmas regras acima).
4. As edições ficam salvas no navegador. **💾 Exportar JSON** baixa `<cidade>-edicoes.json`:
   coloque em `public/data/` e todo mundo que abrir o jogo vê suas construções.
- Segurança: a senha fica só como hash SHA-256, mas é tudo no navegador. Serve pra jogo local/demo.
  Pra jogo online de verdade, faça o login no servidor (ex.: Supabase Auth) e salve as edições numa tabela com RLS
  (só admin escreve) — dá pra usar o guia de PostgreSQL, parte 7.
- Teste rápido: no console do navegador, `teleporte(x, z)` leva o personagem pra qualquer ponto.

## Bots, catálogo e interações (Construtor e Criador)
Entre como admin e use o **chat 💬** (canto direito de baixo). Fale com o 🔨 Construtor ou o 🧪 Criador em português; digite `ajuda`.
- **Catálogo** (`public/data/catalogo.json`): tudo que existe (casas, decoração, recursos, ferramentas, criaturas) com fonte, licença, receita de craft,
  preço (`null` = ainda não vende) e status (`rascunho`/`aprovado`). Os itens que os bots criam ficam no seu navegador; use **📦 Exportar catálogo** e
  coloque o arquivo em `public/data/`. `npm run catalogar` põe no catálogo, como rascunho, todo `.glb` das pastas `public/models/`.
- **Exemplos**: `coloque 3 cadeiras aqui`, `construa uma casa grande em 50 20`, `corte 5 árvores`, `fabrique cadeira`, `preço cadeira 25`,
  `aprovar cadeira`, `crie um modelo de estátua`, `crie uma criatura azul de 3 olhos chamada Bolinho`, `venha aqui`, `vai para 120 -40`.
- **Interações** (`public/data/interacoes.json`): chegue perto de uma árvore e aperte **E** (ou o botão): com o machado ela vira **toco** e dá madeira
  na mochila. As regras são dados (ferramenta, tempo, o que dá); o que foi cortado fica salvo no navegador.
- **n8n**: conversa livre com IA e eventos de vendas/marketing. Veja `n8n/LEIAME-n8n.md`.
- Só o admin comanda os bots, mas essa trava é no navegador (ver aviso de segurança acima): para jogo online, valide no servidor.

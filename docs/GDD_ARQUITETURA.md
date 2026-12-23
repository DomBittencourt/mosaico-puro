# Mosaico Puro — GDD & Arquitetura Técnica (Handoff Beta → Produção)

**Versão do Protótipo:** v7 (`mosaico_puro_save_v7`)  
**Arquivo Base:** `index.html` (4.781 linhas • ~182 KB • Single-File HTML5 Canvas + CSS + JS)  
**Plataforma-Alvo:** YouTube Playables (Mobile Portrait + Desktop) & Web Standalone  
**Idioma:** Português do Brasil (`pt-BR`)

---

## 1. Visão Geral e Pilares de Design

**Mosaico Puro** é um jogo de mosaico tátil e satisfatório sem power-ups, construído em torno de três pilares:
1. **Mosaico em Tela Cheia:** o tabuleiro é o fundo completo da experiência; todos os controles (Navegação, Reiniciar, Zoom, Título/Progresso, Cronômetro, Som e Bandeja) são pop-ups flutuantes translúcidos em vidro creme.
2. **Estética Alegre e Elegante:** direção de arte leve, luminosa, sutilmente fofa e sutilmente elegante — gradiente céu-creme-pêssego em cache, pedrinhas esmaltadas estilo macaron/cabochão com brilho especular suave.
3. **Dopamina Progressiva:** cada interação entrega feedback visual e sonoro escalonado (faísca ao levantar, anéis luminosos no encaixe, combo com elevação tonal progressiva, pulso elástico do tabuleiro, ondas de brilho ao completar uma zona 8-conectada ou uma cor inteira).

---

## 2. Hub Biblioteca e Fluxo de Entrada

Inspirado em `referencias/ref_hub_biblioteca.jpg`, o Hub possui:
- **Cabeçalho editorial:** título do modo ativo + pílula de progresso (`concluídas / total`).
- **Seletor de 3 Modos no topo do Hub:** `Clássico` | `Zen` | `Rápida`.
- **Card de Destaque Diário:** `Imagem Diária` (Clássico) / `Pintura Zen do Dia` (Zen), ou os **3 Cards de Partida Rápida** na aba `Rápida`.
- **Filtros por Categoria:** `Todas`, `Campo`, `Água`, `Jardim`.
- **Grade Rolável com Miniaturas em Canvas Vivo:** renderização procedural instantânea de todas as artes.
- **Barra Inferior Fixa:** `Biblioteca`, `Coleções`, `Diário` (com ponto indicador) e `Trabalhos`.

### Animações-Assinatura Validadas
1. **Cards Misteriosos + Onda de Revelação (`triggerCardRippleReveal`):**
   - Artes ainda não reveladas ficam sob um véu perolado fosco com micropartículas luminosas em movimento (sem emblema de estrela em círculo).
   - Ao clicar em qualquer ponto `(clientX, clientY)` do card, nasce uma onda luminosa circular + `clip-path` expansivo a partir da coordenada exata do clique, revelando a arte e abrindo o modal centralizado `#ov-reveal` com o botão **Iniciar**.
2. **Tornado Inicial a partir do Centro (`createTornadoIntro`):**
   - Na primeira entrada em níveis do Clássico, Sprint 8×8 e Relâmpago por Cor:
     - `0.00s – 0.72s`: arte exibida 100% montada e organizada.
     - `0.72s – 2.02s`: redemoinho nasce no centro do tabuleiro, intensifica e arremessa as pedrinhas em todas as direções.
     - `2.02s – 2.95s` (ou `1.95s` total nos modos rápidos): pedrinhas aterrissam em suas manchas orgânicas pré-programadas (100% derangement em clusters aproximados de 2–7 peças).

---

## 3. Os 3 Modos de Jogo

| Modo | Grade & Visual | Controles Principais | Condição de Vitória / Progresso |
| :--- | :--- | :--- | :--- |
| **Clássico** | Grades 14×14 a 20×20 coloridas, embaralhadas em manchas orgânicas | Toque seleciona cluster 8-direções (Moore) com prioridade de origem; toque em casa vazia da cor certa encaixa; bandeja flutuante recolhível armazena excedentes; pinça/scroll faz zoom (`0.95×–3.5×`) | 100% das pedrinhas encaixadas na cor correta |
| **Zen** | Grades 14×14 a 20×20 em **preto e branco numerado (`1..K`)** com destaque suave nas casas do número ativo | **Barra horizontal rolável de 1 linha (`#zen-bar`)** na parte inferior (inicia sempre no nº 1, anel de progresso cônico, auto-avança ao concluir cor) + **toque e arraste contínuo ("varrer pintando")** | 100% das casas pintadas; ritmo relaxante sem cronômetro |
| **Rápida · Sprint 8×8** | Mini-mosaicos 8×8 com tornado acelerado (`1.95s`) | Regras do Clássico em ritmo sprint | Cronômetro crescente + medalhas (`🥇 Ouro ≤ 35s`, `🥈 Prata ≤ 55s`, `🥉 Bronze`) + recorde `bestSprint` |
| **Rápida · Corrida 60s** | Micro-mosaicos 6×6 infinitos sem tornado | Regras do Clássico ultrarrápidas | Cronômetro regressivo de `60s`, `+15s` de bônus e multiplicador (`100 × sequência`) por arte + recorde `best60s` |
| **Rápida · Relâmpago por Cor** | Mini-mosaicos 8×8 com pílula de onda ativa (`#wave-pill`) | Libera 1 cor por onda; tocar em qualquer cluster da cor ativa dispara todas as peças em cascata direto para os alvos (com auto-lock em trocas felizes e avanço automático de ondas) | Todas as ondas concluídas no menor tempo + medalha |

---

## 4. Inventário de Conteúdo Atual (Catálogos)

- **Clássico (`LEVELS` — 8 artes):** `Casa no Campo (20×20)`, `Entardecer no Lago (16×16)`, `Farol da Costa (16×16)`, `Ponte no Jardim (14×14)`, `Flor de Lótus (16×16)`, `Montanha do Sol (16×16)`, `Barquinho Azul (16×16)`, `Tulipa da Manhã (14×14)`.
- **Zen (`ZEN_LEVELS` — 8 artes: 2 compartilhadas + 6 exclusivas):** `Casa no Campo (20×20)`, `Flor de Lótus (16×16)`, `Jardim das Borboletas (16×16)`, `Céu de Balões (16×16)`, `Cachoeira Serena (16×16)`, `Estrela do Mar (14×14)`, `Cerejeira em Flor (16×16)`, `Vela ao Pôr do Sol (16×16)`.
- **Sprint 8×8 & Relâmpago por Cor (`QUICK_SPRINT_LEVELS` — 6 artes):** `Casinha Express (8×8)`, `Sol no Mar (8×8)`, `Árvore Frutada (8×8)`, `Coração Coral (8×8)`, `Veleiro Rápido (8×8)`, `Flor Solar (8×8)`.
- **Corrida 60s (`QUICK_MICRO_LEVELS` — 6 micro-artes):** `Solzinho (6×6)`, `Casinha (6×6)`, `Pinheiro (6×6)`, `Barquinho (6×6)`, `Florzinha (6×6)`, `Ilha Azul (6×6)`.

---

## 5. Arquitetura Técnica Atual (`index.html`)

- **Renderização:** Canvas 2D (`#board`) com camadas estáticas em offscreen cache (`rebuildStaticCaches`, `boardDirty`, `trayDirty`) para manter 60 FPS mesmo em dispositivos móveis modestos.
- **Áudio (`AudioFX`):** 100% procedural via Web Audio API (xilofone ascendente no Zen, escala pentatônica por combo no Clássico/Rápida, feedback suave de bloqueio, acordes de zona/cor completa e fanfarra de vitória). Sem arquivos `.mp3`/`.wav` externos.
- **Persistência (`Bridge` + `saveState`):** chave `mosaico_puro_save_v7` com `completedKeys`, `revealedKeys`, `bestSprint`, `best60s`, `currentLevel`, retrocompatível com `completed` e `revealed`. Integra `window.ytgame` quando presente e faz fallback seguro em `localStorage` com `try/catch`.
- **Input Unificado:** `Pointer Events` com suporte simultâneo a mouse, toque único, pinça multi-toque (2 dedos para zoom + pan) e arraste contínuo no Modo Zen.

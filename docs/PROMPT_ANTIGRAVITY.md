# Prompt de Kickoff — Mosaico Puro (Beta → Produção no Antigravity)

> Cole este prompt diretamente no Antigravity após importar a pasta `mosaico_puro_antigravity_pack/`.

---

Você está assumindo o protótipo jogável validado do jogo **Mosaico Puro** (`index.html`), desenvolvido em português (`pt-BR`) com foco em **YouTube Playables** (HTML5 standalone, 100% offline, zero dependências externas, áudio procedural WebAudio e ponte `ytgame` SDK).

Antes de alterar qualquer linha de código, leia integralmente:
1. `GDD_ARQUITETURA.md` — regras de jogo, os 3 modos, direção de arte, animações-assinatura e arquitetura técnica atual.
2. `CHECKLIST_PRODUCAO.md` — plano de saída do beta para produção.
3. `referencias/ref_hub_biblioteca.jpg` e `referencias/ref_grid_mosaico.jpg` — referências visuais originais.
4. `index.html` — protótipo completo e funcional (4.781 linhas, ~182 KB).

## Regras Inegociáveis (NÃO regredir)
- **Zero power-ups / zero pay-to-win**: o prazer do jogo vem da leitura espacial pura, do tato e da sensação de encaixe.
- **Direção de arte**: leve, ensolarada, sutilmente fofa e sutilmente elegante (paleta pastel-esmalte sobre fundo céu-creme-pêssego, HUD flutuante translúcido, mosaico ocupando a tela inteira ao fundo).
- **Vizinhança de 8 direções (Moore: N, NE, L, SE, S, SO, O, NO)** com **prioridade de origem** (as peças mais próximas do primeiro clique saem primeiro).
- **Cards misteriosos no Hub**: véu perolado fosco com micropartículas luminosas flutuando (nunca recolocar ícone de estrela amarela em círculo) + revelação por onda circular a partir da coordenada exata do clique + modal grande de apresentação com botão **Iniciar**.
- **Tornado inicial**: na primeira abertura de fases Clássico/Sprint/Relâmpago, a arte aparece 100% montada, um redemoinho nasce no centro, intensifica e espalha as peças em manchas orgânicas pré-programadas.
- **3 Modos ativos no topo do Hub (`Clássico` | `Zen` | `Rápida`)**:
  - **Clássico**: grade colorida embaralhada + bandeja flutuante recolhível.
  - **Zen**: grade P&B numerada (`1..K`), destaque suave da cor ativa, barra horizontal rolável de 1 linha iniciando sempre no número 1, e pintura por toque + arraste contínuo ("varrer pintando").
  - **Rápida**: 3 submodos jogáveis direto nos cards (**Sprint 8×8**, **Corrida 60s** e **Relâmpago por Cor**) + seletor de modo para a galeria 8×8 abaixo.
- **Compliance YouTube Playables**: zero requisições de rede externas, tamanho final leve (<< 15 MiB), áudio desbloqueado no primeiro gesto, sem `preventDefault()` em `Escape`, persistência via `ytgame.game.saveData` com fallback em `localStorage`.

## Sua Missão Agora (Fase 1 — Auditoria e Plano de Produção)
1. Inspecione `index.html` e confirme que todos os 3 modos, animações e responsividade (mobile portrait + desktop) estão íntegros.
2. Proponha e execute o plano de **saída do beta para produção** seguindo `CHECKLIST_PRODUCAO.md`:
   - Modularização limpa (se recomendável, ex.: Vite + Vanilla TS/JS gerando bundle final compatível com YouTube Playables) preservando 100% da fidelidade visual e mecânica.
   - Polimento de game feel (especialmente o "Boom de Dopamina" na conclusão final do mosaico, feedback tátil/sonoro e fluidez em 60 FPS no mobile).
   - Expansão estruturada de catálogo (pipeline fácil para adicionar novas artes em `Clássico`, `Zen` e `Rápida`).
   - Suíte de testes automatizados (smoke tests dos 3 modos, verificação de bundle offline e validação de performance).

Comece apresentando o diagnóstico técnico do protótipo atual e o plano de execução em etapas curtas e verificáveis.

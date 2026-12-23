# Checklist de Produção — Mosaico Puro (Saída do Beta)

Use este roteiro no Antigravity para transformar o protótipo validado em build de produção pronta para publicação.

## Fase 1 — Estrutura & Engenharia de Código
- [ ] Decidir entre manter build single-file otimizado ou modularizar em **Vite + TypeScript** (`src/core/`, `src/modes/`, `src/audio/`, `src/ui/`, `src/levels/`) mantendo saída estática limpa para YouTube Playables.
- [ ] Extrair os 4 catálogos de fases (`LEVELS`, `ZEN_LEVELS`, `QUICK_SPRINT_LEVELS`, `QUICK_MICRO_LEVELS`) para arquivos de dados validados por schema (dimensões retangulares consistentes, paleta válida, mínimo de cores distintas).
- [ ] Garantir versionamento e migração automática do `saveState` (`v7` → `v8+`) sem perda de progresso do jogador.

## Fase 2 — Polimento de Game Feel ("Boom de Dopamina")
- [ ] Elevar a **sequência de vitória final** ao completar 100% de um mosaico: pulso luminoso varrendo toda a arte finalizada, chuva de partículas em camadas, acorde musical climático e transição suave para a tela de conquista (com preview nítido da obra concluída).
- [ ] Ajustar micro-feedbacks táteis (`navigator.vibrate` opcional e seguro quando suportado no mobile) e contraste dos números no Modo Zen em telas pequenas (360px de largura).
- [ ] Validar suavidade do zoom/pan em telas com `devicePixelRatio` alto (2× / 3×) sem queda de quadros durante o tornado inicial.

## Fase 3 — QA Funcional Completo (Mobile + Desktop)
- [ ] **Hub:** troca entre `Clássico`, `Zen` e `Rápida`; filtros de categoria; abas `Biblioteca`, `Coleções`, `Diário`, `Trabalhos`; persistência de `revealedKeys` e `completedKeys`.
- [ ] **Revelação & Tornado:** clique em cantos e centro do card misterioso gera onda originada no ponto exato; tornado só roda na primeira entrada (ou quando acionado) e nunca deixa peças presas fora do tabuleiro.
- [ ] **Clássico:** seleção 8-direções (Moore), prioridade pela primeira peça clicada, envio exato para grade e bandeja, regra estrita de cor correta.
- [ ] **Zen:** início sempre no nº 1, rolagem horizontal fluida na barra inferior, toque e arraste contínuo ("varrer pintando") sem conflitar com zoom de 2 dedos, auto-avanço ao concluir uma cor.
- [ ] **Partida Rápida:** abertura imediata nos 3 cards (`Sprint 8×8`, `Corrida 60s`, `Relâmpago por Cor`), seletor da galeria 8×8, cronômetro, bônus `+15s` na Corrida 60s, avanço de ondas sem travamento no Relâmpago por Cor, e reinício limpo em todos os submodos.

## Fase 4 — Compliance YouTube Playables & Release
- [ ] Confirmar **zero requisições externas** (fontes, scripts, imagens e áudio 100% locais/procedurais).
- [ ] Verificar integração completa dos hooks `ytgame.game.firstFrameReady()`, `ytgame.game.gameReady()`, `ytgame.system.onAudioEnabledChange`, `ytgame.system.onPause`, `ytgame.system.onResume`, `ytgame.engagement.sendScore` e `ytgame.game.saveData`.
- [ ] Confirmar que a tecla `Escape` nunca tem `preventDefault()` chamado.
- [ ] Validar tamanho total do pacote final (meta `< 2 MiB`, limite YouTube Playables `<= 15 MiB` inicial / `<= 30 MiB` total).
- [ ] Gerar build final minificado + relatório de QA assinado.

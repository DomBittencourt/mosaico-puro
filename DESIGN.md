# DESIGN.md — Mosaico Puro (Tokens & Direção de Arte Oficial)

> Fonte única de verdade visual para **Mosaico Puro** (Mobile Android/iOS via Capacitor + YouTube Playables Web).
> Segue a skill `design-sem-cara-de-ia` e as Regras Inegociáveis de `GDD_ARQUITETURA.md`.

## 1. Identidade & Atmosfera
- **Personalidade:** Leve, ensolarada, sutilmente fofa e sutilmente elegante (pastel-esmalte / macaron / cabochão sobre manhã ensolarada céu-creme-pêssego).
- **Proibições explícitas (Zero AI Slop / Zero Clutter):**
  - Nunca usar fonte `Inter`, `Roboto` ou `Arial` chapada como título editorial;
  - Nunca usar gradiente roxo-azul/indigo neon, dark-cyberpunk ou glassmorphism escuro;
  - Nunca adicionar power-ups (varinha, pincel, ímã), moedas, loja pay-to-win ou botões de anúncio (`+12`);
  - Nunca recolocar ícone de estrela amarela em círculo sobre os cards misteriosos (usar exclusivamente o véu perolado fosco com micropartículas luminosas flutuando).

## 2. Paleta de Tokens (Superfícies & Tinta)
- **Céu-Creme-Pêssego (Tabuleiro Fullscreen):** `#d7edff` (0%) → `#fff6ec` (56%) → `#ffeae0` (100%), com halo solar quente `rgba(255, 232, 163, 0.55)` no canto superior direito.
- **Fundo Editorial do Hub:** `#faf7f4` (0%) → `#fffaf5` (55%) → `#fef2ea` (100%).
- **Vidro Creme Flutuante (`--glass-bg`):** `rgba(255, 253, 250, 0.90)` com borda `--glass-border: rgba(255, 255, 255, 0.96)` e anel `--peach-ring: rgba(247, 198, 173, 0.48)`.
- **Tintas Tipográficas:**
  - `--ink`: `#2c2f48` / `#343a59` (marinho-ardósia quente, nunca `#000000` puro).
  - `--muted`: `#707796` (cinza-lavanda suave).
- **Acentos por Modo:**
  - **Clássico:** `#56b6ff` → `#4895ef` (azul céu luminoso).
  - **Zen:** `#62cfa2` → `#39b58a` (jade sereno).
  - **Rápida:** `#ffb84d` → `#f26d5b` (âmbar-coral vibrante).

## 3. Paleta Esmaltada das Pedrinhas (`COLOR_KEYS` / `COLOR_HEX`)
| Código | Nome | Hex | Uso Principal |
| :---: | :--- | :---: | :--- |
| `S` | Céu Claro | `#6ec3ff` | Céu diurno, reflexos suaves |
| `W` | Pérola Branca | `#ffffff` | Nuvens, velas, espuma, pétalas |
| `Y` | Sol Dourado | `#ffd046` | Sol, miolos de flores, luzes |
| `T` | Terracota Coral | `#f26d5b` | Telhados, flores quentes, cascos |
| `C` | Creme Areia | `#fff1dd` | Paredes, areia da praia |
| `B` | Madeira Mel | `#b56b49` | Portas, montanhas, pontes |
| `K` | Cacau Tronco | `#8f5b3c` | Troncos, mastros, contornos quentes |
| `A` | Água Profunda | `#4895ef` | Mar, lagos, janelas |
| `L` | Grama Lima | `#8cd959` | Relva iluminada, brotos |
| `G` | Verde Folha | `#56b868` | Campos, colinas, caules |
| `F` | Pinheiro | `#2f9e6f` | Copas densas, sombras vegetais |

## 4. Tipografia & Ergonomia Mobile (Play Store & App Store)
- **Títulos Editoriais (Hub, Revelação, Conquista):** `Georgia, "Times New Roman", serif` com `text-wrap: balance`.
- **UI Funcional, Contadores e Números Zen:** `system-ui, -apple-system, "Segoe UI", sans-serif` com `font-variant-numeric: tabular-nums`.
- **Alvos de Toque (WCAG 2.5.5 / Apple HIG / Play Families):** área clicável mínima de `44×44 px` em telas `pointer: coarse` (usando pseudo-elemento `::after` nos botões compactos do HUD para preservar a leveza visual).
- **Safe Areas Nativas:** `max(..., env(safe-area-inset-*))` no topo (Dynamic Island / Notch) e na base (Home Indicator iOS / barra de gestos Android).

## 5. Hub Mesa Viva Full-Bleed (Opção B Oficial — Zero Cara de IA)
- **Palco Full-Bleed Interativo (`#hub-live-mosaic` / `LiveMesaBoard`):** o mosaico em destaque ocupa os ~52% superiores da tela inteira, sangrando até o topo. O jogador pode **tocar ou deslizar o dedo nas pedrinhas ali mesmo no Hub** para senti-las pulsar em onda 3×3 e tocar notas da escala pentatônica (com haptics leve).
- **Gaveta Editorial em Papel Alabastro (`#mesa-drawer`):** folha opaca `#FAF8F3` (zero glassmorphism/blur) com hairlines de `1px` (`rgba(30,29,27,0.09)`), puxador expansível no topo (`Ver todas →` / `Ver mesa ↑`), seletor tipográfico `Clássico | Zen | Rápida`, faixa horizontal deslizável de obras silenciosas e barra inferior limpa ancorada com sistema único de ícones SVG (zero emojis).
- **Auditoria Anti-IA:** validado com `checar-cara-de-ia.mjs` com **0 sinais**.

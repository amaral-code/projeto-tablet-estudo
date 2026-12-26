# Domina 80

Jogo de conquista de território para celular na vertical. TypeScript estrito, Phaser 4, Vite. Leia `docs/PLAN.md` para saber a fase atual e `docs/DECISIONS.md` antes de mudar uma decisão.

## Comandos

```bash
npm install
npm run dev          # abre em http://localhost:5173 e na rede local
npm run typecheck
npm test             # regras do jogo (Vitest)
npm run build
npm run test:e2e     # joga no navegador em 390 x 844 (Playwright; rode o build antes)
npm run simulate -- --matches 60   # partidas só de bots, sem tela
npm run check        # tipos + testes + build, obrigatório antes de cada commit
```

## Pastas

| Pasta | Papel | Pode importar |
|---|---|---|
| `src/config/` | todo número de balanceamento | nada |
| `src/sim/` | regras, passo fixo de 30 Hz, com semente | `config` |
| `src/ai/` | bots: leem o estado e devolvem o mesmo comando que uma pessoa | `sim`, `config` |
| `src/game/` | sessão da partida, gravação e regras da loja | `sim`, `ai`, `config` |
| `src/render/` | desenha o estado com Phaser, não decide regra | `sim`, `config` |
| `src/ui/` | placar, dicas e telas em HTML | `sim`, `config`, `i18n` |
| `src/services/` | salvamento; anúncios, compras e métricas entram na fase 3 | nada |
| `tools/` | simulador e scripts | `sim`, `ai`, `config` |

## Regras

- `src/sim/` e `src/ai/` não usam Phaser, DOM, `Math.random`, `Date` nem `Math.sin/cos/atan2/pow/exp/log`: esses variam entre aparelhos e quebram a repetição exata. Só `+ - * /` e `Math.sqrt`. O teste `tests/unit/architecture.test.ts` cobra isso.
- As ações do jogo nascem do movimento do herói. O comando de um império é `{ dx, dy, tool, power }`, igual para pessoa e bot.
- Arte só em desenho de cartoon por código. O 3D realista foi recusado.
- Nada treme na tela sem a pessoa ligar.
- Número de balanceamento só em `src/config/`.
- Texto visível só em `src/i18n/`, sempre em português do Brasil e inglês.
- Bot sempre aparece com a etiqueta BOT.
- Arquivo de arte, fonte ou som só entra com origem e licença em `docs/ASSETS.md`.
- Nenhuma chave no código.
- Só diga que algo funciona depois de rodar e olhar a captura de tela.
- Não deixe função falsa ou incompleta sem avisar.

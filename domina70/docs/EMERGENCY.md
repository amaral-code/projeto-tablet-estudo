# Emergência

Comandos na pasta `admin/`. Troque `producao` por `teste` se for o caso.

## O jogo parou

1. O jogo não depende do painel nem do coletor. Se os dois caírem, ele continua abrindo e jogando; só a contagem para.
2. Se foi o jogo: volte para a versão anterior dele. O botão "Voltar versão" é da etapa 2; até lá, peça ao Claude Code.
3. O aviso "O jogo está fora do ar" vem do próprio servidor. Se a Cloudflare inteira cair, nenhum aviso sai: confira em cloudflarestatus.com.

## O painel ou o coletor quebrou depois de uma mudança

```bash
npx wrangler deployments list -c wrangler.painel.jsonc --env producao
npx wrangler rollback -c wrangler.painel.jsonc --env producao
```

O mesmo vale para `wrangler.coletor.jsonc`. Isso não mexe no banco.

## Uma chave vazou

| O que vazou | O que fazer |
|---|---|
| Token da Cloudflare | My Profile > API Tokens > **Roll**. O antigo morre na hora |
| Chaves dos avisos | Apague `.segredos/producao.json`, rode `tools/chaves.mjs`, envie de novo e religue os avisos em cada aparelho |
| Bot do Telegram | `/revoke` no `@BotFather` e troque o segredo |
| Seu e-mail | Troque a senha dele, encerre as sessões em Zero Trust > My Team > Users > **Revoke** |

Depois, veja em **Mais > O que foi feito aqui** se há algo que você não fez.

## Alguém está mandando eventos falsos

O coletor recusa o que foge do contrato, freia cada endereço e para de gravar no teto do dia. Se os números ficarem estranhos, baixe `MAX_EVENTS_DAY` e publique o coletor. Para fechar tudo: `npx wrangler delete -c wrangler.coletor.jsonc --env producao`. O jogo segue normal.

## O banco estragou

O D1 volta para qualquer minuto dos últimos 7 dias no plano grátis, 30 no pago:

```bash
npx wrangler d1 time-travel info terraboom-producao --timestamp=2026-12-26T12:00:00Z
npx wrangler d1 time-travel restore terraboom-producao --timestamp=2026-12-26T12:00:00Z
```

Antes de qualquer mudança no banco, guarde uma cópia: `npx wrangler d1 export terraboom-producao --remote --output copia.sql`. Para restaurar em outro banco: `npx wrangler d1 execute NOVO --remote --file copia.sql`.

`node tools/ensaio-copia.mjs` treina esse caminho na máquina. Último ensaio: 26/12/2026, tudo igual. **Ainda não existe** cópia diária automática fora da Cloudflare: entra na etapa 2, junto com a publicação automática.

# Pôr o painel no ar

Nada disto foi feito ainda. As partes marcadas com **você** pedem a sua conta; o resto o Claude Code faz depois da sua autorização.

## 1. Conta (você, no celular, uns 10 minutos)

1. Crie uma conta grátis em cloudflare.com e ligue a verificação em duas etapas dela.
2. Em **Workers & Pages**, escolha o nome do seu endereço grátis (`algumacoisa.workers.dev`).
3. Em **My Profile > API Tokens**, crie um token com o modelo **Edit Cloudflare Workers** e acrescente a permissão **D1: Edit**. Guarde num gerenciador de senhas.
4. **Não cole o token na conversa.** Peça ao Claude Code para continuar: ele abre um formulário seguro para isso.

## 2. Servidor (Claude Code, depois do seu "pode publicar")

Primeiro `teste`, depois `producao`. Na pasta `admin/`:

```bash
npx wrangler d1 create terraboom-teste            # copie o id para os dois wrangler.*.jsonc
npx wrangler d1 migrations apply terraboom-teste --remote -c wrangler.painel.jsonc --env teste
npm run build
npx wrangler deploy -c wrangler.painel.jsonc --env teste    # o painel vai primeiro: o coletor depende dele
npx wrangler deploy -c wrangler.coletor.jsonc --env teste
ADMIN_EMAIL=... node tools/chaves.mjs teste                 # cria as chaves dos avisos, fora do repositório
npx wrangler secret bulk .segredos/teste.json -c wrangler.painel.jsonc --env teste
```

Até o passo 3 ficar pronto o painel responde "Acesso negado" para todo mundo, inclusive você. É de propósito.

## 3. Porta de entrada (você)

1. Em **Workers & Pages**, abra o painel, vá em **Settings > Domains & Routes** e toque em **Enable Cloudflare Access** na linha `workers.dev`. Em **Manage Cloudflare Access**, deixe só o seu e-mail.
2. Copie os dois valores que aparecem, `TEAM_DOMAIN` e `POLICY_AUD`, e mande ao Claude Code. Não são segredo.
3. Segunda etapa: em **Zero Trust > Access controls > Access settings**, ligue a **MFA independente** e exija no aplicativo do painel (digital, rosto ou aplicativo de código). A documentação não diz se isso entra no plano grátis. Se não entrar, use o login do Google com duas etapas como forma de entrada.
4. Teste com outra pessoa: ela não pode passar da tela de login.

Os nomes dos menus vêm da documentação de 2026 e podem mudar.

## 4. Celular (você)

1. Abra o painel, entre e instale na tela inicial. No iPhone é obrigatório: **Compartilhar > Adicionar à Tela de Início**.
2. Em **Mais**, toque em **Ligar neste aparelho** e depois em **Mandar um teste**.

Reserva pelo Telegram: crie um bot com o `@BotFather` e peça ao Claude Code para guardar `TELEGRAM_TOKEN` e `TELEGRAM_CHAT` como segredos.

## 5. Jogo

O jogo só conta quando é compilado com o endereço do coletor (`VITE_COLETOR_URL`) e aberto num endereço que esteja em `ORIGINS`. O link privado de hoje não tem isso: nele o jogo não pergunta e não envia nada.

## Na máquina, sem conta

```bash
cd admin && npm install && npm run build && npm run local
```

Sobe coletor, banco e painel, com a entrada simulada. Os endereços aparecem na tela.

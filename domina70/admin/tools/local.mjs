// Painel completo na máquina: npm run local
// Banco guardado em .local/. Entrada simulada: abra /entrar?email=dona@exemplo.local
import { fileURLToPath } from 'node:url';
import { OWNER, startStack } from './stack.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const s = await startStack({
  persist: `${root}.local`,
  assets: `${root}dist`,
  collectorPort: 8787,
  accessPort: 8790,
  country: process.env.PAIS ?? 'BR',
  origins: 'http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://127.0.0.1:4173',
});
// Na nuvem quem chama a rotina é o relógio da Cloudflare; aqui, este.
const routine = async () => (await s.mf.getWorker('painel')).scheduled({ cron: '*/5 * * * *' });
setInterval(() => void routine(), 5 * 60_000);
console.log(`Coletor: ${s.collectorUrl}
Painel, como dona:         ${s.team}/entrar?email=${OWNER}
Painel, como outra pessoa: ${s.team}/entrar?email=outra@exemplo.local
Jogo ligado ao coletor, em outro terminal, na pasta do jogo: VITE_COLETOR_URL=${s.collectorUrl} npm run dev`);
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => void s.stop().then(() => process.exit(0)));

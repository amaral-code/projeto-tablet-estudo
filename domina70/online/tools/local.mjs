// Servidor de partidas na máquina: npm run local
import { startStack } from './stack.mjs';

const s = await startStack({ port: Number(process.env.PORTA ?? 8792), waitMs: Number(process.env.ESPERA ?? 0), origins: ['http://localhost:', 'http://127.0.0.1:'].flatMap((h) => [4173, 4180, 5173, 5330, 5331].map((p) => h + p)).join() });
console.log(`Partidas: ${s.url}
Jogo ligado a ele, em outro terminal, na pasta do jogo: VITE_ONLINE_URL=${s.url} npm run dev`);
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => void s.stop().then(() => process.exit(0)));

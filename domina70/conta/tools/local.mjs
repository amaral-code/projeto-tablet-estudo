// Servidor da conta na máquina: npm run local. O código que iria por e-mail aparece aqui no terminal.
import { fileURLToPath } from 'node:url';
import { startStack } from './stack.mjs';

const s = await startStack({
  persist: fileURLToPath(new URL('../.local', import.meta.url)),
  port: 8791,
  origins: 'http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://127.0.0.1:4173',
  onMail: (m) => console.log(`Código para ${m.to}: ${m.code}`),
});
console.log(`Conta: ${s.url}
Jogo ligado à conta, em outro terminal, na pasta do jogo: VITE_CONTA_URL=${s.url} npm run dev`);
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => void s.stop().then(() => process.exit(0)));

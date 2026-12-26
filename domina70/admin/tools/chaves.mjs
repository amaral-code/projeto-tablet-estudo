// Cria as chaves de aviso (VAPID) e guarda em .segredos/<ambiente>.json, fora do repositório.
// Uso: ADMIN_EMAIL=voce@exemplo.com node tools/chaves.mjs producao
import { createECDH } from 'node:crypto';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const env = process.argv[2];
const email = process.env.ADMIN_EMAIL;
if (!['teste', 'producao'].includes(env) || !email?.includes('@')) {
  console.error('Uso: ADMIN_EMAIL=voce@exemplo.com node tools/chaves.mjs teste|producao');
  process.exit(1);
}
const dir = fileURLToPath(new URL('../.segredos/', import.meta.url));
const file = `${dir}${env}.json`;
if (existsSync(file)) {
  console.error('Já existe. Trocar as chaves desliga os avisos de todos os aparelhos; apague o arquivo se for isso mesmo.');
  process.exit(1);
}
const k = createECDH('prime256v1');
k.generateKeys();
const priv = Buffer.concat([Buffer.alloc(32), k.getPrivateKey()]).subarray(-32);
mkdirSync(dir, { recursive: true, mode: 0o700 });
writeFileSync(file, JSON.stringify({ ADMIN_EMAIL: email, VAPID_PUBLIC: k.getPublicKey('base64url'), VAPID_PRIVATE: priv.toString('base64url'), VAPID_SUBJECT: `mailto:${email}` }), { mode: 0o600 });
console.log(`Pronto. Agora envie ao servidor:\nnpx wrangler secret bulk .segredos/${env}.json -c wrangler.painel.jsonc --env ${env}`);

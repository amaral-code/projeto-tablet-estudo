/**
 * Cria a chave de assinatura da loja, uma vez na vida do jogo: `npm run loja:chave`, ou `-- /outra/pasta`.
 * Ela fica fora do repositório, e este comando nunca passa por cima de uma que já existe.
 */
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { chmodSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { inRepo, KEY_FILE, KEY_HOME, stop } from './loja-comum.mjs';

const dir = resolve(process.argv[2] ?? KEY_HOME);
const store = 'chave-de-envio.p12';
if (inRepo(dir)) stop('essa pasta fica dentro do repositório, que é público. Escolha outra, fora dele.');
if (existsSync(join(dir, store)) || existsSync(join(dir, KEY_FILE))) stop(`já existe uma chave em ${dir}.`, 'Continue usando ela: a Google Play só aceita atualização assinada pela mesma.');
mkdirSync(dir, { recursive: true, mode: 0o700 });
const pass = randomBytes(24).toString('base64url');
try {
  // Sem nome de pessoa: o certificado vai dentro do jogo, e qualquer um pode ler. A senha vai por variável para não ficar
  // à vista na lista de programas abertos.
  execFileSync(
    'keytool',
    ['-genkeypair', '-storetype', 'PKCS12', '-keystore', join(dir, store), '-alias', 'envio', '-keyalg', 'RSA', '-keysize', '4096', '-validity', '10950', '-dname', 'CN=Chave de envio', '-storepass:env', 'SENHA'],
    { env: { ...process.env, SENHA: pass }, stdio: ['ignore', 'ignore', 'pipe'] },
  );
} catch (e) {
  stop('não deu para criar a chave.', e.code === 'ENOENT' ? 'Falta o Java (o programa keytool vem com ele).' : String(e.stderr ?? e.message));
}
chmodSync(join(dir, store), 0o600);
writeFileSync(join(dir, KEY_FILE), `# Chave de assinatura do jogo. Não mande para ninguém.\narquivo=${store}\nnome=envio\nsenha=${pass}\n`, { mode: 0o600 });
console.log(`
Chave criada em ${dir}
  ${store}     a chave
  ${KEY_FILE}       a senha dela

FAÇA AGORA: copie essa pasta inteira para dois lugares seus, como um pendrive e o seu Google Drive.
Se este computador for emprestado ou da nuvem, ela some junto com ele.
`);

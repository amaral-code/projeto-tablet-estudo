/**
 * Pacote assinado para a Google Play: `npm run loja`. O jogo sai na versão da loja (sem anúncio, sem tela de conta e sem
 * falar com servidor nenhum), o Android monta o .aab e o resultado é conferido. Não envia nada a lugar nenhum.
 */
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { identity, ROOT, signingKey, stop } from './loja-comum.mjs';

const say = (text) => console.log(`\n== ${text}`);
const run = (cmd, args, env = {}, cwd = ROOT) => {
  try {
    execFileSync(cmd, args, { cwd, stdio: 'inherit', env: { ...process.env, ...env } });
  } catch {
    stop(`"${cmd} ${args.join(' ')}" não terminou. O motivo está nas linhas de cima.`);
  }
};

const who = identity();
const key = signingKey();
const { version } = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
const sdk = process.env.ANDROID_HOME ?? process.env.ANDROID_SDK_ROOT;
const target = /targetSdkVersion = (\d+)/.exec(readFileSync(join(ROOT, 'android/variables.gradle'), 'utf8'))[1];
if (!sdk || !existsSync(join(sdk, `platforms/android-${target}`))) stop(`falta o SDK do Android ${target}. Instale e aponte ANDROID_HOME para a pasta dele.`);

say('Jogo, na versão da loja');
// Vazio vale mais que o .env: os formulários e a política dizem que nada sai do aparelho.
const servers = { VITE_CONTA_URL: '', VITE_COLETOR_URL: '', VITE_GOOGLE_CLIENT_ID: '', VITE_CONTA_PREVIA: '', VITE_PORTA_TESTE: '', VITE_SEM_GUARDA: '', VITE_DONO: '' };
run('npx', ['vite', 'build', '--logLevel', 'warn'], { ...servers, VITE_LOJA: '1', VITE_LOJA_CONTATO: who.contato ?? '', VITE_LOJA_POLITICA: who.politica ?? '' });
const code = readdirSync(join(ROOT, 'dist/assets')).filter((f) => f.endsWith('.js')).map((f) => readFileSync(join(ROOT, 'dist/assets', f), 'utf8')).join('\n');
if (/choiceSec\s*=\s*Number/.test(code)) stop('a porta de teste entrou no jogo, e a loja não aceita função escondida.');
if (code.includes('ad-close')) stop('a demonstração de anúncio entrou no jogo da loja.');
run('node', ['tools/tamanho.mjs']);

say('Pacote do Android');
run('npx', ['cap', 'sync', 'android']);
// O Capacitor copia a configuração da versão de teste para dentro do pacote: troca pelo nome da loja.
const inner = join(ROOT, 'android/app/src/main/assets/capacitor.config.json');
writeFileSync(inner, JSON.stringify({ ...JSON.parse(readFileSync(inner, 'utf8')), appId: who.identificador, appName: who.nome }, null, 2));
run(join(ROOT, 'android/gradlew'), ['bundleRelease', '-Ploja', '--console=plain', '-q'], { LOJA_CHAVE_ARQUIVO: key.arquivo, LOJA_CHAVE_NOME: key.nome, LOJA_CHAVE_SENHA: key.senha }, join(ROOT, 'android'));

const built = join(ROOT, 'android/app/build/outputs/bundle/release/app-release.aab');
const out = join(ROOT, 'out/loja');
mkdirSync(out, { recursive: true });
const file = join(out, `${who.identificador}-${version}.aab`);
copyFileSync(built, file);

say('Conferência');
// `-strict` acusa arquivo sem assinatura. Certificado próprio e sem carimbo de hora é o normal numa chave de envio.
const seal = execFileSync('keytool', ['-printcert', '-jarfile', file], { encoding: 'utf8' });
const print = /SHA256:\s*([0-9A-F:]+)/.exec(seal)?.[1];
if (!print) stop('o pacote saiu sem assinatura.');
if (/CN=Android Debug/.test(seal)) stop('o pacote saiu com a chave de teste do Android, que a Google Play recusa.');
execFileSync('jarsigner', ['-verify', file], { stdio: 'ignore' });

const [a, b, c] = version.split('.').map(Number);
console.log(`Pacote:         ${file}
Tamanho:        ${(statSync(file).size / 1024 / 1024).toFixed(2)} MB
Nome:           ${who.nome}
Identificador:  ${who.identificador}   (não muda nunca mais depois do primeiro envio)
Versão:         ${version}, número ${a * 10000 + b * 100 + c}   (cada envio precisa de um número maior: suba a versão em package.json)
Android:        feito para o nível ${target}
Assinatura:     ${print}`);

const todo = [];
if (!who.contato) todo.push('"contato" vazio em loja/identidade.json: a política de privacidade precisa dizer com quem falar.');
if (!who.politica) todo.push('"politica" vazio em loja/identidade.json: a Google Play pede o endereço da página de privacidade.');
const { word, number } = /word: '(?<word>[^']*)', number: '(?<number>[^']*)'/.exec(readFileSync(join(ROOT, 'src/config/game.ts'), 'utf8')).groups;
if (`${word} ${number}`.trim() !== who.nome) todo.push(`o jogo se chama "${`${word} ${number}`.trim()}" por dentro (src/config/game.ts e index.html) e "${who.nome}" na loja.`);
if (todo.length) console.log(`\nFALTA ANTES DE PUBLICAR:\n${todo.map((x) => `- ${x}`).join('\n')}`);

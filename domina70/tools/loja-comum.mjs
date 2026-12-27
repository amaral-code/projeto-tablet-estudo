/** O que os comandos da loja usam em comum: a identidade do jogo e a chave de assinatura. */
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = fileURLToPath(new URL('..', import.meta.url));
/** Raiz do repositório inteiro: a chave não pode morar em lugar nenhum dele. */
const REPO = resolve(ROOT, '..');
/** Onde a chave mora quando ninguém diz outro lugar. */
export const KEY_HOME = join(homedir(), 'chave-da-loja');
export const KEY_FILE = 'chave.properties';

export const inside = (path, dir) => {
  const way = relative(dir, resolve(path));
  return way === '' || (!way.startsWith('..') && !isAbsolute(way));
};
export const inRepo = (path) => inside(path, REPO);

/** Para com um recado que se entende, sem a pilha de erro do Node. */
export function stop(...lines) {
  console.error(`\nPAROU: ${lines.join('\n')}\n`);
  process.exit(1);
}

export function identity() {
  const who = JSON.parse(readFileSync(join(ROOT, 'loja/identidade.json'), 'utf8'));
  const bad = [];
  if (!who.nome?.trim() || [...who.nome].length > 30) bad.push('"nome" precisa ter de 1 a 30 letras: é o limite da Google Play.');
  if (!/^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/.test(who.identificador ?? '')) bad.push('"identificador" precisa ser como app.meujogo.jogo: letras minúsculas, sem acento, com pelo menos um ponto.');
  if (/teste|example|exemplo/.test(who.identificador ?? '')) bad.push('"identificador" ainda é de teste, e ele não muda nunca mais depois da primeira publicação.');
  if (who.contato && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(who.contato)) bad.push('"contato" precisa ser um e-mail.');
  if (who.politica && !/^https:\/\/\S+$/.test(who.politica)) bad.push('"politica" precisa ser um endereço que começa com https://');
  if (bad.length) stop('arrume loja/identidade.json.', ...bad.map((b) => `- ${b}`));
  return who;
}

/** Chave de assinatura: das variáveis de ambiente ou do arquivo `chave.properties`, sempre fora do repositório. */
export function signingKey() {
  const env = process.env;
  const from = env.LOJA_CHAVE_PASTA ? resolve(env.LOJA_CHAVE_PASTA) : KEY_HOME;
  let key = { arquivo: env.LOJA_CHAVE_ARQUIVO, nome: env.LOJA_CHAVE_NOME, senha: env.LOJA_CHAVE_SENHA };
  const given = Object.values(key).filter(Boolean).length;
  if (given > 0 && given < 3) stop('faltou parte da chave. As três variáveis andam juntas: LOJA_CHAVE_ARQUIVO, LOJA_CHAVE_NOME e LOJA_CHAVE_SENHA.');
  if (given === 0) {
    const file = join(from, KEY_FILE);
    if (!existsSync(file)) {
      stop(
        'não achei a chave de assinatura, e a Google Play só aceita jogo assinado.',
        `Procurei em ${file}.`,
        '',
        'Nunca criou uma?   npm run loja:chave',
        'Guardou em outra pasta?   LOJA_CHAVE_PASTA=/caminho/da/pasta npm run loja',
        'Usa variáveis de ambiente?   LOJA_CHAVE_ARQUIVO, LOJA_CHAVE_NOME e LOJA_CHAVE_SENHA',
        '',
        'Já publicou o jogo? Então NÃO crie outra: use a mesma de sempre (docs/LOJA.md, parte "Se a chave sumir").',
      );
    }
    const lines = readFileSync(file, 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#'));
    const read = Object.fromEntries(lines.map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
    // O caminho é relativo à pasta da chave: ela pode mudar de computador inteira.
    key = { ...read, arquivo: read.arquivo && resolve(from, read.arquivo) };
    if (!key.arquivo || !key.nome || !key.senha) stop(`${file} está incompleto. Ele precisa de três linhas: arquivo=, nome= e senha=.`);
  }
  key.arquivo = resolve(key.arquivo);
  if (inRepo(key.arquivo) || (given === 0 && inRepo(from))) stop('a chave está dentro do repositório, que é público: qualquer pessoa poderia assinar no seu lugar.', 'Mova a pasta para fora dele.');
  if (!existsSync(key.arquivo)) stop(`o arquivo da chave não existe: ${key.arquivo}`);
  return key;
}

/**
 * Monta o Phaser só com o que o jogo usa. O pacote inteiro tem 1,5 MB, com física, som, vídeo, carregador, filtros e
 * 3D que o jogo não tem. Aqui cada parte que não é usada vira uma peça vazia, e o arquivo sai em `node_modules/.motor`.
 *
 * As peças vazias são por nome de arquivo e valem para a versão do Phaser fixada no `package.json`. Trocou a versão?
 * Rode `npm run build:teste && npm run test:e2e`: se faltar alguma peça, o jogo nem abre e o teste acusa.
 */
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { rolldown } from 'rolldown';
import type { Plugin } from 'vite';

const here = fileURLToPath(new URL('..', import.meta.url));
const phaser = dirname(createRequire(import.meta.url).resolve('phaser/package.json'));
const src = join(phaser, 'src') + '/';
const entry = join(here, 'src/render/motor/entrada.cjs');
const out = join(here, 'node_modules/.motor/phaser.mjs');

const FLAGS: Record<string, boolean> = { CANVAS_RENDERER: false, WEBGL_RENDERER: true, WEBGL_DEBUG: false, FEATURE_SOUND: false, PLUGIN_CAMERA3D: false, PLUGIN_FBINSTANT: false };

const NOTHING = 'module.exports = function () {};';
const EMPTY = 'module.exports = {};';
/** Efeito de câmera que nunca começa. */
const STILL = `var E = function () { this.isRunning = false; };
E.prototype = { start: function () {}, preRender: function () {}, postRenderWebGL: function () { return false; }, update: function () {}, reset: function () {}, destroy: function () {} };
module.exports = { Fade: E, Flash: E, Pan: E, Shake: E, RotateTo: E, Zoom: E };`;

/** Lista de filtros da câmera, sempre vazia. */
const NO_FILTERS = `var F = function () { this.list = []; this.length = 0; };
F.prototype = { clear: function () { return this; }, getActive: function () { return this.list; }, destroy: function () {} };
module.exports = F;`;

/** Caminho dentro de `phaser/src` (começo do nome) e o que entra no lugar. */
const BLANK: readonly [string, string][] = [
  ['animations/AnimationManager', NOTHING],
  ['input/InputManager', NOTHING],
  ['core/DebugHeader', NOTHING],
  ['core/CreateDOMContainer', NOTHING],
  ['renderer/snapshot/', NOTHING],
  ['renderer/webgl/renderNodes/filters/', NOTHING],
  ['renderer/webgl/renderNodes/BatchHandlerPointLight', NOTHING],
  ['renderer/webgl/renderNodes/BatchHandlerTileSprite', NOTHING],
  ['renderer/webgl/renderNodes/submitter/SubmitterTile', NOTHING],
  ['renderer/webgl/renderNodes/submitter/SubmitterMesh', NOTHING],
  ['renderer/webgl/renderNodes/texturer/TexturerTile', NOTHING],
  ['renderer/webgl/renderNodes/transformer/TransformerTile', NOTHING],
  ['renderer/webgl/renderNodes/transformer/TransformerStamp', NOTHING],
  ['cameras/2d/effects/index', STILL],
  ['filters/', NOTHING],
  ['textures/DynamicTexture', NOTHING],
  ['textures/CanvasTexture', NOTHING],
  ['textures/parsers/index', "module.exports = { Image: require('./Image') };"],
  ['gameobjects/tilesprite/TileSprite', 'module.exports = function () { this.setOrigin = function () { return this; }; this.destroy = function () {}; };'],
  ['gameobjects/components/FilterList', NO_FILTERS],
  ['gameobjects/components/PathFollower', EMPTY],
  ['math/index', "module.exports = { RandomDataGenerator: require('./random-data-generator/RandomDataGenerator') };"],
];

function trim(): Plugin {
  return {
    name: 'motor',
    resolveId(id) {
      if (!id.startsWith('phaser/src/')) return null;
      const base = src + id.slice('phaser/src/'.length);
      return existsSync(base) && !statSync(base).isDirectory() ? base : base + '.js';
    },
    load(id) {
      if (!id.startsWith(src)) return null;
      const name = id.slice(src.length);
      return BLANK.find(([start]) => name.startsWith(start))?.[1] ?? null;
    },
    transform(code, id) {
      if (!id.startsWith(src)) return null;
      return code.replace(/typeof ([A-Z][A-Z0-9_]+)\)/g, (all, flag) => (flag in FLAGS ? `${FLAGS[flag]})` : all));
    },
  };
}

export async function buildMotor(): Promise<{ file: string; modules: Record<string, { renderedLength: number }> }> {
  const bundle = await rolldown({ input: entry, logLevel: 'silent', plugins: [trim() as never] });
  const { output } = await bundle.generate({ format: 'esm' });
  await bundle.close();
  mkdirSync(dirname(out), { recursive: true });
  // Só grava quando muda: o servidor de desenvolvimento não recarrega à toa.
  if (!existsSync(out) || readFileSync(out, 'utf8') !== output[0].code) writeFileSync(out, output[0].code);
  return { file: out, modules: output[0].modules };
}

/** Peça do Vite: troca `phaser` pelo motor montado aqui, no desenvolvimento e no jogo pronto. `MOTOR=inteiro` volta ao pacote todo, para comparar. */
export function motor(): Plugin {
  return {
    name: 'motor',
    async config() {
      if (process.env.MOTOR === 'inteiro') return {};
      const { file } = await buildMotor();
      return { resolve: { alias: [{ find: /^phaser$/, replacement: file }] } };
    },
  };
}

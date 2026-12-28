import './ui/style.css';
import './services/compat';
import { EMPIRE_LOOKS } from './config/empires';
import { detectLang, setLang, t } from './i18n';
import { startEngine } from './render/engine';
import { Account } from './services/account';
import { Metrics } from './services/metrics';
import { localSave, type Storage } from './services/storage';
import { App } from './ui/app';
import { Loading } from './ui/loading';

const loading = new Loading();
const metrics = new Metrics();
const account = new Account();
/** Tudo o que é salvo no aparelho avisa a conta, que decide se há o que guardar. */
const storage: Storage = {
  ...localSave,
  save(data) {
    localSave.save(data);
    account.touched();
  },
};

async function boot(): Promise<void> {
  const root = document.getElementById('app')!;
  setLang(storage.load().lang ?? detectLang());
  loading.say(t('loading'));
  loading.step(1);
  const stageBox = document.getElementById('stage')!;
  const probe = document.createElement('canvas');
  if (!probe.getContext('webgl')) {
    loading.hide();
    root.textContent = t('noWebgl');
    root.classList.add('blocked');
    return;
  }
  // Os números do mapa usam a mesma letra do placar: espera a fonte antes de desenhar as peças.
  await Promise.race([document.fonts.load('72px Lalezar', '0123456789'), new Promise((ok) => setTimeout(ok, 2500))]);
  loading.step(2);
  const engine = await startEngine(stageBox, EMPIRE_LOOKS);
  loading.step(4);
  const { stage } = engine;
  const app = new App(root, engine, storage, metrics, account, loading);
  // Porta de teste: só existe em desenvolvimento e no `npm run build:teste`. No jogo das pessoas este trecho nem é compilado:
  // as lojas não aceitam função escondida.
  const door = (import.meta.env.DEV || import.meta.env.VITE_PORTA_TESTE) && new URLSearchParams(location.search).has('teste');
  if (!door || new URLSearchParams(location.search).has('nome')) app.greet();
  if (door) {
    // `?teste&escolha=8` experimenta a escolha sem pausa, que é para partidas entre pessoas.
    app.choiceSec = Number(new URLSearchParams(location.search).get('escolha')) || 0;
    const { Bot } = await import('./ai/bot');
    const { BOT_PROFILES } = await import('./config/bots');
    const synth = await import('./audio/synth');
    const music = await import('./audio/music');
    // A cena de entrada só passa nos testes que são dela.
    app.trips &&= new URLSearchParams(location.search).has('cena');
    // Sem placa de vídeo tudo é lento: as capturas saem sempre na nitidez cheia.
    stage.adapt = false;
    Object.assign(window, { domina: { app, stage, engine, Bot, BOT_PROFILES, synth, music } });
  }
}

metrics.start();
boot().catch((e: unknown) => {
  metrics.error('boot', e);
  loading.fail();
  throw e;
});

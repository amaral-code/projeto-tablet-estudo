import '@fontsource/lalezar/latin-400.css';
import '@fontsource/lalezar/latin-ext-400.css';
import '@fontsource-variable/cairo/index.css';
import './ui/style.css';
import { EMPIRE_LOOKS } from './config/empires';
import { detectLang, setLang, t } from './i18n';
import { startEngine } from './render/engine';
import { Account } from './services/account';
import { Metrics } from './services/metrics';
import { localSave, type Storage } from './services/storage';
import { App } from './ui/app';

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
  const stageBox = document.getElementById('stage')!;
  const probe = document.createElement('canvas');
  if (!probe.getContext('webgl')) {
    setLang(detectLang());
    root.textContent = t('noWebgl');
    root.classList.add('blocked');
    return;
  }
  // Os números do mapa usam a mesma letra do placar: espera a fonte antes de desenhar as peças.
  await Promise.race([document.fonts.load('72px Lalezar', '0123456789'), new Promise((ok) => setTimeout(ok, 2500))]);
  const engine = await startEngine(stageBox, EMPIRE_LOOKS);
  const { stage } = engine;
  const app = new App(root, engine, storage, metrics, account);
  // Porta de teste: só existe em desenvolvimento e no `npm run build:teste`. No jogo das pessoas este trecho nem é compilado:
  // as lojas não aceitam função escondida.
  if ((import.meta.env.DEV || import.meta.env.VITE_PORTA_TESTE) && new URLSearchParams(location.search).has('teste')) {
    // `?teste&escolha=8` experimenta a escolha sem pausa, que é para partidas entre pessoas.
    app.choiceSec = Number(new URLSearchParams(location.search).get('escolha')) || 0;
    const { Bot } = await import('./ai/bot');
    const { BOT_PROFILES } = await import('./config/bots');
    const synth = await import('./audio/synth');
    const music = await import('./audio/music');
    // Sem placa de vídeo tudo é lento: as capturas saem sempre na nitidez cheia.
    stage.adapt = false;
    Object.assign(window, { domina: { app, stage, engine, Bot, BOT_PROFILES, synth, music } });
  }
}

metrics.start();
boot().catch((e: unknown) => {
  metrics.error('boot', e);
  throw e;
});

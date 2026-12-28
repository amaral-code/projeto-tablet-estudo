import Phaser from 'phaser';
import type { EmpireLook } from '../config/empires';
import { DRAWING, QUALITY, type QualityId } from '../config/quality';
import { firstGuess, Pace } from './pace';
import { Stage } from './scene';

/** O jogo na tela, com a qualidade que o aparelho aguenta ou a que a pessoa escolheu. */
export interface Engine {
  stage: Stage;
  /** `auto` mede e ajusta; qualquer outra fica como está. */
  setQuality(id: QualityId | 'auto'): void;
  /** Quantos quadros por segundo a tela de agora pede. Zero quando algo cobre o jogo inteiro. */
  cap: () => number;
  /** Chamado no lugar do desenho enquanto ele está parado: a música das telas continua. */
  idle: () => void;
  /** Um quadro deu erro. `row` conta quantos seguidos. */
  broke: (row: number) => void;
  /** A placa de vídeo largou o jogo; voltou; ou passou do tempo de esperar e só abrindo a página de novo. */
  lost: () => void;
  back: () => void;
  gone: () => void;
}

/** Quanto esperar a placa de vídeo voltar sozinha, em milissegundos. */
const WAIT_GPU = 4000;

/** Liga o Phaser num elemento da página, com nitidez de tela retina e tamanho sempre igual ao da janela. */
export async function startEngine(parent: HTMLElement, looks: readonly EmpireLook[]): Promise<Engine> {
  const stage = new Stage(looks);
  const nav = navigator as Navigator & { deviceMemory?: number };
  let auto = true;
  let pace = new Pace(firstGuess(nav.deviceMemory, nav.hardwareConcurrency));
  let level = pace.level;
  const dpr = () => {
    const full = Math.min(DRAWING.maxDpr, window.devicePixelRatio || 1);
    // Nunca menos que um ponto por ponto da página: abaixo disso até o que é grande fica borrado.
    return Math.max(Math.min(1, full), full * QUALITY[level].sharp);
  };
  const size = () => ({
    w: Math.max(1, Math.round(parent.clientWidth * dpr())),
    h: Math.max(1, Math.round(parent.clientHeight * dpr())),
  });
  const first = size();
  const game = new Phaser.Game({
    type: Phaser.WEBGL,
    parent,
    width: first.w,
    height: first.h,
    backgroundColor: '#1C8AB2',
    banner: false,
    disableContextMenu: true,
    audio: { noAudio: true },
    input: { keyboard: false, mouse: false, touch: false, gamepad: false },
    // Quem vigia o tamanho é o `ResizeObserver` daqui de baixo. O Phaser media a página duas vezes por segundo, à toa e no meio do quadro.
    scale: { mode: Phaser.Scale.NONE, zoom: 1 / dpr(), resizeInterval: 3_600_000 },
    // Sem isto o Phaser conta 16 ms por quadro nos primeiros 120 depois de abrir ou voltar, mesmo que o quadro leve 50:
    // em celular fraco a partida andava em câmera lenta por uns segundos.
    // E sem a média dos dez últimos quadros: quando eles ficam longos, ela demora a perceber e o relógio da partida atrasa.
    fps: { panicMax: 0, smoothStep: false },
    // As peças moram em três ou quatro folhas: sem ler várias de uma vez, cada troca de folha seria uma ordem de desenho a mais.
    render: { antialias: true, powerPreference: 'high-performance', autoMobileTextures: false, maxTextures: 8 },
    scene: stage,
  });
  const fit = () => {
    const s = size();
    game.scale.setZoom(1 / dpr());
    game.scale.resize(s.w, s.h);
    // Em tela de nitidez 1 o Phaser não mexe no tamanho exibido e a imagem ficava esticada ao virar a tela.
    game.canvas.style.width = `${s.w / dpr()}px`;
    game.canvas.style.height = `${s.h / dpr()}px`;
  };
  const use = (id: QualityId) => {
    level = id;
    stage.setQuality(QUALITY[id]);
    fit();
  };
  new ResizeObserver(fit).observe(parent);
  // Levar a janela para outro monitor muda a nitidez sem mudar o tamanho.
  window.addEventListener('resize', fit);
  await stage.whenReady;

  const engine: Engine = {
    stage,
    setQuality(id) {
      const was = auto;
      auto = id === 'auto';
      if (auto && !was) pace = new Pace(firstGuess(nav.deviceMemory, nav.hardwareConcurrency));
      const next = id === 'auto' ? pace.level : id;
      if (next !== level) use(next);
    },
    cap: () => 60,
    idle: () => {},
    broke: () => {},
    lost: () => {},
    back: () => {},
    gone: () => {},
  };
  let waiting = 0;
  game.events.on('contextlost', () => {
    clearTimeout(waiting);
    waiting = window.setTimeout(() => engine.gone(), WAIT_GPU);
    engine.lost();
  });
  game.renderer.on('restorewebgl', () => {
    clearTimeout(waiting);
    engine.back();
  });

  // O limite de quadros do Phaser alterna intervalos curtos e longos, e o jogo parece tremer. Este só conta quadros inteiros da tela.
  const { loop } = game;
  const step = Phaser.Core.TimeStep.prototype.step;
  let last = 0;
  let bad = 0;
  // Janela sem foco também não atrasa o relógio. Quem para a partida quando a pessoa sai é o jogo.
  loop.blur = () => {};
  loop.sleep();
  loop.step = (time: number) => {
    const fps = Math.min(engine.cap(), auto ? pace.fps : QUALITY[level].fps);
    if (fps <= 0) return engine.idle();
    if (time - last < 1000 / fps - DRAWING.slackMs) {
      // Quase sem desenhar, a música ainda precisa de alguém que marque o compasso.
      if (fps <= DRAWING.restFps) engine.idle();
      return;
    }
    // Só quadro de partida andando conta para o ajuste: menu e pausa são lentos de propósito.
    if (auto && stage.adapt && stage.running && fps > DRAWING.menuFps && pace.frame(time - last)) use(pace.level);
    last = time;
    try {
      step.call(loop, time);
      bad = 0;
    } catch (e) {
      // Um erro no meio do quadro pararia o laço do Phaser para sempre, com a imagem congelada. Aqui ele aparece na
      // contagem de erros como qualquer outro, e o próximo quadro tenta de novo.
      setTimeout(() => {
        throw e;
      });
      engine.broke(++bad);
    }
  };
  loop.wake();
  use(level);
  return engine;
}

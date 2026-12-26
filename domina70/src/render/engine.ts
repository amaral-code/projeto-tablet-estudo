import Phaser from 'phaser';
import type { EmpireLook } from '../config/empires';
import { Pace } from './pace';
import { Stage } from './scene';

/** Limite de nitidez: acima de 2 o celular trabalha mais e o olho não percebe. */
const MAX_DPR = 2;

/** Liga o Phaser num elemento da página, com nitidez de tela retina e tamanho sempre igual ao da janela. */
export async function startEngine(parent: HTMLElement, looks: readonly EmpireLook[]): Promise<Stage> {
  const stage = new Stage(looks);
  const full = () => Math.min(MAX_DPR, window.devicePixelRatio || 1);
  const pace = new Pace(1 / full());
  const dpr = () => full() * pace.scale;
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
    scale: { mode: Phaser.Scale.NONE, zoom: 1 / dpr() },
    render: { antialias: true, powerPreference: 'high-performance', mipmapFilter: 'LINEAR_MIPMAP_LINEAR' },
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
  new ResizeObserver(fit).observe(parent);
  // Levar a janela para outro monitor muda a nitidez sem mudar o tamanho.
  window.addEventListener('resize', fit);
  let last = 0;
  game.events.on(Phaser.Core.Events.POST_RENDER, () => {
    const now = performance.now();
    if (last > 0 && stage.adapt && pace.frame(now - last)) fit();
    last = now;
  });
  await stage.whenReady;
  return stage;
}

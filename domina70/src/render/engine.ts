import Phaser from 'phaser';
import type { EmpireLook } from '../config/empires';
import { Stage } from './scene';

/** Limite de nitidez: acima de 2 o celular trabalha mais e o olho não percebe. */
const MAX_DPR = 2;

/** Liga o Phaser num elemento da página, com nitidez de tela retina e tamanho sempre igual ao da janela. */
export async function startEngine(parent: HTMLElement, looks: readonly EmpireLook[]): Promise<Stage> {
  const stage = new Stage(looks);
  const dpr = () => Math.min(MAX_DPR, window.devicePixelRatio || 1);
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
  };
  new ResizeObserver(fit).observe(parent);
  await stage.whenReady;
  return stage;
}

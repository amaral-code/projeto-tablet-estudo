import { EMPIRE_LOOKS } from '../../config/empires';
import type { HeroId } from '../../config/heroes';
import type { C } from './brush';
import { heroPart, type HeroPart } from './people';

type Box = readonly [left: number, top: number, right: number, bottom: number];
/** O quanto o herói ocupa em volta do pé, com os braços para cima e o chapéu mais alto. */
export const FEEL_BOX: Box = [-1.12, -2.42, 1.12, 0.12];
/** Ombro, onde o braço gira, e pescoço, onde a cabeça inclina. */
const SHOULDER = [0.29, -0.7] as const;
const NECK = [0.02, -0.82] as const;
/** Quanto o braço sobe do aceno para a comemoração, em voltas do ombro. */
const RAISE = -0.22;

interface Layer {
  name: string;
  pivot: readonly [number, number];
  paint: (c: C) => void;
}

/** O herói de quem jogou, comemorando ou cabisbaixo, em camadas do fundo para a frente. */
function layers(id: HeroId, outfit: number, won: boolean): Layer[] {
  const part = (c: C, ...list: HeroPart[]) => list.forEach((p) => heroPart(c, EMPIRE_LOOKS[0], id, outfit, p, won ? 'alegre' : id === 'robo' ? 'sono' : 'triste'));
  const flip = (c: C, paint: () => void) => {
    c.save();
    c.scale(-1, 1);
    paint();
    c.restore();
  };
  const raised = (c: C) => {
    c.save();
    c.translate(...SHOULDER);
    c.rotate(RAISE);
    c.translate(-SHOULDER[0], -SHOULDER[1]);
    part(c, 'fore', 'upper');
    c.restore();
  };
  if (won) {
    return [
      { name: 'f-body', pivot: [0, 0], paint: (c) => part(c, 'back', 'legs', 'body', 'pads') },
      { name: 'f-head', pivot: NECK, paint: (c) => part(c, 'head') },
      // Os braços vão por cima: atrás do chapéu ninguém veria as mãos.
      { name: 'f-left', pivot: [-SHOULDER[0], SHOULDER[1]], paint: (c) => flip(c, () => raised(c)) },
      { name: 'f-right', pivot: SHOULDER, paint: raised },
    ];
  }
  return [
    {
      name: 'f-body',
      pivot: [0, 0],
      paint: (c) => {
        part(c, 'back', 'legs', 'body', 'left');
        flip(c, () => part(c, 'left'));
        part(c, 'pads');
      },
    },
    { name: 'f-head', pivot: NECK, paint: (c) => part(c, 'head') },
  ];
}

/** Para a tela final: uma camada por pedaço que se mexe. O tamanho e o movimento são da folha de estilo; `u` é a nitidez, em pontos por célula. */
export function feelingDoll(id: HeroId, outfit: number, won: boolean, u: number): HTMLElement {
  const [left, top, right, bottom] = FEEL_BOX;
  const k = Math.min(2, devicePixelRatio || 1);
  const root = document.createElement('div');
  root.className = `feel ${won ? 'glad' : 'low'}`;
  root.setAttribute('aria-hidden', 'true');
  root.style.aspectRatio = `${right - left} / ${bottom - top}`;
  for (const { name, pivot, paint } of layers(id, outfit, won)) {
    const canvas = document.createElement('canvas');
    canvas.className = name;
    canvas.width = Math.ceil((right - left) * u * k);
    canvas.height = Math.ceil((bottom - top) * u * k);
    canvas.style.transformOrigin = `${((pivot[0] - left) / (right - left)) * 100}% ${((pivot[1] - top) / (bottom - top)) * 100}%`;
    const c = canvas.getContext('2d')!;
    c.scale(u * k, u * k);
    c.translate(-left, -top);
    paint(c);
    root.append(canvas);
  }
  return root;
}

/** Num desenho só, parado: é o que vai na imagem de compartilhar. O pé fica em (0, 0). */
export function feelingPose(c: C, id: HeroId, outfit: number, won: boolean): void {
  for (const { name, pivot, paint } of layers(id, outfit, won)) {
    c.save();
    if (name === 'f-head') {
      c.translate(pivot[0], pivot[1] + (won ? 0 : 0.05));
      c.rotate(won ? -0.06 : 0.17);
      c.translate(-pivot[0], -pivot[1]);
    }
    paint(c);
    c.restore();
  }
}

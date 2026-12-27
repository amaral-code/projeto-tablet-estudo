/** Caras pequenas dos balões dos rivais, no traço do jogo: contorno grosso, olho grande e nenhuma letra. */
export type Mood = 'angry' | 'sad' | 'joy' | 'scared';

const INK = '#2a1636';
const line = (d: string, w = 2.6) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w}" stroke-linecap="round"/>`;
const eye = (x: number, y = 15, r = 3.4) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" stroke="${INK}" stroke-width="1.8"/><circle cx="${x + (x < 16 ? 0.8 : -0.8)}" cy="${y + 0.5}" r="1.5" fill="${INK}"/>`;

const FACES: Record<Mood, string> = {
  angry: `${eye(11.2, 15.6)}${eye(20.8, 15.6)}${line('M6.8 10.2 L13.6 13.2 M25.2 10.2 L18.4 13.2')}${line('M11.5 24 Q16 20.6 20.5 24')}`,
  sad: `${eye(11.2)}${eye(20.8)}${line('M7.4 10.8 L13 8.8 M24.6 10.8 L19 8.8')}${line('M12 25 Q16 21.4 20 25')}<path d="M24.6 17.5 q3 4.6 0 5.8 q-3 -1.2 0 -5.8" fill="#7fd0f0" stroke="${INK}" stroke-width="1.4"/>`,
  joy: `${line('M7.8 15 Q11 10.6 14 15 M18 15 Q21 10.6 24.2 15')}<path d="M9.6 19 H22.4 Q21 26.6 16 26.6 Q11 26.6 9.6 19 Z" fill="#fff" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>`,
  scared: `${eye(11.2, 14.4, 4)}${eye(20.8, 14.4, 4)}${line('M7.4 8.6 Q10 6.8 13 8.4 M24.6 8.6 Q22 6.8 19 8.4', 2)}${line('M10.4 24 l2.8 -2.4 2.8 2.4 2.8 -2.4 2.8 2.4', 2.2)}`,
};

export function faceSvg(mood: Mood, color: string): string {
  return `<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="14" fill="${color}" stroke="${INK}" stroke-width="2.6"/><path d="M6.5 11 Q10 4.4 17 4.6" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="2.4" stroke-linecap="round"/>${FACES[mood]}</svg>`;
}

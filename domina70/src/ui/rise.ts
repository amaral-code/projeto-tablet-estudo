import './rise.css';
import { landRank, LAND_RANKS, rankPart } from '../config/ranks';
import { rankName } from '../i18n/names';

/**
 * O degrau do império embaixo da porcentagem: o nome de agora, a barra que enche e onde começa o próximo.
 * O nome é o do ponto mais alto da partida: perder terra esvazia a barra, mas não tira o que já se conquistou.
 */
export class Rise {
  readonly root = document.createElement('div');
  /** Chegou num degrau novo. */
  onStep: (name: string) => void = () => {};
  private readonly name = document.createElement('b');
  private readonly fill = document.createElement('u');
  private readonly next = document.createElement('span');
  private rank = -1;
  private shown = -1;

  constructor() {
    const bar = document.createElement('i');
    bar.append(this.fill);
    this.root.className = 'rise';
    this.root.append(this.name, bar, this.next);
  }

  /** Partida nova ou continuada: começa calado no degrau em que ela está. */
  clear(): void {
    this.rank = this.shown = -1;
  }

  update(part: number, best: number, goal: number): void {
    const rank = landRank(Math.max(part, best));
    if (rank !== this.rank) {
      const up = this.rank >= 0;
      this.rank = rank;
      this.shown = -1;
      this.name.textContent = rankName(rank);
      this.next.textContent = `${Math.round((LAND_RANKS[rank + 1] ?? goal) * 100)}%`;
      if (up) {
        this.root.classList.remove('up');
        void this.root.offsetWidth;
        this.root.classList.add('up');
        this.onStep(rankName(rank));
      }
    }
    const full = Math.round(rankPart(part, rank, goal) * 50);
    if (full === this.shown) return;
    this.shown = full;
    this.fill.style.transform = `scaleX(${full / 50})`;
  }
}

import { NET, type RegionId } from '../config/net';
import { outfitIn } from '../config/wear';
import type { Wire } from './link';
import type { Down, Seat, Up } from './table';

/** Endereço do servidor de partidas. Sem ele, o jogo não oferece partida online por aqui. */
export const NET_URL: string = import.meta.env?.VITE_ONLINE_URL ?? '';

/** Ida e volta até a região, em milissegundos; nulo se não respondeu. O primeiro pedido só acorda a fila. */
export async function ping(region: RegionId, base = NET_URL): Promise<number | null> {
  const ask = async () => {
    const t = performance.now();
    const r = await fetch(`${base}/ping?r=${region}`, { cache: 'no-store', signal: AbortSignal.timeout(4000) });
    if (!r.ok) throw new Error('ping');
    return performance.now() - t;
  };
  try {
    await ask();
    return Math.round(await ask());
  } catch {
    return null;
  }
}

/** Ligação com o servidor. Caiu no meio da partida: tenta voltar para o mesmo lugar por meio minuto. */
export class Socket implements Wire {
  onMsg: (m: Down) => void = () => {};
  onBack: () => void = () => {};
  onLost: () => void = () => {};
  private ws: WebSocket | null = null;
  private key = '';
  private done = false;
  private downAt = 0;
  private tries = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private readonly root: string;

  constructor(region: RegionId, who: Seat, tag: string, base = NET_URL) {
    this.root = base.replace(/^http/, 'ws');
    this.open(`/jogar?r=${region}&v=${tag}&h=${who.hero}&o=${outfitIn(who.outfit)}&w=${who.outfit}&n=${who.nick}${who.name ? `&a=${encodeURIComponent(who.name)}` : ''}`);
  }

  private open(path: string): void {
    const ws = (this.ws = new WebSocket(this.root + path));
    ws.onmessage = (e) => {
      let m: Down;
      try {
        m = JSON.parse(String(e.data)) as Down;
      } catch {
        return;
      }
      if (m.k === 'go') this.key = m.key;
      this.onMsg(m);
    };
    ws.onopen = () => {
      if (this.downAt) {
        this.downAt = this.tries = 0;
        this.onBack();
      }
    };
    ws.onclose = () => {
      if (this.done || ws !== this.ws) return;
      const now = performance.now();
      this.downAt ||= now;
      // Antes da partida começar não há lugar guardado: quem chama decide se tenta de novo.
      if (!this.key || now - this.downAt > NET.returnMs) return this.quit();
      this.timer = setTimeout(() => this.open(`/voltar?k=${this.key}`), Math.min(4000, 400 * 2 ** this.tries++));
    };
  }
  private quit(): void {
    this.done = true;
    this.onLost();
  }
  send(m: Up): void {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(m));
  }
  close(): void {
    this.done = true;
    clearTimeout(this.timer);
    this.ws?.close();
  }
}

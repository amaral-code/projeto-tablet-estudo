import { DurableObject } from 'cloudflare:workers';
import { NET, REGIONS, type RegionId } from '../../src/config/net';
import { seatFrom, Table } from '../../src/net/table';
import { Crew } from './crew';

export interface Env {
  QUEUE: DurableObjectNamespace<Queue>;
  ROOM: DurableObjectNamespace<Room>;
  /** Endereços onde o jogo roda, separados por vírgula. */
  ORIGINS: string;
  LIMIT?: { limit(o: { key: string }): Promise<{ success: boolean }> };
  /** "1": sem o freio ligado, ninguém entra. */
  FREIO?: string;
  /** Só nos testes: espera mais curta. */
  WAIT_MS?: string;
}

/** Recado maior que isto não é do jogo. */
const MAX_TEXT = 512;
/** Recados por segundo de uma pessoa: o jogo manda no máximo uns vinte e cinco. */
const MAX_RATE = 60;
const BEAT_MS = 25;
/** A fila para de mandar gente para a mesa um pouco antes de ela começar: quem está a caminho ainda chega a tempo. */
const DOOR_MS = 1500;

const refuse = (status: number, headers: HeadersInit = {}) => new Response(null, { status, headers });

/**
 * A porta. Confere de onde vem o pedido, escolhe a fila da região e leva a pessoa até a mesa. O servidor não roda a partida:
 * só junta os comandos de cada décimo de segundo e devolve a mesma lista a todos.
 */
export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const origin = request.headers.get('origin') ?? '';
    if (!env.ORIGINS.split(',').includes(origin)) return refuse(403);
    const cors = { 'access-control-allow-origin': origin, 'cache-control': 'no-store', vary: 'origin' };
    if (env.LIMIT) {
      const { success } = await env.LIMIT.limit({ key: request.headers.get('cf-connecting-ip') ?? 'x' });
      if (!success) return refuse(429, cors);
    } else if (env.FREIO) return refuse(503, cors);

    const region = url.searchParams.get('r') as RegionId;
    if (url.pathname === '/ping' && request.method === 'GET') {
      if (!REGIONS.includes(region)) return refuse(400, cors);
      await queueOf(env, region, 'ping').hello();
      return refuse(204, cors);
    }
    if (request.headers.get('upgrade') !== 'websocket') return refuse(426, cors);
    if (url.pathname === '/jogar') {
      const rules = url.searchParams.get('v') ?? '';
      if (!REGIONS.includes(region) || !/^[0-9a-f]{10}$/.test(rules)) return refuse(400);
      const id = await queueOf(env, region, rules).room();
      return env.ROOM.get(env.ROOM.idFromString(id), { locationHint: region }).fetch(request);
    }
    // Apelido, amigos e grupo: um objeto só, porque apelido sem repetição pede um lugar só.
    if (url.pathname === '/amigos') return env.QUEUE.get(env.QUEUE.idFromName(HALL), { locationHint: 'sam' }).fetch(request);
    if (url.pathname === '/voltar') {
      const [id] = (url.searchParams.get('k') ?? '').split('.');
      try {
        return await env.ROOM.get(env.ROOM.idFromString(id)).fetch(request);
      } catch {
        return refuse(404);
      }
    }
    return refuse(404);
  },
} satisfies ExportedHandler<Env>;

/** Nome do saguão. Fila tem sempre dois pontos no nome: os dois nunca se confundem. */
const HALL = 'amigos';

/** Uma fila por região e por versão das regras: quem tem regra diferente não pode sentar junto. */
function queueOf(env: Env, region: RegionId, rules: string) {
  return env.QUEUE.get(env.QUEUE.idFromName(`${region}:${rules}`), { locationHint: region });
}

export class Queue extends DurableObject<Env> {
  private open: { id: string; until: number; seats: number } | null = null;

  hello(): void {}

  // O saguão usa o mesmo tipo de objeto, com outro nome, para não criar uma classe nova.
  private hall: Crew | null = null;
  private get crew(): Crew {
    return (this.hall ??= new Crew(this.ctx));
  }
  override async fetch(): Promise<Response> {
    return this.crew.accept();
  }
  override webSocketMessage(ws: WebSocket, text: string | ArrayBuffer): Promise<void> {
    return this.crew.hear(ws, text);
  }
  override webSocketClose(ws: WebSocket): void {
    this.crew.gone(ws);
  }
  override webSocketError(ws: WebSocket): void {
    this.crew.gone(ws);
  }

  /** A mesa que está enchendo, ou uma nova. */
  room(): string {
    const now = Date.now();
    if (!this.open || now > this.open.until || this.open.seats >= NET.seats) {
      this.open = { id: this.env.ROOM.newUniqueId().toString(), until: now + (Number(this.env.WAIT_MS) || NET.waitMs) - DOOR_MS, seats: 0 };
    }
    this.open.seats++;
    return this.open.id;
  }
}

export class Room extends DurableObject<Env> {
  private table: Table | null = null;
  private readonly wires = new Map<string, WebSocket>();
  private timer: ReturnType<typeof setInterval> | undefined;

  override async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const key = url.pathname === '/voltar' ? (url.searchParams.get('k') ?? '') : '';
    // Mesa que o servidor já fechou: não abre outra vazia no lugar.
    if (key && !this.table) return refuse(410);
    const { 0: client, 1: server } = new WebSocketPair();
    server.accept();
    const table = this.ready();
    const id = crypto.randomUUID();
    this.wires.set(id, server);
    let count = 0;
    let since = Date.now();
    server.addEventListener('message', (e) => {
      const now = Date.now();
      if (now - since > 1000) {
        since = now;
        count = 0;
      }
      if (typeof e.data !== 'string' || e.data.length > MAX_TEXT || ++count > MAX_RATE) return this.kick(id, 1008);
      try {
        table.hear(id, JSON.parse(e.data));
      } catch {
        this.kick(id, 1007);
      }
    });
    const gone = () => this.kick(id, 1000);
    server.addEventListener('close', gone);
    server.addEventListener('error', gone);
    const q = url.searchParams;
    const seated = key ? table.back(id, key) : table.join(id, seatFrom(q.get('h'), q.get('o'), q.get('n'), q.get('a'), q.get('w') ?? undefined));
    if (!seated) this.kick(id, 1000);
    return new Response(null, { status: 101, webSocket: client });
  }

  private ready(): Table {
    if (this.table) return this.table;
    const seed = crypto.getRandomValues(new Int32Array(1))[0];
    this.table = new Table(seed, () => Date.now(), () => `${this.ctx.id}.${crypto.randomUUID()}`, (id, m) => {
      try {
        this.wires.get(id)?.send(JSON.stringify(m));
      } catch {
        // Ligação que caiu sem avisar: o fechamento dela já vem.
      }
    }, Number(this.env.WAIT_MS) || NET.waitMs);
    this.timer = setInterval(() => {
      this.table!.beat();
      if (this.table!.over) this.shut();
    }, BEAT_MS);
    return this.table;
  }
  private kick(id: string, code: number): void {
    const ws = this.wires.get(id);
    if (!ws) return;
    this.wires.delete(id);
    this.table?.drop(id);
    try {
      ws.close(code);
    } catch {
      // Já estava fechada.
    }
  }
  /** Fim: solta tudo, para a mesa parar de contar tempo de servidor. */
  private shut(): void {
    clearInterval(this.timer);
    for (const id of [...this.wires.keys()]) this.kick(id, 1000);
  }
}

import { HERO_IDS, OUTFITS } from '../../src/config/heroes';
import { cleanLook } from '../../src/config/wear';
import { MODES, type ModeId } from '../../src/config/modes';
import { cleanName, nameKey } from '../../src/config/names';
import { REGIONS } from '../../src/config/net';
import { CREW, type CrewDown, type CrewUp, type Hall, type Mate, type Near, type Refusal } from '../../src/net/crew';
import { cleanCode, newCode } from '../../src/net/tag';

/** O que fica preso à ligação enquanto o objeto dorme. */
interface Pin {
  id: number;
  v: string;
  busy: boolean;
}
type Row = { id: number; nick: string; changed: number; hero: string; outfit: number; party: number | null; seen: number };

const MAX_TEXT = 300;
/** Recados por ligação a cada dez segundos: aqui só há toque em botão. */
const MAX_BURST = 40;

/**
 * O saguão: apelido sem repetição, amigos e grupo. Mora num objeto da classe que já existe para as filas, com o banco que ela
 * traz, e dorme entre um recado e outro: gente parada na tela de início não conta tempo de servidor.
 * Guarda o apelido, o herói escolhido, quem é amigo de quem e o dia da última visita. Da chave do aparelho fica só a marca embaralhada.
 * É um objeto só para o mundo, porque apelido único pede um lugar só. Se um dia ele encher, dá para separar o apelido da presença.
 */
export class Crew {
  private readonly sql: SqlStorage;
  private readonly rate = new WeakMap<WebSocket, { since: number; n: number }>();

  constructor(private readonly ctx: DurableObjectState) {
    this.sql = ctx.storage.sql;
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS people (id INTEGER PRIMARY KEY AUTOINCREMENT, key TEXT NOT NULL UNIQUE, nick TEXT NOT NULL, plain TEXT NOT NULL UNIQUE,
        changed INTEGER NOT NULL DEFAULT 0, hero TEXT NOT NULL, outfit INTEGER NOT NULL, party INTEGER, joined INTEGER NOT NULL DEFAULT 0, seen INTEGER NOT NULL);
      CREATE INDEX IF NOT EXISTS people_party ON people (party);
      CREATE INDEX IF NOT EXISTS people_seen ON people (seen);
      CREATE TABLE IF NOT EXISTS ties (a INTEGER NOT NULL, b INTEGER NOT NULL, kind TEXT NOT NULL, PRIMARY KEY (a, b)) WITHOUT ROWID;
      CREATE INDEX IF NOT EXISTS ties_b ON ties (b);
      CREATE TABLE IF NOT EXISTS calls (who INTEGER NOT NULL, host INTEGER NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (who, host)) WITHOUT ROWID;`);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  accept(): Response {
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server);
    return new Response(null, { status: 101, webSocket: client });
  }

  async hear(ws: WebSocket, raw: string | ArrayBuffer): Promise<void> {
    const now = Date.now();
    const r = this.rate.get(ws);
    if (!r || now - r.since > 10_000) this.rate.set(ws, { since: now, n: 1 });
    else r.n++;
    if (typeof raw !== 'string' || raw.length > MAX_TEXT || (r?.n ?? 0) > MAX_BURST) return ws.close(1008);
    let m: CrewUp;
    try {
      m = JSON.parse(raw) as CrewUp;
    } catch {
      return ws.close(1007);
    }
    if (!m || typeof m !== 'object') return ws.close(1007);
    if (m.k === 'hi') return this.hi(ws, m, now);
    const me = this.pin(ws);
    if (!me) return ws.close(1008);
    if (m.k === 'nick') return this.name(ws, me, m.nick, now);
    const row = this.row(me.id);
    if (!row) return this.send(ws, { k: 'new' });
    this.act(ws, me, row, m, now);
  }

  gone(ws: WebSocket): void {
    const me = this.pin(ws);
    if (!me?.id || this.wire(me.id, ws)) return;
    this.sql.exec('UPDATE people SET seen = ? WHERE id = ?', Date.now(), me.id);
    this.tell(this.around(me.id), ws);
  }

  // ------------------------------------------------------------ chegada e apelido

  private async hi(ws: WebSocket, m: Extract<CrewUp, { k: 'hi' }>, now: number): Promise<void> {
    if (typeof m.key !== 'string' || !/^[0-9a-f]{64}$/.test(m.key) || typeof m.v !== 'string' || !/^[0-9a-f]{10}$/.test(m.v) || this.pin(ws)?.id) return ws.close(1008);
    const key = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(m.key)))].map((b) => b.toString(16).padStart(2, '0')).join('');
    const look = lookOf(m.hero, m.look ?? m.outfit);
    const row = this.sql.exec<Row>('SELECT * FROM people WHERE key = ?', key).toArray()[0];
    ws.serializeAttachment({ id: row?.id ?? 0, v: m.v, busy: m.busy === true, key, ...look });
    if (!row) return this.send(ws, { k: 'new' });
    // Outro aparelho ou outra aba com a mesma chave: vale o que chegou por último.
    this.wire(row.id, ws)?.close(4001);
    if (row.party !== null && now - row.seen > CREW.awayMs) this.quit(row);
    this.sql.exec('UPDATE people SET hero = ?, outfit = ?, seen = ? WHERE id = ?', look.hero, look.outfit, now, row.id);
    this.tidy(now);
    this.tell([row.id, ...this.around(row.id)]);
  }

  private name(ws: WebSocket, me: Pin, raw: unknown, now: number): void {
    const nick = cleanName(raw);
    if (!nick || nameKey(nick).length < 2) return this.no(ws, 'bad');
    const plain = nameKey(nick);
    const old = me.id ? this.row(me.id) : null;
    if (old?.nick === nick) return this.tell([old.id]);
    if (old?.changed) return this.no(ws, 'once');
    const owner = this.sql.exec<{ id: number }>('SELECT id FROM people WHERE plain = ?', plain).toArray()[0];
    if (owner && owner.id !== old?.id) return this.no(ws, 'taken');
    if (old) {
      this.sql.exec('UPDATE people SET nick = ?, plain = ?, changed = 1 WHERE id = ?', nick, plain, old.id);
      return this.tell([old.id, ...this.around(old.id)]);
    }
    const pin = ws.deserializeAttachment() as Pin & { key: string; hero: string; outfit: number };
    const { id } = this.sql.exec<{ id: number }>('INSERT INTO people (key, nick, plain, hero, outfit, seen) VALUES (?, ?, ?, ?, ?, ?) RETURNING id', pin.key, nick, plain, pin.hero, pin.outfit, now).one();
    ws.serializeAttachment({ ...pin, id });
    this.tell([id]);
  }

  /** Um pouco por visita: apelido parado há mais de um ano volta a ficar livre. */
  private tidy(now: number): void {
    this.sql.exec('DELETE FROM calls WHERE at < ?', now - CREW.callMs);
    for (const { id } of this.sql.exec<{ id: number }>('SELECT id FROM people WHERE seen < ? LIMIT 5', now - CREW.idleMs).toArray()) if (!this.wire(id)) this.erase(id);
  }
  private erase(id: number): void {
    this.sql.exec('DELETE FROM ties WHERE a = ?1 OR b = ?1', id);
    this.sql.exec('DELETE FROM calls WHERE who = ?1 OR host = ?1', id);
    this.sql.exec('DELETE FROM people WHERE id = ?', id);
  }

  // ------------------------------------------------------------ amigos e grupo

  private act(ws: WebSocket, me: Pin, row: Row, m: CrewUp, now: number): void {
    const id = row.id;
    const other = 'id' in m && Number.isSafeInteger(m.id) && m.id !== id ? m.id : 0;
    if ('id' in m && !other) return this.no(ws, 'noone');
    switch (m.k) {
      case 'look': {
        const { hero, outfit } = lookOf(m.hero, m.look ?? m.outfit);
        if (hero === row.hero && outfit === row.outfit) return;
        this.sql.exec('UPDATE people SET hero = ?, outfit = ? WHERE id = ?', hero, outfit, id);
        return this.tell(this.around(id));
      }
      case 'busy':
        if (me.busy === (m.on === true)) return;
        ws.serializeAttachment({ ...(ws.deserializeAttachment() as Pin), busy: m.on === true });
        return this.tell([id, ...this.around(id)]);
      case 'ask': {
        const nick = cleanName(m.nick);
        const to = nick && this.sql.exec<Row>('SELECT * FROM people WHERE plain = ?', nameKey(nick)).toArray()[0];
        // Quem bloqueou aparece como quem não existe.
        if (!to || this.tie(to.id, id) === 'block') return this.no(ws, 'noone');
        if (to.id === id) return this.no(ws, 'self');
        if (this.tie(id, to.id) === 'friend') return this.tell([id]);
        if (this.tie(to.id, id) === 'ask') return this.befriend(ws, id, to.id);
        if (this.count('a = ? AND kind = ?', id, 'ask') >= CREW.asks || this.count('b = ? AND kind = ?', to.id, 'ask') >= CREW.asks || this.count('a = ? AND kind = ?', id, 'friend') >= CREW.friends) return this.no(ws, 'full');
        this.sql.exec("INSERT INTO ties VALUES (?, ?, 'ask') ON CONFLICT DO UPDATE SET kind = 'ask'", id, to.id);
        this.send(ws, { k: 'asked', nick: to.nick });
        return this.tell([id, to.id]);
      }
      case 'yes':
        return this.tie(other, id) === 'ask' ? this.befriend(ws, id, other) : this.tell([id]);
      case 'drop':
      case 'block': {
        // Desfaz a amizade ou o pedido, dos dois lados. O bloqueio que a outra pessoa fez continua valendo.
        this.sql.exec("DELETE FROM ties WHERE (a = ?1 AND b = ?2) OR (a = ?2 AND b = ?1 AND kind <> 'block')", id, other);
        this.sql.exec('DELETE FROM calls WHERE (who = ?1 AND host = ?2) OR (who = ?2 AND host = ?1)', id, other);
        if (m.k === 'block' && this.row(other)) this.sql.exec("INSERT INTO ties VALUES (?, ?, 'block')", id, other);
        const touched = [...this.members(row.party), id, other];
        if (row.party !== null && this.row(other)?.party === row.party) this.quit(row);
        return this.tell(touched);
      }
      case 'call': {
        if (this.tie(id, other) !== 'friend') return this.no(ws, 'noone');
        if (this.members(row.party).length >= CREW.size) return this.no(ws, 'full');
        this.sql.exec('INSERT INTO calls VALUES (?, ?, ?) ON CONFLICT DO UPDATE SET at = excluded.at', other, id, now);
        return this.tell([other]);
      }
      case 'skip':
        this.sql.exec('DELETE FROM calls WHERE who = ? AND host = ?', id, other);
        return this.tell([id]);
      case 'join': {
        const call = this.sql.exec('SELECT 1 FROM calls WHERE who = ? AND host = ? AND at > ?', id, other, now - CREW.callMs).toArray()[0];
        const host = this.row(other);
        this.sql.exec('DELETE FROM calls WHERE who = ? AND host = ?', id, other);
        if (!call || !host) {
          this.no(ws, 'noone');
          return this.tell([id]);
        }
        if (host.party === null || host.party !== row.party) {
          if (this.members(host.party).length >= CREW.size) {
            this.no(ws, 'full');
            return this.tell([id]);
          }
          const left = this.members(row.party);
          this.quit(row);
          if (host.party === null) this.sql.exec('UPDATE people SET party = ?1, joined = ?2 WHERE id = ?1', other, now - 1);
          this.sql.exec('UPDATE people SET party = ?, joined = ? WHERE id = ?', host.party ?? other, now, id);
          this.tell(left);
        }
        return this.tell(this.members(host.party ?? other));
      }
      case 'leave': {
        const left = this.members(row.party);
        this.quit(row);
        return this.tell([id, ...left]);
      }
      case 'play': {
        const { mode, region } = m;
        const all = this.members(row.party);
        if (!(mode in MODES) || mode === 'ranqueada' || !REGIONS.includes(region) || all.length < 2) return ws.close(1008);
        if (all[0] !== id) return this.no(ws, 'lead');
        const wires = all.map((p) => this.wire(p));
        if (wires.some((w) => !w || this.pin(w)!.busy)) return this.no(ws, 'busy');
        // Regras diferentes não fecham mesa: melhor dizer do que deixar procurando.
        if (wires.some((w) => this.pin(w!)!.v !== me.v)) return this.no(ws, 'version');
        const code = cleanCode(newCode(() => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32));
        for (const w of wires) this.send(w!, { k: 'go', mode: mode as ModeId, region, code });
        return;
      }
      case 'erase': {
        const near = this.around(id);
        this.quit(row);
        this.erase(id);
        ws.close(4002);
        return this.tell(near);
      }
      default:
        ws.close(1008);
    }
  }

  private befriend(ws: WebSocket, a: number, b: number): void {
    if ([a, b].some((x) => this.count('a = ? AND kind = ?', x, 'friend') >= CREW.friends)) return this.no(ws, 'full');
    for (const [x, y] of [[a, b], [b, a]]) this.sql.exec("INSERT INTO ties VALUES (?, ?, 'friend') ON CONFLICT DO UPDATE SET kind = 'friend'", x, y);
    this.tell([a, b]);
  }
  /** Sai do grupo. Quem sobra sozinho não é mais um grupo. */
  private quit(row: Row): void {
    if (row.party === null) return;
    this.sql.exec('UPDATE people SET party = NULL WHERE id = ?', row.id);
    const rest = this.members(row.party);
    if (rest.length === 1) this.sql.exec('UPDATE people SET party = NULL WHERE id = ?', rest[0]);
  }

  // ------------------------------------------------------------ consultas

  private row(id: number): Row | null {
    return this.sql.exec<Row>('SELECT * FROM people WHERE id = ?', id).toArray()[0] ?? null;
  }
  private tie(a: number, b: number): string | undefined {
    return this.sql.exec<{ kind: string }>('SELECT kind FROM ties WHERE a = ? AND b = ?', a, b).toArray()[0]?.kind;
  }
  private count(where: string, ...v: (number | string)[]): number {
    return this.sql.exec<{ n: number }>(`SELECT COUNT(*) AS n FROM ties WHERE ${where}`, ...v).one().n;
  }
  /** Quem está no grupo; o primeiro a chegar manda. */
  private members(party: number | null): number[] {
    return party === null ? [] : this.sql.exec<{ id: number }>('SELECT id FROM people WHERE party = ? ORDER BY joined, id', party).toArray().map((r) => r.id);
  }
  /** Quem vê esta pessoa na tela: amigos e grupo. */
  private around(id: number): number[] {
    const friends = this.sql.exec<{ b: number }>("SELECT b FROM ties WHERE a = ? AND kind = 'friend'", id).toArray().map((r) => r.b);
    return [...friends, ...this.members(this.row(id)?.party ?? null).filter((p) => p !== id)];
  }

  // ------------------------------------------------------------ recados

  private pin(ws: WebSocket): Pin | null {
    return ws.deserializeAttachment() as Pin | null;
  }
  private wire(id: number, but?: WebSocket): WebSocket | undefined {
    return this.ctx.getWebSockets().find((w) => w !== but && w.readyState === WebSocket.OPEN && this.pin(w)?.id === id);
  }
  private send(ws: WebSocket, m: CrewDown): void {
    try {
      ws.send(JSON.stringify(m));
    } catch {
      // Ligação que caiu sem avisar: o fechamento dela já vem.
    }
  }
  private no(ws: WebSocket, why: Refusal): void {
    this.send(ws, { k: 'no', why });
  }
  /** Manda a tela inteira a quem está ligado e foi tocado pela mudança. */
  private tell(ids: number[], leaving?: WebSocket): void {
    const wires = new Map<number, WebSocket>();
    const near = new Map<number, Near>();
    for (const w of this.ctx.getWebSockets()) {
      const p = this.pin(w);
      if (!p?.id || w === leaving || w.readyState !== WebSocket.OPEN) continue;
      wires.set(p.id, w);
      near.set(p.id, p.busy ? 2 : 1);
    }
    const mate = (r: Row): Mate => ({ id: r.id, nick: r.nick, hero: r.hero, outfit: r.outfit, on: near.get(r.id) ?? 0 });
    for (const id of new Set(ids)) {
      const ws = wires.get(id);
      const row = ws && this.row(id);
      if (!row) continue;
      const pairs = (q: string) => this.sql.exec<{ id: number; nick: string }>(q, id).toArray();
      const hall: Hall = {
        k: 'hall',
        me: { id, nick: row.nick, changed: row.changed === 1 },
        friends: this.sql.exec<Row>("SELECT p.* FROM ties t JOIN people p ON p.id = t.b WHERE t.a = ? AND t.kind = 'friend' ORDER BY p.nick", id).toArray().map(mate),
        asks: pairs("SELECT p.id, p.nick FROM ties t JOIN people p ON p.id = t.a WHERE t.b = ? AND t.kind = 'ask'"),
        sent: pairs("SELECT p.id, p.nick FROM ties t JOIN people p ON p.id = t.b WHERE t.a = ? AND t.kind = 'ask'"),
        party: row.party === null ? [] : this.sql.exec<Row>('SELECT * FROM people WHERE party = ? ORDER BY joined, id', row.party).toArray().map(mate),
        calls: this.sql.exec<{ id: number; nick: string }>('SELECT p.id, p.nick FROM calls c JOIN people p ON p.id = c.host WHERE c.who = ? AND c.at > ?', id, Date.now() - CREW.callMs).toArray(),
      };
      this.send(ws!, hall);
    }
  }
}

function lookOf(hero: unknown, outfit: unknown): { hero: string; outfit: number } {
  return { hero: HERO_IDS.find((h) => h === hero) ?? 'novato', outfit: cleanLook(outfit, OUTFITS) };
}

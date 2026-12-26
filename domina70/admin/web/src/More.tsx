import { useEffect, useState } from 'react';
import type { LogEntry, NoticeKind, Notices } from '../../shared/api';
import { call, useLive } from './api';
import { Notice } from './App';
import { when } from './format';
import { Example, Off, Row } from './parts';
import { sampleLog, sampleNotices } from './sample';
import { applyTheme, getTheme, write, type Theme } from './theme';

const KINDS: [NoticeKind, string, string][] = [
  ['player', 'Novo jogador', 'Um por um até 20 por dia; depois, resumo por hora'],
  ['country', 'País novo', 'Sempre, menos de madrugada'],
  ['mark', 'Marcos', '10, 50, 100 jogadores e assim por diante'],
  ['bug', 'Bug grave', 'Na hora, inclusive de madrugada'],
  ['outage', 'Jogo fora do ar', 'Na hora, inclusive de madrugada'],
  ['daily', 'Resumo diário', 'Às 9h de São Paulo'],
  ['limit', 'Limite de eventos', 'Quando a contagem do dia enche'],
];

const installed = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
const isIphone = /iPhone|iPad/.test(navigator.userAgent);

export function More({ example, onExample }: { example: boolean; onExample: (on: boolean) => void }) {
  const { data: n, trouble, reload } = useLive<Notices>('/api/notices', 15_000, example ? sampleNotices : null);
  const { data: log, reload: reloadLog } = useLive<LogEntry[]>('/api/log', 0, example ? sampleLog : null);
  const [theme, setTheme] = useState<Theme>(getTheme);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const act = async (what: () => Promise<string>) => {
    setBusy(true);
    setNote('');
    setNote(await what().catch((e: unknown) => (e instanceof Error ? e.message : 'Não deu certo.')));
    setBusy(false);
    reload();
    reloadLog();
  };
  return (
    <>
      <h1>Mais</h1>
      <Notice trouble={trouble} at={null} />
      <section className="block">
        <h2>
          Avisos no celular {example ? <Example /> : null}
        </h2>
        {n ? (
          <>
            <ThisDevice n={n} busy={busy || example} act={act} />
            <p className="note" role="status">
              {note}
            </p>
            <ul className="rows">
              {n.devices.map((d) => (
                <Row key={d.id} title={d.label} note={`Recebe avisos desde ${when(d.at).replace(/^(às|em) /, '')}`}>
                  <button className="plain" disabled={busy || example} onClick={() => act(async () => (await call('/api/devices', 'DELETE', { id: d.id }), 'Aparelho retirado.'))}>
                    Tirar
                  </button>
                </Row>
              ))}
              {KINDS.map(([kind, name, text]) => (
                <Row key={kind} title={name} note={text}>
                  <input type="checkbox" role="switch" aria-label={name} checked={n.prefs[kind]} disabled={busy || example} onChange={(e) => act(async () => (await call('/api/notices', 'POST', { kind, on: e.target.checked }), ''))} />
                </Row>
              ))}
            </ul>
            <p className="source">Silêncio das 23h às 8h, menos bug grave e queda. Compra, orçamento e atualização entram nas próximas etapas.</p>
            <h3>Últimos avisos</h3>
            {n.recent.length ? (
              <ul className="rows small">
                {n.recent.slice(0, 8).map((r) => (
                  <Row key={r.id} title={r.title} note={r.body}>
                    <small>{r.sent ? `${r.result ?? 'enviando'}, ${when(r.sent)}` : `sai ${when(r.due)}`}</small>
                  </Row>
                ))}
              </ul>
            ) : (
              <p className="empty">Nenhum aviso ainda.</p>
            )}
          </>
        ) : null}
      </section>
      <section className="block">
        <h2>Conexões</h2>
        <ul className="rows">
          <Row title="Vigia do jogo" note="Abre a página do jogo de 5 em 5 minutos">
            {n?.gameUrl ? <span className="on">Ligado</span> : <span className="off">Falta o endereço do jogo</span>}
          </Row>
          <Row title="Telegram" note="Assume se o aviso no celular falhar">
            {n?.telegram ? <span className="on">Ligado</span> : <span className="off">Não conectado</span>}
          </Row>
          <Row title="Sentry e publicação">
            <Off stage={2} />
          </Row>
          <Row title="AdMob e RevenueCat">
            <Off stage={3} />
          </Row>
          <Row title="Google Play e App Store">
            <Off stage={4} />
          </Row>
        </ul>
      </section>
      <section className="block">
        <h2>Aparência</h2>
        <div className="choice" role="group" aria-label="Tema">
          {(['auto', 'light', 'dark'] as const).map((t) => (
            <button
              key={t}
              aria-pressed={theme === t}
              onClick={() => {
                write('tema', t);
                applyTheme(t);
                setTheme(t);
              }}
            >
              {{ auto: 'Do aparelho', light: 'Claro', dark: 'Escuro' }[t]}
            </button>
          ))}
        </div>
        <ul className="rows">
          <Row title="Modo exemplo" note="Mostra números inventados para conhecer o painel. Os reais não mudam.">
            <input type="checkbox" role="switch" aria-label="Modo exemplo" checked={example} onChange={(e) => onExample(e.target.checked)} />
          </Row>
        </ul>
      </section>
      <section className="block">
        <h2>
          O que foi feito aqui {example ? <Example /> : null}
        </h2>
        {log?.length ? (
          <ul className="rows small">
            {log.map((l) => (
              <Row key={l.id} title={l.what} note={l.result}>
                <small>{when(l.at)}</small>
              </Row>
            ))}
          </ul>
        ) : (
          <p className="empty">Nada foi mudado pelo painel ainda.</p>
        )}
      </section>
    </>
  );
}

/** Liga os avisos neste aparelho. Se não der, diz por quê. */
function ThisDevice({ n, busy, act }: { n: Notices; busy: boolean; act: (f: () => Promise<string>) => void }) {
  const [on, setOn] = useState<boolean | null>(null);
  const works = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  useEffect(() => {
    if (!works) return setOn(false);
    void navigator.serviceWorker.getRegistration().then(async (r) => setOn(!!(await r?.pushManager.getSubscription())));
  }, [works, n.devices.length]);

  if (isIphone && !installed()) return <p>No iPhone, primeiro instale: toque em Compartilhar e em Adicionar à Tela de Início. Depois abra por lá.</p>;
  if (!works) return <p>Este navegador não recebe avisos. Use o Chrome no Android ou instale na tela inicial do iPhone.</p>;
  if (!n.pushKey) return <p className="off-line">Avisos no celular: não conectado. Falta criar as chaves no servidor.</p>;
  const turnOn = async () => {
    if ((await Notification.requestPermission()) !== 'granted') return 'O celular bloqueou os avisos. Libere nas configurações do navegador.';
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: n.pushKey! });
    const { endpoint, keys } = sub.toJSON();
    await call('/api/devices', 'POST', { endpoint, p256dh: keys!.p256dh, auth: keys!.auth, label: isIphone ? 'iPhone' : /Android/.test(navigator.userAgent) ? 'Android' : 'Computador' });
    setOn(true);
    return 'Avisos ligados neste aparelho.';
  };
  const test = async () => {
    const { result } = await call<{ result: string }>('/api/test', 'POST');
    return result.startsWith('push') || result === 'Telegram' ? 'Aviso enviado. Deve chegar em segundos.' : `Não chegou: ${result}.`;
  };
  return (
    <div className="buttons">
      {on ? null : (
        <button className="act" disabled={busy || on === null} onClick={() => act(turnOn)}>
          Ligar neste aparelho
        </button>
      )}
      <button className="act second" disabled={busy || (!n.devices.length && !n.telegram)} onClick={() => act(test)}>
        Mandar um teste
      </button>
    </div>
  );
}

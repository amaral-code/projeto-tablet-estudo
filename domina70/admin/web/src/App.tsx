import { useEffect, useState } from 'react';
import type { Bug, Home } from '../../shared/api';
import { useLive, type Trouble } from './api';
import { ago, clock, country, num, PLATFORM, when } from './format';
import { Icon } from './icons';
import { More } from './More';
import { Example, Figures, Later, Off, Row, Severity, Source } from './parts';
import { sampleBugs, sampleHome } from './sample';
import { read, write } from './theme';

const TABS = [
  ['home', 'Início'],
  ['money', 'Dinheiro'],
  ['players', 'Jogadores'],
  ['bugs', 'Bugs'],
  ['updates', 'Atualizações'],
  ['more', 'Mais'],
] as const;
type Tab = (typeof TABS)[number][0];
const fromHash = (): Tab => TABS.find(([id]) => `#${id}` === location.hash)?.[0] ?? 'home';

export function App() {
  const [tab, setTab] = useState<Tab>(fromHash);
  const [example, setExample] = useState(() => read('exemplo') === 'sim');
  useEffect(() => {
    const go = () => {
      setTab(fromHash());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', go);
    return () => window.removeEventListener('hashchange', go);
  }, []);
  const turn = (on: boolean) => {
    write('exemplo', on ? 'sim' : 'nao');
    setExample(on);
  };
  return (
    <div className="app">
      <nav aria-label="Áreas">
        {TABS.map(([id, name]) => (
          <a key={id} href={`#${id}`} aria-current={tab === id ? 'page' : undefined}>
            <Icon id={id} />
            {name}
          </a>
        ))}
      </nav>
      <main key={String(example)}>
        {example ? (
          <div className="example-bar" role="status">
            <Example /> Nada aqui é real.
            <button onClick={() => turn(false)}>Ver os números reais</button>
          </div>
        ) : null}
        {tab === 'home' ? <HomeScreen example={example} /> : null}
        {tab === 'bugs' ? <BugsScreen example={example} /> : null}
        {tab === 'more' ? <More example={example} onExample={turn} /> : null}
        {tab === 'money' ? (
          <>
            <h1>Dinheiro</h1>
            <Later stage={3} items={['Ganho com anúncios e compras: estimado, confirmado e recebido', 'Custos e resultado do mês, em real e em dólar', 'Quanto você pode gastar em divulgação', 'O que vende e o que não vende na loja do jogo']} needs="Precisa das suas contas no AdMob e no RevenueCat. Até lá, nenhum valor aparece aqui." />
          </>
        ) : null}
        {tab === 'players' ? (
          <>
            <h1>Jogadores</h1>
            <Later stage={4} items={['Quem volta depois de 1, 7 e 30 dias', 'Onde as pessoas desistem', 'Países, em mapa e em lista', 'Ativos por dia, semana e mês']} needs="Assim que o servidor estiver no ar, os eventos já ficam guardados para esta tela." />
          </>
        ) : null}
        {tab === 'updates' ? (
          <>
            <h1>Atualizações</h1>
            <Later stage={2} items={['O que mudou e o resultado dos testes', 'Publicar para 5%, 25% e 100% dos jogadores', 'Voltar para a versão anterior', 'Pausa automática se a versão nova falhar mais']} needs="Hoje não existe botão de publicar em lugar nenhum." />
          </>
        ) : null}
      </main>
    </div>
  );
}

export function Notice({ trouble, at }: { trouble: Trouble; at: number | null }) {
  if (!trouble) return null;
  return (
    <div className="trouble" role="alert">
      <Icon id="warn" />
      {trouble === 'expired' ? (
        <>
          <span>Sua entrada venceu.</span>
          <button className="act" onClick={() => location.reload()}>
            Entrar de novo
          </button>
        </>
      ) : (
        <span>Sem conexão com o servidor.{at === null ? '' : ` Os números são de ${clock(at)}.`} Tentando de novo.</span>
      )}
    </div>
  );
}

const WORD = { good: 'Tudo bem', warn: 'Atenção', bad: 'Problema' };
const EARLY = 'Conta só quem aceitou a contagem anônima no jogo.';

function HomeScreen({ example }: { example: boolean }) {
  const { data: h, trouble } = useLive<Home>('/api/home', 4000, example ? sampleHome : null);
  if (!h) return trouble ? <Notice trouble={trouble} at={null} /> : <p className="loading">Buscando os números…</p>;
  const from = { from: 'jogo', at: h.lastEvent, example };
  return (
    <div className="home">
      <div className="col">
        <Notice trouble={trouble} at={h.now} />
        <section className={`status ${h.status.level}`} aria-live="polite">
          <Icon id={h.status.level} />
          <div>
            <h1>{WORD[h.status.level]}</h1>
            {h.status.reasons.map((r) => (
              <p key={r}>{r}</p>
            ))}
            <small>Conferido às {clock(h.now)}</small>
          </div>
        </section>
        <section className="block">
          <h2>Hoje</h2>
          <Figures
            items={[
              { label: 'Jogando agora', value: h.playing, note: 'últimos 2 min', help: 'Jogos abertos que deram sinal nos últimos 2 minutos.' },
              { label: 'Novos', value: h.newPlayers.value, before: h.newPlayers.before, help: 'Aparelhos que abriram o jogo pela primeira vez. Ontem é o dia inteiro, então de manhã é normal estar abaixo.' },
              { label: 'Ativos', value: h.active.value, before: h.active.before, help: 'Aparelhos que abriram o jogo hoje pelo menos uma vez. Cada um conta uma vez por dia.' },
            ]}
          />
          <Source {...from}>{EARLY}</Source>
        </section>
        <section className="block">
          <h2>Dinheiro</h2>
          <ul className="rows">
            <Row title="Ganho de ontem e do mês" note="Anúncios e compras">
              <Off stage={3} />
            </Row>
            <Row title="Posso gastar em divulgação" note="Depende do dinheiro que já caiu na conta">
              <Off stage={3} />
            </Row>
          </ul>
        </section>
        <section className="block">
          <h2>Saúde do jogo</h2>
          <ul className="rows">
            {h.bugs ? (
              <li className="row bugs-row">
                <b>Bugs abertos</b>
                <a className="severities" href="#bugs">
                  <Severity level="high" n={h.bugs.high} />
                  <Severity level="medium" n={h.bugs.medium} />
                  <Severity level="low" n={h.bugs.low} />
                </a>
              </li>
            ) : (
              <Row title="Bugs abertos">
                <span className="none">sem dados</span>
              </Row>
            )}
            <Row title="Versão mais nova em uso" note={h.version ? `${Math.round(h.version.share * 100)}% dos ativos de hoje` : undefined}>
              {h.version ? <b className="ver">{h.version.latest}</b> : <span className="none">sem dados</span>}
            </Row>
          </ul>
          <Source {...from} />
        </section>
      </div>
      <section className="block live">
        <h2>Ao vivo</h2>
        {h.live.length ? (
          <ol>
            {h.live.map((i) => (
              <li key={i.id} className={i.kind}>
                <Icon id={i.kind === 'player' ? 'player' : 'bugs'} />
                <span>
                  {i.kind === 'player' ? (
                    <>
                      <b>Novo jogador</b>, {country(i.country)}, {PLATFORM[i.platform]}
                    </>
                  ) : (
                    <>
                      <b>Erro</b>, {i.text}
                    </>
                  )}
                </span>
                <time dateTime={new Date(i.at).toISOString()}>{ago(i.at, h.now)}</time>
              </li>
            ))}
          </ol>
        ) : (
          <p className="empty">Ninguém chegou ainda. Quem abrir o jogo e aceitar a contagem aparece aqui em segundos.</p>
        )}
        <Source {...from}>{example ? null : 'Compras entram na etapa 3.'}</Source>
      </section>
    </div>
  );
}

function BugsScreen({ example }: { example: boolean }) {
  const { data, trouble } = useLive<Bug[]>('/api/bugs', 30_000, example ? sampleBugs : null);
  return (
    <>
      <h1>Bugs</h1>
      <Notice trouble={trouble} at={null} />
      {data?.length === 0 ? <p className="empty">Nenhum erro chegou do jogo.</p> : null}
      <ul className="bugs">
        {data?.map((b) => (
          <li key={b.id} className="block">
            <div className="bug-top">
              <Severity level={b.severity} />
              {example ? <Example /> : null}
              <small>
                {num(b.n)} {b.n === 1 ? 'vez' : 'vezes'}
              </small>
            </div>
            <code>{b.message}</code>
            <code className="place">{b.place}</code>
            <p className="source">
              Versão {b.version}. Primeira vez {when(b.first_at)}. Última {when(b.last_at)}.
            </p>
          </li>
        ))}
      </ul>
      <p className="source">Grave é o erro que impede o jogo de abrir. Médio é o que já aconteceu 10 vezes ou mais. Marcar como corrigido e copiar para o Claude Code entram na etapa 2.</p>
    </>
  );
}

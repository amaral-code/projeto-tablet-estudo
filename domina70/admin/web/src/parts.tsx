import { useId, useState, type ReactNode } from 'react';
import { num, when } from './format';
import { Icon } from './icons';

export function Example() {
  return <span className="tag">Exemplo</span>;
}

/** De onde veio o número e de quando é. */
export function Source({ from, at, example, children }: { from: string; at: number | null; example: boolean; children?: ReactNode }) {
  return (
    <p className="source">
      {example ? <Example /> : null}
      {example ? 'Números inventados.' : `Fonte: ${from}. ${at === null ? 'Ainda sem dados.' : `Atualizado ${when(at)}.`}`} {children}
    </p>
  );
}

interface FigureProps {
  label: string;
  value: number | null;
  before?: number | null;
  /** Linha de baixo quando não há comparação com ontem. */
  note?: string;
  help: string;
  big?: boolean;
}

/** Número grande, comparação com ontem e explicação ao tocar. */
export function Figures({ items }: { items: FigureProps[] }) {
  const [open, setOpen] = useState(-1);
  const id = useId();
  return (
    <div className="figures">
      <div className="figure-row">
        {items.map((f, i) => (
          <button key={f.label} className="figure" aria-expanded={open === i} aria-controls={id} onClick={() => setOpen(open === i ? -1 : i)}>
            <span className="label">{f.label}</span>
            {f.value === null ? <span className="none">sem dados</span> : <strong>{num(f.value)}</strong>}
            {f.value === null ? null : <small>{f.note ?? (f.before === null || f.before === undefined ? 'ontem: sem dados' : `ontem: ${num(f.before)}`)}</small>}
          </button>
        ))}
      </div>
      <p id={id} className="help" hidden={open < 0}>
        {items[open]?.help}
      </p>
    </div>
  );
}

export function Row({ title, note, children }: { title: string; note?: ReactNode; children?: ReactNode }) {
  return (
    <li className="row">
      <span className="row-text">
        <b>{title}</b>
        {note ? <small>{note}</small> : null}
      </span>
      <span className="row-end">{children}</span>
    </li>
  );
}

export function Off({ stage }: { stage: number }) {
  return (
    <span className="off">
      Não conectado<small>etapa {stage}</small>
    </span>
  );
}

const SEVERITY = { high: ['bad', 'graves'], medium: ['warn', 'médios'], low: ['low', 'leves'] } as const;
export function Severity({ level, n }: { level: keyof typeof SEVERITY; n?: number }) {
  const [icon, word] = SEVERITY[level];
  return (
    <span className={`severity ${icon}`}>
      <Icon id={icon} />
      {n === undefined ? word.replace(/s$/, '') : `${num(n)} ${n === 1 ? word.replace(/s$/, '') : word}`}
    </span>
  );
}

/** Tela de uma área que ainda não existe. Diz o que vem e quando, sem botão falso. */
export function Later({ stage, items, needs }: { stage: number; items: string[]; needs: string }) {
  return (
    <section className="block later">
      <h2>Ainda não existe</h2>
      <p>Esta área entra na etapa {stage}. Ela vai mostrar:</p>
      <ul>
        {items.map((i) => (
          <li key={i}>{i}</li>
        ))}
      </ul>
      <p className="source">{needs}</p>
    </section>
  );
}

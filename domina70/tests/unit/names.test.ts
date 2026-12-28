import { describe, expect, it } from 'vitest';
import { apart, cleanName } from '../../src/config/names';
import { NICKS } from '../../src/config/nicks';
import { migrate } from '../../src/services/storage';

describe('nome no jogo', () => {
  it('aceita nome comum, com acento, número e espaço, e todo apelido da lista', () => {
    for (const n of ['Miguel', 'Zé', 'João 10', 'Ana_Lu', 'El Niño', 'Capitã Bia', 'Raquel', 'Paula', 'Cassio', 'Vitoria', 'Rapha', 'Pietro', 'Priscila', 'Custódio', 'Dickson', 'Titan', 'Sussex', ...NICKS]) expect(cleanName(n), n).toBe(n);
    expect(cleanName('  Ana   Lu ')).toBe('Ana Lu');
  });
  it('recusa vazio, curto, comprido, outro alfabeto, código e o que não é texto', () => {
    for (const n of ['', ' ', 'a', 'umnomecompridodemais', '1234', '___', '<b>oi</b>', 'a\u202Eb', 'Мигель', 'oi\u200Bvc', '🙂🙂', 'a&b', null, 7, {}, undefined, 'x'.repeat(9999)]) expect(cleanName(n), String(n)).toBeNull();
  });
  it('recusa palavrão nas três línguas, com número no lugar de letra, espaçado ou repetido', () => {
    for (const n of ['caralho', 'C4r4lh0', 'p o r r a', 'pooorra', 'Puta', 'puta22', 'v i a d o', 'cu', 'merda', 'fuck you', 'FUUUCK', 'sh1t', 'b.i.t.c.h', 'n1gger', 'mierda', 'pendejo', 'Hitler', 'dick']) expect(cleanName(n), n).toBeNull();
  });
  it('não deixa telefone nem quem finge ser da equipe', () => {
    for (const n of ['zap 99876543', 'a 11 98765 43', 'Admin', 'Terraboom', 'Oficial TB', 'suporte1']) expect(cleanName(n), n).toBeNull();
  });
  it('dois iguais na mesma mesa: o segundo ganha um número e continua do tamanho certo', () => {
    expect(apart('Bia', ['Leo'])).toBe('Bia');
    expect(apart('Bia', ['bia'])).toBe('Bia2');
    expect(apart('Bia', ['Bia', 'Bia2'])).toBe('Bia3');
    expect([...apart('Doze letras!', ['Doze letras!'])].length).toBeLessThanOrEqual(12);
  });
  it('fica guardado; o que estiver estragado vira vazio', () => {
    expect(migrate({ name: 'Bia' }).name).toBe('Bia');
    expect(migrate({}).name).toBe('');
    expect(migrate({ name: '<img>' }).name).toBe('');
  });
});

# Medições de base

## Versão 0.3.0, antes da versão 3

Feita em 26/12/2026 no commit `c9acb25`: 400 partidas só de bots, 6 impérios, sementes 1 a 400, 50 em cada um dos 8 mapas. É a régua da versão 3.

| Medida | Documento (160) | Medido aqui (400) |
|---|---|---|
| Minutos parados | 0% | **0%** |
| Duração média | 11,7 min | **11:39** (de 7:28 a 15:00) |
| Acabam pelo relógio | 8% | 8% |
| Acabam por 80% do mapa | 13 de 160 | 9% |
| Fatia do vencedor no fim | | 62% |
| Primeira casa cai | | 6:42 |
| Quedas de cada herói por minuto | 0,3 | 0,37 |
| Sobra de quem chega ao fim: madeira, pedra, comida, moeda | moeda 573 | 91, 54, 111, 620 |
| Vitórias do Novato (o justo é 17%) | 13% | 16% |
| Vitórias dos outros sete | | Lenhadora 14%, Gladiador 18%, Arqueira 17%, Maga 22%, Domador 20%, Demolidor 15%, Ventania 12% |
| Por partida: aríete, ponte, estrada, banquete, evolução | 0,8, 0,2, 3 | 1, 0, 3, 3, 3 |
| Cálculo de cada passo | | 0,08 ms |

Cada herói jogou 300 vezes: a margem é de uns 4 pontos para cima ou para baixo.

## Versão 1

Feita em 26/12/2026 no commit `6417b6a`, antes de mexer em qualquer regra: 160 partidas só de bots, 6 impérios, sementes 1 a 160, 20 em cada um dos 8 mapas. Serve para comparar regras, não para prever pessoas.

| Medida | Documento | Medido aqui |
|---|---|---|
| Minutos em que menos de 1% do mapa troca de dono (após o minuto 4) | 77% | **75%** |
| Maior sequência parada | 5,4 min | 5,0 min |
| Mapa sem terreno livre | minuto 4 | 3:49 |
| Primeira luta entre impérios | 2,2 min | 1:07 |
| Duração média | 16 min | 15:35 (de 6:59 a 20:00) |
| Acabam pelo relógio | 30% | 28% |
| Trocas de líder | 3,4 | 10,0 |
| Fatia do líder no minuto 10 | 45% | 47% |
| Sobra de quem chega ao fim: madeira, pedra, comida, moeda | 1.640, 68, 814, 543 | 2.154, 82, 1.229, 1.402 |
| Quedas de cada herói por minuto | mais de 1 | 1,55 |
| Vitórias do Novato (o justo é 17%) | 31% | 30% |
| Vitórias dos outros sete | Gladiador 15%, Arqueira 13% | de 9% (Gladiador) a 22% (Arqueira) |

O diagnóstico do documento se confirma. As diferenças vêm da régua, e por isso cada comparação daqui para a frente usa só a nossa:

- **Primeira luta** aqui é o primeiro golpe entre dois impérios, mesmo que ninguém caia.
- **Trocas de líder** são vistas a cada 5 segundos, então uma disputa apertada conta várias vezes.
- **Vitória por herói** divide vitórias por partidas em que ele jogou. Cada herói jogou 120 vezes, e nessa conta a margem é de uns 7 pontos para cima ou para baixo.

## Como repetir

```bash
npm run simulate -- --matches 160 --json out/depois.json
npm run simulate -- --matches 160 --vs out/antes.json
```

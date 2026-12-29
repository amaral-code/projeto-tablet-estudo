// node letras.cjs pt|en [quadros espaçados] : camada transparente de texto do vídeo de 30 segundos
const { chromium } = require('playwright'), fs = require('fs');
const [lang, rasc] = process.argv.slice(2), Q = __dirname + '/../../out/tiktok-q', L = lang === 'pt' ? 0 : 1;
const passo = (n, a, b) => [`<i>${n}</i>${a}`, `<i>${n}</i>${b}`];
const linha = (n, a, b) => [a, b].map((x) => `<u><i>${n}</i><span>${x}</span></u>`);
const TX = [ // de, até, [pt, en]
  [0, 2.2, ['Você encarava<br><b>ISSO</b>?', 'Would you<br>fight <b>THIS</b>?']],
  [2.2, 4.1, ['O mapa inteiro:<br><b>6 reinos</b> em guerra', 'The whole map:<br><b>6 kingdoms</b> at war']],
  [4.1, 5.8, ['Você começa só<br>com <b>1 casa</b>', 'You start with<br>just <b>1 house</b>']],
  [5.8, 8.4, passo(1, 'Junte madeira<br>e <b>tome terra</b>', 'Get wood and<br><b>take land</b>')],
  [8.4, 10.6, linha(2, 'Monte seu <b>exército</b>', 'Build your <b>army</b>')],
  [10.6, 14.8, linha(3, 'Dome <b>todos</b> os bichos', 'Tame <b>every</b> beast')],
  [14.8, 18.4, linha(4, 'Fuja dos <b>desastres</b>', 'Survive <b>disasters</b>')],
  [18.4, 22, linha(5, 'Vença os <b>chefes</b>', 'Beat the <b>bosses</b>')],
  [22, 24.4, passo(6, 'Quebre a casa<br>do <b>rival</b>', 'Smash your<br><b>rival’s house</b>')],
  [24.4, 28.3, ['Tome 80% do mapa<br>e <b>VENÇA</b>', 'Take 80% of the<br>map and <b>WIN</b>']],
];
const BAIXO = [[14.8, 16.1, ['Tsunami', 'Tsunami']], [16.1, 17.3, ['Tornado', 'Tornado']], [17.3, 18.4, ['Estouro da manada', 'Stampede']],
  [18.4, 19.3, ['Colosso de Pedra', 'Stone Colossus']], [19.3, 20.2, ['Titã de Gelo', 'Ice Titan']], [20.2, 21.1, ['Rei Dragão', 'Dragon King']], [21.1, 22, ['Verme das Dunas', 'Dune Worm']]];
const BICHO = { lobo: ['Lobo', 'Wolf'], aranha: ['Aranha', 'Spider'], escorpiao: ['Escorpião', 'Scorpion'], dragao: ['Dragão', 'Dragon'], urso: ['Urso', 'Bear'], gorila: ['Gorila', 'Gorilla'], naja: ['Naja', 'Cobra'], mamute: ['Mamute', 'Mammoth'], tricera: ['Tricerátopo', 'Triceratops'], rex: ['Tiranossauro', 'T. rex'] };
const FIM = ['Segue pra ver<br>esse jogo nascer', 'Follow to watch<br>this game grow'];
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 432, height: 768 }, deviceScaleFactor: 2.5 });
  await p.goto('http://localhost:5203/politica.html').catch(() => {});
  await p.evaluate(async () => { document.head.innerHTML = `<style>@font-face{font-family:Lz;src:url(/src/ui/fonts/lalezar.woff2)}*{margin:0}html,body{background:transparent!important}body{font-family:Lz;color:#fff;text-align:center;width:432px;height:768px;overflow:hidden;position:relative}
    div{position:absolute;paint-order:stroke fill;-webkit-text-stroke:10px #1b1a2e} b{font-weight:400;color:#ffc21a} .a{left:18px;right:18px;top:92px;font-size:49px;line-height:.98;text-shadow:0 5px 0 #1b1a2e}
    .a i{font-style:normal;display:block;width:58px;height:58px;line-height:62px;margin:0 auto 6px;border-radius:50%;background:#ffc21a;border:5px solid #1b1a2e;color:#1b1a2e;font-size:42px;-webkit-text-stroke:0;text-shadow:none}
    u{text-decoration:none;font-size:38px;white-space:nowrap;display:flex;align-items:center;justify-content:center;gap:9px} u>span{display:block} .a u i{flex:none;width:46px;height:46px;line-height:50px;font-size:34px;margin:0 0 8px;border-width:4px}
    .c{left:18px;right:18px;top:560px;font-size:42px;color:#fff;text-shadow:0 4px 0 #1b1a2e} .n{font-size:23px;-webkit-text-stroke-width:6px;white-space:nowrap;transform:translate(-50%,0)} .v{inset:0;background:#14204fd0;-webkit-text-stroke:0}</style>`;
    document.body.innerHTML = ''; const f = new FontFace('Lalezar', 'url(/src/ui/fonts/lalezar.woff2)'); document.fonts.add(await f.load()); await document.fonts.load('40px Lz');
    const { brand } = await import('/src/render/art/brand.ts'); const c = document.createElement('canvas'); c.width = 1080; c.height = 700; brand(c.getContext('2d'), 540, 90, 190); window.logo = c.toDataURL(); });
  const dir = `${Q}/letras-${lang}`; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const nomes = JSON.parse(fs.readFileSync(`${Q}/z-05.json`));
  const pulo = (t, d = .2) => { const k = Math.min(1, t / d); return k < 1 ? .65 + .35 * (1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2) : 1; };
  let antes = '', ult = ''; const N = 900;
  for (let i = 0; i < N; i += rasc ? +rasc : 1) {
    const t = i / 30, h = []; const x = TX.find(([a, z]) => t >= a - 1e-6 && t < z - 1e-6); const e = (u) => (u < 1e-6 && i > 0 ? .8 : pulo(u));
    if (x) h.push(`<div class="a" style="transform:scale(${(i < 6 ? 1 : e(t - x[0])).toFixed(3)})">${x[2][L]}</div>`);
    const y = BAIXO.find(([a, z]) => t >= a - 1e-6 && t < z - 1e-6); if (y) h.push(`<div class="c" style="transform:scale(${e(t - y[0]).toFixed(3)})">${y[2][L]}</div>`);
    if (t >= 10.6 && t < 14.8 - 1e-6) { const l = nomes[Math.round((t - 10.6) * 30)] ?? []; l.forEach(([id, X, Y], k) => { const u = t - 10.9 - k * .16; if (u > 0) h.push(`<div class="n" style="left:${X.toFixed(1)}px;top:${(Y + 9).toFixed(1)}px"><p style="transform:scale(${pulo(u, .15).toFixed(3)})">${BICHO[id][L]}</p></div>`); }); }
    if (t >= 28.3) { const u = t - 28.3; h.push(`<div class="v" style="opacity:${Math.min(1, u / .25).toFixed(3)}"></div><div style="left:0;top:190px;-webkit-text-stroke:0;transform:scale(${pulo(u, .3).toFixed(3)})"><img src="LOGO" width="432"></div>`); if (u > .25) h.push(`<div class="a" style="top:470px;font-size:42px;transform:scale(${pulo(u - .25).toFixed(3)})">${FIM[L]}</div>`); }
    const html = h.join(''), f = `${dir}/${String(rasc ? i / rasc : i).padStart(4, '0')}.png`;
    if (html === antes && ult) { fs.copyFileSync(ult, f); continue; }
    await p.evaluate((s) => { document.body.innerHTML = s.replace('LOGO', window.logo); return Promise.all([...document.images].map((m) => m.decode())); }, html);
    await p.screenshot({ path: f, omitBackground: true }); antes = html; ult = f;
  }
  await b.close(); console.log(lang, 'letras prontas');
})();

// Desenha os ícones do painel. Rode só quando mudar o desenho: node tools/icones.cjs
const { chromium } = require('playwright');
const star = 'M12 2.500l2.900 6.100 6.600.8-4.900 4.600 1.300 6.600L12 17.300l-5.900 3.300 1.300-6.600L2.500 9.400l6.600-.8z';
const mark = (bars, flag, gold, pole) => `
  <g transform="translate(96 88)">
    <rect x="8" y="238" width="84" height="98" rx="16" fill="${bars}"/>
    <rect x="118" y="178" width="84" height="158" rx="16" fill="${bars}"/>
    <rect x="228" y="250" width="84" height="86" rx="16" fill="${bars}"/>
    <rect x="150" y="0" width="20" height="200" rx="10" fill="${pole}"/>
    <path d="M170 8h140l-34 50 34 50H170z" fill="${flag}"/>
    <g transform="translate(188 24) scale(2.900)"><path d="${star}" fill="${gold}"/></g>
  </g>`;
const svg = (bg, inner) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="100%" height="100%">${bg ? `<rect width="512" height="512" fill="${bg}"/>` : ''}${inner}</svg>`;
(async () => {
  const b = await chromium.launch();
  const shot = async (name, size, html) => {
    const p = await b.newPage({ viewport: { width: size, height: size } });
    await p.setContent(`<style>*{margin:0}body{width:${size}px;height:${size}px}svg{display:block}</style>${html}`);
    await p.screenshot({ path: `${__dirname}/../web/public/${name}.png`, omitBackground: true });
    await p.close();
  };
  const full = svg('#2a1636', mark('#9db2ff', '#2f5bea', '#ffc21a', '#fff8e7'));
  for (const s of [180, 192, 512]) await shot(`icone-${s}`, s, full);
  // O selo do Android usa só a forma, em branco.
  await shot('selo-96', 96, svg('', mark('#fff', '#fff', 'transparent', '#fff')));
  await b.close();
})();

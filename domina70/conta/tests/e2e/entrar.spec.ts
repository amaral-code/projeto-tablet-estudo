import { expect, test } from '@playwright/test';
import { phone, saved, shot, world } from './apoio';

const RICH = { v: 3, gold: 340, owned: ['novato-0', 'maga-0'], hero: 'maga', outfit: 0, matches: 6, wins: 2, best: 0.44, lang: 'pt' };

test('jogar sem conta: um toque, nada sai do aparelho e a pergunta não volta', async ({ browser }) => {
  const w = await world();
  const { page, calls } = await phone(browser, w);
  await expect(page.getByRole('heading', { name: 'Como você quer jogar?' })).toBeVisible();
  await shot(page, 'conta-1-porta');
  await page.getByRole('button', { name: 'Jogar sem conta' }).click();
  await expect(page.locator('.accounts')).not.toHaveClass(/on/);
  expect(calls.filter((c) => c !== 'google')).toEqual([]);
  await page.reload();
  await page.waitForSelector('.title.on');
  await page.waitForTimeout(300);
  await expect(page.locator('.accounts')).not.toHaveClass(/on/);
  await expect(page.locator('.whoami small')).toHaveText('Entrar');
  await w.stop();
});

test('e-mail: código errado explica, código certo entra, e outro aparelho recebe tudo', async ({ browser }) => {
  const w = await world();
  const { page } = await phone(browser, w, { save: RICH });
  await page.getByRole('button', { name: 'Entrar com e-mail' }).click();
  await shot(page, 'conta-2-email');
  await page.getByRole('button', { name: 'Enviar código' }).click();
  await expect(page.locator('.say-so')).toContainText('Confira o e-mail');
  await page.locator('input[type=email]').fill('Fulana@Exemplo.com');
  await page.getByRole('button', { name: 'Enviar código' }).click();
  await expect(page.getByRole('heading', { name: 'Digite o código' })).toBeVisible();
  await expect(page.locator('.why b')).toHaveText('Fulana@Exemplo.com');
  await expect(page.locator('.resend')).toBeDisabled();
  expect(w.s.mails).toHaveLength(1);
  expect(w.s.mails[0].to).toBe('fulana@exemplo.com');
  const { code } = w.s.mails[0];
  await page.locator('input.code').fill(code === '123456' ? '654321' : '123456');
  await expect(page.locator('.say-so')).toContainText('não confere');
  await shot(page, 'conta-3-codigo');
  // O sexto número já confirma.
  await page.locator('input.code').pressSequentially(code);
  await expect(page.getByRole('heading', { name: 'Sua conta' })).toBeVisible();
  await expect(page.locator('.state')).toHaveText('Progresso guardado na conta');
  await expect(page.locator('.why b')).toHaveText('fu•••@exemplo.com');
  await shot(page, 'conta-4-dentro');
  await page.getByRole('button', { name: 'Pronto' }).click();
  await expect(page.locator('.whoami small')).toHaveText('Conta ligada');
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('fulana@');

  await w.s.db.prepare('UPDATE codes SET last = 0').run();
  const other = await phone(browser, w);
  await other.page.getByRole('button', { name: 'Entrar com e-mail' }).click();
  await other.page.locator('input[type=email]').fill('fulana@exemplo.com');
  await other.page.keyboard.press('Enter');
  await expect(other.page.locator('input.code')).toBeVisible();
  await other.page.locator('input.code').fill(w.s.mails[0].code);
  await expect(other.page.getByRole('heading', { name: 'Sua conta' })).toBeVisible();
  await other.page.getByRole('button', { name: 'Pronto' }).click();
  await expect(other.page.locator('.open-shop em')).toHaveText('340');
  expect(await saved(other.page)).toMatchObject({ gold: 340, owned: ['novato-0', 'maga-0'] });
  await w.stop();
});

test('Google: entra; o que se ganha depois vai sozinho; sair devolve o aparelho ao começo', async ({ browser }) => {
  const w = await world();
  const { page, net } = await phone(browser, w, { save: RICH });
  await page.getByRole('button', { name: 'Continuar com o Google' }).click();
  await expect(page.getByText('Você entrou com o Google')).toBeVisible();
  await page.getByRole('button', { name: 'Pronto' }).click();
  // Compra na loja: some ouro e entra herói, aqui e na conta.
  const cloud = async () => JSON.parse((await w.s.db.prepare('SELECT save FROM players').first<string>('save'))!) as { gold: number };
  await page.evaluate(() => {
    const { app } = (window as any).domina;
    app.save.gold += 60;
    app.shop.onChange();
  });
  await expect.poll(async () => (await cloud()).gold, { timeout: 8000 }).toBe(400);
  net.up = false;
  await page.evaluate(() => {
    const { app } = (window as any).domina;
    app.save.gold += 5;
    app.shop.onChange();
  });
  await page.locator('.whoami').click();
  await expect(page.locator('.state')).toHaveText('Esperando a internet para guardar');
  await page.getByRole('button', { name: 'Sair da conta' }).click();
  await page.locator('.sure').click();
  await expect(page.locator('.say-so')).toContainText('Falta guardar');
  expect((await saved(page)).gold).toBe(405);
  net.up = true;
  await page.locator('.sure').click();
  await expect(page.getByRole('heading', { name: 'Como você quer jogar?' })).toBeVisible();
  expect((await saved(page)).gold).toBe(0);
  expect((await cloud()).gold).toBe(405);
  await w.stop();
});

test('online pede conta; depois de entrar segue para lá sozinho, com o nome escolhido', async ({ browser }) => {
  const w = await world();
  const { page, calls } = await phone(browser, w, { save: RICH });
  await page.locator('.my-name').fill('Capitã Bia');
  await page.getByRole('button', { name: 'Jogar sem conta' }).click();
  await expect(page.locator('.whoami b')).toHaveText('Capitã Bia');
  await page.locator('.net').dispatchEvent('click');
  await expect(page.getByRole('heading', { name: 'Entre para jogar online' })).toBeVisible();
  await shot(page, 'conta-6-online');
  // Desistir volta para o início, e o jogo contra o computador continua livre.
  await page.getByRole('button', { name: 'Agora não' }).click();
  await expect(page.locator('.netbox')).not.toHaveClass(/on/);
  await page.locator('.net').dispatchEvent('click');
  await page.getByRole('button', { name: 'Continuar com o Google' }).click();
  await expect(page.locator('.netbox.on .nick b')).toHaveText('Capitã Bia');
  // O nome não vai para a conta.
  expect(calls.length).toBeGreaterThan(0);
  expect(JSON.stringify(await w.s.db.prepare('SELECT * FROM players').all())).not.toContain('Bia');
  await w.stop();
});

test('apagar a conta some com ela no servidor e mantém o aparelho', async ({ browser }) => {
  const w = await world();
  const { page } = await phone(browser, w, { save: RICH });
  await page.getByRole('button', { name: 'Continuar com o Google' }).click();
  await page.getByRole('button', { name: 'Apagar a conta' }).click();
  await shot(page, 'conta-5-apagar');
  await page.locator('.sure').click();
  await expect(page.getByRole('heading', { name: 'Como você quer jogar?' })).toBeVisible();
  expect((await saved(page)).gold).toBe(340);
  expect(await w.s.db.prepare('SELECT count(*) AS n FROM players').first('n')).toBe(0);
  await w.stop();
});

test('servidor fora do ar: o menu abre, avisa com calma e dá para jogar', async ({ browser }) => {
  const w = await world();
  const { page, net } = await phone(browser, w, { save: RICH });
  net.up = false;
  await page.getByRole('button', { name: 'Entrar com e-mail' }).click();
  await page.locator('input[type=email]').fill('fulana@exemplo.com');
  await page.keyboard.press('Enter');
  await expect(page.locator('.say-so')).toContainText('Sem resposta da internet');
  await page.evaluate(() => window.dispatchEvent(new Event('voltar', { cancelable: true })));
  await page.getByRole('button', { name: 'Jogar sem conta' }).click();
  await page.locator('.play').dispatchEvent('click');
  await page.waitForFunction(() => (window as any).domina.app.state === 'playing');
  await w.stop();
});

for (const [name, view] of [['em pé', { width: 390, height: 844 }], ['em pé, celular pequeno', { width: 320, height: 568 }], ['deitado', { width: 844, height: 390 }], ['deitado, celular pequeno', { width: 667, height: 375 }]] as const) {
  test(`cada passo cabe na tela e tem botão do tamanho do dedo: ${name}`, async ({ browser }) => {
    const w = await world();
    const { page } = await phone(browser, w, { view });
    const fits = async (step: string) => {
      // Durante a animação de abrir, tudo ainda está menor.
      await page.evaluate(() => Promise.all(document.querySelector('.accounts .card')!.getAnimations().map((x) => x.finished.catch(() => {}))));
      const bad = await page.evaluate(() => {
        const out: string[] = [];
        const card = document.querySelector('.accounts .card')!.getBoundingClientRect();
        if (card.top < 0 || card.bottom > innerHeight || card.left < 0 || card.right > innerWidth) out.push(`cartão ${Math.round(card.top)} a ${Math.round(card.bottom)} em ${innerHeight}`);
        for (const b of document.querySelectorAll('.accounts :is(button, input)')) {
          const r = b.getBoundingClientRect();
          if (r.height < 40) out.push(`${b.className || b.textContent}: ${Math.round(r.height)} de altura`);
          if (r.left < card.left || r.right > card.right) out.push(`${b.className}: sai do cartão`);
        }
        return out;
      });
      expect(bad, step).toEqual([]);
      if (name === 'deitado') await shot(page, `conta-deitado-${step}`);
    };
    await expect(page.getByRole('button', { name: 'Continuar com o Google' })).toBeVisible();
    await fits('porta');
    await page.getByRole('button', { name: 'Entrar com e-mail' }).click();
    await fits('email');
    await page.locator('input[type=email]').fill('fulana@exemplo.com');
    await page.keyboard.press('Enter');
    await expect(page.locator('input.code')).toBeVisible();
    await fits('codigo');
    await page.locator('input.code').fill(w.s.mails[0].code);
    await expect(page.locator('.accounts .done')).toBeVisible();
    await fits('dentro');
    await page.locator('.wipe').click();
    await fits('apagar');
    await w.stop();
  });
}

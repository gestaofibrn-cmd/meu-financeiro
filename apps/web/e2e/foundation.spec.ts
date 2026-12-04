import { expect, test } from './fixtures';

test('abre o dashboard e a lista de transações', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Seu dinheiro, com clareza.' })).toBeVisible();
  await page.getByRole('button', { name: 'Transações' }).first().click();
  await expect(page.getByRole('heading', { name: 'Transações', level: 1 })).toBeVisible();
  await expect(page.getByRole('button', { name: /novo lançamento/i })).toBeVisible();
});

test('configura o proxy e mostra uma instituição sincronizada', async ({ page }) => {
  await page.addInitScript(() => {
    const originalFetch = window.fetch.bind(window);
    window.fetch = async (input, init) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      if (url.startsWith('http://localhost:8787/v1/sync')) {
        return new Response(JSON.stringify({
          fetchedAt: new Date().toISOString(),
          items: [{ id: '11111111-1111-4111-8111-111111111111', status: 'UPDATED', executionStatus: 'SUCCESS', connector: { name: 'Banco de Exemplo' } }],
          accounts: [], transactions: [], investments: [], loans: [], creditBills: [], errors: [],
        }), { status: 200, headers: { 'content-type': 'application/json' } });
      }
      return originalFetch(input, init);
    };
  });
  await page.goto('/');
  if (page.viewportSize()!.width < 700) {
    await page.getByRole('button', { name: 'Mais' }).click();
  }
  await page.getByRole('button', { name: 'Conexões' }).first().click();
  await expect(page.getByRole('heading', { name: 'Conexões', level: 1 })).toBeVisible();
  await page.getByLabel('Endereço do serviço').fill('http://localhost:8787');
  await page.getByRole('button', { name: 'Salvar configuração' }).click();
  await expect(page.getByText('Banco de Exemplo')).toBeVisible();
  await expect(page.getByText('Conectada', { exact: true })).toBeVisible();
});

test('cria uma conta e um lançamento manual', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Contas' }).first().click();
  await page.getByRole('button', { name: /adicionar conta/i }).click();
  await page.getByLabel('Nome da conta').fill('Conta principal');
  await page.getByRole('button', { name: 'Salvar conta' }).click();
  await expect(page.getByText('Conta principal')).toBeVisible();

  await page.getByRole('button', { name: 'Transações' }).first().click();
  await page.getByRole('button', { name: /novo lançamento/i }).click();
  await page.getByLabel('Valor', { exact: true }).fill('42,50');
  await page.getByLabel('Descrição').fill('Almoço');
  await page.getByRole('button', { name: 'Salvar lançamento' }).click();
  await expect(page.getByRole('button', { name: /almoço/i })).toBeVisible();
});

test('permite alternar entre o tema claro e escuro', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Alternar tema' }).click();
  await expect(page.locator('.app-shell')).toHaveClass(/theme-dark/);
});

test('publica os metadados necessários para instalar a PWA', async ({ page }) => {
  const response = await page.request.get('/manifest.webmanifest');
  expect(response.ok()).toBeTruthy();
  const manifest: { display: string; lang: string; icons: { sizes: string; src: string }[] } =
    await response.json();

  expect(manifest.display).toBe('standalone');
  expect(manifest.lang).toBe('pt-BR');
  expect(manifest.icons.map((icon) => icon.sizes)).toEqual(
    expect.arrayContaining(['192x192', '512x512']),
  );
  const touchIcon = await page.request.get('/apple-touch-icon.png');
  expect(touchIcon.status()).toBe(200);
});

test('informa quando é preciso conectar para abrir os dados da nuvem', async ({ page, context }) => {
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);

  try {
    await context.setOffline(true);
    await page.reload();
    await expect(page.getByText('Sem conexão')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Não foi possível abrir seus dados.' })).toBeVisible();
  } finally {
    await context.setOffline(false);
  }
});

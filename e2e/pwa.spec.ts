import { expect, test } from '@playwright/test';

// Issue #28: app instalável (manifesto + ícones) e funcionando sem internet, inclusive as amostras.
test.describe('app instalável e offline', () => {
  test.skip(({ isMobile }) => isMobile, 'basta no desktop: o service worker é o mesmo');

  test('tem manifesto com nome e ícones', async ({ page, request }) => {
    await page.goto('/');
    const href = await page.locator('link[rel="manifest"]').getAttribute('href');
    expect(href).toBeTruthy();
    const resposta = await request.get(`/${href?.replace('./', '')}`);
    expect(resposta.ok()).toBe(true);
    const manifesto = await resposta.json();
    expect(manifesto.name).toBe('Laboratório de Improviso');
    expect(manifesto.display).toBe('standalone');
    for (const icone of manifesto.icons as { src: string }[]) {
      expect((await request.get(`/${icone.src}`)).ok()).toBe(true);
    }
  });

  test('abre e carrega as amostras sem internet depois da primeira visita', async ({
    page,
    context,
  }) => {
    await page.goto('/');
    await page.evaluate('navigator.serviceWorker.ready.then(() => true)');
    // Na segunda carga a página já é controlada pelo service worker.
    await page.reload();
    await expect.poll(() => page.evaluate('!!navigator.serviceWorker.controller')).toBe(true);

    await context.setOffline(true);
    await page.goto('/#/base');
    await page.reload();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const ok = await page.evaluate(
      "fetch('./amostras/piano-G3.mp3').then((r) => r.ok).catch(() => false)",
    );
    expect(ok).toBe(true);
    await context.setOffline(false);
  });
});

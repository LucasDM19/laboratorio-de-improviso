import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, expect, test } from '@playwright/test';

const aqui = path.dirname(fileURLToPath(import.meta.url));
const audioLa2 = path.join(aqui, 'fixtures', 'la2-110hz.wav');
const audioLa2Zumbido = path.join(aqui, 'fixtures', 'la2-com-zumbido-60hz.wav');

async function abrirComMicrofoneFalso(arquivo: string, channel?: string) {
  return chromium.launch({
    ...(channel ? { channel } : {}),
    args: [
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream',
      `--use-file-for-fake-audio-capture=${arquivo}`,
      '--autoplay-policy=no-user-gesture-required',
    ],
  });
}

test('página do teste do microfone abre pelo menu', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('navigation').getByRole('link', { name: 'Teste do microfone' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Teste do microfone');
  await expect(page.getByRole('button', { name: 'Ligar microfone' })).toBeVisible();
});

test('reconhece um Lá2 vindo de um microfone simulado', async ({ baseURL, browserName }, info) => {
  test.skip(
    browserName !== 'chromium' || info.project.name !== 'chromium',
    'só no Chromium desktop',
  );
  // Um navegador próprio, com microfone falso tocando um arquivo WAV (Lá2 = 110 Hz).
  const navegador = await chromium.launch({
    ...(info.project.use.channel ? { channel: info.project.use.channel } : {}),
    args: [
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream',
      `--use-file-for-fake-audio-capture=${audioLa2}`,
      '--autoplay-policy=no-user-gesture-required',
    ],
  });
  try {
    const page = await navegador.newPage();
    await page.goto(`${baseURL}/#/teste-microfone`);
    await page.getByRole('button', { name: 'Ligar microfone' }).click();
    await expect(page.getByTestId('nota-atual')).toHaveText('Lá (A2)', { timeout: 10_000 });
    await expect(page.getByRole('combobox', { name: 'Entrada' })).toBeVisible();

    // No teste guiado, o Lá2 repetido vira acerto (se o alvo sorteado for Lá2) ou nota do caminho.
    await page.getByRole('button', { name: 'Começar teste' }).click();
    await expect(page.getByRole('img', { name: /^Corda \d, casa \d+$/ })).toBeVisible();
    await expect(
      page
        .getByText('Ouvi no caminho: A2')
        .or(page.getByRole('heading', { name: 'Placar parcial' })),
    ).toBeVisible({ timeout: 10_000 });
  } finally {
    await navegador.close();
  }
});

test('com zumbido de 60 Hz, o filtro deixa reconhecer o Lá2', async ({
  baseURL,
  browserName,
}, info) => {
  test.skip(
    browserName !== 'chromium' || info.project.name !== 'chromium',
    'só no Chromium desktop',
  );
  const navegador = await abrirComMicrofoneFalso(audioLa2Zumbido, info.project.use.channel);
  try {
    const page = await navegador.newPage();
    await page.goto(`${baseURL}/#/teste-microfone`);
    await page.getByRole('button', { name: 'Ligar microfone' }).click();
    await expect(page.getByRole('checkbox', { name: /Filtrar zumbido/ })).toBeChecked();
    await expect(page.getByTestId('nota-atual')).toHaveText('Lá (A2)', { timeout: 10_000 });
    await expect(page.getByRole('combobox', { name: 'Canal' })).toBeVisible();
  } finally {
    await navegador.close();
  }
});

for (const [tela, rota, botao] of [
  ['teste do microfone', '/#/teste-microfone', 'Ligar microfone'],
  ['treino do braço', '/#/treino-braco', 'Responder tocando (ligar microfone)'],
  ['jam', '/#/jam', 'Começar jam'],
] as const) {
  test(`${tela}: avisa quando o navegador não responde ao pedido de microfone`, async ({
    page,
  }) => {
    await page.addInitScript({
      content: 'navigator.mediaDevices.getUserMedia = () => new Promise(() => {});',
    });
    await page.goto(rota);
    await page.getByRole('button', { name: botao }).click();
    await expect(page.getByText('Abrindo o microfone…')).toBeVisible();
    await expect(page.getByText(/Procure o aviso de permissão/)).toBeVisible({ timeout: 6000 });
  });
}

test('explica quando a interface está ocupada e deixa tentar de novo', async ({ page }) => {
  await page.addInitScript({
    content: `navigator.mediaDevices.getUserMedia = () =>
      Promise.reject(new DOMException('Could not start audio source', 'NotReadableError'));`,
  });
  await page.goto('/#/teste-microfone');
  await page.getByRole('button', { name: 'Ligar microfone' }).click();
  await expect(page.getByRole('alert')).toContainText('ocupada');
  await expect(page.getByRole('button', { name: 'Ligar microfone' })).toBeEnabled();
});

test('a entrada escolhida no teste vale para a sessão de hoje', async ({
  baseURL,
  browserName,
}, info) => {
  test.skip(
    browserName !== 'chromium' || info.project.name !== 'chromium',
    'só no Chromium desktop',
  );
  const navegador = await abrirComMicrofoneFalso(audioLa2, info.project.use.channel);
  try {
    const page = await navegador.newPage();
    await page.goto(`${baseURL}/#/teste-microfone`);
    await page.getByRole('button', { name: 'Ligar microfone' }).click();
    await page
      .getByRole('combobox', { name: 'Entrada' })
      .selectOption({ label: 'Fake Audio Input 2' });
    await expect(page.getByTestId('nota-atual')).toHaveText('Lá (A2)', { timeout: 10_000 });

    await page.getByRole('navigation').getByRole('link', { name: 'Sessão de hoje' }).click();
    // O microfone continua aberto ao trocar de tela: a sessão já ouve, sem outro clique.
    await expect(page.getByText('Ouvindo: Fake Audio Input 2')).toBeVisible();
    await expect
      .poll(() =>
        page
          .getByRole('progressbar', { name: 'Volume da entrada' })
          .evaluate((b) => (b as unknown as { value: number }).value),
      )
      .toBeGreaterThan(0);
  } finally {
    await navegador.close();
  }
});

test('microfone lento abre uma vez só: outras telas não esperam de novo', async ({
  baseURL,
  browserName,
}, info) => {
  test.skip(
    browserName !== 'chromium' || info.project.name !== 'chromium',
    'só no Chromium desktop',
  );
  const navegador = await abrirComMicrofoneFalso(audioLa2, info.project.use.channel);
  try {
    const page = await navegador.newPage();
    // Cada abertura leva 2 s, como numa interface de áudio lenta.
    await page.addInitScript({
      content: `window.aberturas = 0;
        const original = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
        navigator.mediaDevices.getUserMedia = async (c) => {
          window.aberturas++;
          await new Promise((r) => setTimeout(r, 2000));
          return original(c);
        };`,
    });
    const aberturas = () => page.evaluate('window.aberturas');
    await page.goto(`${baseURL}/#/teste-microfone`);
    await page.getByRole('button', { name: 'Ligar microfone' }).click();
    await expect(page.getByTestId('tempo-abertura')).toContainText(
      /abrir a entrada padrão: 2\.\d s/,
      {
        timeout: 6000,
      },
    );

    const menu = page.getByRole('navigation');
    await menu.getByRole('link', { name: 'Início' }).click();
    await menu.getByRole('link', { name: 'Teste do microfone' }).click();
    await expect(page.getByTestId('nota-atual')).toBeVisible({ timeout: 1000 });
    for (const tela of ['Sessão de hoje', 'Treinar o braço']) {
      await menu.getByRole('link', { name: tela }).click();
      await expect(page.getByText(/^Ouvindo: /)).toBeVisible({ timeout: 1000 });
    }
    expect(await aberturas()).toBe(1);

    // Desligar fecha de verdade: a próxima tela não volta a ouvir sozinha.
    await page.getByRole('button', { name: 'Desligar microfone' }).click();
    await menu.getByRole('link', { name: 'Sessão de hoje' }).click();
    await expect(
      page.getByRole('button', { name: 'Responder tocando (ligar microfone)' }),
    ).toBeEnabled();
    expect(await aberturas()).toBe(1);
  } finally {
    await navegador.close();
  }
});

test('com o microfone deixado ligado, o app já abre ouvindo na próxima visita', async ({
  baseURL,
  browserName,
}, info) => {
  test.skip(
    browserName !== 'chromium' || info.project.name !== 'chromium',
    'só no Chromium desktop',
  );
  const navegador = await abrirComMicrofoneFalso(audioLa2, info.project.use.channel);
  try {
    const contexto = await navegador.newContext({ permissions: ['microphone'] });
    const page = await contexto.newPage();
    // Conta as aberturas de microfone e de contexto de áudio do app.
    await page.addInitScript({
      content: `window.aberturas = 0;
        window.semSaida = 0;
        const original = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
        navigator.mediaDevices.getUserMedia = (c) => (window.aberturas++, original(c));
        const Original = window.AudioContext;
        window.AudioContext = class extends Original {
          constructor(o) {
            super(o);
            if (o?.sinkId?.type === 'none') window.semSaida++;
          }
        };`,
    });
    const contar = () => page.evaluate('[window.aberturas, window.semSaida]');
    const menu = page.getByRole('navigation');
    await page.goto(`${baseURL}/#/teste-microfone`);
    expect(await contar()).toEqual([0, 0]); // nunca usou: não abre sozinho
    await page.getByRole('button', { name: 'Ligar microfone' }).click();
    await expect(page.getByTestId('nota-atual')).toHaveText('Lá (A2)', { timeout: 10_000 });

    // Outra visita: abre adiantado na página inicial, e a sessão já ouve, sem botão nenhum.
    await page.goto(`${baseURL}/#/`);
    await page.reload();
    await expect.poll(contar).toEqual([1, 1]);
    await menu.getByRole('link', { name: 'Sessão de hoje' }).click();
    await expect(page.getByText(/^Ouvindo: /)).toBeVisible({ timeout: 1000 });
    await menu.getByRole('link', { name: 'Teste do microfone' }).click();
    await expect(page.getByTestId('nota-atual')).toHaveText('Lá (A2)', { timeout: 10_000 });
    expect(await contar()).toEqual([1, 1]);

    // Desligado, não volta sozinho.
    await page.getByRole('button', { name: 'Desligar microfone' }).click();
    await page.reload();
    await expect(page.getByRole('button', { name: 'Ligar microfone' })).toBeEnabled();
    await page.waitForTimeout(300);
    expect(await contar()).toEqual([0, 0]);
  } finally {
    await navegador.close();
  }
});

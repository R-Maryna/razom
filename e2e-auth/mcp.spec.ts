import { randomUUID } from 'node:crypto';
import AxeBuilder from '@axe-core/playwright';
import { Client, StreamableHTTPClientTransport, UnauthorizedError, type OAuthClientProvider } from '@modelcontextprotocol/client';
import { expect, test, type Page } from '@playwright/test';
import { admin, cleanup, createEvent, createUser, sql } from '../supabase/tests/integration/helpers';
import { register } from './helpers';

const CALLBACK = 'http://127.0.0.1:4567/callback';
const email = `mcp-${randomUUID()}@example.test`;
const clientIds: string[] = [];
test.afterAll(async () => {
  sql(`delete from auth.users where email='${email}'`);
  for (const id of clientIds) await admin.auth.admin.oauth.deleteClient(id);
  await cleanup();
});

/** Застосунок ШІ: сам знаходить OAuth-сервер, реєструється й просить людину відкрити адресу. */
function aiApp(url: URL) {
  const saved: { client?: Awaited<ReturnType<OAuthClientProvider['clientInformation']>>; tokens?: Awaited<ReturnType<OAuthClientProvider['tokens']>>; verifier?: string; open?: URL } = {};
  const provider: OAuthClientProvider = {
    redirectUrl: CALLBACK,
    clientMetadata: { client_name: 'Помічник', redirect_uris: [CALLBACK], token_endpoint_auth_method: 'none', grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'] },
    clientInformation: () => saved.client,
    saveClientInformation: (info) => {
      saved.client = info;
      clientIds.push(info.client_id);
    },
    tokens: () => saved.tokens,
    saveTokens: (tokens) => void (saved.tokens = tokens),
    redirectToAuthorization: (address) => void (saved.open = address),
    saveCodeVerifier: (verifier) => void (saved.verifier = verifier),
    codeVerifier: () => saved.verifier!,
  };
  return { saved, transport: () => new StreamableHTTPClientTransport(url, { authProvider: provider }) };
}

/** Supabase веде на Site URL (localhost:3000), а тестовий сайт має інший порт: лишаємо тільки шлях. */
async function consentPath(page: Page, address: URL) {
  const response = await page.request.get(address.href, { maxRedirects: 0 });
  const target = new URL(response.headers().location!);
  expect(target.pathname).toBe('/oauth/consent');
  return target.pathname + target.search;
}

/** Відповідає на запит і повертає адресу, на яку повернувся б застосунок. */
async function answer(page: Page, button: string) {
  const back = page.waitForRequest((request) => request.url().startsWith(CALLBACK));
  await page.getByRole('button', { name: button, exact: true }).click();
  return new URL((await back).url()).searchParams;
}

test('людина підключає застосунок, він діє від її імені, відключення діє одразу', async ({ page, baseURL }) => {
  test.setTimeout(90_000);
  await page.route(`${CALLBACK}**`, (route) => route.fulfill({ body: 'ok' }));
  const word = randomUUID().slice(0, 8);
  const owner = await createUser({ name: 'Організаторка MCP' });
  const id = await createEvent(owner, { p_title: `Шахи ${word}` });
  const draft = await createEvent(owner, { p_title: `Чернетка ${word}` }, false);

  const app = aiApp(new URL('/mcp', baseURL));
  const first = app.transport();
  await expect(new Client({ name: 'e2e', version: '1' }).connect(first)).rejects.toThrow(UnauthorizedError);

  // Гість: спершу реєстрація, потім той самий запит.
  const consent = await consentPath(page, app.saved.open!);
  await page.goto(consent);
  await expect(page.getByText('Щоб підключити застосунок')).toBeVisible();
  await register(page, 'Соломія', email, consent);
  await expect(page.getByRole('heading', { name: 'Підключення застосунку' })).toBeVisible();
  await expect(page.getByText('«Помічник»')).toBeVisible();
  await expect(page.getByText(email)).toBeVisible();
  await page.setViewportSize({ width: 320, height: 720 });
  expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  const code = (await answer(page, 'Дозволити')).get('code')!;
  await first.finishAuth(code);

  const client = new Client({ name: 'e2e', version: '1' });
  await client.connect(app.transport());
  const call = async (name: string, args: Record<string, unknown>) => {
    const result = await client.callTool({ name, arguments: args });
    return { error: result.isError === true, data: result.structuredContent as Record<string, unknown>, raw: JSON.stringify(result) };
  };
  const found = await call('search_meetings', { query: word, settlement: 'Рівне' });
  expect(found.data).toMatchObject({ total: 1, meetings: [{ id, status: 'open' }] });
  expect(found.raw).not.toContain(owner.id);
  expect((await call('get_meeting', { id: draft })).error).toBe(true);

  expect((await call('join_meeting', { id })).data.done).toBe(false);
  expect((await call('my_meetings', { role: 'joined' })).data.total).toBe(0);
  expect((await call('join_meeting', { id, confirm: true })).data).toMatchObject({ done: true, meeting: { status: 'joined', participants: 2 } });
  await page.goto(`/events/${id}`);
  await expect(page.getByText('✓ Ви учасник')).toBeVisible();
  expect((await call('leave_meeting', { id, confirm: true })).data).toMatchObject({ meeting: { status: 'open', participants: 1 } });

  const date = new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10);
  const mine = { title: `Прогулянка ${word}`, description: 'Гуляємо парком разом.', category: 'walk', date, time: '18:30', place: 'Парк Шевченка', capacity: 4 };
  const created = await call('create_meeting', { ...mine, confirm: true });
  expect(created.data).toMatchObject({ done: true, meeting: { status: 'organizer', starts_at_kyiv: `${date}T18:30` } });
  const createdId = (created.data.meeting as { id: string }).id;
  // Скасування підтверджує людина у формі; застосунок без форм отримує лише посилання.
  expect((await call('cancel_meeting', { id: createdId, confirm: true })).data).toMatchObject({ done: false, meeting: { status: 'organizer' } });
  const withForms = new Client({ name: 'e2e', version: '1' }, { versionNegotiation: { mode: 'auto' }, capabilities: { elicitation: { form: {} } } });
  withForms.setRequestHandler('elicitation/create', () => Promise.resolve({ action: 'accept' as const, content: { agree: true } }));
  await withForms.connect(app.transport());
  const cancelled = await withForms.callTool({ name: 'cancel_meeting', arguments: { id: createdId } });
  expect(cancelled.structuredContent).toMatchObject({ done: true, meeting: { status: 'cancelled' } });

  await page.goto('/profile');
  // Назву задає застосунок: довга не розширює сторінку (ширина досі 320).
  await page.route('**/oauth/grants', async (route) => {
    const response = await route.fetch();
    const grants = (await response.json()) as { client: { name: string } }[];
    await route.fulfill({ response, json: grants.map((g) => ({ ...g, client: { ...g.client, name: 'Я'.repeat(240) } })) });
  }, { times: 1 });
  await page.reload();
  await page.getByRole('button', { name: /Відключити Я/ }).click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  await page.reload();
  await page.getByRole('button', { name: 'Відключити Помічник' }).click();
  await page.getByRole('button', { name: 'Так, відключити' }).click();
  await expect(page.getByText('Застосунок відключено')).toBeVisible();
  const token = app.saved.tokens!.access_token;
  const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' };
  expect((await page.request.post('/mcp', { headers, data: { jsonrpc: '2.0', id: 1, method: 'ping' } })).status()).toBe(401);

  // Відмова: застосунок дізнається про неї, доступу немає.
  const other = aiApp(new URL('/mcp', baseURL));
  await expect(new Client({ name: 'e2e', version: '1' }).connect(other.transport())).rejects.toThrow(UnauthorizedError);
  await page.goto(await consentPath(page, other.saved.open!));
  expect((await answer(page, 'Не дозволяти')).get('error')).toBe('access_denied');
});

test('чужі токени не приймаються, сторінку згоди не можна вбудувати', async ({ request }) => {
  const user = await createUser();
  const session = (await user.client.auth.getSession()).data.session!.access_token;
  for (const token of [session, 'abc', 'a.b.c']) {
    const response = await request.post('/mcp', { headers: { Authorization: `Bearer ${token}` }, data: {} });
    expect(response.status()).toBe(401);
    expect(response.headers()['www-authenticate']).toContain('/.well-known/oauth-protected-resource/mcp');
  }
  const headers = (await request.get('/oauth/consent')).headers();
  expect(headers['content-security-policy']).toContain("frame-ancestors 'none'");
  expect(headers['cache-control']).toContain('no-store');
});

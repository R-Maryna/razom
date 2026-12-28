import { execFile, execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { promisify } from 'node:util';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../../../src/types/database.generated';

export type Client = SupabaseClient<Database>;
/** Коди КАТОТТГ, які створює міграція settlements. */
export const RIVNE = 'UA56060470010041018';
export const KYIV = 'UA80000000000093317';

/** Ключі беремо з запущеного локального стека лише в пам'ять: без файлів і логів. */
function localEnv() {
  const output = execFileSync('supabase', ['status', '-o', 'env'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  const env: Record<string, string> = {};
  for (const match of output.matchAll(/^([A-Z_]+)="?(.*?)"?$/gm)) env[match[1]!] = match[2]!;
  const { API_URL: url, ANON_KEY: anonKey, SERVICE_ROLE_KEY: serviceKey } = env;
  if (!url || !anonKey || !serviceKey) throw new Error('Локальний Supabase не запущений: npm run db:start');
  if (!['127.0.0.1', 'localhost'].includes(new URL(url).hostname)) {
    throw new Error('Інтеграційні тести дозволені лише з локальною базою');
  }
  return { url, anonKey, serviceKey };
}

const env = localEnv();
const options = { auth: { persistSession: false, autoRefreshToken: false } };
export const anonClient = (): Client => createClient<Database>(env.url, env.anonKey, options);
/** Лише для підготовки та прибирання тестових даних. */
export const admin: Client = createClient<Database>(env.url, env.serviceKey, options);

const psql = ['exec', '-i', 'supabase_db_razom', 'psql', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-qtA', '-c'];
export const sql = (query: string) => execFileSync('docker', [...psql, query], { encoding: 'utf8' }).trim();
export const sqlAsync = (query: string) => promisify(execFile)('docker', [...psql, query]);

/** Транзакція від імені користувача, яку можна тримати відкритою під час гонки. */
export const asUser = (userId: string, body: string) =>
  `begin; select set_config('request.jwt.claims', '{"sub":"${userId}","role":"authenticated"}', true); set local role authenticated; ${body}; commit;`;

export async function waitForSleep() {
  for (let i = 0; i < 100; i++) {
    if (sql("select count(*) from pg_stat_activity where wait_event='PgSleep' and pid<>pg_backend_pid()") !== '0') return;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error('Паралельна транзакція не стартувала');
}

export interface TestUser {
  id: string;
  email: string;
  client: Client;
}

const created: string[] = [];

export async function createUser({ profile = true, name = 'Тест' } = {}): Promise<TestUser> {
  const email = `test-${randomUUID()}@example.test`;
  const link = await admin.auth.admin.generateLink({ type: 'magiclink', email });
  if (link.error) throw new Error(link.error.message);
  const id = link.data.user.id;
  created.push(id);
  const client = anonClient();
  const session = await client.auth.verifyOtp({ email, token: link.data.properties.email_otp, type: 'email' });
  if (session.error) throw new Error(session.error.message);
  if (profile) ok(await completeProfile(client, name));
  return { id, email, client };
}

export const completeProfile = (client: Client, name = 'Тест', version = 'v1-draft') =>
  client.rpc('complete_profile', { p_display_name: name, p_settlement_id: RIVNE, p_terms_version: version, p_privacy_version: version });

/** Прибирає тільки те, що створили тести: файли, потім акаунти (решта видаляється каскадом). */
export async function cleanup() {
  for (const id of created.splice(0)) {
    await removeUserFiles(id);
    await admin.auth.admin.deleteUser(id);
  }
}

export const userFiles = (userId: string) =>
  sql(`select name from storage.objects where bucket_id='event-covers' and name like '${userId}/%'`).split('\n').filter(Boolean);

export async function removeUserFiles(userId: string) {
  const files = userFiles(userId);
  if (files.length) ok(await admin.storage.from('event-covers').remove(files));
}

export function ok<T>(result: { data: T; error: { message: string } | null }): T {
  if (result.error) throw new Error(result.error.message);
  return result.data;
}

export const future = (days = 7) => new Date(Date.now() + days * 86_400_000).toISOString();

export const eventArgs = (overrides: Partial<Database['public']['Functions']['create_event']['Args']> = {}) => ({
  p_settlement_id: RIVNE,
  p_category_id: 'games',
  p_title: 'Тестова зустріч',
  p_description: 'Опис тестової зустрічі.',
  p_place: 'Бібліотека',
  p_starts_at: future(),
  p_capacity: 5,
  ...overrides,
});

export async function createEvent(owner: TestUser, overrides: Parameters<typeof eventArgs>[0] = {}, publish = true) {
  const id = ok(await owner.client.rpc('create_event', eventArgs(overrides))) as string;
  if (publish) ok(await owner.client.rpc('publish_event', { p_event_id: id }));
  return id;
}

export const eventRow = (id: string) =>
  JSON.parse(sql(`select coalesce((select row_to_json(e) from public.events e where id='${id}'), 'null')`)) as
    | Database['public']['Tables']['events']['Row']
    | null;

export const jpeg = (size = 64) => {
  const bytes = new Uint8Array(size);
  bytes.set([0xff, 0xd8, 0xff, 0xe0]);
  return new Blob([bytes], { type: 'image/jpeg' });
};

export const coverPath = (user: TestUser, eventId: string) => `${user.id}/${eventId}/${randomUUID()}.jpg`;
export const upload = (user: TestUser, path: string, body = jpeg(), contentType = 'image/jpeg') =>
  user.client.storage.from('event-covers').upload(path, body, { contentType, upsert: false });
export const fileExists = (path: string) => sql(`select count(*) from storage.objects where bucket_id='event-covers' and name='${path}'`) === '1';

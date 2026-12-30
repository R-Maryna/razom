// Видалення власного акаунта. Секретний ключ є лише тут, на сервері.
import { createClient } from 'npm:@supabase/supabase-js@2.121.0';

/** Наскільки свіжим має бути вхід паролем, посиланням із листа чи через Google. */
const FRESH_SECONDS = 600;
const BUCKET = 'event-covers';
const cors = {
  // Запит авторизується заголовком із токеном, не cookie.
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
};
const reply = (status: number, code: string) =>
  new Response(JSON.stringify({ code }), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

/** Новий секретний ключ; старий service_role лишається для локального стека (його припиняють у 2027). */
function secretKey(): string {
  const keys = Deno.env.get('SUPABASE_SECRET_KEYS');
  const current = keys ? (JSON.parse(keys) as Record<string, string>)['default'] : undefined;
  return current ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
}

function signedInRecently(token: string): boolean {
  // Підпис уже перевірив getUser; тут лише читаємо час входу.
  const payload = token.split('.')[1]!.replaceAll('-', '+').replaceAll('_', '/');
  const claims = JSON.parse(atob(payload)) as { amr?: { method: string; timestamp: number }[] };
  const now = Date.now() / 1000;
  return Boolean(claims.amr?.some((a) => ['password', 'otp', 'oauth', 'magiclink'].includes(a.method) && now - a.timestamp < FRESH_SECONDS));
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (request.method !== 'POST') return reply(405, 'METHOD');

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, secretKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const token = request.headers.get('Authorization')?.replace(/^Bearer /, '') ?? '';
  // Чий акаунт видаляти, визначає лише перевірений токен; тіло запиту ігнорується.
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) return reply(401, 'AUTH_REQUIRED');
  if (!signedInRecently(token)) return reply(403, 'REAUTH_REQUIRED');
  const userId = data.user.id;

  const removed = await admin.rpc('delete_account_data', { p_user: userId });
  if (removed.error) {
    return removed.error.message === 'HAS_UPCOMING_EVENTS' ? reply(409, 'HAS_UPCOMING_EVENTS') : reply(500, 'FAILED');
  }

  // Фото лежать у <user>/<event>/<file>; повторний запит добирає те, що не вдалося.
  const bucket = admin.storage.from(BUCKET);
  for (;;) {
    const folders = await bucket.list(userId, { limit: 100 });
    if (folders.error) return reply(500, 'FAILED');
    if (folders.data.length === 0) break;
    const paths: string[] = [];
    for (const folder of folders.data) {
      const files = await bucket.list(`${userId}/${folder.name}`, { limit: 100 });
      if (files.error) return reply(500, 'FAILED');
      paths.push(...files.data.map((f) => `${userId}/${folder.name}/${f.name}`));
    }
    if (paths.length === 0 || (await bucket.remove(paths)).error) return reply(500, 'FAILED');
  }

  const gone = await admin.auth.admin.deleteUser(userId);
  return gone.error ? reply(500, 'FAILED') : reply(200, 'DELETED');
});

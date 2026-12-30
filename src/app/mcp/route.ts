import { createMcpHandler } from '@modelcontextprotocol/server';
import { authenticate, challenge, type Connection } from '@/lib/mcp/auth';
import { cors } from '@/lib/mcp/cors';
import { buildServer } from '@/lib/mcp/server';

/**
 * Адреса для застосунків ШІ: https://<сайт>/mcp (docs/11-mcp.md).
 * Без сесій: кожен запит перевіряє токен і отримує новий сервер, привʼязаний до цієї людини.
 */
const handler = createMcpHandler(({ authInfo }) => buildServer(authInfo!.extra!.connection as Connection), {
  // Запити малі, а підписок на зміни немає: не тримати відкритих зʼєднань.
  maxRequestBodySize: 64 * 1024,
  maxSubscriptions: 0,
  onerror: (error) => console.error('mcp', error.message),
});

async function serve(request: Request): Promise<Response> {
  const authInfo = await authenticate(request);
  const response =
    authInfo === undefined ? new Response(null, { status: 503, headers: { 'Retry-After': '30' } })
    : authInfo === null ? challenge()
    : await handler.fetch(request, { authInfo });
  const headers = new Headers(response.headers);
  Object.entries(cors).forEach(([name, value]) => headers.set(name, value));
  headers.set('Cache-Control', 'private, no-store');
  return new Response(response.body, { status: response.status, headers });
}

export { serve as GET, serve as POST, serve as DELETE };
export const OPTIONS = () => new Response(null, { status: 204, headers: cors });

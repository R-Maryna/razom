import { cors } from '@/lib/mcp/cors';
import { siteLink } from '@/lib/mcp/auth';
import { env } from '@/lib/env';

/** Де застосунок ШІ отримує дозвіл людини (RFC 9728): OAuth-сервер — Supabase Auth. */
export function GET() {
  if (!env.supabase) return new Response(null, { status: 404 });
  return Response.json(
    {
      resource: siteLink('/mcp'),
      resource_name: 'Разом',
      authorization_servers: [`${env.supabase.url.replace(/\/$/, '')}/auth/v1`],
      bearer_methods_supported: ['header'],
    },
    { headers: cors },
  );
}
export const OPTIONS = () => new Response(null, { status: 204, headers: cors });

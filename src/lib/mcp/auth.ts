import 'server-only';
import { bearerAuthChallengeResponse, OAuthError, OAuthErrorCode, type AuthInfo } from '@modelcontextprotocol/server';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { createSupabaseAuthApi } from '@/features/auth/supabaseAuthApi';
import type { Member } from '@/features/auth/session';
import { env } from '@/lib/env';
import { siteUrl } from '@/lib/site';
import type { Database } from '@/types/database.generated';

/** Адреси лише з конфігурації: заголовку Host не довіряємо. */
export const siteLink = (path: string) => new URL(path, env.appUrl ?? siteUrl()).href;
export const METADATA_PATH = '/.well-known/oauth-protected-resource/mcp';

export interface Connection {
  /** Діє від імені людини: межі доступу задають RLS і RPC. */
  client: SupabaseClient<Database>;
  userId: string;
  /** null — профіль не завершено або умови змінилися. */
  member: () => Promise<Member | null>;
}

export const challenge = () =>
  bearerAuthChallengeResponse(new OAuthError(OAuthErrorCode.InvalidToken, 'Connect to Razom again'), {
    resourceMetadataUrl: siteLink(METADATA_PATH),
  });

const clientIdOf = (token: string): unknown =>
  (JSON.parse(Buffer.from(token.split('.')[1] ?? '', 'base64url').toString()) as { client_id?: unknown }).client_id;

/** null — токен недійсний; undefined — Supabase не відповів, тож повторний вхід не допоможе. */
export async function authenticate(request: Request): Promise<AuthInfo | null | undefined> {
  if (!env.supabase) return undefined;
  const token = /^Bearer (\S+)$/i.exec(request.headers.get('authorization') ?? '')?.[1];
  if (!token) return null;
  const client = createClient<Database>(env.supabase.url, env.supabase.publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  // Запит до Supabase, а не лише перевірка підпису: відключений застосунок втрачає доступ одразу.
  const { data, error } = await client.auth.getUser(token);
  if (error) return error.status && error.status >= 400 && error.status < 500 && error.status !== 429 ? null : undefined;
  // Лише підключені застосунки: токен сайту має ширші права, і його не видно в профілі.
  const clientId = clientIdOf(token);
  if (typeof clientId !== 'string') return null;
  const userId = data.user.id;
  const connection: Connection = {
    client,
    userId,
    async member() {
      const account = await createSupabaseAuthApi(client).loadAccount(userId);
      return account.complete && account.name ? { name: account.name, joinedIds: account.joinedIds, organizedIds: account.organizedIds } : null;
    },
  };
  return { token, clientId, scopes: [], extra: { connection } };
}

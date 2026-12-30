import type { AuthError, SupabaseClient, User } from '@supabase/supabase-js';
import { SETTLEMENT_COLUMNS, toSettlement } from '@/features/settlements/supabaseSettlementsApi';
import type { Database } from '@/types/database.generated';
import { AuthFailure, type AuthApi, type AuthUser } from './authApi';

const toUser = (user: User): AuthUser => ({
  id: user.id,
  email: user.email ?? '',
  hasPassword: Boolean(user.app_metadata.providers?.includes('email')),
});

function failure(error: AuthError): AuthFailure {
  switch (error.code) {
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit':
      return new AuthFailure('rate');
    case 'invalid_credentials':
      return new AuthFailure('credentials');
    case 'email_not_confirmed':
      return new AuthFailure('unconfirmed');
    case 'weak_password':
      return new AuthFailure('weak');
    case 'reauthentication_needed':
      return new AuthFailure('session');
    case 'same_password':
      return new AuthFailure('same');
    default:
      // Обмеження bcrypt: сервер не має окремого коду помилки.
      return new AuthFailure(error.message.includes('72 characters') ? 'long' : 'unknown');
  }
}

/** Запит прострочено, використано, вигадано або він належить іншій людині: Supabase відповідає 4xx. */
const accessFailure = (error: AuthError) =>
  error.status && error.status >= 400 && error.status < 500 && error.status !== 429 ? new AuthFailure('expired') : failure(error);

export function createSupabaseAuthApi(client: SupabaseClient<Database>): AuthApi {
  const loadPolicy = async () => {
    const { data, error } = await client.from('app_policy_versions').select('terms_version, privacy_version').single();
    if (error) throw new AuthFailure('unknown');
    return { terms: data.terms_version, privacy: data.privacy_version };
  };

  return {
    initialUser: undefined,
    onUserChange(listener) {
      // INITIAL_SESSION відновлює сесію після перезавантаження. Усередині callback не викликаємо Supabase.
      const { data } = client.auth.onAuthStateChange((_event, session) => listener(session ? toUser(session.user) : null));
      return () => data.subscription.unsubscribe();
    },
    async signUp(email) {
      // Supabase вимагає пароль уже тут. Ставимо випадковий: справжній задає власник пошти в анкеті.
      const { error } = await client.auth.signUp({ email, password: `Aa1-${crypto.randomUUID()}` });
      // Порожні identities чи «підроблений» користувач у відповіді — захист від перебору, його не тлумачимо.
      if (error?.code === 'user_already_exists' || error?.code === 'email_exists') return 'exists';
      if (error) throw failure(error);
      return 'sent';
    },
    async signIn(email, password) {
      const { data, error } = await client.auth.signInWithPassword({ email, password });
      if (error) throw failure(error);
      return toUser(data.user);
    },
    async resendConfirmation(email) {
      const { error } = await client.auth.resend({ type: 'signup', email });
      if (error) throw failure(error);
    },
    async requestPasswordReset(email) {
      const { error } = await client.auth.resetPasswordForEmail(email);
      if (error) throw failure(error);
    },
    async updatePassword(password) {
      const { error } = await client.auth.updateUser({ password });
      if (error) throw error.name === 'AuthSessionMissingError' ? new AuthFailure('session') : failure(error);
      // Хто знав старий пароль, не лишається у вашому акаунті.
      await client.auth.signOut({ scope: 'others' });
    },
    async signInWithGoogle(redirectTo) {
      const { error } = await client.auth.signInWithOAuth({ provider: 'google', options: { redirectTo } });
      if (error) throw failure(error);
    },
    async signOut() {
      // Лише цей пристрій: інші сесії людини не чіпаємо.
      const { error } = await client.auth.signOut({ scope: 'local' });
      if (error) throw failure(error);
    },
    async deleteAccount() {
      const result = await client.functions.invoke('delete-account', { method: 'POST' });
      const error = result.error as { context?: unknown } | null;
      if (!error) return;
      const response = error.context;
      const status = response instanceof Response ? response.status : 0;
      throw new AuthFailure(status === 409 ? 'upcoming' : status === 403 ? 'reauth' : 'unknown');
    },
    loadPolicy,
    async loadAccount(userId) {
      const [profile, current, policy, joined, organized] = await Promise.all([
        client.from('profiles').select(`display_name, settlement:settlements!profiles_settlement_id_fkey(${SETTLEMENT_COLUMNS})`).eq('id', userId).maybeSingle(),
        client.rpc('has_current_profile'),
        loadPolicy(),
        client.from('event_participants').select('event_id').eq('user_id', userId),
        client.from('events').select('id').eq('owner_id', userId),
      ]);
      if (profile.error || current.error || joined.error || organized.error) throw new AuthFailure('unknown');
      return {
        name: profile.data?.display_name ?? null,
        settlement: profile.data ? toSettlement(profile.data.settlement) : null,
        complete: current.data === true,
        policy,
        joinedIds: joined.data.map((r) => r.event_id),
        organizedIds: organized.data.map((r) => r.id),
      };
    },
    async saveProfile({ name, settlementId, policy }) {
      const { error } = await client.rpc('complete_profile', {
        p_display_name: name,
        p_settlement_id: settlementId,
        p_terms_version: policy.terms,
        p_privacy_version: policy.privacy,
      });
      if (error) throw new AuthFailure(error.message === 'INVALID_POLICY_VERSION' ? 'policy' : 'unknown');
    },

    async loadAccessRequest(id) {
      const { data, error } = await client.auth.oauth.getAuthorizationDetails(id);
      if (error) throw accessFailure(error);
      if (!('authorization_id' in data)) return { redirect: data.redirect_url };
      return { app: { id: data.client.id, name: data.client.name }, returnsTo: data.redirect_uri };
    },
    async answerAccessRequest(id, allow) {
      const options = { skipBrowserRedirect: true };
      const { data, error } = await (allow ? client.auth.oauth.approveAuthorization(id, options) : client.auth.oauth.denyAuthorization(id, options));
      if (error) throw accessFailure(error);
      return data.redirect_url;
    },
    async listApps() {
      const { data, error } = await client.auth.oauth.listGrants();
      // OAuth Server у Supabase вимкнено: підключених застосунків немає.
      if (error?.code === 'feature_disabled') return [];
      if (error) throw failure(error);
      return data.map((grant) => ({ id: grant.client.id, name: grant.client.name, connectedAt: grant.granted_at }));
    },
    async disconnectApp(id) {
      const { error } = await client.auth.oauth.revokeGrant({ clientId: id });
      if (error) throw failure(error);
    },
  };
}

const unavailable = () => Promise.reject(new AuthFailure('unavailable'));

/** Без налаштованого Supabase усі лишаються гостями й вхід чесно повідомляє про це. */
export const unavailableAuthApi: AuthApi = {
  initialUser: null,
  onUserChange: () => () => {},
  signUp: unavailable,
  signIn: unavailable,
  resendConfirmation: unavailable,
  requestPasswordReset: unavailable,
  updatePassword: unavailable,
  signInWithGoogle: unavailable,
  signOut: unavailable,
  deleteAccount: unavailable,
  loadPolicy: unavailable,
  loadAccount: unavailable,
  saveProfile: unavailable,
  loadAccessRequest: unavailable,
  answerAccessRequest: unavailable,
  listApps: unavailable,
  disconnectApp: unavailable,
};

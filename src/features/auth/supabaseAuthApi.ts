import type { AuthError, SupabaseClient, User } from '@supabase/supabase-js';
import type { Database } from '@/types/database.generated';
import { AuthFailure, type AuthApi, type AuthUser } from './authApi';

const toUser = (user: User): AuthUser => ({ id: user.id, email: user.email ?? '' });

function failure(error: AuthError): AuthFailure {
  if (error.code === 'over_email_send_rate_limit' || error.code === 'over_request_rate_limit') return new AuthFailure('rate');
  if (error.code === 'otp_expired') return new AuthFailure('code');
  return new AuthFailure('unknown');
}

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
    async sendCode(email, register) {
      const { error } = await client.auth.signInWithOtp({ email, options: { shouldCreateUser: register } });
      // Для входу з невідомою адресою відповідаємо так само, щоб не розкривати, чи є акаунт.
      if (error && !(!register && error.code === 'otp_disabled')) throw failure(error);
    },
    async verifyCode(email, token) {
      const { data, error } = await client.auth.verifyOtp({ email, token, type: 'email' });
      if (error) throw failure(error);
      if (!data.user) throw new AuthFailure('unknown');
      return toUser(data.user);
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
    loadPolicy,
    async loadAccount(userId) {
      const [profile, current, policy] = await Promise.all([
        client.from('profiles').select('display_name, city_id').eq('id', userId).maybeSingle(),
        client.rpc('has_current_profile'),
        loadPolicy(),
      ]);
      if (profile.error || current.error) throw new AuthFailure('unknown');
      return {
        name: profile.data?.display_name ?? null,
        cityId: profile.data?.city_id ?? null,
        complete: current.data === true,
        policy,
        // Участь і власні зустрічі читатимуться з БД разом із каталогом (етап 4).
        joinedIds: [],
        organizedIds: [],
      };
    },
    async saveProfile({ name, cityId, policy }) {
      const { error } = await client.rpc('complete_profile', {
        p_display_name: name,
        p_city_id: cityId,
        p_terms_version: policy.terms,
        p_privacy_version: policy.privacy,
      });
      if (error) throw new AuthFailure(error.message === 'INVALID_POLICY_VERSION' ? 'policy' : 'unknown');
    },
  };
}

const unavailable = () => Promise.reject(new AuthFailure('unavailable'));

/** Без налаштованого Supabase усі лишаються гостями й вхід чесно повідомляє про це. */
export const unavailableAuthApi: AuthApi = {
  initialUser: null,
  onUserChange: () => () => {},
  sendCode: unavailable,
  verifyCode: unavailable,
  signInWithGoogle: unavailable,
  signOut: unavailable,
  loadPolicy: unavailable,
  loadAccount: unavailable,
  saveProfile: unavailable,
};

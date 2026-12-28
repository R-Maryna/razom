import { Link, useLocation } from 'react-router';

export function AuthGate({ reason, returnTo }: { reason: string; returnTo: string }) {
  const location = useLocation();
  const background = (location.state as { background?: unknown } | null)?.background;
  const query = `?returnTo=${encodeURIComponent(returnTo)}`;
  const state = background ? { background } : undefined;
  return (
    <div className="auth-gate">
      <p>{reason}</p>
      <div className="stack">
        <Link className="btn" to={`/register${query}`} state={state} replace>
          Зареєструватися
        </Link>
        <Link className="btn outline" to={`/login${query}`} state={state} replace>
          Увійти
        </Link>
      </div>
    </div>
  );
}

import { useCallback } from 'react';
import { useLocation, useNavigate, useSearchParams, type Location } from 'react-router';
import { safeReturnTo } from '@/lib/returnTo';

export const useReturnTo = () => safeReturnTo(useSearchParams()[0].get('returnTo'));

/** Повертає до початкової дії. Вікно лишається вікном поверх тієї самої сторінки. */
export function useFinishAuth() {
  const navigate = useNavigate();
  const location = useLocation();
  const background = (location.state as { background?: Location } | null)?.background;
  return useCallback(
    (returnTo: string) => {
      if (background && returnTo === '/') void navigate(background, { replace: true });
      else void navigate(returnTo, { replace: true, state: background ? { background } : null });
    },
    [navigate, background],
  );
}

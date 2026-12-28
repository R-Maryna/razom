import { useCallback } from 'react';
import { useLocation, useNavigate, useSearchParams, type Location } from 'react-router';
import { safeReturnTo } from '@/lib/returnTo';

export const useReturnTo = () => safeReturnTo(useSearchParams()[0].get('returnTo'));

/** Куди повернутися до початкової дії. Вікно лишається вікном поверх тієї самої сторінки. */
export function useReturnTarget() {
  const location = useLocation();
  const background = (location.state as { background?: Location } | null)?.background;
  return useCallback(
    (returnTo: string): { to: string | Location; state: unknown } =>
      // Повертаємося на сторінку під вікном: показуємо її саму, а не вікно поверх неї ж.
      background && (returnTo === '/' || returnTo === background.pathname)
        ? { to: background, state: background.state }
        : { to: returnTo, state: background ? { background } : null },
    [background],
  );
}

export function useFinishAuth() {
  const navigate = useNavigate();
  const target = useReturnTarget();
  return useCallback(
    (returnTo: string) => {
      const { to, state } = target(returnTo);
      void navigate(to, { replace: true, state });
    },
    [navigate, target],
  );
}

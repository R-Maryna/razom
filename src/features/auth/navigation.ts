import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useRef } from 'react';
import { hardNavigate } from '@/lib/hardNavigate';
import { isFramed } from '@/lib/framed';
import { useGo, usePage } from '@/lib/navigation';
import { safeReturnTo } from '@/lib/returnTo';

export const useReturnTo = () => safeReturnTo(useSearchParams().get('returnTo'));

/** Куди повернутися до початкової дії. Якщо під вікном саме вона — закриваємо вікно. */
export function useFinishAuth() {
  const go = useGo();
  const { modalOpen, pageUrl } = usePage();
  // Повторний перехід на ту саму адресу скасовує перший запит Next, і той перезавантажує сторінку.
  const sent = useRef('');
  return useCallback(
    (returnTo: string) => {
      if (sent.current === returnTo) return;
      sent.current = returnTo;
      const under = modalOpen && (returnTo === '/' || returnTo === pageUrl.split('?')[0]);
      // Окрему «віконну» сторінку під вікном треба завантажити повністю, інакше буде вікно поверх неї ж.
      if (under && isFramed(pageUrl)) hardNavigate(pageUrl, true);
      else go(under ? pageUrl : returnTo, { replace: true });
    },
    [go, modalOpen, pageUrl],
  );
}

/** Переадресація під час показу сторінки (вже увійшли тощо). */
export function Redirect({ go }: { go: () => void }) {
  const done = useRef(false);
  useEffect(() => {
    if (done.current) return;
    done.current = true;
    go();
  }, [go]);
  return null;
}

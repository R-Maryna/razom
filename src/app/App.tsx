import { useLocation, useRoutes, type Location } from 'react-router';
import { AppLayout } from './AppLayout';
import { dialogRoutes, pageRoutes } from './pageRoutes';

/** Якщо перехід має state.background, під вікном лишається попередня сторінка. */
export function App() {
  const location = useLocation();
  const background = (location.state as { background?: Location } | null)?.background;
  const page = useRoutes(pageRoutes, background ?? location);
  const dialog = useRoutes(background ? dialogRoutes : [{ path: '*', element: null }], location);
  return <AppLayout dialog={dialog}>{page}</AppLayout>;
}

import '@/lib/env';
import '@/styles/global.css';
import '@/styles/components.css';
import '@/styles/responsive.css';
import { QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { AppErrorBoundary } from '@/app/AppErrorBoundary';
import { createQueryClient } from '@/app/queryClient';
import { routes } from '@/app/routes';

const root = document.getElementById('root');
if (!root) throw new Error('Не знайдено елемент #root');

createRoot(root).render(
  <StrictMode>
    <AppErrorBoundary>
      <QueryClientProvider client={createQueryClient()}>
        <RouterProvider router={createBrowserRouter(routes)} />
      </QueryClientProvider>
    </AppErrorBoundary>
  </StrictMode>,
);

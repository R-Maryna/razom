'use client';

import { QueryClientProvider } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { ToastProvider } from '@/components/ui/ToastProvider';
import { AuthProvider } from '@/features/auth/AuthProvider';
import { BookmarksProvider } from '@/features/bookmarks/BookmarksProvider';
import { PageProvider } from '@/lib/navigation';
import { AppLayout } from './AppLayout';
import { createQueryClient } from './queryClient';

export function Providers({ children, modal }: { children: ReactNode; modal: ReactNode }) {
  // Свій кеш на кожен запит і вкладку: дані не змішуються між людьми.
  const [queryClient] = useState(createQueryClient);
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ToastProvider>
          <BookmarksProvider>
            <PageProvider>
              <AppLayout dialog={modal}>{children}</AppLayout>
            </PageProvider>
          </BookmarksProvider>
        </ToastProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

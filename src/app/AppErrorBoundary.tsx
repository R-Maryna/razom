import { Component, type ReactNode } from 'react';
import { ErrorScreen } from '@/components/ui/ErrorScreen';

/** Останній рубіж для помилок поза маршрутами; помилки сторінок ловить errorElement роутера. */
export class AppErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override render() {
    return this.state.failed ? <ErrorScreen /> : this.props.children;
  }
}

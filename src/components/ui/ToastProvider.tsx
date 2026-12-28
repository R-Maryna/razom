import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { ToastContext } from './toast';

export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState('');
  const show = useCallback((text: string) => setMessage(text), []);

  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(() => setMessage(''), 3500);
    return () => window.clearTimeout(timer);
  }, [message]);

  return (
    <ToastContext.Provider value={show}>
      {children}
      {/* Область завжди в DOM, інакше зчитувач екрана не оголосить повідомлення. */}
      <div className="toast" role="status">
        {message}
      </div>
    </ToastContext.Provider>
  );
}

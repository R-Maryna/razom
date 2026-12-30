import { PageLink } from '@/lib/navigation';
import { keepEmail } from './emailPrefill';

/** «Увійти» та «Відновити пароль» із підставленою поштою. */
export function ExistingAccountActions({ email, query }: { email: string; query: string }) {
  return (
    <>
      <PageLink className="btn" href={`/login${query}`} replace onClick={() => keepEmail(email)}>
        Увійти
      </PageLink>
      <PageLink className="btn outline" href={`/forgot-password${query}`} replace onClick={() => keepEmail(email)}>
        Відновити пароль
      </PageLink>
    </>
  );
}

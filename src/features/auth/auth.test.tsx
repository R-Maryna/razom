import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { account, CODE, fakeAuthApi, policy } from '@/tests/fakeAuthApi';
import { renderAt } from '@/tests/render';
import { RESEND_SECONDS } from './OtpStep';

beforeEach(() => {
  window.scrollTo = vi.fn();
});
afterEach(() => {
  vi.useRealTimers();
});

const type = (label: string | RegExp, text: string) => userEvent.type(screen.getByLabelText(label), text);
const press = (name: string) => userEvent.click(screen.getByRole('button', { name }));

async function fillRegister() {
  await type('Ваше імʼя', 'Олена');
  await type('Електронна пошта', ' Olena@Example.test ');
  await userEvent.click(screen.getByLabelText(/Приймаю умови/));
  await press('Отримати код');
  return screen.findByLabelText('Код із листа (6 цифр)');
}

describe('реєстрація', () => {
  it('згода не відмічена й обовʼязкова, лист без неї не надсилається', async () => {
    const auth = fakeAuthApi();
    renderAt('/register', { auth });
    expect(screen.getByLabelText(/Приймаю умови/)).not.toBeChecked();
    await press('Отримати код');
    expect(await screen.findByText('Потрібна ваша згода')).toBeInTheDocument();
    expect(auth.sendCode).not.toHaveBeenCalled();
  });

  it('профіль зберігається лише після підтвердження коду, далі повернення до зустрічі без запису', async () => {
    const auth = fakeAuthApi();
    const router = renderAt('/register?returnTo=%2Fevents%2Fdemo-1', { auth });
    const code = await fillRegister();
    expect(auth.sendCode).toHaveBeenCalledWith('olena@example.test', true);
    expect(auth.saveProfile).not.toHaveBeenCalled();
    expect(code).toHaveFocus();

    await userEvent.type(code, '000000');
    await press('Підтвердити');
    expect(await screen.findByText(/Код неправильний або вже не дійсний/)).toBeInTheDocument();
    expect(auth.saveProfile).not.toHaveBeenCalled();

    await userEvent.clear(code);
    await userEvent.click(code);
    await userEvent.paste(' 123-456 ');
    expect(code).toHaveValue(CODE);
    await press('Підтвердити');

    expect(await screen.findByRole('button', { name: 'Підтвердити участь' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/events/demo-1');
    expect(router.state.location.search).toBe('');
    expect(auth.saveProfile).toHaveBeenCalledWith({ name: 'Олена', cityId: 'rivne', policy });
  });

  it('не перезаписує наявний профіль даними з форми', async () => {
    const auth = fakeAuthApi({ stored: account({ name: 'Марія', cityId: 'rivne', complete: true }) });
    renderAt('/register', { auth });
    await userEvent.type(await fillRegister(), CODE);
    await press('Підтвердити');
    expect(await screen.findByRole('link', { name: /Марія/ })).toBeInTheDocument();
    expect(auth.saveProfile).not.toHaveBeenCalled();
  });
});

describe('вхід і код', () => {
  it('не розкриває, чи є акаунт, і веде без профілю на його заповнення', async () => {
    const auth = fakeAuthApi();
    const router = renderAt('/login?returnTo=%2Fevents%2Fnew', { auth });
    await type('Електронна пошта', 'a@example.test');
    await press('Отримати код');
    expect(await screen.findByText(/Якщо адреса зареєстрована/)).toBeInTheDocument();
    expect(auth.sendCode).toHaveBeenCalledWith('a@example.test', false);
    await type('Код із листа (6 цифр)', CODE);
    await press('Підтвердити');
    expect(await screen.findByRole('heading', { name: 'Заповніть профіль' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/onboarding');

    await type('Ваше імʼя', 'Іван');
    await userEvent.click(screen.getByLabelText(/Приймаю умови/));
    await press('Зберегти й продовжити');
    expect(await screen.findByLabelText('Назва зустрічі')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/events/new');
  });

  it('повторне надсилання доступне після таймера; пошту можна змінити', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const auth = fakeAuthApi();
    renderAt('/login', { auth });
    await type('Електронна пошта', 'a@example.test');
    await press('Отримати код');
    const resend = await screen.findByRole('button', { name: `Надіслати ще раз через ${RESEND_SECONDS} с` });
    expect(resend).toBeDisabled();
    for (let i = 0; i < RESEND_SECONDS; i++) await act(() => vi.advanceTimersByTimeAsync(1000));
    await press('Надіслати ще раз');
    expect(await screen.findByText('Надіслали новий код.')).toBeInTheDocument();
    expect(auth.sendCode).toHaveBeenCalledTimes(2);
    await press('Змінити пошту');
    expect(screen.getByLabelText('Електронна пошта')).toBeInTheDocument();
  });

  it('зовнішній returnTo ігнорується', async () => {
    const router = renderAt('/login?returnTo=https%3A%2F%2Fevil.example', {
      auth: fakeAuthApi({ stored: account({ name: 'Оля', complete: true }) }),
    });
    await type('Електронна пошта', 'a@example.test');
    await press('Отримати код');
    await userEvent.type(await screen.findByLabelText('Код із листа (6 цифр)'), CODE);
    await press('Підтвердити');
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
  });

  it('без налаштованого Google кнопки немає', () => {
    renderAt('/login');
    expect(screen.queryByRole('button', { name: /Google/ })).not.toBeInTheDocument();
  });
});

describe('сесія', () => {
  const member = { name: 'Оля', joinedIds: [], organizedIds: [] };

  it('без профілю участь веде на заповнення', async () => {
    renderAt('/', { auth: fakeAuthApi({ signedIn: true }) });
    expect(await screen.findByRole('link', { name: 'Завершити профіль' })).toBeInTheDocument();
    const [join] = await screen.findAllByRole('link', { name: 'Приєднатися' });
    expect(join).toHaveAttribute('href', expect.stringContaining('/onboarding'));
  });

  it('оновлені умови вимагають нової згоди', async () => {
    renderAt('/onboarding', { auth: fakeAuthApi({ signedIn: true, stored: account({ name: 'Оля', cityId: 'rivne' }) }) });
    expect(await screen.findByText(/Ми оновили умови/)).toBeInTheDocument();
    expect(screen.getByLabelText('Ваше імʼя')).toHaveValue('Оля');
    expect(screen.getByLabelText(/Приймаю умови/)).not.toBeChecked();
  });

  it('email видно лише у власному профілі; вихід прибирає приватні дані', async () => {
    const auth = fakeAuthApi({ member });
    const router = renderAt('/profile', { auth });
    expect(await screen.findByText('olia@example.test')).toBeInTheDocument();
    await press('Вийти');
    expect(await screen.findByRole('link', { name: 'Увійти' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
    expect(document.body).not.toHaveTextContent('olia@example.test');
    expect(auth.signOut).toHaveBeenCalled();
  });

  it('гість не бачить профілю', () => {
    renderAt('/profile');
    expect(screen.getByText('Увійдіть, щоб переглянути свій профіль.')).toBeInTheDocument();
  });
});

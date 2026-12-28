import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PILOT } from '@/features/settlements/types';
import { AuthFailure } from './authApi';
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
  await type('Електронна пошта', ' Olena@Example.test ');
  await press('Отримати код');
  return screen.findByLabelText('Код із листа (6 цифр)');
}

/** Профіль після коду: населений пункт лише зі списку та з явним підтвердженням. */
async function fillProfile(name: string) {
  await userEvent.type(await screen.findByLabelText('Ваше імʼя'), name);
  await userEvent.click(await screen.findByRole('option', { name: /Рівне.*Рівненська/ }));
  await press('Підтвердити');
  await userEvent.click(screen.getByLabelText(/Приймаю умови/));
  await press('Зберегти й продовжити');
}

describe('реєстрація', () => {
  it('без згоди та підтвердженого населеного пункту профіль не зберігається', async () => {
    const auth = fakeAuthApi({ signedIn: true });
    renderAt('/onboarding', { auth });
    expect(await screen.findByLabelText(/Приймаю умови/)).not.toBeChecked();
    // Довільний текст без вибору зі списку нічого не підтверджує.
    await userEvent.type(screen.getByRole('combobox', { name: 'Населений пункт' }), 'Рівне');
    await press('Зберегти й продовжити');
    expect(await screen.findByText('Потрібна ваша згода')).toBeInTheDocument();
    expect(screen.getByText(/Оберіть населений пункт і натисніть/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Підтвердити' })).toBeDisabled();
    expect(auth.saveProfile).not.toHaveBeenCalled();
  });

  it('профіль зберігається за кодом населеного пункту, далі повернення до зустрічі без запису', async () => {
    const auth = fakeAuthApi();
    const router = renderAt('/register?returnTo=%2Fevents%2Fdemo-1', { auth });
    const code = await fillRegister();
    expect(auth.sendCode).toHaveBeenCalledWith('olena@example.test', true);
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
    await fillProfile('Олена');

    expect(await screen.findByRole('button', { name: 'Підтвердити участь' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/events/demo-1');
    expect(router.state.location.search).toBe('');
    expect(auth.saveProfile).toHaveBeenCalledWith({ name: 'Олена', settlementId: PILOT.id, policy });
  });

  it('після входу з прямої сторінки зустрічі не відкриває її ще й вікном', async () => {
    const auth = fakeAuthApi({ stored: account({ name: 'Марія', settlement: PILOT, complete: true }) });
    renderAt('/events/demo-1', { auth });
    await userEvent.click(await screen.findByRole('link', { name: 'Приєднатися' }));
    await type('Електронна пошта', 'm@example.test');
    await press('Отримати код');
    await userEvent.type(await screen.findByLabelText('Код із листа (6 цифр)'), CODE);
    await press('Підтвердити');
    expect(await screen.findByRole('button', { name: 'Підтвердити участь' })).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('реєстрація з прямої сторінки зустрічі не відкриває її ще й вікном', async () => {
    renderAt('/events/demo-1', { auth: fakeAuthApi() });
    await userEvent.click(await screen.findByRole('link', { name: 'Приєднатися' }));
    await userEvent.type(await fillRegister(), CODE);
    await press('Підтвердити');
    await fillProfile('Олена');
    expect(await screen.findByRole('button', { name: 'Підтвердити участь' })).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('з наявним профілем реєстрація нічого не перезаписує', async () => {
    const auth = fakeAuthApi({ stored: account({ name: 'Марія', settlement: PILOT, complete: true }) });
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
    await userEvent.click(await screen.findByRole('option', { name: /Рівне.*Рівненська/ }));
    await press('Підтвердити');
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
      auth: fakeAuthApi({ stored: account({ name: 'Оля', settlement: PILOT, complete: true }) }),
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
    renderAt('/onboarding', { auth: fakeAuthApi({ signedIn: true, stored: account({ name: 'Оля', settlement: PILOT }) }) });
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

describe('видалення акаунта', () => {
  const member = { name: 'Оля', joinedIds: [], organizedIds: [] };
  const open = async (auth = fakeAuthApi({ member })) => {
    const router = renderAt('/profile', { auth });
    await userEvent.click(await screen.findByRole('button', { name: 'Видалити акаунт' }));
    return { auth, router };
  };

  it('без нового коду нічого не видаляється; після нього — вихід на головну', async () => {
    const { auth, router } = await open();
    expect(auth.sendCode).not.toHaveBeenCalled();
    await press('Надіслати код на пошту');
    expect(auth.sendCode).toHaveBeenCalledWith('olia@example.test', false);
    await press('Видалити назавжди');
    expect(auth.deleteAccount).not.toHaveBeenCalled();
    await type('Код із листа для видалення (6 цифр)', CODE);
    await press('Видалити назавжди');
    expect(await screen.findByText('Акаунт видалено')).toBeInTheDocument();
    expect(auth.deleteAccount).toHaveBeenCalled();
    expect(auth.signOut).toHaveBeenCalled();
    expect(router.state.location.pathname).toBe('/');
  });

  it('пояснює, чому сервер відмовив; можна передумати', async () => {
    const auth = fakeAuthApi({ member });
    auth.deleteAccount.mockRejectedValueOnce(new AuthFailure('upcoming'));
    await open(auth);
    await press('Надіслати код на пошту');
    await type('Код із листа для видалення (6 цифр)', CODE);
    await press('Видалити назавжди');
    expect(await screen.findByText(/Спершу скасуйте майбутні зустрічі/)).toBeInTheDocument();
    expect(auth.signOut).not.toHaveBeenCalled();
    await press('Ні, залишити');
    expect(screen.getByRole('button', { name: 'Видалити акаунт' })).toBeInTheDocument();
  });
});

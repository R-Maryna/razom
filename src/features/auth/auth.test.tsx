import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PILOT } from '@/features/settlements/types';
import { AuthFailure } from './authApi';
import { account, fakeAuthApi, PASSWORD, policy, testUser } from '@/tests/fakeAuthApi';
import { renderAt } from '@/tests/render';
import { RESEND_SECONDS } from './CheckEmail';

beforeEach(() => {
  window.scrollTo = vi.fn();
});
afterEach(() => {
  vi.useRealTimers();
});

const type = (label: string | RegExp, text: string) => userEvent.type(screen.getByLabelText(label), text);
const press = (name: string) => userEvent.click(screen.getByRole('button', { name }));

async function signIn(email = 'a@example.test', password = PASSWORD) {
  await type('Електронна пошта', email);
  await type('Пароль', password);
  await press('Увійти');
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

  it('лише пошта; після реєстрації — лист, а не вхід', async () => {
    const auth = fakeAuthApi();
    renderAt('/register?returnTo=%2Fevents%2Fnew', { auth });
    expect(screen.queryByLabelText('Пароль')).not.toBeInTheDocument();
    await type('Електронна пошта', ' Olena@Example.test ');
    await press('Зареєструватися');
    // Нейтральний екран: не стверджуємо, що акаунт існує чи що він новий.
    expect(await screen.findByRole('heading', { name: 'Перевірте пошту' })).toBeInTheDocument();
    expect(screen.queryByText(/Ви вже зареєстровані/)).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Листа немає?' })).toBeInTheDocument();
    expect(screen.getByText('olena@example.test')).toBeInTheDocument();
    expect(auth.signUp).toHaveBeenCalledWith('olena@example.test');
  });

  it('лист можна надіслати повторно після таймера', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const auth = fakeAuthApi();
    renderAt('/register', { auth });
    await type('Електронна пошта', 'a@example.test');
    await press('Зареєструватися');
    expect(await screen.findByRole('button', { name: `Надіслати ще раз через ${RESEND_SECONDS} с` })).toBeDisabled();
    for (let i = 0; i < RESEND_SECONDS; i++) await act(() => vi.advanceTimersByTimeAsync(1000));
    await press('Надіслати лист ще раз');
    expect(auth.resendConfirmation).toHaveBeenCalledWith('a@example.test');
  });
});

describe('пошта вже зайнята', () => {
  const register = async (auth = fakeAuthApi()) => {
    renderAt('/register?returnTo=%2Fevents%2Fnew', { auth });
    await type('Електронна пошта', 'a@example.test');
    await press('Зареєструватися');
    return auth;
  };
  const exists = () => {
    const auth = fakeAuthApi();
    auth.signUp.mockResolvedValue('exists');
    return register(auth);
  };

  it('пряма відповідь провайдера: окремий екран, пошта підставляється у вхід', async () => {
    await exists();
    expect(await screen.findByRole('heading', { name: 'Ви вже зареєстровані!' })).toBeInTheDocument();
    await userEvent.click(within(screen.getByRole('main')).getByRole('link', { name: 'Увійти' }));
    await waitFor(() => expect(screen.getByLabelText('Електронна пошта')).toHaveValue('a@example.test'));
    expect(screen.getByLabelText('Пароль')).toHaveValue('');
  });

  it('пошта підставляється й у відновлення пароля', async () => {
    await exists();
    await userEvent.click(await screen.findByRole('link', { name: 'Відновити пароль' }));
    await waitFor(() => expect(screen.getByLabelText('Електронна пошта')).toHaveValue('a@example.test'));
  });

  it('інша пошта — порожня форма реєстрації', async () => {
    await exists();
    await userEvent.click(await screen.findByRole('button', { name: 'Зареєструватися з іншою поштою' }));
    expect(screen.getByLabelText('Електронна пошта')).toHaveValue('');
  });

  it('з нейтрального екрана теж можна увійти з підставленою поштою', async () => {
    await register();
    await screen.findByRole('heading', { name: 'Перевірте пошту' });
    await userEvent.click(within(screen.getByRole('main')).getByRole('link', { name: 'Увійти' }));
    await waitFor(() => expect(screen.getByLabelText('Електронна пошта')).toHaveValue('a@example.test'));
  });

  it('помилка мережі лишає форму з поштою й не говорить про акаунт', async () => {
    const auth = fakeAuthApi();
    auth.signUp.mockRejectedValueOnce(new AuthFailure('unknown'));
    await register(auth);
    expect(await screen.findByText(/Перевірте з’єднання/)).toBeInTheDocument();
    expect(screen.getByLabelText('Електронна пошта')).toHaveValue('a@example.test');
    expect(screen.queryByText(/обліковий запис\?|вже зареєстровані/)).not.toBeInTheDocument();
  });
});

describe('вхід', () => {
  it('показує пароль на вимогу; помилка не каже, чи є акаунт', async () => {
    const auth = fakeAuthApi();
    renderAt('/login', { auth });
    const password = screen.getByLabelText('Пароль');
    expect(password).toHaveAttribute('type', 'password');
    await press('Показати пароль');
    expect(password).toHaveAttribute('type', 'text');
    await signIn('a@example.test', 'short');
    expect(await screen.findByText('Не вдалося увійти. Перевірте дані та спробуйте ще раз.')).toBeInTheDocument();
    expect(auth.signIn).toHaveBeenCalledWith('a@example.test', 'short');
  });

  it('без профілю веде на його заповнення, далі повертає до дії', async () => {
    const auth = fakeAuthApi();
    const router = renderAt('/login?returnTo=%2Fevents%2Fnew', { auth });
    await signIn();
    expect(await screen.findByRole('heading', { name: 'Заповніть профіль' })).toBeInTheDocument();
    await type('Ваше імʼя', 'Іван');
    await userEvent.click(await screen.findByRole('option', { name: /Рівне.*Рівненська/ }));
    await press('Підтвердити');
    await userEvent.click(screen.getByLabelText(/Приймаю умови/));
    await press('Зберегти й продовжити');
    expect(await screen.findByLabelText('Назва зустрічі')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/events/new');
    expect(auth.saveProfile).toHaveBeenCalledWith({ name: 'Іван', settlementId: PILOT.id, policy });
  });

  it('після входу з прямої сторінки зустрічі не відкриває її ще й вікном', async () => {
    const auth = fakeAuthApi({ stored: account({ name: 'Марія', settlement: PILOT, complete: true }) });
    renderAt('/events/demo-1', { auth });
    await userEvent.click(await screen.findByRole('link', { name: 'Приєднатися' }));
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('link', { name: 'Увійти' }));
    await signIn();
    expect(await screen.findByRole('button', { name: 'Підтвердити участь' })).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('непідтверджена пошта: можна надіслати лист ще раз', async () => {
    const auth = fakeAuthApi();
    auth.signIn.mockRejectedValueOnce(new AuthFailure('unconfirmed'));
    renderAt('/login', { auth });
    await signIn();
    await userEvent.click(await screen.findByRole('button', { name: 'Надіслати лист ще раз' }));
    expect(auth.resendConfirmation).toHaveBeenCalledWith('a@example.test');
  });

  it('зовнішній returnTo ігнорується', async () => {
    const router = renderAt('/login?returnTo=https%3A%2F%2Fevil.example', {
      auth: fakeAuthApi({ stored: account({ name: 'Оля', settlement: PILOT, complete: true }) }),
    });
    await signIn();
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
  });

  it('відновлення пароля відповідає однаково для будь-якої адреси', async () => {
    const auth = fakeAuthApi();
    renderAt('/login', { auth });
    await userEvent.click(screen.getByRole('link', { name: 'Забули пароль?' }));
    await type('Електронна пошта', 'x@example.test');
    await press('Надіслати посилання');
    expect(await screen.findByText(/Якщо для цієї адреси доступне відновлення/)).toBeInTheDocument();
    expect(auth.requestPasswordReset).toHaveBeenCalledWith('x@example.test');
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

  it('без пароля нічого не видаляється; після нього — вихід на головну', async () => {
    const { auth, router } = await open();
    await press('Видалити назавжди');
    expect(auth.deleteAccount).not.toHaveBeenCalled();
    await type('Ваш пароль', 'wrong-password');
    await press('Видалити назавжди');
    expect(await screen.findByText('Пароль неправильний.')).toBeInTheDocument();
    expect(auth.deleteAccount).not.toHaveBeenCalled();
    await userEvent.clear(screen.getByLabelText('Ваш пароль'));
    await type('Ваш пароль', PASSWORD);
    await press('Видалити назавжди');
    expect(await screen.findByText('Акаунт видалено')).toBeInTheDocument();
    expect(auth.signIn).toHaveBeenLastCalledWith(testUser.email, PASSWORD);
    expect(auth.signOut).toHaveBeenCalled();
    expect(router.state.location.pathname).toBe('/');
  });

  it('пояснює, чому сервер відмовив; можна передумати', async () => {
    const auth = fakeAuthApi({ member });
    auth.deleteAccount.mockRejectedValueOnce(new AuthFailure('upcoming'));
    await open(auth);
    await type('Ваш пароль', PASSWORD);
    await press('Видалити назавжди');
    expect(await screen.findByText(/Спершу скасуйте майбутні зустрічі/)).toBeInTheDocument();
    expect(auth.signOut).not.toHaveBeenCalled();
    await press('Ні, залишити');
    expect(screen.getByRole('button', { name: 'Видалити акаунт' })).toBeInTheDocument();
  });
});

describe('пароль в анкеті після підтвердження пошти', () => {
  afterEach(() => {
    document.cookie = 'razom.setPassword=; Max-Age=0';
  });
  const fill = async () => {
    await userEvent.type(await screen.findByLabelText('Ваше імʼя'), 'Іван');
    await userEvent.click(await screen.findByRole('option', { name: /Рівне.*Рівненська/ }));
    await press('Підтвердити');
    await userEvent.click(screen.getByLabelText(/Приймаю умови/));
  };

  it('обовʼязковий, задається до збереження профілю', async () => {
    document.cookie = `razom.setPassword=${testUser.id}`;
    const auth = fakeAuthApi({ signedIn: true });
    renderAt('/onboarding', { auth });
    await fill();
    await type('Пароль', '1234567');
    await press('Зберегти й продовжити');
    expect(await screen.findByText('Щонайменше 8 символів', { selector: '.form-error' })).toBeInTheDocument();
    expect(auth.saveProfile).not.toHaveBeenCalled();
    await type('Пароль', ' ');
    await press('Зберегти й продовжити');
    await waitFor(() => expect(auth.saveProfile).toHaveBeenCalled());
    expect(auth.updatePassword).toHaveBeenCalledWith('1234567 ');
    expect(document.cookie).not.toContain('razom.setPassword');
  });

  it('без позначки (Google, повторна згода) поля немає', async () => {
    document.cookie = 'razom.setPassword=someone-else';
    renderAt('/onboarding', { auth: fakeAuthApi({ signedIn: true }) });
    expect(await screen.findByLabelText('Ваше імʼя')).toBeInTheDocument();
    expect(screen.queryByLabelText('Пароль')).not.toBeInTheDocument();
  });
});

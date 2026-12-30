import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthFailure } from '@/features/auth/authApi';
import { hardNavigate } from '@/lib/hardNavigate';
import { safeReturnTo } from '@/lib/returnTo';
import { fakeAuthApi } from '@/tests/fakeAuthApi';
import { renderAt } from '@/tests/render';

vi.mock('@/lib/hardNavigate', () => ({ hardNavigate: vi.fn() }));
const member = { name: 'Оля', joinedIds: [], organizedIds: [] };
const path = '/oauth/consent?authorization_id=abc123';
beforeEach(() => vi.mocked(hardNavigate).mockClear());

describe('згода на підключення застосунку', () => {
  it.each([
    ['Дозволити', true],
    ['Не дозволяти', false],
  ])('«%s» передає відповідь і повертає до застосунку', async (button, allow) => {
    const auth = fakeAuthApi({ member });
    renderAt(path, { auth });
    expect(await screen.findByText('«Claude»')).toBeInTheDocument();
    expect(screen.getByText('сайт claude.ai')).toBeInTheDocument();
    expect(auth.answerAccessRequest).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: button }));
    expect(auth.answerAccessRequest).toHaveBeenCalledWith('abc123', allow);
    await waitFor(() => expect(hardNavigate).toHaveBeenCalledWith('https://claude.ai/done', true));
  });

  it('гостя веде на вхід і назад до того самого запиту', async () => {
    renderAt(path);
    await screen.findByText(/Щоб підключити застосунок/);
    const hrefs = screen.getAllByRole('link', { name: 'Увійти' }).map((a) => a.getAttribute('href'));
    expect(hrefs).toContain(`/login?returnTo=${encodeURIComponent(path)}`);
    expect(safeReturnTo(path)).toBe(path);
    expect(safeReturnTo('/oauth/consent?authorization_id=a&next=//evil.example')).toBe('/');
  });

  it('пояснює, що запит прострочено', async () => {
    const auth = fakeAuthApi({ member });
    auth.loadAccessRequest.mockRejectedValue(new AuthFailure('expired'));
    renderAt(path, { auth });
    expect(await screen.findByText(/запит уже недійсний/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Дозволити' })).not.toBeInTheDocument();
  });
});

describe('підключені застосунки в профілі', () => {
  it('відключає після підтвердження', async () => {
    const auth = fakeAuthApi({ member });
    auth.listApps.mockResolvedValueOnce([{ id: 'app-1', name: 'Claude', connectedAt: '2026-12-30T10:00:00Z' }]);
    renderAt('/profile', { auth });
    await userEvent.click(await screen.findByRole('button', { name: 'Відключити Claude' }));
    expect(auth.disconnectApp).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Так, відключити' }));
    expect(auth.disconnectApp).toHaveBeenCalledWith('app-1');
    await waitFor(() => expect(screen.queryByText('Підключені застосунки')).not.toBeInTheDocument());
  });

  it('збій завантаження видно, його не сплутати з порожнім списком', async () => {
    const auth = fakeAuthApi({ member });
    auth.listApps.mockRejectedValueOnce(new AuthFailure('unknown'));
    renderAt('/profile', { auth });
    expect(await screen.findByText('Не вдалося завантажити список застосунків.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Спробувати ще раз' }));
    await waitFor(() => expect(screen.queryByText('Підключені застосунки')).not.toBeInTheDocument());
  });
});

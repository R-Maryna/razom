import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import { CoverError } from '@/lib/image';
import { CoverField } from './CoverField';

const file = new File(['x'], 'photo.jpg', { type: 'image/jpeg' });
const revoke = vi.fn();

beforeEach(() => {
  URL.createObjectURL = () => 'blob:preview';
  URL.revokeObjectURL = revoke;
});

it('показує заставку, прев’ю фото й повертає заставку після видалення', async () => {
  render(<CoverField categoryId="games" process={() => Promise.resolve(new Blob())} />);
  expect(screen.getByText('Ігри')).toBeInTheDocument();

  await userEvent.upload(screen.getByLabelText('＋ Додати фото'), file);
  expect(await screen.findByAltText('Обране фото зустрічі')).toHaveAttribute('src', 'blob:preview');

  await userEvent.click(screen.getByRole('button', { name: 'Прибрати фото' }));
  expect(screen.getByText('Ігри')).toBeInTheDocument();
  expect(revoke).toHaveBeenCalledWith('blob:preview');
});

it('пояснює, чому фото не прийнято', async () => {
  render(<CoverField categoryId="games" process={() => Promise.reject(new CoverError('Фото завелике.'))} />);
  await userEvent.upload(screen.getByLabelText('＋ Додати фото'), file);
  expect(await screen.findByRole('alert')).toHaveTextContent('Фото завелике.');
});

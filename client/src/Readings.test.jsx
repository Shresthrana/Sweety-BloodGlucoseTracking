import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import Readings from './Readings.jsx';

const page = (items = []) => ({
  items,
  page: 1,
  limit: 20,
  total: items.length,
  totalPages: items.length ? 1 : 0,
});

const response = (body, status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => body,
});

describe('reading form', () => {
  beforeEach(() => {
    localStorage.setItem('token', 'test-token');
  });

  it('shows disabled pagination controls when all readings fit on one page', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(response(page([
      { id: 1, date: '2026-12-25', slot: 'morning_fasting', value: 123 },
    ]))));
    render(<Readings onPopup={vi.fn()} />);

    expect(await screen.findByText('Page 1 of 1')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
  });

  it('creates a reading and reports success', async () => {
    const onPopup = vi.fn();
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(response(page()))
      .mockResolvedValueOnce(response({ id: 1 }, 201))
      .mockResolvedValueOnce(response(page([{ id: 1, date: '2026-12-25', slot: 'morning_fasting', value: 123 }]))));
    render(<Readings onPopup={onPopup} />);

    fireEvent.change(screen.getByLabelText('Value (mg/dl)'), { target: { value: '123' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add reading' }));

    await waitFor(() => expect(onPopup).toHaveBeenCalledWith({
      title: 'Reading added',
      message: 'Readings added successfully.',
    }));
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it('shows API errors without a success popup', async () => {
    const onPopup = vi.fn();
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(response(page()))
      .mockResolvedValueOnce(response({ error: 'Please enter a glucose value.' }, 400)));
    render(<Readings onPopup={onPopup} />);

    fireEvent.click(screen.getByRole('button', { name: 'Add reading' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Please enter a glucose value.');
    expect(onPopup).not.toHaveBeenCalled();
  });
});

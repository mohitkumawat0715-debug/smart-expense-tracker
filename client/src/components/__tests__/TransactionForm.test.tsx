import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TransactionForm } from '@/components/TransactionForm';
import type { Account, Category } from '@/types/api';

const mockAccounts: Account[] = [
  {
    id: '11111111-1111-4111-8111-111111111111',
    userId: 'user-1',
    name: 'HDFC Bank',
    type: 'BANK',
    balance: '50000.00',
    currency: 'INR',
    isActive: true,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
  },
];

const mockCategories: Category[] = [
  {
    id: '22222222-2222-4222-8222-222222222222',
    userId: null,
    name: 'Food',
    type: 'EXPENSE',
    color: '#F97316',
    icon: 'utensils',
    isDefault: true,
  },
];

describe('TransactionForm', () => {
  it('shows validation error when submitted with an empty amount', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    const onCancel = vi.fn();

    render(
      <TransactionForm
        accounts={mockAccounts}
        categories={mockCategories}
        defaultCurrency="INR"
        onSubmit={onSubmit}
        onCancel={onCancel}
      />
    );

    const descriptionInput = screen.getByLabelText(/description/i);
    await user.type(descriptionInput, 'Swiggy Lunch');

    const submitBtn = screen.getByRole('button', { name: /add transaction/i });
    await user.click(submitBtn);

    await waitFor(() => {
      expect(
        screen.getByText(/enter a valid positive amount/i)
      ).toBeInTheDocument();
    });
    expect(onSubmit).not.toHaveBeenCalled();
  });
});

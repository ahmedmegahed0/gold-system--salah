export type ExpenseCategory = 'GOLD_PURCHASE' | 'SHOP_EXPENSES' | 'SALARIES' | 'OTHERS';

export interface CreateExpenseDto {
  title: string;
  amount: number;
  category: ExpenseCategory;
}

export type UpdateExpenseDto = Partial<CreateExpenseDto>;

export interface Expense {
  id: string;
  _id?: string;
  title: string;
  amount: number;
  category: ExpenseCategory;
  actionBy: {
    id: string;
    _id?: string;
    fullName: string;
    role: string;
  };
  createdAt: string;
  updatedAt: string;
}

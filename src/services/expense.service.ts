import apiClient from '../core/apiClient';
import type { CreateExpenseDto, Expense } from '../common/types/expense.types';

function isValidExpenseId(id?: string | null): id is string {
  if (!id || typeof id !== 'string') return false;
  const trimmed = id.trim();
  return trimmed !== '' && trimmed !== 'undefined' && trimmed !== 'null';
}

function normalizeExpense(raw: Partial<Expense> & { _id?: string; id?: string }): Expense {
  const resolvedId = String(raw?._id ?? raw?.id ?? '').trim();
  const rawActionBy = raw?.actionBy as (Partial<Expense['actionBy']> & { _id?: string; id?: string }) | undefined;
  const actionById = String(rawActionBy?._id ?? rawActionBy?.id ?? '').trim();

  return {
    ...(raw as Expense),
    id: resolvedId,
    _id: resolvedId,
    actionBy: rawActionBy
      ? {
          id: actionById,
          _id: actionById || undefined,
          fullName: rawActionBy.fullName || 'غير معروف',
          role: rawActionBy.role || '',
        }
      : { id: '', fullName: 'غير معروف', role: '' },
  };
}

function extractExpenseArray(payload: unknown): Array<Partial<Expense> & { _id?: string; id?: string }> {
  if (Array.isArray(payload)) {
    return payload as Array<Partial<Expense> & { _id?: string; id?: string }>;
  }
  if (payload && typeof payload === 'object') {
    const record = payload as Record<string, unknown>;
    if (Array.isArray(record.data)) {
      return record.data as Array<Partial<Expense> & { _id?: string; id?: string }>;
    }
    if (Array.isArray(record.items)) {
      return record.items as Array<Partial<Expense> & { _id?: string; id?: string }>;
    }
    if (record.data && typeof record.data === 'object') {
      const inner = record.data as Record<string, unknown>;
      if (Array.isArray(inner.data)) {
        return inner.data as Array<Partial<Expense> & { _id?: string; id?: string }>;
      }
      if (Array.isArray(inner.items)) {
        return inner.items as Array<Partial<Expense> & { _id?: string; id?: string }>;
      }
    }
  }
  return [];
}

export class ExpenseService {
  /**
   * Logs a new petty expense or asset purchase.
   * Accessible to OWNER and EMPLOYEE.
   */
  static async createExpense(
    data: CreateExpenseDto
  ): Promise<{ success: boolean; message: string; expense: Expense }> {
    const response = await apiClient.post<{ success: boolean; message: string; expense: Expense }>(
      '/expenses',
      data
    );
    const body = response.data;
    return {
      ...body,
      expense: body?.expense ? normalizeExpense(body.expense) : body.expense,
    };
  }

  /**
   * Fetches the entire chronological paper log registry of store expenditures.
   * Requires OWNER permissions.
   */
  static async getExpenses(category?: string): Promise<{ success: boolean; data: Expense[] }> {
    const params: Record<string, string> = {};
    if (category && category !== 'ALL') params.category = category;
    const response = await apiClient.get<unknown>('/expenses', { params });
    const rawList = extractExpenseArray(response.data);
    const normalized = rawList.map(normalizeExpense);

    return {
      success:
        response.data && typeof response.data === 'object' && 'success' in response.data
          ? Boolean((response.data as { success?: boolean }).success)
          : true,
      data: normalized,
    };
  }

  /**
   * Updates an existing expense.
   * Requires OWNER permissions.
   */
  static async updateExpense(
    id: string,
    data: Partial<CreateExpenseDto>
  ): Promise<{ success: boolean; message: string; data: Expense }> {
    if (!isValidExpenseId(id)) {
      throw new Error('معرف المصروف غير صالح');
    }
    const response = await apiClient.patch<{ success: boolean; message: string; data: Expense }>(
      `/expenses/${encodeURIComponent(id.trim())}`,
      data
    );
    const body = response.data;
    return {
      ...body,
      data: body?.data ? normalizeExpense(body.data) : body.data,
    };
  }

  /**
   * Deletes an expense.
   * Requires OWNER permissions.
   */
  static async deleteExpense(id: string): Promise<{ success: boolean; message: string; id: string }> {
    if (!isValidExpenseId(id)) {
      throw new Error('معرف المصروف غير صالح');
    }
    const response = await apiClient.delete<{ success: boolean; message: string; id: string }>(
      `/expenses/${encodeURIComponent(id.trim())}`
    );
    return response.data;
  }
}

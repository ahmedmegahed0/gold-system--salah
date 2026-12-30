import apiClient from '../core/apiClient';
import type {
  DailyLedgerBook,
  DailyLedgerInflowRow,
  UpdateRemainingDto,
  CreateQuickExpenseDto,
  CreateQuickIncomeDto,
  LinkExchangeDto,
  LinkExchangeResult,
  UnlinkExchangeDto,
  UnlinkExchangeResult,
  ReceivableItem,
  ReceivablesResponse,
  ReceivableInvoiceType,
  SettleReceivableDto,
} from '../common/types/daily-ledger.types';

interface ApiEnvelope<T> {
  success?: boolean;
  message?: string;
  data?: T;
}

function unwrapEnvelope<T>(payload: ApiEnvelope<T> | T): T {
  if (payload && typeof payload === 'object' && 'data' in payload && payload.data !== undefined) {
    return payload.data;
  }
  return payload as T;
}

function normalizeBook(raw: DailyLedgerBook): DailyLedgerBook {
  const inflowRows = Array.isArray(raw.inflowRows)
    ? raw.inflowRows
        .map((row) => {
          const r = row as DailyLedgerInflowRow & { _id?: string };
          const isQuickIncome = r.source === 'QUICK_INCOME' || r.source === 'INCOME';
          const fallbackAmount = Number(r.paidAmount ?? r.totalAmount ?? r.amount ?? 0);
          return {
            ...r,
            id: String(r.id ?? r._id ?? ''),
            sourceLabel: r.sourceLabel || (isQuickIncome ? 'دخل سريع' : r.source),
            invoiceNumber: r.invoiceNumber ?? '',
            customerName: r.customerName ?? (isQuickIncome ? '' : 'عميل نقدي'),
            title: r.title ?? r.reason ?? '',
            reason: r.reason ?? r.title ?? '',
            note: r.note ?? r.remainingNote ?? '',
            amount: Number(r.amount ?? fallbackAmount),
            totalAmount: Number(r.totalAmount ?? fallbackAmount),
            paidAmount: Number(r.paidAmount ?? fallbackAmount),
            remainingAmount: Number(r.remainingAmount ?? 0),
            exchangeScrapAmount: Number(r.exchangeScrapAmount ?? 0),
            isExchange: Boolean(r.isExchange),
            items: Array.isArray(r.items) ? r.items : [],
            actionBy: r.actionBy || '-',
          };
        })
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    : [];

  const outflowRows = Array.isArray(raw.outflowRows)
    ? [...raw.outflowRows].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      )
    : [];

  return {
    date: raw.date || '',
    period: raw.period || { start: '', end: '' },
    summary: {
      totalInflowCash: Number(raw.summary?.totalInflowCash ?? 0),
      totalOutflowCash: Number(raw.summary?.totalOutflowCash ?? 0),
      totalRemainingAmount: Number(raw.summary?.totalRemainingAmount ?? 0),
      netDayCash: Number(raw.summary?.netDayCash ?? 0),
    },
    inflowRows,
    outflowRows,
  };
}

function normalizeReceivableType(rawType: unknown): ReceivableInvoiceType {
  const s = String(rawType ?? '').toUpperCase();
  if (s.includes('SCRAP')) return 'SCRAP_SALE';
  return 'BARCODE';
}

function normalizeReceivableItem(raw: Record<string, unknown>): ReceivableItem {
  const invoiceId = String(raw.invoiceId ?? raw.id ?? raw._id ?? '');
  return {
    invoiceId,
    invoiceType: normalizeReceivableType(raw.invoiceType ?? raw.type ?? raw.source),
    invoiceNumber: String(raw.invoiceNumber ?? raw.refNumber ?? '-'),
    customerName: String(
      raw.customerName ??
        (raw.customer && typeof raw.customer === 'object'
          ? (raw.customer as { fullName?: string }).fullName
          : undefined) ??
        'عميل نقدي'
    ),
    customerPhone: String(
      raw.customerPhone ??
        (raw.customer && typeof raw.customer === 'object'
          ? (raw.customer as { phoneNumber?: string }).phoneNumber
          : undefined) ??
        ''
    ),
    totalAmount: Number(raw.totalAmount ?? raw.finalPaidAmount ?? raw.totalPrice ?? 0),
    paidAmount: Number(raw.paidAmount ?? 0),
    remainingAmount: Number(raw.remainingAmount ?? 0),
    exchangeScrapAmount: Number(raw.exchangeScrapAmount ?? 0),
    remainingNote: String(raw.remainingNote ?? raw.note ?? ''),
    createdAt: raw.createdAt ? String(raw.createdAt) : undefined,
  };
}

function normalizeReceivablesResponse(raw: unknown): ReceivablesResponse {
  if (Array.isArray(raw)) {
    const items = raw.map((entry) => normalizeReceivableItem(entry as Record<string, unknown>));
    const totalRemaining = parseFloat(
      items.reduce((sum, it) => sum + Number(it.remainingAmount || 0), 0).toFixed(2)
    );
    return { totalRemaining, count: items.length, items };
  }

  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const rawList = Array.isArray(obj.items)
    ? obj.items
    : Array.isArray(obj.receivables)
      ? obj.receivables
      : Array.isArray(obj.rows)
        ? obj.rows
        : Array.isArray(obj.docs)
          ? obj.docs
          : [];

  const items = rawList.map((entry) => normalizeReceivableItem(entry as Record<string, unknown>));
  const totalFromApi = Number(obj.totalRemaining ?? obj.totalRemainingAmount ?? NaN);
  const totalRemaining = Number.isFinite(totalFromApi)
    ? totalFromApi
    : parseFloat(items.reduce((sum, it) => sum + Number(it.remainingAmount || 0), 0).toFixed(2));

  return {
    totalRemaining,
    count: Number.isFinite(Number(obj.count)) ? Number(obj.count) : items.length,
    items,
  };
}

export const DailyLedgerService = {
  getBook: async (date: string, signal?: AbortSignal): Promise<DailyLedgerBook> => {
    const response = await apiClient.get<ApiEnvelope<DailyLedgerBook> | DailyLedgerBook>(
      '/daily-ledger/book',
      {
        params: { date },
        signal,
      }
    );
    const data = unwrapEnvelope(response.data);
    return normalizeBook(data);
  },

  getReceivables: async (search?: string, signal?: AbortSignal): Promise<ReceivablesResponse> => {
    const trimmed = search?.trim();
    const response = await apiClient.get<ApiEnvelope<unknown> | unknown>(
      '/daily-ledger/receivables',
      {
        params: trimmed ? { search: trimmed } : undefined,
        signal,
      }
    );
    const data = unwrapEnvelope(response.data);
    return normalizeReceivablesResponse(data);
  },

  settleReceivable: async (payload: SettleReceivableDto): Promise<unknown> => {
    const response = await apiClient.post<ApiEnvelope<unknown> | unknown>(
      '/daily-ledger/receivables/settle',
      payload
    );
    return unwrapEnvelope(response.data);
  },

  setBarcodeRemaining: async (
    invoiceId: string,
    body: UpdateRemainingDto
  ): Promise<unknown> => {
    const response = await apiClient.patch<ApiEnvelope<unknown> | unknown>(
      `/daily-ledger/barcode-remaining/${encodeURIComponent(invoiceId)}`,
      body
    );
    return unwrapEnvelope(response.data);
  },

  setScrapRemaining: async (
    invoiceId: string,
    remainingAmount: number,
    remainingNote?: string
  ): Promise<unknown> => {
    const body: UpdateRemainingDto = {
      remainingAmount,
      remainingNote,
    };
    const response = await apiClient.patch<ApiEnvelope<unknown> | unknown>(
      `/daily-ledger/scrap-remaining/${encodeURIComponent(invoiceId)}`,
      body
    );
    return unwrapEnvelope(response.data);
  },

  addQuickIncome: async (payload: CreateQuickIncomeDto): Promise<unknown> => {
    const response = await apiClient.post<ApiEnvelope<unknown> | unknown>(
      '/daily-ledger/quick-income',
      payload
    );
    return unwrapEnvelope(response.data);
  },

  addQuickExpense: async (body: CreateQuickExpenseDto): Promise<unknown> => {
    const response = await apiClient.post<ApiEnvelope<unknown> | unknown>(
      '/daily-ledger/quick-expense',
      body
    );
    return unwrapEnvelope(response.data);
  },

  linkExchange: async (payload: LinkExchangeDto): Promise<LinkExchangeResult> => {
    const body: LinkExchangeDto = {
      ...payload,
      reverseScrapSafeOutflow: payload.reverseScrapSafeOutflow ?? true,
    };
    const response = await apiClient.post<ApiEnvelope<LinkExchangeResult> | LinkExchangeResult>(
      '/daily-ledger/link-exchange',
      body
    );
    return unwrapEnvelope(response.data);
  },

  unlinkExchange: async (payload: UnlinkExchangeDto): Promise<UnlinkExchangeResult> => {
    const body: UnlinkExchangeDto = {
      ...payload,
      reverseScrapSafeInflow: payload.reverseScrapSafeInflow ?? true,
    };
    const response = await apiClient.post<ApiEnvelope<UnlinkExchangeResult> | UnlinkExchangeResult>(
      '/daily-ledger/unlink-exchange',
      body
    );
    return unwrapEnvelope(response.data);
  },
};

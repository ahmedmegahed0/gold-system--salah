import apiClient from '../core/apiClient';
import type {
  DailyLedgerBook,
  UpdateBarcodeRemainingDto,
  CreateQuickExpenseDto,
  LinkExchangeDto,
  LinkExchangeResult,
  UnlinkExchangeDto,
  UnlinkExchangeResult,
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
    ? [...raw.inflowRows].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      )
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

  setBarcodeRemaining: async (
    invoiceId: string,
    body: UpdateBarcodeRemainingDto
  ): Promise<unknown> => {
    const response = await apiClient.patch<ApiEnvelope<unknown> | unknown>(
      `/daily-ledger/barcode-remaining/${encodeURIComponent(invoiceId)}`,
      body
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

  linkExchange: async (
    barcodeInvoiceId: string,
    scrapPurchaseIds: string[],
    reverseScrapSafeOutflow = true
  ): Promise<LinkExchangeResult> => {
    const body: LinkExchangeDto = {
      barcodeInvoiceId,
      scrapPurchaseIds,
      reverseScrapSafeOutflow,
    };
    const response = await apiClient.post<ApiEnvelope<LinkExchangeResult> | LinkExchangeResult>(
      '/daily-ledger/link-exchange',
      body
    );
    return unwrapEnvelope(response.data);
  },

  unlinkExchange: async (
    barcodeInvoiceId: string,
    reverseScrapSafeInflow = true
  ): Promise<UnlinkExchangeResult> => {
    const body: UnlinkExchangeDto = {
      barcodeInvoiceId,
      reverseScrapSafeInflow,
    };
    const response = await apiClient.post<ApiEnvelope<UnlinkExchangeResult> | UnlinkExchangeResult>(
      '/daily-ledger/unlink-exchange',
      body
    );
    return unwrapEnvelope(response.data);
  },
};

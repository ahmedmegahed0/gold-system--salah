import axios from 'axios';
import apiClient from '../core/apiClient';
import type {
  BarcodeCheckoutDto,
  UpdateBarcodeInvoiceDto,
  BarcodeInvoice,
  BarcodeInvoicesQueryParams,
  PaginatedBarcodeInvoices,
  BarcodeInvoiceSort,
  BarcodeInvoiceStatusFilter,
  PublicBarcodeInvoice,
} from '../common/types/barcode-sales.types';

function extractNumber(obj: unknown, keys: string[]): number | undefined {
  if (!obj || typeof obj !== 'object') return undefined;
  const record = obj as Record<string, unknown>;
  for (const key of keys) {
    const val = record[key];
    if (typeof val === 'number' && Number.isFinite(val)) {
      return val;
    }
    if (typeof val === 'string' && val.trim() !== '' && Number.isFinite(Number(val))) {
      return Number(val);
    }
  }
  return undefined;
}

function applyClientFallbackFilterAndSort(
  list: BarcodeInvoice[],
  status?: BarcodeInvoiceStatusFilter,
  search?: string,
  sort?: BarcodeInvoiceSort
): BarcodeInvoice[] {
  let result = list;

  if (status) {
    result = result.filter((inv) => {
      const invStatus = inv.status || 'ACTIVE';
      return status === 'ACTIVE' ? invStatus !== 'CANCELLED' : invStatus === 'CANCELLED';
    });
  }

  const trimmedSearch = search?.trim().toLowerCase();
  if (trimmedSearch) {
    result = result.filter((inv) => {
      const invoiceNumber = (inv.invoiceNumber || '').toLowerCase();
      const customer = typeof inv.customer === 'object' && inv.customer !== null ? inv.customer : null;
      const customerPhone = (customer?.phone || customer?.phoneNumber || '').toLowerCase();
      const customerName = (customer?.fullName || customer?.name || '').toLowerCase();
      return (
        invoiceNumber.includes(trimmedSearch) ||
        customerPhone.includes(trimmedSearch) ||
        customerName.includes(trimmedSearch)
      );
    });
  }

  if (sort) {
    const sorted = [...result];
    sorted.sort((a, b) => {
      switch (sort) {
        case 'createdAt':
          return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
        case '-createdAt':
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        case 'totalAmount':
          return (a.totalAmount || 0) - (b.totalAmount || 0);
        case '-totalAmount':
          return (b.totalAmount || 0) - (a.totalAmount || 0);
        default:
          return 0;
      }
    });
    result = sorted;
  }

  return result;
}

function normalizePaginatedResponse(
  rawResponse: unknown,
  query: BarcodeInvoicesQueryParams
): PaginatedBarcodeInvoices {
  const limit = Math.max(1, Number(query.limit) || 10);
  const requestedPage = Math.max(1, Number(query.page) || 1);

  const outer = (rawResponse && typeof rawResponse === 'object' ? rawResponse : {}) as Record<string, unknown>;
  const innerRaw = outer.data !== undefined ? outer.data : rawResponse;
  const inner = (innerRaw && typeof innerRaw === 'object' && !Array.isArray(innerRaw) ? innerRaw : {}) as Record<string, unknown>;

  let items: BarcodeInvoice[] = [];
  if (Array.isArray(innerRaw)) {
    items = innerRaw as BarcodeInvoice[];
  } else if (innerRaw && typeof innerRaw === 'object') {
    const candidate = inner.docs || inner.items || inner.invoices || inner.results || inner.data;
    if (Array.isArray(candidate)) {
      items = candidate as BarcodeInvoice[];
    }
  } else if (Array.isArray(rawResponse)) {
    items = rawResponse as BarcodeInvoice[];
  }

  const metaSources = [inner.meta, outer.meta, inner.pagination, outer.pagination, inner, outer];
  let total: number | undefined;
  let totalPages: number | undefined;
  let page: number | undefined;
  let responseLimit: number | undefined;

  for (const src of metaSources) {
    if (total === undefined) {
      total = extractNumber(src, ['totalDocs', 'totalItems', 'totalCount', 'total', 'count']);
    }
    if (totalPages === undefined) {
      totalPages = extractNumber(src, ['totalPages', 'pages', 'lastPage']);
    }
    if (page === undefined) {
      page = extractNumber(src, ['page', 'currentPage']);
    }
    if (responseLimit === undefined) {
      responseLimit = extractNumber(src, ['limit', 'perPage', 'pageSize']);
    }
  }

  // If the backend provided pagination metadata, trust the server batch directly
  if (total !== undefined || totalPages !== undefined) {
    const effectiveLimit = responseLimit || limit;
    const effectiveTotal = total ?? items.length;
    const computedTotalPages = Math.max(
      1,
      totalPages ?? Math.ceil(effectiveTotal / effectiveLimit)
    );
    const effectivePage = Math.min(Math.max(1, page ?? requestedPage), computedTotalPages);

    return {
      items: items.slice(0, effectiveLimit),
      total: effectiveTotal,
      page: effectivePage,
      limit: effectiveLimit,
      totalPages: computedTotalPages,
      serverPaginated: true,
    };
  }

  // Fallback when backend returns an unpaginated raw array
  const filtered = applyClientFallbackFilterAndSort(
    items,
    query.status,
    query.search,
    query.sort
  );
  const fallbackTotal = filtered.length;
  const fallbackTotalPages = Math.max(1, Math.ceil(fallbackTotal / limit));
  const safePage = Math.min(requestedPage, fallbackTotalPages);
  const start = (safePage - 1) * limit;

  return {
    items: filtered.slice(start, start + limit),
    total: fallbackTotal,
    page: safePage,
    limit,
    totalPages: fallbackTotalPages,
    serverPaginated: false,
  };
}

interface ApiEnvelope<T> {
  data?: T;
}

export const BarcodeSalesService = {
  checkoutBarcodeSale: async (data: BarcodeCheckoutDto): Promise<BarcodeInvoice> => {
    const response = await apiClient.post<ApiEnvelope<BarcodeInvoice> | BarcodeInvoice>('/barcode-sales/checkout', data);
    const body = response.data;
    return (body && typeof body === 'object' && 'data' in body && body.data ? body.data : body) as BarcodeInvoice;
  },

  getBarcodeInvoices: async (
    query: BarcodeInvoicesQueryParams = { page: 1, limit: 10 },
    signal?: AbortSignal
  ): Promise<PaginatedBarcodeInvoices> => {
    const params: Record<string, string | number> = {
      page: query.page,
      limit: query.limit,
    };

    const trimmedSearch = query.search?.trim();
    if (trimmedSearch) {
      params.search = trimmedSearch;
    }
    if (query.status) {
      params.status = query.status;
    }
    if (query.sort) {
      params.sort = query.sort;
    }

    const response = await apiClient.get<unknown>('/barcode-sales/invoices', {
      params,
      signal,
    });

    return normalizePaginatedResponse(response.data, query);
  },

  getAllBarcodeInvoices: async (): Promise<BarcodeInvoice[]> => {
    const firstBatch = await BarcodeSalesService.getBarcodeInvoices({ page: 1, limit: 50 });
    if (!firstBatch.serverPaginated || firstBatch.totalPages <= 1) {
      return firstBatch.items;
    }

    const remainingPages = Array.from(
      { length: firstBatch.totalPages - 1 },
      (_, idx) => idx + 2
    );
    const restBatches = await Promise.all(
      remainingPages.map((p) => BarcodeSalesService.getBarcodeInvoices({ page: p, limit: 50 }))
    );
    return [firstBatch.items, ...restBatches.flatMap((b) => b.items)].flat();
  },

  getBarcodeInvoiceById: async (id: string): Promise<BarcodeInvoice> => {
    const response = await apiClient.get<ApiEnvelope<BarcodeInvoice> | BarcodeInvoice>(`/barcode-sales/invoices/${id}`);
    const body = response.data;
    return (body && typeof body === 'object' && 'data' in body && body.data ? body.data : body) as BarcodeInvoice;
  },

  updateBarcodeInvoice: async (id: string, data: UpdateBarcodeInvoiceDto): Promise<BarcodeInvoice> => {
    const response = await apiClient.patch<ApiEnvelope<BarcodeInvoice> | BarcodeInvoice>(`/barcode-sales/invoices/${id}`, data);
    const body = response.data;
    return (body && typeof body === 'object' && 'data' in body && body.data ? body.data : body) as BarcodeInvoice;
  },

  cancelBarcodeInvoice: async (id: string): Promise<void> => {
    await apiClient.patch(`/barcode-sales/invoices/${id}/cancel`);
  },

  getPublicInvoiceByToken: async (
    token: string,
    signal?: AbortSignal
  ): Promise<PublicBarcodeInvoice> => {
    const baseUrl = import.meta.env.VITE_API_URL || '/api/v1';
    const response = await axios.get<ApiEnvelope<PublicBarcodeInvoice> | PublicBarcodeInvoice>(
      `${baseUrl}/barcode-sales/public/${encodeURIComponent(token)}`,
      { signal }
    );
    const body = response.data;
    return (
      body && typeof body === 'object' && 'data' in body && body.data ? body.data : body
    ) as PublicBarcodeInvoice;
  },
};

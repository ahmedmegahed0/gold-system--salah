import { useState, useCallback, useRef, useEffect } from 'react';
import axios from 'axios';
import { BarcodeSalesService } from '../services/barcode-sales.service';
import type {
  BarcodeInvoice,
  BarcodeCheckoutDto,
  UpdateBarcodeInvoiceDto,
  BarcodeInvoicesQueryParams,
  PaginatedBarcodeInvoices,
} from '../common/types/barcode-sales.types';

const CACHE_TTL_MS = 60_000;

interface CacheEntry {
  data: PaginatedBarcodeInvoices;
  cachedAt: number;
}

// Module-level query cache so navigation & mutations across pages stay consistent
const invoiceQueryCache = new Map<string, CacheEntry>();
const inFlightPrefetches = new Map<string, Promise<PaginatedBarcodeInvoices | null>>();

export function buildBarcodeInvoicesCacheKey(query: BarcodeInvoicesQueryParams): string {
  const normalized = {
    page: Math.max(1, Number(query.page) || 1),
    limit: Math.max(1, Number(query.limit) || 10),
    status: query.status || 'ACTIVE',
    sort: query.sort || '-createdAt',
    search: (query.search || '').trim().toLowerCase(),
  };
  return `barcode-invoices:status=${normalized.status}:sort=${normalized.sort}:limit=${normalized.limit}:page=${normalized.page}:search=${normalized.search}`;
}

export function clearBarcodeInvoicesCache(): void {
  invoiceQueryCache.clear();
  inFlightPrefetches.clear();
}

function getFreshCacheEntry(key: string): PaginatedBarcodeInvoices | null {
  const entry = invoiceQueryCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.cachedAt > CACHE_TTL_MS) {
    invoiceQueryCache.delete(key);
    return null;
  }
  return entry.data;
}

function isAbortError(err: unknown): boolean {
  if (axios.isCancel(err)) return true;
  if (err && typeof err === 'object') {
    const anyErr = err as { name?: string; code?: string };
    return anyErr.name === 'CanceledError' || anyErr.name === 'AbortError' || anyErr.code === 'ERR_CANCELED';
  }
  return false;
}

export const useBarcodeSales = () => {
  const [invoices, setInvoices] = useState<BarcodeInvoice[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeAbortRef = useRef<AbortController | null>(null);
  const prefetchAbortRef = useRef<AbortController | null>(null);
  const latestRequestIdRef = useRef(0);

  useEffect(() => {
    return () => {
      activeAbortRef.current?.abort();
      prefetchAbortRef.current?.abort();
    };
  }, []);

  const prefetchNextPage = useCallback((query: BarcodeInvoicesQueryParams, result: PaginatedBarcodeInvoices) => {
    if (result.page >= result.totalPages) return;

    const nextQuery: BarcodeInvoicesQueryParams = {
      ...query,
      page: result.page + 1,
    };
    const nextKey = buildBarcodeInvoicesCacheKey(nextQuery);
    if (getFreshCacheEntry(nextKey) || inFlightPrefetches.has(nextKey)) {
      return;
    }

    prefetchAbortRef.current?.abort();
    const controller = new AbortController();
    prefetchAbortRef.current = controller;

    const promise = BarcodeSalesService.getBarcodeInvoices(nextQuery, controller.signal)
      .then((nextData) => {
        if (!controller.signal.aborted) {
          invoiceQueryCache.set(nextKey, { data: nextData, cachedAt: Date.now() });
        }
        return nextData;
      })
      .catch(() => null)
      .finally(() => {
        inFlightPrefetches.delete(nextKey);
      });

    inFlightPrefetches.set(nextKey, promise);
  }, []);

  const fetchInvoices = useCallback(
    async (
      query: BarcodeInvoicesQueryParams = { page: 1, limit: 10, status: 'ACTIVE', sort: '-createdAt' },
      options?: { forceRefresh?: boolean }
    ) => {
      const key = buildBarcodeInvoicesCacheKey(query);
      const requestId = ++latestRequestIdRef.current;

      // Cancel any previous in-flight main query
      activeAbortRef.current?.abort();
      const controller = new AbortController();
      activeAbortRef.current = controller;

      if (!options?.forceRefresh) {
        const cached = getFreshCacheEntry(key);
        if (cached) {
          setInvoices(cached.items);
          setTotal(cached.total);
          setPage(cached.page);
          setLimit(cached.limit);
          setTotalPages(cached.totalPages);
          setError(null);
          setIsLoading(false);
          prefetchNextPage(query, cached);
          return cached;
        }
      }

      setIsLoading(true);
      setError(null);

      try {
        // Reuse an in-flight prefetch if it matches the exact key
        let data: PaginatedBarcodeInvoices;
        const pendingPrefetch = !options?.forceRefresh ? inFlightPrefetches.get(key) : undefined;
        const prefetchedResult = pendingPrefetch ? await pendingPrefetch : null;

        if (controller.signal.aborted || requestId !== latestRequestIdRef.current) {
          return null;
        }

        if (prefetchedResult) {
          data = prefetchedResult;
        } else {
          data = await BarcodeSalesService.getBarcodeInvoices(query, controller.signal);
        }

        if (controller.signal.aborted || requestId !== latestRequestIdRef.current) {
          return null;
        }

        invoiceQueryCache.set(key, { data, cachedAt: Date.now() });
        setInvoices(data.items);
        setTotal(data.total);
        setPage(data.page);
        setLimit(data.limit);
        setTotalPages(data.totalPages);
        setIsLoading(false);

        prefetchNextPage(query, data);
        return data;
      } catch (err: unknown) {
        if (isAbortError(err) || controller.signal.aborted || requestId !== latestRequestIdRef.current) {
          return null;
        }
        const axiosErr = err as { response?: { data?: { message?: string } }; message?: string };
        setError(axiosErr.response?.data?.message || axiosErr.message || 'فشل في جلب الفواتير');
        setIsLoading(false);
        return null;
      }
    },
    [prefetchNextPage]
  );

  const checkoutBarcodeSale = async (data: BarcodeCheckoutDto) => {
    const invoice = await BarcodeSalesService.checkoutBarcodeSale(data);
    clearBarcodeInvoicesCache();
    setInvoices((prev) => [invoice, ...prev]);
    setTotal((prev) => prev + 1);
    return invoice;
  };

  const cancelBarcodeInvoice = async (id: string) => {
    await BarcodeSalesService.cancelBarcodeInvoice(id);
    clearBarcodeInvoicesCache();
    setInvoices((prev) => prev.map((inv) => (inv._id === id ? { ...inv, status: 'CANCELLED' } : inv)));
  };

  const updateBarcodeInvoice = async (id: string, data: UpdateBarcodeInvoiceDto) => {
    const updated = await BarcodeSalesService.updateBarcodeInvoice(id, data);
    clearBarcodeInvoicesCache();
    setInvoices((prev) => prev.map((inv) => (inv._id === id ? updated : inv)));
    return updated;
  };

  const getBarcodeInvoiceById = async (id: string) => {
    return BarcodeSalesService.getBarcodeInvoiceById(id);
  };

  return {
    invoices,
    total,
    page,
    limit,
    totalPages,
    isLoading,
    error,
    fetchInvoices,
    invalidateCache: clearBarcodeInvoicesCache,
    checkoutBarcodeSale,
    cancelBarcodeInvoice,
    updateBarcodeInvoice,
    getBarcodeInvoiceById,
  };
};

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import axios from 'axios';
import {
  BookOpen,
  Calendar,
  ArrowDownLeft,
  ArrowUpRight,
  Clock,
  Wallet,
  Plus,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  X,
  User,
  Phone,
  Repeat,
  Unlink,
  StickyNote,
  Scale,
  Receipt,
  Coins,
  Barcode,
  Loader2,
  Banknote,
  Search,
  ChevronLeft,
} from 'lucide-react';
import { DailyLedgerService } from '../../services/daily-ledger.service';
import type {
  DailyLedgerBook,
  DailyLedgerInflowRow,
  DailyLedgerOutflowRow,
  ReceivableItem,
} from '../../common/types/daily-ledger.types';

const CAIRO_TZ = 'Africa/Cairo';

function getCairoTodayDateString(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: CAIRO_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const map: Record<string, string> = {};
  for (const p of parts) {
    if (p.type !== 'literal') map[p.type] = p.value;
  }
  return `${map.year}-${map.month}-${map.day}`;
}

function shiftDateString(baseDate: string, delta: { days?: number; months?: number; years?: number }): string {
  const [y, m, d] = baseDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  if (delta.days) dt.setUTCDate(dt.getUTCDate() + delta.days);
  if (delta.months) dt.setUTCMonth(dt.getUTCMonth() + delta.months);
  if (delta.years) dt.setUTCFullYear(dt.getUTCFullYear() + delta.years);
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

function formatCash(value: number | null | undefined): string {
  const num = Number(value ?? 0);
  if (!Number.isFinite(num)) return '0.00';
  return num.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatWeight(value: number | null | undefined): string {
  const num = Number(value ?? 0);
  if (!Number.isFinite(num)) return '0.000';
  return num.toFixed(3);
}

function formatCairoTime(isoString: string): string {
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '---';
  return new Intl.DateTimeFormat('ar-EG', {
    timeZone: CAIRO_TZ,
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(d);
}

function extractErrorMessage(err: unknown, fallback: string): string {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as { message?: string | string[] } | undefined;
    if (Array.isArray(data?.message)) return data.message.join(' • ');
    if (typeof data?.message === 'string' && data.message.trim()) return data.message;
    if (err.message) return err.message;
  }
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

const ModalShell: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  title: string;
  maxWidthClass?: string;
  children: React.ReactNode;
}> = ({ isOpen, onClose, title, maxWidthClass = 'max-w-lg', children }) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" dir="rtl">
      <div
        className="absolute inset-0 bg-charcoal/50 backdrop-blur-sm"
        onClick={onClose}
      />
      <div className={`relative w-full ${maxWidthClass} bg-white rounded-2xl shadow-2xl border border-gray-100 overflow-hidden flex flex-col max-h-[90vh]`}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 bg-gray-50/60 shrink-0">
          <h3 className="text-lg font-bold text-charcoal">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-gray-400 hover:text-charcoal hover:bg-gray-100 transition-colors cursor-pointer"
            aria-label="إغلاق"
          >
            <X size={20} />
          </button>
        </div>
        <div className="p-6 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
};

const SOURCE_BADGE_MAP: Record<
  DailyLedgerInflowRow['source'],
  { className: string; icon: React.FC<{ size?: number; className?: string }> }
> = {
  BARCODE_SALE: {
    className: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    icon: Barcode,
  },
  SCRAP_SALE: {
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    icon: Scale,
  },
  BULLION_SALE: {
    className: 'bg-amber-50 text-amber-800 border-amber-200',
    icon: Coins,
  },
  INCOME: {
    className: 'bg-teal-50 text-teal-700 border-teal-200',
    icon: Banknote,
  },
  QUICK_INCOME: {
    className: 'bg-teal-50 text-teal-700 border-teal-200',
    icon: Banknote,
  },
};

export const DailyLedgerPage: React.FC = () => {
  const cairoToday = useMemo(() => getCairoTodayDateString(), []);
  const [selectedDate, setSelectedDate] = useState<string>(cairoToday);
  const [book, setBook] = useState<DailyLedgerBook | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Modal states
  const [remainingTarget, setRemainingTarget] = useState<DailyLedgerInflowRow | null>(null);
  const [remainingAmountInput, setRemainingAmountInput] = useState<string>('');
  const [remainingNoteInput, setRemainingNoteInput] = useState<string>('');
  const [remainingError, setRemainingError] = useState<string | null>(null);
  const [isSavingRemaining, setIsSavingRemaining] = useState<boolean>(false);

  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState<boolean>(false);
  const [expenseTitle, setExpenseTitle] = useState<string>('');
  const [expenseAmount, setExpenseAmount] = useState<string>('');
  const [expenseError, setExpenseError] = useState<string | null>(null);
  const [isSavingExpense, setIsSavingExpense] = useState<boolean>(false);

  const [isIncomeModalOpen, setIsIncomeModalOpen] = useState<boolean>(false);
  const [incomeTitle, setIncomeTitle] = useState<string>('');
  const [incomeAmount, setIncomeAmount] = useState<string>('');
  const [incomeNote, setIncomeNote] = useState<string>('');
  const [incomeError, setIncomeError] = useState<string | null>(null);
  const [isSavingIncome, setIsSavingIncome] = useState<boolean>(false);

  const [exchangeInvoice, setExchangeInvoice] = useState<DailyLedgerInflowRow | null>(null);
  const [selectedPurchaseIds, setSelectedPurchaseIds] = useState<string[]>([]);
  const [exchangeError, setExchangeError] = useState<string | null>(null);
  const [isLinkingExchange, setIsLinkingExchange] = useState<boolean>(false);

  const [unlinkTarget, setUnlinkTarget] = useState<{
    invoiceId: string;
    invoiceSource: 'BARCODE_SALE' | 'SCRAP_SALE';
    invoiceNumber: string;
    scrapAmount: number;
  } | null>(null);
  const [reverseScrapSafeInflow, setReverseScrapSafeInflow] = useState<boolean>(true);
  const [unlinkError, setUnlinkError] = useState<string | null>(null);
  const [isUnlinkingExchange, setIsUnlinkingExchange] = useState<boolean>(false);

  // Cumulative Receivables state + modal
  const [receivablesTotal, setReceivablesTotal] = useState<number>(0);
  const [isReceivablesLoading, setIsReceivablesLoading] = useState<boolean>(false);
  const [isReceivablesModalOpen, setIsReceivablesModalOpen] = useState<boolean>(false);
  const [receivablesSearch, setReceivablesSearch] = useState<string>('');
  const [receivablesList, setReceivablesList] = useState<ReceivableItem[]>([]);
  const [receivablesError, setReceivablesError] = useState<string | null>(null);
  const [activeSettleKey, setActiveSettleKey] = useState<string | null>(null);
  const [settleAmountInput, setSettleAmountInput] = useState<string>('');
  const [settleNoteInput, setSettleNoteInput] = useState<string>('');
  const [settleError, setSettleError] = useState<string | null>(null);
  const [isSettling, setIsSettling] = useState<boolean>(false);

  const abortRef = useRef<AbortController | null>(null);
  const receivablesAbortRef = useRef<AbortController | null>(null);

  const showToast = useCallback((type: 'success' | 'error', text: string) => {
    setToast({ type, text });
    window.setTimeout(() => {
      setToast((curr) => (curr?.text === text ? null : curr));
    }, 4000);
  }, []);

  const fetchReceivablesSummary = useCallback(async () => {
    try {
      const res = await DailyLedgerService.getReceivables();
      setReceivablesTotal(Number(res.totalRemaining ?? 0));
    } catch {
      // Keep previous total silently if summary refresh fails
    }
  }, []);

  const fetchReceivablesList = useCallback(async (searchQuery?: string) => {
    receivablesAbortRef.current?.abort();
    const controller = new AbortController();
    receivablesAbortRef.current = controller;

    setIsReceivablesLoading(true);
    setReceivablesError(null);

    try {
      const res = await DailyLedgerService.getReceivables(searchQuery, controller.signal);
      if (controller.signal.aborted) return;
      setReceivablesList(res.items);
      if (!searchQuery?.trim()) {
        setReceivablesTotal(Number(res.totalRemaining ?? 0));
      }
    } catch (err: unknown) {
      if (axios.isCancel(err) || controller.signal.aborted) return;
      setReceivablesError(extractErrorMessage(err, 'تعذر جلب قائمة العملاء المدينين'));
    } finally {
      if (!controller.signal.aborted) {
        setIsReceivablesLoading(false);
      }
    }
  }, []);

  const fetchBook = useCallback(async (dateToLoad: string) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsLoading(true);
    setError(null);

    try {
      const data = await DailyLedgerService.getBook(dateToLoad, controller.signal);
      if (controller.signal.aborted) return;
      setBook(data);
    } catch (err: unknown) {
      if (axios.isCancel(err) || controller.signal.aborted) return;
      setError(extractErrorMessage(err, 'فشل في جلب دفتر اليومية'));
    } finally {
      if (!controller.signal.aborted) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => {
      void fetchBook(selectedDate);
    }, 0);
    return () => {
      window.clearTimeout(t);
      abortRef.current?.abort();
    };
  }, [selectedDate, fetchBook]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      void fetchReceivablesSummary();
    }, 0);
    return () => window.clearTimeout(t);
  }, [fetchReceivablesSummary]);

  useEffect(() => {
    if (!isReceivablesModalOpen) return;
    const t = window.setTimeout(() => {
      void fetchReceivablesList(receivablesSearch);
    }, 250);
    return () => {
      window.clearTimeout(t);
      receivablesAbortRef.current?.abort();
    };
  }, [isReceivablesModalOpen, receivablesSearch, fetchReceivablesList]);

  const quickPresets = useMemo(
    () => [
      { label: 'اليوم', date: cairoToday },
      { label: 'أمس', date: shiftDateString(cairoToday, { days: -1 }) },
      { label: 'أسبوع', date: shiftDateString(cairoToday, { days: -7 }) },
      { label: 'شهر', date: shiftDateString(cairoToday, { months: -1 }) },
      { label: 'سنة', date: shiftDateString(cairoToday, { years: -1 }) },
    ],
    [cairoToday]
  );

  // Unlinked scrap purchases available in current day's book
  const availableScrapPurchases = useMemo<DailyLedgerOutflowRow[]>(() => {
    return (book?.outflowRows || []).filter(
      (row) => row.source === 'SCRAP_PURCHASE' && !row.exchangeGroupId && !row.isExchange
    );
  }, [book]);

  // --- Remaining / Deferred Modal handlers ---
  const openRemainingModal = (row: DailyLedgerInflowRow) => {
    setRemainingTarget(row);
    setRemainingAmountInput(row.remainingAmount > 0 ? String(row.remainingAmount) : '0');
    setRemainingNoteInput(row.remainingNote || '');
    setRemainingError(null);
  };

  const handleSaveRemaining = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!remainingTarget || isSavingRemaining) return;

    const maxRemaining = Math.max(
      0,
      parseFloat((remainingTarget.totalAmount - (remainingTarget.exchangeScrapAmount || 0)).toFixed(2))
    );
    const parsed = Number(remainingAmountInput);

    if (!Number.isFinite(parsed) || parsed < 0 || parsed > maxRemaining) {
      setRemainingError(`المبلغ المتبقي يجب أن يكون بين 0 و ${formatCash(maxRemaining)} ج.م`);
      return;
    }

    setIsSavingRemaining(true);
    setRemainingError(null);

    try {
      const amountFixed = parseFloat(parsed.toFixed(2));
      const noteTrimmed = remainingNoteInput.trim();
      if (remainingTarget.source === 'SCRAP_SALE') {
        await DailyLedgerService.setScrapRemaining(remainingTarget.id, amountFixed, noteTrimmed);
      } else {
        await DailyLedgerService.setBarcodeRemaining(remainingTarget.id, {
          remainingAmount: amountFixed,
          remainingNote: noteTrimmed,
        });
      }
      setRemainingTarget(null);
      showToast('success', 'تم تحديث الباقي والملحوظة وإعادة حساب الكاش المدفوع بنجاح');
      await Promise.all([fetchBook(selectedDate), fetchReceivablesSummary()]);
    } catch (err: unknown) {
      setRemainingError(extractErrorMessage(err, 'تعذر حفظ المبلغ المتبقي'));
    } finally {
      setIsSavingRemaining(false);
    }
  };

  // --- Quick Income Modal handlers ---
  const openIncomeModal = () => {
    setIncomeTitle('');
    setIncomeAmount('');
    setIncomeNote('');
    setIncomeError(null);
    setIsIncomeModalOpen(true);
  };

  const handleSaveIncome = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSavingIncome) return;

    const trimmedTitle = incomeTitle.trim();
    const parsedAmount = Number(incomeAmount);

    if (!trimmedTitle) {
      setIncomeError('يرجى إدخال عنوان الدخل');
      return;
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setIncomeError('يرجى إدخال مبلغ صحيح أكبر من صفر');
      return;
    }

    setIsSavingIncome(true);
    setIncomeError(null);

    try {
      await DailyLedgerService.addQuickIncome({
        title: trimmedTitle,
        amount: parseFloat(parsedAmount.toFixed(2)),
        ...(incomeNote.trim() ? { note: incomeNote.trim() } : {}),
      });
      setIsIncomeModalOpen(false);
      showToast('success', 'تم تسجيل الدخل وتوريده للخزنة بنجاح');
      await fetchBook(selectedDate);
    } catch (err: unknown) {
      setIncomeError(extractErrorMessage(err, 'تعذر تسجيل الدخل'));
    } finally {
      setIsSavingIncome(false);
    }
  };

  // --- Quick Expense Modal handlers ---
  const openExpenseModal = () => {
    setExpenseTitle('');
    setExpenseAmount('');
    setExpenseError(null);
    setIsExpenseModalOpen(true);
  };

  const handleSaveExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSavingExpense) return;

    const trimmedTitle = expenseTitle.trim();
    const parsedAmount = Number(expenseAmount);

    if (!trimmedTitle) {
      setExpenseError('يرجى إدخال بيان المصروف');
      return;
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setExpenseError('يرجى إدخال مبلغ صحيح أكبر من صفر');
      return;
    }

    setIsSavingExpense(true);
    setExpenseError(null);

    try {
      await DailyLedgerService.addQuickExpense({
        title: trimmedTitle,
        amount: parseFloat(parsedAmount.toFixed(2)),
      });
      setIsExpenseModalOpen(false);
      showToast('success', 'تم تسجيل المصروف وخصمه من الدرج بنجاح');
      await fetchBook(selectedDate);
    } catch (err: unknown) {
      setExpenseError(extractErrorMessage(err, 'تعذر تسجيل المصروف'));
    } finally {
      setIsSavingExpense(false);
    }
  };

  // --- Link Exchange Modal handlers ---
  const openExchangeModal = (row: DailyLedgerInflowRow) => {
    setExchangeInvoice(row);
    setSelectedPurchaseIds([]);
    setExchangeError(null);
  };

  const toggleScrapPurchaseSelection = (purchaseId: string) => {
    setSelectedPurchaseIds((prev) =>
      prev.includes(purchaseId)
        ? prev.filter((id) => id !== purchaseId)
        : [...prev, purchaseId]
    );
    setExchangeError(null);
  };

  const selectedScrapTotal = useMemo(() => {
    const selectedSet = new Set(selectedPurchaseIds);
    return parseFloat(
      availableScrapPurchases
        .filter((s) => selectedSet.has(s.id))
        .reduce((sum, s) => sum + Number(s.amount || 0), 0)
        .toFixed(2)
    );
  }, [availableScrapPurchases, selectedPurchaseIds]);

  const handleConfirmLinkExchange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!exchangeInvoice || isLinkingExchange) return;

    if (selectedPurchaseIds.length === 0) {
      setExchangeError('يرجى اختيار عملية شراء كسر واحدة على الأقل');
      return;
    }

    setIsLinkingExchange(true);
    setExchangeError(null);

    try {
      await DailyLedgerService.linkExchange(
        exchangeInvoice.source === 'SCRAP_SALE'
          ? {
              scrapInvoiceId: exchangeInvoice.id,
              scrapPurchaseIds: selectedPurchaseIds,
              reverseScrapSafeOutflow: true,
            }
          : {
              barcodeInvoiceId: exchangeInvoice.id,
              scrapPurchaseIds: selectedPurchaseIds,
              reverseScrapSafeOutflow: true,
            }
      );
      setExchangeInvoice(null);
      setSelectedPurchaseIds([]);
      showToast('success', 'تم ربط الاستبدال واحتساب صافي الزيادة بنجاح');
      await Promise.all([fetchBook(selectedDate), fetchReceivablesSummary()]);
    } catch (err: unknown) {
      setExchangeError(extractErrorMessage(err, 'تعذر ربط عملية الاستبدال'));
    } finally {
      setIsLinkingExchange(false);
    }
  };

  // --- Unlink Exchange Modal handlers ---
  const openUnlinkFromInvoice = (row: DailyLedgerInflowRow) => {
    setUnlinkTarget({
      invoiceId: row.id,
      invoiceSource: row.source === 'SCRAP_SALE' ? 'SCRAP_SALE' : 'BARCODE_SALE',
      invoiceNumber: row.invoiceNumber || '-',
      scrapAmount: row.exchangeScrapAmount || 0,
    });
    setReverseScrapSafeInflow(true);
    setUnlinkError(null);
  };

  const openUnlinkFromScrap = (scrapRow: DailyLedgerOutflowRow) => {
    const matchedInvoice = (book?.inflowRows || []).find(
      (inv) =>
        (inv.source === 'BARCODE_SALE' || inv.source === 'SCRAP_SALE') &&
        Boolean(scrapRow.exchangeGroupId) &&
        inv.exchangeGroupId === scrapRow.exchangeGroupId
    );
    if (!matchedInvoice) {
      showToast('error', 'لم يتم العثور على الفاتورة المرتبطة بهذا الاستبدال في نفس اليوم');
      return;
    }
    openUnlinkFromInvoice(matchedInvoice);
  };

  const handleConfirmUnlinkExchange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!unlinkTarget || isUnlinkingExchange) return;

    setIsUnlinkingExchange(true);
    setUnlinkError(null);

    try {
      await DailyLedgerService.unlinkExchange(
        unlinkTarget.invoiceSource === 'SCRAP_SALE'
          ? {
              scrapInvoiceId: unlinkTarget.invoiceId,
              reverseScrapSafeInflow,
            }
          : {
              barcodeInvoiceId: unlinkTarget.invoiceId,
              reverseScrapSafeInflow,
            }
      );
      setUnlinkTarget(null);
      showToast('success', 'تم فك ربط الاستبدال وتحديث الدفتر والخزنة بنجاح');
      await Promise.all([fetchBook(selectedDate), fetchReceivablesSummary()]);
    } catch (err: unknown) {
      setUnlinkError(extractErrorMessage(err, 'تعذر فك ربط الاستبدال'));
    } finally {
      setIsUnlinkingExchange(false);
    }
  };

  // --- Receivables Modal & Settlement handlers ---
  const openReceivablesModal = () => {
    setReceivablesSearch('');
    setActiveSettleKey(null);
    setSettleError(null);
    setIsReceivablesModalOpen(true);
  };

  const openSettleForm = (item: ReceivableItem) => {
    const key = `${item.invoiceType}-${item.invoiceId}`;
    setActiveSettleKey(key);
    setSettleAmountInput(item.remainingAmount > 0 ? String(item.remainingAmount) : '');
    setSettleNoteInput('');
    setSettleError(null);
  };

  const handleConfirmSettle = async (e: React.FormEvent, item: ReceivableItem) => {
    e.preventDefault();
    if (isSettling) return;

    const amount = Number(settleAmountInput);
    if (!Number.isFinite(amount) || amount <= 0 || amount > item.remainingAmount) {
      setSettleError(
        `قيمة السداد يجب أن تكون أكبر من 0 ولا تتجاوز ${formatCash(item.remainingAmount)} ج.م`
      );
      return;
    }

    setIsSettling(true);
    setSettleError(null);

    try {
      await DailyLedgerService.settleReceivable({
        invoiceId: item.invoiceId,
        invoiceType: item.invoiceType,
        amount: parseFloat(amount.toFixed(2)),
        ...(settleNoteInput.trim() ? { note: settleNoteInput.trim() } : {}),
      });
      setActiveSettleKey(null);
      setSettleAmountInput('');
      setSettleNoteInput('');
      showToast(
        'success',
        `تم تسجيل سداد ${formatCash(amount)} ج.م للفاتورة #${item.invoiceNumber} بنجاح`
      );
      await Promise.all([
        fetchReceivablesList(receivablesSearch),
        fetchReceivablesSummary(),
        fetchBook(selectedDate),
      ]);
    } catch (err: unknown) {
      setSettleError(extractErrorMessage(err, 'تعذر تسجيل عملية السداد'));
    } finally {
      setIsSettling(false);
    }
  };

  const summary = book?.summary || {
    totalInflowCash: 0,
    totalOutflowCash: 0,
    totalRemainingAmount: 0,
    netDayCash: 0,
  };
  const inflowRows = book?.inflowRows || [];
  const outflowRows = book?.outflowRows || [];

  const maxRemainingForTarget = remainingTarget
    ? Math.max(
        0,
        parseFloat((remainingTarget.totalAmount - (remainingTarget.exchangeScrapAmount || 0)).toFixed(2))
      )
    : 0;

  return (
    <div className="w-full max-w-full space-y-6" dir="rtl">
      {/* Header & Date Controls */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200/70 text-[#9c7d29] shrink-0">
            <BookOpen size={24} />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-charcoal">الدفتر اليومي</h1>
            <p className="text-sm text-gray-500 mt-0.5">
              يومية المحل التفصيلية (الداخل يمين / الخارج شمال) — توقيت القاهرة
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 bg-white p-2 rounded-xl border border-gray-100 shadow-sm">
          <div className="flex flex-wrap items-center gap-1">
            {quickPresets.map((preset) => {
              const active = selectedDate === preset.date;
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => setSelectedDate(preset.date)}
                  className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#C9A84C] text-white shadow-sm'
                      : 'bg-gray-50 text-gray-600 hover:bg-gray-100 hover:text-charcoal'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          <span className="hidden sm:inline-block h-6 w-px bg-gray-200" aria-hidden="true" />

          <div className="flex items-center gap-2">
            <div className="relative flex items-center">
              <Calendar
                size={15}
                className="absolute right-3 text-gray-400 pointer-events-none"
              />
              <input
                type="date"
                aria-label="اختر التاريخ"
                value={selectedDate}
                onChange={(e) => {
                  if (e.target.value) setSelectedDate(e.target.value);
                }}
                dir="ltr"
                className="pr-9 pl-3 py-1.5 rounded-lg border border-gray-200 bg-gray-50 text-sm font-bold text-charcoal tabular-nums focus:outline-none focus:ring-2 focus:ring-[#C9A84C]/30 focus:border-[#C9A84C]"
              />
            </div>
            <button
              type="button"
              onClick={() => void fetchBook(selectedDate)}
              disabled={isLoading}
              title="تحديث الدفتر"
              aria-label="تحديث الدفتر"
              className="p-2 rounded-lg border border-gray-200 bg-gray-50 text-gray-600 hover:text-charcoal hover:bg-gray-100 disabled:opacity-50 transition-colors cursor-pointer"
            >
              <RefreshCw size={16} className={isLoading ? 'animate-spin' : ''} />
            </button>
          </div>
        </div>
      </div>

      {/* Toast Feedback */}
      {toast && (
        <div
          role="status"
          className={`flex items-center justify-between gap-3 px-4 py-3 rounded-xl border text-sm font-bold shadow-xs ${
            toast.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          <div className="flex items-center gap-2">
            {toast.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
            <span>{toast.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="opacity-70 hover:opacity-100 cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Error State */}
      {error && (
        <div className="flex items-center justify-between gap-3 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700">
          <div className="flex items-center gap-2.5 text-sm font-bold">
            <AlertCircle size={18} className="shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => void fetchBook(selectedDate)}
            className="px-3 py-1.5 rounded-lg bg-white border border-red-200 text-xs font-bold hover:bg-red-50 cursor-pointer shrink-0"
          >
            إعادة المحاولة
          </button>
        </div>
      )}

      {/* 4 Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-gray-500">إجمالي الداخل (كاش)</p>
            <p className="text-2xl font-black text-emerald-700 mt-1 tabular-nums" dir="ltr">
              {formatCash(summary.totalInflowCash)}
            </p>
            <p className="text-[11px] font-semibold text-gray-400 mt-0.5">ج.م</p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-emerald-50 border border-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
            <ArrowDownLeft size={24} />
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-gray-500">إجمالي الخارج (كاش)</p>
            <p className="text-2xl font-black text-red-600 mt-1 tabular-nums" dir="ltr">
              {formatCash(summary.totalOutflowCash)}
            </p>
            <p className="text-[11px] font-semibold text-gray-400 mt-0.5">ج.م</p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-red-50 border border-red-100 text-red-600 flex items-center justify-center shrink-0">
            <ArrowUpRight size={24} />
          </div>
        </div>

        <button
          type="button"
          onClick={openReceivablesModal}
          className="text-right bg-white rounded-xl border border-amber-200/80 shadow-sm p-5 flex items-center justify-between gap-3 hover:border-amber-400 hover:shadow-md transition-all cursor-pointer group"
        >
          <div>
            <p className="text-xs font-bold text-gray-500 flex items-center gap-1">
              <span>إجمالي الآجل / الباقي</span>
              <span className="text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200/80 px-1.5 py-0.5 rounded">
                تراكمي
              </span>
            </p>
            <p className="text-2xl font-black text-amber-700 mt-1 tabular-nums" dir="ltr">
              {formatCash(receivablesTotal)}
            </p>
            <p className="text-[11px] font-bold text-amber-700/90 mt-0.5 inline-flex items-center gap-0.5 group-hover:underline">
              <span>عرض وسداد الديون</span>
              <ChevronLeft size={13} />
            </p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-amber-50 border border-amber-200/70 text-amber-600 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
            <Clock size={24} />
          </div>
        </button>

        <div className="bg-white rounded-xl border border-amber-200/80 shadow-sm p-5 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-gray-500">صافي اليوم (الدرج)</p>
            <p
              className={`text-2xl font-black mt-1 tabular-nums ${
                summary.netDayCash >= 0 ? 'text-charcoal' : 'text-red-600'
              }`}
              dir="ltr"
            >
              {formatCash(summary.netDayCash)}
            </p>
            <p className="text-[11px] font-semibold text-gray-400 mt-0.5">ج.م</p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-amber-50 border border-amber-200 text-[#9c7d29] flex items-center justify-center shrink-0">
            <Wallet size={24} />
          </div>
        </div>
      </div>

      {/* Main Two-Column Ledger Layout: Right (IN) | Left (OUT) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* RIGHT COLUMN: INFLOW (الداخل) */}
        <section className="xl:col-span-7 bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100 bg-emerald-50/40 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-lg bg-emerald-100/80 text-emerald-700">
                <ArrowDownLeft size={18} />
              </div>
              <div>
                <h2 className="text-base font-black text-charcoal">الداخل (IN)</h2>
                <p className="text-xs text-gray-500 font-medium">
                  مبيعات الباركود، بيع الكسر، السبائك، والدخل السريع
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-1 rounded-full bg-white border border-gray-200 text-xs font-bold text-gray-600 tabular-nums">
                {inflowRows.length} حركة
              </span>
              <button
                type="button"
                onClick={openIncomeModal}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold shadow-sm transition-colors cursor-pointer"
              >
                <Plus size={16} />
                <span>تسجيل دخل</span>
              </button>
            </div>
          </div>

          <div className="p-4 sm:p-5 space-y-5 bg-slate-50/50">
            {isLoading ? (
              <div className="p-10 flex flex-col items-center justify-center gap-2 text-gray-400">
                <Loader2 size={28} className="animate-spin text-[#C9A84C]" />
                <span className="text-sm font-semibold">جاري تحميل حركات الداخل...</span>
              </div>
            ) : inflowRows.length === 0 ? (
              <div className="p-12 text-center text-gray-400 text-sm font-semibold bg-white rounded-2xl border border-slate-200">
                لا توجد مبيعات أو حركات داخل في هذا اليوم
              </div>
            ) : (
              inflowRows.map((row) => {
                const badgeMeta = SOURCE_BADGE_MAP[row.source] || SOURCE_BADGE_MAP.BARCODE_SALE;
                const BadgeIcon = badgeMeta.icon;
                const isQuickIncome =
                  row.source === 'QUICK_INCOME' || row.source === 'INCOME';
                const canManageRemainingOrExchange =
                  row.source === 'BARCODE_SALE' || row.source === 'SCRAP_SALE';

                if (isQuickIncome) {
                  const displayTitle =
                    row.title || row.reason || row.items?.[0]?.title || row.sourceLabel || 'دخل سريع';
                  const displayNote = row.note || row.remainingNote || '';
                  const displayAmount = Number(row.paidAmount || row.totalAmount || row.amount || 0);

                  return (
                    <article
                      key={`${row.source}-${row.id}`}
                      className="rounded-2xl border border-teal-200/90 bg-white shadow-sm p-4 sm:p-5 transition-all hover:shadow-md space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-bold ${badgeMeta.className}`}
                          >
                            <BadgeIcon size={13} />
                            <span>دخل سريع</span>
                          </span>
                        </div>
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-gray-500 tabular-nums">
                          <Clock size={13} className="text-gray-400" />
                          {formatCairoTime(row.createdAt)}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="min-w-0 space-y-1">
                          <p className="font-bold text-charcoal text-sm">{displayTitle}</p>
                          {displayNote && displayNote !== displayTitle && (
                            <p className="text-xs text-gray-500 bg-gray-50 px-2.5 py-1 rounded-lg border border-gray-100">
                              {displayNote}
                            </p>
                          )}
                          <p className="text-xs text-gray-500">
                            بواسطة: <strong className="text-gray-700">{row.actionBy || '-'}</strong>
                          </p>
                        </div>

                        <div className="shrink-0 rounded-xl bg-emerald-50/80 border border-emerald-200 px-3.5 py-2 text-left">
                          <span className="block text-[11px] font-medium text-emerald-700">المبلغ</span>
                          <span className="block font-black text-emerald-800 text-base tabular-nums whitespace-nowrap" dir="ltr">
                            +{formatCash(displayAmount)} ج.م
                          </span>
                        </div>
                      </div>
                    </article>
                  );
                }

                return (
                  <article
                    key={`${row.source}-${row.id}`}
                    className={`rounded-2xl border bg-white shadow-sm p-4 sm:p-5 transition-all hover:shadow-md space-y-3.5 ${
                      row.isExchange
                        ? 'border-purple-200/90 ring-1 ring-purple-100'
                        : 'border-slate-200'
                    }`}
                  >
                    {/* Top Meta Line */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-bold ${badgeMeta.className}`}
                        >
                          <BadgeIcon size={13} />
                          <span>{row.sourceLabel}</span>
                        </span>

                        <span
                          className="font-mono text-xs font-black text-charcoal bg-gray-100 px-2 py-1 rounded-md tabular-nums"
                          dir="ltr"
                        >
                          #{row.invoiceNumber}
                        </span>

                        {row.isExchange && (
                          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-purple-50 border border-purple-200 text-purple-700 text-xs font-bold">
                            <Repeat size={12} />
                            <span>استبدال</span>
                          </span>
                        )}
                      </div>

                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-gray-500 tabular-nums">
                        <Clock size={13} className="text-gray-400" />
                        {formatCairoTime(row.createdAt)}
                      </span>
                    </div>

                    {/* Customer & Cashier */}
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-600">
                      <span className="inline-flex items-center gap-1.5 font-bold text-charcoal">
                        <User size={13} className="text-gray-400" />
                        {row.customerName}
                      </span>
                      {row.customerPhone && (
                        <span className="inline-flex items-center gap-1 font-semibold tabular-nums" dir="ltr">
                          <Phone size={12} className="text-gray-400" />
                          {row.customerPhone}
                        </span>
                      )}
                      <span className="text-gray-400">•</span>
                      <span>
                        الكاشير: <strong className="text-gray-700">{row.actionBy || '-'}</strong>
                      </span>
                    </div>

                    {/* Items inside same row */}
                    {row.items && row.items.length > 0 && (
                      <div className="rounded-xl border border-gray-100 bg-gray-50/70 overflow-hidden">
                        <table className="w-full text-xs text-right">
                          <thead className="bg-gray-100/70 text-gray-500 font-semibold border-b border-gray-100">
                            <tr>
                              <th className="px-3 py-1.5">الصنف</th>
                              <th className="px-3 py-1.5 text-center">العيار</th>
                              <th className="px-3 py-1.5 text-center">الوزن (جم)</th>
                              <th className="px-3 py-1.5 text-left">السعر</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-100">
                            {row.items.map((item, idx) => (
                              <tr key={`${row.id}-item-${idx}`}>
                                <td className="px-3 py-1.5 font-bold text-charcoal">{item.title}</td>
                                <td className="px-3 py-1.5 text-center font-bold text-amber-800 tabular-nums">
                                  {item.karat}
                                </td>
                                <td className="px-3 py-1.5 text-center font-bold text-gray-700 tabular-nums" dir="ltr">
                                  {formatWeight(item.weight)}
                                </td>
                                <td className="px-3 py-1.5 text-left font-bold text-charcoal tabular-nums" dir="ltr">
                                  {formatCash(item.price)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {/* Exchange Scrap Discount Explanation */}
                    {row.isExchange && (
                      <div className="px-3 py-2 rounded-lg bg-purple-50 border border-purple-200/70 text-xs font-semibold text-purple-800 flex flex-wrap items-center justify-between gap-2">
                        <span>
                          خصم كسر الاستبدال:{' '}
                          <strong className="tabular-nums" dir="ltr">
                            {formatCash(row.exchangeScrapAmount)} ج.م
                          </strong>
                        </span>
                        <span className="text-[11px]">
                          المدفوع أدناه يمثل صافي الزيادة فقط
                        </span>
                      </div>
                    )}

                    {/* Financials Grid */}
                    <div className="grid grid-cols-3 gap-2.5 text-xs">
                      <div className="min-w-0 rounded-xl bg-gray-50 border border-gray-100 px-3 py-2.5">
                        <span className="block text-gray-400 font-medium truncate">الإجمالي</span>
                        <span className="block font-black text-charcoal text-sm tabular-nums whitespace-nowrap mt-0.5" dir="ltr">
                          {formatCash(row.totalAmount)}
                        </span>
                      </div>
                      <div className="min-w-0 rounded-xl bg-emerald-50/70 border border-emerald-100 px-3 py-2.5">
                        <span className="block text-emerald-700 font-medium truncate">
                          {row.isExchange ? 'المدفوع (صافي الزيادة)' : 'المدفوع (كاش)'}
                        </span>
                        <span className="block font-black text-emerald-700 text-sm tabular-nums whitespace-nowrap mt-0.5" dir="ltr">
                          {formatCash(row.paidAmount)}
                        </span>
                      </div>
                      <div
                        className={`min-w-0 rounded-xl px-3 py-2.5 border ${
                          row.remainingAmount > 0
                            ? 'bg-amber-50 border-amber-200'
                            : 'bg-gray-50 border-gray-100'
                        }`}
                      >
                        <span
                          className={`block font-medium truncate ${
                            row.remainingAmount > 0 ? 'text-amber-700' : 'text-gray-400'
                          }`}
                        >
                          الباقي (آجل)
                        </span>
                        <span
                          className={`block font-black text-sm tabular-nums whitespace-nowrap mt-0.5 ${
                            row.remainingAmount > 0 ? 'text-amber-800' : 'text-gray-500'
                          }`}
                          dir="ltr"
                        >
                          {formatCash(row.remainingAmount)}
                        </span>
                      </div>
                    </div>

                    {/* Remaining Note */}
                    {row.remainingNote && (
                      <div className="flex items-start gap-2 px-3 py-2 rounded-lg bg-amber-50/60 border border-amber-200/70 text-xs font-semibold text-amber-900">
                        <StickyNote size={14} className="shrink-0 mt-0.5 text-amber-600" />
                        <span>{row.remainingNote}</span>
                      </div>
                    )}

                    {/* Actions for BARCODE_SALE and SCRAP_SALE */}
                    {canManageRemainingOrExchange && (
                      <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-slate-100">
                        <button
                          type="button"
                          onClick={() => openRemainingModal(row)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 transition-colors cursor-pointer"
                        >
                          <StickyNote size={13} />
                          <span>تسجيل باقي / ملحوظة</span>
                        </button>

                        {!row.isExchange ? (
                          <button
                            type="button"
                            onClick={() => openExchangeModal(row)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-purple-50 text-purple-700 border border-purple-200 hover:bg-purple-100 transition-colors cursor-pointer"
                          >
                            <Repeat size={13} />
                            <span>ربط استبدال</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openUnlinkFromInvoice(row)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-orange-50 text-orange-700 border border-orange-200 hover:bg-orange-100 transition-colors cursor-pointer"
                          >
                            <Unlink size={13} />
                            <span>فك ربط البدل</span>
                          </button>
                        )}
                      </div>
                    )}
                  </article>
                );
              })
            )}
          </div>
        </section>

        {/* LEFT COLUMN: OUTFLOW (الخارج) */}
        <section className="xl:col-span-5 bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100 bg-red-50/40 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-lg bg-red-100/80 text-red-700">
                <ArrowUpRight size={18} />
              </div>
              <div>
                <h2 className="text-base font-black text-charcoal">الخارج (OUT)</h2>
                <p className="text-xs text-gray-500 font-medium">
                  شراء الذهب الكسر والمصاريف النثرية
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={openExpenseModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#C9A84C] hover:bg-[#b59540] text-white text-xs sm:text-sm font-bold shadow-sm transition-colors cursor-pointer"
            >
              <Plus size={16} />
              <span>إضافة مصروف</span>
            </button>
          </div>

          <div className="p-4 sm:p-5 space-y-5 bg-slate-50/50">
            {isLoading ? (
              <div className="p-10 flex flex-col items-center justify-center gap-2 text-gray-400">
                <Loader2 size={28} className="animate-spin text-[#C9A84C]" />
                <span className="text-sm font-semibold">جاري تحميل حركات الخارج...</span>
              </div>
            ) : outflowRows.length === 0 ? (
              <div className="p-12 text-center text-gray-400 text-sm font-semibold bg-white rounded-2xl border border-slate-200">
                لا توجد مشتريات كسر أو مصاريف في هذا اليوم
              </div>
            ) : (
              outflowRows.map((row) => {
                const isScrap = row.source === 'SCRAP_PURCHASE';
                return (
                  <article
                    key={`${row.source}-${row.id}`}
                    className={`rounded-2xl border bg-white shadow-sm p-4 sm:p-5 transition-all hover:shadow-md space-y-3 ${
                      row.isExchange
                        ? 'border-purple-200/90 ring-1 ring-purple-100'
                        : 'border-slate-200'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-bold ${
                            isScrap
                              ? 'bg-orange-50 text-orange-700 border-orange-200'
                              : 'bg-red-50 text-red-700 border-red-200'
                          }`}
                        >
                          {isScrap ? <Scale size={13} /> : <Receipt size={13} />}
                          <span>{row.sourceLabel}</span>
                        </span>

                        {row.refNumber && (
                          <span
                            className="font-mono text-xs font-black text-charcoal bg-gray-100 px-2 py-1 rounded-md tabular-nums"
                            dir="ltr"
                          >
                            #{row.refNumber}
                          </span>
                        )}

                        {row.isExchange && (
                          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-purple-50 border border-purple-200 text-purple-700 text-xs font-bold">
                            <Repeat size={12} />
                            <span>بدل / مربوط بفاتورة</span>
                          </span>
                        )}
                      </div>

                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-gray-500 tabular-nums">
                        <Clock size={13} className="text-gray-400" />
                        {formatCairoTime(row.createdAt)}
                      </span>
                    </div>

                    <div className="space-y-1">
                      <p className="font-bold text-charcoal text-sm">{row.title}</p>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-500">
                        {isScrap && row.customerName && row.customerName !== '-' && (
                          <span>العميل: <strong className="text-gray-700">{row.customerName}</strong></span>
                        )}
                        {row.karat && (
                          <span className="tabular-nums">العيار: <strong>{row.karat}</strong></span>
                        )}
                        {typeof row.weight === 'number' && (
                          <span className="tabular-nums" dir="ltr">
                            {formatWeight(row.weight)} g
                          </span>
                        )}
                        <span>بواسطة: <strong className="text-gray-700">{row.actionBy || '-'}</strong></span>
                      </div>
                      {row.notes && (
                        <p className="text-xs text-gray-500 bg-gray-50 px-2.5 py-1.5 rounded-lg border border-gray-100">
                          {row.notes}
                        </p>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 text-xs">
                      <div className="min-w-0 rounded-xl bg-gray-50 border border-gray-100 px-3 py-2.5">
                        <span className="block text-gray-400 font-medium truncate">قيمة العملية</span>
                        <span className="block font-black text-charcoal text-sm tabular-nums whitespace-nowrap mt-0.5" dir="ltr">
                          {formatCash(row.amount)} ج.م
                        </span>
                      </div>
                      <div
                        className={`min-w-0 rounded-xl border px-3 py-2.5 ${
                          row.isExchange
                            ? 'bg-purple-50/70 border-purple-200'
                            : 'bg-red-50/70 border-red-100'
                        }`}
                      >
                        <span
                          className={`block font-medium truncate ${
                            row.isExchange ? 'text-purple-700' : 'text-red-700'
                          }`}
                        >
                          الكاش الخارج الفعلي
                        </span>
                        <span
                          className={`block font-black text-sm tabular-nums whitespace-nowrap mt-0.5 ${
                            row.isExchange ? 'text-purple-800' : 'text-red-700'
                          }`}
                          dir="ltr"
                        >
                          {formatCash(row.cashOutAmount)} ج.م
                        </span>
                      </div>
                    </div>

                    {row.isExchange && (
                      <>
                        <p className="text-[11px] font-semibold text-purple-700 bg-purple-50/60 border border-purple-200/60 px-2.5 py-1.5 rounded-lg">
                          الكاش الخارج الفعلي = 0.00 لتجنب احتساب خروج كاش مزدوج بعد ربطه بفاتورة الاستبدال.
                        </p>
                        {isScrap && (
                          <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100">
                            <button
                              type="button"
                              onClick={() => openUnlinkFromScrap(row)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-orange-50 text-orange-700 border border-orange-200 hover:bg-orange-100 transition-colors cursor-pointer"
                            >
                              <Unlink size={13} />
                              <span>فك ربط البدل</span>
                            </button>
                          </div>
                        )}
                      </>
                    )}
                  </article>
                );
              })
            )}
          </div>
        </section>
      </div>

      {/* Modal 1: Record / Edit Remaining Amount & Note */}
      <ModalShell
        isOpen={Boolean(remainingTarget)}
        onClose={() => !isSavingRemaining && setRemainingTarget(null)}
        title="تسجيل باقي / ملحوظة للفاتورة"
      >
        {remainingTarget && (
          <form onSubmit={handleSaveRemaining} className="space-y-4">
            <div className="rounded-xl bg-gray-50 border border-gray-100 p-3.5 text-sm space-y-1.5">
              <div className="flex justify-between">
                <span className="text-gray-500">رقم الفاتورة:</span>
                <span className="font-mono font-black text-charcoal" dir="ltr">
                  #{remainingTarget.invoiceNumber}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">إجمالي الفاتورة:</span>
                <span className="font-bold tabular-nums" dir="ltr">
                  {formatCash(remainingTarget.totalAmount)} ج.م
                </span>
              </div>
              {remainingTarget.exchangeScrapAmount > 0 && (
                <div className="flex justify-between text-purple-700">
                  <span>خصم كسر الاستبدال:</span>
                  <span className="font-bold tabular-nums" dir="ltr">
                    -{formatCash(remainingTarget.exchangeScrapAmount)} ج.م
                  </span>
                </div>
              )}
              <div className="flex justify-between pt-1.5 border-t border-gray-200 font-bold text-charcoal">
                <span>الحد الأقصى للباقي:</span>
                <span className="tabular-nums" dir="ltr">
                  {formatCash(maxRemainingForTarget)} ج.م
                </span>
              </div>
            </div>

            {remainingError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-bold flex items-center gap-2">
                <AlertCircle size={16} className="shrink-0" />
                <span>{remainingError}</span>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="block text-sm font-bold text-charcoal">المبلغ المتبقي (ج.م) *</label>
              <input
                type="number"
                step="0.01"
                min="0"
                max={maxRemainingForTarget}
                inputMode="decimal"
                required
                value={remainingAmountInput}
                onChange={(e) => {
                  setRemainingAmountInput(e.target.value);
                  setRemainingError(null);
                }}
                onWheel={(e) => e.currentTarget.blur()}
                dir="ltr"
                className="w-full px-4 py-2.5 rounded-xl border border-gray-200 bg-gray-50 font-black text-lg text-center tabular-nums focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#C9A84C]/30 focus:border-[#C9A84C]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-sm font-bold text-charcoal">ملحوظة الباقي (اختياري)</label>
              <textarea
                rows={3}
                value={remainingNoteInput}
                onChange={(e) => setRemainingNoteInput(e.target.value)}
                placeholder="مثال: فاضل 3000 لأم أحمد..."
                className="w-full px-4 py-2.5 rounded-xl border border-gray-200 bg-gray-50 text-sm font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#C9A84C]/30 focus:border-[#C9A84C]"
              />
            </div>

            <div className="flex gap-3 pt-2 border-t border-gray-100">
              <button
                type="button"
                disabled={isSavingRemaining}
                onClick={() => setRemainingTarget(null)}
                className="px-5 py-2.5 rounded-xl bg-gray-100 text-gray-700 font-bold text-sm hover:bg-gray-200 cursor-pointer disabled:opacity-50"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={isSavingRemaining}
                className="flex-1 py-2.5 rounded-xl bg-[#C9A84C] hover:bg-[#b59540] text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {isSavingRemaining && <Loader2 size={16} className="animate-spin" />}
                <span>{isSavingRemaining ? 'جاري الحفظ...' : 'حفظ الباقي وتحديث الدرج'}</span>
              </button>
            </div>
          </form>
        )}
      </ModalShell>

      {/* Modal 2: Quick Expense */}
      <ModalShell
        isOpen={isExpenseModalOpen}
        onClose={() => !isSavingExpense && setIsExpenseModalOpen(false)}
        title="إضافة مصروف نثري سريع"
      >
        <form onSubmit={handleSaveExpense} className="space-y-4">
          {expenseError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-bold flex items-center gap-2">
              <AlertCircle size={16} className="shrink-0" />
              <span>{expenseError}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="block text-sm font-bold text-charcoal">بيان المصروف *</label>
            <input
              type="text"
              required
              autoFocus
              value={expenseTitle}
              onChange={(e) => {
                setExpenseTitle(e.target.value);
                setExpenseError(null);
              }}
              placeholder="مثال: شاي وضيافة، كهرباء، مواصلات..."
              className="w-full px-4 py-2.5 rounded-xl border border-gray-200 bg-gray-50 text-sm font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#C9A84C]/30 focus:border-[#C9A84C]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-sm font-bold text-charcoal">المبلغ (ج.م) *</label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              inputMode="decimal"
              required
              value={expenseAmount}
              onChange={(e) => {
                setExpenseAmount(e.target.value);
                setExpenseError(null);
              }}
              onWheel={(e) => e.currentTarget.blur()}
              placeholder="0.00"
              dir="ltr"
              className="w-full px-4 py-2.5 rounded-xl border border-gray-200 bg-gray-50 font-black text-lg text-center tabular-nums focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#C9A84C]/30 focus:border-[#C9A84C]"
            />
          </div>

          <div className="flex gap-3 pt-2 border-t border-gray-100">
            <button
              type="button"
              disabled={isSavingExpense}
              onClick={() => setIsExpenseModalOpen(false)}
              className="px-5 py-2.5 rounded-xl bg-gray-100 text-gray-700 font-bold text-sm hover:bg-gray-200 cursor-pointer disabled:opacity-50"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={isSavingExpense}
              className="flex-1 py-2.5 rounded-xl bg-[#C9A84C] hover:bg-[#b59540] text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {isSavingExpense ? <Loader2 size={16} className="animate-spin" /> : <Banknote size={16} />}
              <span>{isSavingExpense ? 'جاري التسجيل...' : 'تسجيل المصروف'}</span>
            </button>
          </div>
        </form>
      </ModalShell>

      {/* Modal 2.5: Quick Income */}
      <ModalShell
        isOpen={isIncomeModalOpen}
        onClose={() => !isSavingIncome && setIsIncomeModalOpen(false)}
        title="تسجيل دخل سريع"
      >
        <form onSubmit={handleSaveIncome} noValidate className="space-y-4">
          {incomeError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-bold flex items-center gap-2">
              <AlertCircle size={16} className="shrink-0" />
              <span>{incomeError}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="block text-sm font-bold text-charcoal">عنوان الدخل *</label>
            <input
              type="text"
              required
              autoFocus
              value={incomeTitle}
              onChange={(e) => {
                setIncomeTitle(e.target.value);
                setIncomeError(null);
              }}
              placeholder="مثال: تحصيل خارجي / إيراد متنوع..."
              className="w-full px-4 py-2.5 rounded-xl border border-gray-200 bg-gray-50 text-sm font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-sm font-bold text-charcoal">المبلغ (ج.م) *</label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              inputMode="decimal"
              required
              value={incomeAmount}
              onChange={(e) => {
                setIncomeAmount(e.target.value);
                setIncomeError(null);
              }}
              onWheel={(e) => e.currentTarget.blur()}
              placeholder="0.00"
              dir="ltr"
              className="w-full px-4 py-2.5 rounded-xl border border-gray-200 bg-gray-50 font-black text-lg text-center tabular-nums focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-sm font-bold text-charcoal">ملاحظة (اختياري)</label>
            <textarea
              rows={2}
              value={incomeNote}
              onChange={(e) => setIncomeNote(e.target.value)}
              placeholder="تفاصيل إضافية عن الدخل..."
              className="w-full px-4 py-2.5 rounded-xl border border-gray-200 bg-gray-50 text-sm font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
            />
          </div>

          <div className="flex gap-3 pt-2 border-t border-gray-100">
            <button
              type="button"
              disabled={isSavingIncome}
              onClick={() => setIsIncomeModalOpen(false)}
              className="px-5 py-2.5 rounded-xl bg-gray-100 text-gray-700 font-bold text-sm hover:bg-gray-200 cursor-pointer disabled:opacity-50"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={isSavingIncome}
              className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {isSavingIncome ? <Loader2 size={16} className="animate-spin" /> : <Banknote size={16} />}
              <span>{isSavingIncome ? 'جاري التسجيل...' : 'حفظ الدخل'}</span>
            </button>
          </div>
        </form>
      </ModalShell>

      {/* Modal 3: Link Exchange (Barcode / Scrap Invoice <-> Scrap Purchase) */}
      <ModalShell
        isOpen={Boolean(exchangeInvoice)}
        onClose={() => !isLinkingExchange && setExchangeInvoice(null)}
        title="ربط استبدال (كسر مقابل باركود / كسر)"
      >
        {exchangeInvoice && (
          <form onSubmit={handleConfirmLinkExchange} className="space-y-4">
            <div className="rounded-xl bg-purple-50/70 border border-purple-200 p-3.5 text-sm space-y-1">
              <p className="font-bold text-purple-900">
                {exchangeInvoice.source === 'SCRAP_SALE' ? 'فاتورة بيع كسر:' : 'فاتورة الباركود:'}{' '}
                <span className="font-mono" dir="ltr">
                  #{exchangeInvoice.invoiceNumber}
                </span>
              </p>
              <p className="text-xs text-purple-800">
                الإجمالي:{' '}
                <strong className="tabular-nums" dir="ltr">
                  {formatCash(exchangeInvoice.totalAmount)} ج.م
                </strong>{' '}
                — العميل: <strong>{exchangeInvoice.customerName}</strong>
              </p>
            </div>

            {exchangeError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-bold flex items-center gap-2">
                <AlertCircle size={16} className="shrink-0" />
                <span>{exchangeError}</span>
              </div>
            )}

            <div className="space-y-2">
              <p className="text-sm font-bold text-charcoal">
                اختر عملية أو أكثر من عمليات شراء الكسر غير المربوطة في نفس اليوم:
              </p>

              {availableScrapPurchases.length === 0 ? (
                <div className="p-6 text-center rounded-xl bg-gray-50 border border-gray-200 text-sm text-gray-500 font-semibold">
                  لا توجد عمليات شراء كسر غير مربوطة بتاريخ{' '}
                  <span className="tabular-nums" dir="ltr">
                    {selectedDate}
                  </span>
                </div>
              ) : (
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {availableScrapPurchases.map((scrap) => {
                    const selected = selectedPurchaseIds.includes(scrap.id);
                    return (
                      <label
                        key={scrap.id}
                        className={`flex items-center justify-between gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                          selected
                            ? 'bg-purple-50 border-purple-400 ring-1 ring-purple-300'
                            : 'bg-white border-gray-200 hover:bg-gray-50'
                        }`}
                      >
                        <div className="flex items-start gap-2.5 min-w-0">
                          <input
                            type="checkbox"
                            checked={selected}
                            onChange={() => toggleScrapPurchaseSelection(scrap.id)}
                            className="mt-1 w-4 h-4 accent-purple-600 cursor-pointer shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-charcoal truncate">
                              {scrap.title}
                            </p>
                            <p className="text-xs text-gray-500 flex flex-wrap gap-x-2">
                              {scrap.refNumber && (
                                <span className="font-mono" dir="ltr">
                                  #{scrap.refNumber}
                                </span>
                              )}
                              {scrap.karat && <span>عيار {scrap.karat}</span>}
                              {typeof scrap.weight === 'number' && (
                                <span className="tabular-nums" dir="ltr">
                                  {formatWeight(scrap.weight)} g
                                </span>
                              )}
                              <span>• {scrap.customerName}</span>
                            </p>
                          </div>
                        </div>

                        <span className="font-black text-sm text-purple-800 whitespace-nowrap tabular-nums" dir="ltr">
                          {formatCash(scrap.amount)} ج.م
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Live Multi-Exchange Summary */}
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-xs space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-gray-600 font-medium">عدد العمليات المختارة:</span>
                <span className="font-black text-charcoal tabular-nums">
                  {selectedPurchaseIds.length}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-gray-600 font-medium">إجمالي خصم الكسر:</span>
                <span className="font-black text-purple-700 tabular-nums" dir="ltr">
                  {formatCash(selectedScrapTotal)} ج.م
                </span>
              </div>
              {exchangeInvoice.remainingAmount > 0 && (
                <div className="flex items-center justify-between">
                  <span className="text-gray-600 font-medium">الباقي المسجل (آجل):</span>
                  <span className="font-bold text-amber-700 tabular-nums" dir="ltr">
                    {formatCash(exchangeInvoice.remainingAmount)} ج.م
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between pt-1.5 border-t border-slate-200 text-sm">
                <span className="font-bold text-charcoal">صافي المبلغ المتبقي (الزيادة):</span>
                <span className="font-black text-emerald-700 tabular-nums" dir="ltr">
                  {formatCash(
                    Math.max(
                      0,
                      exchangeInvoice.totalAmount -
                        selectedScrapTotal -
                        (exchangeInvoice.remainingAmount || 0)
                    )
                  )}{' '}
                  ج.م
                </span>
              </div>
            </div>

            <div className="flex gap-3 pt-2 border-t border-gray-100">
              <button
                type="button"
                disabled={isLinkingExchange}
                onClick={() => setExchangeInvoice(null)}
                className="px-5 py-2.5 rounded-xl bg-gray-100 text-gray-700 font-bold text-sm hover:bg-gray-200 cursor-pointer disabled:opacity-50"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={isLinkingExchange || selectedPurchaseIds.length === 0}
                className="flex-1 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {isLinkingExchange ? <Loader2 size={16} className="animate-spin" /> : <Repeat size={16} />}
                <span>
                  {isLinkingExchange
                    ? 'جاري الربط...'
                    : `تأكيد ربط الاستبدال${selectedPurchaseIds.length > 0 ? ` (${selectedPurchaseIds.length})` : ''}`}
                </span>
              </button>
            </div>
          </form>
        )}
      </ModalShell>

      {/* Modal 4: Unlink Exchange Confirmation */}
      <ModalShell
        isOpen={Boolean(unlinkTarget)}
        onClose={() => !isUnlinkingExchange && setUnlinkTarget(null)}
        title="تأكيد فك ربط الاستبدال"
      >
        {unlinkTarget && (
          <form onSubmit={handleConfirmUnlinkExchange} className="space-y-4">
            <div className="rounded-xl bg-orange-50 border border-orange-200 p-4 text-sm space-y-1.5 text-orange-900">
              <p className="font-bold">
                {unlinkTarget.invoiceSource === 'SCRAP_SALE' ? 'فاتورة بيع كسر:' : 'فاتورة الباركود:'}{' '}
                <span className="font-mono" dir="ltr">
                  #{unlinkTarget.invoiceNumber}
                </span>
              </p>
              <p className="text-xs sm:text-sm">
                قيمة الكسر المخصومة:{' '}
                <strong className="tabular-nums" dir="ltr">
                  {formatCash(unlinkTarget.scrapAmount)} ج.م
                </strong>
              </p>
              <p className="text-xs text-orange-800/90 pt-1">
                سيتم فك ربط الاستبدال وإرجاع شراء الكسر كعملية مستقلة دون حذف أي سجل، وإعادة حساب صافي المدفوع للفاتورة.
              </p>
            </div>

            {unlinkError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-bold flex items-center gap-2">
                <AlertCircle size={16} className="shrink-0" />
                <span>{unlinkError}</span>
              </div>
            )}

            <label className="flex items-start gap-2.5 p-3 rounded-xl bg-gray-50 border border-gray-200 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={reverseScrapSafeInflow}
                onChange={(e) => setReverseScrapSafeInflow(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-orange-600 cursor-pointer"
              />
              <span className="text-sm font-bold text-charcoal">
                تسوية أثر الخزنة تلقائياً (reverseScrapSafeInflow)
              </span>
            </label>

            <div className="flex gap-3 pt-2 border-t border-gray-100">
              <button
                type="button"
                disabled={isUnlinkingExchange}
                onClick={() => setUnlinkTarget(null)}
                className="px-5 py-2.5 rounded-xl bg-gray-100 text-gray-700 font-bold text-sm hover:bg-gray-200 cursor-pointer disabled:opacity-50"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={isUnlinkingExchange}
                className="flex-1 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {isUnlinkingExchange ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <Unlink size={16} />
                )}
                <span>{isUnlinkingExchange ? 'جاري فك الربط...' : 'تأكيد فك ربط البدل'}</span>
              </button>
            </div>
          </form>
        )}
      </ModalShell>

      {/* Modal 5: Cumulative Receivables Management & Settlement */}
      <ModalShell
        isOpen={isReceivablesModalOpen}
        onClose={() => !isSettling && setIsReceivablesModalOpen(false)}
        title="إدارة وسداد الديون (الآجل التراكمي)"
        maxWidthClass="max-w-3xl"
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-amber-50 border border-amber-200 p-3.5">
            <div>
              <p className="text-xs font-bold text-amber-800">إجمالي الآجل التراكمي من أول يوم</p>
              <p className="text-2xl font-black text-amber-900 tabular-nums mt-0.5" dir="ltr">
                {formatCash(receivablesTotal)} ج.م
              </p>
            </div>
            <button
              type="button"
              onClick={() => void fetchReceivablesList(receivablesSearch)}
              disabled={isReceivablesLoading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-amber-200 text-xs font-bold text-amber-800 hover:bg-amber-100/60 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw size={14} className={isReceivablesLoading ? 'animate-spin' : ''} />
              <span>تحديث</span>
            </button>
          </div>

          <div className="relative">
            <Search
              size={16}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
            />
            <input
              type="text"
              value={receivablesSearch}
              onChange={(e) => setReceivablesSearch(e.target.value)}
              placeholder="بحث باسم العميل، رقم الهاتف، أو رقم الفاتورة..."
              className="w-full pr-10 pl-4 py-2.5 rounded-xl border border-gray-200 bg-gray-50 text-sm font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-400/30 focus:border-amber-400"
            />
          </div>

          {receivablesError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-bold flex items-center gap-2">
              <AlertCircle size={16} className="shrink-0" />
              <span>{receivablesError}</span>
            </div>
          )}

          {isReceivablesLoading ? (
            <div className="p-10 flex flex-col items-center justify-center gap-2 text-gray-400">
              <Loader2 size={28} className="animate-spin text-amber-500" />
              <span className="text-sm font-semibold">جاري جلب العملاء المدينين...</span>
            </div>
          ) : receivablesList.length === 0 ? (
            <div className="p-10 text-center rounded-xl bg-gray-50 border border-gray-200 text-sm font-semibold text-gray-500">
              {receivablesSearch.trim()
                ? 'لا توجد نتائج مطابقة للبحث'
                : 'لا توجد أي أرصدة آجلة مستحقة حالياً'}
            </div>
          ) : (
            <div className="space-y-3 max-h-[55vh] overflow-y-auto pl-1">
              {receivablesList.map((item) => {
                const rowKey = `${item.invoiceType}-${item.invoiceId}`;
                const isActive = activeSettleKey === rowKey;
                const isScrap = item.invoiceType === 'SCRAP_SALE';

                return (
                  <div
                    key={rowKey}
                    className={`rounded-xl border p-4 space-y-3 transition-colors ${
                      isActive
                        ? 'border-amber-400 bg-amber-50/40'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[11px] font-bold ${
                              isScrap
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-indigo-50 text-indigo-700 border-indigo-200'
                            }`}
                          >
                            {isScrap ? 'كسر' : 'باركود'}
                          </span>
                          <span className="font-mono text-xs font-black text-charcoal bg-gray-100 px-2 py-0.5 rounded tabular-nums" dir="ltr">
                            #{item.invoiceNumber}
                          </span>
                          <span className="font-bold text-sm text-charcoal truncate">
                            {item.customerName}
                          </span>
                        </div>

                        {item.customerPhone && (
                          <p className="text-xs text-gray-500 flex items-center gap-1 tabular-nums" dir="ltr">
                            <Phone size={12} className="text-gray-400" />
                            <span>{item.customerPhone}</span>
                          </p>
                        )}
                      </div>

                      {!isActive && (
                        <button
                          type="button"
                          onClick={() => openSettleForm(item)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs cursor-pointer shrink-0"
                        >
                          <Banknote size={14} />
                          <span>سداد</span>
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-xs">
                      <div className="rounded-lg bg-gray-50 border border-gray-100 px-2.5 py-2">
                        <span className="block text-gray-400">الإجمالي</span>
                        <span className="block font-black text-charcoal tabular-nums mt-0.5" dir="ltr">
                          {formatCash(item.totalAmount)}
                        </span>
                      </div>
                      <div className="rounded-lg bg-emerald-50/70 border border-emerald-100 px-2.5 py-2">
                        <span className="block text-emerald-700">المدفوع</span>
                        <span className="block font-black text-emerald-700 tabular-nums mt-0.5" dir="ltr">
                          {formatCash(item.paidAmount)}
                        </span>
                      </div>
                      <div className="rounded-lg bg-amber-50 border border-amber-200 px-2.5 py-2">
                        <span className="block text-amber-700">المتبقي</span>
                        <span className="block font-black text-amber-900 tabular-nums mt-0.5" dir="ltr">
                          {formatCash(item.remainingAmount)}
                        </span>
                      </div>
                    </div>

                    {item.remainingNote && (
                      <div className="flex items-start gap-1.5 text-xs font-semibold text-amber-900 bg-amber-50/70 border border-amber-200/70 px-2.5 py-1.5 rounded-lg">
                        <StickyNote size={13} className="shrink-0 mt-0.5 text-amber-600" />
                        <span>{item.remainingNote}</span>
                      </div>
                    )}

                    {isActive && (
                      <form
                        onSubmit={(e) => void handleConfirmSettle(e, item)}
                        className="pt-3 border-t border-amber-200/80 space-y-3"
                      >
                        {settleError && (
                          <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs font-bold flex items-center gap-1.5">
                            <AlertCircle size={14} className="shrink-0" />
                            <span>{settleError}</span>
                          </div>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <label className="text-xs font-bold text-charcoal">
                                قيمة السداد (ج.م) *
                              </label>
                              <button
                                type="button"
                                onClick={() => {
                                  setSettleAmountInput(String(item.remainingAmount));
                                  setSettleError(null);
                                }}
                                className="text-[11px] font-bold text-emerald-700 hover:underline cursor-pointer"
                              >
                                سداد كامل المتبقي
                              </button>
                            </div>
                            <input
                              type="number"
                              step="0.01"
                              min="0.01"
                              max={item.remainingAmount}
                              inputMode="decimal"
                              required
                              autoFocus
                              value={settleAmountInput}
                              onChange={(e) => {
                                setSettleAmountInput(e.target.value);
                                setSettleError(null);
                              }}
                              onWheel={(e) => e.currentTarget.blur()}
                              dir="ltr"
                              className="w-full px-3 py-2 rounded-lg border border-gray-300 bg-white font-black text-sm text-center tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                            />
                          </div>

                          <div className="space-y-1">
                            <label className="block text-xs font-bold text-charcoal">
                              ملاحظة السداد (اختياري)
                            </label>
                            <input
                              type="text"
                              value={settleNoteInput}
                              onChange={(e) => setSettleNoteInput(e.target.value)}
                              placeholder="مثال: سداد دفعة نقدية..."
                              className="w-full px-3 py-2 rounded-lg border border-gray-300 bg-white text-sm font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                            />
                          </div>
                        </div>

                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            disabled={isSettling}
                            onClick={() => {
                              setActiveSettleKey(null);
                              setSettleError(null);
                            }}
                            className="px-4 py-1.5 rounded-lg bg-gray-100 text-gray-700 text-xs font-bold hover:bg-gray-200 cursor-pointer disabled:opacity-50"
                          >
                            إلغاء
                          </button>
                          <button
                            type="submit"
                            disabled={isSettling}
                            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                          >
                            {isSettling ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
                            <span>{isSettling ? 'جاري السداد...' : 'تأكيد السداد'}</span>
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </ModalShell>
    </div>
  );
};

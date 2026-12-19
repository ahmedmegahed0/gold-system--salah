import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  ScanLine,
  ShoppingCart,
  Trash2,
  CheckCircle,
  Printer,
  X,
  AlertCircle,
  Eye,
  PlusCircle,
} from 'lucide-react';
import { PaperInvoiceLayout } from '../../components/print/PaperInvoiceLayout';
import { useBarcodeSales } from '../../hooks/useBarcodeSales';
import { useBarcodeInventory } from '../../hooks/useBarcodeInventory';
import { useCustomers } from '../../hooks/useCustomers';
import type { BarcodeCheckoutDto, BarcodeInvoice } from '../../common/types/barcode-sales.types';
import type { BarcodeItem } from '../../common/types/barcode-inventory.types';
import { useAuth } from '../../core/context/AuthContext';

const KARAT_MEMORY_STORAGE_KEY = 'gms_barcode_karat_prices';

interface CartBarcodeItem extends BarcodeItem {
  goldPricePerGram: number;
  itemTotal: number;
}

type KaratPriceMap = Record<number, number>;

function loadSessionKaratPrices(): KaratPriceMap {
  try {
    const raw = sessionStorage.getItem(KARAT_MEMORY_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const clean: KaratPriceMap = {};
    for (const [k, v] of Object.entries(parsed)) {
      const karatNum = Number(k);
      const priceNum = Number(v);
      if (Number.isFinite(karatNum) && Number.isFinite(priceNum) && priceNum > 0) {
        clean[karatNum] = priceNum;
      }
    }
    return clean;
  } catch {
    return {};
  }
}

function saveSessionKaratPrices(map: KaratPriceMap): void {
  try {
    sessionStorage.setItem(KARAT_MEMORY_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

const ModalOverlay: React.FC<{ isOpen: boolean; onClose: () => void; title: string; children: React.ReactNode; printFriendly?: boolean }> = ({ isOpen, onClose, title, children, printFriendly = false }) => {
  if (!isOpen) return null;
  return (
    <div className={`fixed inset-0 z-50 flex items-center justify-center ${printFriendly ? 'print:static print:inset-auto print:z-auto print:flex-none print:bg-white' : ''}`}>
      <div className={`absolute inset-0 bg-charcoal/50 backdrop-blur-sm transition-opacity ${printFriendly ? 'print:hidden' : ''}`} onClick={onClose} />
      <div className={`relative w-full ${printFriendly ? 'max-w-4xl bg-gray-50/50' : 'max-w-2xl bg-white'} mx-4 rounded-2xl shadow-2xl border border-gray-100 animate-in fade-in zoom-in-95 max-h-[90vh] flex flex-col ${printFriendly ? 'print:max-w-none print:w-full print:mx-0 print:border-none print:shadow-none print:rounded-none print:max-h-none print:block print:p-8 print:bg-white' : ''}`}>
        <div className={`flex items-center justify-between px-8 py-6 border-b border-gray-100 shrink-0 bg-white rounded-t-2xl ${printFriendly ? 'print:hidden' : ''}`}>
          <h2 className="text-xl font-bold text-charcoal">{title}</h2>
          <button type="button" onClick={onClose} className="p-2 rounded-lg text-gray-400 hover:text-charcoal hover:bg-gray-50 transition-colors cursor-pointer"><X size={20} /></button>
        </div>
        <div className={`p-8 overflow-y-auto ${printFriendly ? 'print:overflow-visible print:p-0' : ''}`}>{children}</div>
      </div>
    </div>
  );
};

export function BarcodeSalesWorkspacePage() {
  const { user } = useAuth();
  const [viewingInvoice, setViewingInvoice] = useState<BarcodeInvoice | null>(null);

  const triggerA5Print = useCallback((invoice: BarcodeInvoice) => {
    setViewingInvoice(invoice);
    window.requestAnimationFrame(() => {
      window.setTimeout(() => {
        window.print();
      }, 60);
    });
  }, []);

  return (
    <div className="p-4 sm:p-8 bg-[#F9FAFB] min-h-screen text-[#1A1A1A] print:p-0 print:min-h-0 print:bg-white" dir="rtl">
      <div className={viewingInvoice ? 'print:hidden' : ''}>
        {/* Header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#1A1A1A]">
              مبيعات الباركود بالفواتير
            </h1>
            <p className="text-gray-500 mt-1 text-sm sm:text-base">
              إدارة المبيعات الفورية وسجل الفواتير
            </p>
          </div>
        </div>

        <CashierTab
          onPreviewInvoice={(inv) => setViewingInvoice(inv)}
          onTriggerPrint={triggerA5Print}
          onClearPrintInvoice={() => setViewingInvoice(null)}
        />
      </div>

      {/* Exact same ModalOverlay + PaperInvoiceLayout print mechanism as /barcode-invoices */}
      <ModalOverlay
        isOpen={!!viewingInvoice}
        onClose={() => setViewingInvoice(null)}
        title="تفاصيل الفاتورة"
        printFriendly={true}
      >
        {viewingInvoice && (() => {
          const customerObj = typeof viewingInvoice.customer === 'object' && viewingInvoice.customer !== null ? viewingInvoice.customer : null;
          const customerName = customerObj?.fullName || customerObj?.name || '---';
          const sellerName =
            (typeof viewingInvoice.createdBy === 'object' ? viewingInvoice.createdBy?.fullName : undefined) ||
            (typeof viewingInvoice.cashier === 'object' ? viewingInvoice.cashier?.fullName : undefined) ||
            (typeof viewingInvoice.seller === 'object' ? viewingInvoice.seller?.fullName : undefined) ||
            (typeof viewingInvoice.soldBy === 'object' ? viewingInvoice.soldBy?.fullName : undefined) ||
            (typeof viewingInvoice.actionBy === 'object' ? viewingInvoice.actionBy?.fullName : undefined) ||
            user?.fullName ||
            '---';

          const fixRounding = (num: number) => {
            const rounded = Math.round(num);
            return Math.abs(num - rounded) < 0.05 ? rounded : num;
          };

          return (
            <div className="flex flex-col items-center justify-center p-6 print:p-0">
              <div className="flex justify-between items-center w-full max-w-3xl mb-6 print:hidden gap-4">
                <div className="flex gap-3"></div>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-6 py-2.5 bg-charcoal text-white hover:bg-black font-bold rounded-xl transition-colors flex items-center gap-2 cursor-pointer"
                >
                  <Printer size={18} /> طباعة
                </button>
              </div>

              <PaperInvoiceLayout
                invoiceNumber={viewingInvoice.invoiceNumber}
                date={new Date(viewingInvoice.createdAt).toLocaleString('ar-EG', { dateStyle: 'short', timeStyle: 'short' })}
                customerName={customerName}
                customerPhone={customerObj?.phone || customerObj?.phoneNumber || ''}
                customerAddress={viewingInvoice.customerCountry || customerObj?.country || customerObj?.address || ''}
                sellerName={sellerName}
                publicToken={viewingInvoice.publicToken}
                totalAmount={fixRounding(viewingInvoice.totalAmount || 0)}
                items={viewingInvoice.items?.map((item) => {
                  const gp = item.goldPricePerGram || 0;
                  const mp = item.makingChargePerGram || 0;
                  const pricePerGram = gp > 0 ? gp : ((item.weight && item.itemTotal ? (item.itemTotal / item.weight) : 0) - mp);
                  return {
                    name: item.title + (item.barcode ? ` (${item.barcode})` : ''),
                    karat: item.karat || '---',
                    weight: item.weight || 0,
                    price: fixRounding(item.itemTotal || 0),
                    pricePerGram: pricePerGram,
                    images: item.images,
                  };
                }) || []}
              />
            </div>
          );
        })()}
      </ModalOverlay>
    </div>
  );
}

// =========================================================================
// CASHIER TAB
// =========================================================================
interface CashierTabProps {
  onPreviewInvoice: (invoice: BarcodeInvoice) => void;
  onTriggerPrint: (invoice: BarcodeInvoice) => void;
  onClearPrintInvoice: () => void;
}

function CashierTab({
  onPreviewInvoice,
  onTriggerPrint,
  onClearPrintInvoice,
}: CashierTabProps) {
  const { scanItem } = useBarcodeInventory();
  const { checkoutBarcodeSale } = useBarcodeSales();
  const { customers } = useCustomers();

  const [scanInput, setScanInput] = useState('');
  const [scanError, setScanError] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);

  const [cart, setCart] = useState<CartBarcodeItem[]>([]);
  const karatPricesRef = useRef<KaratPriceMap>(loadSessionKaratPrices());
  const [lastFocusedBarcode, setLastFocusedBarcode] = useState<string | null>(null);

  const [customerMode, setCustomerMode] = useState<'SELECT' | 'NEW'>('SELECT');
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [newCustomerName, setNewCustomerName] = useState('');
  const [newCustomerPhone, setNewCustomerPhone] = useState('');
  const [newCustomerAddress, setNewCustomerAddress] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const isSubmittingRef = useRef(false);

  const [manualTotalAmount, setManualTotalAmount] = useState<number | ''>('');
  const [isManualTotal, setIsManualTotal] = useState(false);

  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [completedInvoice, setCompletedInvoice] = useState<BarcodeInvoice | null>(null);

  // Refs for deterministic POS keyboard navigation
  const scanInputRef = useRef<HTMLInputElement>(null);
  const goldPriceRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const weightRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const customerSelectRef = useRef<HTMLSelectElement>(null);
  const newCustomerNameRef = useRef<HTMLInputElement>(null);
  const newCustomerPhoneRef = useRef<HTMLInputElement>(null);
  const newCustomerAddressRef = useRef<HTMLInputElement>(null);
  const checkoutButtonRef = useRef<HTMLButtonElement>(null);
  const pendingFocusNewCustomerRef = useRef(false);

  const focusScanner = useCallback(() => {
    window.requestAnimationFrame(() => {
      scanInputRef.current?.focus();
    });
  }, []);

  useEffect(() => {
    focusScanner();
  }, [focusScanner]);

  useEffect(() => {
    if (customerMode === 'NEW' && pendingFocusNewCustomerRef.current) {
      pendingFocusNewCustomerRef.current = false;
      newCustomerNameRef.current?.focus();
    }
  }, [customerMode]);

  const commitKaratPrice = useCallback((karat: number, rawValue: number) => {
    if (!Number.isFinite(rawValue) || rawValue <= 0) return;
    if (karatPricesRef.current[karat] === rawValue) return;
    const next = { ...karatPricesRef.current, [karat]: rawValue };
    karatPricesRef.current = next;
    saveSessionKaratPrices(next);
  }, []);

  const computeItemTotal = useCallback(
    (weight: number, goldPricePerGram: number, makingChargePerGram: number) =>
      parseFloat(((weight * goldPricePerGram) + (weight * makingChargePerGram)).toFixed(2)),
    []
  );

  const handleScan = async (e: React.FormEvent) => {
    e.preventDefault();
    const barcode = scanInput.trim();
    if (!barcode || isScanning) return;

    if (cart.some((c) => c.barcode === barcode)) {
      setScanError('القطعة موجودة بالفعل في السلة');
      setScanInput('');
      focusScanner();
      return;
    }

    setIsScanning(true);
    setScanError(null);
    setCheckoutError(null);

    try {
      const item = await scanItem(barcode);
      if (item.status !== 'AVAILABLE') {
        setScanError('القطعة مباعة أو غير متاحة');
      } else {
        const savedPrice = karatPricesRef.current[item.karat] || 0;
        const making = item.makingChargePerGram || 0;
        const itemTotal = computeItemTotal(item.netWeight, savedPrice, making);

        setCart((prev) => [
          ...prev,
          {
            ...item,
            goldPricePerGram: savedPrice,
            itemTotal,
          },
        ]);
        setIsManualTotal(false);
        setLastFocusedBarcode(item.barcode);
      }
    } catch {
      setScanError('الباركود غير موجود');
    } finally {
      setIsScanning(false);
      setScanInput('');
      focusScanner();
    }
  };

  const removeFromCart = (barcode: string) => {
    setCart((prev) => prev.filter((c) => c.barcode !== barcode));
    setIsManualTotal(false);
  };

  const updateCartItem = (
    barcode: string,
    field: 'goldPricePerGram' | 'makingChargePerGram' | 'itemTotal' | 'netWeight',
    value: number
  ) => {
    const safeVal = Number.isFinite(value) && value >= 0 ? value : 0;

    setCart((prev) =>
      prev.map((c) => {
        if (c.barcode !== barcode) return c;
        const updatedItem: CartBarcodeItem = { ...c, [field]: safeVal };

        if (field === 'itemTotal') {
          const gp = c.goldPricePerGram || 0;
          updatedItem.makingChargePerGram =
            c.netWeight > 0 ? parseFloat((safeVal / c.netWeight - gp).toFixed(2)) : 0;
          updatedItem.itemTotal = safeVal;
        } else if (field === 'netWeight') {
          updatedItem.itemTotal = computeItemTotal(
            safeVal,
            c.goldPricePerGram || 0,
            c.makingChargePerGram || 0
          );
        } else if (field === 'goldPricePerGram') {
          updatedItem.itemTotal = computeItemTotal(
            c.netWeight,
            safeVal,
            c.makingChargePerGram || 0
          );
        } else {
          updatedItem.itemTotal = computeItemTotal(
            c.netWeight,
            c.goldPricePerGram || 0,
            safeVal
          );
        }

        return updatedItem;
      })
    );
  };

  const focusGoldPriceByIndex = useCallback(
    (idx: number) => {
      const target = cart[idx];
      if (!target) return;
      const input = goldPriceRefs.current[target.barcode];
      if (input) {
        input.focus();
        input.select();
        setLastFocusedBarcode(target.barcode);
      }
    },
    [cart]
  );

  const focusNewCustomerName = useCallback(() => {
    if (customerMode === 'NEW' && newCustomerNameRef.current) {
      newCustomerNameRef.current.focus();
    } else {
      pendingFocusNewCustomerRef.current = true;
      setCustomerMode('NEW');
    }
  }, [customerMode]);

  const totalWeight = cart.reduce((sum, item) => sum + item.netWeight, 0);
  const autoGrandTotal = cart.reduce((sum, item) => sum + item.itemTotal, 0);

  const handleCheckout = useCallback(async () => {
    if (isSubmittingRef.current || cart.length === 0) return;
    setCheckoutError(null);

    // Quick validation of weights and gold prices
    const zeroWeightItem = cart.find((item) => !item.netWeight || item.netWeight <= 0);
    if (zeroWeightItem) {
      setCheckoutError(`يرجى إدخال وزن صحيح للقطعة (${zeroWeightItem.title})`);
      weightRefs.current[zeroWeightItem.barcode]?.focus();
      weightRefs.current[zeroWeightItem.barcode]?.select();
      return;
    }

    const zeroPriceItem = cart.find((item) => !item.goldPricePerGram || item.goldPricePerGram <= 0);
    if (zeroPriceItem) {
      setCheckoutError(`يرجى إدخال سعر الذهب/ج للقطعة (${zeroPriceItem.title} - عيار ${zeroPriceItem.karat})`);
      goldPriceRefs.current[zeroPriceItem.barcode]?.focus();
      goldPriceRefs.current[zeroPriceItem.barcode]?.select();
      return;
    }

    if (isManualTotal && (!manualTotalAmount || Number(manualTotalAmount) <= 0)) {
      setCheckoutError('يرجى إدخال مبلغ إجمالي يدوي صحيح أكبر من صفر');
      return;
    }

    if (customerMode === 'SELECT' && !selectedCustomerId) {
      setCheckoutError('برجاء اختيار العميل المسجل أو التبديل إلى "عميل جديد"');
      customerSelectRef.current?.focus();
      return;
    }

    if (customerMode === 'NEW' && !newCustomerName.trim()) {
      setCheckoutError('برجاء إدخال اسم العميل أولاً');
      newCustomerNameRef.current?.focus();
      return;
    }

    isSubmittingRef.current = true;
    setIsSubmitting(true);

    try {
      const payload: BarcodeCheckoutDto = {
        items: cart.map((c) => {
          let finalMakingCharge = c.makingChargePerGram || 0;
          let finalItemPrice = c.itemTotal;
          if (isManualTotal && manualTotalAmount !== '' && autoGrandTotal > 0 && c.netWeight > 0) {
            const ratio = Number(manualTotalAmount) / autoGrandTotal;
            finalItemPrice = c.itemTotal * ratio;
            finalMakingCharge = finalItemPrice / c.netWeight - c.goldPricePerGram;
          }
          return {
            barcode: c.barcode,
            goldPricePerGram: parseFloat(c.goldPricePerGram.toFixed(2)),
            makingChargePerGram: parseFloat(finalMakingCharge.toFixed(2)),
            finalPrice: parseFloat(finalItemPrice.toFixed(2)),
          };
        }),
      };

      if (customerMode === 'SELECT' && selectedCustomerId) {
        payload.customerId = selectedCustomerId;
        const selectedCustomerObj = customers.find(
          (c) => c._id === selectedCustomerId || (c as { id?: string }).id === selectedCustomerId
        );
        if (selectedCustomerObj) {
          payload.customerName = selectedCustomerObj.fullName;
          if (selectedCustomerObj.phoneNumber) payload.phoneNumber = selectedCustomerObj.phoneNumber;
          if (selectedCustomerObj.address) payload.country = selectedCustomerObj.address;
        } else {
          payload.customerName = 'عميل مسجل';
        }
      } else if (customerMode === 'NEW' && newCustomerName.trim()) {
        payload.customerName = newCustomerName.trim();
        if (newCustomerPhone.trim()) {
          payload.phoneNumber = newCustomerPhone.trim();
        }
        if (newCustomerAddress.trim()) {
          payload.country = newCustomerAddress.trim();
        }
      }

      const invoice = await checkoutBarcodeSale(payload);
      setCompletedInvoice(invoice);

      // Reset cart & customer fields for the next sale
      setCart([]);
      setLastFocusedBarcode(null);
      setSelectedCustomerId('');
      setNewCustomerName('');
      setNewCustomerPhone('');
      setNewCustomerAddress('');
      setIsManualTotal(false);
      setManualTotalAmount('');
      focusScanner();
    } catch (err: unknown) {
      const apiErr = err as {
        response?: { data?: { message?: string | string[] } };
        message?: string;
      };
      const msg = apiErr.response?.data?.message;
      let errorText = 'حدث خطأ أثناء إتمام البيع';
      if (Array.isArray(msg)) {
        errorText = msg.join(' • ');
      } else if (typeof msg === 'string' && msg.trim()) {
        errorText = msg;
      } else if (apiErr.message) {
        errorText = apiErr.message;
      }
      setCheckoutError(errorText);
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  }, [
    autoGrandTotal,
    cart,
    checkoutBarcodeSale,
    customerMode,
    customers,
    focusScanner,
    isManualTotal,
    manualTotalAmount,
    newCustomerAddress,
    newCustomerName,
    newCustomerPhone,
    selectedCustomerId,
  ]);

  // Workspace keyboard shortcuts: Alt + ↑/↓ between item gold prices, Ctrl + Enter to checkout
  const handleWorkspaceKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.altKey && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      if (cart.length === 0) return;
      e.preventDefault();
      const activeEl = document.activeElement;
      const currentIdx = cart.findIndex((item) => goldPriceRefs.current[item.barcode] === activeEl);

      if (currentIdx === -1) {
        focusGoldPriceByIndex(e.key === 'ArrowDown' ? 0 : cart.length - 1);
        return;
      }

      const nextIdx =
        e.key === 'ArrowDown'
          ? (currentIdx + 1) % cart.length
          : (currentIdx - 1 + cart.length) % cart.length;
      focusGoldPriceByIndex(nextIdx);
      return;
    }

    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      if (cart.length > 0 && !isSubmittingRef.current) {
        e.preventDefault();
        handleCheckout();
      }
    }
  };

  const startNewInvoice = () => {
    setCompletedInvoice(null);
    onClearPrintInvoice();
    setCheckoutError(null);
    focusScanner();
  };

  return (
    <div className="space-y-4" onKeyDown={handleWorkspaceKeyDown}>
      {/* Non-blocking Success Toast / Banner with A5 Print & New Invoice actions */}
      {completedInvoice && (
        <div
          role="status"
          className="bg-emerald-50 border border-emerald-200 rounded-xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm animate-in fade-in slide-in-from-top-2"
        >
          <div className="flex items-start sm:items-center gap-3">
            <div className="p-2 rounded-lg bg-emerald-100 text-emerald-700 shrink-0">
              <CheckCircle size={22} />
            </div>
            <div>
              <p className="font-bold text-emerald-900 text-base">
                تم إتمام البيع بنجاح — فاتورة رقم{' '}
                <span dir="ltr" className="font-black">
                  #{completedInvoice.invoiceNumber}
                </span>
              </p>
              <p className="text-xs sm:text-sm text-emerald-700 mt-0.5">
                الإجمالي:{' '}
                <span className="font-bold tabular-nums">
                  {Math.round(completedInvoice.totalAmount || 0).toLocaleString('en-US')} ج.م
                </span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onTriggerPrint(completedInvoice)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1A1A1A] hover:bg-black text-white font-bold text-sm transition-colors cursor-pointer shadow-sm"
            >
              <Printer size={16} />
              <span>طباعة A5</span>
            </button>
            <button
              type="button"
              onClick={() => onPreviewInvoice(completedInvoice)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white border border-[#C9A84C] text-[#9c7d29] hover:bg-[#C9A84C] hover:text-white font-bold text-sm transition-colors cursor-pointer"
            >
              <Eye size={16} />
              <span>معاينة</span>
            </button>
            <button
              type="button"
              onClick={startNewInvoice}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white border border-emerald-300 text-emerald-800 hover:bg-emerald-100 font-bold text-sm transition-colors cursor-pointer"
            >
              <PlusCircle size={16} />
              <span>فاتورة جديدة</span>
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Right (Start in RTL): Cart & Scanner */}
        <div className="lg:col-span-2 bg-white rounded-xl shadow-sm border border-gray-100 p-5 sm:p-6 flex flex-col min-h-[600px]">
          {/* Scanner */}
          <form onSubmit={handleScan} className="relative mb-4">
            <input
              ref={scanInputRef}
              type="text"
              value={scanInput}
              onChange={(e) => setScanInput(e.target.value)}
              placeholder="مرر الباركود هنا..."
              aria-label="إدخال الباركود"
              className="w-full pl-4 pr-12 py-4 bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-[#C9A84C] focus:border-transparent transition-all outline-none font-mono text-lg text-left"
              dir="ltr"
            />
            <ScanLine className="absolute right-4 top-4.5 text-[#C9A84C] pointer-events-none" size={24} />
            {scanError && (
              <p className="text-red-600 text-sm font-semibold mt-2 flex items-center gap-1.5">
                <AlertCircle size={15} />
                <span>{scanError}</span>
              </p>
            )}
          </form>

          {/* Cart Table */}
          <div className="flex-1 overflow-auto border rounded-xl border-gray-100">
            <table className="w-full text-right">
              <thead className="bg-gray-50 border-b border-gray-100 text-gray-500 font-medium sticky top-0 z-10">
                <tr>
                  <th className="px-4 py-3">الباركود</th>
                  <th className="px-4 py-3">القطعة</th>
                  <th className="px-4 py-3">الوزن</th>
                  <th className="px-4 py-3">سعر الذهب/ج</th>
                  <th className="px-4 py-3">المصنعية/ج</th>
                  <th className="px-4 py-3">الإجمالي</th>
                  <th className="px-4 py-3 text-center">حذف</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {cart.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-12 text-center text-gray-400">
                      السلة فارغة. قم بمسح باركود لإضافة قطع.
                    </td>
                  </tr>
                ) : (
                  cart.map((item) => {
                    let displayItemTotal = item.itemTotal;
                    let displayMakingCharge = item.makingChargePerGram || 0;

                    if (
                      isManualTotal &&
                      manualTotalAmount !== '' &&
                      autoGrandTotal > 0 &&
                      item.netWeight > 0
                    ) {
                      const ratio = Number(manualTotalAmount) / autoGrandTotal;
                      displayItemTotal = item.itemTotal * ratio;
                      displayMakingCharge =
                        displayItemTotal / item.netWeight - item.goldPricePerGram;
                    }

                    const needsPrice = !item.goldPricePerGram || item.goldPricePerGram <= 0;

                    return (
                      <tr
                        key={item.barcode}
                        className="hover:bg-gray-50/80 transition-colors border-b border-gray-100 last:border-none"
                      >
                        <td className="px-4 py-4 font-mono text-sm font-bold text-amber-700 bg-amber-50/40 whitespace-nowrap">
                          {item.barcode}
                        </td>
                        <td className="px-4 py-4">
                          <div className="font-bold text-base text-gray-800">{item.title}</div>
                          <span className="inline-block mt-1 text-[11px] font-bold px-2 py-0.5 rounded bg-amber-100/70 text-amber-800">
                            عيار {item.karat}
                          </span>
                        </td>
                        <td className="px-4 py-4">
                          <input
                            ref={(el) => {
                              weightRefs.current[item.barcode] = el;
                            }}
                            type="number"
                            min="0"
                            step="0.01"
                            tabIndex={-1}
                            onFocus={(e) => e.currentTarget.select()}
                            className="w-24 p-2 border-2 border-gray-200 bg-white text-gray-800 rounded-lg text-center font-black text-lg focus:ring-2 focus:ring-[#C9A84C] focus:border-[#C9A84C] outline-none transition-all shadow-inner"
                            value={item.netWeight === 0 ? '' : item.netWeight}
                            onChange={(e) => {
                              setIsManualTotal(false);
                              updateCartItem(
                                item.barcode,
                                'netWeight',
                                parseFloat(e.target.value) || 0
                              );
                            }}
                            dir="ltr"
                          />
                        </td>
                        <td className="px-4 py-4">
                          <input
                            ref={(el) => {
                              goldPriceRefs.current[item.barcode] = el;
                            }}
                            type="number"
                            min="0"
                            placeholder={`عيار ${item.karat}`}
                            aria-label={`سعر الذهب/ج لـ ${item.title}`}
                            onFocus={(e) => {
                              e.currentTarget.select();
                              setLastFocusedBarcode(item.barcode);
                            }}
                            onBlur={(e) => {
                              commitKaratPrice(item.karat, parseFloat(e.currentTarget.value) || 0);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                commitKaratPrice(item.karat, parseFloat(e.currentTarget.value) || 0);
                              } else if (e.key === 'Tab' && !e.shiftKey) {
                                e.preventDefault();
                                commitKaratPrice(item.karat, parseFloat(e.currentTarget.value) || 0);
                                focusNewCustomerName();
                              }
                            }}
                            className={`w-28 p-2 border-2 rounded-lg text-center font-bold text-lg focus:ring-2 outline-none transition-all shadow-inner ${needsPrice
                              ? 'border-amber-400 bg-amber-50 text-amber-900 focus:ring-amber-400 focus:border-amber-500'
                              : 'border-blue-200 bg-blue-50 text-blue-800 focus:ring-blue-400 focus:border-blue-400'
                              }`}
                            value={item.goldPricePerGram || ''}
                            onChange={(e) => {
                              setIsManualTotal(false);
                              updateCartItem(
                                item.barcode,
                                'goldPricePerGram',
                                parseFloat(e.target.value) || 0
                              );
                            }}
                            dir="ltr"
                          />
                        </td>
                        <td className="px-4 py-4">
                          <input
                            type="number"
                            min="0"
                            tabIndex={-1}
                            onFocus={(e) => e.currentTarget.select()}
                            className={`w-28 p-2 border-2 rounded-lg text-center font-bold text-lg focus:ring-2 outline-none transition-all shadow-inner ${isManualTotal
                              ? 'bg-amber-100 text-amber-700 border-amber-300 focus:ring-amber-400'
                              : 'bg-purple-50 text-purple-800 border-purple-200 focus:ring-purple-400 focus:border-purple-400'
                              }`}
                            value={
                              isManualTotal
                                ? displayMakingCharge.toFixed(2)
                                : item.makingChargePerGram || ''
                            }
                            onChange={(e) => {
                              setIsManualTotal(false);
                              updateCartItem(
                                item.barcode,
                                'makingChargePerGram',
                                parseFloat(e.target.value) || 0
                              );
                            }}
                            dir="ltr"
                          />
                        </td>
                        <td className="px-4 py-4 font-bold text-[#1A1A1A]">
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            tabIndex={-1}
                            onFocus={(e) => e.currentTarget.select()}
                            className={`w-32 p-2 border-2 rounded-xl text-center font-black text-xl focus:ring-2 outline-none transition-all shadow-inner ${isManualTotal
                              ? 'bg-amber-100 text-amber-700 border-amber-300 focus:ring-amber-400'
                              : 'bg-emerald-50 text-emerald-800 border-emerald-300 focus:ring-emerald-400 focus:border-emerald-400'
                              }`}
                            value={
                              isManualTotal ? displayItemTotal.toFixed(2) : item.itemTotal || ''
                            }
                            onChange={(e) => {
                              setIsManualTotal(false);
                              updateCartItem(
                                item.barcode,
                                'itemTotal',
                                parseFloat(e.target.value) || 0
                              );
                            }}
                            dir="ltr"
                          />
                        </td>
                        <td className="px-4 py-4 text-center">
                          <button
                            type="button"
                            tabIndex={-1}
                            onClick={() => removeFromCart(item.barcode)}
                            aria-label={`حذف ${item.title}`}
                            className="p-2 text-red-500 hover:text-white hover:bg-red-500 rounded-lg transition-colors border border-transparent hover:border-red-600 shadow-sm cursor-pointer"
                          >
                            <Trash2 size={20} />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Left (End in RTL): Checkout Panel */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 flex flex-col h-full">
          <h2 className="text-xl font-bold text-[#1A1A1A] mb-6 flex items-center gap-2">
            <ShoppingCart className="text-[#C9A84C]" /> ملخص الفاتورة
          </h2>

          {/* Customer Selector */}
          <div className="mb-6">
            <div className="flex bg-gray-50 p-1 rounded-lg mb-4">
              <button
                type="button"
                tabIndex={-1}
                onClick={() => {
                  setCustomerMode('SELECT');
                  setCheckoutError(null);
                }}
                className={`flex-1 py-1.5 text-sm font-medium rounded-md transition-all cursor-pointer ${customerMode === 'SELECT' ? 'bg-white text-[#C9A84C] shadow-sm' : 'text-gray-500'
                  }`}
              >
                عميل مسجل
              </button>
              <button
                type="button"
                tabIndex={-1}
                onClick={() => {
                  setCustomerMode('NEW');
                  setCheckoutError(null);
                }}
                className={`flex-1 py-1.5 text-sm font-medium rounded-md transition-all cursor-pointer ${customerMode === 'NEW' ? 'bg-white text-[#C9A84C] shadow-sm' : 'text-gray-500'
                  }`}
              >
                عميل جديد
              </button>
            </div>

            {customerMode === 'SELECT' ? (
              <select
                ref={customerSelectRef}
                value={selectedCustomerId}
                onChange={(e) => {
                  setSelectedCustomerId(e.target.value);
                  setCheckoutError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Tab' && e.shiftKey && cart.length > 0) {
                    e.preventDefault();
                    const targetBarcode = lastFocusedBarcode || cart[0].barcode;
                    const idx = Math.max(
                      0,
                      cart.findIndex((c) => c.barcode === targetBarcode)
                    );
                    focusGoldPriceByIndex(idx);
                  } else if (e.key === 'Tab' && !e.shiftKey) {
                    e.preventDefault();
                    checkoutButtonRef.current?.focus();
                  }
                }}
                className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-lg focus:ring-2 focus:ring-[#C9A84C] outline-none"
              >
                <option value="">-- اختر عميلاً --</option>
                {customers.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.fullName} ({c.phoneNumber})
                  </option>
                ))}
              </select>
            ) : (
              <div className="space-y-3">
                <input
                  ref={newCustomerNameRef}
                  type="text"
                  placeholder="اسم العميل *"
                  value={newCustomerName}
                  onChange={(e) => {
                    setNewCustomerName(e.target.value);
                    setCheckoutError(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Tab' && e.shiftKey && cart.length > 0) {
                      e.preventDefault();
                      const targetBarcode = lastFocusedBarcode || cart[0].barcode;
                      const idx = Math.max(
                        0,
                        cart.findIndex((c) => c.barcode === targetBarcode)
                      );
                      focusGoldPriceByIndex(idx);
                    }
                  }}
                  className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg outline-none focus:ring-2 focus:ring-[#C9A84C] focus:bg-white"
                />
                <input
                  ref={newCustomerPhoneRef}
                  type="tel"
                  placeholder="رقم الهاتف (اختياري)"
                  value={newCustomerPhone}
                  onChange={(e) => setNewCustomerPhone(e.target.value)}
                  className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg outline-none focus:ring-2 focus:ring-[#C9A84C] focus:bg-white text-left"
                  dir="ltr"
                />
                <input
                  ref={newCustomerAddressRef}
                  type="text"
                  placeholder="العنوان / البلد (اختياري)"
                  value={newCustomerAddress}
                  onChange={(e) => setNewCustomerAddress(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Tab' && !e.shiftKey) {
                      e.preventDefault();
                      checkoutButtonRef.current?.focus();
                    }
                  }}
                  className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg outline-none focus:ring-2 focus:ring-[#C9A84C] focus:bg-white"
                />
              </div>
            )}
          </div>

          {checkoutError && (
            <div
              role="alert"
              className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-bold flex items-start gap-2"
            >
              <AlertCircle size={18} className="shrink-0 mt-0.5" />
              <span className="flex-1">{checkoutError}</span>
              <button
                type="button"
                tabIndex={-1}
                onClick={() => setCheckoutError(null)}
                className="text-red-400 hover:text-red-700 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
          )}

          {/* Totals */}
          <div className="mt-auto bg-[#1A1A1A] dark:bg-[#1B2C47] text-white p-6 rounded-xl shadow-lg border border-[#333] dark:border-[#D4AF37]/38">
            <div className="flex justify-between items-center mb-4 text-gray-300 dark:text-[#94A3B8]">
              <span>عدد القطع</span>
              <span className="font-bold text-white dark:text-[#F3F5F8] text-lg tabular-nums">{cart.length}</span>
            </div>
            <div className="flex justify-between items-center mb-4 text-gray-300 dark:text-[#94A3B8]">
              <span>إجمالي الجرامات</span>
              <span className="font-bold text-[#C9A84C] dark:text-[#E5C158] text-lg tabular-nums" dir="ltr">{totalWeight.toFixed(2)}g</span>
            </div>
            <hr className="border-gray-700 dark:border-white/10 my-4" />
            <div className="flex flex-col gap-2">
              <div className="flex justify-between items-center text-xl font-bold">
                <span className="dark:text-[#F3F5F8]">المبلغ المطلوب</span>
                {isManualTotal ? (
                  <button
                    type="button"
                    tabIndex={-1}
                    className="text-xs font-bold text-amber-400 cursor-pointer hover:text-amber-300 underline underline-offset-2"
                    onClick={() => setIsManualTotal(false)}
                  >
                    ✏️ يدوي (عودة للتلقائي)
                  </button>
                ) : (
                  <span className="text-xs text-gray-400 dark:text-[#94A3B8] font-normal">تلقائي</span>
                )}
              </div>
              <div className="relative mt-2">
                <input
                  type="text"
                  tabIndex={-1}
                  value={
                    isManualTotal
                      ? manualTotalAmount !== ''
                        ? Number(manualTotalAmount).toLocaleString('en-US')
                        : ''
                      : autoGrandTotal > 0
                        ? autoGrandTotal.toLocaleString('en-US')
                        : ''
                  }
                  onChange={(e) => {
                    setIsManualTotal(true);
                    const val = e.target.value.replace(/,/g, '');
                    if (val === '') {
                      setManualTotalAmount('');
                    } else if (!isNaN(Number(val))) {
                      setManualTotalAmount(Number(val));
                    }
                  }}
                  className={`pos-total-input w-full text-6xl sm:text-7xl tracking-wider font-black text-center py-5 rounded-xl border-2 focus:outline-none transition-colors tabular-nums ${isManualTotal
                    ? 'border-[#E5C158] bg-[#D4AF37]/15 text-[#F0D06B]'
                    : 'border-transparent bg-transparent text-[#E5C158]'
                    }`}
                  dir="ltr"
                  placeholder="0"
                />
                <span className="absolute bottom-5 left-4 text-2xl text-[#E5C158] font-black pointer-events-none">
                  ج.م
                </span>
              </div>
              {isManualTotal && autoGrandTotal > 0 && Number(manualTotalAmount) > 0 && (
                <div className="mt-2 p-2.5 bg-[#D4AF37]/14 border border-[#D4AF37]/35 rounded-lg text-xs font-bold text-[#F0D06B] flex justify-between tabular-nums">
                  <span>الأصلي: {parseFloat(autoGrandTotal.toFixed(2)).toLocaleString()} ج.م</span>
                  <span dir="ltr">
                    {(Number(manualTotalAmount) - autoGrandTotal).toLocaleString()} ج.م (فرق)
                  </span>
                </div>
              )}
            </div>
          </div>

          <button
            ref={checkoutButtonRef}
            type="button"
            disabled={cart.length === 0 || isSubmitting}
            onClick={handleCheckout}
            className={`w-full mt-6 py-4 text-lg flex items-center justify-center gap-2 px-6 rounded-xl transition-all font-bold shadow-sm ${
              cart.length === 0 || isSubmitting
                ? 'bg-gray-200 text-gray-500 dark:bg-[#213656] dark:text-[#7084A2] dark:border dark:border-white/10 cursor-not-allowed'
                : 'bg-[#C9A84C] hover:bg-[#D4AF37] text-white dark:bg-[#E5C158] dark:hover:bg-[#F0D06B] dark:text-[#141109] cursor-pointer shadow-md'
            }`}
          >
            <CheckCircle size={19} />
            <span>{isSubmitting ? 'جاري التنفيذ...' : 'إتمام البيع وطباعة الفاتورة'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

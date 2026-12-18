import React, { useState, useEffect } from 'react';
import { PaperInvoiceLayout } from '../../components/print/PaperInvoiceLayout';
import { CompactPagination } from '../../components/common/CompactPagination';
import { useTranslation } from 'react-i18next';
import {
  FileText,
  Search,
  AlertCircle,
  Calendar,
  CheckCircle2,
  XCircle,
  Eye,
  X,
  User,
  Printer,
  ArrowUpDown,
  RotateCcw,
} from 'lucide-react';
import { useAuth } from '../../core/context/AuthContext';
import { useBarcodeSales } from '../../hooks/useBarcodeSales';
import type {
  BarcodeInvoice,
  BarcodeInvoiceCustomer,
  BarcodeInvoicePageSize,
  BarcodeInvoiceSort,
  BarcodeInvoiceStatusFilter,
  BarcodeInvoiceUserRef,
  BarcodeInvoicesQueryParams,
} from '../../common/types/barcode-sales.types';

function getCustomerObj(customer: BarcodeInvoice['customer']): BarcodeInvoiceCustomer | null {
  return typeof customer === 'object' && customer !== null ? customer : null;
}

function getUserFullName(ref: BarcodeInvoiceUserRef | string | undefined): string | undefined {
  if (!ref || typeof ref === 'string') return undefined;
  return ref.fullName;
}

const ModalOverlay: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  printFriendly?: boolean;
}> = ({ isOpen, onClose, title, children, printFriendly = false }) => {
  if (!isOpen) return null;
  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center ${printFriendly ? 'print:static print:inset-auto print:z-auto print:flex-none print:bg-white' : ''
        }`}
    >
      <div
        className={`absolute inset-0 bg-charcoal/50 backdrop-blur-sm transition-opacity ${printFriendly ? 'print:hidden' : ''
          }`}
        onClick={onClose}
      />
      <div
        className={`relative w-full ${printFriendly ? 'max-w-4xl bg-gray-50/50' : 'max-w-2xl bg-white'
          } mx-4 rounded-2xl shadow-2xl border border-gray-100 animate-in fade-in zoom-in-95 max-h-[90vh] flex flex-col ${printFriendly
            ? 'print:max-w-none print:w-full print:mx-0 print:border-none print:shadow-none print:rounded-none print:max-h-none print:block print:p-8 print:bg-white'
            : ''
          }`}
      >
        <div
          className={`flex items-center justify-between px-6 sm:px-8 py-5 border-b border-gray-100 shrink-0 bg-white rounded-t-2xl ${printFriendly ? 'print:hidden' : ''
            }`}
        >
          <h2 className="text-xl font-bold text-charcoal">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-gray-400 hover:text-charcoal hover:bg-gray-50 transition-colors cursor-pointer"
          >
            <X size={20} />
          </button>
        </div>
        <div className={`p-6 sm:p-8 overflow-y-auto ${printFriendly ? 'print:overflow-visible print:p-0' : ''}`}>
          {children}
        </div>
      </div>
    </div>
  );
};

const InvoiceSkeletonRows: React.FC<{ count: number }> = ({ count }) => (
  <>
    {Array.from({ length: count }).map((_, idx) => (
      <tr
        key={`skeleton-${idx}`}
        className={`h-[68px] ${idx % 2 === 0 ? 'bg-white' : 'bg-[#f4f7f4]/60'} border-b border-gray-100 last:border-0`}
        aria-hidden="true"
      >
        <td className="px-4 sm:px-6 py-3">
          <div className="h-8 w-24 rounded-md bg-gray-200/70 animate-pulse" />
        </td>
        <td className="px-4 sm:px-6 py-3">
          <div className="h-5 w-24 rounded bg-gray-200/70 animate-pulse" />
        </td>
        <td className="px-4 sm:px-6 py-3">
          <div className="h-8 w-36 rounded-lg bg-gray-200/70 animate-pulse" />
        </td>
        <td className="px-4 sm:px-6 py-3">
          <div className="flex items-center gap-1">
            <div className="w-8 h-8 rounded bg-gray-200/70 animate-pulse" />
            <div className="w-8 h-8 rounded bg-gray-200/60 animate-pulse" />
          </div>
        </td>
        <td className="px-4 sm:px-6 py-3">
          <div className="h-8 w-20 rounded-lg bg-amber-100/60 animate-pulse" />
        </td>
        <td className="px-4 sm:px-6 py-3">
          <div className="h-8 w-28 rounded-lg bg-emerald-100/60 animate-pulse" />
        </td>
        <td className="px-4 sm:px-6 py-3">
          <div className="h-7 w-20 rounded-md bg-gray-200/70 animate-pulse" />
        </td>
        <td className="px-4 sm:px-6 py-3">
          <div className="flex justify-center">
            <div className="h-8 w-16 rounded-lg bg-gray-200/70 animate-pulse" />
          </div>
        </td>
      </tr>
    ))}
  </>
);

export const BarcodeInvoicesPage: React.FC = () => {
  const { i18n } = useTranslation();
  const isRtl = i18n.language.startsWith('ar');
  const { user } = useAuth();

  const {
    invoices,
    total,
    page: serverPage,
    totalPages,
    isLoading,
    error,
    fetchInvoices,
    cancelBarcodeInvoice,
  } = useBarcodeSales();

  const [queryState, setQueryState] = useState<BarcodeInvoicesQueryParams>({
    page: 1,
    limit: 10 as BarcodeInvoicePageSize,
    status: 'ACTIVE',
    sort: '-createdAt',
    search: '',
  });
  const [searchInput, setSearchInput] = useState('');

  const [viewingInvoice, setViewingInvoice] = useState<BarcodeInvoice | null>(null);
  const [cancelConfirmInvoice, setCancelConfirmInvoice] = useState<BarcodeInvoice | null>(null);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);

  // Debounce search input (350ms) before triggering server fetch
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const trimmed = searchInput.trim();
      setQueryState((prev) => {
        if ((prev.search || '') === trimmed) return prev;
        return { ...prev, search: trimmed, page: 1 };
      });
    }, 350);

    return () => window.clearTimeout(timer);
  }, [searchInput]);

  // Fetch current batch whenever query parameters change
  useEffect(() => {
    fetchInvoices(queryState);
  }, [queryState, fetchInvoices]);

  const handleTabChange = (status: BarcodeInvoiceStatusFilter) => {
    setQueryState((prev) => (prev.status === status ? prev : { ...prev, status, page: 1 }));
  };

  const handleSortChange = (sort: BarcodeInvoiceSort) => {
    setQueryState((prev) => (prev.sort === sort ? prev : { ...prev, sort, page: 1 }));
  };

  const handlePageChange = (newPage: number) => {
    setQueryState((prev) => (prev.page === newPage ? prev : { ...prev, page: newPage }));
  };

  const handlePageSizeChange = (newLimit: number) => {
    const validLimit = ([10, 20, 50].includes(newLimit) ? newLimit : 10) as BarcodeInvoicePageSize;
    setQueryState((prev) => ({ ...prev, limit: validLimit, page: 1 }));
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const trimmed = searchInput.trim();
      setQueryState((prev) =>
        (prev.search || '') === trimmed ? prev : { ...prev, search: trimmed, page: 1 }
      );
    }
  };

  const handleClearSearch = () => {
    setSearchInput('');
    setQueryState((prev) => (prev.search ? { ...prev, search: '', page: 1 } : prev));
  };

  const handleConfirmCancel = async () => {
    if (!cancelConfirmInvoice || isCancelling) return;
    setIsCancelling(true);
    try {
      await cancelBarcodeInvoice(cancelConfirmInvoice._id);
      setCancelConfirmInvoice(null);
      setViewingInvoice(null);
      const nextPage =
        invoices.length <= 1 && queryState.page > 1 ? queryState.page - 1 : queryState.page;
      if (nextPage !== queryState.page) {
        setQueryState((prev) => ({ ...prev, page: nextPage }));
      } else {
        await fetchInvoices(queryState, { forceRefresh: true });
      }
    } finally {
      setIsCancelling(false);
    }
  };

  const currentPage = serverPage || queryState.page;

  return (
    <div className="w-full max-w-full space-y-6 relative" dir={isRtl ? 'rtl' : 'ltr'}>
      <div className={`w-full space-y-6 ${viewingInvoice ? 'print:hidden' : ''}`}>
        {/* Page Header */}
        <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-theme-sales/10 text-theme-sales shrink-0">
              <FileText size={24} />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-charcoal">فواتير الباركود</h1>
              <p className="text-gray-400 text-sm mt-1">إدارة فواتير بيع الباركود وعرض تفاصيلها</p>
            </div>
          </div>
        </div>

        {error && (
          <div className="flex items-center justify-between gap-3 p-4 bg-red-50 text-red-600 rounded-xl border border-red-100">
            <div className="flex items-center gap-3">
              <AlertCircle size={18} className="shrink-0" />
              <span className="text-sm font-medium">{error}</span>
            </div>
            <button
              type="button"
              onClick={() => fetchInvoices(queryState, { forceRefresh: true })}
              className="px-3 py-1.5 text-xs font-bold bg-white border border-red-200 rounded-lg hover:bg-red-100/50 transition-colors cursor-pointer shrink-0"
            >
              إعادة المحاولة
            </button>
          </div>
        )}

        {/* Main Responsive Full-Width Card */}
        <div className="w-full max-w-full bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
          {/* Filters & Search Toolbar */}
          <div className="w-full flex flex-col lg:flex-row lg:items-center justify-between border-b border-gray-100 bg-gray-50/40 px-4 sm:px-6 py-4 gap-4">
            <div
              className="inline-flex p-1 bg-gray-100/90 rounded-lg self-start shrink-0"
              role="tablist"
              aria-label="حالة الفواتير"
            >
              <button
                type="button"
                role="tab"
                aria-selected={queryState.status === 'ACTIVE'}
                onClick={() => handleTabChange('ACTIVE')}
                className={`px-4 py-1.5 rounded-md text-sm font-bold transition-all whitespace-nowrap cursor-pointer ${queryState.status === 'ACTIVE'
                  ? 'bg-white text-charcoal shadow-sm'
                  : 'text-gray-500 hover:text-charcoal'
                  }`}
              >
                فواتير مكتملة
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={queryState.status === 'CANCELLED'}
                onClick={() => handleTabChange('CANCELLED')}
                className={`px-4 py-1.5 rounded-md text-sm font-bold transition-all whitespace-nowrap cursor-pointer ${queryState.status === 'CANCELLED'
                  ? 'bg-white text-charcoal shadow-sm'
                  : 'text-gray-500 hover:text-charcoal'
                  }`}
              >
                فواتير ملغاة
              </button>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full lg:w-auto lg:flex-1 lg:max-w-2xl lg:justify-end">
              {/* Search Box - wide enough so placeholder never clips */}
              <div className="relative flex-1 min-w-0 sm:min-w-[300px] lg:max-w-md">
                <Search
                  size={16}
                  className={`absolute top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none ${isRtl ? 'right-3.5' : 'left-3.5'
                    }`}
                />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  onKeyDown={handleSearchKeyDown}
                  placeholder="بحث برقم الفاتورة أو الاسم أو الهاتف..."
                  aria-label="بحث برقم الفاتورة أو الاسم أو الهاتف"
                  className={`w-full py-2.5 border border-gray-200 rounded-lg text-sm text-charcoal placeholder:text-gray-400 focus:outline-none focus:ring-1 focus:ring-gold focus:border-gold bg-white transition-all ${isRtl ? 'pr-10 pl-9' : 'pl-10 pr-9'
                    }`}
                />
                {searchInput && (
                  <button
                    type="button"
                    onClick={handleClearSearch}
                    title="مسح البحث"
                    aria-label="مسح البحث"
                    className={`absolute top-1/2 -translate-y-1/2 p-1 rounded-md text-gray-400 hover:text-charcoal hover:bg-gray-100 transition-colors cursor-pointer ${isRtl ? 'left-2' : 'right-2'
                      }`}
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              {/* Sort Selector */}
              <div className="relative shrink-0">
                <ArrowUpDown
                  size={15}
                  className={`absolute top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none ${isRtl ? 'right-3' : 'left-3'
                    }`}
                />
                <select
                  aria-label="ترتيب الفواتير"
                  value={queryState.sort || '-createdAt'}
                  onChange={(e) => handleSortChange(e.target.value as BarcodeInvoiceSort)}
                  className={`w-full sm:w-auto py-2.5 border border-gray-200 rounded-lg text-sm font-semibold text-charcoal bg-white focus:outline-none focus:ring-1 focus:ring-gold focus:border-gold cursor-pointer ${isRtl ? 'pr-9 pl-4' : 'pl-9 pr-4'
                    }`}
                >
                  <option value="-createdAt">الأحدث أولاً</option>
                  <option value="createdAt">الأقدم أولاً</option>
                  <option value="-totalAmount">الأعلى سعراً</option>
                  <option value="totalAmount">الأقل سعراً</option>
                </select>
              </div>
            </div>
          </div>

          {/* Full-width Responsive Table */}
          <div className="w-full overflow-x-auto">
            <table
              className={`w-full min-w-[820px] border-collapse ${isRtl ? 'text-right' : 'text-left'
                }`}
            >
              <thead className="bg-gray-50/70 text-gray-500 border-b border-gray-100">
                <tr>
                  <th className="px-4 sm:px-6 py-4 font-semibold whitespace-nowrap w-[14%]">
                    رقم الفاتورة
                  </th>
                  <th className="px-4 sm:px-6 py-4 font-semibold whitespace-nowrap w-[13%]">
                    التاريخ
                  </th>
                  <th className="px-4 sm:px-6 py-4 font-semibold whitespace-nowrap w-[20%]">
                    العميل
                  </th>
                  <th className="px-4 sm:px-6 py-4 font-semibold whitespace-nowrap w-[12%]">
                    الصور
                  </th>
                  <th className="px-4 sm:px-6 py-4 font-semibold whitespace-nowrap w-[12%]">
                    إجمالي الذهب
                  </th>
                  <th className="px-4 sm:px-6 py-4 font-semibold whitespace-nowrap w-[14%]">
                    السعر الكلي
                  </th>
                  <th className="px-4 sm:px-6 py-4 font-semibold whitespace-nowrap w-[8%]">
                    الحالة
                  </th>
                  <th className="px-4 sm:px-6 py-4 font-semibold whitespace-nowrap text-center w-[7%]">
                    إجراءات
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {isLoading ? (
                  <InvoiceSkeletonRows count={queryState.limit} />
                ) : invoices.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-6 py-20 text-center">
                      <div className="flex flex-col items-center justify-center text-gray-400">
                        <div className="w-16 h-16 rounded-full bg-gray-50 flex items-center justify-center mb-4">
                          <FileText size={28} />
                        </div>
                        <p className="font-semibold text-gray-500">لا توجد فواتير مطابقة</p>
                        {queryState.search && (
                          <button
                            type="button"
                            onClick={handleClearSearch}
                            className="mt-3 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold text-gold border border-gold/40 hover:bg-gold hover:text-white transition-colors cursor-pointer"
                          >
                            <RotateCcw size={13} />
                            إعادة ضبط البحث
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ) : (
                  invoices.map((inv, index) => {
                    const totalGoldWeight =
                      inv.items?.reduce((sum, item) => sum + (item.weight || 0), 0) || 0;
                    const itemImages =
                      inv.items?.flatMap((item) => item.images || []).filter(Boolean) || [];
                    const customerObj = getCustomerObj(inv.customer);
                    const customerName = customerObj?.fullName || customerObj?.name || '---';

                    return (
                      <tr
                        key={inv._id}
                        className={`h-[68px] ${index % 2 === 0 ? 'bg-white' : 'bg-[#f4f7f4]'
                          } hover:bg-gold/[0.06] transition-colors group border-b border-gray-100 last:border-0`}
                      >
                        <td className="px-4 sm:px-6 py-3 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setViewingInvoice(inv)}
                            className="font-black text-charcoal bg-gray-50 px-3 py-1.5 rounded text-sm sm:text-base cursor-pointer hover:bg-gray-200/70 hover:text-gold transition-colors"
                            dir="ltr"
                          >
                            #{inv.invoiceNumber}
                          </button>
                        </td>
                        <td className="px-4 sm:px-6 py-3 whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5 text-gray-500 text-sm font-semibold">
                            <Calendar size={14} className="shrink-0 text-gray-400" />
                            <span dir="ltr" className="tabular-nums">
                              {new Date(inv.createdAt).toLocaleDateString('ar-EG')}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 sm:px-6 py-3">
                          <div className="inline-flex items-center gap-2 bg-blue-50 text-blue-700 px-3 py-1.5 rounded-lg border border-blue-100/50 max-w-full">
                            <User size={14} className="shrink-0" />
                            <span className="font-bold text-sm truncate">{customerName}</span>
                          </div>
                        </td>
                        <td className="px-4 sm:px-6 py-3">
                          <div className="flex items-center gap-1 flex-nowrap">
                            {itemImages.length === 0 ? (
                              <span className="text-xs text-gray-300 font-medium">—</span>
                            ) : (
                              <>
                                {itemImages.slice(0, 3).map((imgUrl, i) => (
                                  <img
                                    key={i}
                                    src={imgUrl}
                                    alt="صورة قطعة"
                                    className="w-8 h-8 rounded object-cover cursor-pointer hover:opacity-80 transition-opacity border border-gray-200 shadow-sm shrink-0"
                                    onClick={() => setSelectedImage(imgUrl)}
                                  />
                                ))}
                                {itemImages.length > 3 && (
                                  <div className="w-8 h-8 rounded bg-gray-100 flex items-center justify-center text-xs font-bold text-gray-500 border border-gray-200 shrink-0">
                                    +{itemImages.length - 3}
                                  </div>
                                )}
                              </>
                            )}
                          </div>
                        </td>
                        <td className="px-4 sm:px-6 py-3 whitespace-nowrap">
                          <span
                            className="inline-block bg-amber-50 text-amber-700 px-3 py-1.5 rounded-lg border border-amber-100/50 font-bold text-sm tabular-nums"
                            dir="ltr"
                          >
                            {totalGoldWeight.toFixed(2)}g
                          </span>
                        </td>
                        <td className="px-4 sm:px-6 py-3 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-700 px-3 py-1.5 rounded-lg border border-emerald-100/50 font-black text-sm">
                            <span dir="ltr" className="tabular-nums">
                              {(inv.totalAmount || 0).toLocaleString('en-US', {
                                maximumFractionDigits: 0,
                              })}
                            </span>
                            <span>ج.م</span>
                          </span>
                        </td>
                        <td className="px-4 sm:px-6 py-3 whitespace-nowrap">
                          {inv.status === 'ACTIVE' ? (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 text-emerald-600 rounded-md text-sm font-bold">
                              <CheckCircle2 size={14} className="shrink-0" />
                              <span>مكتملة</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-theme-returns/10 text-theme-returns rounded-md text-sm font-bold">
                              <XCircle size={14} className="shrink-0" />
                              <span>ملغاة</span>
                            </span>
                          )}
                        </td>
                        <td className="px-4 sm:px-6 py-3 whitespace-nowrap">
                          <div className="flex items-center justify-center">
                            <button
                              type="button"
                              onClick={() => setViewingInvoice(inv)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-amber-700 bg-amber-50/50 border border-gold/60 hover:text-white hover:bg-gold hover:border-gold rounded-lg transition-colors font-bold text-xs cursor-pointer"
                            >
                              <Eye size={14} />
                              <span>عرض</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Human-friendly Compact Pagination */}
          {(total > 0 || isLoading) && (
            <CompactPagination
              currentPage={currentPage}
              totalPages={totalPages}
              totalItems={total}
              pageSize={queryState.limit}
              pageSizeOptions={[10, 20, 50]}
              onPageChange={handlePageChange}
              onPageSizeChange={handlePageSizeChange}
              isRtl={isRtl}
              isLoading={isLoading}
            />
          )}
        </div>
      </div>

      {/* Invoice Detail / Print Modal */}
      <ModalOverlay
        isOpen={!!viewingInvoice}
        onClose={() => setViewingInvoice(null)}
        title="تفاصيل الفاتورة"
        printFriendly={true}
      >
        {viewingInvoice &&
          (() => {
            const customerObj = getCustomerObj(viewingInvoice.customer);
            const customerName = customerObj?.fullName || customerObj?.name || '---';
            const sellerName =
              getUserFullName(viewingInvoice.createdBy) ||
              getUserFullName(viewingInvoice.cashier) ||
              getUserFullName(viewingInvoice.seller) ||
              getUserFullName(viewingInvoice.soldBy) ||
              getUserFullName(viewingInvoice.actionBy) ||
              user?.fullName ||
              '---';

            return (
              <div className="flex flex-col items-center justify-center p-4 sm:p-6 print:p-0">
                <div className="flex justify-between items-center w-full max-w-3xl mb-6 print:hidden gap-4">
                  <div className="flex gap-3">
                    {viewingInvoice.status === 'ACTIVE' && user?.role === 'OWNER' && (
                      <button
                        type="button"
                        onClick={() => setCancelConfirmInvoice(viewingInvoice)}
                        className="px-6 py-2.5 bg-red-50 text-red-600 hover:bg-red-100 border border-red-200 font-bold rounded-xl transition-colors flex items-center gap-2 cursor-pointer"
                      >
                        <XCircle size={18} /> إلغاء واسترجاع
                      </button>
                    )}
                  </div>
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
                  date={new Date(viewingInvoice.createdAt).toLocaleString('ar-EG', {
                    dateStyle: 'short',
                    timeStyle: 'short',
                  })}
                  customerName={customerName}
                  customerPhone={customerObj?.phone || customerObj?.phoneNumber || ''}
                  customerAddress={
                    viewingInvoice.customerCountry ||
                    customerObj?.country ||
                    customerObj?.address ||
                    ''
                  }
                  sellerName={sellerName}
                  publicToken={viewingInvoice.publicToken}
                  totalAmount={viewingInvoice.totalAmount || 0}
                  items={
                    viewingInvoice.items?.map((item) => {
                      const gp = item.goldPricePerGram || 0;
                      const mp = item.makingChargePerGram || 0;
                      const pricePerGram =
                        gp > 0
                          ? gp
                          : (item.weight && item.itemTotal ? item.itemTotal / item.weight : 0) - mp;
                      return {
                        name: item.title + (item.barcode ? ` (${item.barcode})` : ''),
                        karat: item.karat || '---',
                        weight: item.weight || 0,
                        price: item.itemTotal || 0,
                        pricePerGram: pricePerGram,
                        images: item.images,
                      };
                    }) || []
                  }
                />
              </div>
            );
          })()}
      </ModalOverlay>

      {/* Cancel Invoice Confirmation Modal */}
      <ModalOverlay
        isOpen={!!cancelConfirmInvoice}
        onClose={() => setCancelConfirmInvoice(null)}
        title="تأكيد إلغاء الفاتورة"
      >
        <div className="space-y-6">
          <div className="flex items-center gap-4 text-red-600 bg-red-50 p-4 rounded-xl border border-red-100">
            <AlertCircle size={24} className="shrink-0" />
            <p className="font-bold text-sm leading-relaxed">
              هل أنت متأكد من إلغاء هذه الفاتورة بالكامل؟ سيتم استرجاع القطع وتصفير الخزنة.
            </p>
          </div>
          <div className="flex gap-4 pt-4 border-t border-gray-100">
            <button
              type="button"
              disabled={isCancelling}
              onClick={handleConfirmCancel}
              className="flex-1 py-3.5 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white font-bold rounded-xl flex items-center justify-center gap-2 cursor-pointer"
            >
              <XCircle size={18} /> {isCancelling ? 'جاري الإلغاء...' : 'نعم، إلغاء الفاتورة'}
            </button>
            <button
              type="button"
              disabled={isCancelling}
              onClick={() => setCancelConfirmInvoice(null)}
              className="px-6 py-3.5 border border-gray-200 text-gray-500 font-medium rounded-xl hover:bg-gray-50 cursor-pointer"
            >
              تراجع
            </button>
          </div>
        </div>
      </ModalOverlay>

      {/* Image Preview Modal */}
      {selectedImage && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 cursor-zoom-out transition-all"
          onClick={() => setSelectedImage(null)}
        >
          <div className="relative max-w-5xl max-h-[90vh] w-full flex items-center justify-center animate-in fade-in zoom-in-95 duration-200">
            <button
              type="button"
              onClick={() => setSelectedImage(null)}
              className="absolute -top-12 end-0 md:-end-12 text-white/70 hover:text-white transition-colors bg-black/20 hover:bg-black/40 p-2 rounded-full cursor-pointer"
            >
              <X size={28} />
            </button>
            <img
              src={selectedImage}
              alt="Expanded view"
              className="max-w-full max-h-[85vh] object-contain rounded-xl shadow-[0_0_50px_rgba(0,0,0,0.5)] cursor-default ring-1 ring-white/10"
              onClick={(e) => e.stopPropagation()}
            />
          </div>
        </div>
      )}
    </div>
  );
};

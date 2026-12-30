import React, { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { 
  Plus, AlertCircle, Loader2, Info, X, Edit2, 
  Trash2, Receipt, Search 
} from 'lucide-react';
import { CompactPagination } from '../../components/common/CompactPagination';
import { useAuth } from '../../core/context/AuthContext';
import { useScrapPurchases } from '../../hooks/useScrapPurchases';
import type { CreateScrapPurchaseDto, ScrapPurchase } from '../../common/types/scrap-purchases.types';

// Modal component scoped to this file
const InlineModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}> = ({ isOpen, onClose, title, children }) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-charcoal/50 backdrop-blur-sm transition-opacity" onClick={onClose} />
      <div className="relative w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-gray-100 animate-in fade-in zoom-in-95 overflow-hidden flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 shrink-0">
          <h2 className="text-xl font-bold text-charcoal">{title}</h2>
          <button onClick={onClose} className="p-2 rounded-lg text-gray-400 hover:text-charcoal hover:bg-gray-50 transition-colors">
            <X size={20} />
          </button>
        </div>
        <div className="p-6 overflow-y-auto">
          {children}
        </div>
      </div>
    </div>
  );
};

export const ScrapPurchasesPage: React.FC = () => {
  const { i18n } = useTranslation();
  const isRtl = i18n.language.startsWith('ar');
  const { user } = useAuth();
  const isOwner = user?.role === 'OWNER';

  const {
    purchases,
    todayTotalWeight,
    todayWeight18,
    todayWeight21,
    todayWeight24,
    isLoading: loadingPurchases,
    error: purchasesError,
    fetchPurchases,
    createPurchase,
    updatePurchase,
    deletePurchase,
  } = useScrapPurchases();

  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  useEffect(() => {
    fetchPurchases();
  }, [fetchPurchases]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setCurrentPage(1);
    fetchPurchases(searchTerm);
  };

  const totalPages = Math.max(1, Math.ceil(purchases.length / pageSize));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const paginatedPurchases = useMemo(() => {
    const startIndex = (safeCurrentPage - 1) * pageSize;
    return purchases.slice(startIndex, startIndex + pageSize);
  }, [purchases, safeCurrentPage, pageSize]);

  // Modal State for Create/Edit Purchase
  const [isPurchaseModalOpen, setIsPurchaseModalOpen] = useState(false);
  const [editingPurchaseId, setEditingPurchaseId] = useState<string | null>(null);
  const [purchasePayload, setPurchasePayload] = useState<CreateScrapPurchaseDto>({
    customerName: '',
    customerPhone: '',
    karat: 21,
    weight: 0,
    totalPrice: 0,
    notes: ''
  });
  const [weightInput, setWeightInput] = useState<string>('');
  const [totalPriceInput, setTotalPriceInput] = useState<string>('');
  const [submittingPurchase, setSubmittingPurchase] = useState(false);

  const openCreatePurchaseModal = () => {
    setEditingPurchaseId(null);
    setPurchasePayload({ customerName: '', customerPhone: '', karat: 21, weight: 0, totalPrice: 0, notes: '' });
    setWeightInput('');
    setTotalPriceInput('');
    setIsPurchaseModalOpen(true);
  };

  const openEditPurchaseModal = (purchase: ScrapPurchase) => {
    setEditingPurchaseId(purchase._id);
    setPurchasePayload({
      customerName: purchase.customerName,
      customerPhone: purchase.customerPhone || '',
      karat: purchase.karat,
      weight: purchase.weight,
      totalPrice: purchase.totalPrice,
      notes: purchase.notes || ''
    });
    setWeightInput(purchase.weight !== undefined && purchase.weight !== null ? String(purchase.weight) : '');
    setTotalPriceInput(purchase.totalPrice !== undefined && purchase.totalPrice !== null ? String(purchase.totalPrice) : '');
    setIsPurchaseModalOpen(true);
  };

  const normalizeDecimalInput = (raw: string, maxDecimals: number): string | null => {
    const normalized = raw
      .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
      .replace(/,/g, '.');
    if (normalized === '') return '';
    const regex = new RegExp(`^\\d*(\\.\\d{0,${maxDecimals}})?$`);
    return regex.test(normalized) ? normalized : null;
  };

  const handlePurchaseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!purchasePayload.customerName?.trim()) {
      alert('اسم الزبون مطلوب');
      return;
    }
    const parsedWeight = parseFloat(weightInput);
    if (!Number.isFinite(parsedWeight) || parsedWeight <= 0) {
      alert('الوزن يجب أن يكون أكبر من صفر');
      return;
    }
    const parsedTotalPrice = totalPriceInput.trim() === '' ? 0 : parseFloat(totalPriceInput);
    if (!Number.isFinite(parsedTotalPrice) || parsedTotalPrice < 0) {
      alert('السعر الإجمالي لا يمكن أن يكون بالسالب');
      return;
    }

    const payloadToSend: CreateScrapPurchaseDto = {
      ...purchasePayload,
      weight: parsedWeight,
      totalPrice: parsedTotalPrice,
    };

    setSubmittingPurchase(true);
    try {
      if (editingPurchaseId) {
        await updatePurchase(editingPurchaseId, payloadToSend);
      } else {
        await createPurchase(payloadToSend);
      }
      setIsPurchaseModalOpen(false);
    } catch (err: any) {
      alert(err.response?.data?.message || 'حدث خطأ أثناء حفظ الفاتورة');
    } finally {
      setSubmittingPurchase(false);
    }
  };

  const handleDeletePurchase = async (id: string, num: string) => {
    if (window.confirm(`هل أنت متأكد من حذف فاتورة الشراء رقم ${num}؟ سيتم استرداد المبلغ للخزنة وخصم الوزن من المخزن.`)) {
      try {
        await deletePurchase(id);
      } catch (err: any) {
        alert(err.response?.data?.message || 'خطأ في الحذف');
      }
    }
  };

  return (
    <div className="space-y-6" dir={isRtl ? 'rtl' : 'ltr'}>
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-theme-scrap/10 text-theme-scrap shrink-0">
            <Receipt size={24} />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-charcoal">
              دفتر مشتريات العلبة
            </h1>
            <p className="text-gray-400 text-sm mt-1">
              تسجيل كافة مشتريات الكسر من الزبائن، يخصم مباشرة من الخزنة ويضيف لمخزون الكسر.
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 w-full lg:w-auto">
          <form onSubmit={handleSearch} className="relative w-full sm:w-72">
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="بحث بالاسم أو الرقم..."
              className="w-full pl-10 pr-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-theme-scrap focus:border-transparent text-charcoal font-medium"
            />
            <button
              type="submit"
              className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-theme-scrap cursor-pointer"
              aria-label="بحث"
            >
              <Search size={18} />
            </button>
          </form>
          <button
            onClick={openCreatePurchaseModal}
            className="flex items-center justify-center gap-2 px-6 py-2.5 bg-theme-scrap hover:bg-theme-scrap/90 text-white rounded-xl font-bold transition-all shadow-sm shadow-theme-scrap/20 whitespace-nowrap cursor-pointer"
          >
            <Plus size={18} />
            شراء كسر جديد
          </button>
        </div>
      </div>

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-theme-scrap/20 shadow-sm px-5 py-4 flex items-center justify-between gap-3">
          <div className="flex flex-col">
            <span className="text-xs sm:text-sm font-bold text-gray-500 mb-1">إجمالي مشتريات اليوم</span>
            <div className="flex items-baseline gap-1 tabular-nums" dir="ltr">
              <span className="text-2xl font-black text-theme-scrap">{todayTotalWeight.toFixed(2)}</span>
              <span className="text-xs font-bold text-gray-400">g</span>
            </div>
          </div>
          <div className="w-10 h-10 bg-theme-scrap/10 rounded-xl flex items-center justify-center text-theme-scrap shrink-0">
            <Receipt size={20} />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm px-5 py-4 flex flex-col">
          <span className="text-xs sm:text-sm font-bold text-gray-500 mb-1">عيار 24</span>
          <div className="flex items-baseline gap-1 tabular-nums" dir="ltr">
            <span className="text-2xl font-black text-gold">{todayWeight24.toFixed(2)}</span>
            <span className="text-xs font-bold text-gray-400">g</span>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm px-5 py-4 flex flex-col">
          <span className="text-xs sm:text-sm font-bold text-gray-500 mb-1">عيار 21</span>
          <div className="flex items-baseline gap-1 tabular-nums" dir="ltr">
            <span className="text-2xl font-black text-gold">{todayWeight21.toFixed(2)}</span>
            <span className="text-xs font-bold text-gray-400">g</span>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm px-5 py-4 flex flex-col">
          <span className="text-xs sm:text-sm font-bold text-gray-500 mb-1">عيار 18</span>
          <div className="flex items-baseline gap-1 tabular-nums" dir="ltr">
            <span className="text-2xl font-black text-gold">{todayWeight18.toFixed(2)}</span>
            <span className="text-xs font-bold text-gray-400">g</span>
          </div>
        </div>
      </div>

      {purchasesError && (
        <div className="flex items-center gap-3 p-4 bg-red-50 text-red-600 rounded-xl border border-red-100">
          <AlertCircle size={18} />
          <span className="text-sm font-medium">{purchasesError}</span>
        </div>
      )}

      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        {loadingPurchases ? (
           <div className="flex flex-col items-center justify-center py-20 gap-3 text-gray-400">
             <Loader2 size={32} className="animate-spin text-gold" />
             <span className="font-medium text-sm">جاري تحميل دفتر المشتريات...</span>
           </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right whitespace-nowrap">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-100 text-charcoal">
                  <th className="px-6 py-4 font-bold text-sm">رقم الفاتورة</th>
                  <th className="px-6 py-4 font-bold text-sm">الزبون</th>
                  <th className="px-6 py-4 font-bold text-sm">العيار</th>
                  <th className="px-6 py-4 font-bold text-sm">الوزن المشتري</th>
                  <th className="px-6 py-4 font-bold text-sm">المدفوع للزبون</th>
                  <th className="px-6 py-4 font-bold text-sm">الموظف</th>
                  <th className="px-6 py-4 font-bold text-sm">التاريخ</th>
                  <th className="px-6 py-4 font-bold text-sm">ملاحظات</th>
                  <th className="px-6 py-4 font-bold text-sm text-center">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {paginatedPurchases.length === 0 ? (
                  <tr>
                    <td colSpan={9}>
                      <div className="p-10 text-center text-gray-400 flex flex-col items-center justify-center">
                        <Receipt size={40} className="mb-3 opacity-20" />
                        <span className="text-base font-medium">لا توجد فواتير شراء كسر مسجلة</span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  paginatedPurchases.map((p, index) => {
                     const empName = typeof p.actionBy === 'object' ? p.actionBy.fullName : '---';
                     return (
                      <tr key={p._id} className={`${index % 2 === 0 ? 'bg-white' : 'bg-[#f4f7f4]/60'} hover:bg-gray-50/80 transition-colors`}>
                        <td className="px-6 py-4 font-mono text-sm text-theme-scrap font-bold tabular-nums">
                          {p.purchaseNumber}
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex flex-col">
                            <span className="font-bold text-charcoal">{p.customerName || (p as any).clientName || (p as any).sellerName || 'بدون اسم'}</span>
                            {p.customerPhone && <span className="text-xs text-gray-500 tabular-nums" dir="ltr">{p.customerPhone}</span>}
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <span className="inline-flex items-center justify-center px-2.5 py-1 rounded-lg text-sm font-bold bg-gold/10 text-gold tabular-nums" dir="ltr">
                            {p.karat}K
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <span className="font-bold text-charcoal tabular-nums" dir="ltr">{p.weight}g</span>
                        </td>
                        <td className="px-6 py-4 font-bold text-charcoal tabular-nums">
                          {Math.floor(p.totalPrice).toLocaleString('en-US', { maximumFractionDigits: 0 })} ج.م
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-600">
                          {empName}
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-500 tabular-nums" dir="ltr">
                          {new Date(p.createdAt).toLocaleDateString()}
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-500 max-w-[150px] truncate" title={p.notes}>
                          {p.notes || '-'}
                        </td>
                        <td className="px-6 py-4 text-center">
                          {isOwner ? (
                            <div className="flex items-center justify-center gap-2">
                              <button
                                onClick={() => openEditPurchaseModal(p)}
                                className="p-2 text-blue-500 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                                title="تعديل"
                              >
                                <Edit2 size={16} />
                              </button>
                              <button
                                onClick={() => handleDeletePurchase(p._id, p.purchaseNumber)}
                                className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                                title="حذف"
                              >
                                <Trash2 size={16} />
                              </button>
                            </div>
                          ) : (
                            <span className="text-xs text-gray-400">-</span>
                          )}
                        </td>
                      </tr>
                     );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}

        {purchases.length > 0 && !loadingPurchases && (
          <CompactPagination
            currentPage={safeCurrentPage}
            totalPages={totalPages}
            totalItems={purchases.length}
            pageSize={pageSize}
            pageSizeOptions={[10, 20, 50]}
            onPageChange={(page) => setCurrentPage(page)}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setCurrentPage(1);
            }}
            isRtl={isRtl}
            isLoading={loadingPurchases}
          />
        )}
      </div>

      {/* Modal for Create/Edit Purchase */}
      <InlineModal
        isOpen={isPurchaseModalOpen}
        onClose={() => setIsPurchaseModalOpen(false)}
        title={editingPurchaseId ? "تعديل فاتورة شراء كسر" : "فاتورة شراء كسر جديدة من زبون"}
      >
        <form onSubmit={handlePurchaseSubmit} className="space-y-5">
          {!editingPurchaseId && (
            <div className="bg-blue-50 text-blue-800 p-4 rounded-xl border border-blue-100 flex items-start gap-3 text-sm mb-4">
              <Info size={20} className="shrink-0 mt-0.5 text-blue-600" />
              <p className="leading-relaxed">
                بمجرد الحفظ سيتم <strong>سحب كاش من الخزنة</strong> بقيمة الفاتورة، و<strong>إضافة الوزن</strong> تلقائياً لكسر الخزنة.
              </p>
            </div>
          )}
          
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2 sm:col-span-1">
              <label className="block text-sm font-bold text-charcoal mb-2">اسم الزبون *</label>
              <input
                type="text"
                value={purchasePayload.customerName || ''}
                onChange={(e) => setPurchasePayload({ ...purchasePayload, customerName: e.target.value })}
                className="w-full py-2.5 px-4 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-gold focus:border-transparent font-bold text-charcoal"
                placeholder="مثال: محمد أحمد"
                required
              />
            </div>

            <div className="col-span-2 sm:col-span-1">
              <label className="block text-sm font-bold text-charcoal mb-2">رقم الهاتف (اختياري)</label>
              <input
                type="tel"
                value={purchasePayload.customerPhone || ''}
                onChange={(e) => setPurchasePayload({ ...purchasePayload, customerPhone: e.target.value })}
                className="w-full py-2.5 px-4 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-gold focus:border-transparent font-bold text-charcoal"
                placeholder="رقم الموبايل"
                dir="ltr"
              />
            </div>

            <div className="col-span-2">
              <label className="block text-sm font-bold text-charcoal mb-2">العيار (Karat)</label>
              <div className="flex gap-4">
                <label className={`flex-1 flex items-center justify-center py-3 border-2 rounded-xl cursor-pointer transition-colors font-bold text-lg ${purchasePayload.karat === 24 ? 'border-gold bg-gold/5 text-gold' : 'border-gray-100 text-gray-400 hover:border-gray-200'}`}>
                  <input type="radio" name="karat" className="hidden" checked={purchasePayload.karat === 24} onChange={() => setPurchasePayload({...purchasePayload, karat: 24})} />
                  24K
                </label>
                <label className={`flex-1 flex items-center justify-center py-3 border-2 rounded-xl cursor-pointer transition-colors font-bold text-lg ${purchasePayload.karat === 21 ? 'border-gold bg-gold/5 text-gold' : 'border-gray-100 text-gray-400 hover:border-gray-200'}`}>
                  <input type="radio" name="karat" className="hidden" checked={purchasePayload.karat === 21} onChange={() => setPurchasePayload({...purchasePayload, karat: 21})} />
                  21K
                </label>
                <label className={`flex-1 flex items-center justify-center py-3 border-2 rounded-xl cursor-pointer transition-colors font-bold text-lg ${purchasePayload.karat === 18 ? 'border-gold bg-gold/5 text-gold' : 'border-gray-100 text-gray-400 hover:border-gray-200'}`}>
                  <input type="radio" name="karat" className="hidden" checked={purchasePayload.karat === 18} onChange={() => setPurchasePayload({...purchasePayload, karat: 18})} />
                  18K
                </label>
              </div>
            </div>

            <div className="col-span-2 sm:col-span-1">
              <label className="block text-sm font-bold text-charcoal mb-2">الوزن المشتري بالجرام *</label>
              <input
                type="text"
                inputMode="decimal"
                value={weightInput}
                onChange={(e) => {
                  const next = normalizeDecimalInput(e.target.value, 3);
                  if (next !== null) setWeightInput(next);
                }}
                placeholder="مثال: 0.02"
                className="w-full py-2.5 px-4 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-gold focus:border-transparent font-bold text-gold text-center tabular-nums"
                dir="ltr"
                required
              />
            </div>

            <div className="col-span-2 sm:col-span-1">
              <label className="block text-sm font-bold text-charcoal mb-2">المبلغ المدفوع كاش للزبون *</label>
              <input
                type="text"
                inputMode="decimal"
                value={totalPriceInput}
                onChange={(e) => {
                  const next = normalizeDecimalInput(e.target.value, 2);
                  if (next !== null) setTotalPriceInput(next);
                }}
                placeholder="0.00"
                className="w-full py-2.5 px-4 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-gold focus:border-transparent font-bold text-charcoal text-center tabular-nums"
                dir="ltr"
                required
              />
            </div>

            <div className="col-span-2">
              <label className="block text-sm font-bold text-charcoal mb-2">بيان / ملاحظات (اختياري)</label>
              <textarea
                rows={2}
                value={purchasePayload.notes || ''}
                onChange={(e) => setPurchasePayload({ ...purchasePayload, notes: e.target.value })}
                className="w-full py-2.5 px-4 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-gold focus:border-transparent font-medium text-charcoal"
                placeholder="مثال: شراء إسورة مكسورة..."
              />
            </div>
          </div>

          <div className="pt-4 flex gap-3">
            <button
              type="submit"
              disabled={submittingPurchase}
              className="flex-1 py-3 bg-theme-scrap hover:bg-theme-scrap/90 text-white font-bold rounded-xl transition-colors disabled:opacity-50 flex justify-center items-center gap-2"
            >
              {submittingPurchase ? <Loader2 size={18} className="animate-spin" /> : (editingPurchaseId ? 'حفظ التعديل والتسوية' : 'تأكيد الشراء من الخزنة')}
            </button>
            <button
              type="button"
              onClick={() => setIsPurchaseModalOpen(false)}
              className="px-6 py-3 border border-gray-200 text-gray-500 font-bold rounded-xl hover:bg-gray-50 transition-colors"
            >
              إلغاء
            </button>
          </div>
        </form>
      </InlineModal>
    </div>
  );
};

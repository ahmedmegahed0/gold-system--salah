import React, { useState, useEffect, useMemo } from 'react';
import { PaperInvoiceLayout } from '../../components/print/PaperInvoiceLayout';
import { useTranslation } from 'react-i18next';
import {
  FileText,
  Search,
  Loader2,
  AlertCircle,
  Calendar,
  CheckCircle2,
  XCircle,
  Eye,
  X,
  User,
  Printer,
  Edit2,
  Save,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { useAuth } from '../../core/context/AuthContext';
import { ScrapInvoiceService } from '../../services/scrap-invoice.service';
import type { ScrapInvoice } from '../../common/types/scrap-invoice.types';

/* ──────────────────────────────────────────────
   MODAL OVERLAY
   ────────────────────────────────────────────── */
const ModalOverlay: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  printFriendly?: boolean;
}> = ({ isOpen, onClose, title, children, printFriendly = false }) => {
  if (!isOpen) return null;
  return (
    <div className={`fixed inset-0 z-50 flex items-center justify-center ${printFriendly ? 'print:static print:inset-auto print:z-auto print:flex-none print:bg-white' : ''}`}>
      <div
        className={`absolute inset-0 bg-charcoal/50 backdrop-blur-sm transition-opacity ${printFriendly ? 'print:hidden' : ''}`}
        onClick={onClose}
      />
      <div className={`relative w-full ${printFriendly ? 'max-w-4xl bg-gray-50/50' : 'max-w-2xl bg-white'} mx-4 rounded-2xl shadow-2xl border border-gray-100 animate-in fade-in zoom-in-95 max-h-[90vh] flex flex-col ${printFriendly ? 'print:max-w-none print:w-full print:mx-0 print:border-none print:shadow-none print:rounded-none print:max-h-none print:block print:p-8 print:bg-white' : ''}`}>
        <div className={`flex items-center justify-between px-8 py-6 border-b border-gray-100 shrink-0 bg-white rounded-t-2xl ${printFriendly ? 'print:hidden' : ''}`}>
          <h2 className="text-xl font-bold text-charcoal">{title}</h2>
          <button
            onClick={onClose}
            className="p-2 rounded-lg text-gray-400 hover:text-charcoal hover:bg-gray-50 transition-colors"
          >
            <X size={20} />
          </button>
        </div>
        <div className={`p-8 overflow-y-auto ${printFriendly ? 'print:overflow-visible print:p-0' : ''}`}>{children}</div>
      </div>
    </div>
  );
};

/* ──────────────────────────────────────────────
   EDIT SCRAP INVOICE MODAL
   ────────────────────────────────────────────── */
const EditScrapInvoiceModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  invoice: ScrapInvoice | null;
  onSuccess: () => void;
}> = ({ isOpen, onClose, invoice, onSuccess }) => {
  const [formData, setFormData] = useState<{
    karat: 18 | 21 | 24;
    itemDescription: string;
    weight: number;
    goldPriceToday: number;
    makingChargesPerGram: number;
  }>({
    karat: 21,
    itemDescription: '',
    weight: 0,
    goldPriceToday: 0,
    makingChargesPerGram: 0,
  });

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (invoice) {
      setFormData({
        karat: invoice.karat,
        itemDescription: invoice.itemDescription || '',
        weight: invoice.weight,
        goldPriceToday: invoice.goldPriceToday || 0,
        makingChargesPerGram: invoice.makingChargesPerGram || 0,
      });
      setError('');
    }
  }, [invoice]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!invoice) return;
    setSaving(true);
    setError('');
    try {
      const trimmedDescription = formData.itemDescription.trim();
      const payload = {
        karat: formData.karat,
        itemDescription: trimmedDescription,
        weight: Number(formData.weight) || 0,
        goldPriceToday: Number(formData.goldPriceToday) || 0,
        makingChargesPerGram: Number(formData.makingChargesPerGram) || 0,
      };
      await ScrapInvoiceService.updateScrapInvoice(invoice._id || invoice.id || '', payload);
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.response?.data?.message || 'حدث خطأ أثناء التعديل');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalOverlay isOpen={isOpen} onClose={onClose} title="تعديل فاتورة الكسر">
      <form onSubmit={handleSubmit} className="space-y-6">
        {error && (
          <div className="flex items-center gap-2 p-3 bg-red-50 text-red-600 text-sm rounded-xl border border-red-100">
            <AlertCircle size={16} />
            {error}
          </div>
        )}

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-bold text-charcoal mb-2">العيار</label>
            <select
              value={formData.karat}
              onChange={(e) => setFormData({ ...formData, karat: Number(e.target.value) as 18 | 21 | 24 })}
              className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-gold/40 focus:border-gold transition-all bg-gray-50/50 focus:bg-white text-charcoal font-bold"
            >
              <option value={24}>24K</option>
              <option value={21}>21K</option>
              <option value={18}>18K</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-bold text-charcoal mb-2">الوزن (جرام)</label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={formData.weight ?? ''}
              onChange={(e) => setFormData({ ...formData, weight: parseFloat(e.target.value) || 0 })}
              className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-gold/40 focus:border-gold transition-all bg-gray-50/50 focus:bg-white text-charcoal font-bold"
              dir="ltr"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-bold text-charcoal mb-2">سعر الجرام اليوم (ج.م)</label>
            <input
              type="number"
              min="0"
              value={formData.goldPriceToday ?? ''}
              onChange={(e) => setFormData({ ...formData, goldPriceToday: parseFloat(e.target.value) || 0 })}
              className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-gold/40 focus:border-gold transition-all bg-gray-50/50 focus:bg-white text-charcoal font-bold"
              dir="ltr"
            />
          </div>
          <div>
            <label className="block text-sm font-bold text-charcoal mb-2">المصنعية للجرام (ج.م)</label>
            <input
              type="number"
              min="0"
              value={formData.makingChargesPerGram ?? ''}
              onChange={(e) => setFormData({ ...formData, makingChargesPerGram: parseFloat(e.target.value) || 0 })}
              className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-gold/40 focus:border-gold transition-all bg-gray-50/50 focus:bg-white text-charcoal font-bold"
              dir="ltr"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-bold text-charcoal mb-2">وصف القطعة / الصنف (اختياري)</label>
          <input
            type="text"
            value={formData.itemDescription}
            onChange={(e) => setFormData({ ...formData, itemDescription: e.target.value })}
            placeholder='مثال: "خاتم"، "حلق"، "غويشة"'
            className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-gold/40 focus:border-gold transition-all bg-gray-50/50 focus:bg-white text-charcoal font-bold"
          />
        </div>

        <div className="flex gap-4 pt-4 border-t border-gray-100">
          <button
            type="submit"
            disabled={saving}
            className="flex-1 py-3.5 bg-theme-scrap hover:bg-theme-scrap/90 text-white font-bold rounded-xl shadow-sm hover:shadow-md disabled:opacity-50 flex items-center justify-center gap-2 transition-all"
          >
            {saving ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />}
            حفظ التعديلات
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-3.5 border border-gray-200 text-gray-500 font-medium rounded-xl hover:bg-gray-50 transition-colors"
          >
            إلغاء
          </button>
        </div>
      </form>
    </ModalOverlay>
  );
};

/* ──────────────────────────────────────────────
   MAIN COMPONENT
   ────────────────────────────────────────────── */
export const ScrapInvoicesPage: React.FC = () => {
  const { i18n } = useTranslation();
  const isRtl = i18n.language.startsWith('ar');
  const { user } = useAuth();

  const [invoices, setInvoices] = useState<ScrapInvoice[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'COMPLETED' | 'CANCELLED'>('COMPLETED');
  const [searchTerm, setSearchTerm] = useState('');
  const [viewingInvoice, setViewingInvoice] = useState<ScrapInvoice | null>(null);
  const [editingInvoice, setEditingInvoice] = useState<ScrapInvoice | null>(null);
  const [cancelConfirmInvoice, setCancelConfirmInvoice] = useState<ScrapInvoice | null>(null);
  const [isCanceling, setIsCanceling] = useState(false);

  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 8;

  const fetchInvoices = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await ScrapInvoiceService.getScrapInvoices({
        status: activeTab,
      });
      setInvoices(data);
    } catch (err: any) {
      setError(err.response?.data?.message || 'حدث خطأ أثناء جلب فواتير الكسر');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchInvoices();
  }, [activeTab]);

  const filteredInvoices = useMemo(() => {
    let list = invoices.filter(inv => {
      const status = inv.status || 'COMPLETED';
      return activeTab === 'COMPLETED' ? status !== 'CANCELLED' : status === 'CANCELLED';
    });
    if (searchTerm) {
      const searchLower = searchTerm.toLowerCase();
      list = list.filter((inv) => {
        const invoiceNum = (inv.invoiceNumber || inv._id || inv.id || '').toLowerCase();
        const matchesInvoiceNumber = invoiceNum.includes(searchLower);
        const customer = inv.customer as any;
        const customerPhone = customer?.phoneNumber || customer?.phone || '';
        const matchesPhone = customerPhone.toLowerCase().includes(searchLower);
        const customerName = (typeof customer === 'object' ? customer?.fullName : (typeof customer === 'string' ? customer : '')) || '';
        const matchesName = customerName.toLowerCase().includes(searchLower);
        return matchesInvoiceNumber || matchesPhone || matchesName;
      });
    }
    return list;
  }, [invoices, searchTerm, activeTab]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, activeTab]);

  const totalPages = Math.max(1, Math.ceil(filteredInvoices.length / ITEMS_PER_PAGE));
  const currentInvoices = useMemo(() => {
    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredInvoices.slice(startIndex, startIndex + ITEMS_PER_PAGE);
  }, [filteredInvoices, currentPage]);

  const handleCancelInvoice = async () => {
    if (!cancelConfirmInvoice) return;
    setIsCanceling(true);
    try {
      await ScrapInvoiceService.cancelScrapInvoice(cancelConfirmInvoice._id || cancelConfirmInvoice.id || '');
      setCancelConfirmInvoice(null);
      setViewingInvoice(null);
      fetchInvoices();
    } catch (err: any) {
      setError(err.response?.data?.message || 'حدث خطأ أثناء إلغاء الفاتورة');
    } finally {
      setIsCanceling(false);
    }
  };

  return (
    <div className="space-y-6 relative">
      <div className={viewingInvoice ? 'print:hidden' : ''}>
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-charcoal flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-theme-scrap/10 text-theme-scrap">
                <FileText size={24} />
              </div>
              فواتير الكسر
            </h1>
            <p className="text-gray-400 text-sm mt-1 mr-14">
              إدارة فواتير بيع الذهب الكسر وعرض تفاصيلها
            </p>
          </div>
        </div>

        {error && (
          <div className="flex items-center gap-3 p-4 bg-red-50 text-red-600 rounded-xl border border-red-100">
            <AlertCircle size={18} />
            <span className="text-sm font-medium">{error}</span>
          </div>
        )}

        {/* Filter & Table Container */}
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
          {/* Toolbar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-gray-100 bg-gray-50/30 px-6 py-4 gap-4">
            <div className="flex p-1 bg-gray-100/80 rounded-lg">
              <button
                onClick={() => setActiveTab('COMPLETED')}
                className={`px-4 py-1.5 rounded-md text-sm font-bold transition-all ${activeTab === 'COMPLETED' ? 'bg-white text-charcoal shadow-sm' : 'text-gray-500 hover:text-charcoal'
                  }`}
              >
                فواتير مكتملة
              </button>
              <button
                onClick={() => setActiveTab('CANCELLED')}
                className={`px-4 py-1.5 rounded-md text-sm font-bold transition-all ${activeTab === 'CANCELLED' ? 'bg-white text-charcoal shadow-sm' : 'text-gray-500 hover:text-charcoal'
                  }`}
              >
                فواتير ملغاة
              </button>
            </div>
            <div className="relative w-full sm:w-64">
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="بحث برقم الفاتورة أو الاسم أو الهاتف..."
                className={`w-full py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-gold focus:border-gold bg-white transition-all ${isRtl ? 'pl-4 pr-10' : 'pr-4 pl-10'
                  }`}
              />
              <Search size={16} className={`absolute top-2.5 text-gray-400 ${isRtl ? 'right-3' : 'left-3'}`} />
            </div>
          </div>

          {/* Data Table */}
          <div className="overflow-x-auto">
            {isLoading ? (
              <div className="flex flex-col items-center justify-center py-24 gap-3 text-gray-400">
                <Loader2 size={32} className="animate-spin text-gold" />
                <span className="font-medium text-sm">جاري التحميل...</span>
              </div>
            ) : filteredInvoices.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-24 text-gray-400">
                <div className="w-16 h-16 rounded-full bg-gray-50 flex items-center justify-center mb-4">
                  <FileText size={28} />
                </div>
                <p className="font-medium">لا توجد فواتير مطابقة</p>
              </div>
            ) : (
              <table className={`w-full text-base ${isRtl ? 'text-right' : 'text-left'}`}>
                <thead className="bg-gray-50/70 text-gray-400 border-b border-gray-100">
                  <tr>
                    <th className="px-6 py-4 font-semibold">رقم الفاتورة</th>
                    <th className="px-6 py-4 font-semibold">التاريخ</th>
                    <th className="px-6 py-4 font-semibold">العميل</th>
                    <th className="px-6 py-4 font-semibold text-center">العيار</th>
                    <th className="px-6 py-4 font-semibold">إجمالي الذهب</th>
                    <th className="px-6 py-4 font-semibold">السعر الكلي</th>
                    <th className="px-6 py-4 font-semibold">الحالة</th>
                    <th className="px-6 py-4 font-semibold text-center">إجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {currentInvoices.map((inv, index) => {
                    const isCancelled = inv.status === 'CANCELLED';
                    const customerName = (typeof inv.customer === 'object' ? inv.customer?.fullName : inv.customer) || '---';

                    return (
                      <tr
                        key={inv._id || inv.id}
                        className={`${index % 2 === 0 ? 'bg-white' : 'bg-[#f4f7f4]'
                          } hover:bg-gold/[0.05] transition-colors group border-b border-gray-100 last:border-0`}
                      >
                        <td className="px-6 py-4">
                          <button
                            onClick={() => setViewingInvoice(inv)}
                            className="font-black text-charcoal bg-gray-50 px-3 py-1.5 rounded text-base cursor-pointer hover:bg-gray-200 hover:text-gold transition-colors"
                            dir="ltr"
                          >
                            #{inv.invoiceNumber || (inv._id || inv.id)?.substring(0, 8).toUpperCase()}
                          </button>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-1.5 text-gray-500 text-sm font-semibold" dir="ltr">
                            <Calendar size={14} />
                            {new Date(inv.createdAt).toLocaleDateString('ar-EG')}
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="inline-flex items-center gap-2 bg-blue-50 text-blue-700 px-3 py-1.5 rounded-lg border border-blue-100/50">
                            <User size={14} />
                            <span className="font-bold text-sm">{customerName}</span>
                          </div>
                        </td>
                        <td className="px-6 py-4 text-center">
                          <span className="inline-block bg-gray-100 text-gray-700 px-2.5 py-1 rounded-md text-sm font-black border border-gray-200" dir="ltr">
                            {inv.karat}K
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <span className="inline-block bg-amber-50 text-amber-700 px-3 py-1.5 rounded-lg border border-amber-100/50 font-bold text-sm" dir="ltr">
                            {(inv.weight || 0).toFixed(2)}g
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <span className="inline-block bg-emerald-50 text-emerald-700 px-3 py-1.5 rounded-lg border border-emerald-100/50 font-black text-sm" dir="ltr">
                            {(inv.totalPrice || 0).toLocaleString('en-US', { maximumFractionDigits: 0 })} ج.م
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          {!isCancelled ? (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 text-emerald-600 rounded-md text-sm font-bold">
                              <CheckCircle2 size={14} /> مكتملة
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-theme-returns/10 text-theme-returns rounded-md text-sm font-bold">
                              <XCircle size={14} /> ملغاة
                            </span>
                          )}
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                            <button
                              onClick={() => setViewingInvoice(inv)}
                              className="px-3 py-1.5 text-gold hover:text-white border border-gold hover:bg-gold rounded-lg transition-colors font-bold text-xs flex items-center gap-1.5"
                            >
                              <Eye size={14} /> عرض
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          {/* Pagination Controls */}
          {filteredInvoices.length > 0 && !isLoading && (
            <div className="flex items-center justify-between px-6 py-4 border-t border-gray-100 bg-gray-50/30">
              <span className="text-sm text-gray-500 font-medium">
                عرض <span className="font-bold text-charcoal">{((currentPage - 1) * ITEMS_PER_PAGE) + 1}</span> إلى{' '}
                <span className="font-bold text-charcoal">{Math.min(currentPage * ITEMS_PER_PAGE, filteredInvoices.length)}</span> من{' '}
                <span className="font-bold text-charcoal">{filteredInvoices.length}</span> فواتير
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className="p-2 border border-gray-200 rounded-lg text-gray-500 hover:bg-white disabled:opacity-50 transition-colors"
                >
                  {isRtl ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
                </button>
                <div className="flex items-center gap-1">
                  {Array.from({ length: totalPages }).map((_, idx) => (
                    <button
                      key={idx}
                      onClick={() => setCurrentPage(idx + 1)}
                      className={`w-8 h-8 rounded-lg text-sm font-bold transition-all ${currentPage === idx + 1
                          ? 'bg-theme-scrap text-white'
                          : 'text-gray-500 hover:bg-white border border-transparent'
                        }`}
                    >
                      {idx + 1}
                    </button>
                  ))}
                </div>
                <button
                  onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages}
                  className="p-2 border border-gray-200 rounded-lg text-gray-500 hover:bg-white disabled:opacity-50 transition-colors"
                >
                  {isRtl ? <ChevronLeft size={18} /> : <ChevronRight size={18} />}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* View Invoice Modal */}
      <ModalOverlay
        isOpen={!!viewingInvoice}
        onClose={() => setViewingInvoice(null)}
        title="تفاصيل الفاتورة"
        printFriendly={true}
      >
        {viewingInvoice && (() => {
          const customerObj = typeof viewingInvoice.customer === 'object' ? viewingInvoice.customer : null;
          const customerName = customerObj?.fullName || (typeof viewingInvoice.customer === 'string' ? viewingInvoice.customer : '---');
          const customerPhone = (customerObj as any)?.phoneNumber || (customerObj as any)?.phone || '';
          const customerAddress = (viewingInvoice as any).customerCountry || (customerObj as any)?.country || (customerObj as any)?.address || '';
          const sellerName = (viewingInvoice.actionBy && typeof viewingInvoice.actionBy === 'object')
            ? viewingInvoice.actionBy.fullName
            : (user?.fullName || '---');
          const invoiceNum = viewingInvoice.invoiceNumber || (viewingInvoice._id || viewingInvoice.id)?.substring(0, 8).toUpperCase();
          const isCancelled = viewingInvoice.status === 'CANCELLED';

          const pricePerGram = viewingInvoice.goldPriceToday || (viewingInvoice.weight && viewingInvoice.totalPrice ? Math.round(viewingInvoice.totalPrice / viewingInvoice.weight) : 0);

          return (
            <div className="flex flex-col items-center justify-center p-6 print:p-0">
              {/* Actions Header (Hidden on Print) */}
              <div className="flex justify-between items-center w-full max-w-3xl mb-6 print:hidden gap-4">
                <div className="flex gap-3">
                  {!isCancelled && (user?.role === 'OWNER' || (viewingInvoice.actionBy && typeof viewingInvoice.actionBy === 'object' ? (viewingInvoice.actionBy._id === user?.id || viewingInvoice.actionBy.id === user?.id) : viewingInvoice.actionBy === user?.id)) && (
                    <>
                      <button
                        onClick={() => setCancelConfirmInvoice(viewingInvoice)}
                        className="px-6 py-2.5 bg-red-50 text-red-600 hover:bg-red-100 border border-red-200 font-bold rounded-xl transition-colors flex items-center gap-2"
                      >
                        <XCircle size={18} /> إلغاء واسترجاع
                      </button>
                      <button
                        onClick={() => {
                          setEditingInvoice(viewingInvoice);
                        }}
                        className="px-6 py-2.5 bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 font-bold rounded-xl transition-colors flex items-center gap-2"
                      >
                        <Edit2 size={18} /> تعديل
                      </button>
                    </>
                  )}
                </div>
                <button
                  onClick={() => window.print()}
                  className="px-6 py-2.5 bg-charcoal text-white hover:bg-black font-bold rounded-xl transition-colors flex items-center gap-2"
                >
                  <Printer size={18} /> طباعة
                </button>
              </div>

              {/* The Printable A4 Sheet */}
              <PaperInvoiceLayout
                invoiceNumber={invoiceNum || ''}
                date={new Date(viewingInvoice.createdAt).toLocaleString('ar-EG', { dateStyle: 'short', timeStyle: 'short' })}
                customerName={customerName}
                customerPhone={customerPhone}
                customerAddress={customerAddress}
                sellerName={sellerName}
                totalAmount={viewingInvoice.totalPrice || 0}
                items={[{
                  name:
                    viewingInvoice.displayItemLabel ||
                    `${viewingInvoice.itemDescription?.trim() ? `${viewingInvoice.itemDescription.trim()} ` : ''}تصفيات عيار ${viewingInvoice.karat || 21}`,
                  karat: viewingInvoice.karat || '---',
                  weight: viewingInvoice.weight || 0,
                  price: viewingInvoice.totalPrice || 0,
                  pricePerGram: pricePerGram
                }]}
              />
            </div>
          );
        })()}
      </ModalOverlay>

      {/* Edit Modal */}
      <EditScrapInvoiceModal
        isOpen={!!editingInvoice}
        onClose={() => setEditingInvoice(null)}
        invoice={editingInvoice}
        onSuccess={() => {
          fetchInvoices();
          setViewingInvoice(null);
        }}
      />

      {/* Cancel Confirmation Modal */}
      <ModalOverlay
        isOpen={!!cancelConfirmInvoice}
        onClose={() => setCancelConfirmInvoice(null)}
        title="تأكيد إلغاء الفاتورة"
      >
        <div className="space-y-6">
          <div className="flex items-center gap-4 text-red-600 bg-red-50 p-4 rounded-xl border border-red-100">
            <AlertCircle size={24} className="shrink-0" />
            <p className="font-bold text-sm leading-relaxed">
              هل أنت متأكد من إلغاء هذه الفاتورة بالكامل؟ سيتم استرجاع كمية الذهب وتصفير الحساب في الخزنة.
            </p>
          </div>
          <div className="flex gap-4 pt-4 border-t border-gray-100">
            <button
              onClick={handleCancelInvoice}
              disabled={isCanceling}
              className="flex-1 py-3.5 bg-red-600 hover:bg-red-700 text-white font-bold rounded-xl flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
            >
              {isCanceling ? <Loader2 size={18} className="animate-spin" /> : <XCircle size={18} />}
              نعم، إلغاء الفاتورة
            </button>
            <button
              onClick={() => setCancelConfirmInvoice(null)}
              disabled={isCanceling}
              className="px-6 py-3.5 border border-gray-200 text-gray-500 font-medium rounded-xl hover:bg-gray-50 transition-colors"
            >
              تراجع
            </button>
          </div>
        </div>
      </ModalOverlay>
    </div>
  );
};

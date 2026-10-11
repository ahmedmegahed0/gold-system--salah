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
  Trash2,
  Printer,
  Edit2,
  ChevronLeft,
  ChevronRight,
  Save
} from 'lucide-react';
import { useAuth } from '../../core/context/AuthContext';
import { useBullionSales } from '../../hooks/useBullionSales';
import type { BullionSale } from '../../common/types/bullion-sales.types';

const ModalOverlay: React.FC<{ isOpen: boolean; onClose: () => void; title: string; children: React.ReactNode; printFriendly?: boolean }> = ({ isOpen, onClose, title, children, printFriendly = false }) => {
  if (!isOpen) return null;
  return (
    <div className={`fixed inset-0 z-50 flex items-center justify-center ${printFriendly ? 'print:static print:inset-auto print:z-auto print:flex-none print:bg-white' : ''}`}>
      <div className={`absolute inset-0 bg-charcoal/50 backdrop-blur-sm transition-opacity ${printFriendly ? 'print:hidden' : ''}`} onClick={onClose} />
      <div className={`relative w-full ${printFriendly ? 'max-w-4xl bg-gray-50/50' : 'max-w-2xl bg-white'} mx-4 rounded-2xl shadow-2xl border border-gray-100 animate-in fade-in zoom-in-95 max-h-[90vh] flex flex-col ${printFriendly ? 'print:max-w-none print:w-full print:mx-0 print:border-none print:shadow-none print:rounded-none print:max-h-none print:block print:p-8 print:bg-white' : ''}`}>
        <div className={`flex items-center justify-between px-8 py-6 border-b border-gray-100 shrink-0 bg-white rounded-t-2xl ${printFriendly ? 'print:hidden' : ''}`}>
          <h2 className="text-xl font-bold text-charcoal">{title}</h2>
          <button onClick={onClose} className="p-2 rounded-lg text-gray-400 hover:text-charcoal hover:bg-gray-50 transition-colors"><X size={20} /></button>
        </div>
        <div className={`p-8 overflow-y-auto ${printFriendly ? 'print:overflow-visible print:p-0' : ''}`}>{children}</div>
      </div>
    </div>
  );
};

const EditInvoiceModal: React.FC<{ isOpen: boolean; onClose: () => void; invoice: BullionSale | null; onSubmit: (id: string, data: any) => Promise<void> }> = ({ isOpen, onClose, invoice, onSubmit }) => {
  const [items, setItems] = useState<{ bullionItem: string; quantity: number; title: string; goldPricePerGram: number; makingChargePerUnit: number; }[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (invoice) {
      setItems(
        invoice.items.map((item) => ({
          bullionItem: typeof item.bullionItem === 'object' ? (item.bullionItem as any)._id : item.bullionItem,
          quantity: item.quantity,
          title: item.title,
          goldPricePerGram: item.goldPricePerGram,
          makingChargePerUnit: item.makingChargePerUnit,
        }))
      );
      setError('');
    }
  }, [invoice]);

  const updateItemField = (index: number, field: string, value: any) => {
    const newItems = [...items];
    (newItems[index] as any)[field] = value;
    setItems(newItems);
  };

  const removeItem = (index: number) => setItems(items.filter((_, i) => i !== index));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!invoice) return;
    setSaving(true);
    setError('');
    try {
      await onSubmit(invoice._id, {
        items: items.map((i) => ({ bullionItem: i.bullionItem, quantity: i.quantity, goldPricePerGram: i.goldPricePerGram, makingChargePerUnit: i.makingChargePerUnit })),
      });
      onClose();
    } catch (err: any) {
      setError(err.message || 'حدث خطأ أثناء التعديل');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalOverlay isOpen={isOpen} onClose={onClose} title="تعديل فاتورة السبايك">
      <form onSubmit={handleSubmit} className="space-y-6">
        {error && <div className="flex items-center gap-2 p-3 bg-red-50 text-red-600 text-sm rounded-xl border border-red-100"><AlertCircle size={16} />{error}</div>}
        <div>
          <label className="block text-sm font-bold text-charcoal mb-3">تعديل الأصناف</label>
          <div className="space-y-4">
            {items.map((item, idx) => (
              <div key={idx} className="flex flex-col gap-3 bg-gray-50 p-4 rounded-xl border border-gray-100">
                <div className="flex justify-between items-center">
                  <span className="font-bold text-base text-charcoal">{item.title}</span>
                  <button type="button" onClick={() => removeItem(idx)} className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg transition-colors"><Trash2 size={16} /></button>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-gray-500 mb-1">العدد</label>
                    <input type="number" min="1" value={item.quantity || ''} onChange={(e) => updateItemField(idx, 'quantity', parseInt(e.target.value) || 1)} className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-1 focus:ring-gold focus:border-gold font-bold text-center" dir="ltr" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-500 mb-1">سعر الجرام</label>
                    <input type="number" min="0" value={item.goldPricePerGram || ''} onChange={(e) => updateItemField(idx, 'goldPricePerGram', parseFloat(e.target.value) || 0)} className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-1 focus:ring-gold focus:border-gold font-bold text-center" dir="ltr" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-500 mb-1">مصنعية القطعة</label>
                    <input type="number" min="0" value={item.makingChargePerUnit || ''} onChange={(e) => updateItemField(idx, 'makingChargePerUnit', parseFloat(e.target.value) || 0)} className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-1 focus:ring-gold focus:border-gold font-bold text-center" dir="ltr" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="flex gap-4 pt-4 mt-6 border-t border-gray-100">
          <button type="submit" disabled={saving} className="flex-1 py-3.5 bg-gold hover:bg-[#b59540] text-white font-bold rounded-xl shadow-sm hover:shadow-md disabled:opacity-50 flex items-center justify-center gap-2">{saving ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />} حفظ التعديلات</button>
          <button type="button" onClick={onClose} className="px-6 py-3.5 border border-gray-200 text-gray-500 font-medium rounded-xl hover:bg-gray-50">إلغاء</button>
        </div>
      </form>
    </ModalOverlay>
  );
};

export const BullionInvoicesPage: React.FC = () => {
  const { i18n } = useTranslation();
  const isRtl = i18n.language.startsWith('ar');
  const { user } = useAuth();
  
  const { invoices, fetchInvoices, isLoading, error, updateSale, cancelSale } = useBullionSales();
  
  const [activeTab, setActiveTab] = useState<'COMPLETED' | 'CANCELLED'>('COMPLETED');
  const [searchTerm, setSearchTerm] = useState('');
  const [viewingInvoice, setViewingInvoice] = useState<BullionSale | null>(null);
  const [editingInvoice, setEditingInvoice] = useState<BullionSale | null>(null);
  const [cancelConfirmInvoice, setCancelConfirmInvoice] = useState<BullionSale | null>(null);

  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 8;

  useEffect(() => {
    fetchInvoices();
  }, [fetchInvoices]);

  const filteredInvoices = useMemo(() => {
    let list = invoices.filter(inv => inv.status === activeTab);
    if (searchTerm) {
      const searchLower = searchTerm.toLowerCase();
      list = list.filter((inv) => {
        const matchesInvoiceNumber = inv.invoiceNumber.toLowerCase().includes(searchLower);
        const customer = inv.customer as any;
        const customerPhone = customer?.phone || customer?.phoneNumber || '';
        const matchesPhone = customerPhone.toLowerCase().includes(searchLower);
        const customerName = customer?.fullName || customer?.name || '';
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

  return (
    <div className="space-y-6 relative">
      <div className={viewingInvoice ? 'print:hidden' : ''}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-charcoal flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-theme-sales/10 text-theme-sales"><FileText size={24} /></div>
              فواتير السبايك والجنيهات
            </h1>
            <p className="text-gray-400 text-sm mt-1 mr-14">إدارة فواتير بيع السبايك والجنيهات وعرض تفاصيلها</p>
          </div>
        </div>

        {error && <div className="flex items-center gap-3 p-4 bg-red-50 text-red-600 rounded-xl border border-red-100"><AlertCircle size={18} /><span className="text-sm font-medium">{error}</span></div>}

        <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-gray-100 bg-gray-50/30 px-6 py-4 gap-4">
            <div className="flex p-1 bg-gray-100/80 rounded-lg">
              <button onClick={() => setActiveTab('COMPLETED')} className={`px-4 py-1.5 rounded-md text-sm font-bold transition-all ${activeTab === 'COMPLETED' ? 'bg-white text-charcoal shadow-sm' : 'text-gray-500 hover:text-charcoal'}`}>فواتير مكتملة</button>
              <button onClick={() => setActiveTab('CANCELLED')} className={`px-4 py-1.5 rounded-md text-sm font-bold transition-all ${activeTab === 'CANCELLED' ? 'bg-white text-charcoal shadow-sm' : 'text-gray-500 hover:text-charcoal'}`}>فواتير ملغاة</button>
            </div>
            <div className="relative w-full sm:w-64">
              <input type="text" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} placeholder="بحث برقم الفاتورة أو الاسم أو الهاتف..." className={`w-full py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-gold focus:border-gold bg-white transition-all ${isRtl ? 'pl-4 pr-10' : 'pr-4 pl-10'}`} />
              <Search size={16} className={`absolute top-2.5 text-gray-400 ${isRtl ? 'right-3' : 'left-3'}`} />
            </div>
          </div>

          <div className="overflow-x-auto">
            {isLoading ? (
              <div className="flex flex-col items-center justify-center py-24 gap-3 text-gray-400"><Loader2 size={32} className="animate-spin text-gold" /><span className="font-medium text-sm">جاري التحميل...</span></div>
            ) : filteredInvoices.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-24 text-gray-400"><div className="w-16 h-16 rounded-full bg-gray-50 flex items-center justify-center mb-4"><FileText size={28} /></div><p className="font-medium">لا توجد فواتير مطابقة</p></div>
            ) : (
              <table className={`w-full text-base ${isRtl ? 'text-right' : 'text-left'}`}>
                <thead className="bg-gray-50/70 text-gray-400 border-b border-gray-100">
                  <tr>
                    <th className="px-6 py-4 font-semibold">رقم الفاتورة</th>
                    <th className="px-6 py-4 font-semibold">التاريخ</th>
                    <th className="px-6 py-4 font-semibold">العميل</th>
                    <th className="px-6 py-4 font-semibold">إجمالي الذهب</th>
                    <th className="px-6 py-4 font-semibold">المصنعية</th>
                    <th className="px-6 py-4 font-semibold">السعر الكلي</th>
                    <th className="px-6 py-4 font-semibold">الحالة</th>
                    <th className="px-6 py-4 font-semibold text-center">إجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {currentInvoices.map((inv, index) => (
                    <tr key={inv._id} className={`${index % 2 === 0 ? 'bg-white' : 'bg-[#f4f7f4]'} hover:bg-gold/[0.05] transition-colors group border-b border-gray-100 last:border-0`}>
                      <td className="px-6 py-4"><button onClick={() => setViewingInvoice(inv)} className="font-black text-charcoal bg-gray-50 px-3 py-1.5 rounded text-base cursor-pointer hover:bg-gray-200 hover:text-gold transition-colors" dir="ltr">#{inv.invoiceNumber}</button></td>
                      <td className="px-6 py-4"><div className="flex items-center gap-1.5 text-gray-500 text-sm font-semibold" dir="ltr"><Calendar size={14} />{new Date(inv.createdAt).toLocaleDateString('ar-EG')}</div></td>
                      <td className="px-6 py-4"><div className="inline-flex items-center gap-2 bg-blue-50 text-blue-700 px-3 py-1.5 rounded-lg border border-blue-100/50"><User size={14} /><span className="font-bold text-sm">{(inv.customer as any)?.fullName || '---'}</span></div></td>
                      <td className="px-6 py-4"><span className="inline-block bg-amber-50 text-amber-700 px-3 py-1.5 rounded-lg border border-amber-100/50 font-bold text-sm" dir="ltr">{inv.totalGoldWeight.toFixed(2)}g</span></td>
                      <td className="px-6 py-4"><span className="inline-block bg-purple-50 text-purple-700 px-3 py-1.5 rounded-lg border border-purple-100/50 font-bold text-sm" dir="ltr">{inv.totalMakingCharges.toLocaleString()} ج.م</span></td>
                      <td className="px-6 py-4"><span className="inline-block bg-emerald-50 text-emerald-700 px-3 py-1.5 rounded-lg border border-emerald-100/50 font-black text-sm" dir="ltr">{inv.grandTotal.toLocaleString()} ج.م</span></td>
                      <td className="px-6 py-4">{inv.status === 'COMPLETED' ? <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 text-emerald-600 rounded-md text-sm font-bold"><CheckCircle2 size={14} /> مكتملة</span> : <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-theme-returns/10 text-theme-returns rounded-md text-sm font-bold"><XCircle size={14} /> ملغاة</span>}</td>
                      <td className="px-6 py-4"><div className="flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"><button onClick={() => setViewingInvoice(inv)} className="px-3 py-1.5 text-gold hover:text-white border border-gold hover:bg-gold rounded-lg transition-colors font-bold text-xs flex items-center gap-1.5"><Eye size={14} /> عرض</button></div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {filteredInvoices.length > 0 && !isLoading && (
            <div className="flex items-center justify-between px-6 py-4 border-t border-gray-100 bg-gray-50/30">
              <span className="text-sm text-gray-500 font-medium">عرض <span className="font-bold text-charcoal">{((currentPage - 1) * ITEMS_PER_PAGE) + 1}</span> إلى <span className="font-bold text-charcoal">{Math.min(currentPage * ITEMS_PER_PAGE, filteredInvoices.length)}</span> من <span className="font-bold text-charcoal">{filteredInvoices.length}</span> فواتير</span>
              <div className="flex items-center gap-2">
                <button onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={currentPage === 1} className="p-2 border border-gray-200 rounded-lg text-gray-500 hover:bg-white disabled:opacity-50 transition-colors">{isRtl ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}</button>
                <div className="flex items-center gap-1">
                  {Array.from({ length: totalPages }).map((_, idx) => (
                    <button key={idx} onClick={() => setCurrentPage(idx + 1)} className={`w-8 h-8 rounded-lg text-sm font-bold transition-all ${currentPage === idx + 1 ? 'bg-theme-sales text-white' : 'text-gray-500 hover:bg-white border border-transparent'}`}>{idx + 1}</button>
                  ))}
                </div>
                <button onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages} className="p-2 border border-gray-200 rounded-lg text-gray-500 hover:bg-white disabled:opacity-50 transition-colors">{isRtl ? <ChevronLeft size={18} /> : <ChevronRight size={18} />}</button>
              </div>
            </div>
          )}
        </div>
      </div>

      <ModalOverlay isOpen={!!viewingInvoice} onClose={() => setViewingInvoice(null)} title="تفاصيل الفاتورة" printFriendly={true}>
        {viewingInvoice && (() => {
          const customerName = (viewingInvoice.customer as any)?.fullName || '---';
          const sellerName = (viewingInvoice.seller as any)?.fullName || '---';
          return (
            <div className="flex flex-col items-center justify-center p-6 print:p-0">
              <div className="flex justify-between items-center w-full max-w-3xl mb-6 print:hidden gap-4">
                <div className="flex gap-3">
                  {viewingInvoice.status === 'COMPLETED' && user?.role === 'OWNER' && (
                    <>
                      <button onClick={() => setCancelConfirmInvoice(viewingInvoice)} className="px-6 py-2.5 bg-red-50 text-red-600 hover:bg-red-100 border border-red-200 font-bold rounded-xl transition-colors flex items-center gap-2"><XCircle size={18} /> إلغاء واسترجاع</button>
                      <button onClick={() => { setViewingInvoice(null); setEditingInvoice(viewingInvoice); }} className="px-6 py-2.5 bg-white border border-gray-200 text-charcoal hover:bg-gray-50 font-bold rounded-xl transition-colors flex items-center gap-2"><Edit2 size={18} /> تعديل</button>
                    </>
                  )}
                </div>
                <button onClick={() => window.print()} className="px-6 py-2.5 bg-charcoal text-white hover:bg-black font-bold rounded-xl transition-colors flex items-center gap-2"><Printer size={18} /> طباعة</button>
              </div>

              <PaperInvoiceLayout
                invoiceNumber={viewingInvoice.invoiceNumber}
                date={new Date(viewingInvoice.createdAt).toLocaleString('ar-EG', { dateStyle: 'short', timeStyle: 'short' })}
                customerName={customerName}
                customerPhone={(viewingInvoice.customer as any)?.phoneNumber || (viewingInvoice.customer as any)?.phone || ''}
                sellerName={sellerName}
                totalAmount={viewingInvoice.grandTotal || 0}
                items={viewingInvoice.items.map((item) => ({
                  name: item.title + (item.quantity > 1 ? ` (عدد ${item.quantity})` : ''),
                  karat: 24, // Most bullion is 24K, can be hardcoded or extracted if available
                  weight: item.weightPerUnit * item.quantity,
                  price: item.itemTotalPrice,
                  pricePerGram: item.goldPricePerGram || 0
                }))}
              />
            </div>
          );
        })()}
      </ModalOverlay>

      <EditInvoiceModal
        isOpen={!!editingInvoice}
        onClose={() => setEditingInvoice(null)}
        invoice={editingInvoice}
        onSubmit={async (id, data) => { await updateSale(id, data); }}
      />

      <ModalOverlay isOpen={!!cancelConfirmInvoice} onClose={() => setCancelConfirmInvoice(null)} title="تأكيد إلغاء الفاتورة">
        <div className="space-y-6">
          <div className="flex items-center gap-4 text-red-600 bg-red-50 p-4 rounded-xl border border-red-100">
            <AlertCircle size={24} className="shrink-0" />
            <p className="font-bold text-sm leading-relaxed">هل أنت متأكد من إلغاء هذه الفاتورة بالكامل؟ سيتم استرجاع القطع وتصفير الخزنة.</p>
          </div>
          <div className="flex gap-4 pt-4 border-t border-gray-100">
            <button onClick={async () => { if (cancelConfirmInvoice) { await cancelSale(cancelConfirmInvoice._id); setCancelConfirmInvoice(null); setViewingInvoice(null); } }} className="flex-1 py-3.5 bg-red-600 hover:bg-red-700 text-white font-bold rounded-xl flex items-center justify-center gap-2"><XCircle size={18} /> نعم، إلغاء الفاتورة</button>
            <button onClick={() => setCancelConfirmInvoice(null)} className="px-6 py-3.5 border border-gray-200 text-gray-500 font-medium rounded-xl hover:bg-gray-50">تراجع</button>
          </div>
        </div>
      </ModalOverlay>
    </div>
  );
};

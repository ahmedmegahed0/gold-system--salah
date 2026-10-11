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
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { useAuth } from '../../core/context/AuthContext';
import { useBarcodeSales } from '../../hooks/useBarcodeSales';
import type { BarcodeInvoice } from '../../common/types/barcode-sales.types';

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

export const BarcodeInvoicesPage: React.FC = () => {
  const { i18n } = useTranslation();
  const isRtl = i18n.language.startsWith('ar');
  const { user } = useAuth();
  
  const { invoices, fetchInvoices, isLoading, error, cancelBarcodeInvoice } = useBarcodeSales();
  
  const [activeTab, setActiveTab] = useState<'ACTIVE' | 'CANCELLED'>('ACTIVE');
  const [searchTerm, setSearchTerm] = useState('');
  const [viewingInvoice, setViewingInvoice] = useState<BarcodeInvoice | null>(null);
  const [cancelConfirmInvoice, setCancelConfirmInvoice] = useState<BarcodeInvoice | null>(null);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);

  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 8;

  useEffect(() => {
    fetchInvoices();
  }, [fetchInvoices]);

  const filteredInvoices = useMemo(() => {
    let list = invoices.filter(inv => {
      const status = inv.status || 'ACTIVE';
      return activeTab === 'ACTIVE' ? status !== 'CANCELLED' : status === 'CANCELLED';
    });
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
              فواتير الباركود
            </h1>
            <p className="text-gray-400 text-sm mt-1 mr-14">إدارة فواتير بيع الباركود وعرض تفاصيلها</p>
          </div>
        </div>

        {error && <div className="flex items-center gap-3 p-4 bg-red-50 text-red-600 rounded-xl border border-red-100"><AlertCircle size={18} /><span className="text-sm font-medium">{error}</span></div>}

        <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-gray-100 bg-gray-50/30 px-6 py-4 gap-4">
            <div className="flex p-1 bg-gray-100/80 rounded-lg">
              <button onClick={() => setActiveTab('ACTIVE')} className={`px-4 py-1.5 rounded-md text-sm font-bold transition-all ${activeTab === 'ACTIVE' ? 'bg-white text-charcoal shadow-sm' : 'text-gray-500 hover:text-charcoal'}`}>فواتير مكتملة</button>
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
                    <th className="px-6 py-4 font-semibold">الصور</th>
                    <th className="px-6 py-4 font-semibold">إجمالي الذهب</th>
                    <th className="px-6 py-4 font-semibold">السعر الكلي</th>
                    <th className="px-6 py-4 font-semibold">الحالة</th>
                    <th className="px-6 py-4 font-semibold text-center">إجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {currentInvoices.map((inv, index) => {
                    const totalGoldWeight = inv.items?.reduce((sum, item) => sum + (item.weight || 0), 0) || 0;
                    return (
                    <tr key={inv._id} className={`${index % 2 === 0 ? 'bg-white' : 'bg-[#f4f7f4]'} hover:bg-gold/[0.05] transition-colors group border-b border-gray-100 last:border-0`}>
                      <td className="px-6 py-4"><button onClick={() => setViewingInvoice(inv)} className="font-black text-charcoal bg-gray-50 px-3 py-1.5 rounded text-base cursor-pointer hover:bg-gray-200 hover:text-gold transition-colors" dir="ltr">#{inv.invoiceNumber}</button></td>
                      <td className="px-6 py-4"><div className="flex items-center gap-1.5 text-gray-500 text-sm font-semibold" dir="ltr"><Calendar size={14} />{new Date(inv.createdAt).toLocaleDateString('ar-EG')}</div></td>
                      <td className="px-6 py-4"><div className="inline-flex items-center gap-2 bg-blue-50 text-blue-700 px-3 py-1.5 rounded-lg border border-blue-100/50"><User size={14} /><span className="font-bold text-sm">{(inv.customer as any)?.fullName || '---'}</span></div></td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-1 flex-wrap max-w-[100px]">
                          {inv.items?.flatMap(item => item.images || []).filter(Boolean).slice(0, 3).map((imgUrl, i) => (
                            <img 
                              key={i} 
                              src={imgUrl} 
                              alt="Item" 
                              className="w-8 h-8 rounded object-cover cursor-pointer hover:opacity-80 transition-opacity border border-gray-200 shadow-sm"
                              onClick={() => setSelectedImage(imgUrl)}
                            />
                          ))}
                          {(inv.items?.flatMap(item => item.images || []).filter(Boolean).length || 0) > 3 && (
                            <div className="w-8 h-8 rounded bg-gray-100 flex items-center justify-center text-xs font-bold text-gray-500 border border-gray-200">
                              +{(inv.items?.flatMap(item => item.images || []).filter(Boolean).length || 0) - 3}
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4"><span className="inline-block bg-amber-50 text-amber-700 px-3 py-1.5 rounded-lg border border-amber-100/50 font-bold text-sm" dir="ltr">{totalGoldWeight.toFixed(2)}g</span></td>
                      <td className="px-6 py-4"><span className="inline-block bg-emerald-50 text-emerald-700 px-3 py-1.5 rounded-lg border border-emerald-100/50 font-black text-sm" dir="ltr">{(inv.totalAmount || 0).toLocaleString('en-US', { maximumFractionDigits: 0 })} ج.م</span></td>
                      <td className="px-6 py-4">{inv.status === 'ACTIVE' ? <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 text-emerald-600 rounded-md text-sm font-bold"><CheckCircle2 size={14} /> مكتملة</span> : <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-theme-returns/10 text-theme-returns rounded-md text-sm font-bold"><XCircle size={14} /> ملغاة</span>}</td>
                      <td className="px-6 py-4"><div className="flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"><button onClick={() => setViewingInvoice(inv)} className="px-3 py-1.5 text-gold hover:text-white border border-gold hover:bg-gold rounded-lg transition-colors font-bold text-xs flex items-center gap-1.5"><Eye size={14} /> عرض</button></div></td>
                    </tr>
                  )})}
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
          const sellerName = (viewingInvoice.createdBy as any)?.fullName || (viewingInvoice.cashier as any)?.fullName || (viewingInvoice.seller as any)?.fullName || (viewingInvoice as any).soldBy?.fullName || (viewingInvoice as any).actionBy?.fullName || user?.fullName || '---';

          return (
            <div className="flex flex-col items-center justify-center p-6 print:p-0">
              <div className="flex justify-between items-center w-full max-w-3xl mb-6 print:hidden gap-4">
                <div className="flex gap-3">
                  {viewingInvoice.status === 'ACTIVE' && user?.role === 'OWNER' && (
                    <>
                      <button onClick={() => setCancelConfirmInvoice(viewingInvoice)} className="px-6 py-2.5 bg-red-50 text-red-600 hover:bg-red-100 border border-red-200 font-bold rounded-xl transition-colors flex items-center gap-2"><XCircle size={18} /> إلغاء واسترجاع</button>
                    </>
                  )}
                </div>
                <button onClick={() => window.print()} className="px-6 py-2.5 bg-charcoal text-white hover:bg-black font-bold rounded-xl transition-colors flex items-center gap-2"><Printer size={18} /> طباعة</button>
              </div>

              <PaperInvoiceLayout
                invoiceNumber={viewingInvoice.invoiceNumber}
                date={new Date(viewingInvoice.createdAt).toLocaleString('ar-EG', { dateStyle: 'short', timeStyle: 'short' })}
                customerName={customerName}
                customerPhone={(viewingInvoice.customer as any)?.phone || (viewingInvoice.customer as any)?.phoneNumber || ''}
                customerAddress={viewingInvoice.customerCountry || (typeof viewingInvoice.customer === 'object' ? viewingInvoice.customer.country || (viewingInvoice.customer as any).address : '')}
                sellerName={sellerName}
                totalAmount={viewingInvoice.totalAmount || 0}
                items={viewingInvoice.items?.map((item) => {
                  const gp = (item as any).goldPricePerGram || 0;
                  const mp = item.makingChargePerGram || 0;
                  const pricePerGram = gp > 0 ? gp : ((item.weight && item.itemTotal ? (item.itemTotal / item.weight) : 0) - mp);
                  return {
                    name: item.title + (item.barcode ? ` (${item.barcode})` : ''),
                    karat: item.karat || '---',
                    weight: item.weight || 0,
                    price: item.itemTotal || 0,
                    pricePerGram: pricePerGram,
                    images: item.images
                  };
                }) || []}
              />
            </div>
          );
        })()}
      </ModalOverlay>

      <ModalOverlay isOpen={!!cancelConfirmInvoice} onClose={() => setCancelConfirmInvoice(null)} title="تأكيد إلغاء الفاتورة">
        <div className="space-y-6">
          <div className="flex items-center gap-4 text-red-600 bg-red-50 p-4 rounded-xl border border-red-100">
            <AlertCircle size={24} className="shrink-0" />
            <p className="font-bold text-sm leading-relaxed">هل أنت متأكد من إلغاء هذه الفاتورة بالكامل؟ سيتم استرجاع القطع وتصفير الخزنة.</p>
          </div>
          <div className="flex gap-4 pt-4 border-t border-gray-100">
            <button onClick={async () => { if (cancelConfirmInvoice) { await cancelBarcodeInvoice(cancelConfirmInvoice._id); setCancelConfirmInvoice(null); setViewingInvoice(null); } }} className="flex-1 py-3.5 bg-red-600 hover:bg-red-700 text-white font-bold rounded-xl flex items-center justify-center gap-2"><XCircle size={18} /> نعم، إلغاء الفاتورة</button>
            <button onClick={() => setCancelConfirmInvoice(null)} className="px-6 py-3.5 border border-gray-200 text-gray-500 font-medium rounded-xl hover:bg-gray-50">تراجع</button>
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
              onClick={() => setSelectedImage(null)}
              className="absolute -top-12 right-0 md:-right-12 text-white/70 hover:text-white transition-colors bg-black/20 hover:bg-black/40 p-2 rounded-full cursor-pointer"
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

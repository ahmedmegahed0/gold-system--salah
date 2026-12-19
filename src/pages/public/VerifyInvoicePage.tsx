import React, { useEffect, useState, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import axios from 'axios';
import {
  ShieldCheck,
  XCircle,
  AlertTriangle,
  WifiOff,
  Calendar,
  Clock,
  User,
  MapPin,
  Printer,
  RotateCcw,
  FileText,
  Scale,
} from 'lucide-react';
import logoImg from '../../assets/logo .jpeg';
import { BarcodeSalesService } from '../../services/barcode-sales.service';
import type { PublicBarcodeInvoice } from '../../common/types/barcode-sales.types';

type FetchState = 'loading' | 'success' | 'not_found' | 'error';

function splitGramsAndMilli(weight: number): { grams: number; milli: string } {
  const safe = Number.isFinite(weight) && weight > 0 ? weight : 0;
  const totalHundredths = Math.round(safe * 100);
  const grams = Math.floor(totalHundredths / 100);
  const milli = String(totalHundredths % 100).padStart(2, '0');
  return { grams, milli };
}

function formatEgyptDateParts(isoString: string): {
  weekday: string;
  dateStr: string;
  timeStr: string;
} {
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) {
    return { weekday: '---', dateStr: '---', timeStr: '---' };
  }

  const weekday = new Intl.DateTimeFormat('ar-EG', {
    weekday: 'long',
    timeZone: 'Africa/Cairo',
  }).format(parsed);

  const dateStr = new Intl.DateTimeFormat('ar-EG', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'Africa/Cairo',
  }).format(parsed);

  const timeStr = new Intl.DateTimeFormat('ar-EG', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Africa/Cairo',
  }).format(parsed);

  return { weekday, dateStr, timeStr };
}

const VerificationSkeleton: React.FC = () => (
  <div className="space-y-4 animate-pulse" aria-label="جاري التحقق من الفاتورة">
    <div className="h-14 rounded-2xl bg-gray-200/70" />
    <div className="bg-white rounded-2xl border border-gray-100 p-5 space-y-3">
      <div className="h-5 w-40 rounded bg-gray-200/70" />
      <div className="grid grid-cols-2 gap-3">
        <div className="h-12 rounded-xl bg-gray-100" />
        <div className="h-12 rounded-xl bg-gray-100" />
      </div>
    </div>
    <div className="bg-white rounded-2xl border border-gray-100 p-5 space-y-3">
      <div className="h-5 w-32 rounded bg-gray-200/70" />
      <div className="h-16 rounded-xl bg-gray-100" />
      <div className="h-16 rounded-xl bg-gray-100" />
    </div>
    <div className="h-24 rounded-2xl bg-gray-200/60" />
  </div>
);

export const VerifyInvoicePage: React.FC = () => {
  const { token } = useParams<{ token: string }>();
  const [state, setState] = useState<FetchState>('loading');
  const [invoice, setInvoice] = useState<PublicBarcodeInvoice | null>(null);
  const [errorMessage, setErrorMessage] = useState('');

  const loadInvoice = useCallback(
    async (signal?: AbortSignal) => {
      if (!token?.trim()) {
        setState('not_found');
        return;
      }

      setState('loading');
      setErrorMessage('');

      try {
        const data = await BarcodeSalesService.getPublicInvoiceByToken(token.trim(), signal);
        if (signal?.aborted) return;
        setInvoice(data);
        setState('success');
      } catch (err: unknown) {
        if (axios.isCancel(err) || signal?.aborted) return;
        if (axios.isAxiosError(err) && err.response?.status === 404) {
          setState('not_found');
          return;
        }
        setErrorMessage('تعذر الاتصال بالخادم للتحقق من الفاتورة. يرجى المحاولة مرة أخرى.');
        setState('error');
      }
    },
    [token]
  );

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void loadInvoice(controller.signal);
    }, 0);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [loadInvoice]);

  const dateParts = invoice ? formatEgyptDateParts(invoice.createdAt) : null;
  const totalWeightValue = invoice
    ? invoice.totalNetWeight ||
    invoice.items?.reduce((sum, item) => sum + (Number(item.netWeight) || 0), 0) ||
    0
    : 0;
  const totalWeightSplit = splitGramsAndMilli(totalWeightValue);

  return (
    <div
      className="force-light min-h-screen bg-[#FAF8F4] text-[#1A1A1A] font-sans py-6 px-4 sm:py-10 print:bg-white print:p-0"
      dir="rtl"
    >
      <div className="max-w-lg mx-auto space-y-4">
        {/* Brand Header */}
        <header className="bg-white rounded-2xl border border-[#C9A84C]/25 shadow-sm px-5 py-5 flex items-center gap-4 print:shadow-none print:border-gray-200">
          <div className="w-16 h-16 shrink-0 rounded-full border-2 border-[#C9A84C] p-0.5 bg-white shadow-xs">
            <div className="w-full h-full rounded-full overflow-hidden bg-black flex items-center justify-center">
              <img src={logoImg} alt="شعار ليلة القدر" className="w-full h-full object-cover scale-110" />
            </div>
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#9c7d29] mb-0.5">التحقق الإلكتروني من الفاتورة</p>
            <h1 className="text-lg sm:text-xl font-black text-[#1A1A1A] leading-snug">
              مصوغات ومجوهرات ليلة القدر
            </h1>
            <p className="text-[11px] text-gray-500 mt-0.5">
              منوف - ش السينما - أول سوق الصرف (الصاغة)
            </p>
          </div>
        </header>

        {/* Loading State */}
        {state === 'loading' && <VerificationSkeleton />}

        {/* Not Found (404) */}
        {state === 'not_found' && (
          <section className="bg-white rounded-2xl border border-amber-200 shadow-sm p-8 text-center space-y-3">
            <div className="w-14 h-14 mx-auto rounded-full bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600">
              <AlertTriangle size={28} />
            </div>
            <h2 className="text-lg font-black text-[#1A1A1A]">الفاتورة غير موجودة</h2>
            <p className="text-sm text-gray-500 leading-relaxed">
              الرابط غير صالح أو لم يتم العثور على فاتورة مطابقة لرمز التحقق. يرجى التأكد من مسح رمز
              الـ QR المطبوع على الفاتورة الأصلية.
            </p>
          </section>
        )}

        {/* Network Error */}
        {state === 'error' && (
          <section className="bg-white rounded-2xl border border-red-200 shadow-sm p-8 text-center space-y-4">
            <div className="w-14 h-14 mx-auto rounded-full bg-red-50 border border-red-200 flex items-center justify-center text-red-600">
              <WifiOff size={28} />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-lg font-black text-[#1A1A1A]">تعذر التحقق حالياً</h2>
              <p className="text-sm text-gray-500">{errorMessage}</p>
            </div>
            <button
              type="button"
              onClick={() => void loadInvoice()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#C9A84C] hover:bg-[#b59540] text-white font-bold text-sm transition-colors cursor-pointer"
            >
              <RotateCcw size={16} />
              <span>إعادة المحاولة</span>
            </button>
          </section>
        )}

        {/* Verified Invoice Content */}
        {state === 'success' && invoice && dateParts && (
          <>
            {/* Status Badge */}
            {invoice.status === 'ACTIVE' ? (
              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl px-4 py-3.5 flex items-center gap-3 shadow-xs">
                <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                  <ShieldCheck size={22} />
                </div>
                <div>
                  <p className="font-black text-emerald-800 text-base">فاتورة أصلية وموثقة</p>
                  <p className="text-xs text-emerald-700/90 font-medium">
                    تم التحقق من بيانات هذه الفاتورة من سجلات المحل الرسمية
                  </p>
                </div>
              </div>
            ) : (
              <div className="bg-red-50 border border-red-200 rounded-2xl px-4 py-3.5 flex items-center gap-3 shadow-xs">
                <div className="w-10 h-10 rounded-full bg-red-100 text-red-700 flex items-center justify-center shrink-0">
                  <XCircle size={22} />
                </div>
                <div>
                  <p className="font-black text-red-800 text-base">فاتورة ملغاة</p>
                  <p className="text-xs text-red-700/90 font-medium">
                    هذه الفاتورة تم إلغاؤها في سجلات المحل وليست سارية
                  </p>
                </div>
              </div>
            )}

            {/* Invoice Meta */}
            <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-gray-100">
                <div className="flex items-center gap-2 text-sm font-bold text-gray-500">
                  <FileText size={16} className="text-[#C9A84C]" />
                  <span>رقم الفاتورة</span>
                </div>
                <span
                  className="font-black text-[#1A1A1A] bg-amber-50 border border-amber-200/70 px-3 py-1 rounded-lg text-sm tabular-nums"
                  dir="ltr"
                >
                  #{invoice.invoiceNumber}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs sm:text-sm">
                <div className="bg-gray-50 rounded-xl p-3 space-y-1">
                  <div className="flex items-center gap-1.5 text-gray-500 font-medium">
                    <Calendar size={14} className="text-[#C9A84C]" />
                    <span>التاريخ</span>
                  </div>
                  <p className="font-bold text-[#1A1A1A]">{dateParts.weekday}</p>
                  <p className="font-semibold text-gray-600 tabular-nums">{dateParts.dateStr}</p>
                </div>

                <div className="bg-gray-50 rounded-xl p-3 space-y-1">
                  <div className="flex items-center gap-1.5 text-gray-500 font-medium">
                    <Clock size={14} className="text-[#C9A84C]" />
                    <span>الوقت (بتوقيت مصر)</span>
                  </div>
                  <p className="font-bold text-[#1A1A1A] tabular-nums">{dateParts.timeStr}</p>
                </div>
              </div>

              {/* Customer Info: Name & Country ONLY (Phone intentionally hidden for privacy) */}
              <div className="pt-3 border-t border-gray-100 grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-amber-50 text-[#9c7d29] flex items-center justify-center shrink-0">
                    <User size={16} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] text-gray-400 font-medium">اسم العميل</p>
                    <p className="font-bold text-[#1A1A1A] truncate">
                      {invoice.customer?.fullName || '---'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-amber-50 text-[#9c7d29] flex items-center justify-center shrink-0">
                    <MapPin size={16} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] text-gray-400 font-medium">البلد</p>
                    <p className="font-bold text-[#1A1A1A] truncate">
                      {invoice.customer?.country || '---'}
                    </p>
                  </div>
                </div>
              </div>
            </section>

            {/* Items Section */}
            <section className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
              <div className="px-5 py-3.5 border-b border-gray-100 bg-gray-50/60 flex items-center justify-between">
                <h2 className="text-sm font-black text-[#1A1A1A]">تفاصيل الأصناف</h2>
                <span className="text-xs font-bold text-gray-500 tabular-nums">
                  {invoice.items?.length || 0} {invoice.items?.length === 1 ? 'صنف' : 'أصناف'}
                </span>
              </div>

              <div className="divide-y divide-gray-100">
                {(invoice.items || []).map((item, idx) => {
                  const { grams, milli } = splitGramsAndMilli(item.netWeight);
                  return (
                    <div key={`${item.barcode || idx}-${idx}`} className="p-4 sm:p-5 space-y-2.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-bold text-[#1A1A1A] text-sm sm:text-base">
                            {item.title}
                          </p>
                          {item.barcode && (
                            <p className="text-[11px] font-mono text-gray-400 mt-0.5" dir="ltr">
                              #{item.barcode}
                            </p>
                          )}
                        </div>
                        <span className="shrink-0 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200/70 text-[#8a6d1f] text-xs font-black tabular-nums">
                          عيار {item.karat}
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-2 text-xs bg-gray-50 rounded-xl p-2.5">
                        <div>
                          <span className="block text-gray-400 font-medium mb-0.5">
                            الوزن (جرام / مللي)
                          </span>
                          <span className="font-black text-[#1A1A1A] tabular-nums">
                            {grams} جم · {milli} مللي
                          </span>
                        </div>
                        <div>
                          <span className="block text-gray-400 font-medium mb-0.5">سعر الجرام</span>
                          <span className="font-bold text-gray-700 tabular-nums">
                            {Math.round(item.goldPricePerGram || 0).toLocaleString('en-US')} ج.م
                          </span>
                        </div>
                        <div className="text-left">
                          <span className="block text-gray-400 font-medium mb-0.5">سعر القطعة</span>
                          <span className="font-black text-emerald-700 tabular-nums">
                            {Math.round(item.finalPrice || 0).toLocaleString('en-US')} ج.م
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Final Summary */}
            <section className="bg-[#1A1A1A] text-white rounded-2xl p-5 shadow-md space-y-3 print:bg-gray-50 print:text-[#1A1A1A] print:border print:border-gray-300 print:shadow-none">
              <div className="flex items-center justify-between text-sm">
                <span className="inline-flex items-center gap-1.5 text-gray-300 print:text-gray-600">
                  <Scale size={16} className="text-[#C9A84C]" />
                  إجمالي الوزن الصافي
                </span>
                <span className="font-bold text-[#C9A84C] tabular-nums">
                  {totalWeightSplit.grams} جم · {totalWeightSplit.milli} مللي
                </span>
              </div>
              <hr className="border-white/10 print:border-gray-200" />
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-gray-200 print:text-gray-700">
                  إجمالي المبلغ المدفوع
                </span>
                <span className="text-2xl font-black text-[#C9A84C] tabular-nums">
                  {Math.round(invoice.totalAmount || 0).toLocaleString('en-US')}{' '}
                  <span className="text-sm">ج.م</span>
                </span>
              </div>
            </section>

            {/* Footer & Print Action */}
            <footer className="bg-white rounded-2xl border border-gray-100 px-5 py-4 flex flex-col sm:flex-row items-center justify-between gap-3">
              <p className="text-xs font-bold text-gray-600 text-center sm:text-right">
                لا تعتمد إلا بختم المحل
              </p>
              <button
                type="button"
                onClick={() => window.print()}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl border border-gray-200 text-xs font-bold text-[#1A1A1A] hover:border-[#C9A84C] hover:text-[#9c7d29] transition-colors cursor-pointer print:hidden"
              >
                <Printer size={15} />
                <span>طباعة / حفظ PDF</span>
              </button>
            </footer>
          </>
        )}
      </div>
    </div>
  );
};


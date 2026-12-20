import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Plus, Edit, Archive, Printer,
  ShoppingCart, ScanLine, X, AlertCircle,
  ChevronLeft, ChevronRight, AlertTriangle, CheckCircle2,
  RotateCcw, Scale, Layers
} from 'lucide-react';
import { SearchableSelect } from '../../components/common/SearchableSelect';
import { useAuth } from '../../core/context/AuthContext';
import { useBarcodeInventory } from '../../hooks/useBarcodeInventory';
import { useCategories } from '../../hooks/useCategories';
import { useInventory } from '../../hooks/useInventory';
import type {
  CreateBarcodeItemDto,
  BarcodeItem
} from '../../common/types/barcode-inventory.types';


const GoldButton = ({ children, onClick, className = '', type = 'button', icon: Icon }: any) => (
  <button
    type={type}
    onClick={onClick}
    className={`flex items-center justify-center gap-2 px-6 py-2.5 bg-[#C9A84C] hover:bg-[#D4AF37] text-white rounded-md transition-all font-medium shadow-sm ${className}`}
  >
    {Icon && <Icon size={18} />}
    {children}
  </button>
);

const OutlineButton = ({ children, onClick, className = '', icon: Icon }: any) => (
  <button
    onClick={onClick}
    className={`flex items-center justify-center gap-2 px-6 py-2.5 border border-[#C9A84C] text-[#C9A84C] hover:bg-[#C9A84C]/10 rounded-md transition-all font-medium ${className}`}
  >
    {Icon && <Icon size={18} />}
    {children}
  </button>
);

// --- MAIN PAGE COMPONENT ---
export function BarcodeInventoryPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const isOwner = user?.role === 'OWNER';
  const { categories } = useCategories();

  const {
    items,
    isLoading,
    filters,
    setFilters,
    createItem,
    updateItem,
    archiveItem,
    getPrintTag,
    scanItem,
  } = useBarcodeInventory();

  // State
  const [quickScan, setQuickScan] = useState('');
  const [scannedResult, setScannedResult] = useState<BarcodeItem | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);

  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 20;

  useEffect(() => {
    setCurrentPage(1);
  }, [filters]);

  const totalPages = Math.max(1, Math.ceil(items.length / ITEMS_PER_PAGE));
  const currentItems = React.useMemo(() => {
    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
    return items.slice(startIndex, startIndex + ITEMS_PER_PAGE);
  }, [items, currentPage]);

  const [selectedItems, setSelectedItems] = useState<Set<string>>(new Set());
  const [isPrintingMultiple, setIsPrintingMultiple] = useState(false);

  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<BarcodeItem | null>(null);

  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [printData, setPrintData] = useState<{ barcode: string, imageBase64: string, item?: BarcodeItem } | null>(null);

  const [selectedImage, setSelectedImage] = useState<string | null>(null);

  const scanInputRef = useRef<HTMLInputElement>(null);

  // Focus scanner on load
  useEffect(() => {
    if (scanInputRef.current) {
      scanInputRef.current.focus();
    }
  }, []);

  const handleQuickScan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickScan.trim()) return;

    try {
      setScanError(null);
      const result = await scanItem(quickScan.trim());
      setScannedResult(result);
    } catch (err: any) {
      setScanError('القطعة غير موجودة أو تم بيعها');
      setScannedResult(null);
    } finally {
      setQuickScan('');
    }
  };

  const handleAddToSale = (item: BarcodeItem) => {
    setScannedResult(null);
    navigate('/barcode-sales', { state: { addBarcode: item.barcode } });
  };

  const openPrintTag = async (item: BarcodeItem) => {
    try {
      const tagData = await getPrintTag(item.barcode);
      setPrintData({ ...tagData, item });
      setIsPrintModalOpen(true);
    } catch (err) {
      alert('خطأ في جلب بيانات الطباعة');
    }
  };

  const printCurrentTag = () => {
    if (!printData) return;
    const printWindow = window.open('', '_blank');
    if (printWindow) {
      const itemWeight = printData.item?.netWeight || '';
      const itemKarat = printData.item?.karat || '';

      printWindow.document.write(`
        <!DOCTYPE html>
        <html lang="ar" dir="rtl">
          <head>
            <meta charset="utf-8">
            <base href="${window.location.origin}">
            <title>طباعة التاج</title>
            <link href="https://fonts.googleapis.com/css2?family=Tajawal:wght@500;700;900&display=swap" rel="stylesheet">
            <style>
              /* ضبط مقاس الطباعة للطابعة */
              @page {
                size: 82mm 37mm;
                margin: 0;
              }
          
              body {
                margin: 0;
                padding: 0;
                width: 82mm;
                height: 37mm;
                font-family: 'Tajawal', Arial, sans-serif;
                box-sizing: border-box;
                background: white;
              }
          
              /* الحاوية الرئيسية بعرض الرول الكامل */
              .label-page {
                width: 82mm;
                height: 37mm;
                position: relative;
                background: #fff;
              }
          
              /* مربع الطباعة (2سم × 2.5سم) */
              .printable-area {
                width: 20mm;
                height: 25mm;
                position: absolute;
                display: flex;
                flex-direction: column;
                justify-content: space-between;
                align-items: center;
                text-align: center;
                box-sizing: border-box;
              }
          
              .left-box { left: 0; bottom: 0; }
              .right-box { right: 0; top: 0; }
          
              /* النصف العلوي: 1.25سم + دوران 180 درجة */
              .top-half {
                width: 100%;
                height: 12.5mm;
                display: flex;
                flex-direction: column;
                justify-content: center;
                align-items: center;
                transform: rotate(180deg);
                overflow: hidden;
                padding-top: 0mm;
                padding-bottom: 2mm;
                box-sizing: border-box;
              }
          
              /* النصف السفلي: 1.25سم + اتجاه عدل */
              .bottom-half {
                width: 100%;
                height: 12.5mm;
                display: flex;
                flex-direction: column;
                justify-content: center;
                align-items: center;
                overflow: hidden;
                padding-top: 1mm;
                padding-bottom: 1.5mm;
                box-sizing: border-box;
                font-size: 5.5pt;
                font-weight: bold;
                line-height: 1.2;
              }
          
              .barcode-img { max-height: 7mm; width: 18mm; margin-bottom: 2mm; }
              .logo-img { max-height: 6mm; object-fit: contain; display: none; }
              
              @media screen {
                body {
                  border: 1px dashed #ccc;
                  margin: 20px auto;
                  box-shadow: 0 4px 12px rgba(0,0,0,0.1);
                  zoom: 1.5;
                }
              }
            </style>
          </head>
          <body>
          
            <div class="label-page">
              <div class="printable-area left-box">
                <!-- النصف العلوي: الباركود مقلوب للطي -->
                <div class="top-half">
                  <div style="position: relative; display: flex; justify-content: center; width: 100%;">
                    <img src="${printData.imageBase64}" class="barcode-img" style="margin-bottom: 0px; max-height: 7.5mm;" />
                    <div dir="ltr" style="position: absolute; bottom: 0; background: white; font-size: 7.5pt; font-weight: 900; line-height: 1; padding: 0 2px;">${printData.barcode}</div>
                  </div>
                  <div dir="ltr" style="font-size: 7.5pt; font-weight: 900; margin-top: 2px;">${itemWeight}g | ${itemKarat}K</div>
                </div>
                
                <!-- النصف السفلي: التفاصيل عدل -->
                <div class="bottom-half">
                  <div style="font-size: 11pt; font-weight: 900; letter-spacing: 0.5px; margin-bottom: 4px; margin-top: 2mm;">ليلة القدر</div>
                  <div style="font-size: 8.5pt; font-weight: 900;">صلاح الهوش</div>
                </div>
              </div>
            </div>
          
            <script>
              window.onload = function() { 
                setTimeout(function() {
                  window.print(); 
                  window.close();
                }, 500);
              };
            </script>
          </body>
        </html>
      `);
      printWindow.document.close();
    }
  };

  const toggleSelection = (id: string) => {
    const newSet = new Set(selectedItems);
    if (newSet.has(id)) {
      newSet.delete(id);
    } else {
      newSet.add(id);
    }
    setSelectedItems(newSet);
  };

  const toggleAll = () => {
    if (selectedItems.size === items.length && items.length > 0) {
      setSelectedItems(new Set());
    } else {
      setSelectedItems(new Set(items.map(i => i._id)));
    }
  };

  const printSelectedTags = async () => {
    if (selectedItems.size === 0) return;
    setIsPrintingMultiple(true);
    try {
      const selectedBarcodes = Array.from(selectedItems);
      const selectedData = items.filter(i => selectedBarcodes.includes(i._id));

      const tagsData = await Promise.all(
        selectedData.map(async (item) => {
          const tag = await getPrintTag(item.barcode);
          return { ...tag, item };
        })
      );

      const printWindow = window.open('', '_blank');
      if (!printWindow) return;

      let pagesHtml = '';
      for (let i = 0; i < tagsData.length; i += 2) {
        const tag1 = tagsData[i];
        const tag2 = tagsData[i + 1];

        const renderPrintableArea = (tagData: any, sideClass: string) => {
          if (!tagData) return '';
          const itemWeight = tagData.item?.netWeight || '';
          const itemKarat = tagData.item?.karat || '';
          return `
            <div class="printable-area ${sideClass}">
              <div class="top-half">
                <div style="position: relative; display: flex; justify-content: center; width: 100%;">
                  <img src="${tagData.imageBase64}" class="barcode-img" style="margin-bottom: 0px; max-height: 7.5mm;" />
                  <div dir="ltr" style="position: absolute; bottom: 0; background: white; font-size: 7.5pt; font-weight: 900; line-height: 1; padding: 0 2px;">${tagData.barcode}</div>
                </div>
                <div dir="ltr" style="font-size: 7.5pt; font-weight: 900; margin-top: 2px;">${itemWeight}g | ${itemKarat}K</div>
              </div>
              <div class="bottom-half">
                <div style="font-size: 11pt; font-weight: 900; letter-spacing: 0.5px; margin-bottom: 4px; margin-top: 2mm;">ليلة القدر</div>
                <div style="font-size: 8.5pt; font-weight: 900;">صلاح الهوش</div>
              </div>
            </div>
          `;
        };

        pagesHtml += `
          <div class="label-page">
            ${renderPrintableArea(tag1, 'left-box')}
            ${renderPrintableArea(tag2, 'right-box')}
          </div>
        `;
      }

      printWindow.document.write(`
        <!DOCTYPE html>
        <html lang="ar" dir="rtl">
          <head>
            <meta charset="utf-8">
            <base href="${window.location.origin}">
            <title>طباعة التاجات المحددة</title>
            <style>
              @page { size: 82mm 37mm; margin: 0; }
              body { margin: 0; padding: 0; width: 82mm; font-family: Arial, sans-serif; box-sizing: border-box; background: white; }
              .label-page { width: 82mm; height: 37mm; position: relative; background: #fff; page-break-after: always; }
              .printable-area { width: 20mm; height: 25mm; position: absolute; display: flex; flex-direction: column; justify-content: space-between; align-items: center; text-align: center; box-sizing: border-box; }
              .left-box { left: 0; bottom: 0; }
              .right-box { right: 0; top: 0; }
              .top-half { width: 100%; height: 12.5mm; display: flex; flex-direction: column; justify-content: center; align-items: center; transform: rotate(180deg); overflow: hidden; padding-top: 0mm; padding-bottom: 2mm; box-sizing: border-box; }
              .bottom-half { width: 100%; height: 12.5mm; display: flex; flex-direction: column; justify-content: center; align-items: center; overflow: hidden; padding-top: 1mm; padding-bottom: 1.5mm; box-sizing: border-box; font-size: 5.5pt; font-weight: bold; line-height: 1.2; }
              .barcode-img { max-height: 7mm; width: 18mm; margin-bottom: 2mm; }
              @media screen { body { border: 1px dashed #ccc; margin: 20px auto; zoom: 1.5; } }
            </style>
          </head>
          <body>
            ${pagesHtml}
            <script>
              window.onload = function() { setTimeout(function() { window.print(); window.close(); }, 500); };
            </script>
          </body>
        </html>
      `);
      printWindow.document.close();
      setSelectedItems(new Set());
    } catch (err) {
      alert('خطأ في جلب بيانات الطباعة للمجموعة المحددة');
    } finally {
      setIsPrintingMultiple(false);
    }
  };

  return (
    <div className="p-8 bg-[#F9FAFB] min-h-screen text-[#1A1A1A]" dir="rtl">

      {/* Header & Quick Scanner */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
        <div>
          <h1 className="text-3xl font-bold text-[#1A1A1A]">مخزون الباركود والقطع الفردية</h1>
          <p className="text-gray-500 mt-2">إدارة القطع، طباعة التاج، والبحث السريع</p>
        </div>

        <div className="flex items-center gap-4 w-full md:w-auto">
          <form onSubmit={handleQuickScan} className="relative w-full md:w-80">
            <input
              ref={scanInputRef}
              type="text"
              value={quickScan}
              onChange={(e) => setQuickScan(e.target.value)}
              placeholder="فحص بالباركود / Scanner..."
              className="w-full pl-4 pr-12 py-3 bg-white border border-[#E5E7EB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#C9A84C] focus:border-transparent shadow-sm text-left"
              dir="ltr"
            />
            <ScanLine className="absolute right-4 top-3.5 text-[#C9A84C]" size={20} />
          </form>

          {selectedItems.size > 0 && (
            <OutlineButton
              icon={Printer}
              onClick={printSelectedTags}
              className={isPrintingMultiple ? 'opacity-50 cursor-not-allowed' : ''}
            >
              {isPrintingMultiple ? 'جاري التجهيز...' : `طباعة المحدد (${selectedItems.size})`}
            </OutlineButton>
          )}

          {isOwner && (
            <GoldButton
              icon={Plus}
              onClick={() => { setEditingItem(null); setIsFormModalOpen(true); }}
            >
              إضافة قطعة جديدة
            </GoldButton>
          )}
        </div>
      </div>

      {/* Scanned Result Popup / Banner */}
      {scanError && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg flex items-center justify-between shadow-sm">
          <div className="flex items-center gap-3 text-red-700">
            <AlertCircle size={24} />
            <span className="font-medium">{scanError}</span>
          </div>
          <button onClick={() => setScanError(null)} className="text-red-500 hover:text-red-700">
            <X size={20} />
          </button>
        </div>
      )}

      {scannedResult && (
        <div className="mb-8 p-6 bg-white border border-[#C9A84C]/40 rounded-xl shadow-[0_4px_20px_-4px_rgba(201,168,76,0.15)] flex flex-col md:flex-row items-center justify-between gap-6 transform transition-all duration-300">
          <div className="flex items-center gap-6 w-full">
            <div className="w-16 h-16 bg-[#C9A84C]/10 rounded-full flex items-center justify-center">
              <ScanLine size={32} className="text-[#C9A84C]" />
            </div>
            <div className="flex-1">
              <h3 className="text-2xl font-bold text-[#1A1A1A] mb-1">{scannedResult.title}</h3>
              <div className="flex flex-wrap gap-4 text-sm text-gray-600">
                <span className="bg-gray-100 px-3 py-1 rounded-full">الباركود: <strong className="text-[#1A1A1A]">{scannedResult.barcode}</strong></span>
                <span className="bg-gray-100 px-3 py-1 rounded-full">العيار: <strong className="text-[#1A1A1A]">{scannedResult.karat}</strong></span>
                <span className="bg-gray-100 px-3 py-1 rounded-full">الوزن: <strong className="text-[#1A1A1A]">{scannedResult.grossWeight}g</strong></span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3 w-full md:w-auto">
            {isOwner && (
              <button
                title="تعديل القطعة"
                onClick={() => { setEditingItem(scannedResult); setIsFormModalOpen(true); }}
                className="p-2.5 text-blue-600 hover:text-white hover:bg-blue-600 rounded-lg transition-colors border border-blue-200 shadow-sm bg-white"
              >
                <Edit size={20} />
              </button>
            )}
            <OutlineButton icon={Printer} onClick={() => openPrintTag(scannedResult)}>
              طباعة التاج
            </OutlineButton>
            <GoldButton icon={ShoppingCart} onClick={() => handleAddToSale(scannedResult)}>
              إضافة لسلة البيع
            </GoldButton>
            <button onClick={() => setScannedResult(null)} className="p-2 text-gray-400 hover:text-gray-700 rounded-full hover:bg-gray-100">
              <X size={20} />
            </button>
          </div>
        </div>
      )}

      {/* Filter Bar */}
      <div className="bg-white p-2 rounded-xl shadow-sm border border-gray-100 mb-6 flex flex-col md:flex-row justify-between items-center gap-4">

        {/* Karat Tabs */}
        <div className="flex p-1 bg-gray-50 rounded-lg w-full md:w-auto">
          {[
            { label: 'الكل', value: undefined },
            { label: 'عيار 24', value: 24 },
            { label: 'عيار 21', value: 21 },
            { label: 'عيار 18', value: 18 },
          ].map((tab) => (
            <button
              key={tab.label}
              onClick={() => setFilters({ ...filters, karat: tab.value as any })}
              className={`flex-1 md:px-8 py-2 text-sm font-medium rounded-md transition-colors ${filters.karat === tab.value
                ? 'bg-white text-[#C9A84C] shadow-sm ring-1 ring-gray-200/50'
                : 'text-gray-500 hover:text-gray-900'
                }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Category & Weight Filters */}
        <div className="flex items-center gap-2 w-full md:w-auto flex-1 md:flex-none">
          <input
            type="number"
            step="0.01"
            placeholder="الوزن الصافي..."
            value={filters.netWeight || ''}
            onChange={(e) => setFilters({ ...filters, netWeight: e.target.value })}
            className="w-full md:w-36 px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg focus:bg-white focus:ring-1 focus:ring-[#C9A84C] focus:border-[#C9A84C] transition-all outline-none text-sm text-gray-700 font-medium"
          />
          <select
            value={filters.category || ''}
            onChange={(e) => setFilters({ ...filters, category: e.target.value || undefined })}
            className="w-full md:w-48 px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg focus:bg-white focus:ring-1 focus:ring-[#C9A84C] focus:border-[#C9A84C] transition-all outline-none text-sm text-gray-700 font-medium"
          >
            <option value="">كل التصنيفات</option>
            {categories.map((cat) => (
              <option key={cat._id} value={cat._id}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>

        {/* Status Tabs (Owner Only for Archived) */}
        <div className="flex items-center gap-2 w-full md:w-auto">
          <div className="flex p-1 bg-gray-50 rounded-lg flex-1 md:flex-none">
            <button
              onClick={() => setFilters({ ...filters, isArchived: false })}
              className={`flex-1 md:px-6 py-2 text-sm font-medium rounded-md transition-colors ${!filters.isArchived
                ? 'bg-white text-[#1A1A1A] shadow-sm ring-1 ring-gray-200/50'
                : 'text-gray-500 hover:text-gray-900'
                }`}
            >
              المتاحة بالمخزن (AVAILABLE)
            </button>
            {isOwner && (
              <button
                onClick={() => setFilters({ ...filters, isArchived: true })}
                className={`flex-1 md:px-6 py-2 text-sm font-medium rounded-md transition-colors ${filters.isArchived
                  ? 'bg-white text-[#1A1A1A] shadow-sm ring-1 ring-gray-200/50'
                  : 'text-gray-500 hover:text-gray-900'
                  }`}
              >
                الأرشيف (ARCHIVED)
              </button>
            )}
          </div>
        </div>

      </div>

      {/* Main Data Table */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right">
            <thead className="bg-gray-50 border-b border-gray-100 text-gray-500 font-medium">
              <tr>
                <th className="px-6 py-4 w-12 text-center">
                  <input
                    type="checkbox"
                    className="w-4 h-4 text-[#C9A84C] bg-white border-gray-300 rounded focus:ring-[#C9A84C]"
                    checked={items.length > 0 && selectedItems.size === items.length}
                    onChange={toggleAll}
                  />
                </th>
                <th className="px-6 py-4">الباركود</th>
                <th className="px-6 py-4">الصورة</th>
                <th className="px-6 py-4">اسم القطعة</th>
                <th className="px-6 py-4">التصنيف</th>
                <th className="px-6 py-4">العيار</th>
                <th className="px-6 py-4">الوزن القائم</th>
                <th className="px-6 py-4">وزن التاج</th>
                <th className="px-6 py-4">الوزن الصافي</th>
                <th className="px-6 py-4">المصنعية/جرام</th>
                <th className="px-6 py-4">الشركة</th>
                <th className="px-6 py-4">المخزون الرئيسي</th>
                <th className="px-6 py-4 text-center">الإجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {isLoading ? (
                <tr>
                  <td colSpan={10} className="px-6 py-12 text-center text-gray-400">
                    جاري تحميل البيانات...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-6 py-12 text-center text-gray-400">
                    لا توجد قطع مطابقة للبحث
                  </td>
                </tr>
              ) : (
                currentItems.map((item) => (
                  <tr key={item._id} className={`hover:bg-gray-100 transition-colors border-b border-gray-100 last:border-none shadow-sm ${selectedItems.has(item._id) ? 'bg-[#C9A84C]/5' : ''}`}>
                    <td className="px-6 py-4 text-center">
                      <input
                        type="checkbox"
                        className="w-4 h-4 text-[#C9A84C] bg-white border-gray-300 rounded focus:ring-[#C9A84C]"
                        checked={selectedItems.has(item._id)}
                        onChange={() => toggleSelection(item._id)}
                      />
                    </td>
                    <td className="px-6 py-4 font-mono text-sm font-bold text-indigo-700 bg-indigo-50/40">{item.barcode}</td>
                    <td className="px-6 py-4">
                      {item.imageUrl ? (
                        <img
                          src={item.imageUrl}
                          alt={item.title}
                          className="w-12 h-12 object-cover rounded-md border border-gray-200 cursor-pointer hover:opacity-80 transition-opacity hover:shadow-md"
                          onClick={() => setSelectedImage(item.imageUrl!)}
                        />
                      ) : (
                        <div className="w-12 h-12 bg-gray-100 rounded-md flex items-center justify-center text-gray-400 text-xs">لا صورة</div>
                      )}
                    </td>
                    <td className="px-6 py-4 font-bold text-base text-gray-800">{item.title}</td>
                    <td className="px-6 py-4 font-bold text-gray-600 bg-gray-50/50">
                      {typeof item.category === 'object' ? (item.category as any)?.name : categories.find(c => c._id === item.category)?.name || item.category}
                    </td>
                    <td className="px-6 py-4">
                      <span className="inline-flex items-center justify-center px-3 py-1.5 rounded-lg text-sm font-black bg-amber-100 text-amber-800 border border-amber-200">
                        {item.karat}
                      </span>
                    </td>
                    <td className="px-6 py-4 font-black text-lg text-gray-700 bg-gray-100/50" dir="ltr">{item.grossWeight}g</td>
                    <td className="px-6 py-4 font-bold text-blue-700 bg-blue-50/30" dir="ltr">{item.tagWeight}g</td>
                    <td className="px-6 py-4 font-black text-lg text-emerald-700 bg-emerald-50/40" dir="ltr">{item.netWeight}g</td>
                    <td className="px-6 py-4 font-bold text-purple-700 bg-purple-50/30">{item.makingChargePerGram || 0}</td>
                    <td className="px-6 py-4 text-gray-600 font-bold">{item.companyName || '-'}</td>
                    <td className="px-6 py-4 text-xs font-bold text-gray-500 bg-gray-50">
                      {item.inventoryRef ? (
                        <span className="text-indigo-600 flex items-center justify-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 block"></span>
                          {(item.inventoryRef as any).title || 'مرتبط'}
                        </span>
                      ) : (
                        <span className="text-gray-400">تلقائي</span>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center justify-center gap-2">
                        <button
                          title="طباعة التاج"
                          onClick={() => openPrintTag(item)}
                          className="p-2 text-indigo-600 hover:text-white hover:bg-indigo-600 rounded-lg transition-colors border border-indigo-200 shadow-sm"
                        >
                          <Printer size={18} />
                        </button>
                        {isOwner && (
                          <>
                            <button
                              title="تعديل"
                              onClick={() => { setEditingItem(item); setIsFormModalOpen(true); }}
                              className="p-2 text-blue-600 hover:text-white hover:bg-blue-600 rounded-lg transition-colors border border-blue-200 shadow-sm"
                            >
                              <Edit size={18} />
                            </button>
                            {!filters.isArchived && (
                              <button
                                title="أرشفة"
                                onClick={() => {
                                  if (window.confirm('هل أنت متأكد من أرشفة هذه القطعة؟')) {
                                    archiveItem(item._id);
                                  }
                                }}
                                className="p-2 text-red-600 hover:text-white hover:bg-red-600 rounded-lg transition-colors border border-red-200 shadow-sm"
                              >
                                <Archive size={18} />
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Controls */}
        {items.length > 0 && !isLoading && (
          <div className="flex items-center justify-between px-6 py-4 border-t border-gray-100 bg-gray-50/30" dir="rtl">
            <span className="text-sm text-gray-500 font-medium">
              عرض <span className="font-bold text-gray-900">{((currentPage - 1) * ITEMS_PER_PAGE) + 1}</span> إلى <span className="font-bold text-gray-900">{Math.min(currentPage * ITEMS_PER_PAGE, items.length)}</span> من <span className="font-bold text-gray-900">{items.length}</span> أصناف
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="p-2 border border-gray-200 rounded-lg text-gray-500 hover:bg-white hover:text-gray-900 disabled:opacity-50 disabled:hover:bg-transparent transition-colors"
              >
                <ChevronRight size={18} />
              </button>
              
              <div className="flex items-center gap-1">
                {Array.from({ length: totalPages }).map((_, idx) => {
                  const pageNumber = idx + 1;
                  if (
                    totalPages > 5 &&
                    pageNumber !== 1 &&
                    pageNumber !== totalPages &&
                    (pageNumber < currentPage - 1 || pageNumber > currentPage + 1)
                  ) {
                    if (pageNumber === currentPage - 2 || pageNumber === currentPage + 2) {
                      return <span key={idx} className="px-2 text-gray-400">...</span>;
                    }
                    return null;
                  }

                  return (
                    <button
                      key={idx}
                      onClick={() => setCurrentPage(pageNumber)}
                      className={`w-8 h-8 rounded-lg text-sm font-bold transition-all ${
                        currentPage === pageNumber
                          ? 'bg-[#C9A84C] text-white shadow-sm'
                          : 'text-gray-500 hover:bg-white hover:text-gray-900 border border-transparent hover:border-gray-200'
                      }`}
                    >
                      {pageNumber}
                    </button>
                  );
                })}
              </div>

              <button
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="p-2 border border-gray-200 rounded-lg text-gray-500 hover:bg-white hover:text-gray-900 disabled:opacity-50 disabled:hover:bg-transparent transition-colors"
              >
                <ChevronLeft size={18} />
              </button>
            </div>
          </div>
        )}
      </div>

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

      {/* Item Form Modal */}
      {isFormModalOpen && (
        <ItemFormModal
          isOpen={isFormModalOpen}
          onClose={() => setIsFormModalOpen(false)}
          initialData={editingItem}
          onSubmit={async (data: Partial<CreateBarcodeItemDto>, options?: { keepOpen?: boolean }) => {
            if (editingItem) {
              const updatedItem = await updateItem(editingItem._id, data);
              if (scannedResult && scannedResult._id === editingItem._id) {
                setScannedResult(updatedItem);
              }
              setIsFormModalOpen(false);
            } else {
              await createItem(data as CreateBarcodeItemDto);
              if (!options?.keepOpen) {
                setIsFormModalOpen(false);
              }
            }
          }}
        />
      )}

      {/* Print Tag Dialog */}
      {isPrintModalOpen && printData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-xl w-full max-w-sm shadow-2xl overflow-hidden flex flex-col">
            <div className="flex justify-between items-center p-5 border-b border-gray-100">
              <h2 className="text-xl font-bold text-[#1A1A1A]">معاينة التاج</h2>
              <button onClick={() => setIsPrintModalOpen(false)} className="text-gray-400 hover:text-gray-700">
                <X size={24} />
              </button>
            </div>

            <div className="p-8 flex flex-col items-center justify-center bg-gray-50/50">
              <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-200">
                <img src={printData.imageBase64} alt="Barcode Tag" className="max-w-full h-auto" />
              </div>
              <p className="mt-4 font-mono text-[#C9A84C] font-semibold tracking-wider">{printData.barcode}</p>
            </div>

            <div className="p-5 border-t border-gray-100 bg-white flex gap-3">
              <button
                onClick={() => setIsPrintModalOpen(false)}
                className="flex-1 px-4 py-2.5 bg-gray-100 text-gray-700 rounded-lg font-medium hover:bg-gray-200 transition-colors"
              >
                إلغاء
              </button>
              <button
                onClick={printCurrentTag}
                className="flex-1 px-4 py-2.5 bg-[#1A1A1A] text-white rounded-lg font-medium hover:bg-black transition-colors flex items-center justify-center gap-2"
              >
                <Printer size={18} /> طباعة
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

// --- WEIGHT GUARDRAIL HELPER ---
function getWeightWarning(grossWeight: number, categoryName: string): string | null {
  if (!Number.isFinite(grossWeight) || grossWeight <= 0) return null;
  const normalized = categoryName.toLowerCase();

  let threshold = 150;
  let label = 'هذه الفئة';

  if (/خاتم|دبلة|دبله|محبس|حلق|توينز|ring|earring/.test(normalized)) {
    threshold = 25;
    label = `تصنيف "${categoryName}"`;
  } else if (/انسيال|سلسلة|سلسله|كوليه|دلاية|دلايه|تعليقة|تعليقه|chain|necklace|bracelet/.test(normalized)) {
    threshold = 80;
    label = `تصنيف "${categoryName}"`;
  } else if (/غويشة|غويشه|اسورة|أسورة|سوار|bangle/.test(normalized)) {
    threshold = 100;
    label = `تصنيف "${categoryName}"`;
  }

  if (grossWeight > threshold) {
    const decimalSuggestion =
      grossWeight >= 100 ? ` (هل تقصد ${(grossWeight / 100).toFixed(2)} جم؟)` : '';
    return `الوزن القائم ${grossWeight.toFixed(2)} جم مرتفع بشكل غير معتاد لـ ${label} (الحد المعتاد حتى ${threshold} جم)${decimalSuggestion}. يرجى المراجعة قبل التأكيد.`;
  }

  return null;
}

// --- ITEM FORM MODAL COMPONENT ---
interface ItemFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialData: BarcodeItem | null;
  onSubmit: (data: Partial<CreateBarcodeItemDto>, options?: { keepOpen?: boolean }) => Promise<void>;
}

const DEFAULT_EMPTY_FORM: Partial<CreateBarcodeItemDto> = {
  barcode: '',
  title: '',
  karat: 21,
  grossWeight: undefined,
  tagWeight: undefined,
  makingChargePerGram: undefined,
  category: '',
  inventoryId: '',
  companyName: '',
  file: undefined,
};

function ItemFormModal({ isOpen, onClose, initialData, onSubmit }: ItemFormModalProps) {
  const isEditing = Boolean(initialData);
  const { categories } = useCategories();
  const { inventory } = useInventory({ status: 'ACTIVE' });

  const [formData, setFormData] = useState<Partial<CreateBarcodeItemDto>>(() => {
    if (initialData) {
      const cat = initialData.category as unknown as { _id?: string } | string | undefined;
      const inv = initialData.inventoryRef as unknown as { _id?: string } | string | undefined;
      return {
        ...initialData,
        category: typeof cat === 'object' && cat ? cat._id || '' : cat || '',
        inventoryId: typeof inv === 'object' && inv ? inv._id || '' : inv || '',
      };
    }
    return { ...DEFAULT_EMPTY_FORM };
  });

  const [showAllInventory, setShowAllInventory] = useState(false);
  const [addedCount, setAddedCount] = useState(0);
  const [lastSavedMsg, setLastSavedMsg] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [pendingWarningSubmit, setPendingWarningSubmit] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(false);

  const isSubmittingRef = useRef(false);
  const grossWeightRef = useRef<HTMLInputElement>(null);
  const titleInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const focusGrossWeight = useCallback(() => {
    window.requestAnimationFrame(() => {
      grossWeightRef.current?.focus();
      grossWeightRef.current?.select();
    });
  }, []);

  const categoryOptions = useMemo(
    () =>
      categories.map((cat) => ({
        value: cat._id,
        label: cat.name,
        searchText: cat.name,
      })),
    [categories]
  );

  const selectedCategoryName = useMemo(() => {
    return categories.find((cat) => cat._id === formData.category)?.name || '';
  }, [categories, formData.category]);

  const inventoryOptions = useMemo(() => {
    const filtered = showAllInventory
      ? inventory
      : inventory.filter((inv) => Number(inv.karat) === Number(formData.karat));

    return filtered
      .map((inv) => {
        const id = inv._id || '';
        return {
          value: id,
          label: inv.title,
          sublabel: `عيار ${inv.karat}${inv.companyName ? ` • ${inv.companyName}` : ''}`,
          searchText: `${inv.title} ${inv.companyName || ''} عيار ${inv.karat} ${inv.karat}`,
        };
      })
      .filter((opt) => opt.value !== '');
  }, [inventory, showAllInventory, formData.karat]);

  const grossWeightNum = Number(formData.grossWeight) || 0;
  const tagWeightNum = Number(formData.tagWeight) || 0;
  const hasGrossInput = formData.grossWeight !== undefined && String(formData.grossWeight) !== '';
  const netWeight = hasGrossInput ? parseFloat((grossWeightNum - tagWeightNum).toFixed(2)) : null;

  const weightWarning = useMemo(
    () => (hasGrossInput && grossWeightNum > 0 ? getWeightWarning(grossWeightNum, selectedCategoryName) : null),
    [hasGrossInput, grossWeightNum, selectedCategoryName]
  );

  if (!isOpen) return null;

  const handleClearForm = () => {
    setFormData({ ...DEFAULT_EMPTY_FORM });
    setFormError(null);
    setLastSavedMsg(null);
    setPendingWarningSubmit(null);
    setShowAllInventory(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    window.requestAnimationFrame(() => {
      titleInputRef.current?.focus();
    });
  };

  const handleKaratChange = (newKarat: 18 | 21 | 24) => {
    setFormData((prev) => {
      let nextInventoryId = prev.inventoryId || '';
      if (!showAllInventory && nextInventoryId) {
        const selectedInv = inventory.find((inv) => inv._id === nextInventoryId);
        if (selectedInv && Number(selectedInv.karat) !== Number(newKarat)) {
          nextInventoryId = '';
        }
      }
      return {
        ...prev,
        karat: newKarat,
        inventoryId: nextInventoryId,
      };
    });
  };

  const handleFieldChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value, type } = e.target;
    setFormError(null);
    if (name === 'grossWeight') {
      setPendingWarningSubmit(null);
    }

    if (type === 'file') {
      const file = e.target.files?.[0];
      setFormData((prev) => ({
        ...prev,
        file,
      }));
      return;
    }

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const executeSubmit = async (keepOpen: boolean, bypassWarning = false) => {
    if (isSubmittingRef.current) return;
    setFormError(null);
    setLastSavedMsg(null);

    if (!formData.title?.trim()) {
      setFormError('يرجى إدخال اسم أو وصف القطعة');
      titleInputRef.current?.focus();
      return;
    }

    if (!formData.category) {
      setFormError('يرجى اختيار التصنيف');
      return;
    }

    const parsedGross = Number(formData.grossWeight);
    const parsedTag = formData.tagWeight ? Number(formData.tagWeight) : 0;

    if (!Number.isFinite(parsedGross) || parsedGross <= 0) {
      setFormError('الوزن القائم يجب أن يكون رقماً موجباً أكبر من صفر');
      focusGrossWeight();
      return;
    }

    if (parsedTag < 0) {
      setFormError('وزن التاج لا يمكن أن يكون سالباً');
      return;
    }

    if (parsedTag >= parsedGross) {
      setFormError('وزن التاج يجب أن يكون أقل من الوزن القائم (الوزن الصافي يجب أن يكون أكبر من صفر)');
      focusGrossWeight();
      return;
    }

    if (weightWarning && !bypassWarning) {
      setPendingWarningSubmit(keepOpen);
      return;
    }

    setPendingWarningSubmit(null);
    isSubmittingRef.current = true;
    setLoading(true);

    try {
      const submitData: Partial<CreateBarcodeItemDto> = {
        barcode: formData.barcode?.trim() || undefined,
        title: formData.title.trim(),
        karat: (Number(formData.karat) || 21) as 18 | 21 | 24,
        grossWeight: parsedGross,
        tagWeight: Number.isFinite(parsedTag) && parsedTag >= 0 ? parsedTag : 0,
        makingChargePerGram: Number(formData.makingChargePerGram) || 0,
        category: formData.category,
        companyName: formData.companyName?.trim() || '',
        inventoryId: formData.inventoryId || undefined,
        file: formData.file,
      };

      if (!submitData.inventoryId) {
        delete submitData.inventoryId;
      }

      await onSubmit(submitData, { keepOpen });

      if (!isEditing && keepOpen) {
        setAddedCount((prev) => prev + 1);
        setLastSavedMsg(`تم حفظ "${submitData.title}" (${parsedGross.toFixed(2)} جم) — أدخل وزن القطعة التالية`);
        setFormData((prev) => ({
          ...prev,
          barcode: '',
          grossWeight: undefined,
          file: undefined,
        }));
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
        focusGrossWeight();
      }
    } catch (error: unknown) {
      const apiErr = error as {
        response?: { data?: { message?: string | string[] } };
        message?: string;
      };
      const msg = apiErr?.response?.data?.message;
      const text = Array.isArray(msg)
        ? msg.join(' • ')
        : typeof msg === 'string' && msg.trim()
          ? msg
          : apiErr?.message || 'حدث خطأ أثناء حفظ البيانات';
      setFormError(text);
    } finally {
      isSubmittingRef.current = false;
      setLoading(false);
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void executeSubmit(!isEditing);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-3 sm:p-4">
      <div
        className="bg-white rounded-2xl w-full max-w-3xl shadow-2xl max-h-[92vh] overflow-hidden flex flex-col border border-gray-100"
        dir="rtl"
      >
        {/* Modal Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 sm:px-6 py-4 border-b border-gray-100 bg-gray-50/60 shrink-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-lg sm:text-xl font-bold text-[#1A1A1A]">
              {isEditing ? 'تعديل بيانات القطعة' : 'إضافة قطعة باركود جديدة'}
            </h2>
            {!isEditing && addedCount > 0 && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold">
                <CheckCircle2 size={13} />
                تم إضافة {addedCount} {addedCount === 1 ? 'قطعة' : addedCount === 2 ? 'قطعتين' : addedCount <= 10 ? 'قطع' : 'قطعة'} في هذه الجلسة
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {!isEditing && (
              <button
                type="button"
                onClick={handleClearForm}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-gray-600 bg-white border border-gray-200 hover:border-red-300 hover:text-red-600 transition-colors cursor-pointer"
                title="تفريغ كل الحقول لبدء صنف جديد"
              >
                <RotateCcw size={13} />
                <span>تفريغ النموذج</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer"
              aria-label="إغلاق"
            >
              <X size={22} />
            </button>
          </div>
        </div>

        <form onSubmit={handleFormSubmit} className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
          {/* Success Toast inside modal */}
          {lastSavedMsg && (
            <div
              role="status"
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-bold"
            >
              <CheckCircle2 size={17} className="shrink-0 text-emerald-600" />
              <span>{lastSavedMsg}</span>
            </div>
          )}

          {/* Inline Error Banner */}
          {formError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-bold"
            >
              <AlertCircle size={18} className="shrink-0 mt-0.5" />
              <span className="flex-1">{formError}</span>
              <button
                type="button"
                onClick={() => setFormError(null)}
                className="text-red-400 hover:text-red-700 cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>
          )}

          {/* Group A: Base Item Details */}
          <section className="rounded-xl border border-gray-200/80 bg-gray-50/40 p-4 space-y-4">
            <div className="flex items-center gap-2 text-sm font-bold text-[#1A1A1A] border-b border-gray-200/70 pb-2">
              <Layers size={16} className="text-[#C9A84C]" />
              <span>(أ) بيانات القطعة الأساسية</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {isEditing && (
                <div className="space-y-1.5">
                  <label className="text-sm font-semibold text-gray-700">الباركود</label>
                  <input
                    type="text"
                    name="barcode"
                    value={formData.barcode || ''}
                    onChange={handleFieldChange}
                    className="w-full px-3.5 py-2.5 bg-white border border-gray-200 rounded-lg focus:ring-2 focus:ring-[#C9A84C]/30 focus:border-[#C9A84C] transition-all outline-none font-mono"
                    placeholder="الباركود الحالي..."
                    dir="ltr"
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-sm font-semibold text-gray-700">اسم/وصف القطعة *</label>
                <input
                  ref={titleInputRef}
                  type="text"
                  name="title"
                  required
                  value={formData.title || ''}
                  onChange={handleFieldChange}
                  placeholder="مثال: خاتم ذهب لازوردي..."
                  className="w-full px-3.5 py-2.5 bg-white border border-gray-200 rounded-lg focus:ring-2 focus:ring-[#C9A84C]/30 focus:border-[#C9A84C] transition-all outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-semibold text-gray-700">التصنيف *</label>
                <SearchableSelect
                  options={categoryOptions}
                  value={formData.category || ''}
                  onChange={(val) => {
                    setFormData((prev) => ({ ...prev, category: val }));
                    setFormError(null);
                    setPendingWarningSubmit(null);
                  }}
                  placeholder="اختر التصنيف..."
                  searchPlaceholder="ابحث باسم التصنيف..."
                  ariaLabel="التصنيف"
                  invalid={Boolean(formError && !formData.category)}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-semibold text-gray-700">العيار *</label>
                <div className="grid grid-cols-3 gap-2">
                  {([18, 21, 24] as const).map((k) => {
                    const active = Number(formData.karat) === k;
                    return (
                      <button
                        key={k}
                        type="button"
                        onClick={() => handleKaratChange(k)}
                        className={`py-2.5 rounded-lg text-sm font-bold border transition-all cursor-pointer ${
                          active
                            ? 'bg-[#C9A84C] text-white border-[#C9A84C] shadow-sm'
                            : 'bg-white text-gray-700 border-gray-200 hover:border-[#C9A84C]/60'
                        }`}
                      >
                        عيار {k}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-semibold text-gray-700">المخزون العام (اختياري)</label>
                <SearchableSelect
                  options={inventoryOptions}
                  value={formData.inventoryId || ''}
                  onChange={(val) => {
                    setFormData((prev) => ({ ...prev, inventoryId: val }));
                    setFormError(null);
                  }}
                  placeholder="-- بدون ربط بالمخزون --"
                  searchPlaceholder="ابحث باسم المخزون أو المورد أو العيار..."
                  ariaLabel="المخزون العام"
                  allowClear
                  clearLabel="إزالة ربط المخزون"
                  headerSlot={
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-gray-500 font-medium">
                        {showAllInventory
                          ? `عرض كل الأعيرة (${inventoryOptions.length})`
                          : `مفلتر حسب عيار ${formData.karat} (${inventoryOptions.length})`}
                      </span>
                      <button
                        type="button"
                        tabIndex={-1}
                        onClick={(e) => {
                          e.stopPropagation();
                          setShowAllInventory((prev) => !prev);
                        }}
                        className="font-bold text-[#9c7d29] hover:text-[#C9A84C] underline underline-offset-2 cursor-pointer"
                      >
                        {showAllInventory ? `عيار ${formData.karat} فقط` : 'إظهار الكل'}
                      </button>
                    </div>
                  }
                />
              </div>
            </div>
          </section>

          {/* Group B: Weight & Pricing */}
          <section className="rounded-xl border border-gray-200/80 bg-white p-4 space-y-4">
            <div className="flex items-center gap-2 text-sm font-bold text-[#1A1A1A] border-b border-gray-100 pb-2">
              <Scale size={16} className="text-[#C9A84C]" />
              <span>(ب) الوزن والتسعير</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Gross Weight + Live Net Weight + Guardrail */}
              <div className="space-y-1.5">
                <label className="text-sm font-bold text-[#1A1A1A]">الوزن القائم (جرام) *</label>
                <input
                  ref={grossWeightRef}
                  type="number"
                  step="0.01"
                  min="0"
                  inputMode="decimal"
                  name="grossWeight"
                  required
                  autoFocus={!isEditing && addedCount > 0}
                  value={formData.grossWeight ?? ''}
                  onChange={handleFieldChange}
                  onWheel={(e) => e.currentTarget.blur()}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void executeSubmit(!isEditing);
                    }
                  }}
                  placeholder="0.00"
                  dir="ltr"
                  className={`w-full px-3.5 py-2.5 rounded-lg border-2 text-lg font-black text-center outline-none transition-all ${
                    weightWarning
                      ? 'border-amber-400 bg-amber-50/70 text-amber-900 focus:ring-2 focus:ring-amber-300'
                      : hasGrossInput && netWeight !== null && netWeight > 0
                        ? 'border-emerald-300 bg-emerald-50/40 text-emerald-900 focus:ring-2 focus:ring-emerald-200'
                        : 'border-gray-300 bg-gray-50 text-[#1A1A1A] focus:bg-white focus:border-[#C9A84C] focus:ring-2 focus:ring-[#C9A84C]/30'
                  }`}
                />

                {/* Live Net Weight Readout */}
                {netWeight !== null && (
                  <div
                    className={`flex items-center justify-between text-xs font-bold px-2.5 py-1.5 rounded-lg ${
                      netWeight <= 0
                        ? 'bg-red-50 text-red-700 border border-red-200'
                        : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                    }`}
                  >
                    <span>الوزن الصافي (القائم - التاج):</span>
                    <span dir="ltr" className="tabular-nums font-black">
                      {netWeight.toFixed(2)} g
                    </span>
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-semibold text-gray-700">وزن التاج (جرام)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  inputMode="decimal"
                  name="tagWeight"
                  value={formData.tagWeight ?? ''}
                  onChange={handleFieldChange}
                  onWheel={(e) => e.currentTarget.blur()}
                  placeholder="0.00"
                  dir="ltr"
                  className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-lg focus:bg-white focus:ring-2 focus:ring-[#C9A84C]/30 focus:border-[#C9A84C] transition-all outline-none text-center font-bold"
                />
              </div>

              {/* Weight Guardrail Soft Warning */}
              {weightWarning && (
                <div className="md:col-span-2 rounded-xl border border-amber-300 bg-amber-50 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5 text-amber-900">
                    <AlertTriangle size={18} className="shrink-0 mt-0.5 text-amber-600" />
                    <p className="text-xs sm:text-sm font-bold leading-relaxed">{weightWarning}</p>
                  </div>
                  {pendingWarningSubmit !== null && (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setPendingWarningSubmit(null);
                          focusGrossWeight();
                        }}
                        className="px-3 py-1.5 rounded-lg bg-white border border-amber-300 text-amber-900 text-xs font-bold hover:bg-amber-100 cursor-pointer"
                      >
                        تعديل الوزن
                      </button>
                      <button
                        type="button"
                        disabled={loading}
                        onClick={() => void executeSubmit(pendingWarningSubmit, true)}
                        className="px-3 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-bold hover:bg-amber-700 cursor-pointer disabled:opacity-50"
                      >
                        تأكيد الوزن وحفظ
                      </button>
                    </div>
                  )}
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-sm font-semibold text-gray-700">المصنعية للجرام</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  inputMode="decimal"
                  name="makingChargePerGram"
                  value={formData.makingChargePerGram ?? ''}
                  onChange={handleFieldChange}
                  onWheel={(e) => e.currentTarget.blur()}
                  placeholder="0.00"
                  dir="ltr"
                  className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-lg focus:bg-white focus:ring-2 focus:ring-[#C9A84C]/30 focus:border-[#C9A84C] transition-all outline-none text-center font-bold"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-semibold text-gray-700">اسم الشركة/المورد</label>
                <input
                  type="text"
                  name="companyName"
                  value={formData.companyName || ''}
                  onChange={handleFieldChange}
                  placeholder="مثال: إيجيبت جولد..."
                  className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-lg focus:bg-white focus:ring-2 focus:ring-[#C9A84C]/30 focus:border-[#C9A84C] transition-all outline-none"
                />
              </div>

              <div className="md:col-span-2 space-y-1.5">
                <label className="text-sm font-semibold text-gray-700">صورة القطعة</label>
                <input
                  ref={fileInputRef}
                  type="file"
                  name="file"
                  accept="image/*"
                  onChange={handleFieldChange}
                  className="w-full px-3.5 py-2 bg-gray-50 border border-gray-200 rounded-lg focus:bg-white focus:ring-2 focus:ring-[#C9A84C]/30 focus:border-[#C9A84C] transition-all outline-none file:ml-4 file:py-1.5 file:px-4 file:rounded-full file:border-0 file:text-xs file:font-bold file:bg-[#C9A84C]/10 file:text-[#9c7d29] hover:file:bg-[#C9A84C]/20 cursor-pointer"
                />
              </div>
            </div>
          </section>

          {/* Footer Actions */}
          <div className="flex flex-col sm:flex-row gap-3 pt-2 border-t border-gray-100">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 bg-gray-100 text-gray-700 rounded-lg font-bold hover:bg-gray-200 transition-colors cursor-pointer"
            >
              إلغاء
            </button>

            {isEditing ? (
              <button
                type="submit"
                disabled={loading}
                className="flex-1 px-6 py-2.5 bg-[#C9A84C] text-white rounded-lg font-bold hover:bg-[#D4AF37] transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                {loading ? 'جاري الحفظ...' : 'حفظ التعديلات'}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void executeSubmit(false)}
                  className="px-5 py-2.5 bg-white border border-[#C9A84C] text-[#9c7d29] rounded-lg font-bold hover:bg-[#C9A84C]/10 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  حفظ وإغلاق
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void executeSubmit(true)}
                  className="flex-1 px-6 py-2.5 bg-[#C9A84C] text-white rounded-lg font-bold hover:bg-[#D4AF37] transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer flex items-center justify-center gap-2 shadow-sm"
                >
                  <Plus size={18} />
                  <span>{loading ? 'جاري الحفظ...' : 'حفظ وإضافة التالية'}</span>
                </button>
              </>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}

import React, { useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from 'lucide-react';
import { getPaginationRange } from './pagination.utils';

export interface CompactPaginationProps {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  pageSizeOptions?: number[];
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  isRtl?: boolean;
  isLoading?: boolean;
}

export const CompactPagination: React.FC<CompactPaginationProps> = ({
  currentPage,
  totalPages,
  totalItems,
  pageSize,
  pageSizeOptions = [10, 20, 50],
  onPageChange,
  onPageSizeChange,
  isRtl = true,
  isLoading = false,
}) => {
  const [jumpInput, setJumpInput] = useState('');

  const safeTotalPages = Math.max(1, totalPages);
  const safeCurrentPage = Math.min(Math.max(1, currentPage), safeTotalPages);
  const startItem = totalItems === 0 ? 0 : (safeCurrentPage - 1) * pageSize + 1;
  const endItem = Math.min(safeCurrentPage * pageSize, totalItems);
  const tokens = getPaginationRange(safeCurrentPage, safeTotalPages, 1);

  const handleJumpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseInt(jumpInput, 10);
    if (!Number.isFinite(parsed)) return;
    const target = Math.min(Math.max(1, parsed), safeTotalPages);
    setJumpInput('');
    if (target !== safeCurrentPage) {
      onPageChange(target);
    }
  };

  const navBtnClass =
    'inline-flex items-center justify-center h-8 min-w-[2rem] px-2 rounded-lg border border-gray-200 bg-white text-gray-600 hover:bg-gray-50 hover:text-charcoal hover:border-gray-300 disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer';

  return (
    <div
      className="w-full max-w-full px-4 sm:px-6 py-4 border-t border-gray-100 bg-gray-50/40 flex flex-col xl:flex-row items-center justify-between gap-3 sm:gap-4"
      data-testid="compact-pagination"
    >
      {/* Range summary & Page size selector */}
      <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3 text-sm text-gray-600 max-w-full">
        <span className="font-medium whitespace-nowrap">
          {isRtl ? (
            <>
              عرض{' '}
              <span className="font-bold text-charcoal tabular-nums">
                {totalItems === 0 ? 0 : `${startItem}–${endItem}`}
              </span>{' '}
              من{' '}
              <span className="font-bold text-charcoal tabular-nums">{totalItems}</span>
            </>
          ) : (
            <>
              Showing{' '}
              <span className="font-bold text-charcoal tabular-nums">
                {totalItems === 0 ? 0 : `${startItem}–${endItem}`}
              </span>{' '}
              of{' '}
              <span className="font-bold text-charcoal tabular-nums">{totalItems}</span>
            </>
          )}
        </span>

        <span className="hidden sm:inline-block h-4 w-px bg-gray-200" aria-hidden="true" />

        <label className="inline-flex items-center gap-2 text-xs sm:text-sm text-gray-500 font-medium whitespace-nowrap">
          <span>{isRtl ? 'حجم الدفعة:' : 'Per page:'}</span>
          <select
            aria-label={isRtl ? 'حجم الدفعة' : 'Page size'}
            value={pageSize}
            disabled={isLoading}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            className="h-8 px-2.5 rounded-lg border border-gray-200 bg-white text-charcoal font-bold text-xs sm:text-sm focus:outline-none focus:ring-1 focus:ring-gold focus:border-gold disabled:opacity-50 cursor-pointer"
          >
            {pageSizeOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Compact page window navigation */}
      <nav
        aria-label={isRtl ? 'التنقل بين الصفحات' : 'Pagination'}
        className="flex flex-wrap items-center justify-center gap-1 sm:gap-1.5 max-w-full"
      >
        <button
          type="button"
          onClick={() => onPageChange(1)}
          disabled={safeCurrentPage <= 1 || isLoading}
          title={isRtl ? 'الصفحة الأولى' : 'First page'}
          aria-label={isRtl ? 'الصفحة الأولى' : 'First page'}
          className={navBtnClass}
        >
          {isRtl ? <ChevronsRight size={16} /> : <ChevronsLeft size={16} />}
        </button>

        <button
          type="button"
          onClick={() => onPageChange(safeCurrentPage - 1)}
          disabled={safeCurrentPage <= 1 || isLoading}
          title={isRtl ? 'السابق' : 'Previous'}
          aria-label={isRtl ? 'السابق' : 'Previous'}
          className={navBtnClass}
        >
          {isRtl ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
        </button>

        <div className="flex flex-wrap items-center justify-center gap-1">
          {tokens.map((token) => {
            if (token === 'ellipsis-left' || token === 'ellipsis-right') {
              return (
                <span
                  key={token}
                  className="inline-flex items-center justify-center w-7 h-8 text-gray-400 font-bold select-none"
                  aria-hidden="true"
                >
                  ...
                </span>
              );
            }

            const isActive = token === safeCurrentPage;
            return (
              <button
                key={token}
                type="button"
                onClick={() => onPageChange(token)}
                disabled={isLoading && !isActive}
                aria-current={isActive ? 'page' : undefined}
                className={`inline-flex items-center justify-center h-8 min-w-[2rem] px-2 rounded-lg text-xs sm:text-sm font-bold tabular-nums transition-all cursor-pointer ${
                  isActive
                    ? 'bg-gold text-white shadow-sm ring-1 ring-gold/30'
                    : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50 hover:text-charcoal hover:border-gray-300'
                }`}
              >
                {token}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => onPageChange(safeCurrentPage + 1)}
          disabled={safeCurrentPage >= safeTotalPages || isLoading}
          title={isRtl ? 'التالي' : 'Next'}
          aria-label={isRtl ? 'التالي' : 'Next'}
          className={navBtnClass}
        >
          {isRtl ? <ChevronLeft size={16} /> : <ChevronRight size={16} />}
        </button>

        <button
          type="button"
          onClick={() => onPageChange(safeTotalPages)}
          disabled={safeCurrentPage >= safeTotalPages || isLoading}
          title={isRtl ? 'الصفحة الأخيرة' : 'Last page'}
          aria-label={isRtl ? 'الصفحة الأخيرة' : 'Last page'}
          className={navBtnClass}
        >
          {isRtl ? <ChevronsLeft size={16} /> : <ChevronsRight size={16} />}
        </button>
      </nav>

      {/* Quick Go-to-page */}
      <form
        onSubmit={handleJumpSubmit}
        className="flex flex-wrap items-center justify-center gap-2 text-xs sm:text-sm text-gray-500 max-w-full"
      >
        <label className="inline-flex items-center gap-1.5 font-medium whitespace-nowrap">
          <span>{isRtl ? 'الانتقال إلى:' : 'Go to:'}</span>
          <input
            type="number"
            min={1}
            max={safeTotalPages}
            value={jumpInput}
            onChange={(e) => setJumpInput(e.target.value)}
            placeholder={String(safeCurrentPage)}
            aria-label={isRtl ? 'رقم الصفحة' : 'Page number'}
            disabled={isLoading || safeTotalPages <= 1}
            className="w-14 h-8 px-2 rounded-lg border border-gray-200 bg-white text-charcoal font-bold text-center text-xs sm:text-sm tabular-nums focus:outline-none focus:ring-1 focus:ring-gold focus:border-gold disabled:opacity-50"
            dir="ltr"
          />
        </label>
        <button
          type="submit"
          disabled={isLoading || safeTotalPages <= 1 || !jumpInput.trim()}
          className="h-8 px-3 rounded-lg bg-white border border-gray-200 text-charcoal hover:border-gold hover:text-gold font-bold text-xs transition-colors disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
        >
          {isRtl ? 'انتقال' : 'Go'}
        </button>
      </form>
    </div>
  );
};

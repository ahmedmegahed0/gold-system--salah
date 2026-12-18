import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Search, ChevronDown, Check, X } from 'lucide-react';

export interface SelectOption {
  value: string;
  label: string;
  sublabel?: string;
  searchText?: string;
}

interface SearchableSelectProps {
  options: SelectOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  className?: string;
  disabled?: boolean;
  allowClear?: boolean;
  clearLabel?: string;
  headerSlot?: React.ReactNode;
  ariaLabel?: string;
  invalid?: boolean;
}

export const SearchableSelect: React.FC<SearchableSelectProps> = ({
  options,
  value,
  onChange,
  placeholder = 'اختر...',
  searchPlaceholder = 'ابحث بالاسم أو المورد أو العيار...',
  className = '',
  disabled = false,
  allowClear = false,
  clearLabel = 'إلغاء الاختيار',
  headerSlot,
  ariaLabel,
  invalid = false,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const filteredOptions = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return options;
    return options.filter((option) => {
      const hay = `${option.label} ${option.sublabel || ''} ${option.searchText || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [options, searchTerm]);

  const safeHighlightedIndex =
    filteredOptions.length === 0 ? -1 : Math.min(highlightedIndex, filteredOptions.length - 1);

  useEffect(() => {
    if (isOpen && safeHighlightedIndex >= 0) {
      optionRefs.current[safeHighlightedIndex]?.scrollIntoView({ block: 'nearest' });
    }
  }, [isOpen, safeHighlightedIndex]);

  const selectedOption = options.find((opt) => opt.value === value);

  const openDropdown = () => {
    if (disabled) return;
    setIsOpen(true);
    setHighlightedIndex(0);
    window.requestAnimationFrame(() => {
      searchInputRef.current?.focus();
    });
  };

  const selectValue = (val: string) => {
    onChange(val);
    setIsOpen(false);
    setSearchTerm('');
    setHighlightedIndex(0);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!isOpen) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openDropdown();
      }
      return;
    }

    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      setIsOpen(false);
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (filteredOptions.length === 0) return;
      setHighlightedIndex((prev) => (prev + 1) % filteredOptions.length);
      return;
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (filteredOptions.length === 0) return;
      setHighlightedIndex((prev) => (prev - 1 + filteredOptions.length) % filteredOptions.length);
      return;
    }

    if (e.key === 'Enter') {
      e.preventDefault();
      if (safeHighlightedIndex >= 0 && filteredOptions[safeHighlightedIndex]) {
        selectValue(filteredOptions[safeHighlightedIndex].value);
      }
    }
  };

  return (
    <div className={`relative ${className}`} ref={wrapperRef} onKeyDown={handleKeyDown}>
      <div
        role="combobox"
        aria-expanded={isOpen}
        aria-label={ariaLabel || placeholder}
        tabIndex={disabled ? -1 : 0}
        className={`flex items-center justify-between gap-2 px-3.5 py-2.5 border rounded-lg bg-gray-50 cursor-pointer transition-all outline-none ${
          disabled ? 'opacity-50 cursor-not-allowed' : 'hover:border-[#C9A84C]/60 hover:bg-white'
        } ${
          invalid
            ? 'border-red-400 ring-1 ring-red-200 bg-red-50/30'
            : isOpen
              ? 'border-[#C9A84C] ring-2 ring-[#C9A84C]/30 bg-white'
              : 'border-gray-200 focus:border-[#C9A84C] focus:ring-2 focus:ring-[#C9A84C]/30 focus:bg-white'
        }`}
        onClick={() => (isOpen ? setIsOpen(false) : openDropdown())}
      >
        <span className="flex-1 min-w-0 truncate text-sm">
          {selectedOption ? (
            <span className="flex items-center gap-1.5 min-w-0">
              <span className="text-charcoal font-bold truncate">{selectedOption.label}</span>
              {selectedOption.sublabel && (
                <span className="text-xs text-gray-500 font-medium truncate">
                  ({selectedOption.sublabel})
                </span>
              )}
            </span>
          ) : (
            <span className="text-gray-400 font-medium">{placeholder}</span>
          )}
        </span>

        <div className="flex items-center gap-1 shrink-0">
          {allowClear && value && !disabled && (
            <button
              type="button"
              tabIndex={-1}
              title={clearLabel}
              aria-label={clearLabel}
              onClick={(e) => {
                e.stopPropagation();
                onChange('');
              }}
              className="p-0.5 rounded text-gray-400 hover:text-red-500 hover:bg-red-50 transition-colors cursor-pointer"
            >
              <X size={14} />
            </button>
          )}
          <ChevronDown
            size={17}
            className={`text-gray-400 transition-transform ${isOpen ? 'rotate-180' : ''}`}
          />
        </div>
      </div>

      {isOpen && (
        <div className="absolute z-50 w-full mt-1.5 bg-white border border-gray-200 rounded-xl shadow-xl overflow-hidden animate-in fade-in zoom-in-95">
          <div className="p-2.5 border-b border-gray-100 space-y-2 bg-gray-50/60">
            <div className="relative">
              <Search
                size={15}
                className="absolute top-1/2 -translate-y-1/2 right-3 text-gray-400 pointer-events-none"
              />
              <input
                ref={searchInputRef}
                type="text"
                className="w-full pl-3 pr-9 py-2 bg-white border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#C9A84C]/30 focus:border-[#C9A84C] text-charcoal font-medium"
                placeholder={searchPlaceholder}
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setHighlightedIndex(0);
                }}
                onClick={(e) => e.stopPropagation()}
              />
            </div>
            {headerSlot}
          </div>

          <div className="max-h-56 overflow-y-auto p-1">
            {allowClear && !searchTerm.trim() && (
              <button
                type="button"
                tabIndex={-1}
                onClick={() => selectValue('')}
                className={`w-full text-right flex items-center justify-between px-3 py-2 cursor-pointer rounded-lg text-xs font-semibold transition-colors mb-0.5 ${
                  !value
                    ? 'bg-gray-100 text-charcoal'
                    : 'text-gray-500 hover:bg-gray-50 hover:text-charcoal'
                }`}
              >
                <span>-- بدون اختيار --</span>
                {!value && <Check size={14} className="text-[#C9A84C]" />}
              </button>
            )}

            {filteredOptions.length === 0 ? (
              <div className="px-4 py-5 text-center text-sm text-gray-400 font-medium">
                لا توجد نتائج مطابقة
              </div>
            ) : (
              filteredOptions.map((option, idx) => {
                const isSelected = option.value === value;
                const isHighlighted = idx === safeHighlightedIndex;
                return (
                  <button
                    key={option.value}
                    ref={(el) => {
                      optionRefs.current[idx] = el;
                    }}
                    type="button"
                    tabIndex={-1}
                    onMouseEnter={() => setHighlightedIndex(idx)}
                    onClick={() => selectValue(option.value)}
                    className={`w-full text-right flex items-center justify-between gap-2 px-3 py-2 cursor-pointer rounded-lg transition-colors mb-0.5 last:mb-0 ${
                      isSelected
                        ? 'bg-[#C9A84C]/12 text-[#8a6d1f] font-bold'
                        : isHighlighted
                          ? 'bg-gray-100 text-charcoal font-semibold'
                          : 'text-gray-700 hover:bg-gray-50 font-medium'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-sm truncate">{option.label}</div>
                      {option.sublabel && (
                        <div className="text-[11px] text-gray-500 truncate mt-0.5">
                          {option.sublabel}
                        </div>
                      )}
                    </div>
                    {isSelected && <Check size={15} className="text-[#C9A84C] shrink-0" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};

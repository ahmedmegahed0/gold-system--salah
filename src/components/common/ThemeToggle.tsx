import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../../core/context/ThemeContext';
import { useTranslation } from 'react-i18next';

interface ThemeToggleProps {
  className?: string;
}

export const ThemeToggle: React.FC<ThemeToggleProps> = ({ className = '' }) => {
  const { isDark, toggleTheme } = useTheme();
  const { i18n } = useTranslation();
  const isRtl = i18n.language.startsWith('ar');

  const label = isDark
    ? isRtl
      ? 'الوضع الفاتح'
      : 'Light mode'
    : isRtl
      ? 'الوضع الداكن'
      : 'Dark mode';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      title={label}
      aria-label={label}
      aria-pressed={isDark}
      className={`group relative inline-flex items-center gap-2 h-9 px-2.5 rounded-full border transition-all duration-300 cursor-pointer select-none ${
        isDark
          ? 'bg-[#1B2C47] border-[#D4AF37]/40 text-[#F0D06B] hover:border-[#E5C158] hover:bg-[#213656] shadow-[0_0_14px_rgba(212,175,55,0.14)]'
          : 'bg-gray-100/90 border-gray-200 text-gray-600 hover:text-[#9c7d29] hover:border-[#C9A84C]/50 hover:bg-amber-50/60'
      } ${className}`}
    >
      <span
        className={`inline-flex items-center justify-center w-6 h-6 rounded-full transition-all duration-300 ${
          isDark
            ? 'bg-[#D4AF37]/15 text-[#F1D27A]'
            : 'bg-white text-amber-500 shadow-xs'
        }`}
      >
        {isDark ? (
          <Moon size={14} className="transition-transform duration-300 group-hover:-rotate-12" />
        ) : (
          <Sun size={14} className="transition-transform duration-300 group-hover:rotate-45" />
        )}
      </span>
      <span className="hidden sm:inline text-xs font-bold tracking-wide">
        {isDark ? (isRtl ? 'داكن' : 'Dark') : isRtl ? 'فاتح' : 'Light'}
      </span>
    </button>
  );
};

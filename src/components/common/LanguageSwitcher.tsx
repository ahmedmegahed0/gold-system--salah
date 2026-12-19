import React, { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Globe } from 'lucide-react';

export const LanguageSwitcher: React.FC = () => {
  const { i18n } = useTranslation();

  const toggleLanguage = () => {
    const newLang = i18n.language.startsWith('ar') ? 'en' : 'ar';
    i18n.changeLanguage(newLang);
  };

  useEffect(() => {
    document.documentElement.dir = i18n.language.startsWith('ar') ? 'rtl' : 'ltr';
    document.documentElement.lang = i18n.language.startsWith('ar') ? 'ar' : 'en';
  }, [i18n.language]);

  return (
    <button 
      onClick={toggleLanguage}
      className="inline-flex items-center gap-2 h-9 px-3 text-sm font-semibold text-gray-600 hover:text-[#D4AF37] hover:bg-[#D4AF37]/10 rounded-full transition-colors border border-gray-200 dark:border-[#94B3E0]/20 dark:bg-[#1B2C47] dark:text-[#CBD5E1] dark:hover:text-[#F0D06B] dark:hover:border-[#D4AF37]/40 cursor-pointer"
    >
      <Globe size={16} />
      <span>{i18n.language.startsWith('ar') ? 'English' : 'عربي'}</span>
    </button>
  );
};

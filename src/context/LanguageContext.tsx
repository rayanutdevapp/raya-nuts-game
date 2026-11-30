import React, { createContext, useContext, useState, useEffect } from 'react';
import { fr } from '../locales/fr';
import { ar } from '../locales/ar';

type Language = 'fr' | 'ar';
type Translations = typeof fr;

interface LanguageContextType {
  lang: Language;
  t: Translations;
  setLanguage: (lang: Language) => void;
  isRTL: boolean;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLang] = useState<Language>(() => {
    const saved = localStorage.getItem('raya_lang');
    return (saved === 'ar' || saved === 'fr') ? saved : 'fr';
  });

  const setLanguage = (newLang: Language) => {
    setLang(newLang);
    localStorage.setItem('raya_lang', newLang);
  };

  const isRTL = lang === 'ar';
  const t = lang === 'ar' ? ar : fr;

  useEffect(() => {
    document.documentElement.dir = isRTL ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
    if (isRTL) {
      document.body.classList.add('font-arabic');
    } else {
      document.body.classList.remove('font-arabic');
    }
  }, [isRTL, lang]);

  return (
    <LanguageContext.Provider value={{ lang, t, setLanguage, isRTL }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within LanguageProvider');
  }
  return context;
};

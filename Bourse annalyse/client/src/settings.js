// src/settings.js
// Global reactive settings store
import { useSyncExternalStore } from 'react';

const STORAGE_KEY = 'app_settings';

const DEFAULTS = {
  lang: 'fr',
  currency: 'MAD',
  theme: 'light',
  fontSize: 'md',
  emailNotifs: true,
  priceAlerts: true,
  autoRefresh: true,
};

const RATES = { MAD: 1, USD: 0.10, EUR: 0.092 };
const SYMBOLS = { MAD: 'DH', USD: '$', EUR: '€' };

const TRANSLATIONS = {
  fr: {
    dashboard: 'Dashboard', etude: 'Étude', portfolio: 'Portefeuille',
    watchlist: 'Watchlist', settings: 'Paramètres', logout: 'Se déconnecter',
    profile: 'Mon profil', analyze: 'Analyser', predict: 'Prédire',
    technical: 'Analyse technique', save: 'Enregistrer', cancel: 'Annuler',
    delete: 'Supprimer', add: 'Ajouter', name: 'Nom', email: 'Email',
    password: 'Mot de passe', login: 'Se connecter', register: "S'inscrire",
    market_pulse: 'Souffle du marché', gainers: 'Top Hausses', losers: 'Top Baisses',
    total_value: 'Valeur totale', profit_loss: 'Plus-value', invested: 'Investi',
    positions: 'Positions',
  },
  en: {
    dashboard: 'Dashboard', etude: 'Analysis', portfolio: 'Portfolio',
    watchlist: 'Watchlist', settings: 'Settings', logout: 'Log out',
    profile: 'My profile', analyze: 'Analyze', predict: 'Predict',
    technical: 'Technical analysis', save: 'Save', cancel: 'Cancel',
    delete: 'Delete', add: 'Add', name: 'Name', email: 'Email',
    password: 'Password', login: 'Log in', register: 'Sign up',
    market_pulse: 'Market Pulse', gainers: 'Top Gainers', losers: 'Top Losers',
    total_value: 'Total value', profit_loss: 'Profit / Loss', invested: 'Invested',
    positions: 'Positions',
  },
  ar: {
    dashboard: 'لوحة القيادة', etude: 'تحليل', portfolio: 'المحفظة',
    watchlist: 'قائمة المراقبة', settings: 'الإعدادات', logout: 'تسجيل الخروج',
    profile: 'ملفي', analyze: 'تحليل', predict: 'توقع',
    technical: 'تحليل فني', save: 'حفظ', cancel: 'إلغاء',
    delete: 'حذف', add: 'إضافة', name: 'الاسم', email: 'البريد الإلكتروني',
    password: 'كلمة المرور', login: 'تسجيل الدخول', register: 'إنشاء حساب',
    market_pulse: 'نبض السوق', gainers: 'أكبر الارتفاعات', losers: 'أكبر الانخفاضات',
    total_value: 'القيمة الإجمالية', profit_loss: 'الربح / الخسارة',
    invested: 'المستثمر', positions: 'المراكز',
  },
};

let state = (() => {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return { ...DEFAULTS, ...(saved || {}) };
  } catch {
    return { ...DEFAULTS };
  }
})();

const listeners = new Set();
export const getSettings = () => state;
export const subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
const notify = () => listeners.forEach(fn => fn());

// AGGRESSIVE theme application - always force LIGHT mode (theme removed from UI)
export const applyTheme = (_theme) => {
  const root = document.documentElement;
  const body = document.body;
  // Always remove dark class - light mode only
  root.classList.remove('dark');
  body.classList.remove('dark');
  root.style.colorScheme = 'light';
  body.style.backgroundColor = '';
};

export const applyFontSize = (size) => {
  const map = { sm: '14px', md: '16px', lg: '18px' };
  document.documentElement.style.fontSize = map[size] || '16px';
};

export const applyLang = (lang) => {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
};

export const setSetting = (key, value) => {
  state = { ...state, [key]: value };
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch {}
  if (key === 'theme') applyTheme(value);
  if (key === 'fontSize') applyFontSize(value);
  if (key === 'lang') applyLang(value);
  notify();
};

export const useSettings = () => useSyncExternalStore(subscribe, getSettings, getSettings);

// Apply on initial load
applyTheme(state.theme);
applyFontSize(state.fontSize);
applyLang(state.lang);

if (window.matchMedia) {
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    if (state.theme === 'system') applyTheme('system');
  });
}

export const convertPrice = (madValue, currency = state.currency) => {
  if (madValue == null || isNaN(madValue)) return 0;
  return madValue * (RATES[currency] || 1);
};

export const formatPrice = (madValue, currency = state.currency, decimals = 2) => {
  const converted = convertPrice(madValue, currency);
  return converted.toLocaleString('fr-FR', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) + ' ' + SYMBOLS[currency];
};

export const currencySymbol = (currency = state.currency) => SYMBOLS[currency] || 'DH';
export const t = (key, lang = state.lang) => (TRANSLATIONS[lang] && TRANSLATIONS[lang][key]) || TRANSLATIONS.fr[key] || key;

// Reset utility (call from browser console if stuck)
if (typeof window !== 'undefined') {
  window.resetAppSettings = () => {
    localStorage.removeItem(STORAGE_KEY);
    state = { ...DEFAULTS };
    applyTheme('light');
    applyFontSize('md');
    applyLang('fr');
    notify();
    console.log('[Settings] Reset to defaults');
  };
}
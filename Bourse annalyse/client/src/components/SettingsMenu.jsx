// src/components/SettingsMenu.jsx
/* eslint-disable react/prop-types */
import { useState, useEffect, useRef } from 'react';
import {
  Settings, Globe, Bell, DollarSign, Type,
  User, LogOut, ChevronRight, Check, Mail, Lock
} from 'lucide-react';
import { toast } from '../notifications';
import { useSettings, setSetting } from '../settings';

const LANGS = [
  { code: 'fr', label: 'Français', flag: '🇫🇷' },
  { code: 'ar', label: 'العربية', flag: '🇲🇦' },
  { code: 'en', label: 'English', flag: '🇬🇧' },
];

const CURRENCIES = [
  { code: 'MAD', label: 'MAD · Dirham marocain', symbol: 'DH' },
  { code: 'USD', label: 'USD · Dollar américain', symbol: '$' },
  { code: 'EUR', label: 'EUR · Euro', symbol: '€' },
];

const FONT_SIZES = [
  { id: 'sm', label: 'Petit', px: '14px' },
  { id: 'md', label: 'Normal', px: '16px' },
  { id: 'lg', label: 'Grand', px: '18px' },
];

export default function SettingsMenu({ currentUser, onOpenProfile, onLogout }) {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState('main');
  const ref = useRef(null);
  const s = useSettings();

  useEffect(() => {
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) {
        setOpen(false);
        setView('main');
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const currentLang = LANGS.find(l => l.code === s.lang);
  const currentCurr = CURRENCIES.find(c => c.code === s.currency);
  const currentFont = FONT_SIZES.find(f => f.id === s.fontSize);

  const Row = ({ icon: Icon, label, value, onClick, danger = false }) => (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-4 py-2.5 transition-colors cursor-pointer ${danger ? 'text-red-500 hover:bg-red-50:bg-red-950/50' : 'text-gray-700 hover:bg-gray-50:bg-gray-700'}`}
    >
      <Icon size={15} className={danger ? 'text-red-400' : 'text-gray-400'} />
      <span className="text-sm font-medium flex-1 text-left">{label}</span>
      {value !== undefined && <span className="text-xs text-gray-400">{value}</span>}
      {onClick && !danger && <ChevronRight size={13} className="text-gray-300" />}
    </button>
  );

  const Toggle = ({ icon: Icon, label, value, onChange, sublabel }) => (
    <div className="flex items-center gap-3 px-4 py-2.5">
      <Icon size={15} className="text-gray-400 flex-shrink-0" />
      <div className="flex-1">
        <p className="text-sm font-medium text-gray-700">{label}</p>
        {sublabel && <p className="text-[10px] text-gray-400">{sublabel}</p>}
      </div>
      <button
        onClick={() => onChange(!value)}
        className={`relative w-9 h-5 rounded-full transition-colors cursor-pointer flex-shrink-0 ${value ? 'bg-orange-500' : 'bg-gray-200'}`}
      >
        <span className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow-sm transition-transform ${value ? 'translate-x-4' : 'translate-x-0.5'}`} />
      </button>
    </div>
  );

  const SubHeader = ({ title, onBack }) => (
    <div className="flex items-center gap-2 px-4 py-3 border-b border-gray-100">
      <button onClick={onBack} className="text-xs text-gray-400 hover:text-gray-700:text-gray-200 cursor-pointer">←</button>
      <h4 className="text-xs font-bold text-gray-700">{title}</h4>
    </div>
  );

  const Choice = ({ active, onClick, children }) => (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-4 py-2.5 hover:bg-gray-50:bg-gray-700 transition-colors cursor-pointer ${active ? 'bg-orange-50/50' : ''}`}
    >
      <div className="flex-1 flex items-center gap-2 text-left">{children}</div>
      {active && <Check size={14} className="text-orange-500" />}
    </button>
  );

  const updateAndToast = (key, value, label) => {
    setSetting(key, value);
    toast(label, 'success');
    setView('main');
  };

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => { setOpen(!open); setView('main'); }}
        title="Paramètres"
        className="w-9 h-9 bg-white border border-gray-200 rounded-2xl flex items-center justify-center text-gray-400 hover:text-gray-700:text-gray-200 shadow-sm transition-all cursor-pointer"
      >
        <Settings size={16} />
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 bg-white rounded-2xl shadow-xl border border-gray-100 z-50 animate-in fade-in slide-in-from-top-2 duration-200 overflow-hidden">

          {view === 'main' && (
            <>
              <div className="px-4 py-3 border-b border-gray-100">
                <h4 className="text-xs font-bold text-gray-700">Paramètres</h4>
                {currentUser && <p className="text-[10px] text-gray-400 mt-0.5">{currentUser.email}</p>}
              </div>

              <div className="py-1">
                <p className="px-4 pt-2 pb-1 text-[10px] font-bold text-gray-400 uppercase tracking-wider">Préférences</p>
                <Row icon={Globe} label="Langue" value={`${currentLang?.flag} ${currentLang?.label}`} onClick={() => setView('language')} />
                <Row icon={DollarSign} label="Devise" value={currentCurr?.code} onClick={() => setView('currency')} />
                <Row icon={Type} label="Taille du texte" value={currentFont?.label} onClick={() => setView('fontSize')} />
              </div>

              <div className="py-1 border-t border-gray-100">
                <p className="px-4 pt-2 pb-1 text-[10px] font-bold text-gray-400 uppercase tracking-wider">Notifications</p>
                <Toggle icon={Mail} label="Notifications email" sublabel="Alertes envoyées par email" value={s.emailNotifs} onChange={(v) => { setSetting('emailNotifs', v); toast('Notifications email ' + (v ? 'activées' : 'désactivées'), 'info'); }} />
                <Toggle icon={Bell} label="Alertes de prix" sublabel="Quand un seuil est atteint" value={s.priceAlerts} onChange={(v) => { setSetting('priceAlerts', v); toast('Alertes de prix ' + (v ? 'activées' : 'désactivées'), 'info'); }} />
                <Toggle icon={Settings} label="Actualisation auto" sublabel="Mise à jour toutes les 30s" value={s.autoRefresh} onChange={(v) => { setSetting('autoRefresh', v); toast('Actualisation auto ' + (v ? 'activée' : 'désactivée'), 'info'); }} />
              </div>

              {currentUser && (
                <div className="py-1 border-t border-gray-100">
                  <p className="px-4 pt-2 pb-1 text-[10px] font-bold text-gray-400 uppercase tracking-wider">Compte</p>
                  <Row icon={User} label="Mon profil" onClick={() => { setOpen(false); onOpenProfile?.(); }} />
                  <Row icon={Lock} label="Changer le mot de passe" onClick={() => { setOpen(false); onOpenProfile?.(); }} />
                  <Row icon={LogOut} label="Se déconnecter" onClick={() => { setOpen(false); onLogout?.(); }} danger />
                </div>
              )}

              <div className="px-4 py-2 bg-gray-50/50 border-t border-gray-100">
                <p className="text-[9px] text-gray-400 text-center">Bourse de Casablanca · v1.0</p>
              </div>
            </>
          )}

          {view === 'language' && (
            <>
              <SubHeader title="Langue" onBack={() => setView('main')} />
              {LANGS.map(l => (
                <Choice key={l.code} active={s.lang === l.code} onClick={() => updateAndToast('lang', l.code, 'Langue : ' + l.label)}>
                  <span className="text-base">{l.flag}</span>
                  <span className="text-sm font-medium text-gray-700">{l.label}</span>
                </Choice>
              ))}
            </>
          )}

          {view === 'currency' && (
            <>
              <SubHeader title="Devise d'affichage" onBack={() => setView('main')} />
              {CURRENCIES.map(c => (
                <Choice key={c.code} active={s.currency === c.code} onClick={() => updateAndToast('currency', c.code, 'Devise : ' + c.label)}>
                  <span className="w-6 text-sm font-bold text-orange-500">{c.symbol}</span>
                  <span className="text-sm font-medium text-gray-700">{c.label}</span>
                </Choice>
              ))}
              <div className="px-4 py-2 bg-amber-50 border-t border-amber-100">
                <p className="text-[10px] text-amber-700">Conversion automatique à partir du MAD</p>
              </div>
            </>
          )}

          {view === 'fontSize' && (
            <>
              <SubHeader title="Taille du texte" onBack={() => setView('main')} />
              {FONT_SIZES.map(f => (
                <Choice key={f.id} active={s.fontSize === f.id} onClick={() => updateAndToast('fontSize', f.id, 'Taille : ' + f.label)}>
                  <span className="w-6 text-center text-gray-700" style={{ fontSize: f.px, fontWeight: 'bold' }}>A</span>
                  <span className="text-sm font-medium text-gray-700">{f.label}</span>
                </Choice>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
}

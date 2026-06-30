// src/components/NotificationOverlay.jsx
/* eslint-disable react/prop-types */
import { useState, useEffect, useCallback } from 'react';
import { subscribe } from '../notifications';
import { Check, X, AlertTriangle, Info, Trash2 } from 'lucide-react';

const ICONS = {
  success: <Check size={16} />,
  error: <X size={16} />,
  warning: <AlertTriangle size={16} />,
  info: <Info size={16} />,
};

const STYLES = {
  success: 'bg-emerald-50 border-emerald-200 text-emerald-700',
  error: 'bg-red-50 border-red-200 text-red-600',
  warning: 'bg-amber-50 border-amber-200 text-amber-700',
  info: 'bg-blue-50 border-blue-200 text-blue-700',
};

const ICON_BG = {
  success: 'bg-emerald-100 text-emerald-600',
  error: 'bg-red-100 text-red-500',
  warning: 'bg-amber-100 text-amber-600',
  info: 'bg-blue-100 text-blue-600',
};

export default function NotificationOverlay() {
  const [toasts, setToasts] = useState([]);
  const [confirm, setConfirm] = useState(null); // { message, resolve }

  const handler = useCallback((event) => {
    if (event.action === 'toast') {
      const id = Date.now() + Math.random();
      setToasts(prev => [...prev, { id, message: event.message, type: event.type || 'info' }]);
      setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 3500);
    }
    if (event.action === 'confirm') {
      setConfirm({ message: event.message, resolve: event.resolve });
    }
  }, []);

  useEffect(() => subscribe(handler), [handler]);

  const handleConfirm = (result) => {
    confirm?.resolve(result);
    setConfirm(null);
  };

  const removeToast = (id) => setToasts(prev => prev.filter(t => t.id !== id));

  return (
    <>
      {/* ─── Toasts ─── */}
      <div className="fixed top-4 right-4 z-[60] space-y-2 pointer-events-none" style={{ maxWidth: '380px' }}>
        {toasts.map(t => (
          <div key={t.id}
            className={`pointer-events-auto flex items-start gap-3 px-4 py-3 rounded-2xl border shadow-lg animate-in slide-in-from-right duration-300 ${STYLES[t.type] || STYLES.info}`}>
            <div className={`w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 ${ICON_BG[t.type] || ICON_BG.info}`}>
              {ICONS[t.type] || ICONS.info}
            </div>
            <p className="text-sm font-semibold flex-1 pt-0.5">{t.message}</p>
            <button onClick={() => removeToast(t.id)} className="text-current opacity-40 hover:opacity-100 transition-opacity cursor-pointer mt-0.5">
              <X size={14} />
            </button>
          </div>
        ))}
      </div>

      {/* ─── Confirm Dialog ─── */}
      {confirm && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-gray-900/40 backdrop-blur-sm p-4">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-sm p-7 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 bg-red-50 rounded-2xl flex items-center justify-center">
                <Trash2 size={18} className="text-red-400" />
              </div>
              <div>
                <h3 className="text-sm font-black text-gray-900">Confirmation</h3>
                <p className="text-xs text-gray-400">Cette action est irréversible</p>
              </div>
            </div>
            <p className="text-sm text-gray-600 mb-6 leading-relaxed">{confirm.message}</p>
            <div className="flex gap-2">
              <button onClick={() => handleConfirm(false)}
                className="flex-1 py-2.5 px-4 rounded-xl border border-gray-200 text-sm font-bold text-gray-500 hover:bg-gray-50 transition-all cursor-pointer">
                Annuler
              </button>
              <button onClick={() => handleConfirm(true)}
                className="flex-1 py-2.5 px-4 rounded-xl bg-red-500 hover:bg-red-600 text-white text-sm font-bold transition-all cursor-pointer">
                Confirmer
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

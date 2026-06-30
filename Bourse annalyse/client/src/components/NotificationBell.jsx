// src/components/NotificationBell.jsx
/* eslint-disable react/prop-types */
import { useState, useEffect, useRef } from 'react';
import { apiFetch } from '../api';
import { Bell, TrendingUp, TrendingDown, Minus } from 'lucide-react';

const sigStyle = { ACHAT: 'text-emerald-500 bg-emerald-50', VENTE: 'text-red-500 bg-red-50', NEUTRE: 'text-gray-500 bg-gray-50' };

export default function NotificationBell({ token }) {
  const [notifs, setNotifs] = useState([]);
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState(0);
  const ref = useRef(null);

  useEffect(() => {
    if (!token) return;
    apiFetch('/api/notifications').then(setNotifs).catch(() => {});
  }, [token]);

  // Close on outside click
  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const unseen = notifs.length - seen;
  const toggle = () => { setOpen(!open); if (!open) setSeen(notifs.length); };

  const timeAgo = (iso) => {
    const diff = (Date.now() - new Date(iso).getTime()) / 1000;
    if (diff < 60) return "à l'instant";
    if (diff < 3600) return `il y a ${Math.floor(diff / 60)}min`;
    if (diff < 86400) return `il y a ${Math.floor(diff / 3600)}h`;
    return `il y a ${Math.floor(diff / 86400)}j`;
  };

  if (!token) return null;

  return (
    <div className="relative" ref={ref}>
      <button onClick={toggle} className="w-9 h-9 bg-white border border-gray-200 rounded-2xl flex items-center justify-center text-gray-400 hover:text-gray-600 shadow-sm transition-all cursor-pointer relative">
        <Bell size={16} />
        {unseen > 0 && (
          <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 rounded-full text-[9px] font-bold text-white flex items-center justify-center">{unseen}</span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 bg-white rounded-2xl shadow-xl border border-gray-100 z-50 animate-in fade-in slide-in-from-top-2 duration-200 overflow-hidden">
          <div className="px-4 py-3 border-b border-gray-100">
            <h4 className="text-xs font-bold text-gray-700">Notifications</h4>
          </div>
          <div className="max-h-72 overflow-y-auto">
            {notifs.length === 0 ? (
              <p className="text-xs text-gray-400 text-center py-8">Aucune notification</p>
            ) : notifs.map((n, i) => (
              <div key={i} className="px-4 py-3 border-b border-gray-50 hover:bg-gray-50/50 transition-colors flex items-start gap-3">
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5 ${sigStyle[n.signal] || 'bg-gray-50 text-gray-400'}`}>
                  {n.signal === 'ACHAT' ? <TrendingUp size={14} /> : n.signal === 'VENTE' ? <TrendingDown size={14} /> : <Minus size={14} />}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold text-gray-800 truncate">{n.title}</p>
                  <p className="text-[10px] text-gray-400">{n.detail}</p>
                  <p className="text-[9px] text-gray-300 mt-0.5">{timeAgo(n.date)}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

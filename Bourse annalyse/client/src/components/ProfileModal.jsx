// src/components/ProfileModal.jsx
/* eslint-disable react/prop-types */
import { useState, useEffect } from 'react';
import { apiFetch, updateUser } from '../api';
import { X, User, Shield, BarChart2, Wallet, Star, Loader2, Check, Key, Trash2 } from 'lucide-react';


export default function ProfileModal({ user, onClose, onUpdate }) {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editName, setEditName] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [pwForm, setPwForm] = useState({ old: '', new: '', confirm: '' });
  const [pwLoading, setPwLoading] = useState(false);
  const [watchlist, setWatchlist] = useState([]);

  useEffect(() => {
    (async () => {
      try {
        const data = await apiFetch('/api/profile');
        setProfile(data);
        setEditName(data.nom);
      } catch (e) { setError(e.message); }
      try {
        const wl = await apiFetch('/api/watchlist');
        setWatchlist(Array.isArray(wl) ? wl : []);
      } catch { }
      setLoading(false);
    })();
  }, []);

  const updateProfile = async (updates) => {
    setSaving(true); setMessage(''); setError('');
    try {
      const data = await apiFetch('/api/profile', { method: 'PUT', body: JSON.stringify(updates) });
      setProfile(data);
      updateUser(data);
      if (onUpdate) onUpdate(data);
      setMessage('Profil mis à jour');
      setTimeout(() => setMessage(''), 2000);
    } catch (e) { setError(e.message); }
    setSaving(false);
  };

  const changePassword = async () => {
    setMessage(''); setError('');
    if (pwForm.new.length < 8) { setError('Le mot de passe doit contenir au moins 8 caractères'); return; }
    if (pwForm.new !== pwForm.confirm) { setError('Les mots de passe ne correspondent pas'); return; }
    setPwLoading(true);
    try {
      const data = await apiFetch('/api/change-password', {
        method: 'POST', body: JSON.stringify({ old_password: pwForm.old, new_password: pwForm.new }),
      });
      setMessage(data.message);
      setPwForm({ old: '', new: '', confirm: '' });
    } catch (e) { setError(e.message); }
    setPwLoading(false);
  };

  const inputCls = 'w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm text-gray-800 bg-white outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100 transition-all';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/40 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-lg p-8 relative animate-in fade-in zoom-in-95 duration-200 my-8">
        <button onClick={onClose} className="absolute top-5 right-5 w-8 h-8 rounded-xl flex items-center justify-center text-gray-300 hover:text-gray-600 hover:bg-gray-50 transition-all cursor-pointer"><X size={18} /></button>

        {loading ? <div className="flex justify-center py-16"><Loader2 size={24} className="animate-spin text-orange-400" /></div> : profile && (
          <div className="space-y-6">
            {/* Avatar + Name */}
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-orange-100 flex items-center justify-center text-xl font-black text-orange-600">
                {profile.nom?.substring(0, 2).toUpperCase()}
              </div>
              <div className="flex-1">
                <input className="text-lg font-black text-gray-900 bg-transparent border-b border-transparent hover:border-gray-200 focus:border-orange-400 outline-none w-full pb-0.5 transition-colors"
                  value={editName} onChange={e => setEditName(e.target.value)}
                  onBlur={() => editName !== profile.nom && updateProfile({ nom: editName })} />
                <p className="text-xs text-gray-400">{profile.email}</p>
              </div>
            </div>

            {error && <div className="text-xs font-bold text-red-500 bg-red-50 border border-red-100 rounded-xl px-4 py-2.5">{error}</div>}
            {message && <div className="text-xs font-bold text-emerald-600 bg-emerald-50 border border-emerald-100 rounded-xl px-4 py-2.5 flex items-center gap-1"><Check size={12} /> {message}</div>}

            {/* Stats */}
            <div className="grid grid-cols-3 gap-2.5">
              <div className="bg-gray-50 rounded-xl p-3 text-center">
                <BarChart2 size={14} className="text-blue-400 mx-auto mb-1" />
                <p className="text-lg font-black text-gray-800">{profile.stats?.analyses || 0}</p>
                <p className="text-[9px] text-gray-400 font-semibold uppercase">Analyses</p>
              </div>
              <div className="bg-gray-50 rounded-xl p-3 text-center">
                <Wallet size={14} className="text-orange-400 mx-auto mb-1" />
                <p className="text-lg font-black text-gray-800">{profile.stats?.positions || 0}</p>
                <p className="text-[9px] text-gray-400 font-semibold uppercase">Positions</p>
              </div>
              <div className="bg-gray-50 rounded-xl p-3 text-center">
                <Star size={14} className="text-amber-400 mx-auto mb-1" />
                <p className="text-lg font-black text-gray-800">{profile.stats?.watchlist || 0}</p>
                <p className="text-[9px] text-gray-400 font-semibold uppercase">Watchlist</p>
              </div>
            </div>

            {/* Watchlist */}
            <div>
              <h4 className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-2 flex items-center gap-1"><Star size={10} className="text-amber-400" /> Ma Watchlist ({watchlist.length})</h4>
              {watchlist.length > 0 ? (
                <div className="space-y-1.5 max-h-40 overflow-y-auto">
                  {watchlist.map((item, i) => (
                    <div key={i} className="flex items-center justify-between bg-gray-50 rounded-xl px-3 py-2">
                      <div className="flex items-center gap-2">
                        <Star size={12} className="text-amber-400" />
                        <span className="text-sm font-bold text-gray-800">{item.ticker || item.stock_name || item.name}</span>
                        {item.stock_name && item.ticker && <span className="text-[10px] text-gray-400">{item.stock_name}</span>}
                      </div>
                      <button
                        onClick={async () => {
                          try {
                            await apiFetch(`/api/watchlist/${item.isin}`, { method: 'DELETE' });
                            setWatchlist(prev => prev.filter((_, idx) => idx !== i));
                          } catch { }
                        }}
                        className="text-gray-300 hover:text-red-400 cursor-pointer p-1"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-gray-300 italic bg-gray-50 rounded-xl px-3 py-3 text-center">Aucune action en watchlist</p>
              )}
            </div>

            {/* Change Password */}
            <div>
              <h4 className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-2 flex items-center gap-1"><Key size={10} /> Changer le mot de passe</h4>
              <div className="space-y-2">
                <input type="password" className={inputCls} placeholder="Ancien mot de passe" value={pwForm.old} onChange={e => setPwForm({ ...pwForm, old: e.target.value })} />
                <input type="password" className={inputCls} placeholder="Nouveau mot de passe (min 8 car.)" value={pwForm.new} onChange={e => setPwForm({ ...pwForm, new: e.target.value })} />
                <input type="password" className={inputCls} placeholder="Confirmer le nouveau" value={pwForm.confirm}
                  onChange={e => setPwForm({ ...pwForm, confirm: e.target.value })}
                  onKeyDown={e => e.key === 'Enter' && changePassword()} />
                <button onClick={changePassword} disabled={pwLoading} className="w-full bg-gray-900 hover:bg-gray-700 disabled:opacity-50 text-white py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5">
                  {pwLoading ? <Loader2 size={12} className="animate-spin" /> : <Shield size={12} />} Modifier le mot de passe
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
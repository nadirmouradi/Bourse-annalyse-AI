// src/components/Auth.jsx
/* eslint-disable react/prop-types */
import { useState } from 'react';
import { apiFetch, setAuth } from '../api';
import { X, LogIn, UserPlus, Loader2, Mail, ShieldCheck, KeyRound, ArrowRight } from 'lucide-react';

const Field = ({ label, children }) => (
  <div className="flex flex-col gap-1.5">
    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest ml-1">{label}</label>
    {children}
  </div>
);

export default function Auth({ onAuth, onClose }) {
  // modes: 'login' | 'register' | 'verify' | 'forgot' | 'reset-code' | 'reset-password'
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ nom: '', email: '', password: '', confirm: '' });
  const [code, setCode] = useState('');              // code de vérification email (signup)
  const [resetCode, setResetCode] = useState('');    // code de reset
  const [newPass, setNewPass] = useState({ password: '', confirm: '' });
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const inputCls =
    'w-full border border-gray-200 rounded-2xl px-4 py-3 text-sm text-gray-800 bg-white outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100 transition-all';
  const codeCls =
    'w-full text-center text-2xl font-black tracking-[0.4em] border border-gray-200 rounded-2xl px-4 py-3 text-gray-800 bg-white outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100 transition-all';

  const clear = () => { setError(''); setMessage(''); };
  const go = (m) => { clear(); setMode(m); };

  // Validation mot de passe (8 caractères min + correspondance)
  const passwordError = (pwd, confirm) => {
    if (pwd.length < 8) return 'Le mot de passe doit contenir au moins 8 caractères.';
    if (pwd !== confirm) return 'Les mots de passe ne correspondent pas.';
    return null;
  };

  // ---- LOGIN / REGISTER ----
  const submitAuth = async () => {
    clear();
    if (mode === 'register') {
      const err = passwordError(form.password, form.confirm);
      if (err) { setError(err); return; }
    }
    setLoading(true);
    try {
      if (mode === 'register') {
        await apiFetch('/api/register', {
          method: 'POST',
          body: JSON.stringify({ nom: form.nom, email: form.email, password: form.password }),
        });
        setMessage(`Un code à 6 chiffres a été envoyé à ${form.email}.`);
        setMode('verify');
      } else {
        const data = await apiFetch('/api/login', {
          method: 'POST',
          body: JSON.stringify({ email: form.email, password: form.password }),
        });
        setAuth(data.user, data.token);
        onAuth(data.user, data.token);
      }
    } catch (e) {
      if (e.data?.needs_verification) {
        setMessage(`Ton email n'est pas vérifié. Un code a été envoyé à ${form.email}.`);
        setMode('verify');
      } else {
        setError(e.message);
      }
    }
    setLoading(false);
  };

  // ---- VERIFY EMAIL (signup) ----
  const submitVerify = async () => {
    clear(); setLoading(true);
    try {
      const data = await apiFetch('/api/verify-email', {
        method: 'POST', body: JSON.stringify({ email: form.email, code }),
      });
      setAuth(data.user, data.token);
      onAuth(data.user, data.token);
    } catch (e) { setError(e.message); }
    setLoading(false);
  };

  // ---- FORGOT: envoie le code ----
  const submitForgot = async () => {
    clear(); setLoading(true);
    try {
      const data = await apiFetch('/api/forgot-password', {
        method: 'POST', body: JSON.stringify({ email: form.email }),
      });
      setMessage(data.message);
      setMode('reset-code');
    } catch (e) { setError(e.message); }
    setLoading(false);
  };

  // ---- RESET STEP 1: vérifie le code ----
  const submitResetCode = async () => {
    clear(); setLoading(true);
    try {
      await apiFetch('/api/verify-reset-code', {
        method: 'POST', body: JSON.stringify({ email: form.email, code: resetCode }),
      });
      setMode('reset-password'); // code valide -> on passe au nouveau mot de passe
    } catch (e) { setError(e.message); }
    setLoading(false);
  };

  // ---- RESET STEP 2: nouveau mot de passe + confirmation ----
  const submitNewPassword = async () => {
    clear();
    const err = passwordError(newPass.password, newPass.confirm);
    if (err) { setError(err); return; }
    setLoading(true);
    try {
      const data = await apiFetch('/api/reset-password', {
        method: 'POST',
        body: JSON.stringify({ email: form.email, code: resetCode, password: newPass.password }),
      });
      setMessage(data.message);
      setNewPass({ password: '', confirm: '' });
      setMode('login');
    } catch (e) { setError(e.message); }
    setLoading(false);
  };

  // ---- RESEND ----
  const resend = async (purpose) => {
    clear();
    try {
      await apiFetch('/api/resend-code', {
        method: 'POST', body: JSON.stringify({ email: form.email, purpose }),
      });
      setMessage('Nouveau code envoyé.');
    } catch (e) { setError(e.message); }
  };

  const titles = {
    login: 'Bon retour', register: 'Créer un compte', verify: 'Vérifie ton email',
    forgot: 'Mot de passe oublié', 'reset-code': 'Entre ton code', 'reset-password': 'Nouveau mot de passe',
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/40 backdrop-blur-sm p-4">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md p-8 relative animate-in fade-in zoom-in-95 duration-200">
        <button onClick={onClose} className="absolute top-5 right-5 w-8 h-8 rounded-xl flex items-center justify-center text-gray-300 hover:text-gray-600 hover:bg-gray-50 transition-all cursor-pointer">
          <X size={18} />
        </button>

        {/* Header */}
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 bg-gray-900 rounded-2xl flex items-center justify-center font-black text-white text-sm">Nº</div>
          <div>
            <h2 className="text-lg font-black text-gray-900 tracking-tight">{titles[mode]}</h2>
            <p className="text-xs text-gray-400">Bourse Analyse · CSE</p>
          </div>
        </div>

        {error && <div className="mb-4 text-xs font-bold text-red-500 bg-red-50 border border-red-100 rounded-2xl px-4 py-3">{error}</div>}
        {message && <div className="mb-4 text-xs font-bold text-emerald-600 bg-emerald-50 border border-emerald-100 rounded-2xl px-4 py-3">{message}</div>}

        {/* ===== LOGIN / REGISTER ===== */}
        {(mode === 'login' || mode === 'register') && (
          <>
            <div className="space-y-3">
              {mode === 'register' && (
                <Field label="Nom">
                  <input className={inputCls} placeholder="Ton nom" value={form.nom} onChange={(e) => setForm({ ...form, nom: e.target.value })} />
                </Field>
              )}
              <Field label="Email">
                <input type="email" className={inputCls} placeholder="email@exemple.com" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              </Field>
              <Field label="Mot de passe">
                <input type="password" className={inputCls} placeholder="Au moins 8 caractères" value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  onKeyDown={(e) => e.key === 'Enter' && mode === 'login' && submitAuth()} />
              </Field>
              {mode === 'register' && (
                <Field label="Confirmer le mot de passe">
                  <input type="password" className={inputCls} placeholder="••••••••" value={form.confirm}
                    onChange={(e) => setForm({ ...form, confirm: e.target.value })}
                    onKeyDown={(e) => e.key === 'Enter' && submitAuth()} />
                </Field>
              )}
            </div>

            {mode === 'login' && (
              <button onClick={() => go('forgot')} className="text-[11px] text-gray-400 hover:text-orange-500 font-semibold mt-2.5 ml-1 cursor-pointer transition-colors">
                Mot de passe oublié ?
              </button>
            )}

            <button onClick={submitAuth} disabled={loading} className="w-full mt-6 bg-orange-500 hover:bg-orange-600 disabled:opacity-60 text-white py-3.5 rounded-2xl text-sm font-bold transition-all cursor-pointer flex items-center justify-center gap-2">
              {loading ? <Loader2 size={16} className="animate-spin" /> : mode === 'login' ? <LogIn size={16} /> : <UserPlus size={16} />}
              {mode === 'login' ? 'Se connecter' : "S'inscrire"}
            </button>

            <p className="text-center text-xs text-gray-400 mt-5">
              {mode === 'login' ? 'Pas encore de compte ?' : 'Déjà un compte ?'}{' '}
              <button onClick={() => { setForm({ ...form, password: '', confirm: '' }); go(mode === 'login' ? 'register' : 'login'); }} className="text-orange-500 font-bold hover:underline cursor-pointer">
                {mode === 'login' ? "S'inscrire" : 'Se connecter'}
              </button>
            </p>
          </>
        )}

        {/* ===== VERIFY EMAIL (signup) ===== */}
        {mode === 'verify' && (
          <>
            <p className="text-xs text-gray-500 mb-4 leading-relaxed">Entre le code à 6 chiffres envoyé à <b className="text-gray-700">{form.email}</b>.</p>
            <input className={codeCls} placeholder="______" maxLength={6} value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} onKeyDown={(e) => e.key === 'Enter' && submitVerify()} />
            <button onClick={submitVerify} disabled={loading} className="w-full mt-6 bg-orange-500 hover:bg-orange-600 disabled:opacity-60 text-white py-3.5 rounded-2xl text-sm font-bold transition-all cursor-pointer flex items-center justify-center gap-2">
              {loading ? <Loader2 size={16} className="animate-spin" /> : <ShieldCheck size={16} />} Vérifier
            </button>
            <p className="text-center text-xs text-gray-400 mt-5">
              <button onClick={() => resend('signup')} className="text-orange-500 font-bold hover:underline cursor-pointer">Renvoyer le code</button>
              <span className="mx-2 text-gray-200">|</span>
              <button onClick={() => go('login')} className="text-gray-400 font-bold hover:underline cursor-pointer">Retour</button>
            </p>
          </>
        )}

        {/* ===== FORGOT (email) ===== */}
        {mode === 'forgot' && (
          <>
            <p className="text-xs text-gray-500 mb-4 leading-relaxed">Entre ton email, on t'envoie un code à 6 chiffres.</p>
            <Field label="Email">
              <input type="email" className={inputCls} placeholder="email@exemple.com" value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && submitForgot()} />
            </Field>
            <button onClick={submitForgot} disabled={loading} className="w-full mt-6 bg-orange-500 hover:bg-orange-600 disabled:opacity-60 text-white py-3.5 rounded-2xl text-sm font-bold transition-all cursor-pointer flex items-center justify-center gap-2">
              {loading ? <Loader2 size={16} className="animate-spin" /> : <Mail size={16} />} Envoyer le code
            </button>
            <p className="text-center text-xs text-gray-400 mt-5">
              <button onClick={() => go('login')} className="text-gray-400 font-bold hover:underline cursor-pointer">Retour à la connexion</button>
            </p>
          </>
        )}

        {/* ===== RESET STEP 1: code ===== */}
        {mode === 'reset-code' && (
          <>
            <p className="text-xs text-gray-500 mb-4 leading-relaxed">Entre le code à 6 chiffres reçu à <b className="text-gray-700">{form.email}</b>.</p>
            <input className={codeCls} placeholder="______" maxLength={6} value={resetCode}
              onChange={(e) => setResetCode(e.target.value.replace(/\D/g, ''))} onKeyDown={(e) => e.key === 'Enter' && submitResetCode()} />
            <button onClick={submitResetCode} disabled={loading} className="w-full mt-6 bg-orange-500 hover:bg-orange-600 disabled:opacity-60 text-white py-3.5 rounded-2xl text-sm font-bold transition-all cursor-pointer flex items-center justify-center gap-2">
              {loading ? <Loader2 size={16} className="animate-spin" /> : <ArrowRight size={16} />} Continuer
            </button>
            <p className="text-center text-xs text-gray-400 mt-5">
              <button onClick={() => resend('reset')} className="text-orange-500 font-bold hover:underline cursor-pointer">Renvoyer le code</button>
              <span className="mx-2 text-gray-200">|</span>
              <button onClick={() => go('login')} className="text-gray-400 font-bold hover:underline cursor-pointer">Retour</button>
            </p>
          </>
        )}

        {/* ===== RESET STEP 2: nouveau mot de passe ===== */}
        {mode === 'reset-password' && (
          <>
            <p className="text-xs text-gray-500 mb-4 leading-relaxed">Choisis ton nouveau mot de passe (8 caractères minimum).</p>
            <div className="space-y-3">
              <Field label="Nouveau mot de passe">
                <input type="password" className={inputCls} placeholder="Au moins 8 caractères" value={newPass.password}
                  onChange={(e) => setNewPass({ ...newPass, password: e.target.value })} />
              </Field>
              <Field label="Confirmer le mot de passe">
                <input type="password" className={inputCls} placeholder="••••••••" value={newPass.confirm}
                  onChange={(e) => setNewPass({ ...newPass, confirm: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && submitNewPassword()} />
              </Field>
            </div>
            <button onClick={submitNewPassword} disabled={loading} className="w-full mt-6 bg-orange-500 hover:bg-orange-600 disabled:opacity-60 text-white py-3.5 rounded-2xl text-sm font-bold transition-all cursor-pointer flex items-center justify-center gap-2">
              {loading ? <Loader2 size={16} className="animate-spin" /> : <KeyRound size={16} />} Réinitialiser
            </button>
            <p className="text-center text-xs text-gray-400 mt-5">
              <button onClick={() => go('login')} className="text-gray-400 font-bold hover:underline cursor-pointer">Retour à la connexion</button>
            </p>
          </>
        )}
      </div>
    </div>
  );
}

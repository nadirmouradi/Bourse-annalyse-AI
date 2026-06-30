// src/components/TechnicalCard.jsx
/* eslint-disable react/prop-types */
import { useState } from 'react';
import { apiFetch } from '../api';
import { BarChart2, Loader2, TrendingUp, TrendingDown, Minus } from 'lucide-react';

const sigColor = { HAUSSIER: 'text-emerald-500', BAISSIER: 'text-red-500', NEUTRE: 'text-gray-400', SURACHAT: 'text-amber-500', SURVENTE: 'text-blue-500', ACHAT: 'text-emerald-600', VENTE: 'text-red-600' };
const sigBg = { HAUSSIER: 'bg-emerald-50', BAISSIER: 'bg-red-50', NEUTRE: 'bg-gray-50', SURACHAT: 'bg-amber-50', SURVENTE: 'bg-blue-50', ACHAT: 'bg-emerald-50', VENTE: 'bg-red-50' };
const SigIcon = ({ s }) => s?.includes('HAUSS') || s === 'ACHAT' ? <TrendingUp size={14} /> : s?.includes('BAISS') || s === 'VENTE' ? <TrendingDown size={14} /> : <Minus size={14} />;

export default function TechnicalCard({ history }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const run = async () => {
    setError(''); setLoading(true);
    try {
      const res = await apiFetch('/api/technical', {
        method: 'POST', body: JSON.stringify({ history }),
      });
      setData(res);
    } catch (e) { setError(e.message); }
    setLoading(false);
  };

  if (!data) {
    return (
      <div className="bg-white rounded-2xl border border-gray-100 p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BarChart2 size={16} className="text-blue-500" />
            <h3 className="text-sm font-bold text-gray-800">Analyse Technique</h3>
            <span className="text-[10px] bg-blue-50 text-blue-500 font-bold px-2 py-0.5 rounded-full">RSI · MACD · MM · Bollinger</span>
          </div>
          <button onClick={run} disabled={loading}
            className="text-xs font-bold bg-blue-500 hover:bg-blue-600 disabled:opacity-50 text-white px-4 py-2 rounded-xl transition-all cursor-pointer flex items-center gap-1.5">
            {loading ? <Loader2 size={12} className="animate-spin" /> : <BarChart2 size={12} />} Calculer
          </button>
        </div>
        {error && <p className="mt-3 text-xs text-red-500 font-bold">{error}</p>}
      </div>
    );
  }

  const { indicators: ind, signals, overall_signal, score, score_max } = data;
  const pct = ((score + score_max) / (2 * score_max)) * 100; // normalize to 0-100 for bar

  return (
    <div className="bg-white rounded-2xl border border-gray-100 p-5 space-y-4">
      {/* Header + Overall */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <BarChart2 size={16} className="text-blue-500" />
          <h3 className="text-sm font-bold text-gray-800">Analyse Technique</h3>
        </div>
        <div className={`flex items-center gap-1.5 text-sm font-black ${sigColor[overall_signal] || 'text-gray-500'}`}>
          <SigIcon s={overall_signal} />
          {overall_signal}
          <span className="text-[10px] font-medium text-gray-400 ml-1">({score}/{score_max})</span>
        </div>
      </div>

      {/* Score bar */}
      <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
        <div className="h-full rounded-full transition-all"
          style={{ width: `${pct}%`, background: pct > 65 ? '#10b981' : pct < 35 ? '#ef4444' : '#f59e0b' }} />
      </div>

      {/* Indicators grid */}
      <div className="grid grid-cols-2 gap-2.5 text-xs">
        <div className="bg-gray-50 rounded-xl p-3">
          <p className="text-gray-400 font-semibold mb-1">RSI (14)</p>
          <p className="text-lg font-black text-gray-800">{ind.rsi ?? '—'}</p>
          <p className="text-[10px] text-gray-400">{ind.rsi > 70 ? 'Surachat' : ind.rsi < 30 ? 'Survente' : 'Zone neutre'}</p>
        </div>
        <div className="bg-gray-50 rounded-xl p-3">
          <p className="text-gray-400 font-semibold mb-1">MACD</p>
          <p className={`text-lg font-black ${ind.macd?.histogram > 0 ? 'text-emerald-600' : 'text-red-500'}`}>
            {ind.macd?.histogram ?? '—'}
          </p>
          <p className="text-[10px] text-gray-400">Signal: {ind.macd?.signal ?? '—'}</p>
        </div>
        <div className="bg-gray-50 rounded-xl p-3">
          <p className="text-gray-400 font-semibold mb-1">Moyennes Mobiles</p>
          <p className="text-sm font-bold text-gray-700">MM20: {ind.sma_20 ?? '—'}</p>
          <p className="text-sm font-bold text-gray-700">MM50: {ind.sma_50 ?? '—'}</p>
        </div>
        <div className="bg-gray-50 rounded-xl p-3">
          <p className="text-gray-400 font-semibold mb-1">Bollinger</p>
          <p className="text-[11px] font-bold text-gray-600">↑ {ind.bollinger?.upper ?? '—'}</p>
          <p className="text-[11px] font-bold text-orange-500">● {ind.bollinger?.current ?? '—'}</p>
          <p className="text-[11px] font-bold text-gray-600">↓ {ind.bollinger?.lower ?? '—'}</p>
        </div>
      </div>

      {/* Signals detail */}
      <div className="space-y-1.5">
        {signals.map((s, i) => (
          <div key={i} className={`flex items-start gap-2 rounded-xl px-3 py-2 ${sigBg[s.signal] || 'bg-gray-50'}`}>
            <span className={`text-xs font-black mt-0.5 ${sigColor[s.signal] || ''}`}><SigIcon s={s.signal} /></span>
            <div>
              <span className="text-[11px] font-bold text-gray-700">{s.indicator}</span>
              <p className="text-[10px] text-gray-500">{s.detail}</p>
            </div>
          </div>
        ))}
      </div>

      <button onClick={run} className="text-[10px] text-gray-400 hover:text-blue-500 font-semibold cursor-pointer transition-colors">
        ↻ Recalculer
      </button>
    </div>
  );
}

// src/components/PredictionCard.jsx
/* eslint-disable react/prop-types */
import { useState } from 'react';
import { apiFetch } from '../api';
import { Loader2, TrendingUp, TrendingDown, Minus, Cpu } from 'lucide-react';

export default function PredictionCard({ history }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [days, setDays] = useState(7);

  const run = async () => {
    setError(''); setLoading(true);
    try {
      const res = await apiFetch('/api/predict', {
        method: 'POST', body: JSON.stringify({ history, days }),
      });
      setData(res);
    } catch (e) { setError(e.message); }
    setLoading(false);
  };

  const trendColor = { HAUSSIER: 'text-emerald-600', BAISSIER: 'text-red-500', STABLE: 'text-amber-500', INCONNU: 'text-gray-400' };
  const trendBg = { HAUSSIER: 'bg-emerald-50', BAISSIER: 'bg-red-50', STABLE: 'bg-amber-50', INCONNU: 'bg-gray-50' };
  const TrendIcon = ({ t }) => t === 'HAUSSIER' ? <TrendingUp size={16} /> : t === 'BAISSIER' ? <TrendingDown size={16} /> : <Minus size={16} />;

  if (!data) {
    return (
      <div className="bg-white rounded-2xl border border-gray-100 p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Cpu size={16} className="text-violet-500" />
            <h3 className="text-sm font-bold text-gray-800">Prédiction ML</h3>
            <span className="text-[10px] bg-violet-50 text-violet-500 font-bold px-2 py-0.5 rounded-full">Multi-modèle</span>
          </div>
          <div className="flex items-center gap-2">
            <select value={days} onChange={(e) => setDays(+e.target.value)}
              className="text-xs border border-gray-200 rounded-lg px-2 py-1.5 bg-white text-gray-700 outline-none">
              <option value={7}>7 jours</option>
              <option value={14}>14 jours</option>
              <option value={30}>30 jours</option>
            </select>
            <button onClick={run} disabled={loading}
              className="text-xs font-bold bg-violet-500 hover:bg-violet-600 disabled:opacity-50 text-white px-4 py-2 rounded-xl transition-all cursor-pointer flex items-center gap-1.5">
              {loading ? <Loader2 size={12} className="animate-spin" /> : <Cpu size={12} />} Prédire
            </button>
          </div>
        </div>
        {error && <p className="mt-3 text-xs text-red-500 font-bold">{error}</p>}
      </div>
    );
  }

  const best = data.best_model;

  return (
    <div className="bg-white rounded-2xl border border-gray-100 p-5 space-y-4">
      {/* Header + Trend */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Cpu size={16} className="text-violet-500" />
          <h3 className="text-sm font-bold text-gray-800">Prédiction ML</h3>
        </div>
        <div className={`flex items-center gap-1.5 text-sm font-black ${trendColor[data.trend]}`}>
          <TrendIcon t={data.trend} />
          {data.trend}
          <span className="text-[10px] font-medium text-gray-400 ml-1">({data.variation_pct > 0 ? '+' : ''}{data.variation_pct}%)</span>
        </div>
      </div>

      {/* Price prediction */}
      <div className={`rounded-xl p-4 ${trendBg[data.trend]}`}>
        <div className="flex items-end justify-between">
          <div>
            <p className="text-[10px] font-bold text-gray-400 uppercase">Prix actuel</p>
            <p className="text-xl font-black text-gray-800">{data.current_price} MAD</p>
          </div>
          <div className="text-right">
            <p className="text-[10px] font-bold text-gray-400 uppercase">Prédit ({data.days_ahead}j)</p>
            <p className={`text-xl font-black ${trendColor[data.trend]}`}>{data.predicted_price} MAD</p>
          </div>
        </div>
      </div>

      {/* Forecast mini chart (simple bar representation) */}
      {data.forecast?.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-[10px] font-bold text-gray-400 uppercase">Prévision jour par jour</p>
          <div className="flex items-end gap-1 h-16">
            {data.forecast.map((v, i) => {
              const min = Math.min(...data.forecast, data.current_price);
              const max = Math.max(...data.forecast, data.current_price);
              const range = max - min || 1;
              const h = 20 + ((v - min) / range) * 80;
              const isUp = v >= data.current_price;
              return (
                <div key={i} className="flex-1 flex flex-col items-center gap-0.5">
                  <span className="text-[8px] text-gray-400 font-bold">{v}</span>
                  <div className={`w-full rounded-t-md transition-all ${isUp ? 'bg-emerald-400' : 'bg-red-400'}`}
                    style={{ height: `${h}%` }} />
                  <span className="text-[8px] text-gray-300">J{i + 1}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Model comparison */}
      <div className="space-y-1.5">
        <p className="text-[10px] font-bold text-gray-400 uppercase">Comparaison des modèles</p>
        {Object.entries(data.models).map(([name, m]) => (
          <div key={name} className={`flex items-center justify-between rounded-xl px-3 py-2 text-xs
            ${name === best ? 'bg-violet-50 border border-violet-200' : 'bg-gray-50'}`}>
            <div className="flex items-center gap-2">
              {name === best && <span className="text-[8px] bg-violet-500 text-white font-bold px-1.5 py-0.5 rounded-full">BEST</span>}
              <span className={`font-bold ${name === best ? 'text-violet-700' : 'text-gray-600'}`}>{name}</span>
            </div>
            <div className="flex items-center gap-3 text-gray-400">
              <span>RMSE: <b className="text-gray-600">{m.rmse}</b></span>
              <span>MAE: <b className="text-gray-600">{m.mae}</b></span>
            </div>
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between">
        <p className="text-[10px] text-gray-300">{data.data_points_used} points de données utilisés</p>
        <button onClick={run} className="text-[10px] text-gray-400 hover:text-violet-500 font-semibold cursor-pointer transition-colors">
          ↻ Recalculer
        </button>
      </div>
    </div>
  );
}

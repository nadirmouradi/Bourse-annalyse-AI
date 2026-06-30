// src/components/Portfolio.jsx
/* eslint-disable react/prop-types */
import { useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { apiFetch } from '../api';
import { toast } from '../notifications';
import { useSettings, convertPrice, currencySymbol } from '../settings';
import {
  PieChart, TrendingUp, Shield, Zap,
  Loader2, X, DollarSign, BarChart2, Info,
  Target, ArrowRight, Save, Trash2, CheckCircle
} from 'lucide-react';

const COLORS = ['#f97316', '#3b82f6', '#10b981', '#8b5cf6', '#ec4899', '#14b8a6', '#f59e0b', '#6366f1', '#ef4444', '#06b6d4', '#84cc16', '#a855f7'];

export default function Portfolio({ token, stocks = [], portfolioStocks = [], setPortfolioStocks, savedPortfolios = [], onSave }) {
  const settings = useSettings();
  const sym = currencySymbol(settings.currency);
  const fmt = (n) => n != null ? convertPrice(n, settings.currency).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '—';

  const [amount, setAmount] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);

  const removeStock = (ticker) => {
    const updated = portfolioStocks.filter(t => t !== ticker);
    setPortfolioStocks(updated);
    setResult(null);
  };

  const optimize = async () => {
    if (portfolioStocks.length < 2) {
      toast("Ajoutez au moins 2 actions depuis l'onglet Étude d'Action", 'error');
      return;
    }
    const amt = parseFloat(amount);
    if (!amt || amt <= 0) {
      toast("Entrez un montant valide", 'error');
      return;
    }
    setLoading(true);
    try {
      const data = await apiFetch('/api/optimize-portfolio', {
        method: 'POST',
        body: JSON.stringify({ tickers: portfolioStocks, amount: amt }),
      });
      setResult(data);
      toast('Optimisation Markowitz terminée !', 'success');
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = () => {
    if (!result) return;
    const data = {
      savedAt: new Date().toISOString(),
      result,
      amount: parseFloat(amount),
      tickers: portfolioStocks.slice(),
    };
    onSave(data);
    toast("Portefeuille sauvegardé ! Consultez l'onglet Suivi Portefeuille.", 'success');
  };

  const handleCancel = () => {
    setResult(null);
    toast('Résultat annulé', 'info');
  };

  // Chart data for recharts
  const chartData = result?.optimal?.allocation?.map((a, i) => ({
    name: a.ticker,
    weight: a.weight,
    fill: COLORS[i % COLORS.length],
  })) || [];

  // Sharpe interpretation
  const sharpeLabel = (s) => {
    if (s >= 2) return { text: 'Excellent', cls: 'text-emerald-600 bg-emerald-50' };
    if (s >= 1) return { text: 'Bon', cls: 'text-emerald-600 bg-emerald-50' };
    if (s >= 0.5) return { text: 'Acceptable', cls: 'text-amber-600 bg-amber-50' };
    if (s >= 0) return { text: 'Faible', cls: 'text-amber-600 bg-amber-50' };
    return { text: 'Négatif', cls: 'text-red-600 bg-red-50' };
  };

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <div>
        <h2 className="text-xl font-black text-gray-900 tracking-tight flex items-center gap-2">
          <PieChart size={20} className="text-orange-500" />
          Optimisation de Portefeuille
        </h2>
        <p className="text-xs text-gray-400 mt-1">Théorie de Markowitz — Allocation optimale Mean-Variance</p>
      </div>

      {/* SELECTION + AMOUNT */}
      <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-2 block">
              Actions sélectionnées ({portfolioStocks.length})
            </label>
            {portfolioStocks.length > 0 ? (
              <div className="flex flex-wrap gap-2 mb-3">
                {portfolioStocks.map((ticker, i) => (
                  <span key={ticker} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl text-xs font-bold text-white shadow-sm" style={{ backgroundColor: COLORS[i % COLORS.length] }}>
                    {ticker}
                    <button onClick={() => removeStock(ticker)} className="ml-1 hover:opacity-70 cursor-pointer"><X size={12} /></button>
                  </span>
                ))}
              </div>
            ) : (
              <div className="bg-amber-50 border border-amber-100 rounded-2xl p-4 flex items-center gap-3">
                <ArrowRight size={16} className="text-amber-500 flex-shrink-0" />
                <p className="text-xs text-amber-700">
                  Allez dans <strong>Étude d'Action</strong>, analysez une action, puis cliquez sur <strong>"+ Portefeuille"</strong>.
                </p>
              </div>
            )}
            {portfolioStocks.length === 1 && (
              <p className="text-[10px] text-amber-500 mt-2 flex items-center gap-1">
                <Info size={10} /> Ajoutez au moins 1 action de plus pour lancer l'optimisation
              </p>
            )}
          </div>
          <div className="flex flex-col justify-between">
            <div>
              <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-2 block">
                Montant à investir ({sym})
              </label>
              <div className="relative">
                <DollarSign size={14} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300" />
                <input type="number" value={amount} onChange={(e) => { setAmount(e.target.value); setResult(null); }} placeholder="Ex: 100 000" className="w-full border border-gray-200 rounded-2xl pl-10 pr-4 py-3 text-sm text-gray-800 bg-white" />
              </div>
            </div>
            <button onClick={optimize} disabled={loading || portfolioStocks.length < 2} className="mt-4 w-full bg-gray-900 text-white py-3.5 rounded-2xl text-sm font-bold hover:bg-gray-700 transition-all disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer">
              {loading ? <Loader2 size={16} className="animate-spin" /> : <Target size={16} />}
              {loading ? 'Optimisation en cours...' : 'Optimiser (Markowitz)'}
            </button>
          </div>
        </div>
      </div>

      {/* ═══ RESULTS ═══ */}
      {result && (
        <>
          {/* KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Rendement attendu', value: `${result.optimal.expected_return > 0 ? '+' : ''}${result.optimal.expected_return}%`, sub: 'annualisé', icon: TrendingUp, color: result.optimal.expected_return >= 0 ? 'text-green-500' : 'text-red-500', bg: result.optimal.expected_return >= 0 ? 'bg-green-50' : 'bg-red-50' },
              { label: 'Volatilité', value: `${result.optimal.volatility}%`, sub: 'risque annuel', icon: BarChart2, color: 'text-amber-500', bg: 'bg-amber-50' },
              { label: 'Ratio de Sharpe', value: result.optimal.sharpe_ratio.toFixed(3), sub: `taux sans risque: ${result.risk_free_rate}%`, icon: Zap, color: result.optimal.sharpe_ratio > 1 ? 'text-green-500' : result.optimal.sharpe_ratio > 0 ? 'text-amber-500' : 'text-red-500', bg: result.optimal.sharpe_ratio > 1 ? 'bg-green-50' : 'bg-amber-50' },
              { label: 'Montant investi', value: fmt(result.investment_amount), sub: `${result.optimal.allocation.length} actions`, icon: DollarSign, color: 'text-blue-500', bg: 'bg-blue-50' },
            ].map((kpi, i) => (
              <div key={i} className="bg-white rounded-3xl border border-gray-100 shadow-sm p-5">
                <div className={`w-8 h-8 ${kpi.bg} rounded-xl flex items-center justify-center mb-3`}>
                  <kpi.icon size={15} className={kpi.color} />
                </div>
                <p className={`text-2xl font-black tracking-tight ${kpi.color}`}>{kpi.value}</p>
                <p className="text-[10px] text-gray-400 mt-1 font-medium">{kpi.label}</p>
                <p className="text-[9px] text-gray-300">{kpi.sub}</p>
              </div>
            ))}
          </div>

          {/* ─── Allocation Bar Chart (recharts) ─── */}
          <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-6">
            <h3 className="text-sm font-black text-gray-800 mb-5 flex items-center gap-2">
              <PieChart size={15} className="text-orange-500" /> Allocation Optimale
            </h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 16, bottom: 8, left: 0 }}>
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#9ca3af', fontWeight: 600 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#9ca3af' }} axisLine={false} tickLine={false} unit="%" />
                  <Tooltip
                    contentStyle={{ borderRadius: 12, border: '1px solid #f3f4f6', fontSize: 12, boxShadow: '0 4px 12px rgba(0,0,0,.08)' }}
                    formatter={(v) => [`${v}%`, 'Poids']}
                    cursor={{ fill: 'rgba(249,115,22,0.06)' }}
                  />
                  <Bar dataKey="weight" radius={[8, 8, 0, 0]} barSize={48}>
                    {chartData.map((entry, i) => (
                      <Cell key={i} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Allocation table */}
            <table className="w-full text-sm mt-4">
              <thead>
                <tr className="border-b border-gray-100">
                  <th className="text-left py-3 text-[10px] font-bold text-gray-400 uppercase">Action</th>
                  <th className="text-right py-3 text-[10px] font-bold text-gray-400 uppercase">Poids</th>
                  <th className="text-right py-3 text-[10px] font-bold text-gray-400 uppercase">Montant ({sym})</th>
                  <th className="text-right py-3 text-[10px] font-bold text-gray-400 uppercase">Nb. Actions</th>
                  <th className="text-right py-3 text-[10px] font-bold text-gray-400 uppercase">Prix ({sym})</th>
                </tr>
              </thead>
              <tbody>
                {result.optimal.allocation.map((a, i) => (
                  <tr key={a.ticker} className="border-b border-gray-50 hover:bg-gray-50/50">
                    <td className="py-3 flex items-center gap-3">
                      <div className="w-3 h-3 rounded-full" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                      <span className="font-bold text-gray-800">{a.ticker}</span>
                    </td>
                    <td className="py-3 text-right"><span className="bg-gray-100 px-2 py-1 rounded-lg text-xs font-bold text-gray-700">{a.weight}%</span></td>
                    <td className="py-3 text-right font-bold text-gray-800">{fmt(a.amount)}</td>
                    <td className="py-3 text-right text-gray-600">{a.shares} titres</td>
                    <td className="py-3 text-right text-gray-400">{fmt(a.last_price)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* ─── Detailed Investment Result ─── */}
          <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-6">
            <h3 className="text-sm font-black text-gray-800 mb-4 flex items-center gap-2">
              <DollarSign size={15} className="text-blue-500" /> Résultat d'investissement détaillé
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-gray-50 rounded-2xl p-5">
                <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider mb-1">Capital investi</p>
                <p className="text-xl font-black text-gray-900">{fmt(result.investment_amount)}</p>
                <p className="text-[10px] text-gray-400 mt-1">Réparti sur {result.optimal.allocation.length} action(s)</p>
              </div>
              <div className={`rounded-2xl p-5 ${result.optimal.expected_return >= 0 ? 'bg-emerald-50' : 'bg-red-50'}`}>
                <p className="text-[10px] text-gray-500 font-bold uppercase tracking-wider mb-1">Rendement attendu (1 an)</p>
                <p className={`text-xl font-black ${result.optimal.expected_return >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                  {result.optimal.expected_return > 0 ? '+' : ''}{fmt(result.investment_amount * result.optimal.expected_return / 100)}
                </p>
                <p className="text-[10px] text-gray-500 mt-1">{result.optimal.expected_return > 0 ? '+' : ''}{result.optimal.expected_return}% annualisé</p>
              </div>
              <div className="bg-amber-50 rounded-2xl p-5">
                <p className="text-[10px] text-gray-500 font-bold uppercase tracking-wider mb-1">Risque (volatilité)</p>
                <p className="text-xl font-black text-amber-600">±{fmt(result.investment_amount * result.optimal.volatility / 100)}</p>
                <p className="text-[10px] text-gray-500 mt-1">{result.optimal.volatility}% écart-type annuel</p>
              </div>
            </div>
          </div>

          {/* ─── Individual Stock Analysis ─── */}
          <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-6">
            <h3 className="text-sm font-black text-gray-800 mb-4 flex items-center gap-2">
              <Shield size={15} className="text-purple-500" /> Analyse par action
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {result.individual_stats.map((s, i) => {
                const sh = sharpeLabel(s.sharpe);
                return (
                  <div key={s.ticker} className="border border-gray-100 rounded-2xl p-4 hover:shadow-sm transition-shadow">
                    <div className="flex items-center gap-3 mb-3">
                      <div className="w-8 h-8 rounded-xl flex items-center justify-center text-white text-xs font-black" style={{ backgroundColor: COLORS[i % COLORS.length] }}>
                        {s.ticker.substring(0, 2)}
                      </div>
                      <div className="flex-1">
                        <p className="text-sm font-black text-gray-800">{s.ticker}</p>
                        <p className="text-[10px] text-gray-400">Dernier prix: {fmt(s.last_price)}</p>
                      </div>
                      <span className={`text-[10px] font-bold px-2 py-1 rounded-lg ${sh.cls}`}>{sh.text}</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <div className="text-center bg-gray-50 rounded-xl py-2">
                        <p className={`text-sm font-black ${s.annual_return >= 0 ? 'text-emerald-500' : 'text-red-500'}`}>
                          {s.annual_return > 0 ? '+' : ''}{s.annual_return}%
                        </p>
                        <p className="text-[9px] text-gray-400 font-semibold">Rendement</p>
                      </div>
                      <div className="text-center bg-gray-50 rounded-xl py-2">
                        <p className="text-sm font-black text-amber-500">{s.annual_volatility}%</p>
                        <p className="text-[9px] text-gray-400 font-semibold">Volatilité</p>
                      </div>
                      <div className="text-center bg-gray-50 rounded-xl py-2">
                        <p className={`text-sm font-black ${s.sharpe >= 0 ? 'text-blue-500' : 'text-red-500'}`}>{s.sharpe}</p>
                        <p className="text-[9px] text-gray-400 font-semibold">Sharpe</p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* ─── Efficient Frontier ─── */}
          {result.frontier && result.frontier.length > 0 && (
            <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-6">
              <h3 className="text-sm font-black text-gray-800 mb-4 flex items-center gap-2">
                <TrendingUp size={15} className="text-blue-500" /> Frontière Efficiente
              </h3>
              <div className="relative h-48">
                {(() => {
                  const minV = Math.min(...result.frontier.map(f => f.volatility));
                  const maxV = Math.max(...result.frontier.map(f => f.volatility));
                  const minR = Math.min(...result.frontier.map(f => f.return));
                  const maxR = Math.max(...result.frontier.map(f => f.return));
                  const rV = maxV - minV || 1, rR = maxR - minR || 1;
                  return (
                    <>
                      <div className="absolute bottom-0 left-0 right-0 text-center text-[9px] text-gray-400">Volatilité (risque) →</div>
                      <div className="absolute top-0 left-1 text-[9px] text-gray-400">↑ Rendement</div>
                      {result.frontier.map((pt, i) => (
                        <div key={i} className="absolute w-2 h-2 rounded-full bg-blue-400 opacity-60"
                          style={{ left: `${10 + ((pt.volatility - minV) / rV) * 80}%`, top: `${90 - ((pt.return - minR) / rR) * 80}%` }}
                          title={`Vol: ${pt.volatility}% | Ret: ${pt.return}%`} />
                      ))}
                      <div className="absolute w-4 h-4 rounded-full bg-orange-500 border-2 border-white shadow-lg z-10"
                        style={{ left: `${10 + ((result.optimal.volatility - minV) / rV) * 80}%`, top: `${90 - ((result.optimal.expected_return - minR) / rR) * 80}%`, transform: 'translate(-50%,-50%)' }}
                        title="Portefeuille optimal" />
                      <div className="absolute text-[9px] font-bold text-orange-500 z-10"
                        style={{ left: `${12 + ((result.optimal.volatility - minV) / rV) * 80}%`, top: `${85 - ((result.optimal.expected_return - minR) / rR) * 80}%` }}>
                        Optimal ★
                      </div>
                    </>
                  );
                })()}
              </div>
              <p className="text-[9px] text-gray-400 mt-2 flex items-center gap-1">
                <Info size={10} /> Le point orange = portefeuille à Sharpe maximal
              </p>
            </div>
          )}

          {/* ─── Save / Cancel ─── */}
          <div className="flex items-center gap-3">
            <button onClick={handleSave} className="flex-1 flex items-center justify-center gap-2 bg-emerald-500 hover:bg-emerald-600 text-white py-4 rounded-2xl text-sm font-bold transition-all cursor-pointer shadow-sm">
              <Save size={16} /> Sauvegarder le portefeuille
            </button>
            <button onClick={handleCancel} className="flex items-center justify-center gap-2 bg-white border border-gray-200 hover:border-red-300 hover:bg-red-50 text-gray-600 hover:text-red-600 py-4 px-6 rounded-2xl text-sm font-bold transition-all cursor-pointer">
              <Trash2 size={16} /> Annuler
            </button>
          </div>

          {savedPortfolios.length > 0 && (
            <div className="bg-emerald-50 border border-emerald-100 rounded-2xl p-4 flex items-center gap-3">
              <CheckCircle size={16} className="text-emerald-500 flex-shrink-0" />
              <p className="text-xs text-emerald-700">
                {savedPortfolios.length} portefeuille{savedPortfolios.length > 1 ? 's' : ''} déjà sauvegardé{savedPortfolios.length > 1 ? 's' : ''}. Ce nouveau portefeuille sera ajouté à la liste.
              </p>
            </div>
          )}

          {/* Info */}
          <div className="bg-blue-50 border border-blue-100 rounded-2xl p-4 flex items-start gap-3">
            <Info size={16} className="text-blue-400 flex-shrink-0 mt-0.5" />
            <div className="text-xs text-blue-700 leading-relaxed">
              <p className="font-bold mb-1">À propos de l'optimisation Markowitz</p>
              <p>L'allocation maximise le <strong>ratio de Sharpe</strong> à partir de {result.data_points} jours de cotation. Taux sans risque: {result.risk_free_rate}% (bons du Trésor marocain). Ces résultats ne constituent pas un conseil d'investissement.</p>
            </div>
          </div>
        </>
      )}

      {/* Empty state */}
      {!result && !loading && portfolioStocks.length === 0 && (
        <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-12 text-center">
          <div className="w-16 h-16 bg-orange-50 rounded-3xl flex items-center justify-center mx-auto mb-4">
            <PieChart size={28} className="text-orange-400" />
          </div>
          <h3 className="text-lg font-black text-gray-800 mb-2">Optimisation de Portefeuille</h3>
          <p className="text-sm text-gray-400 max-w-md mx-auto mb-6">
            Pour commencer, allez dans <strong>Étude d'Action</strong>, analysez les actions qui vous intéressent,
            et cliquez sur le bouton vert <strong>"+ Portefeuille"</strong> pour les ajouter ici.
          </p>
          <p className="text-xs text-gray-300">L'algorithme de Markowitz calculera ensuite la distribution optimale pour maximiser le rendement et minimiser le risque.</p>
        </div>
      )}
    </div>
  );
}
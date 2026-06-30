// src/components/PortfolioSuivi.jsx
/* eslint-disable react/prop-types */
import { useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { useSettings, convertPrice, currencySymbol } from '../settings';
import {
  Activity, PieChart, TrendingUp, Shield, Zap,
  DollarSign, BarChart2, Calendar, Trash2, Info, ArrowLeft
} from 'lucide-react';

const COLORS = ['#f97316', '#3b82f6', '#10b981', '#8b5cf6', '#ec4899', '#14b8a6', '#f59e0b', '#6366f1', '#ef4444', '#06b6d4', '#84cc16', '#a855f7'];

// ── Card displayed in the list view ───────────────────────────
function PortfolioCard({ portfolio, onClick, onDelete }) {
  const settings = useSettings();
  const sym = currencySymbol(settings.currency);
  const fmt = (n) =>
    n != null
      ? convertPrice(n, settings.currency).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
      : '—';

  const { result, savedAt, amount, tickers } = portfolio;
  const savedDate = new Date(savedAt);
  const daysSince = Math.floor((Date.now() - savedDate.getTime()) / (1000 * 60 * 60 * 24));

  const maxVisible = 4;
  const visibleTickers = tickers.slice(0, maxVisible);
  const overflow = tickers.length - maxVisible;

  return (
    <div
      onClick={onClick}
      className="bg-white rounded-3xl border border-gray-100 shadow-sm p-5 cursor-pointer hover:shadow-md hover:border-gray-200 transition-all duration-200 relative group"
    >
      {/* Delete button — visible on hover */}
      <button
        onClick={(e) => { e.stopPropagation(); onDelete(); }}
        className="absolute top-4 right-4 w-8 h-8 rounded-xl flex items-center justify-center text-gray-300 hover:text-red-500 hover:bg-red-50 transition-all opacity-0 group-hover:opacity-100 cursor-pointer"
        title="Supprimer ce portefeuille"
      >
        <Trash2 size={14} />
      </button>

      {/* Tickers */}
      <div className="flex flex-wrap gap-1.5 mb-4 pr-10">
        {visibleTickers.map((ticker, i) => (
          <span
            key={ticker}
            className="inline-flex items-center px-2.5 py-1 rounded-xl text-xs font-bold text-white"
            style={{ backgroundColor: COLORS[i % COLORS.length] }}
          >
            {ticker}
          </span>
        ))}
        {overflow > 0 && (
          <span className="inline-flex items-center px-2.5 py-1 rounded-xl text-xs font-bold bg-gray-100 text-gray-500">
            +{overflow}
          </span>
        )}
      </div>

      {/* Date row */}
      <div className="flex items-center gap-2 mb-4">
        <Calendar size={13} className="text-gray-300 flex-shrink-0" />
        <span className="text-xs text-gray-400">
          {savedDate.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' })}
        </span>
        <span className="ml-auto text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-lg flex-shrink-0">
          {daysSince === 0 ? "Aujourd'hui" : daysSince === 1 ? 'Hier' : `J-${daysSince}`}
        </span>
      </div>

      {/* KPI chips */}
      <div className="grid grid-cols-3 gap-2">
        <div className="bg-gray-50 rounded-xl p-2 text-center">
          <p className={`text-sm font-black ${result.optimal.expected_return >= 0 ? 'text-emerald-500' : 'text-red-500'}`}>
            {result.optimal.expected_return > 0 ? '+' : ''}{result.optimal.expected_return}%
          </p>
          <p className="text-[9px] text-gray-400 font-medium mt-0.5">Rendement</p>
        </div>
        <div className="bg-gray-50 rounded-xl p-2 text-center">
          <p className="text-sm font-black text-amber-500">{result.optimal.volatility}%</p>
          <p className="text-[9px] text-gray-400 font-medium mt-0.5">Volatilité</p>
        </div>
        <div className="bg-gray-50 rounded-xl p-2 text-center">
          <p className={`text-sm font-black ${result.optimal.sharpe_ratio >= 1 ? 'text-blue-500' : 'text-amber-500'}`}>
            {result.optimal.sharpe_ratio.toFixed(2)}
          </p>
          <p className="text-[9px] text-gray-400 font-medium mt-0.5">Sharpe</p>
        </div>
      </div>

      {/* Amount */}
      <div className="mt-3 pt-3 border-t border-gray-50 flex items-center justify-between">
        <span className="text-[10px] text-gray-400">Capital investi</span>
        <span className="text-xs font-black text-blue-500">{fmt(amount)} {sym}</span>
      </div>
    </div>
  );
}

// ── Full analysis detail view for a single portfolio ──────────
function PortfolioDetail({ portfolio, onBack, onDelete }) {
  const settings = useSettings();
  const sym = currencySymbol(settings.currency);
  const fmt = (n) =>
    n != null
      ? convertPrice(n, settings.currency).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
      : '—';

  const { result, savedAt, amount, tickers } = portfolio;
  const savedDate = new Date(savedAt);
  const daysSince = Math.floor((Date.now() - savedDate.getTime()) / (1000 * 60 * 60 * 24));

  const chartData = result?.optimal?.allocation?.map((a, i) => ({
    name: a.ticker,
    weight: a.weight,
    fill: COLORS[i % COLORS.length],
  })) || [];

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="w-9 h-9 bg-white border border-gray-200 rounded-2xl flex items-center justify-center text-gray-500 hover:text-gray-800 hover:border-gray-300 transition-all cursor-pointer"
            title="Retour à la liste"
          >
            <ArrowLeft size={16} />
          </button>
          <div>
            <h2 className="text-xl font-black text-gray-900 tracking-tight flex items-center gap-2">
              <Activity size={20} className="text-emerald-500" />
              Analyse du Portefeuille
            </h2>
            <p className="text-xs text-gray-400 mt-0.5">{tickers.join(' · ')}</p>
          </div>
        </div>
        <button
          onClick={onDelete}
          className="flex items-center gap-2 bg-white border border-gray-200 hover:border-red-300 hover:bg-red-50 text-gray-500 hover:text-red-600 px-4 py-2.5 rounded-2xl text-xs font-bold transition-all cursor-pointer"
        >
          <Trash2 size={14} /> Supprimer
        </button>
      </div>

      {/* Last Activity Card */}
      <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-6">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-emerald-50 rounded-2xl flex items-center justify-center">
            <Calendar size={20} className="text-emerald-500" />
          </div>
          <div className="flex-1">
            <p className="text-sm font-black text-gray-900">Dernière optimisation</p>
            <p className="text-xs text-gray-400">
              {savedDate.toLocaleDateString('fr-FR', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
              {' à '}
              {savedDate.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
            </p>
          </div>
          <div className="text-right">
            <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-3 py-1.5 rounded-xl">
              {daysSince === 0 ? "Aujourd'hui" : daysSince === 1 ? 'Hier' : `Il y a ${daysSince} jours`}
            </span>
          </div>
        </div>
      </div>

      {/* Performance KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-5">
          <div className="w-8 h-8 bg-blue-50 rounded-xl flex items-center justify-center mb-3">
            <DollarSign size={15} className="text-blue-500" />
          </div>
          <p className="text-2xl font-black tracking-tight text-blue-500">{fmt(amount)}</p>
          <p className="text-[10px] text-gray-400 mt-1 font-medium">Capital investi</p>
          <p className="text-[9px] text-gray-300">{tickers.length} actions</p>
        </div>

        <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-5">
          <div className={`w-8 h-8 rounded-xl flex items-center justify-center mb-3 ${result.optimal.expected_return >= 0 ? 'bg-green-50' : 'bg-red-50'}`}>
            <TrendingUp size={15} className={result.optimal.expected_return >= 0 ? 'text-green-500' : 'text-red-500'} />
          </div>
          <p className={`text-2xl font-black tracking-tight ${result.optimal.expected_return >= 0 ? 'text-green-500' : 'text-red-500'}`}>
            {result.optimal.expected_return > 0 ? '+' : ''}{result.optimal.expected_return}%
          </p>
          <p className="text-[10px] text-gray-400 mt-1 font-medium">Rendement attendu</p>
          <p className="text-[9px] text-gray-300">{result.optimal.expected_return > 0 ? '+' : ''}{fmt(amount * result.optimal.expected_return / 100)} / an</p>
        </div>

        <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-5">
          <div className="w-8 h-8 bg-amber-50 rounded-xl flex items-center justify-center mb-3">
            <BarChart2 size={15} className="text-amber-500" />
          </div>
          <p className="text-2xl font-black tracking-tight text-amber-500">{result.optimal.volatility}%</p>
          <p className="text-[10px] text-gray-400 mt-1 font-medium">Volatilité</p>
          <p className="text-[9px] text-gray-300">±{fmt(amount * result.optimal.volatility / 100)}</p>
        </div>

        <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-5">
          <div className={`w-8 h-8 rounded-xl flex items-center justify-center mb-3 ${result.optimal.sharpe_ratio > 1 ? 'bg-green-50' : 'bg-amber-50'}`}>
            <Zap size={15} className={result.optimal.sharpe_ratio > 1 ? 'text-green-500' : 'text-amber-500'} />
          </div>
          <p className={`text-2xl font-black tracking-tight ${result.optimal.sharpe_ratio > 1 ? 'text-green-500' : 'text-amber-500'}`}>
            {result.optimal.sharpe_ratio.toFixed(3)}
          </p>
          <p className="text-[10px] text-gray-400 mt-1 font-medium">Ratio de Sharpe</p>
          <p className="text-[9px] text-gray-300">{result.optimal.sharpe_ratio >= 1 ? 'Bon' : result.optimal.sharpe_ratio >= 0.5 ? 'Acceptable' : 'Faible'}</p>
        </div>
      </div>

      {/* Allocation chart + weights */}
      <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-6">
        <h3 className="text-sm font-black text-gray-800 mb-5 flex items-center gap-2">
          <PieChart size={15} className="text-orange-500" /> Allocation sauvegardée
        </h3>
        <div className="h-56">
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

        <div className="mt-4 space-y-2">
          {result.optimal.allocation.map((a, i) => (
            <div key={a.ticker} className="flex items-center gap-3 p-3 rounded-xl bg-gray-50 hover:bg-gray-100 transition-colors">
              <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
              <span className="text-sm font-bold text-gray-800 w-28">{a.ticker}</span>
              <div className="flex-1 h-2 bg-gray-200 rounded-full overflow-hidden">
                <div className="h-full rounded-full" style={{ width: `${a.weight}%`, backgroundColor: COLORS[i % COLORS.length] }} />
              </div>
              <span className="text-xs font-bold text-gray-600 w-12 text-right">{a.weight}%</span>
              <span className="text-xs text-gray-400 w-24 text-right">{fmt(a.amount)}</span>
              <span className="text-[10px] text-gray-400 w-16 text-right">{a.shares} titres</span>
            </div>
          ))}
        </div>
      </div>

      {/* Individual Stats */}
      <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-6">
        <h3 className="text-sm font-black text-gray-800 mb-4 flex items-center gap-2">
          <Shield size={15} className="text-purple-500" /> Performance par action
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {result.individual_stats.map((s, i) => (
            <div key={s.ticker} className="border border-gray-100 rounded-2xl p-4">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-8 h-8 rounded-xl flex items-center justify-center text-white text-xs font-black" style={{ backgroundColor: COLORS[i % COLORS.length] }}>
                  {s.ticker.substring(0, 2)}
                </div>
                <div>
                  <p className="text-sm font-black text-gray-800">{s.ticker}</p>
                  <p className="text-[10px] text-gray-400">Dernier prix: {fmt(s.last_price)}</p>
                </div>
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
          ))}
        </div>
      </div>

      {/* Info */}
      <div className="bg-blue-50 border border-blue-100 rounded-2xl p-4 flex items-start gap-3">
        <Info size={16} className="text-blue-400 flex-shrink-0 mt-0.5" />
        <div className="text-xs text-blue-700 leading-relaxed">
          <p className="font-bold mb-1">Note importante</p>
          <p>Ce suivi est basé sur les données historiques au moment de l'optimisation ({result.data_points} jours). Les performances passées ne garantissent pas les résultats futurs. Relancez une optimisation régulièrement pour ajuster l'allocation.</p>
        </div>
      </div>
    </div>
  );
}

// ── Main export: list or detail ────────────────────────────────
export default function PortfolioSuivi({ savedPortfolios, onDelete }) {
  const [selectedId, setSelectedId] = useState(null);

  const selected = savedPortfolios.find(p => p.id === selectedId);

  if (selected) {
    return (
      <PortfolioDetail
        portfolio={selected}
        onBack={() => setSelectedId(null)}
        onDelete={() => { onDelete(selected.id); setSelectedId(null); }}
      />
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header */}
      <div>
        <h2 className="text-xl font-black text-gray-900 tracking-tight flex items-center gap-2">
          <Activity size={20} className="text-emerald-500" />
          Suivi de Portefeuille
        </h2>
        <p className="text-xs text-gray-400 mt-1">
          {savedPortfolios.length} portefeuille{savedPortfolios.length > 1 ? 's' : ''} sauvegardé{savedPortfolios.length > 1 ? 's' : ''}
        </p>
      </div>

      {/* Cards grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {savedPortfolios.map((p) => (
          <PortfolioCard
            key={p.id}
            portfolio={p}
            onClick={() => setSelectedId(p.id)}
            onDelete={() => onDelete(p.id)}
          />
        ))}
      </div>
    </div>
  );
}

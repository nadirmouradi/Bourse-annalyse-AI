import { useState, useEffect, useCallback } from 'react';
import Sidebar from './components/Sidebar';
import Auth from './components/Auth';
import TechnicalCard from './components/TechnicalCard';
import PredictionCard from './components/PredictionCard';
import Portfolio from './components/Portfolio';
import PortfolioSuivi from './components/PortfolioSuivi';
import ProfileModal from './components/ProfileModal';
import NotificationBell from './components/NotificationBell';
import NotificationOverlay from './components/NotificationOverlay';
import SettingsMenu from './components/SettingsMenu';
import { toast, showConfirm } from './notifications';
import { apiFetch, getToken, getUser, clearAuth } from './api';
import { useSettings, formatPrice, currencySymbol, t } from './settings';
import {
  Search, ChevronLeft, ChevronRight, Settings, Bell, User,
  BarChart2, Plus, Trash2, TrendingUp, TrendingDown, Wallet, PieChart,
  RefreshCw, Calendar, ArrowUpRight, ArrowDownRight,
  LogIn, LogOut, Lock, Star, Download
} from 'lucide-react';
import * as XLSX from 'xlsx';

// ─── Reusable Card ────────────────────────────────────────────────────────────
const Card = ({ children, className = '' }) => (
  <div className={`bg-white rounded-3xl border border-gray-100 shadow-sm ${className}`}>
    {children}
  </div>
);

// ─── Stat Card ────────────────────────────────────────────────────────────────
const StatCard = ({ label, value, sub, icon: Icon, accent = '#f97316', trend, trendVal }) => (
  <Card className="p-5 hover:shadow-md transition-shadow">
    <div className="flex items-start justify-between mb-4">
      <div
        className="w-10 h-10 rounded-2xl flex items-center justify-center"
        style={{ backgroundColor: accent + '18' }}
      >
        <Icon size={18} style={{ color: accent }} />
      </div>
      {trend !== undefined && (
        <span
          className={`flex items-center gap-1 text-xs font-bold px-2 py-1 rounded-xl ${trend >= 0 ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-red-500'
            }`}
        >
          {trend >= 0 ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
          {Math.abs(trendVal ?? trend).toFixed(2)}%
        </span>
      )}
    </div>
    <p className="text-2xl font-black text-gray-900 tracking-tight">{value}</p>
    <p className="text-xs text-gray-400 mt-1 font-medium">{label}</p>
    {sub && <p className="text-[10px] text-gray-300 mt-0.5">{sub}</p>}
  </Card>
);

// ─── Section Header ───────────────────────────────────────────────────────────
const SectionHeader = ({ title, badge, action }) => (
  <div className="flex items-center justify-between mb-5">
    <div className="flex items-center gap-3">
      <h2 className="text-base font-black text-gray-900">{title}</h2>
      {badge && (
        <span className="text-[10px] font-bold bg-gray-100 text-gray-400 px-2.5 py-1 rounded-full uppercase tracking-wide">
          {badge}
        </span>
      )}
    </div>
    {action}
  </div>
);

export default function App() {
  const settings = useSettings();
  const sym = currencySymbol(settings.currency);
  const fmtCur = (n) => n != null ? formatPrice(n, settings.currency) : '—';
  const [activeTab, setActiveTab] = useState('etude');
  const [stocks, setStocks] = useState([]);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({ isin: '', start: '', end: '' });
  const [currentPage, setCurrentPage] = useState(1);
  const rowsPerPage = 8;
  const [analysis, setAnalysis] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [marketData, setMarketData] = useState(null);
  const [dashboardLoading, setDashboardLoading] = useState(false);

  // Auth state
  const [token, setToken] = useState(() => getToken());
  const [currentUser, setCurrentUser] = useState(() => getUser());
  const [showAuth, setShowAuth] = useState(false);
  const [showProfile, setShowProfile] = useState(false);

  const [portfolioStocks, setPortfolioStocks] = useState([]);
  const [savedPortfolios, setSavedPortfolios] = useState([]);

  // Load / clear portfolio data whenever the logged-in user changes
  useEffect(() => {
    if (currentUser?.id) {
      try { setPortfolioStocks(JSON.parse(localStorage.getItem(`portfolio_stocks_${currentUser.id}`)) || []); }
      catch { setPortfolioStocks([]); }
      try {
        const arr = JSON.parse(localStorage.getItem(`saved_portfolios_${currentUser.id}`));
        if (Array.isArray(arr)) {
          setSavedPortfolios(arr);
        } else {
          // migrate old single-portfolio format
          const old = JSON.parse(localStorage.getItem(`saved_portfolio_${currentUser.id}`));
          if (old) {
            const migrated = [{ ...old, id: String(Date.now()) }];
            setSavedPortfolios(migrated);
            localStorage.setItem(`saved_portfolios_${currentUser.id}`, JSON.stringify(migrated));
          } else {
            setSavedPortfolios([]);
          }
        }
      } catch { setSavedPortfolios([]); }
    } else {
      setPortfolioStocks([]);
      setSavedPortfolios([]);
    }
  }, [currentUser?.id]);

  const addToPortfolio = (isin) => {
    if (!currentUser) return;
    const stock = stocks.find(s => s.ISIN === isin);
    if (!stock) return;
    const ticker = stock.ticker || stock.name;
    if (portfolioStocks.includes(ticker)) {
      toast(`${ticker} déjà dans le portefeuille`, 'info');
      return;
    }
    const updated = [...portfolioStocks, ticker];
    setPortfolioStocks(updated);
    localStorage.setItem(`portfolio_stocks_${currentUser.id}`, JSON.stringify(updated));
    toast(`${ticker} ajouté au portefeuille ✓`, 'success');
  };

  // ─── Bug 1 fix: validate JWT on mount, clear if expired ───
  useEffect(() => {
    const tok = getToken();
    if (tok) {
      try {
        const payload = JSON.parse(atob(tok.split('.')[1]));
        if (payload.exp * 1000 < Date.now()) {
          clearAuth();
          setToken(null);
          setCurrentUser(null);
        }
      } catch {
        clearAuth();
        setToken(null);
        setCurrentUser(null);
      }
    }
  }, []);

  const fetchDashboard = useCallback((attempt = 1) => {
    setDashboardLoading(true);
    fetch('http://localhost:5000/api/dashboard-summary')
      .then(r => r.json())
      .then(d => {
        if (d.error) throw new Error(d.error);
        setMarketData(d);
        setDashboardLoading(false);
      })
      .catch(() => {
        if (attempt < 3) {
          setTimeout(() => fetchDashboard(attempt + 1), 2000);
        } else {
          setDashboardLoading(false);
        }
      });
  }, []);

  useEffect(() => {
    if (activeTab === 'dashboard') fetchDashboard();
  }, [activeTab, fetchDashboard]);

  useEffect(() => {
    fetch('http://localhost:5000/api/stocks').then(r => r.json()).then(d => setStocks(d));
  }, []);

  // ─── Auth handlers ───────────────────────────────────────────
  const handleAuth = (user, tok) => {
    setCurrentUser(user);
    setToken(tok);
    setShowAuth(false);
  };

  const logout = () => {
    clearAuth();
    setToken(null);
    setCurrentUser(null);
    setHistory([]);
    setAnalysis('');
    setActiveTab('dashboard');
  };


  const downloadExcel = () => {
    if (!history.length) return;
    const stockName = stocks.find(s => s.ISIN === formData.isin)?.name || 'Historique';
    const data = history.map(h => ({
      'Date': h.date,
      'Prix de clôture (MAD)': h.valeur || h.value || h.cours,
    }));
    const ws = XLSX.utils.json_to_sheet(data);
    // Auto-size columns
    ws['!cols'] = [{ wch: 14 }, { wch: 22 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, stockName.substring(0, 31));
    XLSX.writeFile(wb, `${stockName}_historique.xlsx`);
  };

  const handleAIAnalysis = async () => {
    if (!history.length) return;
    if (!token) { setShowAuth(true); return; }   // khass login l'awwel
    setIsAnalyzing(true);
    const stockName = stocks.find(s => s.ISIN === formData.isin)?.name || "L'action";
    try {
      const data = await apiFetch('/api/analyze', {
        method: 'POST',
        body: JSON.stringify({ history, stock_name: stockName, isin: formData.isin }),
      });
      setAnalysis(data);
    } catch (e) {
      console.error(e);
      toast(e.message, 'error');
    }
    setIsAnalyzing(false);
  };

  const handleScrape = async () => {
    setLoading(true);
    setAnalysis('');
    try {
      const res = await fetch('http://localhost:5000/api/history', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isin: formData.isin, start_date: formData.start, end_date: formData.end }),
      });
      const data = await res.json();
      if (res.ok) { setHistory(data); setCurrentPage(1); }
      else toast(data.error || 'Aucune donnée trouvée', 'error');
    } catch (e) { console.error(e); }
    setLoading(false);
  };

  const indexOfLastRow = currentPage * rowsPerPage;
  const currentRows = Array.isArray(history) ? history.slice(indexOfLastRow - rowsPerPage, indexOfLastRow) : [];
  // Shared input style
  const inputCls = 'w-full border border-gray-200 rounded-2xl px-4 py-3 text-sm text-gray-800 bg-white outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100 transition-all';

  return (
    <div className="flex min-h-screen bg-gray-50">
      <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} hasSavedPortfolio={savedPortfolios.length > 0} />

      <main className={`flex-1 p-8 max-w-[1400px] ${settings.lang === 'ar' ? 'mr-64' : 'ml-64'}`}>
        {/* ── Top Navbar ─────────────────────────────────────────────────── */}
        <div className="flex justify-between items-center mb-8">
          <div>
            <p className="text-xs text-gray-400 font-medium">{settings.lang === 'ar' ? 'الصفحات' : settings.lang === 'en' ? 'Pages' : 'Pages'} / <span className="text-gray-700 font-semibold capitalize">{activeTab}</span></p>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 bg-white border border-gray-200 px-4 py-2.5 rounded-2xl shadow-sm">
              <Search size={15} className="text-gray-400" />
              <input type="text" placeholder={settings.lang === "ar" ? "بحث..." : settings.lang === "en" ? "Search..." : "Rechercher..."} className="bg-transparent outline-none text-sm text-gray-700 w-40 placeholder:text-gray-300" />
            </div>
            {currentUser ? (
              <div className="flex items-center gap-2">
                <NotificationBell token={token} />
                <button onClick={() => setShowProfile(true)} className="flex items-center gap-2 bg-white border border-gray-200 px-3 py-2.5 rounded-2xl shadow-sm hover:bg-gray-50 transition-all cursor-pointer">
                  <div className="w-6 h-6 rounded-full bg-orange-100 flex items-center justify-center text-[10px] font-black text-orange-600">
                    {currentUser.nom?.substring(0, 2).toUpperCase()}
                  </div>
                  <span className="text-sm font-semibold text-gray-700">{currentUser.nom}</span>
                </button>
                <button onClick={logout} title={t("logout")} className="w-9 h-9 bg-white border border-gray-200 rounded-2xl flex items-center justify-center text-gray-400 hover:text-red-500 shadow-sm transition-all cursor-pointer">
                  <LogOut size={16} />
                </button>
              </div>
            ) : (
              <button onClick={() => setShowAuth(true)} className="flex items-center gap-1.5 bg-gray-900 hover:bg-gray-700 text-white px-4 py-2.5 rounded-2xl shadow-sm transition-all cursor-pointer">
                <LogIn size={15} />
                <span className="text-sm font-semibold">{t('login')}</span>
              </button>
            )}
            <SettingsMenu
              currentUser={currentUser}
              onOpenProfile={() => setShowProfile(true)}
              onLogout={logout}
            />
          </div>
        </div>

        {/* ══════════════ ETUDE TAB ══════════════ */}
        {activeTab === 'etude' && (
          <div className="space-y-6 animate-in fade-in duration-300">
            {/* Search Form */}
            <Card className="p-7">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-9 h-9 bg-orange-50 rounded-2xl flex items-center justify-center">
                  <BarChart2 size={17} className="text-orange-500" />
                </div>
                <div>
                  <h2 className="text-base font-black text-gray-900">Analyse Historique</h2>
                  <p className="text-xs text-gray-400">Bourse de Casablanca · CSE</p>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-5">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-gray-500 uppercase tracking-widest ml-1">Action</label>
                  <select className={inputCls} onChange={e => setFormData({ ...formData, isin: e.target.value })}>
                    <option value="">Sélectionner une action</option>
                    {stocks.map(s => <option key={s.ISIN} value={s.ISIN}>{s.name}</option>)}
                  </select>
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-gray-500 uppercase tracking-widest ml-1">Du</label>
                  <div className="relative">
                    <input type="date" className={inputCls + ' pr-10'} onChange={e => setFormData({ ...formData, start: e.target.value })} />
                    <Calendar size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-300 pointer-events-none" />
                  </div>
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-gray-500 uppercase tracking-widest ml-1">Au</label>
                  <div className="relative">
                    <input type="date" className={inputCls + ' pr-10'} onChange={e => setFormData({ ...formData, end: e.target.value })} />
                    <Calendar size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-300 pointer-events-none" />
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleScrape}
                  className="bg-gray-900 hover:bg-gray-700 text-white font-bold py-3 px-7 rounded-2xl transition-all text-sm tracking-wide cursor-pointer flex items-center gap-2"
                >
                  {loading ? (
                    <><RefreshCw size={14} className="animate-spin" /> Chargement...</>
                  ) : (
                    <><BarChart2 size={14} /> Analyser</>
                  )}
                </button>
                {token && formData.isin && (
                  <button
                    onClick={async () => {
                      try {
                        await apiFetch('/api/watchlist', { method: 'POST', body: JSON.stringify({ isin: formData.isin }) });
                        toast('Ajouté à la watchlist ⭐', 'success');
                      } catch (e) { toast(e.message, 'error'); }
                    }}
                    title="Ajouter à la watchlist"
                    className="w-12 h-12 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-2xl flex items-center justify-center text-amber-500 hover:text-amber-600 transition-all cursor-pointer"
                  >
                    <Star size={18} />
                  </button>
                )}
                {token && formData.isin && history.length > 0 && (
                  <button
                    onClick={() => addToPortfolio(formData.isin)}
                    title="Ajouter au portefeuille"
                    className="h-12 px-4 bg-green-50 hover:bg-green-100 border border-green-200 rounded-2xl flex items-center gap-2 text-green-600 hover:text-green-700 transition-all cursor-pointer text-xs font-bold"
                  >
                    <PieChart size={16} />
                    + Portefeuille
                  </button>
                )}
              </div>
            </Card>

            {/* AI Analysis */}
            {history.length > 0 && (
              <Card className="p-6 border-orange-100">
                <div className="flex justify-between items-center mb-5">
                  <div className="flex items-center gap-2.5">
                    <div className="w-2 h-2 bg-orange-500 rounded-full animate-pulse"></div>
                    <h3 className="text-xs font-black text-gray-700 uppercase tracking-widest">AI Analyst Insight</h3>
                  </div>
                  <button
                    onClick={handleAIAnalysis}
                    disabled={isAnalyzing}
                    className="text-xs font-bold bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white px-5 py-2 rounded-xl transition-all cursor-pointer flex items-center gap-2"
                  >
                    {isAnalyzing
                      ? <><RefreshCw size={12} className="animate-spin" /> Analyse...</>
                      : !token
                        ? <><Lock size={12} /> Se connecter pour analyser</>
                        : "Lancer l'Analyse"}
                  </button>
                </div>

                {analysis ? (
                  <div className="space-y-4 animate-in fade-in duration-500">
                    <div className="flex flex-col md:flex-row gap-4">
                      <div className="flex-1 bg-gray-50 border border-gray-100 p-5 rounded-2xl">
                        <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest mb-2">Rapport Expert IA</p>
                        <p className="text-sm font-bold text-gray-800 mb-2">
                          {stocks.find(s => s.ISIN === formData.isin)?.name || "L'action"}
                        </p>
                        <p className="text-xs text-gray-500 leading-relaxed italic border-l-2 border-orange-300 pl-3">
                          "{analysis?.justification || 'Analyse indisponible'}"
                        </p>
                      </div>
                      <div className="flex md:flex-col gap-3 min-w-[130px]">
                        <div className="flex-1 bg-gray-50 border border-gray-100 p-4 rounded-2xl flex flex-col items-center justify-center">
                          <span className="text-[10px] text-gray-400 font-bold uppercase mb-1">Score</span>
                          <span className="text-2xl font-black text-orange-500">{analysis.score}</span>
                        </div>
                        <div className="flex-1 bg-gray-50 border border-gray-100 p-4 rounded-2xl flex flex-col items-center justify-center">
                          <span className="text-[10px] text-gray-400 font-bold uppercase mb-2">Signal</span>
                          <span className={`text-xs font-black px-3 py-1.5 rounded-xl ${analysis.signal === 'ACHAT' ? 'bg-emerald-100 text-emerald-700'
                              : analysis.signal === 'VENTE' ? 'bg-red-100 text-red-600'
                                : 'bg-amber-100 text-amber-600'
                            }`}>
                            {analysis.signal}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="bg-emerald-50 border border-emerald-100 p-5 rounded-2xl">
                        <h5 className="text-xs font-bold text-emerald-600 uppercase mb-3">✅ Forces & Opportunités</h5>
                        <ul className="space-y-2">
                          {analysis.points_positifs?.map((point, i) => (
                            <li key={i} className="text-xs text-gray-600 flex items-start gap-2">
                              <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full mt-1.5 shrink-0"></div>
                              {point}
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div className="bg-red-50 border border-red-100 p-5 rounded-2xl">
                        <h5 className="text-xs font-bold text-red-500 uppercase mb-3">⚠️ Risques & Vigilance</h5>
                        <ul className="space-y-2">
                          {analysis.points_negatifs?.map((point, i) => (
                            <li key={i} className="text-xs text-gray-600 flex items-start gap-2">
                              <div className="w-1.5 h-1.5 bg-red-400 rounded-full mt-1.5 shrink-0"></div>
                              {point}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                    <div className="flex justify-between items-center pt-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-gray-400">Niveau de risque:</span>
                        <span className={`text-[10px] font-bold px-3 py-1 rounded-full ${analysis.risque === 'bas' ? 'bg-emerald-100 text-emerald-600'
                            : analysis.risque === 'élevé' ? 'bg-red-100 text-red-500'
                              : 'bg-amber-100 text-amber-600'
                          }`}>
                          {(analysis.risque || 'N/A').toUpperCase()}
                        </span>
                      </div>
                      <span className="text-[10px] text-gray-300 font-medium">Groq Intelligence Engine v3.3</span>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center py-10 bg-gray-50 border border-dashed border-gray-200 rounded-2xl">
                    <div className="w-12 h-12 bg-orange-50 rounded-full flex items-center justify-center mb-3">
                      <BarChart2 size={22} className="text-orange-300" />
                    </div>
                    <p className="text-xs text-gray-400 text-center max-w-[240px] leading-relaxed">
                      {!token
                        ? <>L'analyse IA est réservée aux membres. <span className="text-orange-500 font-bold">Connecte-toi</span> pour générer un rapport.</>
                        : <>Cliquez sur <span className="text-orange-500 font-bold">Lancer l'Analyse</span> pour générer un rapport stratégique.</>}
                    </p>
                  </div>
                )}
              </Card>
            )}

            {/* Technical Analysis + ML Prediction */}
            {history.length > 0 && token && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <TechnicalCard history={history} />
                <PredictionCard history={history} />
              </div>
            )}
            {history.length > 0 && !token && (
              <div className="bg-white rounded-2xl border border-gray-100 p-6 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-orange-50 rounded-xl flex items-center justify-center"><Lock size={18} className="text-orange-400" /></div>
                  <div>
                    <p className="text-sm font-bold text-gray-800">Analyse Technique & Prédiction ML</p>
                    <p className="text-xs text-gray-400">Connecte-toi pour accéder aux services d'analyse avancés.</p>
                  </div>
                </div>
                <button onClick={() => setShowAuth(true)} className="flex items-center gap-1.5 bg-orange-500 hover:bg-orange-600 text-white px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer">
                  <LogIn size={14} /> Se connecter
                </button>
              </div>
            )}

            {/* History Table */}
            {history.length > 0 && (
              <Card>
                <div className="px-6 py-5 border-b border-gray-100 flex items-center justify-between">
                  <h3 className="font-black text-sm text-gray-900">Bourse de Casablanca · Résultats</h3>
                  <button onClick={downloadExcel} className="flex items-center gap-1.5 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-600 px-3 py-2 rounded-xl text-[11px] font-bold transition-all cursor-pointer">
                    <Download size={13} /> Exporter Excel
                  </button>
                </div>
                <table className="w-full text-left">
                  <thead>
                    <tr className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                      <th className="px-6 py-4">Date</th>
                      <th className="px-6 py-4 text-right">Clôture (DH)</th>
                    </tr>
                  </thead>
                  <tbody className="text-sm divide-y divide-gray-50">
                    {currentRows.map((row, i) => (
                      <tr key={i} className="hover:bg-gray-50 transition-colors">
                        <td className="px-6 py-4 text-gray-600 font-medium">{row.date}</td>
                        <td className="px-6 py-4 text-right font-black text-orange-500">{row.valeur || row.value || row.cours}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="px-6 py-4 border-t border-gray-100 flex justify-between items-center bg-gray-50 rounded-b-3xl">
                  <span className="text-xs text-gray-400">Page {currentPage}</span>
                  <div className="flex gap-2">
                    <button onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={currentPage === 1}
                      className="w-8 h-8 bg-white border border-gray-200 rounded-xl flex items-center justify-center text-gray-500 disabled:opacity-30 hover:border-gray-400 transition-all cursor-pointer">
                      <ChevronLeft size={14} />
                    </button>
                    <button onClick={() => setCurrentPage(p => p + 1)} disabled={indexOfLastRow >= history.length}
                      className="w-8 h-8 bg-white border border-gray-200 rounded-xl flex items-center justify-center text-gray-500 disabled:opacity-30 hover:border-gray-400 transition-all cursor-pointer">
                      <ChevronRight size={14} />
                    </button>
                  </div>
                </div>
              </Card>
            )}
          </div>
        )}

        {/* ══════════════ DASHBOARD TAB ══════════════ */}
        {activeTab === 'dashboard' && (
          <div className="space-y-6 animate-in fade-in duration-300">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard
                label="Indice MASI"
                value={dashboardLoading ? '…' : parseFloat(marketData?.masi?.val || 0).toFixed(2)}
                icon={dashboardLoading ? RefreshCw : TrendingUp}
                accent="#f97316"
                trend={dashboardLoading ? undefined : parseFloat(marketData?.masi?.var || 0)}
                trendVal={parseFloat(marketData?.masi?.var || 0)}
              />
              <StatCard
                label="Indice MASI.20"
                value={dashboardLoading ? '…' : parseFloat(marketData?.masi20?.val || 0).toFixed(2)}
                icon={dashboardLoading ? RefreshCw : BarChart2}
                accent="#8b5cf6"
                trend={dashboardLoading ? undefined : parseFloat(marketData?.masi20?.var || 0)}
                trendVal={parseFloat(marketData?.masi20?.var || 0)}
              />
              <Card className="p-5">
                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-4">{t('market_pulse')}</p>
                {dashboardLoading ? (
                  <div className="flex items-center justify-center py-3">
                    <RefreshCw size={18} className="text-gray-300 animate-spin" />
                  </div>
                ) : (
                  <div className="flex items-center justify-around">
                    <div className="text-center">
                      <p className="text-xl font-black text-emerald-500">{marketData?.stats?.up || '0'}</p>
                      <p className="text-[9px] text-gray-400 font-bold uppercase tracking-wide mt-1">Hausses</p>
                    </div>
                    <div className="w-px h-10 bg-gray-100"></div>
                    <div className="text-center">
                      <p className="text-xl font-black text-red-500">{marketData?.stats?.down || '0'}</p>
                      <p className="text-[9px] text-gray-400 font-bold uppercase tracking-wide mt-1">Baisses</p>
                    </div>
                  </div>
                )}
              </Card>
              <Card className="p-5 bg-gray-900 border-gray-800">
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-2 h-2 bg-orange-400 rounded-full animate-pulse"></div>
                  <p className="text-[10px] font-bold text-orange-400 uppercase tracking-widest">Market Pulse IA</p>
                </div>
                <p className="text-xs text-gray-300 italic leading-relaxed">
                  "Le marché est {parseFloat(marketData?.masi?.var) >= 0 ? 'globalement haussier' : 'en phase de correction'} sur cette séance."
                </p>
              </Card>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Top Gainers */}
              <Card>
                <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center">
                  <div className="flex items-center gap-2">
                    <ArrowUpRight size={15} className="text-emerald-500" />
                    <h4 className="text-xs font-black text-gray-800 uppercase tracking-widest">{t('gainers')}</h4>
                  </div>
                  <div className="flex items-center gap-2">
                    <button onClick={fetchDashboard} disabled={dashboardLoading} title="Rafraîchir" className="text-gray-400 hover:text-gray-600 disabled:opacity-40 transition-colors cursor-pointer">
                      <RefreshCw size={13} className={dashboardLoading ? 'animate-spin' : ''} />
                    </button>
                    <span className="text-[9px] font-bold bg-emerald-50 text-emerald-600 px-2.5 py-1 rounded-full uppercase">Live</span>
                  </div>
                </div>
                <div className="divide-y divide-gray-50">
                  {marketData?.gainers?.length > 0 ? marketData.gainers.map((item, i) => (
                    <div key={i} className="flex justify-between items-center px-5 py-4 hover:bg-gray-50 transition-colors">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-emerald-50 rounded-2xl flex items-center justify-center text-emerald-600 text-xs font-black">{i + 1}</div>
                        <div>
                          <p className="text-sm font-black text-gray-900">{item.ticker}</p>
                          <p className="text-[10px] text-gray-400 truncate max-w-[130px]">{item.name}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-black text-gray-900">{(parseFloat(item.price) * (settings.currency === "USD" ? 0.10 : settings.currency === "EUR" ? 0.092 : 1)).toFixed(2)} <span className="text-[9px] text-gray-400 font-normal">{sym}</span></p>
                        <p className="text-xs font-bold text-emerald-500">+{parseFloat(item.change).toFixed(2)}%</p>
                      </div>
                    </div>
                  )) : (
                    <div className="flex flex-col items-center justify-center py-12 text-gray-300">
                      <TrendingUp size={28} className="mb-2 opacity-30" />
                      <p className="text-xs">En attente des flux...</p>
                    </div>
                  )}
                </div>
              </Card>

              {/* Top Losers */}
              <Card>
                <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center">
                  <div className="flex items-center gap-2">
                    <ArrowDownRight size={15} className="text-red-500" />
                    <h4 className="text-xs font-black text-gray-800 uppercase tracking-widest">{t('losers')}</h4>
                  </div>
                  <span className="text-[9px] font-bold bg-red-50 text-red-500 px-2.5 py-1 rounded-full uppercase">Live</span>
                </div>
                <div className="divide-y divide-gray-50">
                  {marketData?.losers?.length > 0 ? marketData.losers.map((item, i) => (
                    <div key={i} className="flex justify-between items-center px-5 py-4 hover:bg-gray-50 transition-colors">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-red-50 rounded-2xl flex items-center justify-center text-red-500 text-xs font-black">{i + 1}</div>
                        <div>
                          <p className="text-sm font-black text-gray-900">{item.ticker}</p>
                          <p className="text-[10px] text-gray-400 truncate max-w-[130px]">{item.name}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-black text-gray-900">{(parseFloat(item.price) * (settings.currency === "USD" ? 0.10 : settings.currency === "EUR" ? 0.092 : 1)).toFixed(2)} <span className="text-[9px] text-gray-400 font-normal">{sym}</span></p>
                        <p className="text-xs font-bold text-red-500">{parseFloat(item.change).toFixed(2)}%</p>
                      </div>
                    </div>
                  )) : (
                    <div className="flex flex-col items-center justify-center py-12 text-gray-300">
                      <TrendingDown size={28} className="mb-2 opacity-30" />
                      <p className="text-xs">En attente des flux...</p>
                    </div>
                  )}
                </div>
              </Card>
            </div>
          </div>
        )}

        {/* ══════════════ PORTFOLIO TAB ══════════════ */}
        {activeTab === 'portfolio' && !token && (
          <div className="flex flex-col items-center justify-center py-32 animate-in fade-in duration-300">
            <div className="w-16 h-16 bg-orange-50 rounded-3xl flex items-center justify-center mb-5">
              <Lock size={28} className="text-orange-400" />
            </div>
            <h2 className="text-xl font-black text-gray-900 mb-1">Connecte-toi pour voir ton portefeuille</h2>
            <p className="text-sm text-gray-400 mb-6">Tes positions sont sauvegardées dans ton compte.</p>
            <button onClick={() => setShowAuth(true)} className="flex items-center gap-2 bg-orange-500 hover:bg-orange-600 text-white px-6 py-3 rounded-2xl text-sm font-bold transition-all cursor-pointer shadow-sm">
              <LogIn size={16} /> Se connecter
            </button>
          </div>
        )}

        {activeTab === 'portfolio' && token && (
          <Portfolio token={token} stocks={stocks} portfolioStocks={portfolioStocks}
            setPortfolioStocks={(s) => { setPortfolioStocks(s); localStorage.setItem(`portfolio_stocks_${currentUser.id}`, JSON.stringify(s)); }}
            savedPortfolios={savedPortfolios}
            onSave={(data) => {
              const withId = { ...data, id: String(Date.now()) };
              const updated = [...savedPortfolios, withId];
              setSavedPortfolios(updated);
              localStorage.setItem(`saved_portfolios_${currentUser.id}`, JSON.stringify(updated));
            }}
          />
        )}

        {/* ══════════════ SUIVI TAB ══════════════ */}
        {activeTab === 'suivi' && token && savedPortfolios.length > 0 && (
          <PortfolioSuivi
            savedPortfolios={savedPortfolios}
            onDelete={(id) => {
              const updated = savedPortfolios.filter(p => p.id !== id);
              setSavedPortfolios(updated);
              localStorage.setItem(`saved_portfolios_${currentUser.id}`, JSON.stringify(updated));
              if (updated.length === 0) setActiveTab('portfolio');
            }}
          />
        )}
        {activeTab === 'suivi' && (!token || savedPortfolios.length === 0) && (
          <div className="flex flex-col items-center justify-center py-32 animate-in fade-in duration-300">
            <div className="w-16 h-16 bg-orange-50 rounded-3xl flex items-center justify-center mb-5">
              <Lock size={28} className="text-orange-400" />
            </div>
            <h2 className="text-xl font-black text-gray-900 mb-1">Aucun portefeuille sauvegardé</h2>
            <p className="text-sm text-gray-400 mb-6">Optimisez un portefeuille dans l'onglet Portefeuille, puis sauvegardez-le.</p>
            <button onClick={() => setActiveTab('portfolio')} className="flex items-center gap-2 bg-orange-500 hover:bg-orange-600 text-white px-6 py-3 rounded-2xl text-sm font-bold transition-all cursor-pointer shadow-sm">
              <PieChart size={16} /> Aller au Portefeuille
            </button>
          </div>
        )}

        {/* ══════════════ BILLING TAB ══════════════ */}
        {activeTab === 'billing' && (
          <div className="animate-in fade-in duration-300 flex flex-col items-center justify-center min-h-[60vh]">
            <div className="w-16 h-16 bg-gray-100 rounded-3xl flex items-center justify-center mb-5">
              <Wallet size={28} className="text-gray-400" />
            </div>
            <h2 className="text-xl font-black text-gray-800">Billing</h2>
            <p className="text-sm text-gray-400 mt-2">Cette section sera bientôt disponible.</p>
          </div>
        )}
      </main>

      {showAuth && (
        <Auth
          onAuth={handleAuth}
          onClose={() => setShowAuth(false)}
        />
      )}
      {showProfile && currentUser && (
        <ProfileModal
          user={currentUser}
          onClose={() => setShowProfile(false)}
          onUpdate={(u) => setCurrentUser(u)}
        />
      )}
      <NotificationOverlay />
    </div>
  );
}
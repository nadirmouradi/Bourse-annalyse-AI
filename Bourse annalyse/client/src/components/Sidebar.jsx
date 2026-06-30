/* eslint-disable react/prop-types */
import { BarChart2, LayoutDashboard, Wallet, PieChart, HelpCircle, Activity } from 'lucide-react';
import { useSettings, t } from '../settings';

const Sidebar = ({ activeTab, setActiveTab, hasSavedPortfolio = false }) => {
  const settings = useSettings();
  const menuItems = [
    { id: 'dashboard', name: t('dashboard', settings.lang), icon: <LayoutDashboard size={18} /> },
    { id: 'etude', name: settings.lang === 'fr' ? "Étude d'Action" : settings.lang === 'ar' ? 'تحليل السهم' : 'Stock Analysis', icon: <BarChart2 size={18} /> },
    { id: 'portfolio', name: t('portfolio', settings.lang), icon: <PieChart size={18} /> },
    ...(hasSavedPortfolio ? [{
      id: 'suivi',
      name: settings.lang === 'fr' ? 'Suivi Portefeuille' : settings.lang === 'ar' ? 'متابعة المحفظة' : 'Portfolio Tracking',
      icon: <Activity size={18} />,
    }] : []),
    { id: 'billing', name: settings.lang === 'ar' ? 'الفواتير' : 'Billing', icon: <Wallet size={18} /> },
  ];

  const isRTL = settings.lang === 'ar';

  return (
    <div className={`w-64 min-h-screen p-5 flex flex-col fixed top-0 bg-white border-gray-100 shadow-sm ${isRTL ? 'right-0 border-l' : 'left-0 border-r'}`}>
      {/* Logo */}
      <div className="flex items-center gap-3 px-3 py-6 mb-2">
        <div className="w-9 h-9 bg-gray-900 rounded-xl flex items-center justify-center font-black text-white text-sm shadow">
          Nº
        </div>
        <div>
          <span className="text-sm font-black text-gray-900 tracking-tight">Bourse</span>
          <span className="text-sm font-black text-gray-400 tracking-tight"> Analyse</span>
        </div>
      </div>

      <nav className="flex-1 space-y-1">
        {menuItems.map((item) => (
          <button
            key={item.id}
            onClick={() => setActiveTab(item.id)}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl transition-all duration-200 text-left ${
              activeTab === item.id
                ? 'bg-gray-900 text-white shadow-md'
                : 'text-gray-500 hover:bg-gray-50 hover:text-gray-800'
            }`}
          >
            <span className={activeTab === item.id ? 'text-white' : 'text-gray-400'}>
              {item.icon}
            </span>
            <span className="text-sm font-semibold">{item.name}</span>
            {activeTab === item.id && (
              <div className="ml-auto w-1.5 h-1.5 rounded-full bg-orange-400"></div>
            )}
            {item.id === 'suivi' && activeTab !== 'suivi' && (
              <div className="ml-auto w-2 h-2 rounded-full bg-emerald-400"></div>
            )}
          </button>
        ))}
      </nav>

      {/* Help Card */}
      <div className="mt-auto bg-gray-50 border border-gray-100 p-5 rounded-3xl">
        <div className="flex items-center gap-2 mb-2">
          <div className="w-7 h-7 bg-orange-100 rounded-xl flex items-center justify-center">
            <HelpCircle size={14} className="text-orange-500" />
          </div>
          <p className="text-sm font-bold text-gray-800">
            {settings.lang === 'ar' ? 'تحتاج مساعدة؟' : settings.lang === 'en' ? 'Need help?' : "Besoin d'aide ?"}
          </p>
        </div>
        <p className="text-xs text-gray-400 mb-4 leading-relaxed">
          {settings.lang === 'ar' ? 'تحقق من الوثائق' : settings.lang === 'en' ? 'Check our documentation.' : 'Consultez notre documentation.'}
        </p>
        <button className="w-full bg-gray-900 text-white text-xs font-bold py-2.5 rounded-xl hover:bg-gray-700 transition-all tracking-wide">
          Documentation
        </button>
      </div>
    </div>
  );
};

export default Sidebar;
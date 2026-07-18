import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useState } from 'react';
import useAuthStore from '../store/authStore';
import i18n from '../i18n';

export default function Navbar() {
  const { t } = useTranslation();
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  const handleLogout = () => { logout(); navigate('/'); };
  const toggleLang = () => {
    const next = i18n.language === 'en' ? 'ml' : 'en';
    i18n.changeLanguage(next);
    localStorage.setItem('civiclens_lang', next);
  };

  const isActive = (path) => location.pathname === path
    ? 'text-orange-600 font-semibold bg-orange-50'
    : 'text-slate-600 hover:text-orange-600 hover:bg-orange-50/70';

  return (
    <nav className="sticky top-0 z-50 border-b border-slate-200/80 bg-white/80 backdrop-blur-xl shadow-[0_8px_30px_rgba(15,23,42,0.05)]">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-gradient-to-br from-orange-500 via-amber-400 to-emerald-500 text-sm font-bold text-white shadow-lg shadow-orange-200">
            🔍
          </div>
          <span className="text-lg font-bold tracking-tight text-slate-800">
            Civic<span className="text-orange-500">Lens</span>
          </span>
        </Link>

        <div className="hidden items-center gap-2 rounded-full border border-slate-200/80 bg-white/70 px-2 py-1.5 shadow-sm md:flex">
          <Link to="/report" className={`rounded-full px-3.5 py-2 text-sm transition ${isActive('/report')}`}>{t('nav.report')}</Link>
          {user && <Link to="/track" className={`rounded-full px-3.5 py-2 text-sm transition ${isActive('/track')}`}>{t('nav.track')}</Link>}
          {user?.role === 'authority' && (
            <Link to="/authority/dashboard" className={`rounded-full px-3.5 py-2 text-sm transition ${isActive('/authority/dashboard')}`}>{t('nav.dashboard')}</Link>
          )}
        </div>

        <div className="hidden items-center gap-3 md:flex">
          <button
            onClick={toggleLang}
            className="rounded-full border border-slate-200 bg-white/80 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:border-orange-200 hover:text-orange-600"
          >
            {i18n.language === 'en' ? 'മലയാളം' : 'English'}
          </button>

          {user ? (
            <div className="flex items-center gap-3">
              <span className="text-sm font-medium text-slate-500">{user.name || user.phone}</span>
              <button onClick={handleLogout} className="btn-secondary !w-auto !px-3 !py-2 text-sm">
                {t('nav.logout')}
              </button>
            </div>
          ) : (
            <Link to="/login" className="btn-primary !w-auto !px-4 !py-2 text-sm">
              {t('nav.login')}
            </Link>
          )}
        </div>

        <button className="rounded-full border border-slate-200 bg-white/80 p-2 text-slate-600 shadow-sm md:hidden" onClick={() => setMenuOpen(!menuOpen)}>
          <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            {menuOpen
              ? <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12"/>
              : <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16"/>}
          </svg>
        </button>
      </div>

      {menuOpen && (
        <div className="border-t border-slate-200 bg-white/95 px-4 py-4 shadow-sm md:hidden">
          <div className="flex flex-col gap-3">
            <Link to="/report" onClick={() => setMenuOpen(false)} className="rounded-xl px-3 py-2 text-sm font-medium text-slate-600 hover:bg-orange-50 hover:text-orange-600">{t('nav.report')}</Link>
            {user && <Link to="/track" onClick={() => setMenuOpen(false)} className="rounded-xl px-3 py-2 text-sm font-medium text-slate-600 hover:bg-orange-50 hover:text-orange-600">{t('nav.track')}</Link>}
            {user?.role === 'authority' && (
              <Link to="/authority/dashboard" onClick={() => setMenuOpen(false)} className="rounded-xl px-3 py-2 text-sm font-medium text-slate-600 hover:bg-orange-50 hover:text-orange-600">{t('nav.dashboard')}</Link>
            )}
            <button onClick={toggleLang} className="rounded-xl px-3 py-2 text-left text-sm font-medium text-slate-600 hover:bg-orange-50 hover:text-orange-600">
              {i18n.language === 'en' ? 'Switch to മലയാളം' : 'Switch to English'}
            </button>
            {user ? (
              <button onClick={() => { handleLogout(); setMenuOpen(false); }} className="rounded-xl px-3 py-2 text-left text-sm font-medium text-red-500 hover:bg-red-50">{t('nav.logout')}</button>
            ) : (
              <Link to="/login" onClick={() => setMenuOpen(false)} className="btn-primary !w-auto justify-center text-center !py-2">{t('nav.login')}</Link>
            )}
          </div>
        </div>
      )}
    </nav>
  );
}

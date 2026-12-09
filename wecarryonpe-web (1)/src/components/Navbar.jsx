import React from 'react';
import {
  Home,
  Calculator,
  Package,
  ShieldCheck,
  MessageCircle,
  User,
  LogOut,
  Instagram,
} from 'lucide-react';
import { buildWhatsAppLink } from '../utils/helpers';

const NAV_ITEMS = [
  { id: 'home', label: 'Inicio', icon: Home },
  { id: 'quote', label: 'Cotizar Encargo', shortLabel: 'Cotizar', icon: Calculator },
  { id: 'orders', label: 'Mis Pedidos', shortLabel: 'Pedidos', icon: Package },
  { id: 'admin', label: 'Admin', icon: ShieldCheck },
];

export default function Navbar({
  activeTab,
  setActiveTab,
  config,
  currentUser,
  isAdmin,
  onOpenAuth,
  onOpenProfile,
  onLogoutUser,
}) {
  const waHref = buildWhatsAppLink(
    config.whatsappNumber,
    'Hola We Carry On, quiero hacer una consulta sobre un encargo desde USA.'
  );

  return (
    <>
      {/* Top Bar */}
      <header className="no-print sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2">
          {/* Logo */}
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="flex items-center gap-2.5 text-left group min-w-0"
          >
            <img
              src={config.branding?.logoUrl || '/logo.png'}
              alt="We Carry On"
              onError={(e) => {
                e.currentTarget.src = '/logo.png';
              }}
              className="w-10 h-10 rounded-full object-cover ring-2 ring-brand-100 group-hover:ring-brand-400 transition shrink-0"
            />
            <div className="leading-tight truncate">
              <div className="font-extrabold text-slate-900 tracking-tight text-base sm:text-lg truncate">
                We Carry On
              </div>
              <div className="text-[11px] font-medium text-brand-600 hidden sm:block">
                Encargos de USA a Perú
              </div>
            </div>
          </button>

          {/* Desktop 4 Public Views */}
          <nav className="hidden md:flex items-center gap-1 bg-slate-100/80 p-1 rounded-xl">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-semibold transition ${
                    isActive
                      ? 'bg-brand-600 text-white shadow-sm'
                      : 'text-slate-600 hover:text-brand-700 hover:bg-white'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Right Action Buttons: Instagram, WhatsApp, Client/Admin */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <a
              href={config.instagramUrl || 'https://www.instagram.com/wecarryon.pe/'}
              target="_blank"
              rel="noopener noreferrer"
              title={`Instagram ${config.instagramHandle || '@wecarryon.pe'}`}
              className="p-2 rounded-xl border border-slate-200 text-pink-600 hover:bg-pink-50 hover:border-pink-200 transition flex items-center gap-1.5"
            >
              <Instagram className="w-4 h-4 sm:w-5 sm:h-5" />
              <span className="hidden xl:inline text-xs font-semibold text-slate-700">
                {config.instagramHandle || '@wecarryon.pe'}
              </span>
            </a>

            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              title={`WhatsApp oficial ${config.whatsappDisplay}`}
              className="px-2.5 sm:px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-semibold text-xs sm:text-sm flex items-center gap-1.5 shadow-sm transition"
            >
              <MessageCircle className="w-4 h-4 shrink-0" />
              <span className="hidden lg:inline">{config.whatsappDisplay}</span>
              <span className="hidden sm:inline lg:hidden">WhatsApp</span>
            </a>

            {currentUser ? (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={onOpenProfile}
                  className="px-2.5 py-2 rounded-xl bg-brand-50 hover:bg-brand-100 text-brand-800 border border-brand-200 text-xs sm:text-sm font-semibold flex items-center gap-1.5 max-w-[130px] sm:max-w-[170px]"
                  title="Editar mi perfil"
                >
                  <User className="w-4 h-4 shrink-0 text-brand-600" />
                  <span className="truncate">{currentUser.fullName.split(' ')[0]}</span>
                </button>
                <button
                  type="button"
                  onClick={onLogoutUser}
                  title="Cerrar sesión"
                  className="p-2 rounded-xl border border-slate-200 text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={onOpenAuth}
                className="px-2.5 sm:px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition"
              >
                <User className="w-4 h-4" />
                <span>{isAdmin ? 'Admin' : 'Ingresar'}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Fixed Bottom Navigation (ONLY 4 public views) */}
      <nav className="no-print md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur border-t border-slate-200 shadow-[0_-4px_16px_rgba(15,23,42,0.06)]">
        <div className="grid grid-cols-4 h-16 px-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 rounded-xl my-1 transition ${
                  isActive ? 'text-brand-600 font-bold bg-brand-50/70' : 'text-slate-500 font-medium'
                }`}
              >
                <Icon className={`w-5 h-5 ${isActive ? 'stroke-[2.5]' : ''}`} />
                <span className="text-[11px] leading-none">{item.shortLabel || item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}

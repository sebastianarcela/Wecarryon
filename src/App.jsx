import React, { useState, useEffect, useCallback } from 'react';
import { CheckCircle2, AlertTriangle, X, Instagram, MessageCircle } from 'lucide-react';
import {
  DEFAULT_CONFIG,
  INITIAL_AI_MEMORY,
  INITIAL_TRIPS,
} from './data/defaults';
import {
  initFirebaseClient,
  ensureInitialSeed,
  subscribeToAppData,
  saveConfigToCloud,
  saveTripToCloud,
  deleteTripFromCloud,
  saveOrderToCloud,
  deleteOrderFromCloud,
  saveUserToCloud,
  deleteUserFromCloud,
  saveAiMemoryToCloud,
  deleteAiMemoryFromCloud,
} from './services/firebase';
import { buildWhatsAppLink } from './utils/helpers';
import Navbar from './components/Navbar';
import AuthProfileModal from './components/AuthProfileModal';
import LandingPage from './components/LandingPage';
import QuoterPage from './components/QuoterPage';
import MyOrdersPage from './components/MyOrdersPage';
import AdminPanel from './components/admin/AdminPanel';

function loadLocal(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (_) {
    return fallback;
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState('home'); // 'home' | 'quote' | 'orders' | 'admin'
  const [selectedTripId, setSelectedTripId] = useState(INITIAL_TRIPS[0].id);

  // Core data synced with Firebase Firestore (with instant local fallback)
  const [config, setConfig] = useState(() => loadLocal('wco_config', DEFAULT_CONFIG));
  const [trips, setTrips] = useState(() => loadLocal('wco_trips', INITIAL_TRIPS));
  const [orders, setOrders] = useState(() => loadLocal('wco_orders', []));
  const [users, setUsers] = useState(() => loadLocal('wco_users', []));
  const [aiMemory, setAiMemory] = useState(() => loadLocal('wco_ai_memory', INITIAL_AI_MEMORY));
  const [dbInstance, setDbInstance] = useState(null);

  // Auth states
  const [currentUserId, setCurrentUserId] = useState(() =>
    localStorage.getItem('wco_current_user_id') || null
  );
  const [isAdmin, setIsAdmin] = useState(
    () => sessionStorage.getItem('wco_is_admin') === 'true'
  );
  const [authModal, setAuthModal] = useState({ open: false, mode: 'login' });

  // Toast notification
  const [toast, setToast] = useState(null);

  const notify = useCallback((message, type = 'success') => {
    setToast({ message, type });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(t);
  }, [toast]);

  // Connect Firebase Cloud Firestore
  useEffect(() => {
    const db = initFirebaseClient(config.firebase || DEFAULT_CONFIG.firebase);
    setDbInstance(db);
    if (!db) return;

    ensureInitialSeed(db);
    const unsub = subscribeToAppData(db, {
      onConfig: (c) => {
        setConfig(c);
        localStorage.setItem('wco_config', JSON.stringify(c));
      },
      onTrips: (list) => {
        const finalTrips = list.length > 0 ? list : INITIAL_TRIPS;
        setTrips(finalTrips);
        localStorage.setItem('wco_trips', JSON.stringify(finalTrips));
      },
      onOrders: (list) => {
        setOrders(list);
        localStorage.setItem('wco_orders', JSON.stringify(list));
      },
      onUsers: (list) => {
        setUsers(list);
        localStorage.setItem('wco_users', JSON.stringify(list));
      },
      onAiMemory: (list) => {
        const finalMem = list.length > 0 ? list : INITIAL_AI_MEMORY;
        setAiMemory(finalMem);
        localStorage.setItem('wco_ai_memory', JSON.stringify(finalMem));
      },
    });

    return () => unsub();
  }, []);

  const currentUser = users.find((u) => u.id === currentUserId) || null;

  // CRUD wrappers (optimistic local state + cloud sync)
  const handleSaveConfig = async (nextConfig) => {
    setConfig(nextConfig);
    localStorage.setItem('wco_config', JSON.stringify(nextConfig));
    await saveConfigToCloud(dbInstance, nextConfig);
  };

  const handleSaveTrip = async (trip) => {
    setTrips((prev) => {
      const exists = prev.some((t) => t.id === trip.id);
      const next = exists ? prev.map((t) => (t.id === trip.id ? trip : t)) : [...prev, trip];
      localStorage.setItem('wco_trips', JSON.stringify(next));
      return next;
    });
    await saveTripToCloud(dbInstance, trip);
  };

  const handleDeleteTrip = async (tripId) => {
    setTrips((prev) => {
      const next = prev.filter((t) => t.id !== tripId);
      localStorage.setItem('wco_trips', JSON.stringify(next));
      return next;
    });
    await deleteTripFromCloud(dbInstance, tripId);
    notify('Viaje eliminado.');
  };

  const handleSaveOrder = async (order) => {
    setOrders((prev) => {
      const exists = prev.some((o) => o.id === order.id);
      const next = exists ? prev.map((o) => (o.id === order.id ? order : o)) : [order, ...prev];
      localStorage.setItem('wco_orders', JSON.stringify(next));
      return next;
    });
    await saveOrderToCloud(dbInstance, order);
  };

  const handleDeleteOrder = async (orderId) => {
    setOrders((prev) => {
      const next = prev.filter((o) => o.id !== orderId);
      localStorage.setItem('wco_orders', JSON.stringify(next));
      return next;
    });
    await deleteOrderFromCloud(dbInstance, orderId);
    notify('Pedido eliminado.');
  };

  const handleSaveUser = async (user) => {
    setUsers((prev) => {
      const exists = prev.some((u) => u.id === user.id);
      const next = exists ? prev.map((u) => (u.id === user.id ? user : u)) : [user, ...prev];
      localStorage.setItem('wco_users', JSON.stringify(next));
      return next;
    });
    await saveUserToCloud(dbInstance, user);
  };

  const handleDeleteUser = async (userId) => {
    setUsers((prev) => {
      const next = prev.filter((u) => u.id !== userId);
      localStorage.setItem('wco_users', JSON.stringify(next));
      return next;
    });
    if (currentUserId === userId) {
      setCurrentUserId(null);
      localStorage.removeItem('wco_current_user_id');
    }
    await deleteUserFromCloud(dbInstance, userId);
    notify('Usuario eliminado.');
  };

  const handleSaveAiMemory = async (entry) => {
    setAiMemory((prev) => {
      const exists = prev.some((m) => m.id === entry.id);
      const next = exists ? prev.map((m) => (m.id === entry.id ? entry : m)) : [entry, ...prev];
      localStorage.setItem('wco_ai_memory', JSON.stringify(next));
      return next;
    });
    await saveAiMemoryToCloud(dbInstance, entry);
  };

  const handleDeleteAiMemory = async (entryId) => {
    setAiMemory((prev) => {
      const next = prev.filter((m) => m.id !== entryId);
      localStorage.setItem('wco_ai_memory', JSON.stringify(next));
      return next;
    });
    await deleteAiMemoryFromCloud(dbInstance, entryId);
    notify('Registro eliminado de la Memoria IA.');
  };

  const handleLoginUserSuccess = (user) => {
    setCurrentUserId(user.id);
    localStorage.setItem('wco_current_user_id', user.id);
    notify(`¡Bienvenido(a), ${user.fullName}!`);
  };

  const handleLogoutUser = () => {
    setCurrentUserId(null);
    localStorage.removeItem('wco_current_user_id');
    notify('Sesión cerrada.');
  };

  const handleStartQuote = (tripId) => {
    if (tripId) setSelectedTripId(tripId);
    setActiveTab('quote');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar
        activeTab={activeTab}
        setActiveTab={(t) => {
          setActiveTab(t);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        config={config}
        currentUser={currentUser}
        isAdmin={isAdmin}
        onOpenAuth={() => setAuthModal({ open: true, mode: 'login' })}
        onOpenProfile={() => setAuthModal({ open: true, mode: 'profile' })}
        onLogoutUser={handleLogoutUser}
      />

      {/* Toast Notification */}
      {toast && (
        <div className="no-print fixed top-20 right-4 z-50 max-w-sm animate-fade-in">
          <div
            className={`px-4 py-3 rounded-2xl shadow-lg border flex items-start gap-2.5 text-sm font-semibold ${
              toast.type === 'error'
                ? 'bg-rose-50 border-rose-200 text-rose-800'
                : toast.type === 'warning'
                ? 'bg-amber-50 border-amber-200 text-amber-900'
                : 'bg-brand-900 border-brand-800 text-white'
            }`}
          >
            {toast.type === 'error' || toast.type === 'warning' ? (
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-brand-300" />
            )}
            <span className="flex-1">{toast.message}</span>
            <button type="button" onClick={() => setToast(null)} className="opacity-70 hover:opacity-100">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 pt-6 sm:pt-8 pb-safe-nav">
        {activeTab === 'home' && (
          <LandingPage
            config={config}
            trips={trips}
            onStartQuote={handleStartQuote}
            onGoToOrders={() => {
              setActiveTab('orders');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {activeTab === 'quote' && (
          <QuoterPage
            config={config}
            trips={trips}
            orders={orders}
            aiMemory={aiMemory}
            currentUser={currentUser}
            selectedTripId={selectedTripId}
            setSelectedTripId={setSelectedTripId}
            onOpenAuth={(mode = 'register') => setAuthModal({ open: true, mode })}
            onSaveUser={handleSaveUser}
            onCreateOrder={async (order) => {
              await handleSaveOrder(order);
              notify(`¡Encargo ${order.orderCode} registrado con éxito!`);
            }}
            onGoToOrders={() => {
              setActiveTab('orders');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {activeTab === 'orders' && (
          <MyOrdersPage
            config={config}
            trips={trips}
            orders={orders}
            currentUser={currentUser}
            onOpenAuth={(mode = 'login') => setAuthModal({ open: true, mode })}
            onOpenProfile={() => setAuthModal({ open: true, mode: 'profile' })}
            onUpdateOrder={handleSaveOrder}
            onGoToQuote={() => handleStartQuote()}
            onNotify={notify}
          />
        )}

        {activeTab === 'admin' && (
          <AdminPanel
            config={config}
            trips={trips}
            orders={orders}
            users={users}
            aiMemory={aiMemory}
            isAdmin={isAdmin}
            onLoginAdmin={() => {
              setIsAdmin(true);
              sessionStorage.setItem('wco_is_admin', 'true');
              notify('Acceso administrativo concedido.');
            }}
            onLogoutAdmin={() => {
              setIsAdmin(false);
              sessionStorage.removeItem('wco_is_admin');
              notify('Saliste del Panel Administrador.');
            }}
            onSaveConfig={handleSaveConfig}
            onSaveTrip={handleSaveTrip}
            onDeleteTrip={handleDeleteTrip}
            onSaveOrder={handleSaveOrder}
            onDeleteOrder={handleDeleteOrder}
            onSaveUser={handleSaveUser}
            onDeleteUser={handleDeleteUser}
            onSaveAiMemory={handleSaveAiMemory}
            onDeleteAiMemory={handleDeleteAiMemory}
            onNotify={notify}
          />
        )}
      </main>

      {/* Footer */}
      <footer className="no-print bg-white border-t border-slate-200 py-6 mb-16 md:mb-0">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <img
              src={config.branding?.logoUrl || '/logo.png'}
              alt="We Carry On"
              className="w-6 h-6 rounded-full object-cover"
            />
            <span className="font-bold text-slate-700">We Carry On Perú</span>
            <span>• {config.contactEmail || 'info@wecarryonpe.com'}</span>
          </div>
          <div className="flex items-center gap-4">
            <a
              href={config.instagramUrl || 'https://www.instagram.com/wecarryon.pe/'}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-pink-600 inline-flex items-center gap-1 font-semibold"
            >
              <Instagram className="w-3.5 h-3.5" />
              <span>{config.instagramHandle || '@wecarryon.pe'}</span>
            </a>
            <a
              href={buildWhatsAppLink(config.whatsappNumber, 'Hola We Carry On!')}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-emerald-600 inline-flex items-center gap-1 font-semibold"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>{config.whatsappDisplay}</span>
            </a>
          </div>
        </div>
      </footer>

      {/* Auth / Profile Modal */}
      <AuthProfileModal
        isOpen={authModal.open}
        initialMode={authModal.mode}
        onClose={() => setAuthModal({ ...authModal, open: false })}
        users={users}
        currentUser={currentUser}
        config={config}
        onSaveUser={handleSaveUser}
        onLoginSuccess={handleLoginUserSuccess}
        onGoToAdmin={() => setActiveTab('admin')}
      />
    </div>
  );
}

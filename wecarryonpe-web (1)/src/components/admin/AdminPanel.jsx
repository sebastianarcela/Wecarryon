import React, { useState, useMemo } from 'react';
import {
  ShieldCheck,
  Plane,
  Package,
  Users,
  Tag,
  Image as ImageIcon,
  Settings,
  Plus,
  ArrowRight,
  Trash2,
  Lock,
  LogOut,
  Search,
  Save,
  Upload,
  Loader2,
  CheckCircle2,
} from 'lucide-react';
import TripWorkspace from './TripWorkspace';
import AdminUsersTab from './AdminUsersTab';
import AdminTariffsTab from './AdminTariffsTab';
import {
  formatDateShort,
  formatUSD,
  generateId,
  getStatusBadgeClasses,
} from '../../utils/helpers';
import { uploadImageToCloudinary } from '../../services/cloudinary';

export default function AdminPanel({
  config,
  trips,
  orders,
  users,
  aiMemory,
  isAdmin,
  onLoginAdmin,
  onLogoutAdmin,
  onSaveConfig,
  onSaveTrip,
  onDeleteTrip,
  onSaveOrder,
  onDeleteOrder,
  onSaveUser,
  onDeleteUser,
  onSaveAiMemory,
  onDeleteAiMemory,
  onNotify,
}) {
  const [adminInput, setAdminInput] = useState('');
  const [loginError, setLoginError] = useState('');
  const [tab, setTab] = useState('trips'); // 'trips' | 'all_orders' | 'users' | 'tariffs' | 'branding' | 'settings'
  const [activeTripId, setActiveTripId] = useState(null);

  // Create Trip Form
  const [newTrip, setNewTrip] = useState({
    name: '',
    tripDatesLabel: '',
    cutoffDate: '',
    arrivalDate: '',
    travelers: 2,
  });

  // Global Orders Search
  const [globalSearch, setGlobalSearch] = useState('');

  // Branding & Settings drafts
  const [brandDraft, setBrandDraft] = useState({
    logoUrl: config.branding?.logoUrl || '/logo.png',
    heroPhotoUrl: config.branding?.heroPhotoUrl || '',
    secondaryPhotoUrl: config.branding?.secondaryPhotoUrl || '',
    instagramUrl: config.instagramUrl || '',
    instagramHandle: config.instagramHandle || '',
  });
  const [uploadingField, setUploadingField] = useState(null);

  const [cfgDraft, setCfgDraft] = useState(config);

  const activeTrip = useMemo(
    () => trips.find((t) => t.id === activeTripId) || null,
    [trips, activeTripId]
  );

  // Admin Login Gate
  if (!isAdmin) {
    const handleSubmitLogin = (e) => {
      e.preventDefault();
      if (adminInput.trim() === (config.adminCode || 'wecarryon2026')) {
        setLoginError('');
        setAdminInput('');
        onLoginAdmin();
      } else {
        setLoginError('Código administrativo incorrecto.');
      }
    };

    return (
      <div className="max-w-md mx-auto bg-white rounded-3xl border border-slate-200 p-8 shadow-sm space-y-5">
        <div className="w-14 h-14 rounded-2xl bg-brand-100 text-brand-700 flex items-center justify-center mx-auto">
          <ShieldCheck className="w-7 h-7" />
        </div>
        <div className="text-center">
          <h1 className="text-2xl font-extrabold text-slate-900">Panel de Administrador</h1>
          <p className="text-sm text-slate-500 mt-1">
            Ingresa tu código administrativo para gestionar viajes, pedidos, usuarios y tarifas.
          </p>
        </div>

        <form onSubmit={handleSubmitLogin} className="space-y-4">
          <div className="relative">
            <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="password"
              required
              value={adminInput}
              onChange={(e) => setAdminInput(e.target.value)}
              placeholder="Código administrativo"
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-brand-500 outline-none"
            />
          </div>
          {loginError && (
            <div className="text-xs font-bold text-rose-600 bg-rose-50 border border-rose-200 p-2.5 rounded-xl">
              {loginError}
            </div>
          )}
          <button
            type="submit"
            className="w-full py-3 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-sm shadow-sm transition"
          >
            Entrar al Panel Admin
          </button>
        </form>
      </div>
    );
  }

  // Handlers
  const handleCreateTrip = async (e) => {
    e.preventDefault();
    if (!newTrip.name.trim() || !newTrip.cutoffDate || !newTrip.arrivalDate) return;
    const created = {
      id: generateId('trip'),
      name: newTrip.name.trim(),
      tripDatesLabel: newTrip.tripDatesLabel.trim(),
      cutoffDate: newTrip.cutoffDate,
      arrivalDate: newTrip.arrivalDate,
      travelers: Math.max(1, parseInt(newTrip.travelers, 10) || 1),
      status: 'open',
      expenses: [],
      customQuotas: {},
      createdAt: new Date().toISOString(),
    };
    await onSaveTrip(created);
    setNewTrip({ name: '', tripDatesLabel: '', cutoffDate: '', arrivalDate: '', travelers: 2 });
    onNotify?.(`Viaje "${created.name}" creado correctamente.`);
  };

  const handleToggleTripStatus = async (trip) => {
    const nextStatus = trip.status === 'open' ? 'closed' : 'open';
    await onSaveTrip({ ...trip, status: nextStatus });
    onNotify?.(`Viaje "${trip.name}" marcado como ${nextStatus === 'open' ? 'Abierto' : 'Cerrado'}.`);
  };

  const handleUploadBrandPhoto = async (field, e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingField(field);
    try {
      const res = await uploadImageToCloudinary(file, config.cloudinary);
      if (res.ok) {
        setBrandDraft((prev) => ({ ...prev, [field]: res.url }));
        onNotify?.('Imagen subida a Cloudinary. Pulsa "Guardar cambios" para aplicarla.');
      } else {
        onNotify?.(`Error subiendo imagen: ${res.error}`, 'error');
      }
    } finally {
      setUploadingField(null);
    }
  };

  const handleSaveBranding = async (e) => {
    e.preventDefault();
    await onSaveConfig({
      ...config,
      instagramUrl: brandDraft.instagramUrl.trim(),
      instagramHandle: brandDraft.instagramHandle.trim() || '@wecarryon.pe',
      branding: {
        ...config.branding,
        logoUrl: brandDraft.logoUrl.trim() || '/logo.png',
        heroPhotoUrl: brandDraft.heroPhotoUrl.trim(),
        secondaryPhotoUrl: brandDraft.secondaryPhotoUrl.trim(),
      },
    });
    onNotify?.('Logo, fotos web e Instagram actualizados.');
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    await onSaveConfig({
      ...config,
      ...cfgDraft,
      tariffs: config.tariffs,
      quotaLimits: config.quotaLimits,
      branding: config.branding,
    });
    onNotify?.('Configuración guardada en la nube.');
  };

  const globalFilteredOrders = orders.filter((o) => {
    const q = globalSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      (o.orderCode || '').toLowerCase().includes(q) ||
      (o.clientName || '').toLowerCase().includes(q) ||
      (o.clientDni || '').toLowerCase().includes(q) ||
      (o.clientEmail || '').toLowerCase().includes(q)
    );
  });

  // If currently inside a specific Trip Workspace
  if (tab === 'trips' && activeTrip) {
    return (
      <TripWorkspace
        trip={activeTrip}
        config={config}
        orders={orders}
        users={users}
        onBack={() => setActiveTripId(null)}
        onSaveTrip={onSaveTrip}
        onSaveOrder={onSaveOrder}
        onDeleteOrder={onDeleteOrder}
        onSaveAiMemory={onSaveAiMemory}
        onNotify={onNotify}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Admin Top Header */}
      <div className="no-print bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-brand-600 text-white flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-slate-900">Panel Administrador</h1>
            <p className="text-xs text-slate-500">
              Todo se gestiona en dólares (USD) y organizado dentro de cada viaje.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onLogoutAdmin}
          className="px-3.5 py-2 rounded-xl border border-slate-300 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 text-slate-600 text-xs font-bold flex items-center gap-1.5 transition"
        >
          <LogOut className="w-4 h-4" />
          <span>Salir de Admin</span>
        </button>
      </div>

      {/* 6 ADMIN TABS */}
      <div className="no-print flex flex-wrap gap-1.5 bg-white p-1.5 rounded-2xl border border-slate-200 shadow-sm">
        {[
          { id: 'trips', label: 'Viajes', icon: Plane },
          { id: 'all_orders', label: 'Todos los Pedidos', icon: Package },
          { id: 'users', label: 'Usuarios', icon: Users },
          { id: 'tariffs', label: 'Tarifario Interno', icon: Tag },
          { id: 'branding', label: 'Logo y Fotos Web', icon: ImageIcon },
          { id: 'settings', label: 'Configuración', icon: Settings },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTab(item.id);
                if (item.id === 'branding') {
                  setBrandDraft({
                    logoUrl: config.branding?.logoUrl || '/logo.png',
                    heroPhotoUrl: config.branding?.heroPhotoUrl || '',
                    secondaryPhotoUrl: config.branding?.secondaryPhotoUrl || '',
                    instagramUrl: config.instagramUrl || '',
                    instagramHandle: config.instagramHandle || '',
                  });
                }
                if (item.id === 'settings') {
                  setCfgDraft(config);
                }
              }}
              className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1.5 transition ${
                active
                  ? 'bg-brand-600 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: VIAJES */}
      {tab === 'trips' && (
        <div className="grid lg:grid-cols-12 gap-6">
          {/* Create Trip Form */}
          <form
            onSubmit={handleCreateTrip}
            className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3.5 h-fit"
          >
            <h2 className="font-extrabold text-slate-900 flex items-center gap-2">
              <Plus className="w-5 h-5 text-brand-600" />
              <span>Crear Nuevo Viaje</span>
            </h2>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Nombre del viaje *
              </label>
              <input
                type="text"
                required
                placeholder="Ej. Viaje Marzo 2027"
                value={newTrip.name}
                onChange={(e) => setNewTrip({ ...newTrip, name: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Fechas del viaje (texto opcional)
              </label>
              <input
                type="text"
                placeholder="Ej. Del 10 al 14 de marzo"
                value={newTrip.tripDatesLabel}
                onChange={(e) => setNewTrip({ ...newTrip, tripDatesLabel: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Cierre almacén USA *
                </label>
                <input
                  type="date"
                  required
                  value={newTrip.cutoffDate}
                  onChange={(e) => setNewTrip({ ...newTrip, cutoffDate: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Llegada a Lima *
                </label>
                <input
                  type="date"
                  required
                  value={newTrip.arrivalDate}
                  onChange={(e) => setNewTrip({ ...newTrip, arrivalDate: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Número de personas que viajan * (calcula cupos)
              </label>
              <input
                type="number"
                min="1"
                max="30"
                required
                value={newTrip.travelers}
                onChange={(e) => setNewTrip({ ...newTrip, travelers: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-sm transition"
            >
              Crear Viaje
            </button>
          </form>

          {/* Trips List */}
          <div className="lg:col-span-8 space-y-4">
            {trips.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-500 text-sm">
                Aún no hay viajes creados. Crea tu primer viaje a la izquierda.
              </div>
            ) : (
              trips.map((trip) => {
                const tOrders = orders.filter((o) => o.tripId === trip.id);
                const tBilled = tOrders.reduce((s, o) => s + (Number(o.totalFee) || 0), 0);
                const tExpenses = (trip.expenses || []).reduce(
                  (s, e) => s + (Number(e.amount) || 0),
                  0
                );
                return (
                  <div
                    key={trip.id}
                    className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-extrabold text-lg text-slate-900">{trip.name}</h3>
                        <span
                          className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${
                            trip.status === 'open'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          {trip.status === 'open' ? 'Abierto' : 'Cerrado'}
                        </span>
                      </div>
                      <div className="text-xs text-slate-600">
                        Cierre USA: <strong>{formatDateShort(trip.cutoffDate)}</strong> • Llegada Lima:{' '}
                        <strong>{formatDateShort(trip.arrivalDate)}</strong> • Viajeros:{' '}
                        <strong>{trip.travelers}</strong>
                      </div>
                      <div className="text-xs text-slate-500 flex flex-wrap gap-3 pt-1">
                        <span>
                          Pedidos: <strong className="text-slate-800">{tOrders.length}</strong>
                        </span>
                        <span>
                          Facturado: <strong className="text-brand-700">{formatUSD(tBilled)}</strong>
                        </span>
                        <span>
                          Gastos: <strong className="text-rose-600">{formatUSD(tExpenses)}</strong>
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setActiveTripId(trip.id)}
                        className="px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs sm:text-sm inline-flex items-center gap-1.5 shadow-sm transition"
                      >
                        <span>Entrar al viaje</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleToggleTripStatus(trip)}
                        className="px-3 py-2.5 rounded-xl border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-bold"
                      >
                        {trip.status === 'open' ? 'Cerrar' : 'Reabrir'}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`¿Eliminar el viaje "${trip.name}"?`)) {
                            onDeleteTrip(trip.id);
                          }
                        }}
                        className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                        title="Eliminar viaje"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* TAB 2: TODOS LOS PEDIDOS (BUSCADOR GLOBAL) */}
      {tab === 'all_orders' && (
        <div className="space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              placeholder="Buscador global por código WCO-XXXXX, cliente, DNI o correo..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>

          {globalFilteredOrders.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-500 text-sm">
              No se encontraron pedidos.
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                    <th className="px-4 py-3">Código</th>
                    <th className="px-4 py-3">Viaje</th>
                    <th className="px-4 py-3">Cliente / DNI</th>
                    <th className="px-4 py-3">Estado</th>
                    <th className="px-4 py-3">Total USD</th>
                    <th className="px-4 py-3 text-right">Ir al viaje</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {globalFilteredOrders.map((o) => {
                    const trip = trips.find((t) => t.id === o.tripId);
                    return (
                      <tr key={o.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-extrabold text-brand-700 text-xs">
                          {o.orderCode}
                        </td>
                        <td className="px-4 py-3 text-xs font-semibold text-slate-700">
                          {trip?.name || o.tripName}
                        </td>
                        <td className="px-4 py-3 text-xs">
                          <div className="font-bold text-slate-900">{o.clientName}</div>
                          <div className="text-slate-500">DNI: {o.clientDni || '-'}</div>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${getStatusBadgeClasses(
                              o.status
                            )}`}
                          >
                            {o.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-bold text-slate-900 text-xs">
                          {formatUSD(o.totalFee)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {trip && (
                            <button
                              type="button"
                              onClick={() => {
                                setTab('trips');
                                setActiveTripId(trip.id);
                              }}
                              className="px-3 py-1.5 rounded-lg bg-brand-50 hover:bg-brand-100 text-brand-800 text-xs font-bold"
                            >
                              Abrir viaje
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: USUARIOS */}
      {tab === 'users' && (
        <AdminUsersTab
          users={users}
          orders={orders}
          onSaveUser={onSaveUser}
          onDeleteUser={onDeleteUser}
          onNotify={onNotify}
        />
      )}

      {/* TAB 4: TARIFARIO INTERNO + MEMORIA IA */}
      {tab === 'tariffs' && (
        <AdminTariffsTab
          config={config}
          aiMemory={aiMemory}
          onSaveConfig={onSaveConfig}
          onSaveAiMemory={onSaveAiMemory}
          onDeleteAiMemory={onDeleteAiMemory}
          onNotify={onNotify}
        />
      )}

      {/* TAB 5: LOGO Y FOTOS WEB */}
      {tab === 'branding' && (
        <form
          onSubmit={handleSaveBranding}
          className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5 max-w-3xl"
        >
          <h2 className="text-lg font-extrabold text-slate-900">Logo, Fotos de Portada e Instagram</h2>

          {[
            { key: 'logoUrl', label: 'Logo superior de la web' },
            { key: 'heroPhotoUrl', label: 'Foto principal (fondo del banner de Inicio)' },
            { key: 'secondaryPhotoUrl', label: 'Foto secundaria (tarjeta de portada)' },
          ].map((item) => (
            <div key={item.key} className="space-y-2 pb-4 border-b border-slate-100">
              <label className="block text-xs font-bold text-slate-700">{item.label}</label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={brandDraft[item.key]}
                  onChange={(e) => setBrandDraft({ ...brandDraft, [item.key]: e.target.value })}
                  placeholder="URL de imagen o sube un archivo"
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
                <label className="cursor-pointer px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0">
                  {uploadingField === item.key ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Upload className="w-4 h-4" />
                  )}
                  <span>Subir foto</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleUploadBrandPhoto(item.key, e)}
                  />
                </label>
              </div>
              {brandDraft[item.key] && (
                <img
                  src={brandDraft[item.key]}
                  alt={item.label}
                  className="h-20 rounded-xl border border-slate-200 object-cover mt-1"
                />
              )}
            </div>
          ))}

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Enlace de Instagram
              </label>
              <input
                type="url"
                value={brandDraft.instagramUrl}
                onChange={(e) => setBrandDraft({ ...brandDraft, instagramUrl: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Usuario de Instagram
              </label>
              <input
                type="text"
                value={brandDraft.instagramHandle}
                onChange={(e) => setBrandDraft({ ...brandDraft, instagramHandle: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            className="px-6 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-sm inline-flex items-center gap-2"
          >
            <Save className="w-4 h-4" />
            <span>Guardar Logo y Fotos Web</span>
          </button>
        </form>
      )}

      {/* TAB 6: CONFIGURACIÓN */}
      {tab === 'settings' && (
        <form onSubmit={handleSaveSettings} className="space-y-5 max-w-4xl">
          {/* Business & Security */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <h2 className="text-base font-extrabold text-slate-900">
              Datos del Negocio y Acceso Admin
            </h2>
            <div className="grid sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Código de Administrador
                </label>
                <input
                  type="text"
                  required
                  value={cfgDraft.adminCode || ''}
                  onChange={(e) => setCfgDraft({ ...cfgDraft, adminCode: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  WhatsApp (solo números con 51)
                </label>
                <input
                  type="text"
                  value={cfgDraft.whatsappNumber || ''}
                  onChange={(e) => setCfgDraft({ ...cfgDraft, whatsappNumber: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  WhatsApp visible
                </label>
                <input
                  type="text"
                  value={cfgDraft.whatsappDisplay || ''}
                  onChange={(e) => setCfgDraft({ ...cfgDraft, whatsappDisplay: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Dirección de Recojo en Santiago de Surco
                </label>
                <input
                  type="text"
                  value={cfgDraft.surcoAddress || ''}
                  onChange={(e) => setCfgDraft({ ...cfgDraft, surcoAddress: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Referencia de Recojo en Surco
                </label>
                <input
                  type="text"
                  value={cfgDraft.surcoReference || ''}
                  onChange={(e) => setCfgDraft({ ...cfgDraft, surcoReference: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            </div>
          </div>

          {/* USA Warehouse */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <h2 className="text-base font-extrabold text-slate-900">
              Dirección de Almacén en EE. UU.
            </h2>
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Nombre destinatario obligatorio
                </label>
                <input
                  type="text"
                  value={cfgDraft.usaAddress?.recipientName || ''}
                  onChange={(e) =>
                    setCfgDraft({
                      ...cfgDraft,
                      usaAddress: { ...cfgDraft.usaAddress, recipientName: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Calle</label>
                <input
                  type="text"
                  value={cfgDraft.usaAddress?.street || ''}
                  onChange={(e) =>
                    setCfgDraft({
                      ...cfgDraft,
                      usaAddress: { ...cfgDraft.usaAddress, street: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Ciudad, Estado y ZIP
                </label>
                <input
                  type="text"
                  value={cfgDraft.usaAddress?.cityStateZip || ''}
                  onChange={(e) =>
                    setCfgDraft({
                      ...cfgDraft,
                      usaAddress: { ...cfgDraft.usaAddress, cityStateZip: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Teléfono en EE. UU.
                </label>
                <input
                  type="text"
                  value={cfgDraft.usaAddress?.phone || ''}
                  onChange={(e) =>
                    setCfgDraft({
                      ...cfgDraft,
                      usaAddress: { ...cfgDraft.usaAddress, phone: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Horario de recepción en almacén
              </label>
              <input
                type="text"
                value={cfgDraft.usaAddress?.hours || ''}
                onChange={(e) =>
                  setCfgDraft({
                    ...cfgDraft,
                    usaAddress: { ...cfgDraft.usaAddress, hours: e.target.value },
                  })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </div>

          {/* Cloud Integrations: Firebase, Cloudinary, EmailJS */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
            <h2 className="text-base font-extrabold text-slate-900">
              Conexiones en la Nube (Cloudinary, EmailJS y Firebase)
            </h2>

            <div className="grid sm:grid-cols-2 gap-3 pb-4 border-b border-slate-100">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Cloudinary Cloud Name
                </label>
                <input
                  type="text"
                  value={cfgDraft.cloudinary?.cloudName || ''}
                  onChange={(e) =>
                    setCfgDraft({
                      ...cfgDraft,
                      cloudinary: { ...cfgDraft.cloudinary, cloudName: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Cloudinary Upload Preset (Unsigned)
                </label>
                <input
                  type="text"
                  value={cfgDraft.cloudinary?.uploadPreset || ''}
                  onChange={(e) =>
                    setCfgDraft({
                      ...cfgDraft,
                      cloudinary: { ...cfgDraft.cloudinary, uploadPreset: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3 pb-4 border-b border-slate-100">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  EmailJS Service ID
                </label>
                <input
                  type="text"
                  value={cfgDraft.emailjs?.serviceId || ''}
                  onChange={(e) =>
                    setCfgDraft({
                      ...cfgDraft,
                      emailjs: { ...cfgDraft.emailjs, serviceId: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  EmailJS Public Key
                </label>
                <input
                  type="text"
                  value={cfgDraft.emailjs?.publicKey || ''}
                  onChange={(e) =>
                    setCfgDraft({
                      ...cfgDraft,
                      emailjs: { ...cfgDraft.emailjs, publicKey: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  EmailJS Template ID (Pedido Recibido)
                </label>
                <input
                  type="text"
                  value={cfgDraft.emailjs?.templateReceived || ''}
                  onChange={(e) =>
                    setCfgDraft({
                      ...cfgDraft,
                      emailjs: { ...cfgDraft.emailjs, templateReceived: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  EmailJS Template ID (Listo en Lima)
                </label>
                <input
                  type="text"
                  value={cfgDraft.emailjs?.templateReady || ''}
                  onChange={(e) =>
                    setCfgDraft({
                      ...cfgDraft,
                      emailjs: { ...cfgDraft.emailjs, templateReady: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Firebase Project ID
                </label>
                <input
                  type="text"
                  value={cfgDraft.firebase?.projectId || ''}
                  onChange={(e) =>
                    setCfgDraft({
                      ...cfgDraft,
                      firebase: { ...cfgDraft.firebase, projectId: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Firebase API Key
                </label>
                <input
                  type="text"
                  value={cfgDraft.firebase?.apiKey || ''}
                  onChange={(e) =>
                    setCfgDraft({
                      ...cfgDraft,
                      firebase: { ...cfgDraft.firebase, apiKey: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono"
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            className="px-6 py-3 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-extrabold text-sm inline-flex items-center gap-2 shadow-sm"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Guardar Configuración</span>
          </button>
        </form>
      )}
    </div>
  );
}

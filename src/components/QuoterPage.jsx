import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  Sparkles,
  Plus,
  Trash2,
  Link2,
  List,
  AlertTriangle,
  CheckCircle2,
  MapPin,
  Truck,
  MessageCircle,
  ArrowRight,
  Loader2,
  User,
  ShoppingBag,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import {
  PROVINCE_AGENCIES,
  TARIFF_CATEGORIES,
} from '../data/defaults';
import {
  buildWhatsAppLink,
  checkQuotaAvailability,
  formatDateShort,
  formatUSD,
  generateId,
  generateOrderCode,
  getNextOpenTrip,
} from '../utils/helpers';
import { runHybridAIQuote } from '../services/aiQuoter';

export default function QuoterPage({
  config,
  trips,
  orders,
  aiMemory,
  currentUser,
  selectedTripId,
  setSelectedTripId,
  onOpenAuth,
  onSaveUser,
  onCreateOrder,
  onGoToOrders,
}) {
  const openTrips = useMemo(() => trips.filter((t) => t.status === 'open'), [trips]);
  const activeTrip =
    openTrips.find((t) => t.id === selectedTripId) || openTrips[0] || null;

  useEffect(() => {
    if (!selectedTripId && openTrips[0]) {
      setSelectedTripId(openTrips[0].id);
    }
  }, [selectedTripId, openTrips, setSelectedTripId]);

  const publicTariffs = useMemo(
    () => (config.tariffs || []).filter((t) => !t.adminOnly),
    [config.tariffs]
  );

  // DEFAULT & MAIN MODE: Smart Automatic AI Quoter
  const [aiUrl, setAiUrl] = useState('');
  const [aiDescription, setAiDescription] = useState('');
  const [aiQty, setAiQty] = useState(1);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiPreview, setAiPreview] = useState(null);
  const latestRequestRef = useRef(0);

  // Optional secondary manual list (hidden by default)
  const [showManualCatalog, setShowManualCatalog] = useState(false);
  const [selectedTariffId, setSelectedTariffId] = useState('');
  const [catalogQty, setCatalogQty] = useState(1);
  const [catalogLink, setCatalogLink] = useState('');
  const [catalogNotes, setCatalogNotes] = useState('');

  // Cart & alerts
  const [cart, setCart] = useState([]);
  const [quotaError, setQuotaError] = useState('');
  const [formError, setFormError] = useState('');

  // Delivery state
  const [deliveryType, setDeliveryType] = useState('surco');
  const [prov, setProv] = useState({
    recipientName: '',
    phone: '',
    dni: '',
    departamento: '',
    ciudad: '',
    provincia: '',
    agency: '',
    otherAgency: '',
    address: '',
    references: '',
  });

  // Client profile fields
  const [clientName, setClientName] = useState('');
  const [clientDni, setClientDni] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (currentUser) {
      setClientName(currentUser.fullName || '');
      setClientDni(currentUser.dni || '');
      setClientPhone(currentUser.phone || '');
      setClientEmail(currentUser.email || '');
      setProv((prev) => ({
        ...prev,
        recipientName: prev.recipientName || currentUser.fullName || '',
        phone: prev.phone || currentUser.phone || '',
        dni: prev.dni || currentUser.dni || '',
      }));
    }
  }, [currentUser]);

  const nextTrip = activeTrip ? getNextOpenTrip(trips, activeTrip.id) : null;

  const handleSwitchToNextTrip = () => {
    if (nextTrip) {
      setSelectedTripId(nextTrip.id);
      setQuotaError('');
      setCart([]);
    }
  };

  // Core AI analysis runner
  const executeAIQuote = async (descValue, urlValue) => {
    const cleanDesc = (descValue || '').trim();
    const cleanUrl = (urlValue || '').trim();
    if (!cleanDesc && !cleanUrl) {
      setAiPreview(null);
      return null;
    }

    const reqId = ++latestRequestRef.current;
    setAiLoading(true);
    setFormError('');
    try {
      const result = await runHybridAIQuote({
        query: cleanDesc,
        url: cleanUrl,
        tariffs: config.tariffs,
        memory: aiMemory,
      });
      if (reqId === latestRequestRef.current) {
        setAiPreview(result);
        setAiLoading(false);
      }
      return result;
    } catch (_) {
      if (reqId === latestRequestRef.current) {
        setAiLoading(false);
      }
      return null;
    }
  };

  // AUTOMATIC DEBOUNCED QUOTE: quotes automatically ~900ms after typing or pasting a link!
  useEffect(() => {
    const hasDesc = aiDescription.trim().length >= 3;
    const hasUrl = aiUrl.trim().length >= 8 && aiUrl.includes('.');
    if (!hasDesc && !hasUrl) {
      setAiPreview(null);
      return;
    }

    const timer = setTimeout(() => {
      executeAIQuote(aiDescription, aiUrl);
    }, 900);

    return () => clearTimeout(timer);
  }, [aiDescription, aiUrl]);

  // Add AI-detected item to cart (or analyze & add in 1 click)
  const addDetectedResultToCart = (resultObj) => {
    setQuotaError('');
    setFormError('');
    if (!activeTrip) {
      setFormError('No hay viajes abiertos disponibles en este momento.');
      return;
    }
    if (!resultObj) return;

    const qty = Math.max(1, parseInt(aiQty, 10) || 1);

    const quotaCheck = checkQuotaAvailability({
      trip: activeTrip,
      allOrders: orders,
      baseLimits: config.quotaLimits,
      cartItems: cart,
      quotaKey: resultObj.quotaKey,
      addingQty: qty,
    });
    if (!quotaCheck.allowed) {
      setQuotaError(quotaCheck.message);
      return;
    }

    const isPorCotizar = resultObj.status === 'por_cotizar' || Number(resultObj.unitFee) <= 0;
    const unitFee = isPorCotizar ? 0 : Number(resultObj.unitFee);

    setCart((prev) => [
      ...prev,
      {
        id: generateId('itm'),
        name: resultObj.productName || aiDescription.trim() || 'Producto de USA',
        category: resultObj.category || 'PESO Y MISCELÁNEOS',
        quantity: qty,
        unitFee,
        subtotal: unitFee * qty,
        quotaKey: resultObj.quotaKey || null,
        link: aiUrl.trim(),
        customsWarning: Boolean(resultObj.customsWarning),
        isPorCotizar,
        source: resultObj.source || 'gemini_ai',
      },
    ]);

    latestRequestRef.current += 1;
    setAiUrl('');
    setAiDescription('');
    setAiQty(1);
    setAiPreview(null);
  };

  const handleQuickQuoteAndAdd = async () => {
    if (!aiDescription.trim() && !aiUrl.trim()) {
      setFormError('Escribe qué producto deseas traer o pega el enlace de la tienda en EE. UU.');
      return;
    }
    if (aiPreview && !aiLoading) {
      addDetectedResultToCart(aiPreview);
      return;
    }
    const fresh = await executeAIQuote(aiDescription, aiUrl);
    if (fresh) {
      addDetectedResultToCart(fresh);
    }
  };

  // Optional Manual Catalog Add
  const handleAddFromCatalog = () => {
    setQuotaError('');
    setFormError('');
    if (!activeTrip) {
      setFormError('No hay viajes abiertos disponibles en este momento.');
      return;
    }
    const tariff = publicTariffs.find((t) => t.id === selectedTariffId);
    if (!tariff) {
      setFormError('Selecciona un tipo de artículo de la lista.');
      return;
    }
    const qty = Math.max(1, parseInt(catalogQty, 10) || 1);

    const quotaCheck = checkQuotaAvailability({
      trip: activeTrip,
      allOrders: orders,
      baseLimits: config.quotaLimits,
      cartItems: cart,
      quotaKey: tariff.quotaKey,
      addingQty: qty,
    });
    if (!quotaCheck.allowed) {
      setQuotaError(quotaCheck.message);
      return;
    }

    const isPorCotizar = Boolean(tariff.forcePorCotizar || Number(tariff.price) <= 0);

    setCart((prev) => [
      ...prev,
      {
        id: generateId('itm'),
        name: catalogNotes.trim() ? `${tariff.name} — ${catalogNotes.trim()}` : tariff.name,
        tariffId: tariff.id,
        category: tariff.category,
        quantity: qty,
        unitFee: isPorCotizar ? 0 : Number(tariff.price),
        subtotal: isPorCotizar ? 0 : Number(tariff.price) * qty,
        quotaKey: tariff.quotaKey || null,
        link: catalogLink.trim(),
        customsWarning: Boolean(tariff.customsWarning),
        isPorCotizar,
        source: 'catalog',
      },
    ]);
    setSelectedTariffId('');
    setCatalogQty(1);
    setCatalogLink('');
    setCatalogNotes('');
  };

  const removeCartItem = (id) => {
    setCart((prev) => prev.filter((item) => item.id !== id));
    setQuotaError('');
  };

  const totalEstimatedUSD = cart.reduce((sum, item) => sum + (Number(item.subtotal) || 0), 0);
  const hasPorCotizar = cart.some((item) => item.isPorCotizar);
  const hasCustomsWarning = cart.some((item) => item.customsWarning);

  const handleConfirmOrder = async (e) => {
    e.preventDefault();
    setFormError('');
    setQuotaError('');

    if (!activeTrip) {
      setFormError('Selecciona un viaje abierto.');
      return;
    }
    if (cart.length === 0) {
      setFormError('Agrega al menos un artículo a tu encargo antes de confirmar.');
      return;
    }

    if (!currentUser) {
      onOpenAuth('register');
      return;
    }

    if (!clientName.trim() || !clientDni.trim() || !clientPhone.trim() || !clientEmail.trim()) {
      setFormError(
        'Completa tus datos obligatorios: Nombre completo, DNI, Teléfono celular y Correo.'
      );
      return;
    }

    const byQuota = {};
    cart.forEach((item) => {
      if (item.quotaKey) {
        byQuota[item.quotaKey] = (byQuota[item.quotaKey] || 0) + (Number(item.quantity) || 1);
      }
    });
    for (const [qKey, totalQty] of Object.entries(byQuota)) {
      const check = checkQuotaAvailability({
        trip: activeTrip,
        allOrders: orders,
        baseLimits: config.quotaLimits,
        cartItems: [],
        quotaKey: qKey,
        addingQty: totalQty,
      });
      if (!check.allowed) {
        setQuotaError(check.message);
        return;
      }
    }

    if (deliveryType === 'provincia') {
      const requiredFields = [
        ['recipientName', 'Nombre completo del destinatario'],
        ['phone', 'Número de teléfono'],
        ['dni', 'DNI'],
        ['departamento', 'Departamento'],
        ['ciudad', 'Ciudad'],
        ['provincia', 'Provincia'],
        ['agency', 'Agencia o método de entrega'],
        ['address', 'Dirección exacta de entrega'],
        ['references', 'Referencias de ubicación'],
      ];
      for (const [key, label] of requiredFields) {
        if (!String(prov[key] || '').trim()) {
          setFormError(`Envío a Provincia: falta completar "${label}".`);
          return;
        }
      }
      if (prov.agency === 'Otra opción' && !prov.otherAgency.trim()) {
        setFormError('Seleccionaste "Otra opción": debes escribir cuál es el método o agencia de entrega.');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (
        currentUser.fullName !== clientName.trim() ||
        currentUser.dni !== clientDni.trim() ||
        currentUser.phone !== clientPhone.trim()
      ) {
        await onSaveUser({
          ...currentUser,
          fullName: clientName.trim(),
          dni: clientDni.trim(),
          phone: clientPhone.trim(),
          updatedAt: new Date().toISOString(),
        });
      }

      const orderCode = generateOrderCode(orders);
      const newOrder = {
        id: generateId('ord'),
        orderCode,
        tripId: activeTrip.id,
        tripName: activeTrip.name,
        userId: currentUser.id,
        clientName: clientName.trim(),
        clientDni: clientDni.trim(),
        clientPhone: clientPhone.trim(),
        clientEmail: clientEmail.trim().toLowerCase(),
        items: cart,
        totalFee: totalEstimatedUSD,
        weightGrams: 0,
        status: hasPorCotizar ? 'Por Cotizar' : 'Cotizado',
        paid: false,
        deliveryType,
        provinceData: deliveryType === 'provincia' ? { ...prov } : null,
        receiptUrl: '',
        notes: '',
        source: 'web',
        createdAt: new Date().toISOString(),
      };

      await onCreateOrder(newOrder);
      setCart([]);
      onGoToOrders();
    } catch (err) {
      setFormError('No se pudo registrar el pedido. Verifica tu conexión e intenta nuevamente.');
    } finally {
      setSubmitting(false);
    }
  };

  const customsWaHref = buildWhatsAppLink(
    config.whatsappNumber,
    'Hola We Carry On, estoy cotizando un artículo especial (lente, cámara, dron o repuesto) y quiero consultar evaluación arancelaria.'
  );

  const safeQty = Math.max(1, parseInt(aiQty, 10) || 1);

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Page Title */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-brand-600">
            <Sparkles className="w-3.5 h-3.5" />
            Cotizador Automático con IA
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-0.5">
            Cotizar Encargo de USA
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Solo escribe qué producto quieres traer o pega el enlace de la tienda en EE. UU. Nuestra IA lo identifica automáticamente y calcula tu servicio en dólares (USD).
          </p>
        </div>

        {!currentUser && (
          <button
            type="button"
            onClick={() => onOpenAuth('login')}
            className="px-4 py-2.5 rounded-xl bg-brand-50 hover:bg-brand-100 text-brand-800 border border-brand-200 font-bold text-sm flex items-center gap-2 shrink-0 transition"
          >
            <User className="w-4 h-4" />
            <span>Iniciar sesión / Registrarme</span>
          </button>
        )}
      </div>

      {/* STEP 1: SELECT TRIP */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-3">
        <label className="block text-sm font-bold text-slate-900">
          1. Selecciona el viaje para tu encargo
        </label>
        {openTrips.length === 0 ? (
          <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-sm">
            Actualmente no hay viajes abiertos. Contáctanos por WhatsApp para conocer la próxima fecha.
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 gap-3">
            {openTrips.map((trip) => {
              const selected = activeTrip?.id === trip.id;
              return (
                <button
                  key={trip.id}
                  type="button"
                  onClick={() => {
                    setSelectedTripId(trip.id);
                    setQuotaError('');
                  }}
                  className={`text-left p-4 rounded-xl border-2 transition ${
                    selected
                      ? 'border-brand-600 bg-brand-50/70 shadow-sm'
                      : 'border-slate-200 hover:border-brand-300 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-extrabold text-slate-900">{trip.name}</span>
                    {selected && <CheckCircle2 className="w-5 h-5 text-brand-600 shrink-0" />}
                  </div>
                  <div className="text-xs text-slate-600 mt-1.5 space-y-0.5">
                    <div>Cierre almacén USA: <strong>{formatDateShort(trip.cutoffDate)}</strong></div>
                    <div>Llegada a Lima: <strong>{formatDateShort(trip.arrivalDate)}</strong></div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* QUOTA BLOCK ERROR BANNER */}
      {quotaError && (
        <div className="p-4 sm:p-5 rounded-2xl bg-rose-50 border-2 border-rose-300 text-rose-900 space-y-3 shadow-sm">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-sm sm:text-base">{quotaError}</p>
              <p className="text-xs text-rose-700 mt-1">
                Para cumplir con los límites de equipaje por viajero, no es posible sumar más unidades de esta categoría en este viaje.
              </p>
            </div>
          </div>
          {nextTrip ? (
            <button
              type="button"
              onClick={handleSwitchToNextTrip}
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs sm:text-sm inline-flex items-center gap-2 transition"
            >
              <span>Cambiar al siguiente viaje abierto ({nextTrip.name})</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <a
              href={buildWhatsAppLink(
                config.whatsappNumber,
                `Hola We Carry On, el cupo en ${activeTrip?.name || 'este viaje'} se llenó para mi artículo. ¿Cuándo abren el siguiente viaje?`
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm inline-flex items-center gap-2 transition"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Consultar próximo viaje por WhatsApp</span>
            </a>
          )}
        </div>
      )}

      {/* STEP 2: AUTOMATIC AI QUOTER (DEFAULT, NO GIANT LIST REQUIRED) */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-brand-600" />
              <span>2. ¿Qué producto quieres traer de EE. UU.?</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Escribe el nombre del producto o pega el enlace de compra. La IA lo detecta y cotiza automáticamente al instante.
            </p>
          </div>
        </div>

        <div className="grid sm:grid-cols-12 gap-3">
          <div className="sm:col-span-5">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              ¿Qué producto es? (ej. iPhone 16 Pro, Nike Air Force, Stanley 40oz)
            </label>
            <input
              type="text"
              value={aiDescription}
              onChange={(e) => setAiDescription(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleQuickQuoteAndAdd();
                }
              }}
              placeholder="Escribe el producto aquí..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-brand-500 outline-none"
            />
          </div>

          <div className="sm:col-span-5">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Enlace de tienda en EE. UU. (opcional pero recomendado)
            </label>
            <div className="relative">
              <Link2 className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="text"
                value={aiUrl}
                onChange={(e) => setAiUrl(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleQuickQuoteAndAdd();
                  }
                }}
                placeholder="https://www.amazon.com/..."
                className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-brand-500 outline-none"
              />
            </div>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Cantidad
            </label>
            <input
              type="number"
              min="1"
              max="50"
              value={aiQty}
              onChange={(e) => setAiQty(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-brand-500 outline-none"
            />
          </div>
        </div>

        {/* Live Automatic AI Status / Preview */}
        {aiLoading && (
          <div className="p-3.5 rounded-xl bg-brand-50 border border-brand-200 text-brand-800 text-xs sm:text-sm font-semibold flex items-center gap-2.5">
            <Loader2 className="w-4 h-4 animate-spin text-brand-600 shrink-0" />
            <span>Identificando producto y calculando el servicio automáticamente...</span>
          </div>
        )}

        {!aiLoading && aiPreview && (
          <div
            className={`p-4 rounded-xl border space-y-3 ${
              aiPreview.status === 'por_cotizar'
                ? 'bg-amber-50 border-amber-200'
                : 'bg-teal-50 border-teal-200'
            }`}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5 text-brand-600" />
                  Producto detectado automáticamente
                </span>
                <div className="font-extrabold text-slate-900 text-base mt-0.5">
                  {aiPreview.productName} (x{safeQty})
                </div>
              </div>
              <div className="sm:text-right">
                {aiPreview.status === 'por_cotizar' ? (
                  <span className="inline-block px-3 py-1 rounded-full bg-amber-200 text-amber-900 font-bold text-xs">
                    Pasa a "Por Cotizar"
                  </span>
                ) : (
                  <div className="font-extrabold text-brand-800 text-xl">
                    Estimado: {formatUSD(aiPreview.unitFee * safeQty)}
                  </div>
                )}
              </div>
            </div>

            <p className="text-xs text-slate-700">{aiPreview.reason}</p>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => addDetectedResultToCart(aiPreview)}
                className="px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs sm:text-sm inline-flex items-center gap-1.5 shadow-sm transition"
              >
                <Plus className="w-4 h-4" />
                <span>Agregar a mi encargo</span>
              </button>

              {aiPreview.customsWarning && (
                <a
                  href={customsWaHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3.5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs inline-flex items-center gap-1.5"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>Consultar impuestos por WhatsApp</span>
                </a>
              )}
            </div>
          </div>
        )}

        {/* Quick Action Button if preview hasn't appeared yet */}
        {!aiPreview && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleQuickQuoteAndAdd}
              disabled={aiLoading || (!aiDescription.trim() && !aiUrl.trim())}
              className="px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white font-bold text-sm inline-flex items-center gap-2 transition shadow-sm"
            >
              {aiLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              <span>Cotizar y agregar artículo</span>
            </button>
          </div>
        )}

        {/* OPTIONAL SECONDARY MANUAL LIST (COLLAPSED BY DEFAULT) */}
        <div className="pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={() => setShowManualCatalog(!showManualCatalog)}
            className="text-xs font-semibold text-slate-500 hover:text-brand-700 inline-flex items-center gap-1.5 transition"
          >
            <List className="w-3.5 h-3.5" />
            <span>¿Prefieres elegir manualmente de la lista de categorías?</span>
            {showManualCatalog ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>

          {showManualCatalog && (
            <div className="mt-4 p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
              <div className="grid sm:grid-cols-12 gap-3">
                <div className="sm:col-span-9">
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Tipo de artículo
                  </label>
                  <select
                    value={selectedTariffId}
                    onChange={(e) => {
                      setSelectedTariffId(e.target.value);
                      setQuotaError('');
                    }}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:ring-2 focus:ring-brand-500 outline-none"
                  >
                    <option value="">-- Selecciona un tipo de artículo --</option>
                    {TARIFF_CATEGORIES.map((cat) => {
                      const items = publicTariffs.filter((t) => t.category === cat);
                      if (items.length === 0) return null;
                      return (
                        <optgroup key={cat} label={cat}>
                          {items.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.name}
                            </option>
                          ))}
                        </optgroup>
                      );
                    })}
                  </select>
                </div>

                <div className="sm:col-span-3">
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Cantidad
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="50"
                    value={catalogQty}
                    onChange={(e) => setCatalogQty(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm bg-white outline-none"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <input
                  type="url"
                  value={catalogLink}
                  onChange={(e) => setCatalogLink(e.target.value)}
                  placeholder="Link del producto (opcional)"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white outline-none"
                />
                <input
                  type="text"
                  value={catalogNotes}
                  onChange={(e) => setCatalogNotes(e.target.value)}
                  placeholder="Marca, talla o detalle (opcional)"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white outline-none"
                />
              </div>

              <button
                type="button"
                onClick={handleAddFromCatalog}
                className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs inline-flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>Agregar desde la lista</span>
              </button>
            </div>
          )}
        </div>

        {/* CART SUMMARY */}
        {cart.length > 0 && (
          <div className="pt-4 border-t border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <ShoppingBag className="w-4 h-4 text-brand-600" />
                Artículos en este encargo ({cart.length})
              </h3>
            </div>

            <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
              {cart.map((item) => (
                <div
                  key={item.id}
                  className="p-3 sm:p-3.5 bg-slate-50/60 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-sm text-slate-900 flex flex-wrap items-center gap-2">
                      <span>
                        {item.quantity}x {item.name}
                      </span>
                      {item.isPorCotizar && (
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                          Por Cotizar
                        </span>
                      )}
                      {item.customsWarning && (
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-800">
                          Evaluación arancelaria
                        </span>
                      )}
                    </div>
                    {item.link && (
                      <div className="text-xs text-slate-500 truncate max-w-md mt-0.5">
                        {item.link}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => removeCartItem(item.id)}
                    className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition shrink-0"
                    title="Quitar artículo"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            <div className="p-4 rounded-xl bg-gradient-to-r from-brand-600 to-teal-700 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="text-xs uppercase tracking-wider text-brand-100 font-semibold">
                  Monto total estimado del servicio
                </div>
                <div className="text-xs text-brand-100/90 mt-0.5">
                  {hasPorCotizar
                    ? 'Incluye artículos "Por Cotizar" que confirmaremos contigo antes de cerrar.'
                    : 'Pago contra entrega coordinado por WhatsApp oficial.'}
                </div>
              </div>
              <div className="text-2xl sm:text-3xl font-extrabold">
                {hasPorCotizar && totalEstimatedUSD === 0
                  ? 'Por Cotizar'
                  : `${formatUSD(totalEstimatedUSD)}${hasPorCotizar ? ' + Por Cotizar' : ''}`}
              </div>
            </div>

            {hasCustomsWarning && (
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <span>
                  <strong>Aviso importante:</strong> Incluiste un equipo especial que puede requerir evaluación arancelaria previa.
                </span>
                <a
                  href={customsWaHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white font-bold inline-flex items-center gap-1.5 shrink-0"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  Consultar por WhatsApp
                </a>
              </div>
            )}
          </div>
        )}
      </div>

      {/* STEP 3 & 4: DELIVERY + CLIENT DATA + SUBMIT */}
      <form onSubmit={handleConfirmOrder} className="space-y-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-4">
          <h2 className="text-sm font-bold text-slate-900">
            3. ¿Cómo deseas recibir tu pedido en Perú?
          </h2>

          <div className="grid sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setDeliveryType('surco')}
              className={`p-4 rounded-xl border-2 text-left transition flex items-start gap-3 ${
                deliveryType === 'surco'
                  ? 'border-brand-600 bg-brand-50/70'
                  : 'border-slate-200 hover:border-brand-300'
              }`}
            >
              <MapPin className="w-5 h-5 text-brand-600 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-slate-900 text-sm">
                  Recojo gratuito en Santiago de Surco (Lima)
                </div>
                <div className="text-xs text-slate-600 mt-1">
                  Previa cita en {config.surcoAddress}. ({config.surcoReference}).
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setDeliveryType('provincia')}
              className={`p-4 rounded-xl border-2 text-left transition flex items-start gap-3 ${
                deliveryType === 'provincia'
                  ? 'border-brand-600 bg-brand-50/70'
                  : 'border-slate-200 hover:border-brand-300'
              }`}
            >
              <Truck className="w-5 h-5 text-brand-600 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-slate-900 text-sm">Envío a Provincia</div>
                <div className="text-xs text-slate-600 mt-1">
                  El costo de transporte nacional se cotiza aparte según la tarifa de cada agencia.
                </div>
              </div>
            </button>
          </div>

          {deliveryType === 'provincia' && (
            <div className="pt-3 border-t border-slate-200 space-y-4">
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                <strong>Importante para envíos a provincia:</strong> Completa obligatoriamente los 9 campos para despachar tu paquete sin demoras. El flete nacional se cotiza aparte según la tarifa de la agencia elegida.
              </div>

              <div className="grid sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    1. Nombre completo del destinatario *
                  </label>
                  <input
                    type="text"
                    required
                    value={prov.recipientName}
                    onChange={(e) => setProv({ ...prov, recipientName: e.target.value })}
                    placeholder="Nombre y apellidos"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-brand-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    2. Número de teléfono *
                  </label>
                  <input
                    type="tel"
                    required
                    value={prov.phone}
                    onChange={(e) => setProv({ ...prov, phone: e.target.value })}
                    placeholder="999 888 777"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-brand-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    3. DNI *
                  </label>
                  <input
                    type="text"
                    required
                    value={prov.dni}
                    onChange={(e) => setProv({ ...prov, dni: e.target.value })}
                    placeholder="Número de DNI"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-brand-500 outline-none"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    4. Departamento *
                  </label>
                  <input
                    type="text"
                    required
                    value={prov.departamento}
                    onChange={(e) => setProv({ ...prov, departamento: e.target.value })}
                    placeholder="Ej. Arequipa, Tacna, Cusco"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-brand-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    5. Ciudad *
                  </label>
                  <input
                    type="text"
                    required
                    value={prov.ciudad}
                    onChange={(e) => setProv({ ...prov, ciudad: e.target.value })}
                    placeholder="Ciudad de destino"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-brand-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    6. Provincia *
                  </label>
                  <input
                    type="text"
                    required
                    value={prov.provincia}
                    onChange={(e) => setProv({ ...prov, provincia: e.target.value })}
                    placeholder="Provincia"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-brand-500 outline-none"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    7. Agencia o método de entrega *
                  </label>
                  <select
                    required
                    value={prov.agency}
                    onChange={(e) => setProv({ ...prov, agency: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:ring-2 focus:ring-brand-500 outline-none"
                  >
                    <option value="">-- Selecciona una agencia --</option>
                    {PROVINCE_AGENCIES.map((ag) => (
                      <option key={ag} value={ag}>
                        {ag}
                      </option>
                    ))}
                  </select>
                </div>

                {prov.agency === 'Otra opción' && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Especifica cuál es la agencia / método *
                    </label>
                    <input
                      type="text"
                      required
                      value={prov.otherAgency}
                      onChange={(e) => setProv({ ...prov, otherAgency: e.target.value })}
                      placeholder="Nombre de la agencia o método"
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-brand-500 outline-none"
                    />
                  </div>
                )}
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    8. Dirección exacta de entrega *
                  </label>
                  <input
                    type="text"
                    required
                    value={prov.address}
                    onChange={(e) => setProv({ ...prov, address: e.target.value })}
                    placeholder="Dirección o sede exacta de recojo en agencia"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-brand-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    9. Referencias de ubicación *
                  </label>
                  <input
                    type="text"
                    required
                    value={prov.references}
                    onChange={(e) => setProv({ ...prov, references: e.target.value })}
                    placeholder="Ej. Frente al parque, agencia sede centro..."
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-brand-500 outline-none"
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* CLIENT PROFILE SECTION */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-4">
          <h2 className="text-sm font-bold text-slate-900">
            4. Tus datos de cliente (obligatorios)
          </h2>

          {!currentUser ? (
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-sm text-slate-600">
                Inicia sesión o regístrate con tu Nombre completo, DNI y Teléfono para guardar tu pedido y hacer seguimiento en <strong>Mis Pedidos</strong>.
              </p>
              <button
                type="button"
                onClick={() => onOpenAuth('register')}
                className="px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-sm shrink-0 transition"
              >
                Registrarme / Ingresar
              </button>
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Nombre completo *
                </label>
                <input
                  type="text"
                  required
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-brand-500 outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">DNI *</label>
                <input
                  type="text"
                  required
                  value={clientDni}
                  onChange={(e) => setClientDni(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-brand-500 outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Teléfono celular *
                </label>
                <input
                  type="tel"
                  required
                  value={clientPhone}
                  onChange={(e) => setClientPhone(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-brand-500 outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Correo *
                </label>
                <input
                  type="email"
                  required
                  value={clientEmail}
                  disabled
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-100 text-slate-500 text-sm"
                />
              </div>
            </div>
          )}

          {formError && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-medium">
              {formError}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || openTrips.length === 0}
            className="w-full py-3.5 rounded-xl bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white font-extrabold text-base shadow-md transition flex items-center justify-center gap-2"
          >
            {submitting ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>Registrando pedido...</span>
              </>
            ) : currentUser ? (
              <>
                <CheckCircle2 className="w-5 h-5" />
                <span>Confirmar Encargo y Obtener Código WCO</span>
              </>
            ) : (
              <>
                <User className="w-5 h-5" />
                <span>Registrarme / Iniciar Sesión para Confirmar</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}

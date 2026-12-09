import { DEFAULT_QUOTA_LIMITS, QUOTA_META } from '../data/defaults';

export const QUOTA_BLOCK_MESSAGE =
  'El cupo máximo permitido para este tipo de artículo ya está completo en este viaje.';

export function generateOrderCode(existingOrders = []) {
  const used = new Set(existingOrders.map((o) => o.orderCode));
  for (let i = 0; i < 100; i++) {
    const num = Math.floor(10000 + Math.random() * 90000);
    const code = `WCO-${num}`;
    if (!used.has(code)) return code;
  }
  return `WCO-${String(Date.now()).slice(-5)}`;
}

export function generateId(prefix = 'id') {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function formatUSD(amount) {
  const num = Number(amount) || 0;
  return `$${num.toLocaleString('en-US', {
    minimumFractionDigits: num % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })} USD`;
}

export function formatUSDPlain(amount) {
  const num = Number(amount) || 0;
  return num.toFixed(2);
}

export function formatDateLong(dateStr) {
  if (!dateStr) return 'Por confirmar';
  const parts = String(dateStr).split('-');
  if (parts.length !== 3) return dateStr;
  const date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(date.getTime())) return dateStr;
  return date.toLocaleDateString('es-PE', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function formatDateShort(dateStr) {
  if (!dateStr) return 'Por confirmar';
  const parts = String(dateStr).split('-');
  if (parts.length !== 3) return dateStr;
  const date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(date.getTime())) return dateStr;
  return date.toLocaleDateString('es-PE', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function cleanPhoneForWhatsApp(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 9 && digits.startsWith('9')) {
    return `51${digits}`;
  }
  return digits;
}

export function buildWhatsAppLink(phone, message = '') {
  const clean = cleanPhoneForWhatsApp(phone);
  const encoded = encodeURIComponent(message);
  return `https://wa.me/${clean}${encoded ? `?text=${encoded}` : ''}`;
}

export function getQuotaLabel(quotaKey) {
  const found = QUOTA_META.find((q) => q.key === quotaKey);
  return found ? found.label : '';
}

export function computeTripQuotas(trip, allOrders = [], baseLimits = DEFAULT_QUOTA_LIMITS) {
  const travelers = Math.max(1, Number(trip?.travelers) || 1);
  const tripOrders = allOrders.filter(
    (o) => o.tripId === trip?.id && o.status !== 'Cancelado'
  );

  const usedMap = {};
  QUOTA_META.forEach((q) => {
    usedMap[q.key] = 0;
  });

  tripOrders.forEach((order) => {
    (order.items || []).forEach((item) => {
      if (item.quotaKey && Object.prototype.hasOwnProperty.call(usedMap, item.quotaKey)) {
        usedMap[item.quotaKey] += Math.max(1, Number(item.quantity) || 1);
      }
    });
  });

  const result = {};
  QUOTA_META.forEach((q) => {
    const perPerson = Number(baseLimits?.[q.key] ?? q.defaultLimit) || 0;
    const calculatedMax = perPerson * travelers;
    const customOverride = trip?.customQuotas?.[q.key];
    const max =
      customOverride !== undefined && customOverride !== null && customOverride !== ''
        ? Math.max(0, Number(customOverride))
        : calculatedMax;
    const used = usedMap[q.key] || 0;
    result[q.key] = {
      key: q.key,
      label: q.label,
      perPerson,
      max,
      calculatedMax,
      hasOverride: customOverride !== undefined && customOverride !== null && customOverride !== '',
      used,
      available: Math.max(0, max - used),
    };
  });

  return result;
}

export function checkQuotaAvailability({
  trip,
  allOrders,
  baseLimits,
  cartItems = [],
  quotaKey,
  addingQty = 1,
}) {
  if (!quotaKey || !trip) return { allowed: true };
  const quotas = computeTripQuotas(trip, allOrders, baseLimits);
  const info = quotas[quotaKey];
  if (!info) return { allowed: true };

  const inCartQty = cartItems
    .filter((i) => i.quotaKey === quotaKey)
    .reduce((sum, i) => sum + Math.max(1, Number(i.quantity) || 1), 0);

  const totalProjected = info.used + inCartQty + Math.max(1, Number(addingQty) || 1);
  if (totalProjected > info.max) {
    return {
      allowed: false,
      message: QUOTA_BLOCK_MESSAGE,
      info,
      inCartQty,
    };
  }
  return { allowed: true, info, inCartQty };
}

export function formatItemsListText(items = []) {
  return items
    .map((item, idx) => {
      const qty = Math.max(1, Number(item.quantity) || 1);
      const label = item.name || item.description || 'Artículo';
      const note = item.isPorCotizar ? ' (Por Cotizar)' : '';
      return `${idx + 1}. ${qty}x ${label}${note}`;
    })
    .join('\n');
}

export function formatDeliveryDetailsText(order, config) {
  if (order.deliveryType === 'provincia' && order.provinceData) {
    const p = order.provinceData;
    const agencyText =
      p.agency === 'Otra opción' && p.otherAgency ? `Otra opción: ${p.otherAgency}` : p.agency;
    return [
      'Envío a Provincia (el costo de transporte nacional se cotiza aparte según tarifa de agencia)',
      `Destinatario: ${p.recipientName} | DNI: ${p.dni} | Tel: ${p.phone}`,
      `Destino: ${p.ciudad}, ${p.provincia}, ${p.departamento}`,
      `Agencia / Método: ${agencyText}`,
      `Dirección exacta: ${p.address}`,
      `Referencias: ${p.references}`,
    ].join('\n');
  }
  return [
    'Recojo gratuito previa cita en Santiago de Surco (Lima)',
    `Dirección: ${config?.surcoAddress || 'Calle Pío XII 393, Dpto 201, Santiago de Surco'}`,
    `Referencia: ${config?.surcoReference || 'Frente al colegio Pío XII, cerca a la embajada de USA'}`,
  ].join('\n');
}

export function getStatusBadgeClasses(status) {
  switch (status) {
    case 'Por Cotizar':
      return 'bg-amber-100 text-amber-800 border-amber-200';
    case 'Cotizado':
      return 'bg-sky-100 text-sky-800 border-sky-200';
    case 'Pedido Recibido':
      return 'bg-indigo-100 text-indigo-800 border-indigo-200';
    case 'Checkeado en USA':
      return 'bg-purple-100 text-purple-800 border-purple-200';
    case 'Listo en Lima':
      return 'bg-teal-100 text-teal-800 border-teal-200';
    case 'Entregado':
      return 'bg-emerald-100 text-emerald-800 border-emerald-200';
    default:
      return 'bg-slate-100 text-slate-700 border-slate-200';
  }
}

export function getNextOpenTrip(trips = [], currentTripId) {
  const openTrips = trips
    .filter((t) => t.status === 'open' && t.id !== currentTripId)
    .sort((a, b) => String(a.cutoffDate || '').localeCompare(String(b.cutoffDate || '')));
  return openTrips[0] || null;
}

export function normalizeText(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

import React, { useState, useMemo } from 'react';
import {
  ArrowLeft,
  DollarSign,
  TrendingUp,
  Receipt,
  Package,
  Users,
  Truck,
  Wallet,
  Gauge,
  Plus,
  Trash2,
  Edit3,
  Printer,
  MessageCircle,
  Mail,
  Eye,
  CheckCircle2,
  X,
  Brain,
  AlertTriangle,
  Search,
} from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  ORDER_STATUSES,
  PROVINCE_AGENCIES,
  QUOTA_META,
  TARIFF_CATEGORIES,
} from '../../data/defaults';
import {
  buildWhatsAppLink,
  checkQuotaAvailability,
  computeTripQuotas,
  formatDateShort,
  formatUSD,
  generateId,
  generateOrderCode,
  getStatusBadgeClasses,
} from '../../utils/helpers';
import {
  sendOrderReadyEmail,
  sendOrderReceivedEmail,
} from '../../services/emailjs';

export default function TripWorkspace({
  trip,
  config,
  orders,
  users,
  onBack,
  onSaveTrip,
  onSaveOrder,
  onDeleteOrder,
  onSaveAiMemory,
  onNotify,
}) {
  const [subTab, setSubTab] = useState('orders'); // 'orders' | 'by_person' | 'province' | 'expenses' | 'quotas'
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');

  // Order Edit Modal
  const [editingOrder, setEditingOrder] = useState(null);
  const [receiptModalUrl, setReceiptModalUrl] = useState(null);

  // Manual Order Modal
  const [showManualModal, setShowManualModal] = useState(false);

  // Expense Form
  const [expenseEditId, setExpenseEditId] = useState(null);
  const [expCategory, setExpCategory] = useState(EXPENSE_CATEGORIES[0]);
  const [expDesc, setExpDesc] = useState('');
  const [expPaidBy, setExpPaidBy] = useState('Sebas');
  const [expAmount, setExpAmount] = useState('');

  const tripOrders = useMemo(
    () => orders.filter((o) => o.tripId === trip.id),
    [orders, trip.id]
  );

  // Financial Metrics (USD)
  const totalFacturado = useMemo(
    () => tripOrders.reduce((sum, o) => sum + (Number(o.totalFee) || 0), 0),
    [tripOrders]
  );
  const totalCobrado = useMemo(
    () =>
      tripOrders
        .filter((o) => o.paid)
        .reduce((sum, o) => sum + (Number(o.totalFee) || 0), 0),
    [tripOrders]
  );
  const expenses = trip.expenses || [];
  const totalGastos = useMemo(
    () => expenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0),
    [expenses]
  );
  // Ganancia neta = Total cobrado menos Total de gastos (también mostramos proyectada sobre facturado)
  const gananciaNetaCobrada = totalCobrado - totalGastos;
  const gananciaProyectada = totalFacturado - totalGastos;

  const filteredOrders = useMemo(() => {
    return tripOrders.filter((o) => {
      if (statusFilter !== 'ALL' && o.status !== statusFilter) return false;
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        return (
          (o.orderCode || '').toLowerCase().includes(q) ||
          (o.clientName || '').toLowerCase().includes(q) ||
          (o.clientDni || '').toLowerCase().includes(q) ||
          (o.clientPhone || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [tripOrders, statusFilter, searchTerm]);

  // Group by Person
  const groupedByPerson = useMemo(() => {
    const map = new Map();
    tripOrders.forEach((order) => {
      const key =
        (order.clientDni || '').trim() ||
        (order.clientEmail || '').trim().toLowerCase() ||
        (order.clientName || 'Sin nombre').trim().toLowerCase();
      if (!map.has(key)) {
        map.set(key, {
          key,
          clientName: order.clientName || 'Sin nombre',
          clientDni: order.clientDni || '-',
          clientPhone: order.clientPhone || '-',
          clientEmail: order.clientEmail || '',
          orders: [],
          totalPayable: 0,
          totalPaid: 0,
        });
      }
      const grp = map.get(key);
      grp.orders.push(order);
      grp.totalPayable += Number(order.totalFee) || 0;
      if (order.paid) grp.totalPaid += Number(order.totalFee) || 0;
    });
    return Array.from(map.values()).sort((a, b) =>
      a.clientName.localeCompare(b.clientName)
    );
  }, [tripOrders]);

  // Province Orders
  const provinceOrders = useMemo(
    () => tripOrders.filter((o) => o.deliveryType === 'provincia'),
    [tripOrders]
  );

  // Quotas
  const tripQuotas = useMemo(
    () => computeTripQuotas(trip, orders, config.quotaLimits),
    [trip, orders, config.quotaLimits]
  );

  // Handlers
  const handleStatusChange = async (order, newStatus) => {
    const updated = { ...order, status: newStatus };
    await onSaveOrder(updated);

    if (newStatus === 'Listo en Lima') {
      const res = await sendOrderReadyEmail({ order: updated, trip, config });
      if (res.ok) {
        onNotify?.(`Estado actualizado a "Listo en Lima" y correo enviado a ${order.clientEmail}`);
      } else {
        onNotify?.(
          `Estado actualizado a "Listo en Lima". (Aviso correo: ${res.error})`,
          'warning'
        );
      }
    } else {
      onNotify?.(`Pedido ${order.orderCode} -> ${newStatus}`);
    }
  };

  const handleTogglePaid = async (order) => {
    await onSaveOrder({ ...order, paid: !order.paid });
    onNotify?.(
      !order.paid
        ? `Pedido ${order.orderCode} marcado como PAGADO.`
        : `Pedido ${order.orderCode} marcado como Pendiente de pago.`
    );
  };

  const handleManualEmail = async (order, type) => {
    const res =
      type === 'ready'
        ? await sendOrderReadyEmail({ order, trip, config })
        : await sendOrderReceivedEmail({ order, trip, config });
    if (res.ok) {
      onNotify?.(`Correo "${type === 'ready' ? 'Pedido Listo' : 'Pedido Recibido'}" enviado a ${order.clientEmail}`);
    } else {
      onNotify?.(`No se pudo enviar correo: ${res.error}`, 'error');
    }
  };

  const handleSaveEditedOrder = async (e) => {
    e.preventDefault();
    if (!editingOrder) return;
    const prevOrder = tripOrders.find((o) => o.id === editingOrder.id);
    const updatedFee = Math.max(0, Number(editingOrder.totalFee) || 0);
    const updatedOrder = {
      ...editingOrder,
      totalFee: updatedFee,
      weightGrams: Math.max(0, Number(editingOrder.weightGrams) || 0),
    };

    await onSaveOrder(updatedOrder);

    // Auto-feed AI Memory when Admin quotes a "Por Cotizar" order with a real price!
    if (
      updatedFee > 0 &&
      (prevOrder?.status === 'Por Cotizar' || editingOrder.saveToAiMemory)
    ) {
      const items = updatedOrder.items || [];
      if (items.length === 1) {
        const it = items[0];
        const qty = Math.max(1, Number(it.quantity) || 1);
        const unitFee = Math.round((updatedFee / qty) * 100) / 100;
        await onSaveAiMemory({
          id: generateId('mem'),
          productName: it.name,
          category: it.category || 'PESO Y MISCELÁNEOS',
          unitFee,
          quotaKey: it.quotaKey || null,
          source: `Aprendido de ${updatedOrder.orderCode}`,
          createdAt: new Date().toISOString(),
        });
        onNotify?.('Pedido guardado y aprendido en la Memoria IA para futuras cotizaciones.');
      } else {
        onNotify?.('Pedido actualizado correctamente.');
      }
    } else {
      onNotify?.('Pedido actualizado correctamente.');
    }

    setEditingOrder(null);
  };

  // Expense Handlers
  const handleSaveExpense = async (e) => {
    e.preventDefault();
    const amountNum = parseFloat(expAmount);
    if (Number.isNaN(amountNum) || amountNum < 0) return;

    let nextExpenses;
    if (expenseEditId) {
      nextExpenses = expenses.map((ex) =>
        ex.id === expenseEditId
          ? {
              ...ex,
              category: expCategory,
              description: expDesc.trim(),
              paidBy: expPaidBy.trim(),
              amount: amountNum,
            }
          : ex
      );
    } else {
      nextExpenses = [
        ...expenses,
        {
          id: generateId('exp'),
          category: expCategory,
          description: expDesc.trim() || expCategory,
          paidBy: expPaidBy.trim() || 'Admin',
          amount: amountNum,
          createdAt: new Date().toISOString(),
        },
      ];
    }

    await onSaveTrip({ ...trip, expenses: nextExpenses });
    setExpenseEditId(null);
    setExpDesc('');
    setExpAmount('');
    onNotify?.('Gastos del viaje actualizados.');
  };

  const handleDeleteExpense = async (id) => {
    const nextExpenses = expenses.filter((ex) => ex.id !== id);
    await onSaveTrip({ ...trip, expenses: nextExpenses });
    onNotify?.('Gasto eliminado.');
  };

  // Quotas Handlers
  const handleTravelersChange = async (val) => {
    const num = Math.max(1, parseInt(val, 10) || 1);
    await onSaveTrip({ ...trip, travelers: num });
    onNotify?.(`Número de viajeros actualizado a ${num}.`);
  };

  const handleQuotaOverride = async (quotaKey, val) => {
    const nextOverrides = { ...(trip.customQuotas || {}) };
    if (val === '' || val === null) {
      delete nextOverrides[quotaKey];
    } else {
      nextOverrides[quotaKey] = Math.max(0, parseInt(val, 10) || 0);
    }
    await onSaveTrip({ ...trip, customQuotas: nextOverrides });
  };

  return (
    <div className="space-y-6">
      {/* Header bar */}
      <div className="no-print bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="p-2 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-600 transition"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-extrabold text-slate-900">{trip.name}</h2>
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
            <div className="text-xs text-slate-500 mt-0.5">
              Cierre USA: <strong>{formatDateShort(trip.cutoffDate)}</strong> • Llegada Lima:{' '}
              <strong>{formatDateShort(trip.arrivalDate)}</strong> • Viajeros:{' '}
              <strong>{trip.travelers}</strong>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowManualModal(true)}
          className="px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs sm:text-sm flex items-center gap-1.5 shadow-sm transition"
        >
          <Plus className="w-4 h-4" />
          <span>Registrar Pedido Manual</span>
        </button>
      </div>

      {/* 3 AUTOMATIC FINANCIAL CARDS */}
      <div className="no-print grid sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold uppercase tracking-wider">
            <span>Total Facturado a Clientes</span>
            <DollarSign className="w-4 h-4 text-brand-600" />
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-2">
            {formatUSD(totalFacturado)}
          </div>
          <div className="text-xs text-slate-500 mt-1 flex items-center justify-between">
            <span>Cobrado: <strong className="text-emerald-700">{formatUSD(totalCobrado)}</strong></span>
            <span>Por cobrar: <strong>{formatUSD(totalFacturado - totalCobrado)}</strong></span>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold uppercase tracking-wider">
            <span>Total de Gastos del Viaje</span>
            <Receipt className="w-4 h-4 text-rose-500" />
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-rose-600 mt-2">
            {formatUSD(totalGastos)}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {expenses.length} gasto{expenses.length === 1 ? '' : 's'} registrado{expenses.length === 1 ? '' : 's'}
          </div>
        </div>

        <div className="bg-gradient-to-br from-brand-600 to-teal-700 rounded-2xl p-5 shadow-sm text-white">
          <div className="flex items-center justify-between text-brand-100 text-xs font-bold uppercase tracking-wider">
            <span>Ganancia Neta (Cobrado - Gastos)</span>
            <TrendingUp className="w-4 h-4 text-brand-200" />
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold mt-2">
            {formatUSD(gananciaNetaCobrada)}
          </div>
          <div className="text-xs text-brand-100 mt-1">
            Proyectada al cobrar todo: <strong>{formatUSD(gananciaProyectada)}</strong>
          </div>
        </div>
      </div>

      {/* 5 SUB-TABS INSIDE TRIP */}
      <div className="no-print flex flex-wrap gap-1.5 bg-white p-1.5 rounded-2xl border border-slate-200 shadow-sm">
        {[
          { id: 'orders', label: `Pedidos del Viaje (${tripOrders.length})`, icon: Package },
          { id: 'by_person', label: `Pedidos por Persona (${groupedByPerson.length})`, icon: Users },
          { id: 'province', label: `Envíos a Provincia (${provinceOrders.length})`, icon: Truck },
          { id: 'expenses', label: 'Gastos del Viaje', icon: Wallet },
          { id: 'quotas', label: 'Cupos del Viaje', icon: Gauge },
        ].map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1.5 transition ${
                active
                  ? 'bg-brand-600 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* SUB-TAB 1: PEDIDOS DEL VIAJE */}
      {subTab === 'orders' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Buscar por código WCO, nombre, DNI o teléfono..."
                className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 text-sm bg-white outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2.5 rounded-xl border border-slate-300 text-sm bg-white outline-none focus:ring-2 focus:ring-brand-500"
            >
              <option value="ALL">Todos los estados</option>
              {ORDER_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          {filteredOrders.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-500 text-sm">
              No hay pedidos que coincidan en este viaje todavía.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredOrders.map((order) => {
                const waClientLink = buildWhatsAppLink(
                  order.clientPhone,
                  `Hola ${order.clientName}! Te escribimos de We Carry On sobre tu pedido #${order.orderCode} (${trip.name}). Estado actual: ${order.status}. Monto del servicio: ${formatUSD(order.totalFee)}.`
                );

                return (
                  <div
                    key={order.id}
                    className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-extrabold text-brand-700 bg-brand-50 border border-brand-200 px-2.5 py-0.5 rounded-lg text-xs">
                            {order.orderCode}
                          </span>
                          <span className="font-bold text-slate-900 text-sm">
                            {order.clientName}
                          </span>
                          <span className="text-xs text-slate-500">
                            DNI: {order.clientDni || '-'} • Tel: {order.clientPhone || '-'}
                          </span>
                          {order.deliveryType === 'provincia' && (
                            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800">
                              Provincia
                            </span>
                          )}
                        </div>
                        {order.clientEmail && (
                          <div className="text-xs text-slate-500 mt-0.5">{order.clientEmail}</div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          value={order.status}
                          onChange={(e) => handleStatusChange(order, e.target.value)}
                          className={`text-xs font-bold px-2.5 py-1.5 rounded-xl border outline-none ${getStatusBadgeClasses(
                            order.status
                          )}`}
                        >
                          {ORDER_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>

                        <button
                          type="button"
                          onClick={() => handleTogglePaid(order)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition flex items-center gap-1 ${
                            order.paid
                              ? 'bg-emerald-600 text-white border-emerald-600'
                              : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                          }`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{order.paid ? 'Pagado' : 'Marcar Pagado'}</span>
                        </button>
                      </div>
                    </div>

                    {/* Items list */}
                    <div className="bg-slate-50 rounded-xl p-3 text-xs space-y-1">
                      {(order.items || []).map((it, idx) => (
                        <div key={it.id || idx} className="flex items-center justify-between gap-2">
                          <span className="text-slate-800 font-medium">
                            {it.quantity}x {it.name}{' '}
                            {it.link && (
                              <a
                                href={it.link}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-brand-600 underline ml-1"
                              >
                                [Ver link]
                              </a>
                            )}
                          </span>
                          <span className="font-semibold text-slate-600 shrink-0">
                            {it.isPorCotizar ? 'Por Cotizar' : formatUSD(it.subtotal)}
                          </span>
                        </div>
                      ))}
                    </div>

                    {/* Bottom actions */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex items-center gap-4 text-sm">
                        <span>
                          Total: <strong className="text-slate-900">{formatUSD(order.totalFee)}</strong>
                        </span>
                        {Number(order.weightGrams) > 0 && (
                          <span className="text-xs text-slate-500">
                            Peso: <strong>{order.weightGrams} g</strong>
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setEditingOrder({
                              ...order,
                              saveToAiMemory: order.status === 'Por Cotizar',
                            })
                          }
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-semibold flex items-center gap-1"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Editar monto/peso</span>
                        </button>

                        {order.receiptUrl && (
                          <button
                            type="button"
                            onClick={() => setReceiptModalUrl(order.receiptUrl)}
                            className="px-2.5 py-1.5 rounded-lg bg-brand-50 hover:bg-brand-100 text-brand-800 border border-brand-200 text-xs font-semibold flex items-center gap-1"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Comprobante</span>
                          </button>
                        )}

                        {order.clientEmail && (
                          <button
                            type="button"
                            onClick={() =>
                              handleManualEmail(
                                order,
                                order.status === 'Listo en Lima' || order.status === 'Entregado'
                                  ? 'ready'
                                  : 'received'
                              )
                            }
                            className="px-2.5 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-semibold flex items-center gap-1"
                            title="Reenviar correo automático"
                          >
                            <Mail className="w-3.5 h-3.5" />
                            <span>Correo</span>
                          </button>
                        )}

                        {order.clientPhone && (
                          <a
                            href={waClientLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-semibold flex items-center gap-1"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>WhatsApp</span>
                          </a>
                        )}

                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm(`¿Eliminar pedido ${order.orderCode}?`)) {
                              onDeleteOrder(order.id);
                            }
                          }}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                          title="Eliminar pedido"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 2: PEDIDOS POR PERSONA (IMPRIMIBLE) */}
      {subTab === 'by_person' && (
        <div className="space-y-4">
          <div className="no-print flex items-center justify-between">
            <h3 className="font-bold text-slate-900">
              Resumen agrupado por cliente — {trip.name}
            </h3>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs sm:text-sm flex items-center gap-1.5"
            >
              <Printer className="w-4 h-4" />
              <span>Imprimir reporte</span>
            </button>
          </div>

          <div className="hidden print-only mb-4 border-b border-slate-300 pb-2">
            <h1 className="text-xl font-extrabold">We Carry On Perú — Pedidos por Persona</h1>
            <p className="text-sm">
              {trip.name} | Llegada Lima: {formatDateShort(trip.arrivalDate)}
            </p>
          </div>

          {groupedByPerson.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-slate-500 text-sm">
              No hay clientes con pedidos en este viaje.
            </div>
          ) : (
            <div className="space-y-4">
              {groupedByPerson.map((person) => (
                <div
                  key={person.key}
                  className="print-card bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200">
                    <div>
                      <div className="font-extrabold text-slate-900 text-base">
                        {person.clientName}
                      </div>
                      <div className="text-xs text-slate-600">
                        DNI: <strong>{person.clientDni}</strong> • Tel:{' '}
                        <strong>{person.clientPhone}</strong>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-xs text-slate-500">Total a pagar por este cliente</div>
                      <div className="font-extrabold text-lg text-brand-700">
                        {formatUSD(person.totalPayable)}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    {person.orders.map((ord) => (
                      <div
                        key={ord.id}
                        className="bg-slate-50 rounded-xl p-3 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                      >
                        <div>
                          <span className="font-bold text-brand-700 mr-2">{ord.orderCode}</span>
                          <span className="text-slate-600 mr-2">[{ord.status}]</span>
                          <span className="text-slate-800">
                            {(ord.items || [])
                              .map((it) => `${it.quantity}x ${it.name}`)
                              .join(', ')}
                          </span>
                        </div>
                        <div className="font-bold text-slate-900 shrink-0">
                          {formatUSD(ord.totalFee)} {ord.paid ? '(Pagado)' : '(Pendiente)'}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}

              {/* GRAND TOTAL OF ALL ORDERS IN THE TRIP */}
              <div className="print-card bg-brand-900 text-white rounded-2xl p-5 flex items-center justify-between">
                <div>
                  <div className="text-xs uppercase tracking-wider text-brand-200 font-bold">
                    Suma total de todos los pedidos del viaje
                  </div>
                  <div className="text-xs text-brand-200 mt-0.5">
                    {groupedByPerson.length} clientes • {tripOrders.length} pedidos
                  </div>
                </div>
                <div className="text-2xl sm:text-3xl font-extrabold">
                  {formatUSD(totalFacturado)}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 3: ENVÍOS A PROVINCIA (9 DATOS COMPLETOS + IMPRIMIR) */}
      {subTab === 'province' && (
        <div className="space-y-4">
          <div className="no-print flex items-center justify-between">
            <h3 className="font-bold text-slate-900">
              Envíos a Provincia — {trip.name}
            </h3>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs sm:text-sm flex items-center gap-1.5"
            >
              <Printer className="w-4 h-4" />
              <span>Imprimir envíos a provincia</span>
            </button>
          </div>

          <div className="hidden print-only mb-4 border-b border-slate-300 pb-2">
            <h1 className="text-xl font-extrabold">We Carry On Perú — Envíos a Provincia</h1>
            <p className="text-sm">{trip.name}</p>
          </div>

          {provinceOrders.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-slate-500 text-sm">
              No hay envíos a provincia registrados en este viaje.
            </div>
          ) : (
            <div className="space-y-4">
              {provinceOrders.map((ord) => {
                const p = ord.provinceData || {};
                const agencyDisplay =
                  p.agency === 'Otra opción' && p.otherAgency
                    ? `Otra opción: ${p.otherAgency}`
                    : p.agency || '-';
                return (
                  <div
                    key={ord.id}
                    className="print-card bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200">
                      <div className="flex items-center gap-2">
                        <span className="font-extrabold text-brand-700 bg-brand-50 px-2.5 py-0.5 rounded-lg text-xs">
                          {ord.orderCode}
                        </span>
                        <span className="font-bold text-slate-900 text-sm">{ord.status}</span>
                      </div>
                      <div className="font-extrabold text-lg text-brand-700">
                        Importe a pagar: {formatUSD(ord.totalFee)}
                      </div>
                    </div>

                    <div className="grid sm:grid-cols-3 gap-2.5 text-xs">
                      <div className="bg-slate-50 p-2.5 rounded-lg">
                        <span className="text-slate-500 block">1. Destinatario</span>
                        <strong className="text-slate-900">{p.recipientName || '-'}</strong>
                      </div>
                      <div className="bg-slate-50 p-2.5 rounded-lg">
                        <span className="text-slate-500 block">2. Teléfono</span>
                        <strong className="text-slate-900">{p.phone || '-'}</strong>
                      </div>
                      <div className="bg-slate-50 p-2.5 rounded-lg">
                        <span className="text-slate-500 block">3. DNI</span>
                        <strong className="text-slate-900">{p.dni || '-'}</strong>
                      </div>
                      <div className="bg-slate-50 p-2.5 rounded-lg">
                        <span className="text-slate-500 block">4. Departamento</span>
                        <strong className="text-slate-900">{p.departamento || '-'}</strong>
                      </div>
                      <div className="bg-slate-50 p-2.5 rounded-lg">
                        <span className="text-slate-500 block">5. Ciudad</span>
                        <strong className="text-slate-900">{p.ciudad || '-'}</strong>
                      </div>
                      <div className="bg-slate-50 p-2.5 rounded-lg">
                        <span className="text-slate-500 block">6. Provincia</span>
                        <strong className="text-slate-900">{p.provincia || '-'}</strong>
                      </div>
                      <div className="bg-slate-50 p-2.5 rounded-lg">
                        <span className="text-slate-500 block">7. Agencia / Método</span>
                        <strong className="text-slate-900">{agencyDisplay}</strong>
                      </div>
                      <div className="bg-slate-50 p-2.5 rounded-lg">
                        <span className="text-slate-500 block">8. Dirección exacta</span>
                        <strong className="text-slate-900">{p.address || '-'}</strong>
                      </div>
                      <div className="bg-slate-50 p-2.5 rounded-lg">
                        <span className="text-slate-500 block">9. Referencias</span>
                        <strong className="text-slate-900">{p.references || '-'}</strong>
                      </div>
                    </div>

                    <div className="text-xs text-slate-700 pt-1">
                      <strong>Artículos:</strong>{' '}
                      {(ord.items || []).map((i) => `${i.quantity}x ${i.name}`).join(', ')}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 4: GASTOS DEL VIAJE */}
      {subTab === 'expenses' && (
        <div className="grid lg:grid-cols-12 gap-5">
          <form
            onSubmit={handleSaveExpense}
            className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3.5 h-fit"
          >
            <h3 className="font-bold text-slate-900 text-base">
              {expenseEditId ? 'Editar gasto' : 'Registrar gasto del viaje'}
            </h3>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Categoría</label>
              <select
                value={expCategory}
                onChange={(e) => setExpCategory(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm bg-white outline-none focus:ring-2 focus:ring-brand-500"
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Descripción / Detalle
              </label>
              <input
                type="text"
                value={expDesc}
                onChange={(e) => setExpDesc(e.target.value)}
                placeholder="Ej. Maleta extra regreso, almacén Miami..."
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  ¿Quién pagó?
                </label>
                <input
                  type="text"
                  value={expPaidBy}
                  onChange={(e) => setExpPaidBy(e.target.value)}
                  placeholder="Sebas, Majo, Giuli..."
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Monto (USD) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={expAmount}
                  onChange={(e) => setExpAmount(e.target.value)}
                  placeholder="0.00"
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="submit"
                className="flex-1 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-sm"
              >
                {expenseEditId ? 'Guardar cambios' : 'Agregar gasto'}
              </button>
              {expenseEditId && (
                <button
                  type="button"
                  onClick={() => {
                    setExpenseEditId(null);
                    setExpDesc('');
                    setExpAmount('');
                  }}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-600 text-sm font-semibold"
                >
                  Cancelar
                </button>
              )}
            </div>
          </form>

          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900">Gastos registrados</h3>
              <span className="font-extrabold text-rose-600">{formatUSD(totalGastos)}</span>
            </div>

            {expenses.length === 0 ? (
              <div className="text-center py-8 text-sm text-slate-500">
                Aún no registraste gastos para este viaje.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {expenses.map((ex) => (
                  <div key={ex.id} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <div className="font-bold text-sm text-slate-900">{ex.category}</div>
                      <div className="text-xs text-slate-500">
                        {ex.description} • Pagó: <strong>{ex.paidBy || '-'}</strong>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-extrabold text-sm text-slate-900">
                        {formatUSD(ex.amount)}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setExpenseEditId(ex.id);
                          setExpCategory(ex.category);
                          setExpDesc(ex.description);
                          setExpPaidBy(ex.paidBy);
                          setExpAmount(String(ex.amount));
                        }}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-brand-600 hover:bg-brand-50"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteExpense(ex.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUB-TAB 5: CUPOS DEL VIAJE */}
      {subTab === 'quotas' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
            <div>
              <h3 className="font-extrabold text-slate-900 text-lg">Control de Cupos del Viaje</h3>
              <p className="text-xs text-slate-500">
                Cupo automático = límite por persona × número de viajeros. También puedes ajustar cualquier categoría manualmente.
              </p>
            </div>
            <div className="flex items-center gap-2 bg-brand-50 border border-brand-200 px-3.5 py-2 rounded-xl">
              <label className="text-xs font-bold text-brand-900">Viajeros en este viaje:</label>
              <input
                type="number"
                min="1"
                max="30"
                value={trip.travelers || 1}
                onChange={(e) => handleTravelersChange(e.target.value)}
                className="w-16 px-2 py-1 rounded-lg border border-brand-300 bg-white text-center font-extrabold text-brand-800 text-sm"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-2.5 pr-3">Categoría</th>
                  <th className="py-2.5 px-3 text-center">Base x Persona</th>
                  <th className="py-2.5 px-3 text-center">Usados</th>
                  <th className="py-2.5 px-3 text-center">Disponibles</th>
                  <th className="py-2.5 px-3 text-center">Cupo Total Activo</th>
                  <th className="py-2.5 pl-3">Ajuste Manual</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {QUOTA_META.map((q) => {
                  const info = tripQuotas[q.key];
                  const isFull = info.available === 0;
                  return (
                    <tr key={q.key}>
                      <td className="py-3 pr-3 font-bold text-slate-800">{info.label}</td>
                      <td className="py-3 px-3 text-center text-slate-600">{info.perPerson}</td>
                      <td className="py-3 px-3 text-center font-bold text-slate-900">
                        {info.used}
                      </td>
                      <td className="py-3 px-3 text-center">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                            isFull
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {info.available}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-center font-extrabold text-brand-700">
                        {info.max}
                        {info.hasOverride && (
                          <span className="text-[10px] text-amber-600 block">Manual</span>
                        )}
                      </td>
                      <td className="py-3 pl-3">
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            min="0"
                            placeholder={`Auto (${info.calculatedMax})`}
                            value={trip.customQuotas?.[q.key] ?? ''}
                            onChange={(e) => handleQuotaOverride(q.key, e.target.value)}
                            className="w-24 px-2 py-1 rounded-lg border border-slate-300 text-xs"
                          />
                          {info.hasOverride && (
                            <button
                              type="button"
                              onClick={() => handleQuotaOverride(q.key, '')}
                              className="text-xs text-brand-600 hover:underline"
                            >
                              Auto
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* EDIT ORDER AMOUNT / WEIGHT MODAL */}
      {editingOrder && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveEditedOrder}
            className="bg-white rounded-2xl shadow-2xl w-full max-w-md border border-slate-200 overflow-hidden"
          >
            <div className="px-5 py-4 bg-brand-600 text-white flex items-center justify-between">
              <h3 className="font-bold">Editar Pedido {editingOrder.orderCode}</h3>
              <button type="button" onClick={() => setEditingOrder(null)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Monto total del servicio (USD)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={editingOrder.totalFee}
                  onChange={(e) =>
                    setEditingOrder({ ...editingOrder, totalFee: e.target.value })
                  }
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-bold"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Peso aproximado (gramos)
                </label>
                <input
                  type="number"
                  min="0"
                  value={editingOrder.weightGrams || 0}
                  onChange={(e) =>
                    setEditingOrder({ ...editingOrder, weightGrams: e.target.value })
                  }
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Estado</label>
                <select
                  value={editingOrder.status}
                  onChange={(e) =>
                    setEditingOrder({ ...editingOrder, status: e.target.value })
                  }
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  {ORDER_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <label className="flex items-start gap-2.5 p-3 rounded-xl bg-brand-50 border border-brand-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(editingOrder.saveToAiMemory)}
                  onChange={(e) =>
                    setEditingOrder({ ...editingOrder, saveToAiMemory: e.target.checked })
                  }
                  className="mt-0.5"
                />
                <span className="text-xs text-brand-900">
                  <strong className="flex items-center gap-1">
                    <Brain className="w-3.5 h-3.5 text-brand-600" />
                    Enseñar este precio al Cotizador IA
                  </strong>
                  Guardará este producto en tu Memoria IA para cotizar artículos similares automáticamente.
                </span>
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingOrder(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-slate-600 text-sm font-semibold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-sm"
                >
                  Guardar cambios
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* RECEIPT VIEWER MODAL */}
      {receiptModalUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setReceiptModalUrl(null)}
        >
          <img
            src={receiptModalUrl}
            alt="Comprobante de compra"
            className="max-w-full max-h-[90vh] rounded-xl shadow-2xl"
          />
        </div>
      )}

      {/* MANUAL ORDER MODAL */}
      {showManualModal && (
        <ManualOrderModal
          trip={trip}
          config={config}
          orders={orders}
          users={users}
          onClose={() => setShowManualModal(false)}
          onCreateOrder={async (order) => {
            await onSaveOrder(order);
            setShowManualModal(false);
            onNotify?.(`Pedido manual ${order.orderCode} registrado en ${trip.name}.`);
          }}
        />
      )}
    </div>
  );
}

function ManualOrderModal({ trip, config, orders, users, onClose, onCreateOrder }) {
  const [selectedUserId, setSelectedUserId] = useState('');
  const [clientName, setClientName] = useState('');
  const [clientDni, setClientDni] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [clientEmail, setClientEmail] = useState('');

  const [tariffId, setTariffId] = useState('');
  const [customName, setCustomName] = useState('');
  const [customFee, setCustomFee] = useState('');
  const [qty, setQty] = useState(1);
  const [items, setItems] = useState([]);
  const [quotaErr, setQuotaErr] = useState('');
  const [err, setErr] = useState('');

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

  const handleSelectExistingUser = (uid) => {
    setSelectedUserId(uid);
    const u = users.find((x) => x.id === uid);
    if (u) {
      setClientName(u.fullName || '');
      setClientDni(u.dni || '');
      setClientPhone(u.phone || '');
      setClientEmail(u.email || '');
    }
  };

  const handleAddItem = () => {
    setQuotaErr('');
    setErr('');
    const qNum = Math.max(1, parseInt(qty, 10) || 1);

    if (tariffId) {
      const t = (config.tariffs || []).find((x) => x.id === tariffId);
      if (!t) return;
      const check = checkQuotaAvailability({
        trip,
        allOrders: orders,
        baseLimits: config.quotaLimits,
        cartItems: items,
        quotaKey: t.quotaKey,
        addingQty: qNum,
      });
      if (!check.allowed) {
        setQuotaErr(check.message);
        return;
      }
      const unitFee = customFee !== '' ? Number(customFee) : Number(t.price);
      setItems((prev) => [
        ...prev,
        {
          id: generateId('itm'),
          name: customName.trim() ? `${t.name} (${customName.trim()})` : t.name,
          category: t.category,
          quantity: qNum,
          unitFee,
          subtotal: unitFee * qNum,
          quotaKey: t.quotaKey || null,
          isPorCotizar: unitFee <= 0,
        },
      ]);
    } else if (customName.trim()) {
      const unitFee = Math.max(0, Number(customFee) || 0);
      setItems((prev) => [
        ...prev,
        {
          id: generateId('itm'),
          name: customName.trim(),
          category: 'PESO Y MISCELÁNEOS',
          quantity: qNum,
          unitFee,
          subtotal: unitFee * qNum,
          quotaKey: null,
          isPorCotizar: unitFee <= 0,
        },
      ]);
    } else {
      setErr('Selecciona una tarifa o escribe un artículo manual.');
      return;
    }

    setTariffId('');
    setCustomName('');
    setCustomFee('');
    setQty(1);
  };

  const totalFee = items.reduce((s, i) => s + (Number(i.subtotal) || 0), 0);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErr('');
    if (!clientName.trim() || !clientDni.trim() || !clientPhone.trim()) {
      setErr('Nombre completo, DNI y Teléfono son obligatorios.');
      return;
    }
    if (items.length === 0) {
      setErr('Agrega al menos un artículo al pedido.');
      return;
    }
    if (deliveryType === 'provincia') {
      const req = ['recipientName', 'phone', 'dni', 'departamento', 'ciudad', 'provincia', 'agency', 'address', 'references'];
      for (const k of req) {
        if (!String(prov[k] || '').trim()) {
          setErr('Completa los 9 campos obligatorios de Envío a Provincia.');
          return;
        }
      }
      if (prov.agency === 'Otra opción' && !prov.otherAgency.trim()) {
        setErr('Especifica cuál es la "Otra opción" de agencia.');
        return;
      }
    }

    const order = {
      id: generateId('ord'),
      orderCode: generateOrderCode(orders),
      tripId: trip.id,
      tripName: trip.name,
      userId: selectedUserId || null,
      clientName: clientName.trim(),
      clientDni: clientDni.trim(),
      clientPhone: clientPhone.trim(),
      clientEmail: clientEmail.trim().toLowerCase(),
      items,
      totalFee,
      weightGrams: 0,
      status: totalFee > 0 ? 'Cotizado' : 'Por Cotizar',
      paid: false,
      deliveryType,
      provinceData: deliveryType === 'provincia' ? { ...prov } : null,
      receiptUrl: '',
      source: 'manual_admin',
      createdAt: new Date().toISOString(),
    };
    await onCreateOrder(order);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl border border-slate-200 overflow-hidden my-auto max-h-[92vh] flex flex-col"
      >
        <div className="px-5 py-4 bg-brand-600 text-white flex items-center justify-between shrink-0">
          <h3 className="font-bold">Registrar Pedido Manual — {trip.name}</h3>
          <button type="button" onClick={onClose}>
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          {/* Existing user selector */}
          {users.length > 0 && (
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Autocompletar desde cliente registrado (opcional)
              </label>
              <select
                value={selectedUserId}
                onChange={(e) => handleSelectExistingUser(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
              >
                <option value="">-- Cliente nuevo / escribir manual --</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.fullName} — DNI {u.dni} ({u.email})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              placeholder="Nombre completo *"
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
            <input
              type="text"
              required
              placeholder="DNI *"
              value={clientDni}
              onChange={(e) => setClientDni(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
            <input
              type="tel"
              required
              placeholder="Teléfono *"
              value={clientPhone}
              onChange={(e) => setClientPhone(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
            <input
              type="email"
              placeholder="Correo (opcional para avisos)"
              value={clientEmail}
              onChange={(e) => setClientEmail(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>

          {/* Add items using full internal tariff table */}
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="text-xs font-bold text-slate-700">Agregar artículos (Tarifario Interno)</div>
            <select
              value={tariffId}
              onChange={(e) => {
                setTariffId(e.target.value);
                const found = (config.tariffs || []).find((x) => x.id === e.target.value);
                if (found) setCustomFee(String(found.price));
              }}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
            >
              <option value="">-- Elegir del tarifario interno (o dejar vacío para manual) --</option>
              {TARIFF_CATEGORIES.map((cat) => (
                <optgroup key={cat} label={cat}>
                  {(config.tariffs || [])
                    .filter((t) => t.category === cat)
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} — ${t.price} USD
                      </option>
                    ))}
                </optgroup>
              ))}
            </select>

            <div className="grid sm:grid-cols-12 gap-2">
              <input
                type="text"
                placeholder="Detalle / nombre artículo"
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                className="sm:col-span-6 px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
              />
              <input
                type="number"
                step="0.01"
                placeholder="Fee USD"
                value={customFee}
                onChange={(e) => setCustomFee(e.target.value)}
                className="sm:col-span-3 px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
              />
              <input
                type="number"
                min="1"
                value={qty}
                onChange={(e) => setQty(e.target.value)}
                className="sm:col-span-3 px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
              />
            </div>

            {quotaErr && (
              <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{quotaErr}</span>
              </div>
            )}

            <button
              type="button"
              onClick={handleAddItem}
              className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Agregar artículo</span>
            </button>

            {items.length > 0 && (
              <div className="space-y-1 pt-2 border-t border-slate-200">
                {items.map((it) => (
                  <div key={it.id} className="flex items-center justify-between text-xs bg-white px-2.5 py-1.5 rounded-lg">
                    <span>
                      {it.quantity}x {it.name}
                    </span>
                    <div className="flex items-center gap-2">
                      <strong>{formatUSD(it.subtotal)}</strong>
                      <button
                        type="button"
                        onClick={() => setItems((prev) => prev.filter((x) => x.id !== it.id))}
                        className="text-rose-500"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
                <div className="text-right font-extrabold text-sm text-brand-700 pt-1">
                  Total: {formatUSD(totalFee)}
                </div>
              </div>
            )}
          </div>

          {/* Delivery type */}
          <div className="space-y-2">
            <div className="flex gap-3 text-xs font-bold">
              <label className="flex items-center gap-1.5">
                <input
                  type="radio"
                  checked={deliveryType === 'surco'}
                  onChange={() => setDeliveryType('surco')}
                />
                Recojo en Surco
              </label>
              <label className="flex items-center gap-1.5">
                <input
                  type="radio"
                  checked={deliveryType === 'provincia'}
                  onChange={() => setDeliveryType('provincia')}
                />
                Envío a Provincia (9 campos)
              </label>
            </div>

            {deliveryType === 'provincia' && (
              <div className="grid sm:grid-cols-3 gap-2 pt-2">
                <input placeholder="1. Destinatario *" value={prov.recipientName} onChange={(e) => setProv({ ...prov, recipientName: e.target.value })} className="px-2.5 py-2 rounded-lg border border-slate-300 text-xs" />
                <input placeholder="2. Teléfono *" value={prov.phone} onChange={(e) => setProv({ ...prov, phone: e.target.value })} className="px-2.5 py-2 rounded-lg border border-slate-300 text-xs" />
                <input placeholder="3. DNI *" value={prov.dni} onChange={(e) => setProv({ ...prov, dni: e.target.value })} className="px-2.5 py-2 rounded-lg border border-slate-300 text-xs" />
                <input placeholder="4. Departamento *" value={prov.departamento} onChange={(e) => setProv({ ...prov, departamento: e.target.value })} className="px-2.5 py-2 rounded-lg border border-slate-300 text-xs" />
                <input placeholder="5. Ciudad *" value={prov.ciudad} onChange={(e) => setProv({ ...prov, ciudad: e.target.value })} className="px-2.5 py-2 rounded-lg border border-slate-300 text-xs" />
                <input placeholder="6. Provincia *" value={prov.provincia} onChange={(e) => setProv({ ...prov, provincia: e.target.value })} className="px-2.5 py-2 rounded-lg border border-slate-300 text-xs" />
                <select value={prov.agency} onChange={(e) => setProv({ ...prov, agency: e.target.value })} className="px-2.5 py-2 rounded-lg border border-slate-300 text-xs bg-white">
                  <option value="">7. Agencia *</option>
                  {PROVINCE_AGENCIES.map((ag) => (
                    <option key={ag} value={ag}>{ag}</option>
                  ))}
                </select>
                {prov.agency === 'Otra opción' && (
                  <input placeholder="Especificar agencia *" value={prov.otherAgency} onChange={(e) => setProv({ ...prov, otherAgency: e.target.value })} className="px-2.5 py-2 rounded-lg border border-slate-300 text-xs" />
                )}
                <input placeholder="8. Dirección exacta *" value={prov.address} onChange={(e) => setProv({ ...prov, address: e.target.value })} className="px-2.5 py-2 rounded-lg border border-slate-300 text-xs" />
                <input placeholder="9. Referencias *" value={prov.references} onChange={(e) => setProv({ ...prov, references: e.target.value })} className="px-2.5 py-2 rounded-lg border border-slate-300 text-xs" />
              </div>
            )}
          </div>

          {err && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
              {err}
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-300 text-slate-600 text-sm font-semibold"
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="px-5 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-sm"
          >
            Guardar Pedido Manual
          </button>
        </div>
      </form>
    </div>
  );
}

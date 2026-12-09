import React, { useState } from 'react';
import {
  Package,
  Copy,
  Check,
  Upload,
  MapPin,
  Clock,
  User,
  ExternalLink,
  MessageCircle,
  Loader2,
  CheckCircle2,
  Image as ImageIcon,
  Calculator,
} from 'lucide-react';
import {
  buildWhatsAppLink,
  formatUSD,
  getStatusBadgeClasses,
} from '../utils/helpers';
import { uploadImageToCloudinary } from '../services/cloudinary';
import { sendOrderReceivedEmail } from '../services/emailjs';

export default function MyOrdersPage({
  config,
  trips,
  orders,
  currentUser,
  onOpenAuth,
  onOpenProfile,
  onUpdateOrder,
  onGoToQuote,
  onNotify,
}) {
  const [copiedId, setCopiedId] = useState(null);
  const [uploadingOrderId, setUploadingOrderId] = useState(null);
  const [previewMap, setPreviewMap] = useState({}); // { orderId: { file, objectUrl } }
  const [lightboxUrl, setLightboxUrl] = useState(null);

  if (!currentUser) {
    return (
      <div className="max-w-lg mx-auto bg-white rounded-3xl border border-slate-200 p-8 text-center shadow-sm space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-brand-100 text-brand-700 flex items-center justify-center mx-auto">
          <Package className="w-7 h-7" />
        </div>
        <h1 className="text-2xl font-extrabold text-slate-900">Mis Pedidos</h1>
        <p className="text-sm text-slate-600">
          Inicia sesión o crea tu cuenta para ver tus encargos, copiar la dirección del almacén en Miami con tu código único y subir tus comprobantes de compra.
        </p>
        <div className="flex flex-col sm:flex-row gap-2.5 justify-center pt-2">
          <button
            type="button"
            onClick={() => onOpenAuth('login')}
            className="px-6 py-3 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-sm transition"
          >
            Iniciar Sesión
          </button>
          <button
            type="button"
            onClick={() => onOpenAuth('register')}
            className="px-6 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-sm transition"
          >
            Crear mi Cuenta
          </button>
        </div>
      </div>
    );
  }

  const myOrders = orders.filter(
    (o) =>
      o.userId === currentUser.id ||
      (o.clientEmail &&
        currentUser.email &&
        o.clientEmail.toLowerCase() === currentUser.email.toLowerCase())
  );

  const buildCopyAddress = (orderCode) => {
    const addr = config.usaAddress || {};
    return [
      `Name: ${addr.recipientName || 'Sebastian Arcela'} (${orderCode})`,
      `Address: ${addr.street || '8313 NW 68TH ST'}`,
      `City/State/ZIP: ${addr.cityStateZip || 'MIAMI, FL 33166-2654'}`,
      `Country: ${addr.country || 'United States'}`,
      `Phone: ${addr.phone || '786-5770809'}`,
    ].join('\n');
  };

  const handleCopyAddress = async (order) => {
    try {
      await navigator.clipboard.writeText(buildCopyAddress(order.orderCode));
      setCopiedId(order.id);
      setTimeout(() => setCopiedId(null), 2500);
      onNotify?.('Dirección de Miami copiada con tu código ' + order.orderCode);
    } catch (_) {
      onNotify?.('No se pudo copiar automáticamente; selecciona el texto manualmente.', 'error');
    }
  };

  const handleFileSelect = (orderId, e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const objectUrl = URL.createObjectURL(file);
    setPreviewMap((prev) => ({
      ...prev,
      [orderId]: { file, objectUrl },
    }));
  };

  const handleCancelPreview = (orderId) => {
    setPreviewMap((prev) => {
      const next = { ...prev };
      if (next[orderId]?.objectUrl) URL.revokeObjectURL(next[orderId].objectUrl);
      delete next[orderId];
      return next;
    });
  };

  const handleUploadReceipt = async (order) => {
    const entry = previewMap[order.id];
    if (!entry?.file) return;

    setUploadingOrderId(order.id);
    try {
      const uploadRes = await uploadImageToCloudinary(entry.file, config.cloudinary);
      if (!uploadRes.ok) {
        onNotify?.(`Error al subir comprobante: ${uploadRes.error}`, 'error');
        return;
      }

      const nextStatus =
        order.status === 'Por Cotizar' || order.status === 'Cotizado'
          ? 'Pedido Recibido'
          : order.status;

      const updatedOrder = {
        ...order,
        receiptUrl: uploadRes.url,
        status: nextStatus,
        receiptUploadedAt: new Date().toISOString(),
      };

      await onUpdateOrder(updatedOrder);
      handleCancelPreview(order.id);

      // Trigger EmailJS Template 1 automatically
      const trip = trips.find((t) => t.id === order.tripId);
      const emailRes = await sendOrderReceivedEmail({
        order: updatedOrder,
        trip,
        config,
      });

      if (emailRes.ok) {
        onNotify?.('¡Comprobante subido! Te enviamos el correo de confirmación de Pedido Recibido.');
      } else {
        onNotify?.('¡Comprobante guardado correctamente! Tu pedido pasó a Pedido Recibido.');
      }
    } finally {
      setUploadingOrderId(null);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Client Header + Profile Shortcut */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Hola, {currentUser.fullName}
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            DNI: <strong>{currentUser.dni}</strong> • Tel: <strong>{currentUser.phone}</strong> • {currentUser.email}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onOpenProfile}
            className="px-4 py-2 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-700 font-semibold text-xs sm:text-sm flex items-center gap-1.5 transition"
          >
            <User className="w-4 h-4 text-brand-600" />
            <span>Editar Mi Perfil / Clave</span>
          </button>
          <button
            type="button"
            onClick={onGoToQuote}
            className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs sm:text-sm flex items-center gap-1.5 transition"
          >
            <Calculator className="w-4 h-4" />
            <span>Nuevo Encargo</span>
          </button>
        </div>
      </div>

      {/* Orders List */}
      {myOrders.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3">
          <Package className="w-10 h-10 text-slate-300 mx-auto" />
          <h2 className="font-bold text-lg text-slate-800">Aún no tienes encargos registrados</h2>
          <p className="text-sm text-slate-500">
            Cotiza tu primer pedido y obtén tu código único WCO para comprar en EE. UU.
          </p>
          <button
            type="button"
            onClick={onGoToQuote}
            className="px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-sm"
          >
            Cotizar Encargo ahora
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {myOrders.map((order) => {
            const trip = trips.find((t) => t.id === order.tripId);
            const preview = previewMap[order.id];
            const isUploading = uploadingOrderId === order.id;

            const waOrderLink = buildWhatsAppLink(
              config.whatsappNumber,
              `Hola We Carry On, te escribo por mi pedido #${order.orderCode} (${order.tripName || trip?.name || ''}).`
            );

            return (
              <div
                key={order.id}
                className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden"
              >
                {/* Order Top Strip */}
                <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-extrabold text-brand-700 bg-brand-50 border border-brand-200 px-3 py-1 rounded-lg text-sm">
                      {order.orderCode}
                    </span>
                    <span className="font-bold text-slate-800 text-sm">
                      {trip?.name || order.tripName}
                    </span>
                    <span
                      className={`px-3 py-1 rounded-full text-xs font-bold border ${getStatusBadgeClasses(
                        order.status
                      )}`}
                    >
                      {order.status}
                    </span>
                  </div>

                  <div className="text-right">
                    <div className="text-xs text-slate-500">Servicio estimado</div>
                    <div className="font-extrabold text-lg text-slate-900">
                      {order.status === 'Por Cotizar' && Number(order.totalFee) <= 0
                        ? 'Por Cotizar'
                        : formatUSD(order.totalFee)}
                    </div>
                  </div>
                </div>

                <div className="p-5 grid lg:grid-cols-12 gap-5">
                  {/* Left: Items & Delivery */}
                  <div className="lg:col-span-6 space-y-4">
                    <div>
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                        Artículos del pedido
                      </h3>
                      <ul className="space-y-1.5 text-sm">
                        {(order.items || []).map((item, idx) => (
                          <li
                            key={item.id || idx}
                            className="flex items-start justify-between gap-2 bg-slate-50 rounded-lg px-3 py-2"
                          >
                            <span className="font-medium text-slate-800">
                              {item.quantity}x {item.name}
                            </span>
                            {item.link && (
                              <a
                                href={item.link}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-brand-600 hover:text-brand-700 shrink-0"
                                title="Ver link"
                              >
                                <ExternalLink className="w-4 h-4" />
                              </a>
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-1">
                      <div className="font-bold text-slate-800 flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-brand-600" />
                        {order.deliveryType === 'provincia'
                          ? 'Envío a Provincia (flete nacional aparte)'
                          : 'Recojo gratuito previa cita en Santiago de Surco'}
                      </div>
                      {order.deliveryType === 'provincia' && order.provinceData ? (
                        <div>
                          {order.provinceData.recipientName} • {order.provinceData.ciudad},{' '}
                          {order.provinceData.provincia}, {order.provinceData.departamento} •{' '}
                          {order.provinceData.agency === 'Otra opción'
                            ? order.provinceData.otherAgency
                            : order.provinceData.agency}
                        </div>
                      ) : (
                        <div>
                          {config.surcoAddress} ({config.surcoReference})
                        </div>
                      )}
                    </div>

                    <a
                      href={waOrderLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 hover:text-emerald-800 bg-emerald-50 hover:bg-emerald-100 px-3.5 py-2 rounded-xl transition"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>Consultar este pedido por WhatsApp</span>
                    </a>
                  </div>

                  {/* Right: USA Address Copy + Receipt Upload */}
                  <div className="lg:col-span-6 space-y-4">
                    {/* USA Address Box */}
                    <div className="p-4 rounded-xl bg-brand-50/80 border border-brand-200 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold uppercase tracking-wider text-brand-800">
                          Dirección de Almacén en Miami (EE. UU.)
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyAddress(order)}
                          className="px-3 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs flex items-center gap-1.5 transition"
                        >
                          {copiedId === order.id ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              <span>¡Copiado!</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>Copiar dirección</span>
                            </>
                          )}
                        </button>
                      </div>

                      <div className="text-xs font-mono bg-white border border-brand-100 rounded-lg p-2.5 text-slate-800 leading-relaxed">
                        <div>
                          <strong>{config.usaAddress?.recipientName || 'Sebastian Arcela'}</strong>{' '}
                          <span className="text-brand-700 font-bold">({order.orderCode})</span>
                        </div>
                        <div>{config.usaAddress?.street || '8313 NW 68TH ST'}</div>
                        <div>{config.usaAddress?.cityStateZip || 'MIAMI, FL 33166-2654'}</div>
                        <div>{config.usaAddress?.country || 'United States'}</div>
                        <div>Tel: {config.usaAddress?.phone || '786-5770809'}</div>
                      </div>

                      <p className="text-[11px] text-brand-900 flex items-start gap-1.5">
                        <Clock className="w-3.5 h-3.5 shrink-0 mt-0.5 text-brand-600" />
                        <span>
                          <strong>Obligatorio:</strong> Tu compra debe ir a nombre de{' '}
                          <strong>{config.usaAddress?.recipientName || 'Sebastian Arcela'}</strong>{' '}
                          con tu código <strong>{order.orderCode}</strong>. Recepción lun-vie 9:00 am a 5:00 pm.
                        </span>
                      </p>
                    </div>

                    {/* Receipt Upload with Preview */}
                    <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-800">
                          Comprobante de compra en EE. UU.
                        </span>
                        {order.receiptUrl && (
                          <span className="text-[11px] font-bold text-emerald-700 inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Subido
                          </span>
                        )}
                      </div>

                      {order.receiptUrl && !preview && (
                        <div className="flex items-center gap-3">
                          <img
                            src={order.receiptUrl}
                            alt="Comprobante"
                            onClick={() => setLightboxUrl(order.receiptUrl)}
                            className="w-16 h-16 rounded-lg object-cover border border-slate-300 cursor-pointer hover:opacity-90"
                          />
                          <div className="text-xs text-slate-600 space-y-1">
                            <div>Tu comprobante ya fue registrado.</div>
                            <button
                              type="button"
                              onClick={() => setLightboxUrl(order.receiptUrl)}
                              className="text-brand-700 font-semibold hover:underline"
                            >
                              Ver imagen completa
                            </button>
                          </div>
                        </div>
                      )}

                      {preview ? (
                        <div className="space-y-3">
                          <div className="text-xs font-semibold text-slate-600">
                            Vista previa antes de enviar:
                          </div>
                          <img
                            src={preview.objectUrl}
                            alt="Vista previa"
                            className="max-h-48 rounded-xl border border-slate-300 object-contain bg-white p-1"
                          />
                          <div className="flex gap-2">
                            <button
                              type="button"
                              disabled={isUploading}
                              onClick={() => handleUploadReceipt(order)}
                              className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white font-bold text-xs flex items-center gap-1.5"
                            >
                              {isUploading ? (
                                <>
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  <span>Subiendo y enviando correo...</span>
                                </>
                              ) : (
                                <>
                                  <Upload className="w-3.5 h-3.5" />
                                  <span>Confirmar y subir comprobante</span>
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              disabled={isUploading}
                              onClick={() => handleCancelPreview(order.id)}
                              className="px-3 py-2 rounded-xl border border-slate-300 text-slate-600 hover:bg-slate-100 text-xs font-semibold"
                            >
                              Cancelar
                            </button>
                          </div>
                        </div>
                      ) : (
                        <label className="cursor-pointer flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border-2 border-dashed border-brand-300 bg-white hover:bg-brand-50 text-brand-700 font-bold text-xs transition">
                          <ImageIcon className="w-4 h-4" />
                          <span>
                            {order.receiptUrl
                              ? 'Reemplazar imagen del comprobante'
                              : 'Subir foto o captura de tu compra'}
                          </span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => handleFileSelect(order.id, e)}
                          />
                        </label>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Lightbox */}
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setLightboxUrl(null)}
        >
          <img
            src={lightboxUrl}
            alt="Comprobante ampliado"
            className="max-w-full max-h-[90vh] rounded-xl shadow-2xl"
          />
        </div>
      )}
    </div>
  );
}

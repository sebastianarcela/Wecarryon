import React from 'react';
import {
  Plane,
  Calendar,
  Clock,
  ShieldCheck,
  AlertTriangle,
  MapPin,
  MessageCircle,
  ArrowRight,
  Sparkles,
  CheckCircle2,
  Package,
} from 'lucide-react';
import { buildWhatsAppLink, formatDateLong } from '../utils/helpers';

export default function LandingPage({ config, trips, onStartQuote, onGoToOrders }) {
  const openTrips = trips.filter((t) => t.status === 'open');
  const customsWaLink = buildWhatsAppLink(
    config.whatsappNumber,
    'Hola We Carry On, quiero consultar por evaluación arancelaria para un artículo especial (lente, cámara, dron o repuesto).'
  );
  const generalWaLink = buildWhatsAppLink(
    config.whatsappNumber,
    'Hola We Carry On, tengo una consulta sobre los próximos viajes de USA a Perú.'
  );

  return (
    <div className="space-y-10 sm:space-y-14">
      {/* HERO SECTION */}
      <section className="relative rounded-3xl overflow-hidden bg-gradient-to-br from-brand-800 via-brand-700 to-teal-900 text-white shadow-xl">
        <div
          className="absolute inset-0 bg-cover bg-center opacity-25 mix-blend-luminosity"
          style={{ backgroundImage: `url(${config.branding?.heroPhotoUrl || ''})` }}
        />
        <div className="relative z-10 px-6 py-10 sm:px-10 sm:py-14 lg:py-16 grid lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-5">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/15 backdrop-blur border border-white/25 text-xs sm:text-sm font-semibold text-brand-100">
              <Plane className="w-4 h-4" />
              <span>Encargos de USA a Lima y todo el Perú</span>
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold leading-tight tracking-tight">
              ¡Ahórrate el viaje! Viajamos por ti para traerte todo lo que quieras de USA.
            </h1>

            <p className="text-base sm:text-lg text-brand-50/95 max-w-2xl leading-relaxed">
              Compra online y nosotros te lo traemos. Cotiza tu encargo al instante, envía tus paquetes a nuestro almacén en Miami y recógelo en Santiago de Surco o recíbelo en provincia.
            </p>

            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={() => onStartQuote(openTrips[0]?.id)}
                className="px-6 py-3.5 rounded-xl bg-white text-brand-800 hover:bg-brand-50 font-extrabold text-sm sm:text-base shadow-lg flex items-center gap-2 transition"
              >
                <Sparkles className="w-5 h-5 text-brand-600" />
                <span>Cotizar mi Encargo</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onGoToOrders}
                className="px-5 py-3.5 rounded-xl bg-brand-900/50 hover:bg-brand-900/75 border border-white/25 text-white font-semibold text-sm sm:text-base flex items-center gap-2 transition"
              >
                <Package className="w-5 h-5" />
                <span>Mis Pedidos</span>
              </button>
            </div>
          </div>

          {/* Secondary Visual Card */}
          <div className="lg:col-span-5">
            <div className="bg-white/10 backdrop-blur-md border border-white/20 rounded-2xl p-4 sm:p-5 space-y-4">
              {config.branding?.secondaryPhotoUrl && (
                <div className="aspect-[16/10] rounded-xl overflow-hidden bg-brand-950/30">
                  <img
                    src={config.branding.secondaryPhotoUrl}
                    alt="Compras en USA"
                    className="w-full h-full object-cover"
                  />
                </div>
              )}
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="bg-white/10 rounded-xl p-2.5">
                  <div className="font-extrabold text-lg">1. Cotiza</div>
                  <div className="text-[11px] text-brand-100">Lista o link con IA</div>
                </div>
                <div className="bg-white/10 rounded-xl p-2.5">
                  <div className="font-extrabold text-lg">2. Compra</div>
                  <div className="text-[11px] text-brand-100">Envía a Miami</div>
                </div>
                <div className="bg-white/10 rounded-xl p-2.5">
                  <div className="font-extrabold text-lg">3. Recibe</div>
                  <div className="text-[11px] text-brand-100">Pago contra entrega</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* PRÓXIMOS VIAJES PROGRAMADOS */}
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-brand-600">
              Calendario Oficial
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">
              Próximos Viajes Programados
            </h2>
          </div>
          <a
            href={generalWaLink}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm font-semibold text-brand-700 hover:text-brand-800 inline-flex items-center gap-1.5"
          >
            <MessageCircle className="w-4 h-4" />
            ¿Dudas con fechas? Escríbenos por WhatsApp
          </a>
        </div>

        {/* Fixed Warehouse Hours Banner */}
        <div className="flex items-start gap-3 p-4 rounded-2xl bg-brand-50 border border-brand-200 text-brand-900">
          <Clock className="w-5 h-5 text-brand-600 shrink-0 mt-0.5" />
          <div className="text-sm">
            <span className="font-bold">Horario fijo de nuestro almacén en EE. UU.: </span>
            <span>
              {config.usaAddress?.hours ||
                'Recepción de paquetes de lunes a viernes de 9:00 am a 5:00 pm (cerrado sábados, domingos y feriados)'}
            </span>
          </div>
        </div>

        {openTrips.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-slate-500">
            Pronto anunciaremos nuestra próxima fecha de viaje. Escríbenos por WhatsApp para más información.
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
            {openTrips.map((trip) => (
              <div
                key={trip.id}
                className="bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition overflow-hidden flex flex-col"
              >
                <div className="bg-gradient-to-r from-brand-600 to-teal-600 px-5 py-4 text-white">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider bg-white/20 px-2.5 py-0.5 rounded-full">
                      Cupos abiertos
                    </span>
                    <Plane className="w-4 h-4 opacity-90" />
                  </div>
                  <h3 className="text-xl font-extrabold mt-2">{trip.name}</h3>
                  {trip.tripDatesLabel && (
                    <p className="text-xs text-brand-100 mt-0.5">{trip.tripDatesLabel}</p>
                  )}
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-3 text-sm">
                    <div className="flex items-start gap-2.5">
                      <Calendar className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <div>
                        <div className="text-xs text-slate-500 font-medium">
                          Fecha límite de recepción en almacén EE. UU.
                        </div>
                        <div className="font-bold text-slate-900 capitalize">
                          {formatDateLong(trip.cutoffDate)}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-brand-600 shrink-0 mt-0.5" />
                      <div>
                        <div className="text-xs text-slate-500 font-medium">
                          Fecha estimada de llegada a Lima
                        </div>
                        <div className="font-bold text-slate-900 capitalize">
                          {formatDateLong(trip.arrivalDate)}
                        </div>
                      </div>
                    </div>

                    <div className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-xl p-2.5">
                      Recepción de paquetes de lunes a viernes de 9:00 am a 5:00 pm (cerrado sábados, domingos y feriados).
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onStartQuote(trip.id)}
                    className="w-full py-2.5 px-4 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-sm flex items-center justify-center gap-2 transition"
                  >
                    <span>Cotizar en este viaje</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* TRES AVISOS INFORMATIVOS DESTACADOS */}
      <section className="space-y-5">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-brand-600">
            Información Importante
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">
            Lo que debes saber antes de pedir
          </h2>
        </div>

        <div className="grid md:grid-cols-3 gap-5">
          {/* Aviso A: Modalidad de pago */}
          <div className="bg-white rounded-2xl border border-emerald-200 p-6 shadow-sm flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="w-11 h-11 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <h3 className="font-extrabold text-lg text-slate-900">
                Modalidad de pago segura
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                El pago del servicio (en USD) es <strong>contra entrega</strong>, coordinado directamente por nuestro WhatsApp oficial (<strong>{config.whatsappDisplay}</strong>).
              </p>
              <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-100 rounded-xl p-3">
                Por tu seguridad, <strong>nunca solicitamos pagos dentro de la web</strong> ni enviamos números de cuentas bancarias por correo electrónico.
              </p>
            </div>
          </div>

          {/* Aviso B: Equipos especiales */}
          <div className="bg-white rounded-2xl border border-amber-200 p-6 shadow-sm flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="w-11 h-11 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <h3 className="font-extrabold text-lg text-slate-900">
                Equipos especiales y aduanas
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Artículos como <strong>lentes fotográficos, cámaras profesionales, drones o repuestos vehiculares</strong> (autos o motos) pueden pagar impuestos y requerir evaluación arancelaria previa.
              </p>
            </div>
            <a
              href={customsWaLink}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-sm flex items-center justify-center gap-2 transition"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Consultar por WhatsApp</span>
            </a>
          </div>

          {/* Aviso C: Entregas en Perú */}
          <div className="bg-white rounded-2xl border border-brand-200 p-6 shadow-sm flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="w-11 h-11 rounded-xl bg-brand-100 text-brand-700 flex items-center justify-center">
                <MapPin className="w-6 h-6" />
              </div>
              <h3 className="font-extrabold text-lg text-slate-900">
                Entregas en Lima y Provincias
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                <strong>Recojo gratuito previa cita</strong> en Santiago de Surco (Lima): {config.surcoAddress}.
              </p>
              <p className="text-xs text-brand-900 bg-brand-50 border border-brand-100 rounded-xl p-3">
                También hacemos <strong>envíos a todo el Perú</strong>. En envíos a provincia, el costo de transporte nacional se cotiza aparte según la tarifa de cada agencia.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

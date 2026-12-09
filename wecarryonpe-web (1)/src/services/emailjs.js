import emailjs from '@emailjs/browser';
import {
  formatDeliveryDetailsText,
  formatItemsListText,
  formatUSDPlain,
} from '../utils/helpers';

export async function sendOrderReceivedEmail({ order, trip, config }) {
  const ejs = config?.emailjs;
  if (!ejs?.serviceId || !ejs?.publicKey || !ejs?.templateReceived) {
    return { ok: false, error: 'EmailJS no está configurado.' };
  }
  if (!order?.clientEmail) {
    return { ok: false, error: 'El pedido no tiene correo de cliente.' };
  }

  const templateParams = {
    email: order.clientEmail,
    client_name: order.clientName || 'Cliente',
    trip_name: trip?.name || order.tripName || 'Próximo Viaje',
    order_id: order.orderCode,
    items_list: formatItemsListText(order.items),
    total_fee: formatUSDPlain(order.totalFee),
    contact_phone: config?.whatsappDisplay || '+51 989 344 523',
  };

  try {
    await emailjs.send(ejs.serviceId, ejs.templateReceived, templateParams, {
      publicKey: ejs.publicKey,
    });
    return { ok: true };
  } catch (err) {
    console.error('Error EmailJS (Pedido Recibido):', err);
    return { ok: false, error: err?.text || err?.message || 'No se pudo enviar el correo.' };
  }
}

export async function sendOrderReadyEmail({ order, trip, config }) {
  const ejs = config?.emailjs;
  if (!ejs?.serviceId || !ejs?.publicKey || !ejs?.templateReady) {
    return { ok: false, error: 'EmailJS no está configurado.' };
  }
  if (!order?.clientEmail) {
    return { ok: false, error: 'El pedido no tiene correo de cliente.' };
  }

  const templateParams = {
    email: order.clientEmail,
    client_name: order.clientName || 'Cliente',
    trip_name: trip?.name || order.tripName || 'Viaje We Carry On',
    order_id: order.orderCode,
    items_list: formatItemsListText(order.items),
    total_fee: formatUSDPlain(order.totalFee),
    delivery_details: formatDeliveryDetailsText(order, config),
    contact_phone: config?.whatsappDisplay || '+51 989 344 523',
  };

  try {
    await emailjs.send(ejs.serviceId, ejs.templateReady, templateParams, {
      publicKey: ejs.publicKey,
    });
    return { ok: true };
  } catch (err) {
    console.error('Error EmailJS (Pedido Listo):', err);
    return {
      ok: false,
      error:
        err?.text ||
        err?.message ||
        'No se pudo enviar el correo. Si el Template ID tiene espacio ("Pedido Chequeado"), verifica su nombre en EmailJS.',
    };
  }
}

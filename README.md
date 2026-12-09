# We Carry On Perú (`wecarryonpe.com`)

Plataforma web oficial de **We Carry On Perú** para cotizar encargos desde Estados Unidos hacia Perú, controlar cupos por viajero, subir comprobantes de compra, enviar notificaciones automáticas por correo y gestionar viajes, finanzas, clientes y cotizaciones híbridas con IA.

## Tecnologías integradas
- **Frontend:** React + Vite + Tailwind CSS
- **Base de datos en tiempo real:** Firebase Cloud Firestore (`wecarryon-3d6f0`)
- **Imágenes y comprobantes:** Cloudinary (`fh7sraur`)
- **Correos automáticos:** EmailJS + Hostinger (`info@wecarryonpe.com`)
- **Cotizador Híbrido con IA:** Vercel Serverless Function (`/api/quote`) conectada a Google Gemini + Memoria en Firestore (`ai_memory`)

## Cómo activar la IA del cotizador en Vercel
1. Crea una clave gratuita en [Google AI Studio](https://aistudio.google.com/apikey).
2. En tu proyecto de **Vercel**, ve a **Settings -> Environment Variables**.
3. Agrega la variable:
   - **Key:** `GEMINI_API_KEY`
   - **Value:** *(pega tu clave de Google AI Studio)*
4. Haz clic en **Save** y luego en **Deployments -> Redeploy**.

*(Si aún no configuras `GEMINI_API_KEY`, el cotizador sigue funcionando automáticamente con tus 62 tarifas oficiales, tu memoria histórica local y pasando artículos desconocidos a "Por Cotizar").*

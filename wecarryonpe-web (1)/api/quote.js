export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method === 'GET') {
    return res.status(200).json({
      ok: true,
      aiConfigured: Boolean(process.env.GEMINI_API_KEY),
      service: 'We Carry On Hybrid AI Quoter',
    });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(200).json({
      ok: false,
      reason: 'NO_API_KEY',
      message: 'GEMINI_API_KEY no configurada en Vercel. Se usará el motor local.',
    });
  }

  try {
    const { query, url, tariffs = [], memory = [] } = req.body || {};
    const combinedInput = [query, url].filter(Boolean).join(' | ').trim();

    if (!combinedInput) {
      return res.status(400).json({ ok: false, error: 'Falta enlace o descripción del producto.' });
    }

    const tariffLines = tariffs
      .filter((t) => !t.adminOnly)
      .map(
        (t) =>
          `- ${t.name} | Cat: ${t.category} | USD: ${t.price} | Cupo: ${t.quotaKey || 'ninguno'}${t.customsWarning ? ' | AVISO ARANCELARIO' : ''}${t.forcePorCotizar ? ' | SIEMPRE POR COTIZAR' : ''}`
      )
      .join('\n');

    const memoryLines = memory
      .slice(0, 60)
      .map(
        (m) =>
          `- "${m.productName}" -> $${m.unitFee} USD (Cat: ${m.category || 'General'}, Cupo: ${m.quotaKey || 'ninguno'})`
      )
      .join('\n');

    const systemPrompt = `Eres el cotizador inteligente interno de We Carry On Perú (encargos de compras online de USA a Perú en maleta de viajero).
Tu tarea es analizar el enlace (URL) y/o descripción de un producto que un cliente quiere traer de EE. UU. y estimar el FEE DEL SERVICIO EN DÓLARES (USD) usando:
1) La tabla interna oficial de tarifas.
2) La memoria histórica de productos reales aprobados por We Carry On.

REGLAS ESTRICTAS DE SEGURIDAD Y PRECISIÓN:
- NUNCA menciones ni reveles precios unitarios de la tabla interna, fórmulas, ni listas en el campo "reason".
- Si el producto es un DRON, REPUESTO DE AUTO/MOTO, LENTE PROFESIONAL DE CÁMARA, CÁMARA PROFESIONAL MUY CARA, ARTÍCULO MUY GRANDE O PESADO (>3kg como muebles, electrodomésticos grandes, monitores, televisores), ARTÍCULO DE LUJO (> $500 USD) o si el enlace es totalmente genérico/ilegible (ej: solo "https://a.co/d/xxxx" sin descripción alguna del producto): devuelve status = "por_cotizar", unit_fee_usd = 0.
- Si es un enlace de Amazon/Nike/Sephora/Target/etc. que contiene el nombre del producto en la URL (slug) o el usuario escribió una descripción clara, infiere el producto, su peso/tamaño típico y calcula un fee justo y conservador (en enteros USD) alineado a las tarifas oficiales y a la memoria histórica.
- Mapea correctamente quota_key SOLO si aplica a una de estas 9 categorías exactas:
  "laptops", "celulares", "vitaminas", "camaras", "ipads", "smartwatches", "calzado", "suplementos_pote", "the_ordinary", o null si no aplica.
- Si el producto podría requerir evaluación aduanera (cámaras, lentes, drones, repuestos, electrónica de alto valor), marca customs_warning = true.
- Responde ÚNICAMENTE con un objeto JSON válido con estas claves exactas:
{
  "status": "estimated" | "por_cotizar",
  "product_name": "Nombre limpio y corto del producto en español",
  "matched_category": "TECH" | "ROPA Y CALZADO" | "VITAMINAS Y SUPLEMENTOS" | "MAKEUP, PERFUMES Y CREMAS" | "PESO Y MISCELÁNEOS",
  "quota_key": "laptops" | "celulares" | "vitaminas" | "camaras" | "ipads" | "smartwatches" | "calzado" | "suplementos_pote" | "the_ordinary" | null,
  "unit_fee_usd": number,
  "customs_warning": boolean,
  "reason": "Frase breve (máx 18 palabras) amigable para el cliente sin revelar tarifario interno"
}

TABLA OFICIAL INTERNA (USD):
${tariffLines}

MEMORIA HISTÓRICA DE PRODUCTOS APROBADOS (USD):
${memoryLines}`;

    const userPrompt = `Analiza y cotiza este encargo del cliente:
Descripción del cliente: ${query || '(no escrita)'}
Enlace de tienda USA: ${url || '(no pegado)'}`;

    const models = ['gemini-2.5-flash', 'gemini-2.0-flash'];
    let geminiData = null;
    let lastErr = null;

    for (const model of models) {
      try {
        const response = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ role: 'user', parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }] }],
              generationConfig: {
                temperature: 0.15,
                responseMimeType: 'application/json',
              },
            }),
          }
        );

        if (!response.ok) {
          lastErr = await response.text();
          continue;
        }

        const json = await response.json();
        const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) {
          geminiData = JSON.parse(text);
          break;
        }
      } catch (err) {
        lastErr = String(err);
      }
    }

    if (!geminiData) {
      return res.status(200).json({
        ok: false,
        reason: 'GEMINI_ERROR',
        details: lastErr,
      });
    }

    const validQuotas = new Set([
      'laptops',
      'celulares',
      'vitaminas',
      'camaras',
      'ipads',
      'smartwatches',
      'calzado',
      'suplementos_pote',
      'the_ordinary',
    ]);

    const cleanFee =
      geminiData.status === 'por_cotizar'
        ? 0
        : Math.max(5, Math.round(Number(geminiData.unit_fee_usd) || 0));

    return res.status(200).json({
      ok: true,
      result: {
        status: geminiData.status === 'por_cotizar' || cleanFee <= 0 ? 'por_cotizar' : 'estimated',
        productName: String(geminiData.product_name || query || 'Producto de USA').slice(0, 120),
        category: geminiData.matched_category || 'PESO Y MISCELÁNEOS',
        quotaKey: validQuotas.has(geminiData.quota_key) ? geminiData.quota_key : null,
        unitFee: geminiData.status === 'por_cotizar' ? 0 : cleanFee,
        customsWarning: Boolean(geminiData.customs_warning),
        reason:
          geminiData.reason ||
          'Estimado referencial calculado según categoría y tamaño típico. Sujeto a verificación.',
      },
    });
  } catch (error) {
    return res.status(200).json({
      ok: false,
      reason: 'SERVER_ERROR',
      details: String(error),
    });
  }
}

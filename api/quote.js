async function fetchPageMetadata(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  let targetUrl = rawUrl.trim();
  if (!/^https?:\/\//i.test(targetUrl)) {
    targetUrl = `https://${targetUrl}`;
  }

  try {
    const parsed = new URL(targetUrl);
    if (!['http:', 'https:'].includes(parsed.protocol)) return '';
  } catch (_) {
    return '';
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3500);

  try {
    const resp = await fetch(targetUrl, {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9,es;q=0.8',
      },
    });

    if (!resp.ok) return '';
    const finalUrl = resp.url || targetUrl;
    const html = (await resp.text()).slice(0, 60000);

    const decodeEntities = (s) =>
      String(s || '')
        .replace(/&amp;/g, '&')
        .replace(/&quot;/g, '"')
        .replace(/&#39;|&apos;/g, "'")
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/\s+/g, ' ')
        .trim();

    const ogTitle =
      html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i)?.[1] ||
      html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:title["']/i)?.[1] ||
      '';
    const titleTag = html.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1] || '';
    const ogDesc =
      html.match(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i)?.[1] ||
      html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i)?.[1] ||
      '';

    const cleanTitle = decodeEntities(ogTitle || titleTag);
    const cleanDesc = decodeEntities(ogDesc).slice(0, 220);

    // Ignore generic bot-wall titles
    if (/robot check|access denied|just a moment|attention required|captcha/i.test(cleanTitle)) {
      return finalUrl !== targetUrl ? `URL resuelta: ${finalUrl}` : '';
    }

    return [
      finalUrl !== targetUrl ? `URL final: ${finalUrl}` : '',
      cleanTitle ? `Título de página: ${cleanTitle}` : '',
      cleanDesc ? `Descripción web: ${cleanDesc}` : '',
    ]
      .filter(Boolean)
      .join(' | ');
  } catch (_) {
    return '';
  } finally {
    clearTimeout(timeout);
  }
}

async function callGeminiWithKey(apiKey, promptText) {
  const models = ['gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-2.0-flash'];
  const endpoints = [
    (m) => `https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`,
  ];

  // If the key uses the new AQ. format, also try Vertex AI Express as fallback if Studio rejects it
  if (apiKey.startsWith('AQ.')) {
    endpoints.push(
      (m) => `https://aiplatform.googleapis.com/v1beta1/publishers/google/models/${m}:generateContent`
    );
  }

  let lastError = '';

  for (const buildUrl of endpoints) {
    for (const model of models) {
      try {
        const response = await fetch(buildUrl(model), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': apiKey,
          },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: promptText }] }],
            generationConfig: {
              temperature: 0.1,
              responseMimeType: 'application/json',
            },
          }),
        });

        if (!response.ok) {
          const errText = await response.text();
          lastError = `${model} (${response.status}): ${errText.slice(0, 220)}`;
          continue;
        }

        const json = await response.json();
        const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!rawText) continue;

        const cleaned = rawText
          .replace(/^```json\s*/i, '')
          .replace(/^```\s*/i, '')
          .replace(/\s*```$/i, '')
          .trim();

        const parsed = JSON.parse(cleaned);
        return { ok: true, data: parsed, modelUsed: model };
      } catch (err) {
        lastError = `${model}: ${String(err)}`;
      }
    }
  }

  return { ok: false, error: lastError || 'No se recibió respuesta de Gemini.' };
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const apiKey = (process.env.GEMINI_API_KEY || '').trim().replace(/^["']|["']$/g, '');

  if (req.method === 'GET') {
    return res.status(200).json({
      ok: true,
      aiConfigured: Boolean(apiKey),
      keyPrefix: apiKey ? `${apiKey.slice(0, 4)}...` : null,
      service: 'We Carry On Hybrid AI Quoter v2',
    });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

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

    // Fetch webpage metadata if URL was provided (helps decode Amazon / a.co / Sephora / Nike links)
    const pageMeta = url ? await fetchPageMetadata(url) : '';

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
Tu trabajo es detectar AUTOMÁTICAMENTE qué producto quiere traer el cliente (sin pedirle que busque en ninguna lista) y calcular el FEE DEL SERVICIO EN DÓLARES (USD) siguiendo este orden de prioridad:
1) PRIMERO busca si el producto encaja exactamente o de forma equivalente en la TABLA OFICIAL INTERNA de tarifas (por ejemplo: cualquier modelo de iPhone -> iPhone $100; cualquier MacBook -> MacBook $120; zapatillas deportivas -> Zapatillas sin caja $20 o con caja $25 si el cliente menciona "con caja"; vitaminas en frasco -> Vitaminas pequeñas $9 o grandes $11; etc.).
2) SEGUNDO revisa la MEMORIA HISTÓRICA de productos reales aprobados por We Carry On.
3) TERCERO, si es un producto común de tiendas de EE. UU. que cabe en maleta y no está exacto en las listas, estima un fee justo y conservador en enteros USD proporcional a su tamaño y peso típico.

REGLAS ESTRICTAS:
- NUNCA menciones precios unitarios de la tabla interna, listas ni fórmulas en el campo "reason".
- Si el producto es un DRON, REPUESTO DE AUTO/MOTO, LENTE PROFESIONAL DE CÁMARA, ARTÍCULO MUY GRANDE O PESADO (>3kg como muebles, monitores, televisores, electrodomésticos grandes), ARTÍCULO DE LUJO (> $600 USD que no sea laptop/iPhone) o si SOLO pegaron un enlace corto ilegible sin título ni descripción: devuelve status = "por_cotizar", unit_fee_usd = 0.
- Mapea correctamente quota_key SOLO si aplica a una de estas 9 categorías exactas:
  "laptops", "celulares", "vitaminas", "camaras", "ipads", "smartwatches", "calzado", "suplementos_pote", "the_ordinary", o null si no aplica.
- Si el producto puede requerir evaluación aduanera (cámaras profesionales, lentes de cámara, drones, repuestos, laptops >$2000), marca customs_warning = true.
- Responde ÚNICAMENTE con un objeto JSON válido con estas claves exactas:
{
  "status": "estimated" | "por_cotizar",
  "product_name": "Nombre limpio y corto del producto detectado en español",
  "matched_category": "TECH" | "ROPA Y CALZADO" | "VITAMINAS Y SUPLEMENTOS" | "MAKEUP, PERFUMES Y CREMAS" | "PESO Y MISCELÁNEOS",
  "quota_key": "laptops" | "celulares" | "vitaminas" | "camaras" | "ipads" | "smartwatches" | "calzado" | "suplementos_pote" | "the_ordinary" | null,
  "unit_fee_usd": number,
  "customs_warning": boolean,
  "reason": "Frase breve (máx 18 palabras) amigable explicando el producto detectado sin revelar tarifas internas"
}

TABLA OFICIAL INTERNA (USD):
${tariffLines}

MEMORIA HISTÓRICA DE PRODUCTOS APROBADOS (USD):
${memoryLines}`;

    const userPrompt = `Analiza, detecta automáticamente el producto y cotiza este encargo:
Descripción escrita por el cliente: ${query || '(no escrita)'}
Enlace de tienda USA: ${url || '(no pegado)'}
Información extraída automáticamente del enlace: ${pageMeta || '(no disponible)'}`;

    const aiRes = await callGeminiWithKey(apiKey, `${systemPrompt}\n\n${userPrompt}`);

    if (!aiRes.ok) {
      return res.status(200).json({
        ok: false,
        reason: 'GEMINI_ERROR',
        details: aiRes.error,
      });
    }

    const geminiData = aiRes.data;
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
      modelUsed: aiRes.modelUsed,
      result: {
        status: geminiData.status === 'por_cotizar' || cleanFee <= 0 ? 'por_cotizar' : 'estimated',
        productName: String(geminiData.product_name || query || 'Producto de USA').slice(0, 120),
        category: geminiData.matched_category || 'PESO Y MISCELÁNEOS',
        quotaKey: validQuotas.has(geminiData.quota_key) ? geminiData.quota_key : null,
        unitFee: geminiData.status === 'por_cotizar' ? 0 : cleanFee,
        customsWarning: Boolean(geminiData.customs_warning),
        reason:
          geminiData.reason ||
          'Producto detectado automáticamente. Estimado referencial sujeto a verificación.',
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

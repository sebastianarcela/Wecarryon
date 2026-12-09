import { normalizeText } from '../utils/helpers';

export function extractHintsFromUrl(rawUrl) {
  if (!rawUrl) return '';
  try {
    const parsed = new URL(rawUrl.startsWith('http') ? rawUrl : `https://${rawUrl}`);
    const host = parsed.hostname.replace(/^www\./, '');
    const pathSegments = parsed.pathname
      .split('/')
      .filter(
        (seg) =>
          seg &&
          seg.length > 2 &&
          !/^(dp|gp|product|products|p|item|s|ip|d|ref|B0[A-Z0-9]{8})$/i.test(seg)
      )
      .map((seg) => decodeURIComponent(seg).replace(/[-_+]/g, ' '))
      .join(' ');
    return `${host} ${pathSegments}`.trim();
  } catch (_) {
    return String(rawUrl).replace(/[-_+/]/g, ' ');
  }
}

const RESTRICTED_KEYWORDS = [
  'drone', 'dron', 'dji mavic', 'dji mini', 'repuesto', 'autoparte',
  'pastillas de freno', 'amortiguador', 'alternador', 'car part', 'brake pad',
  'bumper', 'headlight assembly', 'motor part', 'lente profesional',
  'camera lens', 'sony fe', 'canon rf', 'nikkor', 'sigma art', 'televisor',
  'monitor 27', 'monitor 32',
];

const KEYWORD_TO_TARIFF_RULES = [
  { keywords: ['iphone', 'smartphone', 'galaxy s2', 'pixel 9', 'pixel 8', 'celular'], quotaKey: 'celulares', category: 'TECH', fee: 100 },
  { keywords: ['macbook', 'mac book'], quotaKey: 'laptops', category: 'TECH', fee: 120 },
  { keywords: ['gaming laptop', 'laptop gaming', 'laptop 16', 'laptop 17', 'rog strix', 'alienware'], quotaKey: 'laptops', category: 'TECH', fee: 160 },
  { keywords: ['laptop', 'notebook', 'thinkpad', 'ultrabook'], quotaKey: 'laptops', category: 'TECH', fee: 150 },
  { keywords: ['ipad pro'], quotaKey: 'ipads', category: 'TECH', fee: 60 },
  { keywords: ['ipad air'], quotaKey: 'ipads', category: 'TECH', fee: 50 },
  { keywords: ['ipad mini'], quotaKey: 'ipads', category: 'TECH', fee: 50 },
  { keywords: ['ipad 9', 'ipad 9na'], quotaKey: 'ipads', category: 'TECH', fee: 40 },
  { keywords: ['ipad'], quotaKey: 'ipads', category: 'TECH', fee: 45 },
  { keywords: ['apple watch'], quotaKey: 'smartwatches', category: 'TECH', fee: 35 },
  { keywords: ['smartwatch', 'garmin watch', 'pixel watch', 'galaxy watch', 'reloj inteligente'], quotaKey: 'smartwatches', category: 'TECH', fee: 35 },
  { keywords: ['gopro', 'go pro'], quotaKey: 'camaras', category: 'TECH', fee: 35 },
  { keywords: ['camara profesional', 'mirrorless', 'canon eos', 'sony alpha'], quotaKey: 'camaras', category: 'TECH', fee: 65, customsWarning: true },
  { keywords: ['airpods', 'air pods'], quotaKey: null, category: 'TECH', fee: 17 },
  { keywords: ['apple pencil'], quotaKey: null, category: 'TECH', fee: 15 },
  { keywords: ['powerbank', 'power bank', 'bateria externa', 'anker'], quotaKey: null, category: 'TECH', fee: 10 },
  { keywords: ['sandisk', 'ssd', 'portable ssd', 'disco solido'], quotaKey: null, category: 'TECH', fee: 12 },
  { keywords: ['headphone', 'audifonos', 'bose quietcomfort', 'sony wh', 'beats studio'], quotaKey: null, category: 'TECH', fee: 22 },
  { keywords: ['cargador cubito', 'cubito cargador', 'adaptador apple'], quotaKey: null, category: 'TECH', fee: 8 },
  { keywords: ['cable cargador', 'cable usb', 'cable lightning'], quotaKey: null, category: 'TECH', fee: 7 },
  { keywords: ['zapatilla con caja', 'zapatillas con caja', 'sneakers con caja'], quotaKey: 'calzado', category: 'ROPA Y CALZADO', fee: 25 },
  { keywords: ['zapatilla', 'sneaker', 'jordan', 'dunk', 'air max', 'yeezy', 'running shoe', 'new balance', 'asics', 'adidas samba', 'nike shoe', 'tenis'], quotaKey: 'calzado', category: 'ROPA Y CALZADO', fee: 20 },
  { keywords: ['sandalia', 'crocs', 'slides', 'birkenstock'], quotaKey: 'calzado', category: 'ROPA Y CALZADO', fee: 14 },
  { keywords: ['botines', 'botin'], quotaKey: 'calzado', category: 'ROPA Y CALZADO', fee: 20 },
  { keywords: ['bota', 'boot', 'timberland', 'ugg'], quotaKey: 'calzado', category: 'ROPA Y CALZADO', fee: 25 },
  { keywords: ['the ordinary 30', 'ordinary 30ml'], quotaKey: 'the_ordinary', category: 'MAKEUP, PERFUMES Y CREMAS', fee: 5 },
  { keywords: ['the ordinary 60', 'ordinary 60ml'], quotaKey: 'the_ordinary', category: 'MAKEUP, PERFUMES Y CREMAS', fee: 7 },
  { keywords: ['the ordinary 100', 'ordinary 100ml'], quotaKey: 'the_ordinary', category: 'MAKEUP, PERFUMES Y CREMAS', fee: 8 },
  { keywords: ['the ordinary', 'glycolic acid'], quotaKey: 'the_ordinary', category: 'MAKEUP, PERFUMES Y CREMAS', fee: 7 },
  { keywords: ['whey', 'proteina', 'protein powder', 'collagen', 'colageno', 'creatina', 'equip protein'], quotaKey: 'suplementos_pote', category: 'VITAMINAS Y SUPLEMENTOS', fee: 15 },
  { keywords: ['vitamina', 'vitamin', 'magnesium', 'magnesio', 'omega 3', 'melatonin', 'melatonina', 'probiotic', 'zinc', 'supplement', 'centrum', 'nature made', 'nordic naturals'], quotaKey: 'vitaminas', category: 'VITAMINAS Y SUPLEMENTOS', fee: 9 },
  { keywords: ['stanley', 'yeti', 'hydro flask', 'owala', 'tomatodo', 'tumbler', 'termo'], quotaKey: null, category: 'PESO Y MISCELÁNEOS', fee: 13 },
  { keywords: ['casco de moto', 'casco moto'], quotaKey: null, category: 'ROPA Y CALZADO', fee: 40 },
  { keywords: ['casco de bicicleta', 'casco bici'], quotaKey: null, category: 'PESO Y MISCELÁNEOS', fee: 20 },
  { keywords: ['mochila', 'backpack', 'jansport', 'north face backpack'], quotaKey: null, category: 'ROPA Y CALZADO', fee: 25 },
  { keywords: ['cartera', 'bolso', 'handbag', 'coach bag', 'kate spade'], quotaKey: null, category: 'ROPA Y CALZADO', fee: 20 },
  { keywords: ['lentes de sol', 'gafas de sol', 'sunglasses', 'ray-ban', 'rayban', 'oakley'], quotaKey: null, category: 'ROPA Y CALZADO', fee: 15 },
  { keywords: ['casaca', 'jacket', 'puffer', 'abrigo', 'chaqueta'], quotaKey: null, category: 'ROPA Y CALZADO', fee: 15 },
  { keywords: ['polera', 'hoodie', 'sweatshirt', 'sudadera'], quotaKey: null, category: 'ROPA Y CALZADO', fee: 12 },
  { keywords: ['jean', 'jeans', 'denim', 'levis', 'pantalon'], quotaKey: null, category: 'ROPA Y CALZADO', fee: 10 },
  { keywords: ['polo', 't-shirt', 'tshirt', 'camiseta', 'camisa', 'shirt', 'short'], quotaKey: null, category: 'ROPA Y CALZADO', fee: 8 },
  { keywords: ['lipstick', 'mascara', 'rimel', 'foundation', 'base maquillaje', 'blush', 'rubor', 'concealer', 'lip gloss', 'lip balm', 'sephora', 'rhode', 'rare beauty'], quotaKey: null, category: 'MAKEUP, PERFUMES Y CREMAS', fee: 7 },
  { keywords: ['perfume', 'eau de parfum', 'cologne', 'fragancia'], quotaKey: null, category: 'MAKEUP, PERFUMES Y CREMAS', fee: 15 },
  { keywords: ['peluche', 'plush', 'squishmallow'], quotaKey: null, category: 'PESO Y MISCELÁNEOS', fee: 8 },
  { keywords: ['libro', 'book', 'hardcover', 'paperback'], quotaKey: null, category: 'PESO Y MISCELÁNEOS', fee: 10 },
  { keywords: ['taza', 'mug'], quotaKey: null, category: 'PESO Y MISCELÁNEOS', fee: 8 },
  { keywords: ['funda de laptop', 'funda laptop', 'laptop sleeve'], quotaKey: null, category: 'PESO Y MISCELÁNEOS', fee: 9 },
];

function runLocalSmartFallback({ query, url, tariffs = [], memory = [] }) {
  const urlHints = extractHintsFromUrl(url);
  const fullText = normalizeText(`${query || ''} ${urlHints}`);

  if (!fullText || fullText.length < 3) {
    return {
      status: 'por_cotizar',
      source: 'por_cotizar',
      productName: query || url || 'Producto por cotizar',
      category: 'PESO Y MISCELÁNEOS',
      quotaKey: null,
      unitFee: 0,
      customsWarning: false,
      reason: 'Pega un enlace con nombre del producto o descríbelo brevemente para cotizar al instante.',
    };
  }

  for (const kw of RESTRICTED_KEYWORDS) {
    if (fullText.includes(normalizeText(kw))) {
      return {
        status: 'por_cotizar',
        source: 'safety_guard',
        productName: query || 'Artículo especial / evaluación previa',
        category: 'PESO Y MISCELÁNEOS',
        quotaKey: null,
        unitFee: 0,
        customsWarning: true,
        reason: 'Este artículo requiere evaluación arancelaria o de tamaño previa. Escríbenos por WhatsApp.',
      };
    }
  }

  const inputTokens = new Set(
    fullText
      .split(/[^a-z0-9]+/)
      .filter(
        (w) =>
          w.length >= 3 &&
          !['com', 'www', 'https', 'http', 'amazon', 'ref', 'product', 'para', 'con', 'del', 'las', 'los'].includes(w)
      )
  );

  // 1. Direct match against official tariffs
  let bestTariff = null;
  let bestTariffScore = 0;
  for (const t of tariffs.filter((x) => !x.adminOnly && !x.forcePorCotizar && Number(x.price) > 0)) {
    const tName = normalizeText(t.name);
    if (fullText.includes(tName) && tName.length >= 4) {
      bestTariff = t;
      bestTariffScore = 1;
      break;
    }
    const tTokens = tName.split(/[^a-z0-9]+/).filter((w) => w.length >= 4);
    if (tTokens.length === 0) continue;
    let hits = 0;
    tTokens.forEach((tk) => {
      if (inputTokens.has(tk)) hits += 1;
    });
    const score = hits / tTokens.length;
    if (hits >= 1 && score > bestTariffScore) {
      bestTariffScore = score;
      bestTariff = t;
    }
  }

  if (bestTariff && bestTariffScore >= 0.75) {
    return {
      status: 'estimated',
      source: 'tariff_match',
      productName: query?.trim() || bestTariff.name,
      category: bestTariff.category || 'PESO Y MISCELÁNEOS',
      quotaKey: bestTariff.quotaKey || null,
      unitFee: Number(bestTariff.price),
      customsWarning: Boolean(bestTariff.customsWarning),
      reason: 'Producto detectado automáticamente. Monto estimado sujeto a verificación.',
    };
  }

  // 2. Keyword rules
  for (const rule of KEYWORD_TO_TARIFF_RULES) {
    if (rule.keywords.some((kw) => fullText.includes(normalizeText(kw)))) {
      return {
        status: 'estimated',
        source: 'rules',
        productName: query?.trim() || (urlHints ? urlHints.slice(0, 75) : 'Artículo de USA'),
        category: rule.category,
        quotaKey: rule.quotaKey,
        unitFee: rule.fee,
        customsWarning: Boolean(rule.customsWarning),
        reason: 'Producto identificado automáticamente según su categoría (sujeto a verificación).',
      };
    }
  }

  // 3. Memory similarity
  let bestMem = null;
  let bestScore = 0;
  memory.forEach((entry) => {
    const memText = normalizeText(entry.productName);
    const memTokens = memText.split(/[^a-z0-9]+/).filter((w) => w.length >= 3);
    let matches = 0;
    memTokens.forEach((t) => {
      if (inputTokens.has(t)) matches += 1;
    });
    const score =
      matches >= 2
        ? matches / Math.max(2, Math.min(memTokens.length, 5))
        : matches === 1 && memTokens.some((t) => t.length >= 5 && inputTokens.has(t))
        ? 0.45
        : 0;
    if (score > bestScore) {
      bestScore = score;
      bestMem = entry;
    }
  });

  if (bestMem && bestScore >= 0.45) {
    return {
      status: 'estimated',
      source: 'memory',
      productName: query?.trim() || bestMem.productName,
      category: bestMem.category || 'PESO Y MISCELÁNEOS',
      quotaKey: bestMem.quotaKey || null,
      unitFee: Number(bestMem.unitFee) || 10,
      customsWarning: false,
      reason: 'Estimado referencial basado en encargos similares de We Carry On.',
    };
  }

  return {
    status: 'por_cotizar',
    source: 'por_cotizar',
    productName: query?.trim() || (url ? 'Enlace de tienda USA (Por Cotizar)' : 'Producto por cotizar'),
    category: 'PESO Y MISCELÁNEOS',
    quotaKey: null,
    unitFee: 0,
    customsWarning: false,
    reason: 'No pudimos calcular un estimado automático exacto. Pasará a "Por Cotizar" para confirmarte el monto.',
  };
}

export async function runHybridAIQuote({ query, url, tariffs = [], memory = [] }) {
  try {
    const res = await fetch('/api/quote', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: query || '', url: url || '', tariffs, memory }),
    });
    if (res.ok) {
      const data = await res.json();
      if (data?.ok && data?.result) {
        return { ...data.result, source: 'gemini_ai' };
      }
      if (data?.details) {
        console.warn('Detalle IA Gemini:', data.reason, data.details);
      }
    }
  } catch (err) {
    console.info('Usando motor local híbrido:', err.message);
  }
  return runLocalSmartFallback({ query, url, tariffs, memory });
}

export async function checkAIBackendHealth() {
  try {
    const res = await fetch('/api/quote', { method: 'GET' });
    if (!res.ok) return { reachable: false, aiConfigured: false };
    const data = await res.json();
    return { reachable: true, aiConfigured: Boolean(data?.aiConfigured) };
  } catch (_) {
    return { reachable: false, aiConfigured: false };
  }
}

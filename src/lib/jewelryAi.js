import { supabase, isSupabaseConfigured } from './supabase';
import { resolveAssetUrl, getVideoPosterUrl, isVideoUrl } from './cloudinary';

const LOCAL_GEMINI_KEY_STORAGE = 'kaldirev_admin_gemini_key_v1';
const AUTO_AI_PREF_STORAGE = 'kaldirev_admin_auto_ai_v1';
const GEMINI_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.5-flash'];

export function getLocalGeminiApiKey() {
  try {
    return (localStorage.getItem(LOCAL_GEMINI_KEY_STORAGE) || '').trim();
  } catch {
    return '';
  }
}

export function setLocalGeminiApiKey(key) {
  try {
    const clean = String(key || '').trim();
    if (clean) {
      localStorage.setItem(LOCAL_GEMINI_KEY_STORAGE, clean);
    } else {
      localStorage.removeItem(LOCAL_GEMINI_KEY_STORAGE);
    }
  } catch {
    /* ignore storage errors */
  }
}

export function getAutoAiOnUploadPref() {
  try {
    const raw = localStorage.getItem(AUTO_AI_PREF_STORAGE);
    return raw === null ? true : raw === 'true';
  } catch {
    return true;
  }
}

export function setAutoAiOnUploadPref(enabled) {
  try {
    localStorage.setItem(AUTO_AI_PREF_STORAGE, enabled ? 'true' : 'false');
  } catch {
    /* ignore */
  }
}

/**
 * Redimensiona una imagen (File o URL) en el navegador a máximo 1024px JPEG
 * para que el análisis con IA sea súper rápido (~1-2s) y ligero (~100 KB).
 */
export async function prepareImageForAi({ file = null, imageUrl = '' } = {}) {
  let objectUrl = '';
  let sourceUrl = '';

  if (file) {
    if (file.type && file.type.startsWith('video/')) {
      throw new Error(
        'Para autocompletar con IA sube al menos una foto (JPG, PNG o WEBP).'
      );
    }
    objectUrl = URL.createObjectURL(file);
    sourceUrl = objectUrl;
  } else if (imageUrl) {
    sourceUrl = isVideoUrl(imageUrl)
      ? getVideoPosterUrl(imageUrl, { width: 900 })
      : resolveAssetUrl(imageUrl, { width: 960, format: 'jpg', quality: 'auto:good' });
  }

  if (!sourceUrl) {
    throw new Error('Primero sube una foto de la joya para que la IA pueda analizarla.');
  }

  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.crossOrigin = 'anonymous';
      el.onload = () => resolve(el);
      el.onerror = () =>
        reject(new Error('No se pudo leer la imagen para enviarla a la IA.'));
      el.src = sourceUrl;
    });

    const maxSide = 1024;
    let { naturalWidth: w, naturalHeight: h } = img;
    if (!w || !h) {
      throw new Error('La imagen seleccionada no tiene dimensiones válidas.');
    }

    if (w > maxSide || h > maxSide) {
      const ratio = Math.min(maxSide / w, maxSide / h);
      w = Math.max(1, Math.round(w * ratio));
      h = Math.max(1, Math.round(h * ratio));
    }

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.84);
    const base64 = dataUrl.split(',')[1] || '';
    if (!base64) {
      throw new Error('No se pudo codificar la foto para el análisis.');
    }

    return {
      imageBase64: base64,
      mimeType: 'image/jpeg'
    };
  } finally {
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
    }
  }
}

function buildJewelryPrompt({ categories = [], hint = '', priceBs = '' }) {
  const categoryList =
    Array.isArray(categories) && categories.length > 0
      ? categories
          .map((c) => `- slug: "${c.slug}" | nombre: "${c.name}"`)
          .join('\n')
      : `- slug: "anillos" | nombre: "Anillos"
- slug: "cadenas-y-collares" | nombre: "Cadenas y Collares"
- slug: "pulseras" | nombre: "Pulseras"
- slug: "aretes" | nombre: "Aretes"
- slug: "dijes" | nombre: "Dijes"
- slug: "sets-de-regalo" | nombre: "Sets de Regalo"`;

  const hintBlock = hint
    ? `\nPista adicional del dueño de la tienda: "${hint}". Respeta esta pista por encima de cualquier suposición visual.`
    : '';
  const priceBlock = priceBs
    ? `\nPrecio de venta aproximado: Bs. ${priceBs} (Bolivia).`
    : '';

  return `Eres la directora creativa y experta en e-commerce de "Kaldirev Joyas", una joyería fina online en Bolivia especializada en Plata Ley 925 garantizada, baño de rodio y enchapado fino en oro 18k.

Observa la fotografía de la joya y genera una ficha de producto profesional, elegante, honesta y lista para vender en español latinoamericano (Bolivia).${hintBlock}${priceBlock}

Categorías existentes en la tienda (elige el "category_slug" que mejor corresponda):
${categoryList}

Reglas importantes:
1. "name": Nombre comercial atractivo, memorable y claro de 4 a 7 palabras. Incluye el tipo de pieza + un nombre evocador/estilo + el material si aplica (ej: "Anillo Solitario Lumina Plata 925", "Aretes Argollas Huggies Brisa Plata 925", "Collar Corazón Destello Enchapado Oro 18k"). No uses comillas ni signos de exclamación.
2. "category_slug": Debe ser EXACTAMENTE uno de los slugs listados arriba.
3. "material": Si la joya se ve plateada, usa "Plata Ley 925" (o "Plata 925 + Baño Rodio"). Si se ve dorada, usa "Enchapado Oro 18k" (a menos que la pista diga otra cosa). Si combina ambos, indícalo.
4. "stone_or_finish": Describe brevemente la piedra o acabado visible (ej: "Zirconia cúbica AAA / Baño rodio", "Pulido espejo italiano", "Micro-pavé zirconia brillante").
5. "size_options": Array de strings con las tallas o medidas habituales según el tipo de pieza:
   - Anillos: ["Talla 6", "Talla 7", "Talla 8"] (o ["Ajustable"] si se ve abierto/ajustable)
   - Cadenas y Collares: ["45 cm", "50 cm"]
   - Pulseras: ["17 cm", "19 cm"] (o ["Ajustable"])
   - Aretes: ["Única"] o ["10 mm", "12 mm"] si son argollas
   - Dijes o Sets: ["Única"]
6. "tagline": Frase corta vendedora de máximo 65 caracteres.
7. "description": Párrafo atractivo de 2 a 3 oraciones describiendo el diseño visible, el brillo y para qué ocasión es ideal. No inventes certificaciones falsas ni digas "diamante natural".
8. "highlights": Array de exactamente 4 beneficios concretos y cortos (máximo 65 caracteres cada uno). Incluye siempre uno sobre el estuche de regalo Kaldirev.
9. "care_instructions": Recomendación breve de cuidado acorde al material (1 o 2 oraciones).
10. "weight_grams": Estimación ligera opcional o "" si no es determinable con certeza.

Devuelve ÚNICAMENTE un objeto JSON válido con exactamente estas claves:
{
  "name": string,
  "category_slug": string,
  "material": string,
  "stone_or_finish": string,
  "size_options": string[],
  "tagline": string,
  "description": string,
  "highlights": string[],
  "care_instructions": string,
  "weight_grams": string
}`;
}

function parseJsonLoose(text) {
  const cleaned = String(text || '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  return JSON.parse(cleaned);
}

function normalizeAiResult(raw, categories = []) {
  const safe = raw && typeof raw === 'object' ? raw : {};
  const slugLower = String(safe.category_slug || '').trim().toLowerCase();
  const matchedCat =
    categories.find((c) => String(c.slug || '').toLowerCase() === slugLower) ||
    categories.find((c) =>
      String(c.name || '').toLowerCase().includes(slugLower.split('-')[0] || '___')
    ) ||
    null;

  const sizeOptions = Array.isArray(safe.size_options)
    ? safe.size_options.map((s) => String(s).trim()).filter(Boolean)
    : typeof safe.size_options === 'string'
    ? safe.size_options
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    : [];

  const highlights = Array.isArray(safe.highlights)
    ? safe.highlights.map((s) => String(s).trim()).filter(Boolean)
    : [];

  return {
    name: String(safe.name || '').trim(),
    category_id: matchedCat?.id || '',
    category_slug: matchedCat?.slug || slugLower,
    material: String(safe.material || 'Plata Ley 925').trim(),
    stone_or_finish: String(safe.stone_or_finish || '').trim(),
    size_options: sizeOptions,
    tagline: String(safe.tagline || '').trim(),
    description: String(safe.description || '').trim(),
    highlights,
    care_instructions:
      String(safe.care_instructions || '').trim() ||
      'Guardar en su estuche individual lejos de humedad, perfumes y cremas. Limpiar suavemente con paño de microfibra.',
    weight_grams: String(safe.weight_grams || '').trim()
  };
}

async function callGeminiDirect({ apiKey, imageBase64, mimeType, categories, hint, priceBs }) {
  const prompt = buildJewelryPrompt({ categories, hint, priceBs });
  let lastError = 'No se pudo conectar con Gemini.';

  for (const model of GEMINI_MODELS) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: prompt },
              {
                inline_data: {
                  mime_type: mimeType || 'image/jpeg',
                  data: imageBase64
                }
              }
            ]
          }
        ],
        generationConfig: {
          responseMimeType: 'application/json'
        }
      })
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = data?.error?.message || `Error HTTP ${res.status}`;
      lastError = msg;
      const lowerMsg = msg.toLowerCase();
      if (
        res.status === 404 ||
        res.status === 410 ||
        res.status === 503 ||
        lowerMsg.includes('no longer available') ||
        lowerMsg.includes('not found')
      ) {
        continue;
      }
      if (res.status === 400 || res.status === 401 || res.status === 403) {
        throw new Error(`Clave de Gemini inválida o sin permisos: ${msg}`);
      }
      if (res.status === 429) {
        throw new Error(
          'Límite gratuito momentáneo de Gemini alcanzado. Espera unos segundos e intenta de nuevo.'
        );
      }
      throw new Error(msg);
    }

    const text =
      data?.candidates?.[0]?.content?.parts?.map((p) => p?.text || '').join('') || '';
    if (!text.trim()) {
      lastError = 'La IA devolvió una respuesta vacía.';
      continue;
    }

    return {
      data: normalizeAiResult(parseJsonLoose(text), categories),
      source: 'direct',
      model
    };
  }

  throw new Error(lastError);
}

/**
 * Analiza una foto de joya con IA.
 * Prioriza:
 * 1) Si el admin guardó una Gemini API Key local (en este navegador), usa Gemini directo al instante.
 * 2) Si no hay clave local, llama a la Supabase Edge Function `analyze-jewelry` (seguro para todos los dispositivos).
 */
export async function analyzeJewelryPhoto({
  file = null,
  imageUrl = '',
  categories = [],
  hint = '',
  priceBs = ''
}) {
  const { imageBase64, mimeType } = await prepareImageForAi({ file, imageUrl });
  const compactCategories = categories.map((c) => ({
    id: c.id,
    name: c.name,
    slug: c.slug
  }));

  const localKey = getLocalGeminiApiKey();

  // 1) Modo directo (clave guardada solo en este navegador del admin)
  if (localKey) {
    return await callGeminiDirect({
      apiKey: localKey,
      imageBase64,
      mimeType,
      categories: compactCategories,
      hint,
      priceBs
    });
  }

  // 2) Modo producción: Supabase Edge Function `analyze-jewelry`
  if (!isSupabaseConfigured || !supabase) {
    throw new Error(
      'Configura tu clave gratuita de Gemini en Ajustes de IA (o despliega la Edge Function analyze-jewelry en Supabase).'
    );
  }

  const { data, error } = await supabase.functions.invoke('analyze-jewelry', {
    body: {
      imageBase64,
      mimeType,
      categories: compactCategories,
      hint,
      priceBs
    }
  });

  if (error) {
    const rawMsg = error.message || '';
    if (
      rawMsg.toLowerCase().includes('failed to send') ||
      rawMsg.toLowerCase().includes('not found') ||
      rawMsg.includes('404')
    ) {
      throw new Error(
        'NEEDS_AI_SETUP: Aún no configuraste la IA. Pega tu API Key gratuita de Google AI Studio (botón "Configurar IA") o despliega la función analyze-jewelry en Supabase.'
      );
    }
    throw new Error(rawMsg || 'Error llamando a la función IA en Supabase.');
  }

  if (data?.error) {
    throw new Error(data.error);
  }

  if (!data?.data) {
    throw new Error('La función IA no devolvió datos de la joya.');
  }

  return {
    data: normalizeAiResult(data.data, compactCategories),
    source: 'edge-function',
    model: data.model || 'gemini-3.5-flash-lite'
  };
}

/**
 * Prueba rápida de conexión de una API Key de Gemini desde el panel de Configuración.
 */
export async function testGeminiApiKey(apiKey) {
  const clean = String(apiKey || '').trim();
  if (!clean) {
    throw new Error('Ingresa una API Key de Gemini para probar.');
  }

  let lastError = 'No se pudo conectar con Gemini.';
  for (const model of GEMINI_MODELS) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': clean
      },
      body: JSON.stringify({
        contents: [{ parts: [{ text: 'Responde únicamente con la palabra OK' }] }]
      })
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      return true;
    }
    const msg = data?.error?.message || `Error HTTP ${res.status}`;
    lastError = msg;
    const lowerMsg = msg.toLowerCase();
    if (
      res.status === 404 ||
      res.status === 410 ||
      res.status === 503 ||
      lowerMsg.includes('no longer available') ||
      lowerMsg.includes('not found')
    ) {
      continue;
    }
    throw new Error(msg);
  }
  throw new Error(lastError);
}

// =============================================================================
// RESPALDO INSTANTÁNEO SIN IA (Plantillas inteligentes por categoría)
// =============================================================================
const CATEGORY_TEMPLATES = {
  anillos: {
    names: [
      'Anillo Solitario Aura',
      'Anillo Destello Lumina',
      'Anillo Esencia Brisa',
      'Anillo Clásico Alba',
      'Anillo Elegancia Nova'
    ],
    sizes: ['Talla 6', 'Talla 7', 'Talla 8'],
    finish: 'Zirconia cúbica AAA / Baño rodio',
    tagline: 'Brillo sutil y elegante para lucir todos los días',
    description:
      'Anillo de diseño delicado elaborado en acabado de alta joyería con brillo duradero. Ideal para uso diario, aniversario o como un regalo inolvidable listo en estuche.'
  },
  'cadenas-y-collares': {
    names: [
      'Collar Destello Aura',
      'Cadena Italiana Brisa',
      'Collar Esencia Lumina',
      'Cadena Fina Venecia',
      'Collar Elegancia Sol'
    ],
    sizes: ['45 cm', '50 cm'],
    finish: 'Pulido espejo italiano',
    tagline: 'Caída delicada y brillo atemporal para combinar con todo',
    description:
      'Collar ligero de acabado fino con broche seguro pensado para realzar cualquier look diario o de noche. Se entrega listo en estuche de regalo Kaldirev.'
  },
  pulseras: {
    names: [
      'Pulsera Destello Lumina',
      'Pulsera Delicada Brisa',
      'Brazalete Esencia Aura',
      'Pulsera Clásica Nova'
    ],
    sizes: ['17 cm', '19 cm'],
    finish: 'Baño rodio / Pulido espejo',
    tagline: 'Comodidad y luz en cada movimiento de tu muñeca',
    description:
      'Pulsera cómoda y resistente con cierre seguro y brillo de alta duración. Perfecta para llevar sola o combinar en capas en cualquier ocasión especial.'
  },
  aretes: {
    names: [
      'Aretes Destello Brisa',
      'Argollas Huggies Lumina',
      'Aretes Clásicos Aura',
      'Topos Elegancia Nova'
    ],
    sizes: ['Única'],
    finish: 'Micro-pavé zirconia brillante',
    tagline: 'Ultra livianos e hipoalergénicos para llevar todo el día',
    description:
      'Aretes cómodos y livianos diseñados para orejas sensibles, con cierre práctico y destello elegante que ilumina tu rostro en cualquier ocasión.'
  },
  dijes: {
    names: [
      'Dije Simbólico Aura',
      'Dije Destello Lumina',
      'Dije Delicado Brisa',
      'Dije Esencia Nova'
    ],
    sizes: ['Única'],
    finish: 'Zirconia cúbica AAA / Baño rodio',
    tagline: 'Un detalle con significado listo para tu cadena favorita',
    description:
      'Dije de finos detalles y brillo intenso pensado para personalizar tu cadena o regalar un símbolo especial con presentación premium.'
  },
  'sets-de-regalo': {
    names: [
      'Set Regalo Esencia',
      'Conjunto Destello Lumina',
      'Set Elegancia Aura'
    ],
    sizes: ['Única'],
    finish: 'Zirconia cúbica AAA / Baño rodio',
    tagline: 'Conjunto coordinado en estuche premium listo para sorprender',
    description:
      'Conjunto armonioso de piezas seleccionadas con acabado brillante, presentado en estuche de regalo Kaldirev listo para entregar.'
  }
};

export function generateQuickTemplate({ category = null, material = 'Plata Ley 925' } = {}) {
  const slug = String(category?.slug || '').toLowerCase();
  const tpl = CATEGORY_TEMPLATES[slug] || CATEGORY_TEMPLATES.anillos;
  const baseName = tpl.names[Math.floor(Math.random() * tpl.names.length)];
  const shortMat = material.toLowerCase().includes('oro')
    ? 'Enchapado Oro 18k'
    : 'Plata 925';

  return {
    name: `${baseName} ${shortMat}`,
    material,
    stone_or_finish: tpl.finish,
    size_options: tpl.sizes,
    tagline: tpl.tagline,
    description: tpl.description,
    highlights: [
      `${material} de calidad garantizada`,
      'Acabado brillante e hipoalergénico',
      'Diseño cómodo y versátil para cualquier ocasión',
      'Incluye estuche de regalo Kaldirev listo para obsequiar'
    ],
    care_instructions:
      'Guardar en su estuche individual lejos de humedad, perfumes y cremas. Limpiar suavemente con paño de microfibra.'
  };
}

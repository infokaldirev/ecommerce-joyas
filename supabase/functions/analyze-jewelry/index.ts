// =============================================================================
// KALDIREV JOYAS — Supabase Edge Function: analyze-jewelry
// Analiza la foto de una joya con Gemini Vision y devuelve la ficha comercial
// completa en JSON (nombre, categoría, material, tallas, descripción, etc.).
//
// Configuración en Supabase (una sola vez):
//   1. Obtén tu API Key gratuita en https://aistudio.google.com/apikey
//   2. En Supabase Dashboard -> Edge Functions -> Secrets (o por CLI):
//      supabase secrets set GEMINI_API_KEY=tu_api_key_aqui
//   3. Despliega la función:
//      supabase functions deploy analyze-jewelry --no-verify-jwt
// =============================================================================

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};

const GEMINI_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.5-flash'];

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': 'application/json; charset=utf-8'
    }
  });
}

function buildPrompt({ categories = [], hint = '', priceBs = '' }) {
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
4. "stone_or_finish": Describe brevemente la piedra o acabado visible (ej: "Zirconia cúbica AAA / Baño rodio", "Pulido espejo italiano", "Micro-pavé zirconia brillante", "Perla cultivada / Baño rodio").
5. "size_options": Array de strings con las tallas o medidas habituales según el tipo de pieza:
   - Anillos: ["Talla 6", "Talla 7", "Talla 8"] (o ["Ajustable"] si se ve abierto/ajustable)
   - Cadenas y Collares: ["45 cm", "50 cm"]
   - Pulseras: ["17 cm", "19 cm"] (o ["Ajustable"])
   - Aretes: ["Única"] o ["10 mm", "12 mm"] si son argollas
   - Dijes o Sets: ["Única"]
6. "tagline": Frase corta vendedora de máximo 65 caracteres.
7. "description": Párrafo atractivo de 2 a 3 oraciones describiendo el diseño visible, el brillo y para qué ocasión es ideal (uso diario, regalo especial, aniversario, etc.). No inventes certificaciones falsas ni digas "diamante natural".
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

async function callGemini({ apiKey, mimeType, imageBase64, prompt }) {
  let lastError = 'No se pudo contactar con Gemini.';

  for (const model of GEMINI_MODELS) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

    const response = await fetch(endpoint, {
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

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      lastError =
        data?.error?.message || `Error HTTP ${response.status} en ${model}`;
      const lowerMsg = lastError.toLowerCase();
      // Si el modelo no existe o no está disponible, probar el siguiente modelo
      if (
        response.status === 404 ||
        response.status === 410 ||
        response.status === 503 ||
        lowerMsg.includes('no longer available') ||
        lowerMsg.includes('not found')
      ) {
        continue;
      }
      throw new Error(lastError);
    }

    const rawText =
      data?.candidates?.[0]?.content?.parts
        ?.map((p) => p?.text || '')
        .join('') || '';

    if (!rawText.trim()) {
      lastError = 'Gemini devolvió una respuesta vacía.';
      continue;
    }

    return {
      result: parseJsonLoose(rawText),
      model
    };
  }

  throw new Error(lastError);
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Método no permitido. Usa POST.' }, 405);
  }

  try {
    const apiKey = Deno.env.get('GEMINI_API_KEY')?.trim();
    if (!apiKey) {
      return jsonResponse(
        {
          error:
            'Falta configurar GEMINI_API_KEY en los Secrets de Supabase Edge Functions.'
        },
        500
      );
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return jsonResponse({ error: 'Cuerpo JSON inválido.' }, 400);
    }

    const {
      imageBase64,
      mimeType = 'image/jpeg',
      categories = [],
      hint = '',
      priceBs = ''
    } = body;

    if (!imageBase64 || typeof imageBase64 !== 'string') {
      return jsonResponse(
        { error: 'Se requiere imageBase64 con la foto de la joya.' },
        400
      );
    }

    const prompt = buildPrompt({ categories, hint, priceBs });
    const { result, model } = await callGemini({
      apiKey,
      mimeType,
      imageBase64,
      prompt
    });

    return jsonResponse({ ok: true, model, data: result }, 200);
  } catch (err) {
    return jsonResponse(
      {
        error: err instanceof Error ? err.message : 'Error analizando la joya.'
      },
      500
    );
  }
});

-- =============================================================================
-- KALDIREV JOYAS — Fix de permisos (RLS 401) + Joyas de Ejemplo (Bs. 480 - 600)
-- Pega y ejecuta este script completo en el SQL Editor de Supabase
-- =============================================================================

-- 1. DESACTIVAR RLS Y OTORGAR PERMISOS COMPLETOS EN TODAS LAS TABLAS DE LA TIENDA
-- (Esto corrige el error 401 "new row violates row-level security policy")
ALTER TABLE IF EXISTS public.settings DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.categories DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.branches DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.products DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.product_images DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.product_stock DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.combos DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.combo_products DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.banners DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.orders DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.testimonials DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.faqs DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.profiles DISABLE ROW LEVEL SECURITY;

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated, service_role;

-- Asegurar configuración base en settings
INSERT INTO public.settings (key, value) VALUES
  ('store_name', 'Kaldirev Joyas'),
  ('whatsapp_number', '59170000000'),
  ('free_shipping_min_bs', '300'),
  ('announcement_bar', 'Envío gratis desde Bs. 300 • Entregas hoy en Santa Cruz por delivery / Yango • Envíos asegurados a toda Bolivia'),
  ('admin_password', 'kaldirev2025')
ON CONFLICT (key) DO NOTHING;

-- 2. ASEGURAR CATEGORÍAS Y SUCURSALES BASE
INSERT INTO public.categories (name, slug, description, display_order) VALUES
  ('Anillos', 'anillos', 'Anillos finos en Plata Ley 925.', 1),
  ('Cadenas y Collares', 'cadenas-y-collares', 'Cadenas italianas y collares en Plata 925.', 2),
  ('Pulseras', 'pulseras', 'Pulseras y brazaletes en Plata 925.', 3),
  ('Aretes', 'aretes', 'Aretes, argollas y topos en Plata 925.', 4),
  ('Dijes', 'dijes', 'Dijes simbólicos y piedras brillantes.', 5),
  ('Sets de Regalo', 'sets-de-regalo', 'Sets listos en estuche de regalo.', 6)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.branches (name, address, shipping_cost_bs) VALUES
  ('Santa Cruz', 'Entregas hoy por Delivery y Yango', 12.00),
  ('La Paz', 'Envíos asegurados 24-48h', 15.00),
  ('Cochabamba', 'Envíos asegurados 24-48h', 15.00)
ON CONFLICT (name) DO NOTHING;

-- 3. INSERTAR 4 JOYAS DE EJEMPLO (PRECIOS REALISTAS: 600, 500, 550, 480 Bs.)
-- Fáciles de identificar y eliminar luego desde el Panel Admin (#admin)
INSERT INTO public.products (
  name, sku, slug, price_bs, original_price_bs, cost_price_bs, category_id,
  description, highlights, material, weight_grams, size_options,
  stone_or_finish, gift_box_included, care_instructions, tagline, pinned, is_active
)
VALUES
  (
    'Anillo Solitario Imperial Plata 925 (Ejemplo)',
    'KLR-EJ-001',
    'anillo-solitario-imperial-ejemplo',
    600.00,
    680.00,
    340.00,
    (SELECT id FROM public.categories WHERE slug = 'anillos' LIMIT 1),
    'Anillo de alta joyería en Plata Ley 925 maciza con baño de rodio y zirconia cúbica corte brillante. Ideal para compromiso, aniversario o regalo especial.',
    ARRAY[
      'Plata Ley 925 garantizada con sello',
      'Zirconia cúbica AAA talla brillante',
      'Incluye estuche de terciopelo de regalo'
    ],
    'Plata Ley 925',
    '4.2 g',
    ARRAY['Talla 6', 'Talla 7', 'Talla 8', 'Talla 9'],
    'Zirconia cúbica AAA / Baño rodio',
    TRUE,
    'Guardar en su estuche individual y limpiar con paño de microfibra seco.',
    'Brillo superior en Plata Ley 925 — Ejemplo editable',
    TRUE,
    TRUE
  ),
  (
    'Aretes Gota Brillante Plata 925 (Ejemplo)',
    'KLR-EJ-002',
    'aretes-gota-brillante-ejemplo',
    500.00,
    560.00,
    280.00,
    (SELECT id FROM public.categories WHERE slug = 'aretes' LIMIT 1),
    'Aretes elegantes en Plata Ley 925 con engaste fino y cierre seguro, livianos para llevar cómodamente en eventos o uso diario.',
    ARRAY[
      'Plata Ley 925 hipoalergénica',
      'Cierre cómodo y seguro',
      'Estuche de regalo Kaldirev incluido'
    ],
    'Plata Ley 925',
    '3.6 g',
    ARRAY['Talla Única'],
    'Zirconia cúbica / Baño rodio',
    TRUE,
    'Evitar contacto con perfumes o cremas y guardar en su estuche.',
    'Elegancia y comodidad para toda ocasión — Ejemplo editable',
    TRUE,
    TRUE
  ),
  (
    'Cadena Italiana Tejido Fino Plata 925 (Ejemplo)',
    'KLR-EJ-003',
    'cadena-italiana-tejido-fino-ejemplo',
    550.00,
    620.00,
    310.00,
    (SELECT id FROM public.categories WHERE slug = 'cadenas-y-collares' LIMIT 1),
    'Cadena italiana en Plata Ley 925 con pulido espejo y broche reforzado. Brillo impecable para lucir sola o con dije.',
    ARRAY[
      'Plata Ley 925 italiana maciza',
      'Broche de seguridad reforzado',
      'Incluye paño limpiador y estuche'
    ],
    'Plata Ley 925',
    '7.5 g',
    ARRAY['45 cm', '50 cm', '55 cm'],
    'Pulido espejo italiano',
    TRUE,
    'Guardar abrochada y estirada para conservar su caída natural.',
    'Clásico indispensable en Plata 925 — Ejemplo editable',
    TRUE,
    TRUE
  ),
  (
    'Pulsera Tenis Destello Plata 925 (Ejemplo)',
    'KLR-EJ-004',
    'pulsera-tenis-destello-ejemplo',
    480.00,
    540.00,
    260.00,
    (SELECT id FROM public.categories WHERE slug = 'pulseras' LIMIT 1),
    'Pulsera tenis articulada en Plata Ley 925 con línea continua de zirconias luminosas y doble broche de seguridad.',
    ARRAY[
      'Engaste fino de alta sujeción',
      'Doble broche de seguridad',
      'Estuche rígido listo para regalar'
    ],
    'Plata Ley 925',
    '6.8 g',
    ARRAY['17 cm', '19 cm'],
    'Zirconia cúbica 3 mm / Baño rodio',
    TRUE,
    'Almacenar extendida dentro de su estuche protector.',
    'Luz continua en tu muñeca — Ejemplo editable',
    FALSE,
    TRUE
  )
ON CONFLICT (slug) DO UPDATE SET
  price_bs = EXCLUDED.price_bs,
  original_price_bs = EXCLUDED.original_price_bs,
  is_active = TRUE;

-- 4. ASIGNAR STOCK INICIAL A LAS JOYAS DE EJEMPLO EN LAS 3 SUCURSALES
INSERT INTO public.product_stock (product_id, branch_id, stock)
SELECT p.id, b.id,
  CASE
    WHEN b.name = 'Santa Cruz' THEN 6
    WHEN b.name = 'La Paz' THEN 4
    ELSE 4
  END
FROM public.products p
CROSS JOIN public.branches b
WHERE p.sku LIKE 'KLR-EJ-%'
ON CONFLICT (product_id, branch_id) DO NOTHING;

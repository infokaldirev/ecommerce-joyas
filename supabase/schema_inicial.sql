-- =============================================================================
-- KALDIREV JOYAS — Esquema SQL Inicial para Supabase (PostgreSQL)
-- Joyería en Plata Ley 925, Enchapado Fino y Sets de Regalo (Bolivia)
-- =============================================================================
-- Instrucciones:
-- 1. Abre el SQL Editor en tu proyecto de Supabase.
-- 2. Pega y ejecuta este script completo una sola vez.
-- 3. Las imágenes de catálogo y banners se suben desde el Panel Admin (#admin)
--    directamente a Cloudinary (sin rutas locales hardcodeadas).
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- -----------------------------------------------------------------------------
-- 1. FUNCIÓN TRIGGER GLOBAL: set_updated_at
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- -----------------------------------------------------------------------------
-- 2. CATEGORIES (Categorías de Joyería)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT DEFAULT '',
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_categories_updated_at ON public.categories;
CREATE TRIGGER trg_categories_updated_at
  BEFORE UPDATE ON public.categories
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 3. BRANCHES (Sucursales en Bolivia)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.branches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  address TEXT DEFAULT '',
  shipping_cost_bs NUMERIC(10, 2) NOT NULL DEFAULT 15.00 CHECK (shipping_cost_bs >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_branches_updated_at ON public.branches;
CREATE TRIGGER trg_branches_updated_at
  BEFORE UPDATE ON public.branches
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 4. PROFILES (Perfiles de Clientes vinculados a auth.users)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT DEFAULT '',
  email TEXT DEFAULT '',
  avatar_url TEXT DEFAULT '',
  phone TEXT DEFAULT '',
  address TEXT DEFAULT '',
  city TEXT DEFAULT 'Santa Cruz',
  role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'admin')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Auto-crear perfil al registrarse un usuario en Supabase Auth
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email, avatar_url)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', NEW.raw_user_meta_data ->> 'name', ''),
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data ->> 'avatar_url', NEW.raw_user_meta_data ->> 'picture', '')
  )
  ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email,
    full_name = CASE
      WHEN public.profiles.full_name = '' THEN EXCLUDED.full_name
      ELSE public.profiles.full_name
    END,
    avatar_url = CASE
      WHEN public.profiles.avatar_url = '' THEN EXCLUDED.avatar_url
      ELSE public.profiles.avatar_url
    END;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- -----------------------------------------------------------------------------
-- 5. PRODUCTS (Catálogo 100% Joyería)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  name TEXT NOT NULL,
  sku TEXT UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  price_bs NUMERIC(10, 2) NOT NULL CHECK (price_bs >= 0),
  original_price_bs NUMERIC(10, 2) CHECK (original_price_bs IS NULL OR original_price_bs >= 0),
  cost_price_bs NUMERIC(10, 2) DEFAULT 0 CHECK (cost_price_bs IS NULL OR cost_price_bs >= 0),
  category_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
  description TEXT DEFAULT '',
  highlights TEXT[] NOT NULL DEFAULT '{}',
  material TEXT NOT NULL DEFAULT 'Plata Ley 925',
  weight_grams TEXT DEFAULT '',
  size_options TEXT[] NOT NULL DEFAULT '{}',
  stone_or_finish TEXT DEFAULT '',
  gift_box_included BOOLEAN NOT NULL DEFAULT TRUE,
  care_instructions TEXT DEFAULT 'Guardar en su estuche individual lejos de humedad, perfumes y cremas. Limpiar suavemente con paño de microfibra o franela para plata.',
  badge TEXT DEFAULT '',
  tagline TEXT DEFAULT '',
  pinned BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

DROP TRIGGER IF EXISTS trg_products_updated_at ON public.products;
CREATE TRIGGER trg_products_updated_at
  BEFORE UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 6. PRODUCT_IMAGES (Fotos y Videos cortos de cada joya en Cloudinary)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.product_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  url TEXT NOT NULL,
  "position" INTEGER NOT NULL DEFAULT 0,
  is_video BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT product_images_product_url_unique UNIQUE (product_id, url)
);

-- -----------------------------------------------------------------------------
-- 7. PRODUCT_STOCK (Stock por Sucursal)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.product_stock (
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  branch_id UUID NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (product_id, branch_id)
);

DROP TRIGGER IF EXISTS trg_product_stock_updated_at ON public.product_stock;
CREATE TRIGGER trg_product_stock_updated_at
  BEFORE UPDATE ON public.product_stock
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 8. COMBOS & COMBO_PRODUCTS (Sets de Regalo / Dúos de Joyas)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.combos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT DEFAULT '',
  price_bs NUMERIC(10, 2) NOT NULL CHECK (price_bs >= 0),
  original_price_bs NUMERIC(10, 2) CHECK (original_price_bs IS NULL OR original_price_bs >= 0),
  image_url TEXT DEFAULT '',
  gift_box_included BOOLEAN NOT NULL DEFAULT TRUE,
  badge TEXT DEFAULT '',
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_combos_updated_at ON public.combos;
CREATE TRIGGER trg_combos_updated_at
  BEFORE UPDATE ON public.combos
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.combo_products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  combo_id UUID NOT NULL REFERENCES public.combos(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
  CONSTRAINT combo_products_unique UNIQUE (combo_id, product_id)
);

-- -----------------------------------------------------------------------------
-- 9. BANNERS (Carrusel Hero Responsive 100% Cloudinary)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.banners (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  desktop_img TEXT NOT NULL,
  mobile_img TEXT NOT NULL,
  action_type TEXT NOT NULL DEFAULT 'none' CHECK (action_type IN ('none', 'product', 'category', 'combo', 'url')),
  action_target TEXT DEFAULT '',
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_banners_updated_at ON public.banners;
CREATE TRIGGER trg_banners_updated_at
  BEFORE UPDATE ON public.banners
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Permisos abiertos en banners (lectura pública + escritura desde Admin)
ALTER TABLE public.banners DISABLE ROW LEVEL SECURITY;
GRANT ALL ON TABLE public.banners TO anon, authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 10. ORDERS (Pedidos de la Tienda / WhatsApp)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_code TEXT NOT NULL UNIQUE,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  customer_name TEXT DEFAULT 'Cliente WhatsApp',
  customer_phone TEXT DEFAULT '',
  customer_email TEXT DEFAULT '',
  city TEXT DEFAULT 'Santa Cruz',
  address TEXT DEFAULT '',
  branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  subtotal_bs NUMERIC(10, 2) NOT NULL DEFAULT 0,
  shipping_bs NUMERIC(10, 2) NOT NULL DEFAULT 0,
  total_bs NUMERIC(10, 2) NOT NULL DEFAULT 0,
  payment_method TEXT NOT NULL DEFAULT 'whatsapp_contra_entrega',
  status TEXT NOT NULL DEFAULT 'pendiente' CHECK (status IN ('pendiente', 'confirmado', 'en_camino', 'entregado', 'cancelado')),
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_orders_updated_at ON public.orders;
CREATE TRIGGER trg_orders_updated_at
  BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 11. TESTIMONIALS (Opiniones de Clientes)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.testimonials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  author_name TEXT NOT NULL,
  city TEXT DEFAULT 'Santa Cruz',
  rating INTEGER NOT NULL DEFAULT 5 CHECK (rating BETWEEN 1 AND 5),
  comment TEXT NOT NULL,
  product_name TEXT DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 12. FAQS (Preguntas Frecuentes de Joyería)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.faqs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  question TEXT NOT NULL,
  answer TEXT NOT NULL,
  category TEXT DEFAULT 'general',
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 13. SETTINGS (Configuración General de la Tienda)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_settings_updated_at ON public.settings;
CREATE TRIGGER trg_settings_updated_at
  BEFORE UPDATE ON public.settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 14. ÍNDICES COMPUESTOS Y PARCIALES DE ALTO RENDIMIENTO
-- -----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_banners_active_order
  ON public.banners (display_order ASC, created_at DESC)
  WHERE is_active = TRUE;

CREATE INDEX IF NOT EXISTS idx_products_active_pinned_created
  ON public.products (pinned DESC, created_at DESC)
  WHERE is_active = TRUE;

CREATE INDEX IF NOT EXISTS idx_products_category_active
  ON public.products (category_id, pinned DESC, price_bs ASC)
  WHERE is_active = TRUE;

CREATE INDEX IF NOT EXISTS idx_product_images_product_pos
  ON public.product_images (product_id, "position" ASC);

CREATE INDEX IF NOT EXISTS idx_combos_active_order
  ON public.combos (display_order ASC, created_at DESC)
  WHERE is_active = TRUE;

CREATE INDEX IF NOT EXISTS idx_orders_status_created
  ON public.orders (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_orders_user_created
  ON public.orders (user_id, created_at DESC)
  WHERE user_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_product_stock_branch
  ON public.product_stock (branch_id, stock);

-- -----------------------------------------------------------------------------
-- 15. FUNCIÓN RPC: adjust_stock_on_order (Descuenta stock con seguridad)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.adjust_stock_on_order(
  p_branch_id UUID,
  p_items JSONB
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_item JSONB;
  v_product_id UUID;
  v_qty INTEGER;
  v_target_branch UUID;
BEGIN
  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' THEN
    RETURN;
  END IF;

  -- Si no se especifica sucursal, usar Santa Cruz por defecto
  v_target_branch := p_branch_id;
  IF v_target_branch IS NULL THEN
    SELECT id INTO v_target_branch
    FROM public.branches
    ORDER BY (name = 'Santa Cruz') DESC, name ASC
    LIMIT 1;
  END IF;

  IF v_target_branch IS NULL THEN
    RETURN;
  END IF;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    BEGIN
      IF (v_item ->> 'type') = 'combo' THEN
        -- Descontar los productos que componen el set de regalo
        UPDATE public.product_stock ps
        SET stock = GREATEST(0, ps.stock - (cp.quantity * GREATEST(1, COALESCE((v_item ->> 'quantity')::INTEGER, 1))))
        FROM public.combo_products cp
        WHERE cp.combo_id = (v_item ->> 'id')::UUID
          AND ps.product_id = cp.product_id
          AND ps.branch_id = v_target_branch;
      ELSE
        v_product_id := (v_item ->> 'id')::UUID;
        v_qty := GREATEST(1, COALESCE((v_item ->> 'quantity')::INTEGER, 1));

        UPDATE public.product_stock
        SET stock = GREATEST(0, stock - v_qty)
        WHERE product_id = v_product_id
          AND branch_id = v_target_branch;
      END IF;
    EXCEPTION WHEN invalid_text_representation THEN
      -- Ignorar ítems con ID no-UUID
      CONTINUE;
    END;
  END LOOP;
END;
$$;

GRANT EXECUTE ON FUNCTION public.adjust_stock_on_order(UUID, JSONB) TO anon, authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 16. PERMISOS PARA LECTURA PÚBLICA Y OPERACIÓN DEL PANEL ADMIN
-- -----------------------------------------------------------------------------
ALTER TABLE public.categories DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.branches DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.products DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_images DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_stock DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.combos DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.combo_products DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.testimonials DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.faqs DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.settings DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles DISABLE ROW LEVEL SECURITY;

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 17. DATOS INICIALES LIMPIOS DE JOYERÍA (PLATA LEY 925 & SETS DE REGALO)
-- -----------------------------------------------------------------------------

-- Categorías iniciales
INSERT INTO public.categories (name, slug, description, display_order) VALUES
  ('Anillos', 'anillos', 'Solitarios, churumbelas y anillos ajustables en Plata Ley 925.', 1),
  ('Cadenas y Collares', 'cadenas-y-collares', 'Cadenas italianas, venecianas y collares con dije en Plata 925.', 2),
  ('Pulseras', 'pulseras', 'Esclavas, pulseras tenis y brazaletes delicados.', 3),
  ('Aretes', 'aretes', 'Argollas huggies, topos con zirconia y aretes colgantes.', 4),
  ('Dijes', 'dijes', 'Dijes simbólicos, corazones, iniciales y piedras brillantes.', 5),
  ('Sets de Regalo', 'sets-de-regalo', 'Dúos y conjuntos coordinados listos en estuche premium.', 6)
ON CONFLICT (slug) DO NOTHING;

-- Sucursales de Bolivia
INSERT INTO public.branches (name, address, shipping_cost_bs) VALUES
  ('Santa Cruz', 'Zona Equipetrol / Entregas hoy por Delivery y Yango', 12.00),
  ('La Paz', 'Envíos asegurados y entregas coordinadas en ciudad', 15.00),
  ('Cochabamba', 'Envíos asegurados y entregas coordinadas en ciudad', 15.00)
ON CONFLICT (name) DO NOTHING;

-- Configuración inicial de tienda
INSERT INTO public.settings (key, value) VALUES
  ('store_name', 'Kaldirev Joyas'),
  ('whatsapp_number', '59170000000'),
  ('free_shipping_min_bs', '300'),
  ('announcement_bar', 'Envío gratis desde Bs. 300 • Entregas hoy en Santa Cruz por delivery / Yango • Envíos asegurados a toda Bolivia'),
  ('admin_password', 'kaldirev2025')
ON CONFLICT (key) DO NOTHING;

-- 4 Joyas iniciales de Plata Ley 925 (sin fotos locales hardcodeadas; sube tus fotos reales en #admin)
INSERT INTO public.products (
  name, sku, slug, price_bs, original_price_bs, cost_price_bs, category_id,
  description, highlights, material, weight_grams, size_options,
  stone_or_finish, gift_box_included, care_instructions, badge, tagline, pinned, is_active
)
VALUES
  (
    'Anillo Solitario Lumina Plata 925',
    'KLR-AN-001',
    'anillo-solitario-lumina-plata-925',
    185.00,
    230.00,
    92.00,
    (SELECT id FROM public.categories WHERE slug = 'anillos' LIMIT 1),
    'Anillo solitario de perfil delicado elaborado en auténtica Plata Ley 925 con baño de rodio para mayor brillo y resistencia al oscurecimiento. Su piedra central de zirconia cúbica talla brillante captura la luz en cada movimiento.',
    ARRAY[
      'Plata Ley 925 auténtica con sello de pureza',
      'Zirconia cúbica AAA de corte diamante',
      'Baño de rodio protector hipoalergénico',
      'Incluye estuche de terciopelo listo para regalo'
    ],
    'Plata Ley 925',
    '2.8 g',
    ARRAY['Talla 6', 'Talla 7', 'Talla 8'],
    'Zirconia cúbica AAA / Baño rodio',
    TRUE,
    'Evita contacto directo con cloro, perfumes o cremas. Guárdalo en su estuche individual después de cada uso.',
    'Nuevo',
    'Brillo atemporal para uso diario o compromiso',
    TRUE,
    TRUE
  ),
  (
    'Cadena Veneciana Italiana 45 cm Plata 925',
    'KLR-CD-002',
    'cadena-veneciana-italiana-plata-925',
    210.00,
    255.00,
    105.00,
    (SELECT id FROM public.categories WHERE slug = 'cadenas-y-collares' LIMIT 1),
    'Cadena de tejido veneciano fino con caída fluida y broche reforzado. Ideal para lucir sola con un look minimalista o acompañada de tu dije favorito.',
    ARRAY[
      'Tejido veneciano pulido espejo de 1.2 mm',
      'Plata Ley 925 maciza e hipoalergénica',
      'Broche seguro de resorte reforzado',
      'Incluye paño limpiador y estuche Kaldirev'
    ],
    'Plata Ley 925',
    '4.1 g',
    ARRAY['45 cm', '50 cm', '55 cm'],
    'Pulido espejo italiano',
    TRUE,
    'Guarda la cadena abrochada y estirada para evitar nudos. Limpia suavemente con franela seca.',
    '',
    'Elegancia minimalista para combinar con todo',
    TRUE,
    TRUE
  ),
  (
    'Aretes Argollas Huggies Brisa Plata 925',
    'KLR-AR-003',
    'aretes-argollas-huggies-brisa-plata-925',
    145.00,
    180.00,
    70.00,
    (SELECT id FROM public.categories WHERE slug = 'aretes' LIMIT 1),
    'Argollas huggies livianas con micro-pavé de zirconias blancas y cierre click ultra cómodo que no molesta al dormir ni al usar teléfono.',
    ARRAY[
      'Cierre click seguro y sin bordes filosos',
      'Ultra livianos para llevar todo el día',
      'Plata Ley 925 apta para orejas sensibles',
      'Presentación en estuche de regalo'
    ],
    'Plata Ley 925',
    '2.2 g',
    ARRAY['10 mm', '12 mm'],
    'Micro-pavé zirconia cúbica / Baño rodio',
    TRUE,
    'Retira antes de ducharte y seca con un paño suave para conservar el destello de las piedras.',
    '',
    'Comodidad diaria con destello sutil',
    FALSE,
    TRUE
  ),
  (
    'Pulsera Tenis Destello Plata 925',
    'KLR-PL-004',
    'pulsera-tenis-destello-plata-925',
    265.00,
    320.00,
    130.00,
    (SELECT id FROM public.categories WHERE slug = 'pulseras' LIMIT 1),
    'Pulsera tenis articulada con fila continua de zirconias engastadas a mano en Plata Ley 925. Su doble seguro mantiene la pieza firme y cómoda en tu muñeca.',
    ARRAY[
      'Engaste artesanal de alta sujeción',
      'Doble broche de seguridad',
      'Acabado baño de rodio anti-deslustre',
      'Estuche rígido premium incluido'
    ],
    'Plata Ley 925',
    '6.4 g',
    ARRAY['17 cm', '19 cm'],
    'Zirconia cúbica 3 mm / Baño rodio',
    TRUE,
    'Almacena en superficie plana dentro de su estuche para cuidar las articulaciones de los eslabones.',
    'Edición Especial',
    'Luz continua para noches especiales y regalos inolvidables',
    TRUE,
    TRUE
  )
ON CONFLICT (slug) DO NOTHING;

-- Stock inicial por sucursal para las 4 joyas de muestra
INSERT INTO public.product_stock (product_id, branch_id, stock)
SELECT p.id, b.id,
  CASE
    WHEN b.name = 'Santa Cruz' THEN 8
    WHEN b.name = 'La Paz' THEN 5
    ELSE 4
  END
FROM public.products p
CROSS JOIN public.branches b
ON CONFLICT (product_id, branch_id) DO NOTHING;

-- 2 Sets de Regalo iniciales (Combos)
INSERT INTO public.combos (name, slug, description, price_bs, original_price_bs, image_url, gift_box_included, badge, display_order, is_active)
VALUES
  (
    'Set Regalo Esencia: Cadena Veneciana + Argollas Huggies',
    'set-regalo-esencia-cadena-argollas',
    'Dúo clásico en Plata Ley 925 pensado para sorprender sin dudar. Incluye nuestra Cadena Veneciana Italiana y los Aretes Argollas Huggies Brisa en estuche de regalo con bolsa Kaldirev.',
    320.00,
    355.00,
    '',
    TRUE,
    'Set Regalo',
    1,
    TRUE
  ),
  (
    'Set Regalo Destello Completo: Anillo Solitario + Pulsera Tenis',
    'set-regalo-destello-anillo-pulsera',
    'Conjunto luminoso ideal para aniversarios, cumpleaños o graduaciones. Combina el Anillo Solitario Lumina con la Pulsera Tenis Destello en presentación de lujo lista para entregar.',
    410.00,
    450.00,
    '',
    TRUE,
    'Ahorro Especial',
    2,
    TRUE
  )
ON CONFLICT (slug) DO NOTHING;

-- Vincular productos a los sets de regalo
INSERT INTO public.combo_products (combo_id, product_id, quantity)
SELECT c.id, p.id, 1
FROM public.combos c
JOIN public.products p ON p.slug IN ('cadena-veneciana-italiana-plata-925', 'aretes-argollas-huggies-brisa-plata-925')
WHERE c.slug = 'set-regalo-esencia-cadena-argollas'
ON CONFLICT (combo_id, product_id) DO NOTHING;

INSERT INTO public.combo_products (combo_id, product_id, quantity)
SELECT c.id, p.id, 1
FROM public.combos c
JOIN public.products p ON p.slug IN ('anillo-solitario-lumina-plata-925', 'pulsera-tenis-destello-plata-925')
WHERE c.slug = 'set-regalo-destello-anillo-pulsera'
ON CONFLICT (combo_id, product_id) DO NOTHING;

-- Testimonios reales de joyería
INSERT INTO public.testimonials (author_name, city, rating, comment, product_name, display_order)
SELECT v.author_name, v.city, v.rating, v.comment, v.product_name, v.display_order
FROM (
  VALUES
    ('Valeria M.', 'Santa Cruz', 5, 'Pedí el anillo solitario y llegó el mismo día por Yango en una cajita preciosa. El brillo de la plata 925 es espectacular.', 'Anillo Solitario Lumina Plata 925', 1),
    ('Andrea R.', 'La Paz', 5, 'Compré un set para el cumpleaños de mi mamá y le encantó. Muy buena atención por WhatsApp y envío rápido y seguro.', 'Set Regalo Esencia', 2),
    ('Camila S.', 'Cochabamba', 5, 'Tengo orejas súper sensibles y las argollas huggies no me dieron ninguna alergia. Excelente calidad y peso real.', 'Aretes Argollas Huggies Brisa Plata 925', 3)
) AS v(author_name, city, rating, comment, product_name, display_order)
WHERE NOT EXISTS (SELECT 1 FROM public.testimonials LIMIT 1);

-- Preguntas Frecuentes de joyería
INSERT INTO public.faqs (question, answer, category, display_order)
SELECT v.question, v.answer, v.category, v.display_order
FROM (
  VALUES
    ('¿Las joyas son realmente Plata Ley 925?', 'Sí. Todas nuestras piezas de Plata Ley 925 cuentan con sello 925 y revisión individual antes del despacho. También indicamos claramente cuando una pieza lleva baño de rodio o enchapado fino.', 'autenticidad', 1),
    ('¿Cómo funcionan los envíos en Santa Cruz y el resto de Bolivia?', 'En Santa Cruz entregamos el mismo día por delivery o Yango. Para La Paz, Cochabamba y los 9 departamentos enviamos por flota o courier asegurado con entrega en 24 a 48 horas.', 'envios', 2),
    ('¿Puedo pagar al recibir o por QR Simple?', 'Sí. En Santa Cruz puedes pagar en efectivo o QR Simple al recibir tu pedido. Para envíos a otros departamentos coordinamos tu pago seguro por QR Simple antes del despacho.', 'pagos', 3),
    ('¿Las joyas vienen con estuche de regalo?', 'Sí, todas nuestras joyas y sets incluyen estuche protector listo para obsequiar sin costo adicional.', 'empaque', 4),
    ('¿Cómo sé mi talla de anillo o largo de cadena?', 'En la ficha de cada joya puedes elegir tu talla disponible. Si tienes dudas antes de comprar, escríbenos por WhatsApp y te guiamos en menos de 2 minutos.', 'tallas', 5)
) AS v(question, answer, category, display_order)
WHERE NOT EXISTS (SELECT 1 FROM public.faqs LIMIT 1);

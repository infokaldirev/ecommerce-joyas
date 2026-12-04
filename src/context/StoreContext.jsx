import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo
} from 'react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import {
  generateOrderCode,
  buildWhatsAppOrderUrl,
  getPrimaryPhotoUrl
} from '../lib/format';

const StoreContext = createContext(null);

const CART_STORAGE_KEY = 'kaldirev_cart_v1';
const BRANCH_STORAGE_KEY = 'kaldirev_branch_v1';
const MY_ORDERS_STORAGE_KEY = 'kaldirev_my_orders_v1';

function readStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function StoreProvider({ children }) {
  // Store data
  const [categories, setCategories] = useState([]);
  const [branches, setBranches] = useState([]);
  const [products, setProducts] = useState([]);
  const [combos, setCombos] = useState([]);
  const [banners, setBanners] = useState([]);
  const [testimonials, setTestimonials] = useState([]);
  const [faqs, setFaqs] = useState([]);
  const [settings, setSettings] = useState({
    store_name: 'Kaldirev Joyas',
    whatsapp_number: '59170000000',
    free_shipping_min_bs: '300',
    announcement_bar:
      'Envío gratis desde Bs. 300 • Entregas hoy en Santa Cruz por delivery / Yango • Envíos asegurados a toda Bolivia',
    admin_password: 'kaldirev2025'
  });

  const [loading, setLoading] = useState(true);
  const [storeError, setStoreError] = useState('');

  // Navigation & UI state
  const [activeView, setActiveView] = useState(() =>
    window.location.hash === '#admin' ? 'admin' : 'shop'
  );
  const [selectedCategorySlug, setSelectedCategorySlug] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [selectedCombo, setSelectedCombo] = useState(null);

  // Branch & Cart
  const [selectedBranchId, setSelectedBranchId] = useState(() =>
    readStorage(BRANCH_STORAGE_KEY, null)
  );
  const [cart, setCart] = useState(() => readStorage(CART_STORAGE_KEY, []));
  const [cartOpen, setCartOpen] = useState(false);

  // Customer orders (local + synced)
  const [myOrders, setMyOrders] = useState(() =>
    readStorage(MY_ORDERS_STORAGE_KEY, [])
  );

  // Auth & Profile
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [authLoading, setAuthLoading] = useState(false);

  // Toast
  const [toast, setToast] = useState(null);
  const showToast = useCallback((message, type = 'success') => {
    setToast({ id: Date.now(), message, type });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3400);
    return () => clearTimeout(timer);
  }, [toast]);

  // Listen for #admin hash navigation
  useEffect(() => {
    const onHashChange = () => {
      if (window.location.hash === '#admin') {
        setActiveView('admin');
      } else if (activeView === 'admin') {
        setActiveView('shop');
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [activeView]);

  // Persist cart, branch & local orders
  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      /* ignore */
    }
  }, [cart]);

  useEffect(() => {
    try {
      if (selectedBranchId) {
        localStorage.setItem(BRANCH_STORAGE_KEY, JSON.stringify(selectedBranchId));
      }
    } catch {
      /* ignore */
    }
  }, [selectedBranchId]);

  useEffect(() => {
    try {
      localStorage.setItem(MY_ORDERS_STORAGE_KEY, JSON.stringify(myOrders));
    } catch {
      /* ignore */
    }
  }, [myOrders]);

  // Fetch all store data in parallel with Promise.all (~250ms)
  const fetchStoreData = useCallback(async ({ silent = false } = {}) => {
    if (!isSupabaseConfigured || !supabase) {
      setStoreError('Faltan credenciales de Supabase en .env.');
      setLoading(false);
      return;
    }

    if (!silent) setLoading(true);
    setStoreError('');

    try {
      const [
        categoriesRes,
        branchesRes,
        productsRes,
        imagesRes,
        stockRes,
        combosRes,
        comboProductsRes,
        bannersRes,
        testimonialsRes,
        faqsRes,
        settingsRes
      ] = await Promise.all([
        supabase
          .from('categories')
          .select('*')
          .order('display_order', { ascending: true }),
        supabase.from('branches').select('*').order('name', { ascending: true }),
        supabase
          .from('products')
          .select('*')
          .order('pinned', { ascending: false })
          .order('created_at', { ascending: false }),
        supabase
          .from('product_images')
          .select('*')
          .order('position', { ascending: true }),
        supabase.from('product_stock').select('*'),
        supabase
          .from('combos')
          .select('*')
          .order('display_order', { ascending: true })
          .order('created_at', { ascending: false }),
        supabase.from('combo_products').select('*'),
        supabase
          .from('banners')
          .select('*')
          .order('display_order', { ascending: true })
          .order('created_at', { ascending: false }),
        supabase
          .from('testimonials')
          .select('*')
          .order('display_order', { ascending: true }),
        supabase
          .from('faqs')
          .select('*')
          .order('display_order', { ascending: true }),
        supabase.from('settings').select('*')
      ]);

      const firstErr = [
        categoriesRes.error,
        branchesRes.error,
        productsRes.error,
        imagesRes.error,
        stockRes.error,
        combosRes.error,
        comboProductsRes.error,
        bannersRes.error,
        testimonialsRes.error,
        faqsRes.error,
        settingsRes.error
      ].find(Boolean);

      if (firstErr) {
        console.warn('Error parcial cargando Supabase:', firstErr.message);
        setStoreError(firstErr.message);
      }

      const cats = categoriesRes.data || [];
      const brs = branchesRes.data || [];
      const prods = productsRes.data || [];
      const imgs = imagesRes.data || [];
      const stocks = stockRes.data || [];
      const cmbs = combosRes.data || [];
      const cmbLinks = comboProductsRes.data || [];
      const bnrs = bannersRes.data || [];
      const tests = testimonialsRes.data || [];
      const fqList = faqsRes.data || [];
      const settRows = settingsRes.data || [];

      const categoryMap = new Map(cats.map((c) => [c.id, c]));

      // Group images by product_id
      const imagesByProduct = new Map();
      imgs.forEach((img) => {
        if (!imagesByProduct.has(img.product_id)) {
          imagesByProduct.set(img.product_id, []);
        }
        imagesByProduct.get(img.product_id).push(img);
      });

      // Group stock by product_id
      const stockByProduct = new Map();
      stocks.forEach((st) => {
        if (!stockByProduct.has(st.product_id)) {
          stockByProduct.set(st.product_id, {});
        }
        stockByProduct.get(st.product_id)[st.branch_id] = Number(st.stock || 0);
      });

      // Enrich products
      const enrichedProducts = prods.map((p) => {
        const pImages = (imagesByProduct.get(p.id) || []).sort(
          (a, b) => (a.position ?? 0) - (b.position ?? 0)
        );
        const pStock = stockByProduct.get(p.id) || {};
        const totalStock = Object.values(pStock).reduce(
          (acc, val) => acc + Number(val || 0),
          0
        );
        return {
          ...p,
          category: categoryMap.get(p.category_id) || null,
          images: pImages,
          primaryPhoto: getPrimaryPhotoUrl(pImages),
          stockByBranch: pStock,
          totalStock
        };
      });

      const productMap = new Map(enrichedProducts.map((p) => [p.id, p]));

      // Enrich combos with included jewelry products
      const enrichedCombos = cmbs.map((combo) => {
        const links = cmbLinks.filter((l) => l.combo_id === combo.id);
        const includedProducts = links
          .map((l) => {
            const prod = productMap.get(l.product_id);
            return prod ? { ...prod, comboQuantity: l.quantity || 1 } : null;
          })
          .filter(Boolean);
        return {
          ...combo,
          products: includedProducts,
          displayImage:
            combo.image_url ||
            includedProducts.find((p) => p.primaryPhoto)?.primaryPhoto ||
            ''
        };
      });

      // Settings key-value map
      if (settRows.length > 0) {
        setSettings((prev) => {
          const next = { ...prev };
          settRows.forEach((row) => {
            if (row.key) next[row.key] = row.value;
          });
          return next;
        });
      }

      setCategories(cats);
      setBranches(brs);
      setProducts(enrichedProducts);
      setCombos(enrichedCombos);
      setBanners(bnrs);
      setTestimonials(tests);
      setFaqs(fqList);

      // Default branch -> Santa Cruz
      if (brs.length > 0) {
        setSelectedBranchId((prev) => {
          if (prev && brs.some((b) => b.id === prev)) return prev;
          const scz = brs.find((b) => b.name.toLowerCase().includes('santa cruz'));
          return scz ? scz.id : brs[0].id;
        });
      }
    } catch (err) {
      console.error('Error al cargar la tienda:', err);
      setStoreError(err.message || 'No se pudo conectar con la base de datos.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStoreData();
  }, [fetchStoreData]);

  // Auth listener
  const loadProfileAndOrders = useCallback(async (authUser) => {
    if (!supabase || !authUser) {
      setProfile(null);
      return;
    }
    try {
      const [profileRes, ordersRes] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', authUser.id).maybeSingle(),
        supabase
          .from('orders')
          .select('*')
          .eq('user_id', authUser.id)
          .order('created_at', { ascending: false })
      ]);
      if (profileRes.data) {
        setProfile(profileRes.data);
      }
      if (ordersRes.data && ordersRes.data.length > 0) {
        setMyOrders((prev) => {
          const map = new Map();
          [...ordersRes.data, ...prev].forEach((o) => {
            map.set(o.order_code, o);
          });
          return Array.from(map.values()).sort(
            (a, b) => new Date(b.created_at) - new Date(a.created_at)
          );
        });
      }
    } catch (err) {
      console.warn('Error cargando perfil:', err.message);
    }
  }, []);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      const u = data?.session?.user || null;
      setUser(u);
      if (u) loadProfileAndOrders(u);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      const u = session?.user || null;
      setUser(u);
      if (u) {
        loadProfileAndOrders(u);
      } else {
        setProfile(null);
      }
    });

    return () => {
      sub?.subscription?.unsubscribe();
    };
  }, [loadProfileAndOrders]);

  // Refresh local saved order statuses from Supabase when viewing Orders
  const refreshMyOrders = useCallback(async () => {
    if (!supabase) return;
    const codes = myOrders.map((o) => o.order_code).filter(Boolean);
    if (codes.length === 0 && !user) return;

    try {
      let query = supabase
        .from('orders')
        .select('*')
        .order('created_at', { ascending: false });

      if (user && codes.length > 0) {
        query = query.or(
          `user_id.eq.${user.id},order_code.in.(${codes.map((c) => `"${c}"`).join(',')})`
        );
      } else if (user) {
        query = query.eq('user_id', user.id);
      } else {
        query = query.in('order_code', codes);
      }

      const { data, error } = await query;
      if (!error && data) {
        setMyOrders((prev) => {
          const map = new Map();
          prev.forEach((o) => map.set(o.order_code, o));
          data.forEach((o) => map.set(o.order_code, o));
          return Array.from(map.values()).sort(
            (a, b) => new Date(b.created_at) - new Date(a.created_at)
          );
        });
      }
    } catch (err) {
      console.warn('No se pudieron refrescar pedidos:', err.message);
    }
  }, [myOrders, user]);

  // Derived active store data
  const activeProducts = useMemo(
    () => products.filter((p) => p.is_active !== false),
    [products]
  );

  const activeCombos = useMemo(
    () => combos.filter((c) => c.is_active !== false),
    [combos]
  );

  const activeBanners = useMemo(
    () => banners.filter((b) => b.is_active !== false && (b.desktop_img || b.mobile_img)),
    [banners]
  );

  const selectedBranch = useMemo(() => {
    if (branches.length === 0) {
      return { id: null, name: 'Santa Cruz', shipping_cost_bs: 12 };
    }
    return branches.find((b) => b.id === selectedBranchId) || branches[0];
  }, [branches, selectedBranchId]);

  // Cart Actions
  const addToCart = useCallback(
    (item, { quantity = 1, selectedSize = '', openDrawer = false } = {}) => {
      const type = item.type === 'combo' ? 'combo' : 'product';
      const defaultSize =
        selectedSize ||
        (type === 'product' && Array.isArray(item.size_options) && item.size_options.length > 0
          ? item.size_options[0]
          : '');
      const cartKey = `${type}:${item.id}:${defaultSize}`;

      setCart((prev) => {
        const idx = prev.findIndex((c) => c.cartKey === cartKey);
        if (idx >= 0) {
          const updated = [...prev];
          updated[idx] = {
            ...updated[idx],
            quantity: updated[idx].quantity + quantity
          };
          return updated;
        }
        return [
          ...prev,
          {
            cartKey,
            id: item.id,
            type,
            name: item.name,
            price_bs: Number(item.price_bs || 0),
            original_price_bs: item.original_price_bs ? Number(item.original_price_bs) : null,
            image: item.primaryPhoto || item.displayImage || item.image_url || '',
            material: item.material || (type === 'combo' ? 'Set de Regalo Plata 925' : 'Plata Ley 925'),
            selectedSize: defaultSize,
            size_options: Array.isArray(item.size_options) ? item.size_options : [],
            quantity
          }
        ];
      });

      showToast(`"${item.name}" agregado al carrito`);
      if (openDrawer) {
        setCartOpen(true);
      }
    },
    [showToast]
  );

  const updateCartQty = useCallback((cartKey, delta) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.cartKey === cartKey
            ? { ...item, quantity: item.quantity + delta }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  }, []);

  const updateCartItemSize = useCallback((cartKey, newSize) => {
    setCart((prev) => {
      const target = prev.find((i) => i.cartKey === cartKey);
      if (!target) return prev;
      const nextKey = `${target.type}:${target.id}:${newSize}`;
      if (nextKey === cartKey) return prev;

      const existingSame = prev.find((i) => i.cartKey === nextKey);
      if (existingSame) {
        return prev
          .filter((i) => i.cartKey !== cartKey)
          .map((i) =>
            i.cartKey === nextKey
              ? { ...i, quantity: i.quantity + target.quantity }
              : i
          );
      }

      return prev.map((i) =>
        i.cartKey === cartKey ? { ...i, cartKey: nextKey, selectedSize: newSize } : i
      );
    });
  }, []);

  const removeFromCart = useCallback((cartKey) => {
    setCart((prev) => prev.filter((item) => item.cartKey !== cartKey));
  }, []);

  const clearCart = useCallback(() => setCart([]), []);

  // Cart totals
  const cartCount = useMemo(
    () => cart.reduce((acc, item) => acc + Number(item.quantity || 0), 0),
    [cart]
  );

  const cartSubtotal = useMemo(
    () =>
      cart.reduce(
        (acc, item) => acc + Number(item.price_bs || 0) * Number(item.quantity || 1),
        0
      ),
    [cart]
  );

  const freeShippingMin = Number(settings.free_shipping_min_bs || 300);
  const qualifiesFreeShipping = cartSubtotal >= freeShippingMin && cartSubtotal > 0;
  const freeShippingRemaining = Math.max(0, freeShippingMin - cartSubtotal);
  const freeShippingProgress =
    freeShippingMin > 0 ? Math.min(100, Math.round((cartSubtotal / freeShippingMin) * 100)) : 100;
  const shippingCost =
    cart.length === 0 || qualifiesFreeShipping
      ? 0
      : Number(selectedBranch?.shipping_cost_bs || 12);
  const cartTotal = cartSubtotal + shippingCost;

  // Submit Direct WhatsApp Order (Zero long forms)
  const submitWhatsAppOrder = useCallback(async () => {
    if (cart.length === 0) return null;

    const orderCode = generateOrderCode();
    const orderItems = cart.map((i) => ({
      id: i.id,
      type: i.type,
      name: i.name,
      price_bs: i.price_bs,
      quantity: i.quantity,
      selectedSize: i.selectedSize || '',
      image: i.image || ''
    }));

    const orderPayload = {
      order_code: orderCode,
      user_id: user?.id || null,
      customer_name: profile?.full_name || user?.email?.split('@')[0] || 'Cliente WhatsApp',
      customer_phone: profile?.phone || '',
      customer_email: profile?.email || user?.email || '',
      city: selectedBranch?.name || 'Santa Cruz',
      address: profile?.address || '',
      branch_id: selectedBranch?.id || null,
      items: orderItems,
      subtotal_bs: cartSubtotal,
      shipping_bs: shippingCost,
      total_bs: cartTotal,
      payment_method: 'whatsapp_contra_entrega',
      status: 'pendiente',
      notes: 'Pedido directo desde carrito web Kaldirev Joyas'
    };

    let savedOrder = {
      ...orderPayload,
      id: orderCode,
      created_at: new Date().toISOString()
    };

    if (supabase) {
      const { data, error } = await supabase
        .from('orders')
        .insert(orderPayload)
        .select()
        .single();

      if (error) {
        console.error('Error registrando pedido en Supabase:', error.message);
        showToast('Pedido enviado a WhatsApp (aviso: no se pudo sincronizar con BD)', 'warning');
      } else if (data) {
        savedOrder = data;
        // Adjust stock via RPC
        await supabase.rpc('adjust_stock_on_order', {
          p_branch_id: selectedBranch?.id || null,
          p_items: orderItems
        });
        fetchStoreData({ silent: true });
      }
    }

    setMyOrders((prev) => [savedOrder, ...prev.filter((o) => o.order_code !== orderCode)]);

    const whatsappUrl = buildWhatsAppOrderUrl({
      phone: settings.whatsapp_number,
      orderCode,
      items: orderItems,
      subtotalBs: cartSubtotal,
      shippingBs: shippingCost,
      totalBs: cartTotal,
      branchName: selectedBranch?.name || 'Santa Cruz',
      freeShipping: qualifiesFreeShipping
    });

    clearCart();
    setCartOpen(false);
    showToast(`Pedido ${orderCode} registrado. Abriendo WhatsApp...`);

    return { order: savedOrder, whatsappUrl };
  }, [
    cart,
    user,
    profile,
    selectedBranch,
    cartSubtotal,
    shippingCost,
    cartTotal,
    settings.whatsapp_number,
    qualifiesFreeShipping,
    clearCart,
    showToast,
    fetchStoreData
  ]);

  // Auth helpers
  const signInWithGoogle = useCallback(async () => {
    if (!supabase) return { error: new Error('Supabase no configurado') };
    setAuthLoading(true);
    const res = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin }
    });
    setAuthLoading(false);
    return res;
  }, []);

  const signInWithEmail = useCallback(async (email, password) => {
    if (!supabase) return { error: new Error('Supabase no configurado') };
    setAuthLoading(true);
    const res = await supabase.auth.signInWithPassword({ email, password });
    setAuthLoading(false);
    return res;
  }, []);

  const signUpWithEmail = useCallback(async (email, password, fullName) => {
    if (!supabase) return { error: new Error('Supabase no configurado') };
    setAuthLoading(true);
    const res = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName } }
    });
    setAuthLoading(false);
    return res;
  }, []);

  const signOut = useCallback(async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setUser(null);
    setProfile(null);
    showToast('Sesión cerrada correctamente');
  }, [showToast]);

  // Banner action handler
  const handleBannerAction = useCallback(
    (banner) => {
      if (!banner || !banner.action_type || banner.action_type === 'none') return;
      const target = String(banner.action_target || '').trim();
      if (!target) return;

      if (banner.action_type === 'product') {
        const found = products.find(
          (p) => p.id === target || p.slug === target || p.sku === target
        );
        if (found) {
          setSelectedProduct(found);
          setActiveView('shop');
        }
      } else if (banner.action_type === 'combo') {
        const found = combos.find((c) => c.id === target || c.slug === target);
        if (found) {
          setSelectedCombo(found);
          setActiveView('shop');
        }
      } else if (banner.action_type === 'category') {
        setSelectedCategorySlug(target);
        setActiveView('shop');
        const el = document.getElementById('catalogo-joyas');
        if (el) el.scrollIntoView({ behavior: 'smooth' });
      } else if (banner.action_type === 'url') {
        if (/^https?:\/\//i.test(target)) {
          window.open(target, '_blank', 'noopener,noreferrer');
        }
      }
    },
    [products, combos]
  );

  // Navigate helper
  const navigateTo = useCallback((view) => {
    if (view !== 'admin' && window.location.hash === '#admin') {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    setActiveView(view);
    setSelectedProduct(null);
    setSelectedCombo(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const value = {
    // Data
    categories,
    branches,
    products,
    activeProducts,
    combos,
    activeCombos,
    banners,
    activeBanners,
    testimonials,
    faqs,
    settings,
    loading,
    storeError,
    fetchStoreData,

    // Navigation & filters
    activeView,
    setActiveView,
    navigateTo,
    selectedCategorySlug,
    setSelectedCategorySlug,
    searchQuery,
    setSearchQuery,
    selectedProduct,
    setSelectedProduct,
    selectedCombo,
    setSelectedCombo,
    handleBannerAction,

    // Branch & Cart
    selectedBranchId,
    setSelectedBranchId,
    selectedBranch,
    cart,
    cartOpen,
    setCartOpen,
    addToCart,
    updateCartQty,
    updateCartItemSize,
    removeFromCart,
    clearCart,
    cartCount,
    cartSubtotal,
    freeShippingMin,
    qualifiesFreeShipping,
    freeShippingRemaining,
    freeShippingProgress,
    shippingCost,
    cartTotal,
    submitWhatsAppOrder,

    // Orders & Auth
    myOrders,
    refreshMyOrders,
    user,
    profile,
    authLoading,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    signOut,

    // Toast
    toast,
    showToast
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore debe usarse dentro de StoreProvider');
  return ctx;
}

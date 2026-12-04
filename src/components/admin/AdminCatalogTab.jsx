import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Plus,
  Edit3,
  Trash2,
  UploadCloud,
  Star,
  ArrowUp,
  ArrowDown,
  Play,
  AlertCircle,
  Gem,
  Gift,
  FolderKanban,
  Search,
  Eye,
  EyeOff,
  Copy,
  X,
  Wand2,
  Tag,
  Sparkles,
  CheckCircle2,
  Calculator,
  ChevronDown,
  ChevronUp,
  Loader2,
  RefreshCw,
  KeyRound,
  Package,
  ExternalLink
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useStore } from '../../context/StoreContext';
import {
  uploadToCloudinary,
  resolveAssetUrl,
  isVideoUrl,
  getVideoPosterUrl
} from '../../lib/cloudinary';
import { formatBs, slugify, calcDiscount } from '../../lib/format';
import {
  analyzeJewelryPhoto,
  generateQuickTemplate,
  getLocalGeminiApiKey,
  setLocalGeminiApiKey,
  getAutoAiOnUploadPref,
  setAutoAiOnUploadPref,
  testGeminiApiKey
} from '../../lib/jewelryAi';

const EMPTY_PRODUCT = {
  id: null,
  name: '',
  sku: '',
  slug: '',
  price_bs: '',
  original_price_bs: '',
  cost_price_bs: '',
  category_id: '',
  stock_by_branch: {},
  material: 'Plata Ley 925',
  weight_grams: '',
  size_options_text: '',
  stone_or_finish: '',
  gift_box_included: true,
  care_instructions:
    'Guardar en su estuche individual lejos de humedad, perfumes y cremas. Limpiar suavemente con paño de microfibra.',
  tagline: '',
  description: '',
  highlights_text:
    'Plata Ley 925 auténtica con sello de pureza\nIncluye estuche de regalo Kaldirev\nHipoalergénico y libre de níquel',
  pinned: false,
  is_active: true,
  media: []
};

const EMPTY_COMBO = {
  id: null,
  name: '',
  slug: '',
  description: '',
  price_bs: '',
  original_price_bs: '',
  image_url: '',
  badge: 'Set Regalo',
  gift_box_included: true,
  is_active: true,
  selectedProductIds: []
};

const MATERIAL_PRESETS = [
  'Plata Ley 925',
  'Plata 925 + Baño Rodio',
  'Enchapado Oro 18k',
  'Plata 925 Italiana'
];

const SIZE_PRESETS = [
  { label: 'Anillos (6–9)', value: 'Talla 6, Talla 7, Talla 8, Talla 9' },
  { label: 'Cadenas (45–55 cm)', value: '45 cm, 50 cm, 55 cm' },
  { label: 'Pulseras (17–19 cm)', value: '17 cm, 19 cm' },
  { label: 'Argollas (10–12 mm)', value: '10 mm, 12 mm' },
  { label: 'Ajustable', value: 'Ajustable' }
];

const FINISH_PRESETS = [
  'Zirconia cúbica AAA / Baño rodio',
  'Pulido espejo italiano',
  'Micro-pavé zirconia brillante',
  'Baño oro 18k hipoalergénico'
];

export default function AdminCatalogTab({ quickOpenTrigger = 0 }) {
  const {
    products,
    categories,
    combos,
    branches,
    fetchStoreData,
    showToast
  } = useStore();

  const [subTab, setSubTab] = useState('products');
  const [searchTerm, setSearchTerm] = useState('');
  const [catFilter, setCatFilter] = useState('all');

  const [productModalOpen, setProductModalOpen] = useState(false);
  const [prodForm, setProdForm] = useState(EMPTY_PRODUCT);

  const [comboModalOpen, setComboModalOpen] = useState(false);
  const [comboForm, setComboForm] = useState(EMPTY_COMBO);

  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');

  const [dragOver, setDragOver] = useState(false);
  const [uploadingPct, setUploadingPct] = useState(0);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Estados del Asistente IA + Modo Subida Rápida
  const lastImageFileRef = useRef(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiHint, setAiHint] = useState('');
  const [aiSuccessMsg, setAiSuccessMsg] = useState('');
  const [aiSetupOpen, setAiSetupOpen] = useState(false);
  const [aiKeyDraft, setAiKeyDraft] = useState(() => getLocalGeminiApiKey());
  const [aiKeyTesting, setAiKeyTesting] = useState(false);
  const [autoAiOnUpload, setAutoAiOnUpload] = useState(() =>
    getAutoAiOnUploadPref()
  );
  const [showAdvancedDetails, setShowAdvancedDetails] = useState(false);
  const [showBranchStock, setShowBranchStock] = useState(false);

  const mainBranch = useMemo(() => {
    if (!branches || branches.length === 0) return null;
    return (
      branches.find((b) => b.name.toLowerCase().includes('santa cruz')) ||
      branches[0]
    );
  }, [branches]);

  const buildInitialStockMap = (defaultMainQty = 5, existingMap = null) => {
    const map = {};
    branches.forEach((b) => {
      if (existingMap && Object.prototype.hasOwnProperty.call(existingMap, b.id)) {
        map[b.id] = String(existingMap[b.id] ?? 0);
      } else {
        map[b.id] = mainBranch && b.id === mainBranch.id ? String(defaultMainQty) : '0';
      }
    });
    return map;
  };

  const buildSkuForCategory = (categoryId) => {
    const cat = categories.find((c) => c.id === categoryId);
    const prefix = (cat?.name || 'JY')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z]/g, '')
      .slice(0, 2)
      .toUpperCase();
    const num = String(Math.floor(100 + Math.random() * 900));
    return `KLR-${prefix || 'JY'}-${num}`;
  };

  const openNewProduct = () => {
    lastImageFileRef.current = null;
    setErrorMsg('');
    setAiHint('');
    setAiSuccessMsg('');
    setAiSetupOpen(false);
    setShowAdvancedDetails(false);
    setShowBranchStock(false);
    setProdForm({
      ...EMPTY_PRODUCT,
      category_id: categories[0]?.id || '',
      stock_by_branch: buildInitialStockMap(5)
    });
    setProductModalOpen(true);
  };

  // Abrir modal automáticamente cuando se pulsa "+ Nueva Joya" desde el Topbar o Dashboard
  useEffect(() => {
    if (quickOpenTrigger > 0) {
      setSubTab('products');
      openNewProduct();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quickOpenTrigger]);

  const filteredProducts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return products.filter((p) => {
      if (catFilter !== 'all' && p.category_id !== catFilter) return false;
      if (q) {
        const hay = [p.name, p.sku, p.material, p.category?.name]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [products, searchTerm, catFilter]);

  // Generador automático de SKU según categoría
  const generateSmartSku = () => {
    setProdForm((prev) => ({
      ...prev,
      sku: buildSkuForCategory(prev.category_id)
    }));
  };

  // Calculadora automática de descuento y ganancia
  const priceStats = useMemo(() => {
    const price = Number(prodForm.price_bs || 0);
    const original = Number(prodForm.original_price_bs || 0);
    const cost = Number(prodForm.cost_price_bs || 0);
    const disc = calcDiscount(price, original);
    const profit = price > 0 && cost > 0 ? price - cost : 0;
    const margin = price > 0 && cost > 0 ? Math.round((profit / price) * 100) : 0;
    return { ...disc, profit, margin, hasProfit: price > 0 && cost > 0 };
  }, [prodForm.price_bs, prodForm.original_price_bs, prodForm.cost_price_bs]);

  const totalFormStock = useMemo(() => {
    return Object.values(prodForm.stock_by_branch || {}).reduce(
      (sum, val) => sum + Math.max(0, parseInt(val, 10) || 0),
      0
    );
  }, [prodForm.stock_by_branch]);

  // ---------------- ACCIONES RÁPIDAS 1 CLIC EN TABLA ----------------
  const handleQuickToggle = async (product, field) => {
    setErrorMsg('');
    const nextVal = !product[field];
    const { error } = await supabase
      .from('products')
      .update({ [field]: nextVal })
      .eq('id', product.id);
    if (error) {
      setErrorMsg(`Error actualizando: ${error.message}`);
      return;
    }
    showToast(
      field === 'is_active'
        ? nextVal
          ? `"${product.name}" visible en tienda`
          : `"${product.name}" ocultada`
        : nextVal
        ? `"${product.name}" destacada al inicio`
        : `"${product.name}" quitada de destacados`
    );
    await fetchStoreData({ silent: true });
  };

  const openEditProduct = (p, asDuplicate = false) => {
    lastImageFileRef.current = null;
    setErrorMsg('');
    setAiHint('');
    setAiSuccessMsg('');
    setAiSetupOpen(false);
    setShowAdvancedDetails(!asDuplicate);

    const stockMap = asDuplicate
      ? buildInitialStockMap(5)
      : buildInitialStockMap(0, p.stockByBranch || {});
    const otherBranchesHaveStock =
      !asDuplicate &&
      branches.some(
        (b) =>
          mainBranch &&
          b.id !== mainBranch.id &&
          Number(p.stockByBranch?.[b.id] || 0) > 0
      );
    setShowBranchStock(otherBranchesHaveStock);

    setProdForm({
      id: asDuplicate ? null : p.id,
      name: asDuplicate ? `${p.name} (Copia)` : p.name || '',
      sku: asDuplicate ? '' : p.sku || '',
      slug: asDuplicate ? '' : p.slug || '',
      price_bs: p.price_bs ?? '',
      original_price_bs: p.original_price_bs ?? '',
      cost_price_bs: p.cost_price_bs ?? '',
      category_id: p.category_id || '',
      stock_by_branch: stockMap,
      material: p.material || 'Plata Ley 925',
      weight_grams: p.weight_grams || '',
      size_options_text: Array.isArray(p.size_options) ? p.size_options.join(', ') : '',
      stone_or_finish: p.stone_or_finish || '',
      gift_box_included: p.gift_box_included !== false,
      care_instructions: p.care_instructions || '',
      tagline: p.tagline || '',
      description: p.description || '',
      highlights_text: Array.isArray(p.highlights) ? p.highlights.join('\n') : '',
      pinned: Boolean(p.pinned),
      is_active: p.is_active !== false,
      media: (p.images || [])
        .slice()
        .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
        .map((m) => ({
          id: asDuplicate ? undefined : m.id,
          url: m.url,
          position: m.position ?? 0,
          is_video: Boolean(m.is_video || isVideoUrl(m.url))
        }))
    });
    setProductModalOpen(true);
  };

  // ---------------- ASISTENTE IA (GEMINI VISION) ----------------
  const handleAnalyzeWithAi = async ({
    fileOverride = null,
    imageUrlOverride = '',
    silentIfNotConfigured = false
  } = {}) => {
    const fileToUse = fileOverride || lastImageFileRef.current || null;
    const firstPhotoItem =
      prodForm.media.find((m) => !(m.is_video || isVideoUrl(m.url))) ||
      prodForm.media[0];
    const urlToUse = imageUrlOverride || firstPhotoItem?.url || '';

    if (!fileToUse && !urlToUse) {
      setErrorMsg('Primero sube una foto de la joya para que la IA la analice.');
      return;
    }

    setAiLoading(true);
    setErrorMsg('');
    setAiSuccessMsg('');

    try {
      const { data: ai } = await analyzeJewelryPhoto({
        file: fileToUse,
        imageUrl: fileToUse ? '' : urlToUse,
        categories,
        hint: aiHint.trim(),
        priceBs: prodForm.price_bs
      });

      setProdForm((prev) => {
        const nextCatId = ai.category_id || prev.category_id || categories[0]?.id || '';
        const nextSku = prev.sku.trim() || buildSkuForCategory(nextCatId);
        return {
          ...prev,
          name: ai.name || prev.name,
          category_id: nextCatId,
          sku: nextSku,
          material: ai.material || prev.material || 'Plata Ley 925',
          stone_or_finish: ai.stone_or_finish || prev.stone_or_finish,
          size_options_text:
            ai.size_options.length > 0
              ? ai.size_options.join(', ')
              : prev.size_options_text,
          tagline: ai.tagline || prev.tagline,
          description: ai.description || prev.description,
          highlights_text:
            ai.highlights.length > 0
              ? ai.highlights.join('\n')
              : prev.highlights_text,
          care_instructions: ai.care_instructions || prev.care_instructions,
          weight_grams: ai.weight_grams || prev.weight_grams
        };
      });

      setAiSetupOpen(false);
      setAiSuccessMsg(
        '✨ Ficha completada con IA. Solo pon Precio y Cantidad (o ajusta el nombre si gustas) y publica.'
      );
      showToast('✨ Nombre y ficha generados con IA');
    } catch (err) {
      const msg = err?.message || 'Error analizando la foto con IA.';
      if (msg.startsWith('NEEDS_AI_SETUP:')) {
        setAiSetupOpen(true);
        if (!silentIfNotConfigured) {
          setErrorMsg(msg.replace('NEEDS_AI_SETUP:', '').trim());
        }
      } else {
        setErrorMsg(msg);
      }
    } finally {
      setAiLoading(false);
    }
  };

  const handleApplyQuickTemplate = () => {
    const currentCat =
      categories.find((c) => c.id === prodForm.category_id) || categories[0] || null;
    const tpl = generateQuickTemplate({
      category: currentCat,
      material: prodForm.material || 'Plata Ley 925'
    });
    setProdForm((prev) => {
      const nextCatId = prev.category_id || currentCat?.id || '';
      return {
        ...prev,
        category_id: nextCatId,
        name: tpl.name,
        sku: prev.sku.trim() || buildSkuForCategory(nextCatId),
        material: tpl.material,
        stone_or_finish: tpl.stone_or_finish,
        size_options_text: tpl.size_options.join(', '),
        tagline: tpl.tagline,
        description: tpl.description,
        highlights_text: tpl.highlights.join('\n'),
        care_instructions: tpl.care_instructions
      };
    });
    setAiSuccessMsg(
      '🪄 Plantilla aplicada. Puedes cambiar el nombre o generar otra variante en 1 clic.'
    );
    showToast('Ficha rápida generada ✓');
  };

  const handleSaveInlineAiKey = async () => {
    const clean = aiKeyDraft.trim();
    if (!clean) {
      setLocalGeminiApiKey('');
      showToast('Clave local eliminada. Se usará Supabase Edge Function.');
      return;
    }
    setAiKeyTesting(true);
    setErrorMsg('');
    try {
      await testGeminiApiKey(clean);
      setLocalGeminiApiKey(clean);
      setAiSetupOpen(false);
      showToast('✨ Gemini conectado correctamente ✓');
      // Si ya hay una foto cargada, analizarla de inmediato
      if (lastImageFileRef.current || prodForm.media.length > 0) {
        handleAnalyzeWithAi();
      }
    } catch (err) {
      setErrorMsg(`No se pudo validar la clave de Gemini: ${err.message}`);
    } finally {
      setAiKeyTesting(false);
    }
  };

  // ---------------- MEDIA UPLOAD (DRAG & DROP CLOUDINARY) ----------------
  const handleUploadProductMedia = async (files) => {
    if (!files || files.length === 0) return;
    setErrorMsg('');
    const fileArr = Array.from(files);
    const firstImageFile = fileArr.find(
      (f) => f.type && f.type.startsWith('image/')
    );

    if (firstImageFile) {
      lastImageFileRef.current = firstImageFile;
    }

    // Si es una joya nueva sin nombre y está activo el auto-llenado, lanzamos IA en paralelo
    const shouldAutoAnalyze =
      Boolean(firstImageFile) &&
      autoAiOnUpload &&
      !prodForm.id &&
      !prodForm.name.trim() &&
      !aiLoading;

    if (shouldAutoAnalyze) {
      handleAnalyzeWithAi({
        fileOverride: firstImageFile,
        silentIfNotConfigured: true
      });
    }

    for (const file of fileArr) {
      setUploadingPct(12);
      try {
        const res = await uploadToCloudinary(file, {
          subfolder: 'productos',
          onProgress: (pct) => setUploadingPct(pct)
        });
        setProdForm((prev) => {
          if (prev.media.some((m) => m.url === res.url)) return prev;
          return {
            ...prev,
            media: [
              ...prev.media,
              {
                url: res.url,
                is_video: Boolean(res.isVideo || isVideoUrl(res.url)),
                position: prev.media.length
              }
            ]
          };
        });
        showToast(res.isVideo ? 'Video subido a Cloudinary ✓' : 'Foto subida a Cloudinary ✓');
      } catch (err) {
        setErrorMsg(`Error subiendo "${file.name}": ${err.message}`);
      } finally {
        setUploadingPct(0);
      }
    }
  };

  const moveMedia = (idx, dir) => {
    setProdForm((prev) => {
      const target = idx + dir;
      if (target < 0 || target >= prev.media.length) return prev;
      const arr = [...prev.media];
      [arr[idx], arr[target]] = [arr[target], arr[idx]];
      return { ...prev, media: arr.map((m, i) => ({ ...m, position: i })) };
    });
  };

  const setAsCoverMedia = (idx) => {
    setProdForm((prev) => {
      const arr = [...prev.media];
      const [picked] = arr.splice(idx, 1);
      arr.unshift(picked);
      return { ...prev, media: arr.map((m, i) => ({ ...m, position: i })) };
    });
  };

  const removeMediaItem = (idx) => {
    setProdForm((prev) => {
      const nextMedia = prev.media
        .filter((_, i) => i !== idx)
        .map((m, i) => ({ ...m, position: i }));
      if (nextMedia.length === 0) {
        lastImageFileRef.current = null;
      }
      return {
        ...prev,
        media: nextMedia
      };
    });
  };

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (!prodForm.name.trim() || !prodForm.price_bs) {
      setErrorMsg('El nombre y el precio en Bs. son obligatorios.');
      return;
    }

    setSaving(true);
    try {
      const sizeOptions = prodForm.size_options_text
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const highlights = prodForm.highlights_text
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);

      const baseSlug = prodForm.slug.trim() || slugify(prodForm.name);
      const uniqueSlug =
        !prodForm.id && products.some((p) => p.slug === baseSlug)
          ? `${baseSlug}-${Math.random().toString(36).slice(2, 5)}`
          : baseSlug;

      const finalSku =
        prodForm.sku.trim() ||
        (!prodForm.id ? buildSkuForCategory(prodForm.category_id) : null);

      const payload = {
        name: prodForm.name.trim(),
        sku: finalSku,
        slug: uniqueSlug,
        price_bs: Number(prodForm.price_bs),
        original_price_bs: prodForm.original_price_bs
          ? Number(prodForm.original_price_bs)
          : null,
        cost_price_bs: prodForm.cost_price_bs ? Number(prodForm.cost_price_bs) : 0,
        category_id: prodForm.category_id || null,
        material: prodForm.material.trim() || 'Plata Ley 925',
        weight_grams: prodForm.weight_grams.trim(),
        size_options: sizeOptions,
        stone_or_finish: prodForm.stone_or_finish.trim(),
        gift_box_included: Boolean(prodForm.gift_box_included),
        care_instructions: prodForm.care_instructions.trim(),
        tagline: prodForm.tagline.trim(),
        description: prodForm.description.trim(),
        highlights,
        pinned: Boolean(prodForm.pinned),
        is_active: Boolean(prodForm.is_active)
      };

      let productId = prodForm.id;

      if (productId) {
        const { error } = await supabase
          .from('products')
          .update(payload)
          .eq('id', productId);
        if (error) {
          setErrorMsg(`Error Supabase al actualizar joya: ${error.message}`);
          return;
        }
      } else {
        const { data, error } = await supabase
          .from('products')
          .insert(payload)
          .select('id')
          .single();
        if (error) {
          setErrorMsg(`Error Supabase al crear joya: ${error.message}`);
          return;
        }
        productId = data.id;
      }

      // Guardar stock exacto ingresado en el formulario (tanto al crear como al editar)
      if (branches.length > 0) {
        const stockRows = branches.map((b) => {
          const rawVal = prodForm.stock_by_branch?.[b.id];
          const parsed =
            rawVal !== undefined && rawVal !== ''
              ? Math.max(0, parseInt(rawVal, 10) || 0)
              : mainBranch && b.id === mainBranch.id
              ? 5
              : 0;
          return {
            product_id: productId,
            branch_id: b.id,
            stock: parsed
          };
        });
        const { error: stockErr } = await supabase
          .from('product_stock')
          .upsert(stockRows, { onConflict: 'product_id,branch_id' });
        if (stockErr) {
          setErrorMsg(`Joya guardada, pero hubo un error con el stock: ${stockErr.message}`);
          return;
        }
      }

      const { error: delImgErr } = await supabase
        .from('product_images')
        .delete()
        .eq('product_id', productId);
      if (delImgErr) {
        setErrorMsg(`Error actualizando galería: ${delImgErr.message}`);
        return;
      }

      if (prodForm.media.length > 0) {
        const seen = new Set();
        const rows = [];
        prodForm.media.forEach((m, idx) => {
          if (m.url && !seen.has(m.url)) {
            seen.add(m.url);
            rows.push({
              product_id: productId,
              url: m.url,
              position: idx,
              is_video: Boolean(m.is_video || isVideoUrl(m.url))
            });
          }
        });
        const { error: insErr } = await supabase
          .from('product_images')
          .insert(rows);
        if (insErr) {
          setErrorMsg(`Error guardando medios: ${insErr.message}`);
          return;
        }
      }

      showToast(prodForm.id ? 'Joya actualizada ✓' : '¡Nueva joya publicada! ✓');
      setProductModalOpen(false);
      setProdForm(EMPTY_PRODUCT);
      lastImageFileRef.current = null;
      await fetchStoreData({ silent: true });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteProduct = async (p) => {
    if (!window.confirm(`¿Eliminar definitivamente "${p.name}"?`)) return;
    const { error } = await supabase.from('products').delete().eq('id', p.id);
    if (error) {
      setErrorMsg(`Error eliminando: ${error.message}`);
      return;
    }
    showToast('Joya eliminada');
    await fetchStoreData({ silent: true });
  };

  // ---------------- SETS DE REGALO (COMBOS) ----------------
  const suggestedComboRegularPrice = useMemo(() => {
    return comboForm.selectedProductIds.reduce((sum, pid) => {
      const p = products.find((x) => x.id === pid);
      return sum + Number(p?.price_bs || 0);
    }, 0);
  }, [comboForm.selectedProductIds, products]);

  const handleUploadComboImage = async (file) => {
    if (!file) return;
    setErrorMsg('');
    setUploadingPct(15);
    try {
      const res = await uploadToCloudinary(file, {
        subfolder: 'sets',
        onProgress: (pct) => setUploadingPct(pct)
      });
      setComboForm((prev) => ({ ...prev, image_url: res.url }));
      showToast('Foto del set subida a Cloudinary ✓');
    } catch (err) {
      setErrorMsg(`Error subiendo foto: ${err.message}`);
    } finally {
      setUploadingPct(0);
    }
  };

  const handleSaveCombo = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (!comboForm.name.trim() || !comboForm.price_bs) {
      setErrorMsg('Nombre y precio del set son obligatorios.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: comboForm.name.trim(),
        slug: comboForm.slug.trim() || slugify(comboForm.name),
        description: comboForm.description.trim(),
        price_bs: Number(comboForm.price_bs),
        original_price_bs: comboForm.original_price_bs
          ? Number(comboForm.original_price_bs)
          : null,
        image_url: comboForm.image_url.trim(),
        badge: comboForm.badge.trim(),
        gift_box_included: Boolean(comboForm.gift_box_included),
        is_active: Boolean(comboForm.is_active)
      };

      let comboId = comboForm.id;
      if (comboId) {
        const { error } = await supabase
          .from('combos')
          .update(payload)
          .eq('id', comboId);
        if (error) {
          setErrorMsg(`Error actualizando set: ${error.message}`);
          return;
        }
      } else {
        const { data, error } = await supabase
          .from('combos')
          .insert({ ...payload, display_order: combos.length + 1 })
          .select('id')
          .single();
        if (error) {
          setErrorMsg(`Error creando set: ${error.message}`);
          return;
        }
        comboId = data.id;
      }

      await supabase.from('combo_products').delete().eq('combo_id', comboId);
      if (comboForm.selectedProductIds.length > 0) {
        await supabase.from('combo_products').insert(
          comboForm.selectedProductIds.map((pid) => ({
            combo_id: comboId,
            product_id: pid,
            quantity: 1
          }))
        );
      }

      showToast(comboForm.id ? 'Set actualizado ✓' : 'Set de regalo publicado ✓');
      setComboModalOpen(false);
      setComboForm(EMPTY_COMBO);
      await fetchStoreData({ silent: true });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCombo = async (c) => {
    if (!window.confirm(`¿Eliminar el set "${c.name}"?`)) return;
    const { error } = await supabase.from('combos').delete().eq('id', c.id);
    if (error) {
      setErrorMsg(`Error eliminando set: ${error.message}`);
      return;
    }
    showToast('Set eliminado');
    await fetchStoreData({ silent: true });
  };

  // ---------------- CATEGORÍAS ----------------
  const handleAddCategory = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (!catName.trim()) return;
    const { error } = await supabase.from('categories').insert({
      name: catName.trim(),
      slug: slugify(catName),
      description: catDesc.trim(),
      display_order: categories.length + 1
    });
    if (error) {
      setErrorMsg(`Error creando categoría: ${error.message}`);
      return;
    }
    setCatName('');
    setCatDesc('');
    showToast('Categoría creada ✓');
    await fetchStoreData({ silent: true });
  };

  const handleDeleteCategory = async (cat) => {
    if (!window.confirm(`¿Eliminar categoría "${cat.name}"?`)) return;
    const { error } = await supabase.from('categories').delete().eq('id', cat.id);
    if (error) {
      setErrorMsg(`Error eliminando categoría: ${error.message}`);
      return;
    }
    showToast('Categoría eliminada');
    await fetchStoreData({ silent: true });
  };

  return (
    <div>
      {/* Barra de Sub-secciones con íconos */}
      <div className="adm-status-bar">
        <button
          type="button"
          className={`adm-status-pill ${subTab === 'products' ? 'is-active' : ''}`}
          onClick={() => setSubTab('products')}
        >
          <Gem size={15} />
          <span>Joyas Individuales</span>
          <span className="adm-count-dot">{products.length}</span>
        </button>

        <button
          type="button"
          className={`adm-status-pill ${subTab === 'combos' ? 'is-active' : ''}`}
          onClick={() => setSubTab('combos')}
        >
          <Gift size={15} />
          <span>Sets de Regalo</span>
          <span className="adm-count-dot">{combos.length}</span>
        </button>

        <button
          type="button"
          className={`adm-status-pill ${subTab === 'categories' ? 'is-active' : ''}`}
          onClick={() => setSubTab('categories')}
        >
          <FolderKanban size={15} />
          <span>Categorías</span>
          <span className="adm-count-dot">{categories.length}</span>
        </button>
      </div>

      {errorMsg && !productModalOpen && !comboModalOpen && (
        <div className="adm-alert adm-alert-danger">
          <AlertCircle size={18} />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* ==================== JOYAS ==================== */}
      {subTab === 'products' && (
        <div className="adm-card">
          <div className="adm-card-header">
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', flex: 1 }}>
              <div style={{ position: 'relative', flex: '1 1 220px', maxWidth: 340 }}>
                <Search size={16} className="klr-search-icon" />
                <input
                  type="search"
                  className="klr-input"
                  style={{ paddingLeft: 36, height: 38 }}
                  placeholder="Buscar por nombre, SKU o material..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>

              <select
                className="klr-select"
                style={{ width: 190, height: 38, padding: '0 10px' }}
                value={catFilter}
                onChange={(e) => setCatFilter(e.target.value)}
              >
                <option value="all">Todas las categorías</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              className="adm-btn adm-btn-primary"
              onClick={openNewProduct}
            >
              <Plus size={16} />
              <span>Agregar Joya</span>
            </button>
          </div>

          <div className="klr-table-wrap">
            <table className="klr-table">
              <thead>
                <tr>
                  <th>Joya</th>
                  <th>Categoría</th>
                  <th>Precio / Oferta</th>
                  <th>Stock</th>
                  <th>Estado Rápido</th>
                  <th style={{ textAlign: 'right' }}>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filteredProducts.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', padding: 32, color: '#64748B' }}>
                      No se encontraron joyas con ese filtro.
                    </td>
                  </tr>
                ) : (
                  filteredProducts.map((p) => {
                    const disc = calcDiscount(p.price_bs, p.original_price_bs);
                    return (
                      <tr key={p.id} style={{ opacity: p.is_active ? 1 : 0.6 }}>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
                            {p.primaryPhoto ? (
                              <img
                                src={resolveAssetUrl(p.primaryPhoto, { width: 110 })}
                                alt=""
                                style={{
                                  width: 48,
                                  height: 48,
                                  borderRadius: 8,
                                  objectFit: 'cover',
                                  border: '1px solid #E2E8F0',
                                  background: '#FFF'
                                }}
                              />
                            ) : (
                              <div
                                style={{
                                  width: 48,
                                  height: 48,
                                  borderRadius: 8,
                                  background: '#F8FAFC',
                                  border: '1px dashed #CBD5E1',
                                  display: 'grid',
                                  placeItems: 'center',
                                  color: '#C8A45D'
                                }}
                              >
                                <Gem size={20} />
                              </div>
                            )}
                            <div>
                              <strong style={{ display: 'block', fontSize: '0.9rem' }}>
                                {p.name}
                              </strong>
                              <span style={{ fontSize: '0.75rem', color: '#64748B' }}>
                                {p.sku || 'Sin SKU'} • {p.material} • {(p.images || []).length} archivo(s)
                              </span>
                            </div>
                          </div>
                        </td>
                        <td>
                          <span className="klr-badge" style={{ background: '#F1F5F9', color: '#334155' }}>
                            {p.category?.name || 'General'}
                          </span>
                        </td>
                        <td>
                          <strong style={{ fontSize: '0.95rem' }}>{formatBs(p.price_bs)}</strong>
                          {disc.hasDiscount && (
                            <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginTop: 2 }}>
                              <span style={{ fontSize: '0.74rem', color: '#94A3B8', textDecoration: 'line-through' }}>
                                {formatBs(p.original_price_bs)}
                              </span>
                              <span className="klr-badge klr-badge-crimson">
                                -{disc.percent}%
                              </span>
                            </div>
                          )}
                        </td>
                        <td>
                          <span
                            className={`klr-badge ${
                              p.totalStock === 0
                                ? 'klr-badge-crimson'
                                : p.totalStock <= 3
                                ? 'klr-badge-gold'
                                : 'klr-badge-emerald'
                            }`}
                          >
                            {p.totalStock} und.
                          </span>
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: 6 }}>
                            <button
                              type="button"
                              className={`adm-btn adm-btn-sm ${
                                p.is_active ? 'adm-btn-success-soft' : 'adm-btn-outline'
                              }`}
                              title={p.is_active ? 'Clic para ocultar' : 'Clic para publicar'}
                              onClick={() => handleQuickToggle(p, 'is_active')}
                            >
                              {p.is_active ? <Eye size={13} /> : <EyeOff size={13} />}
                              <span>{p.is_active ? 'Visible' : 'Oculta'}</span>
                            </button>

                            <button
                              type="button"
                              className={`adm-btn adm-btn-icon ${
                                p.pinned ? 'adm-btn-gold' : 'adm-btn-outline'
                              }`}
                              title={p.pinned ? 'Destacada arriba' : 'Destacar arriba'}
                              onClick={() => handleQuickToggle(p, 'pinned')}
                            >
                              <Star size={14} fill={p.pinned ? '#141519' : 'none'} />
                            </button>
                          </div>
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                            <button
                              type="button"
                              className="adm-btn adm-btn-icon adm-btn-info-soft"
                              title="Editar joya"
                              onClick={() => openEditProduct(p, false)}
                            >
                              <Edit3 size={15} />
                            </button>
                            <button
                              type="button"
                              className="adm-btn adm-btn-icon adm-btn-outline"
                              title="Duplicar joya para crear otra parecida"
                              onClick={() => openEditProduct(p, true)}
                            >
                              <Copy size={15} />
                            </button>
                            <button
                              type="button"
                              className="adm-btn adm-btn-icon adm-btn-danger-soft"
                              title="Eliminar joya"
                              onClick={() => handleDeleteProduct(p)}
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ==================== SETS DE REGALO ==================== */}
      {subTab === 'combos' && (
        <div className="adm-card">
          <div className="adm-card-header">
            <h3 className="adm-card-title">
              <Gift size={18} color="#9A7B3B" />
              Sets y Conjuntos de Regalo ({combos.length})
            </h3>
            <button
              type="button"
              className="adm-btn adm-btn-primary"
              onClick={() => {
                setComboForm(EMPTY_COMBO);
                setErrorMsg('');
                setComboModalOpen(true);
              }}
            >
              <Plus size={16} />
              <span>Crear Set de Regalo</span>
            </button>
          </div>
          <div className="adm-card-body">
            {combos.length === 0 ? (
              <p style={{ margin: 0, color: '#64748B' }}>
                Aún no tienes sets de regalo. Crea un dúo (ej. Collar + Aretes) para subir tu ticket promedio.
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {combos.map((c) => {
                  const disc = calcDiscount(c.price_bs, c.original_price_bs);
                  return (
                    <div
                      key={c.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 14,
                        flexWrap: 'wrap',
                        padding: 14,
                        borderRadius: 12,
                        border: '1px solid #E2E8F0',
                        background: '#F8FAFC'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        {c.displayImage ? (
                          <img
                            src={resolveAssetUrl(c.displayImage, { width: 120 })}
                            alt=""
                            style={{ width: 56, height: 56, borderRadius: 10, objectFit: 'cover' }}
                          />
                        ) : (
                          <div
                            style={{
                              width: 56,
                              height: 56,
                              borderRadius: 10,
                              background: '#F7F1E3',
                              display: 'grid',
                              placeItems: 'center',
                              color: '#9A7B3B'
                            }}
                          >
                            <Gift size={22} />
                          </div>
                        )}
                        <div>
                          <strong style={{ fontSize: '0.95rem' }}>{c.name}</strong>
                          <div style={{ fontSize: '0.8rem', color: '#64748B', marginTop: 2 }}>
                            {(c.products || []).map((p) => p.name).join(' + ') || 'Sin piezas vinculadas'}
                          </div>
                          <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 4 }}>
                            <strong style={{ color: '#0F766E' }}>{formatBs(c.price_bs)}</strong>
                            {disc.hasDiscount && (
                              <span className="klr-badge klr-badge-crimson">
                                -{disc.percent}% (Ahorro {formatBs(disc.savingsBs)})
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          type="button"
                          className="adm-btn adm-btn-sm adm-btn-info-soft"
                          onClick={() => {
                            setComboForm({
                              id: c.id,
                              name: c.name,
                              slug: c.slug,
                              description: c.description || '',
                              price_bs: c.price_bs,
                              original_price_bs: c.original_price_bs || '',
                              image_url: c.image_url || '',
                              badge: c.badge || 'Set Regalo',
                              gift_box_included: c.gift_box_included !== false,
                              is_active: c.is_active !== false,
                              selectedProductIds: (c.products || []).map((p) => p.id)
                            });
                            setComboModalOpen(true);
                          }}
                        >
                          <Edit3 size={14} /> Editar
                        </button>
                        <button
                          type="button"
                          className="adm-btn adm-btn-icon adm-btn-danger-soft"
                          onClick={() => handleDeleteCombo(c)}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== CATEGORÍAS ==================== */}
      {subTab === 'categories' && (
        <div className="adm-grid-2">
          <div className="adm-card">
            <div className="adm-card-header">
              <h3 className="adm-card-title">
                <Plus size={17} color="#0F766E" />
                Nueva Categoría
              </h3>
            </div>
            <form className="adm-card-body" onSubmit={handleAddCategory}>
              <div className="klr-field" style={{ marginBottom: 12 }}>
                <label>Nombre de categoría *</label>
                <input
                  type="text"
                  className="klr-input"
                  placeholder="Ej. Tobilleras, Alianzas, Relojes..."
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  required
                />
              </div>
              <div className="klr-field" style={{ marginBottom: 14 }}>
                <label>Descripción breve</label>
                <input
                  type="text"
                  className="klr-input"
                  placeholder="Descripción corta para SEO"
                  value={catDesc}
                  onChange={(e) => setCatDesc(e.target.value)}
                />
              </div>
              <button type="submit" className="adm-btn adm-btn-primary">
                <Plus size={15} /> Crear Categoría
              </button>
            </form>
          </div>

          <div className="adm-card">
            <div className="adm-card-header">
              <h3 className="adm-card-title">
                <FolderKanban size={17} color="#9A7B3B" />
                Categorías Activas ({categories.length})
              </h3>
            </div>
            <div className="adm-card-body" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {categories.map((cat) => {
                const count = products.filter((p) => p.category_id === cat.id).length;
                return (
                  <div
                    key={cat.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '10px 12px',
                      borderRadius: 10,
                      background: '#F8FAFC',
                      border: '1px solid #E2E8F0'
                    }}
                  >
                    <div>
                      <strong>{cat.name}</strong>
                      <div style={{ fontSize: '0.76rem', color: '#64748B' }}>
                        {count} {count === 1 ? 'joya' : 'joyas'} • /{cat.slug}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="adm-btn adm-btn-icon adm-btn-danger-soft"
                      onClick={() => handleDeleteCategory(cat)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL GUIADO: CREAR / EDITAR JOYA ==================== */}
      {productModalOpen && (
        <div
          className="adm-modal-backdrop"
          onClick={() => setProductModalOpen(false)}
        >
          <form
            className="adm-modal"
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSaveProduct}
          >
            <div className="adm-modal-head">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div className="adm-kpi-icon gold" style={{ width: 38, height: 38 }}>
                  <Sparkles size={18} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.08rem' }}>
                    {prodForm.id ? 'Editar Joya' : 'Publicar Nueva Joya (Rápido con IA)'}
                  </h3>
                  <span style={{ fontSize: '0.76rem', color: '#64748B' }}>
                    Sube la foto → la IA rellena nombre y ficha → pon Precio y Cantidad → Publica
                  </span>
                </div>
              </div>
              <button
                type="button"
                className="adm-btn adm-btn-icon adm-btn-outline"
                onClick={() => setProductModalOpen(false)}
              >
                <X size={18} />
              </button>
            </div>

            <div className="adm-modal-body">
              {errorMsg && (
                <div className="adm-alert adm-alert-danger" style={{ margin: 0 }}>
                  <AlertCircle size={18} />
                  <span>{errorMsg}</span>
                </div>
              )}

              {aiSuccessMsg && (
                <div className="adm-alert adm-alert-success" style={{ margin: 0 }}>
                  <Sparkles size={18} />
                  <span>{aiSuccessMsg}</span>
                </div>
              )}

              {/* PASO 1: FOTO PRIMERO + AUTOCOMPLETADO CON IA */}
              <div className="adm-section-box adm-section-ai">
                <div
                  className="adm-section-box-title"
                  style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    <UploadCloud size={16} color="#2563EB" />
                    1. Foto de la Joya y Autocompletado con IA
                  </span>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <label
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                        fontSize: '0.75rem',
                        fontWeight: 600,
                        color: '#475569',
                        cursor: 'pointer'
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={autoAiOnUpload}
                        onChange={(e) => {
                          const next = e.target.checked;
                          setAutoAiOnUpload(next);
                          setAutoAiOnUploadPref(next);
                        }}
                        style={{ accentColor: '#153E75' }}
                      />
                      Auto-llenar al subir
                    </label>
                    <button
                      type="button"
                      className="adm-btn adm-btn-sm adm-btn-outline"
                      onClick={() => {
                        setAiKeyDraft(getLocalGeminiApiKey());
                        setAiSetupOpen((v) => !v);
                      }}
                    >
                      <KeyRound size={13} />
                      <span>{getLocalGeminiApiKey() ? 'IA Activa' : 'Configurar IA'}</span>
                    </button>
                  </div>
                </div>

                {/* Panel desplegable de configuración rápida de Gemini */}
                {aiSetupOpen && (
                  <div className="adm-ai-setup-box">
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 8,
                        flexWrap: 'wrap',
                        marginBottom: 8
                      }}
                    >
                      <strong style={{ fontSize: '0.84rem', color: '#0B1F3A' }}>
                        ⚡ Conecta Gemini Vision gratis en 30 segundos
                      </strong>
                      <a
                        href="https://aistudio.google.com/apikey"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="adm-btn adm-btn-sm adm-btn-info-soft"
                      >
                        <ExternalLink size={12} /> Obtener API Key gratis
                      </a>
                    </div>
                    <p style={{ margin: '0 0 10px', fontSize: '0.78rem', color: '#475569' }}>
                      Pega tu clave de Google AI Studio abajo: se guarda <strong>solo en este navegador</strong> (nunca se sube a la base pública) y podrás autocompletar joyas al instante. Si ya desplegaste la Edge Function <code>analyze-jewelry</code> en Supabase, deja este campo vacío.
                    </p>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <input
                        type="password"
                        className="klr-input"
                        style={{ flex: '1 1 240px', height: 36 }}
                        placeholder="AQ... o AIzaSy..."
                        value={aiKeyDraft}
                        onChange={(e) => setAiKeyDraft(e.target.value)}
                      />
                      <button
                        type="button"
                        className="adm-btn adm-btn-sm adm-btn-primary"
                        disabled={aiKeyTesting}
                        onClick={handleSaveInlineAiKey}
                      >
                        {aiKeyTesting ? (
                          <>
                            <Loader2 size={14} className="spin" /> Probando...
                          </>
                        ) : (
                          <>
                            <CheckCircle2 size={14} /> Guardar y Probar
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                )}

                <label
                  className={`adm-dropzone ${dragOver ? 'is-dragover' : ''}`}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOver(true);
                  }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragOver(false);
                    handleUploadProductMedia(e.dataTransfer.files);
                  }}
                >
                  <UploadCloud size={28} color="#9A7B3B" />
                  <strong style={{ fontSize: '0.92rem' }}>
                    Arrastra la foto de tu joya aquí, o toca para elegir / tomar foto
                  </strong>
                  <span style={{ fontSize: '0.77rem', color: '#64748B' }}>
                    JPG, PNG, WEBP o Video corto MP4 (sube a Cloudinary automáticamente)
                  </span>
                  {uploadingPct > 0 && (
                    <>
                      <div className="adm-upload-bar">
                        <div
                          className="adm-upload-fill"
                          style={{ width: `${uploadingPct}%` }}
                        />
                      </div>
                      <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#059669' }}>
                        Subiendo a Cloudinary... {uploadingPct}%
                      </span>
                    </>
                  )}
                  <input
                    type="file"
                    accept="image/*,video/mp4,video/webm,video/quicktime"
                    multiple
                    hidden
                    onChange={(e) => {
                      handleUploadProductMedia(e.target.files);
                      e.target.value = '';
                    }}
                  />
                </label>

                {prodForm.media.length > 0 && (
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fill, minmax(112px, 1fr))',
                      gap: 10,
                      marginTop: 12
                    }}
                  >
                    {prodForm.media.map((m, idx) => {
                      const isVid = Boolean(m.is_video || isVideoUrl(m.url));
                      const thumb = isVid
                        ? getVideoPosterUrl(m.url, { width: 240 })
                        : resolveAssetUrl(m.url, { width: 240 });
                      return (
                        <div
                          key={`${m.url}-${idx}`}
                          style={{
                            border: '1px solid #E2E8F0',
                            borderRadius: 10,
                            overflow: 'hidden',
                            background: '#FFF'
                          }}
                        >
                          <div style={{ position: 'relative', aspectRatio: '1/1' }}>
                            {thumb ? (
                              <img
                                src={thumb}
                                alt=""
                                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                              />
                            ) : (
                              <div className="klr-card-placeholder">
                                <Gem size={20} />
                              </div>
                            )}
                            {isVid && (
                              <span
                                className="klr-badge"
                                style={{
                                  position: 'absolute',
                                  top: 6,
                                  left: 6,
                                  background: 'rgba(15,23,42,0.85)',
                                  color: '#FFF'
                                }}
                              >
                                <Play size={10} /> Video
                              </span>
                            )}
                            {idx === 0 && !isVid && (
                              <span
                                className="klr-badge klr-badge-gold"
                                style={{ position: 'absolute', top: 6, right: 6 }}
                              >
                                Portada
                              </span>
                            )}
                          </div>
                          <div
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              padding: 5,
                              background: '#F8FAFC'
                            }}
                          >
                            <button
                              type="button"
                              title="Poner como portada"
                              onClick={() => setAsCoverMedia(idx)}
                              style={{ border: 'none', background: 'none', padding: 3 }}
                            >
                              <Star size={14} color={idx === 0 ? '#C8A45D' : '#64748B'} />
                            </button>
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => moveMedia(idx, -1)}
                              style={{ border: 'none', background: 'none', padding: 3 }}
                            >
                              <ArrowUp size={14} />
                            </button>
                            <button
                              type="button"
                              disabled={idx === prodForm.media.length - 1}
                              onClick={() => moveMedia(idx, 1)}
                              style={{ border: 'none', background: 'none', padding: 3 }}
                            >
                              <ArrowDown size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={() => removeMediaItem(idx)}
                              style={{ border: 'none', background: 'none', padding: 3, color: '#BE123C' }}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Barra mágica de IA */}
                <div className="adm-ai-bar">
                  <div className="adm-ai-bar-actions">
                    <button
                      type="button"
                      className="adm-btn adm-btn-ai"
                      disabled={
                        aiLoading ||
                        (!lastImageFileRef.current && prodForm.media.length === 0)
                      }
                      onClick={() => handleAnalyzeWithAi()}
                    >
                      {aiLoading ? (
                        <>
                          <Loader2 size={16} className="spin" />
                          <span>Analizando foto con IA...</span>
                        </>
                      ) : (
                        <>
                          <Sparkles size={16} />
                          <span>
                            {prodForm.name.trim()
                              ? 'Regenerar ficha con IA'
                              : 'Llenar nombre y ficha con IA'}
                          </span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      className="adm-btn adm-btn-outline"
                      onClick={handleApplyQuickTemplate}
                      title="Genera nombre y ficha sin usar API externa según la categoría"
                    >
                      <Wand2 size={15} />
                      <span>Plantilla rápida</span>
                    </button>
                  </div>

                  <input
                    type="text"
                    className="klr-input adm-ai-hint-input"
                    placeholder="Pista opcional para la IA (ej: es enchapado oro 18k, cadena de 45cm, regalo pareja...)"
                    value={aiHint}
                    onChange={(e) => setAiHint(e.target.value)}
                  />
                </div>
              </div>

              {/* PASO 2: LO ESENCIAL (PRECIO, CANTIDAD, NOMBRE Y CATEGORÍA) */}
              <div className="adm-section-box">
                <h4 className="adm-section-box-title">
                  <Calculator size={16} color="#059669" />
                  2. Datos Esenciales (Precio, Cantidad y Nombre)
                </h4>

                <div className="klr-form-grid">
                  <div className="klr-field">
                    <label>Precio de Venta (Bs.) *</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      className="klr-input"
                      placeholder="Ej. 185"
                      value={prodForm.price_bs}
                      onChange={(e) =>
                        setProdForm({ ...prodForm, price_bs: e.target.value })
                      }
                      required
                    />
                  </div>

                  <div className="klr-field">
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 6
                      }}
                    >
                      <label style={{ margin: 0 }}>
                        Cantidad / Stock {mainBranch ? `(${mainBranch.name})` : ''} *
                      </label>
                      {branches.length > 1 && (
                        <button
                          type="button"
                          className="adm-link-btn"
                          onClick={() => setShowBranchStock((v) => !v)}
                        >
                          {showBranchStock
                            ? 'Ocultar ciudades'
                            : `Repartir (${totalFormStock} total)`}
                        </button>
                      )}
                    </div>

                    {mainBranch ? (
                      <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                        <button
                          type="button"
                          className="adm-stepper-btn"
                          style={{ height: 40, width: 38 }}
                          onClick={() => {
                            const cur = Math.max(
                              0,
                              parseInt(prodForm.stock_by_branch?.[mainBranch.id], 10) || 0
                            );
                            setProdForm((prev) => ({
                              ...prev,
                              stock_by_branch: {
                                ...prev.stock_by_branch,
                                [mainBranch.id]: String(Math.max(0, cur - 1))
                              }
                            }));
                          }}
                        >
                          −
                        </button>
                        <input
                          type="number"
                          min="0"
                          step="1"
                          className="klr-input"
                          style={{ textAlign: 'center', fontWeight: 700 }}
                          value={prodForm.stock_by_branch?.[mainBranch.id] ?? '5'}
                          onChange={(e) =>
                            setProdForm((prev) => ({
                              ...prev,
                              stock_by_branch: {
                                ...prev.stock_by_branch,
                                [mainBranch.id]: e.target.value
                              }
                            }))
                          }
                          required
                        />
                        <button
                          type="button"
                          className="adm-stepper-btn"
                          style={{ height: 40, width: 38 }}
                          onClick={() => {
                            const cur = Math.max(
                              0,
                              parseInt(prodForm.stock_by_branch?.[mainBranch.id], 10) || 0
                            );
                            setProdForm((prev) => ({
                              ...prev,
                              stock_by_branch: {
                                ...prev.stock_by_branch,
                                [mainBranch.id]: String(cur + 1)
                              }
                            }));
                          }}
                        >
                          +
                        </button>
                      </div>
                    ) : (
                      <div style={{ fontSize: '0.8rem', color: '#64748B', paddingTop: 8 }}>
                        Crea una sucursal en "Sucursales &amp; Stock" para llevar inventario.
                      </div>
                    )}
                  </div>

                  {showBranchStock && branches.length > 1 && (
                    <div className="klr-field full">
                      <div className="adm-branch-stock-grid">
                        {branches.map((b) => (
                          <div key={b.id} className="adm-branch-stock-item">
                            <span style={{ fontSize: '0.76rem', fontWeight: 600, color: '#334155' }}>
                              <Package size={12} style={{ verticalAlign: '-2px', marginRight: 4 }} />
                              {b.name}
                            </span>
                            <input
                              type="number"
                              min="0"
                              step="1"
                              className="klr-input"
                              style={{ height: 34, textAlign: 'center' }}
                              value={prodForm.stock_by_branch?.[b.id] ?? '0'}
                              onChange={(e) =>
                                setProdForm((prev) => ({
                                  ...prev,
                                  stock_by_branch: {
                                    ...prev.stock_by_branch,
                                    [b.id]: e.target.value
                                  }
                                }))
                              }
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="klr-field">
                    <label>Nombre de la joya * (lo genera la IA)</label>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <input
                        type="text"
                        className="klr-input"
                        placeholder="Sube una foto para generarlo automáticamente..."
                        value={prodForm.name}
                        onChange={(e) =>
                          setProdForm({ ...prodForm, name: e.target.value })
                        }
                        required
                      />
                      {(lastImageFileRef.current || prodForm.media.length > 0) && (
                        <button
                          type="button"
                          className="adm-btn adm-btn-icon adm-btn-outline"
                          style={{ height: 40, width: 40, flexShrink: 0 }}
                          disabled={aiLoading}
                          title="Pedir otro nombre a la IA"
                          onClick={() => handleAnalyzeWithAi()}
                        >
                          <RefreshCw size={15} className={aiLoading ? 'spin' : ''} />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="klr-field">
                    <label>Categoría</label>
                    <select
                      className="klr-select"
                      value={prodForm.category_id}
                      onChange={(e) =>
                        setProdForm({ ...prodForm, category_id: e.target.value })
                      }
                    >
                      <option value="">Selecciona categoría...</option>
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="klr-field">
                    <label>Precio Anterior Tachado (opcional)</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      className="klr-input"
                      placeholder="Ej. 230 (muestra % descuento)"
                      value={prodForm.original_price_bs}
                      onChange={(e) =>
                        setProdForm({
                          ...prodForm,
                          original_price_bs: e.target.value
                        })
                      }
                    />
                  </div>

                  <div className="klr-field">
                    <label>Tu Costo Interno (opcional)</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      className="klr-input"
                      placeholder="Ej. 90 (solo lo ves tú)"
                      value={prodForm.cost_price_bs}
                      onChange={(e) =>
                        setProdForm({ ...prodForm, cost_price_bs: e.target.value })
                      }
                    />
                  </div>
                </div>

                {(priceStats.hasDiscount || priceStats.hasProfit) && (
                  <div className="adm-calc-strip" style={{ marginTop: 10 }}>
                    {priceStats.hasDiscount && (
                      <span>
                        🏷️ Badge automático: <strong>-{priceStats.percent}%</strong>{' '}
                        (Cliente ahorra <strong>{formatBs(priceStats.savingsBs)}</strong>)
                      </span>
                    )}
                    {priceStats.hasProfit && (
                      <span>
                        💰 Tu ganancia estimada:{' '}
                        <strong>
                          {formatBs(priceStats.profit)} ({priceStats.margin}%)
                        </strong>
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* PASO 3: FICHA COMPLETA DE JOYERÍA (COLAPSABLE CON RESUMEN) */}
              <div className="adm-section-box" style={{ padding: 0, overflow: 'hidden' }}>
                <button
                  type="button"
                  className="adm-accordion-trigger"
                  onClick={() => setShowAdvancedDetails((v) => !v)}
                >
                  <div style={{ textAlign: 'left', minWidth: 0 }}>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        fontWeight: 700,
                        fontSize: '0.9rem',
                        color: '#0F172A'
                      }}
                    >
                      <Tag size={15} color="#9A7B3B" />
                      <span>
                        3. Ficha Completa, Tallas y Descripción{' '}
                        <span style={{ fontWeight: 500, color: '#64748B', fontSize: '0.8rem' }}>
                          (Opcional — ya prellenada)
                        </span>
                      </span>
                    </div>
                    <div className="adm-summary-pills">
                      <span>{prodForm.material || 'Plata Ley 925'}</span>
                      {prodForm.size_options_text && (
                        <span>Tallas: {prodForm.size_options_text}</span>
                      )}
                      {prodForm.sku && <span>SKU: {prodForm.sku}</span>}
                      {prodForm.gift_box_included && <span>🎁 Estuche incluido</span>}
                    </div>
                  </div>
                  <span className="adm-btn adm-btn-sm adm-btn-outline" style={{ flexShrink: 0 }}>
                    {showAdvancedDetails ? (
                      <>
                        Ocultar <ChevronUp size={14} />
                      </>
                    ) : (
                      <>
                        Ver / editar <ChevronDown size={14} />
                      </>
                    )}
                  </span>
                </button>

                {showAdvancedDetails && (
                  <div style={{ padding: '16px', borderTop: '1px solid #F1F5F9' }}>
                    <div className="klr-form-grid">
                      <div className="klr-field">
                        <label>Código SKU (se genera solo si lo dejas vacío)</label>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <input
                            type="text"
                            className="klr-input"
                            placeholder="KLR-AN-001"
                            value={prodForm.sku}
                            onChange={(e) =>
                              setProdForm({ ...prodForm, sku: e.target.value })
                            }
                          />
                          <button
                            type="button"
                            className="adm-btn adm-btn-outline"
                            onClick={generateSmartSku}
                            title="Generar SKU automáticamente"
                          >
                            <Wand2 size={14} /> Auto
                          </button>
                        </div>
                      </div>

                      <div className="klr-field">
                        <label>Frase corta atractiva (Tagline)</label>
                        <input
                          type="text"
                          className="klr-input"
                          placeholder="Ej. Brillo atemporal con estuche listo para regalar"
                          value={prodForm.tagline}
                          onChange={(e) =>
                            setProdForm({ ...prodForm, tagline: e.target.value })
                          }
                        />
                      </div>

                      <div className="klr-field">
                        <label>Material</label>
                        <input
                          type="text"
                          className="klr-input"
                          value={prodForm.material}
                          onChange={(e) =>
                            setProdForm({ ...prodForm, material: e.target.value })
                          }
                        />
                        <div className="adm-chips-row">
                          {MATERIAL_PRESETS.map((m) => (
                            <button
                              key={m}
                              type="button"
                              className="adm-chip"
                              onClick={() => setProdForm({ ...prodForm, material: m })}
                            >
                              {m}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="klr-field">
                        <label>Tallas / Largos disponibles (separados por coma)</label>
                        <input
                          type="text"
                          className="klr-input"
                          placeholder="Ej. Talla 6, Talla 7, Talla 8"
                          value={prodForm.size_options_text}
                          onChange={(e) =>
                            setProdForm({
                              ...prodForm,
                              size_options_text: e.target.value
                            })
                          }
                        />
                        <div className="adm-chips-row">
                          {SIZE_PRESETS.map((s) => (
                            <button
                              key={s.label}
                              type="button"
                              className="adm-chip"
                              onClick={() =>
                                setProdForm({ ...prodForm, size_options_text: s.value })
                              }
                            >
                              {s.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="klr-field">
                        <label>Piedra o Acabado</label>
                        <input
                          type="text"
                          className="klr-input"
                          placeholder="Ej. Zirconia cúbica AAA / Baño rodio"
                          value={prodForm.stone_or_finish}
                          onChange={(e) =>
                            setProdForm({
                              ...prodForm,
                              stone_or_finish: e.target.value
                            })
                          }
                        />
                        <div className="adm-chips-row">
                          {FINISH_PRESETS.map((f) => (
                            <button
                              key={f}
                              type="button"
                              className="adm-chip"
                              onClick={() =>
                                setProdForm({ ...prodForm, stone_or_finish: f })
                              }
                            >
                              {f}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="klr-field">
                        <label>Peso aproximado</label>
                        <input
                          type="text"
                          className="klr-input"
                          placeholder="Ej. 3.2 g"
                          value={prodForm.weight_grams}
                          onChange={(e) =>
                            setProdForm({ ...prodForm, weight_grams: e.target.value })
                          }
                        />
                      </div>

                      <div className="klr-field full">
                        <label>Descripción de la pieza</label>
                        <textarea
                          className="klr-textarea"
                          rows={2}
                          placeholder="Describe el brillo, estilo y ocasión ideal para esta joya..."
                          value={prodForm.description}
                          onChange={(e) =>
                            setProdForm({ ...prodForm, description: e.target.value })
                          }
                        />
                      </div>

                      <div className="klr-field">
                        <label>Beneficios clave (1 por línea)</label>
                        <textarea
                          className="klr-textarea"
                          rows={3}
                          value={prodForm.highlights_text}
                          onChange={(e) =>
                            setProdForm({
                              ...prodForm,
                              highlights_text: e.target.value
                            })
                          }
                        />
                      </div>

                      <div className="klr-field">
                        <label>Cuidados de tu Plata 925</label>
                        <textarea
                          className="klr-textarea"
                          rows={3}
                          value={prodForm.care_instructions}
                          onChange={(e) =>
                            setProdForm({
                              ...prodForm,
                              care_instructions: e.target.value
                            })
                          }
                        />
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 12 }}>
                      <label className="adm-toggle-label">
                        <input
                          type="checkbox"
                          checked={prodForm.gift_box_included}
                          onChange={(e) =>
                            setProdForm({
                              ...prodForm,
                              gift_box_included: e.target.checked
                            })
                          }
                        />
                        🎁 Incluye estuche de regalo
                      </label>
                      <label className="adm-toggle-label">
                        <input
                          type="checkbox"
                          checked={prodForm.pinned}
                          onChange={(e) =>
                            setProdForm({ ...prodForm, pinned: e.target.checked })
                          }
                        />
                        ⭐ Destacar al inicio
                      </label>
                      <label className="adm-toggle-label">
                        <input
                          type="checkbox"
                          checked={prodForm.is_active}
                          onChange={(e) =>
                            setProdForm({ ...prodForm, is_active: e.target.checked })
                          }
                        />
                        👁️ Visible en tienda
                      </label>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="adm-modal-foot">
              <button
                type="button"
                className="adm-btn adm-btn-outline"
                onClick={() => setProductModalOpen(false)}
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="adm-btn adm-btn-primary"
                disabled={saving}
              >
                <CheckCircle2 size={16} />
                <span>
                  {saving
                    ? 'Guardando...'
                    : prodForm.id
                    ? 'Guardar Cambios'
                    : 'Publicar Joya'}
                </span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== MODAL: CREAR / EDITAR SET DE REGALO ==================== */}
      {comboModalOpen && (
        <div
          className="adm-modal-backdrop"
          onClick={() => setComboModalOpen(false)}
        >
          <form
            className="adm-modal"
            style={{ maxWidth: 720 }}
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSaveCombo}
          >
            <div className="adm-modal-head">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div className="adm-kpi-icon gold" style={{ width: 38, height: 38 }}>
                  <Gift size={18} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.08rem' }}>
                    {comboForm.id ? 'Editar Set de Regalo' : 'Nuevo Set de Regalo'}
                  </h3>
                  <span style={{ fontSize: '0.76rem', color: '#64748B' }}>
                    Combina joyas y aplica un precio especial de conjunto
                  </span>
                </div>
              </div>
              <button
                type="button"
                className="adm-btn adm-btn-icon adm-btn-outline"
                onClick={() => setComboModalOpen(false)}
              >
                <X size={18} />
              </button>
            </div>

            <div className="adm-modal-body">
              <div className="klr-form-grid">
                <div className="klr-field full">
                  <label>Nombre del Set *</label>
                  <input
                    type="text"
                    className="klr-input"
                    placeholder="Ej. Set Regalo Esencia: Cadena + Argollas"
                    value={comboForm.name}
                    onChange={(e) =>
                      setComboForm({ ...comboForm, name: e.target.value })
                    }
                    required
                  />
                </div>

                <div className="klr-field full">
                  <label>1. Selecciona las joyas que incluye este Set</label>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    {products.map((p) => {
                      const checked = comboForm.selectedProductIds.includes(p.id);
                      return (
                        <label
                          key={p.id}
                          className="adm-toggle-label"
                          style={{
                            background: checked ? '#F7F1E3' : '#F8FAFC',
                            borderColor: checked ? '#C8A45D' : '#E2E8F0'
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setComboForm((prev) => ({
                                ...prev,
                                selectedProductIds: checked
                                  ? prev.selectedProductIds.filter((id) => id !== p.id)
                                  : [...prev.selectedProductIds, p.id]
                              }))
                            }
                          />
                          <span>
                            {p.name} ({formatBs(p.price_bs)})
                          </span>
                        </label>
                      );
                    })}
                  </div>
                  {suggestedComboRegularPrice > 0 && (
                    <div style={{ marginTop: 8, display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span style={{ fontSize: '0.82rem', color: '#0F766E' }}>
                        Suma real de las piezas:{' '}
                        <strong>{formatBs(suggestedComboRegularPrice)}</strong>
                      </span>
                      <button
                        type="button"
                        className="adm-chip"
                        onClick={() =>
                          setComboForm((prev) => ({
                            ...prev,
                            original_price_bs: String(suggestedComboRegularPrice),
                            price_bs: String(Math.round(suggestedComboRegularPrice * 0.9))
                          }))
                        }
                      >
                        <Wand2 size={12} /> Aplicar 10% dto. automático
                      </button>
                    </div>
                  )}
                </div>

                <div className="klr-field">
                  <label>Precio Oferta del Set (Bs.) *</label>
                  <input
                    type="number"
                    step="0.01"
                    className="klr-input"
                    value={comboForm.price_bs}
                    onChange={(e) =>
                      setComboForm({ ...comboForm, price_bs: e.target.value })
                    }
                    required
                  />
                </div>
                <div className="klr-field">
                  <label>Precio regular sumado (Bs.)</label>
                  <input
                    type="number"
                    step="0.01"
                    className="klr-input"
                    value={comboForm.original_price_bs}
                    onChange={(e) =>
                      setComboForm({
                        ...comboForm,
                        original_price_bs: e.target.value
                      })
                    }
                  />
                </div>

                <div className="klr-field full">
                  <label>Foto de portada del Set (Cloudinary)</label>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <input
                      type="url"
                      className="klr-input"
                      placeholder="Sube una foto o deja vacío para usar la foto de la 1ra joya"
                      value={comboForm.image_url}
                      onChange={(e) =>
                        setComboForm({ ...comboForm, image_url: e.target.value })
                      }
                    />
                    <label className="adm-btn adm-btn-outline" style={{ cursor: 'pointer' }}>
                      <UploadCloud size={15} />
                      <span>{uploadingPct ? `${uploadingPct}%` : 'Subir'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        hidden
                        onChange={(e) => handleUploadComboImage(e.target.files?.[0])}
                      />
                    </label>
                  </div>
                </div>

                <div className="klr-field full">
                  <label>Descripción</label>
                  <textarea
                    className="klr-textarea"
                    rows={2}
                    value={comboForm.description}
                    onChange={(e) =>
                      setComboForm({ ...comboForm, description: e.target.value })
                    }
                  />
                </div>
              </div>
            </div>

            <div className="adm-modal-foot">
              <button
                type="button"
                className="adm-btn adm-btn-outline"
                onClick={() => setComboModalOpen(false)}
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="adm-btn adm-btn-primary"
                disabled={saving}
              >
                <CheckCircle2 size={16} />
                <span>{saving ? 'Guardando...' : 'Guardar Set'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

import { isVideoUrl, getVideoPosterUrl } from './cloudinary';

export function formatBs(amount) {
  const num = Number(amount || 0);
  if (Number.isNaN(num)) return 'Bs. 0';
  const hasDecimals = Math.abs(num % 1) > 0.001;
  return `Bs. ${num.toLocaleString('es-BO', {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: hasDecimals ? 2 : 0
  })}`;
}

export function calcDiscount(priceBs, originalPriceBs) {
  const price = Number(priceBs || 0);
  const original = Number(originalPriceBs || 0);
  if (!original || original <= price || price <= 0) {
    return { hasDiscount: false, percent: 0, savingsBs: 0 };
  }
  const savingsBs = original - price;
  const percent = Math.round((savingsBs / original) * 100);
  return {
    hasDiscount: percent > 0,
    percent,
    savingsBs
  };
}

export function slugify(text) {
  return String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

export function generateOrderCode() {
  const now = new Date();
  const yy = String(now.getFullYear()).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `KLR-${yy}${mm}${dd}-${rand}`;
}

/**
 * Ordena los medios de la joya poniendo los videos cortos primero (para lucir el brillo real)
 * y respetando el orden "position" dentro de cada grupo.
 */
export function sortProductMediaVideoFirst(images = []) {
  if (!Array.isArray(images)) return [];
  return [...images].sort((a, b) => {
    const aVid = Boolean(a?.is_video || isVideoUrl(a?.url));
    const bVid = Boolean(b?.is_video || isVideoUrl(b?.url));
    if (aVid !== bVid) return aVid ? -1 : 1;
    return (a?.position ?? 0) - (b?.position ?? 0);
  });
}

/**
 * Obtiene la foto de portada principal (imagen estática para ProductCard).
 * Si el producto solo tiene video, genera su póster JPG real desde Cloudinary.
 */
export function getPrimaryPhotoUrl(images = []) {
  if (!Array.isArray(images) || images.length === 0) return '';
  const sorted = [...images].sort((a, b) => (a?.position ?? 0) - (b?.position ?? 0));
  const photo = sorted.find((img) => img?.url && !img.is_video && !isVideoUrl(img.url));
  if (photo?.url) return photo.url;
  const firstVideo = sorted.find((img) => img?.url);
  if (firstVideo?.url) {
    return getVideoPosterUrl(firstVideo.url, { width: 600 });
  }
  return '';
}

export function formatWeight(weight) {
  if (weight === null || weight === undefined || weight === '') return '';
  const str = String(weight).trim();
  if (!str) return '';
  return /g|gr/i.test(str) ? str : `${str} g`;
}

export function buildWhatsAppOrderUrl({
  phone,
  orderCode,
  items,
  subtotalBs,
  shippingBs,
  totalBs,
  branchName,
  freeShipping
}) {
  const cleanPhone = String(phone || '59170000000').replace(/[^\d]/g, '');
  const lines = [
    `Hola *Kaldirev Joyas* ✨, quiero confirmar mi pedido:`,
    `*Pedido:* ${orderCode}`,
    `*Ciudad / Sucursal:* ${branchName || 'Santa Cruz'}`,
    ``,
    `*Detalle de Joyas:*`
  ];

  items.forEach((item, idx) => {
    const sizeText = item.selectedSize ? ` (${item.selectedSize})` : '';
    const typeTag = item.type === 'combo' ? ' [Set Regalo]' : '';
    const lineTotal = Number(item.price_bs || 0) * Number(item.quantity || 1);
    lines.push(
      `${idx + 1}. ${item.name}${typeTag}${sizeText} x${item.quantity} — ${formatBs(lineTotal)}`
    );
  });

  lines.push(``);
  lines.push(`Subtotal: ${formatBs(subtotalBs)}`);
  lines.push(
    `Envío (${branchName || 'Santa Cruz'}): ${freeShipping ? 'GRATIS 🎉' : formatBs(shippingBs)}`
  );
  lines.push(`*Total a pagar: ${formatBs(totalBs)}*`);
  lines.push(``);
  lines.push(`Pago preferido: Al recibir / QR Simple.`);
  lines.push(`Quedo atento(a) para coordinar mi ubicación de entrega / Yango o envío.`);

  const text = encodeURIComponent(lines.join('\n'));
  return `https://wa.me/${cleanPhone}?text=${text}`;
}

export function buildWhatsAppDirectProductUrl({
  phone,
  productName,
  sku,
  material,
  selectedSize,
  quantity = 1,
  unitPriceBs,
  branchName
}) {
  const cleanPhone = String(phone || '59170000000').replace(/[^\d]/g, '');
  const totalBs = Number(unitPriceBs || 0) * Number(quantity || 1);
  const lines = [
    `Hola *Kaldirev Joyas* ✨, me interesa esta joya:`,
    ``,
    `*Joya:* ${productName}`,
    sku ? `*Código:* ${sku}` : null,
    material ? `*Material:* ${material}` : null,
    selectedSize ? `*Talla / Medida:* ${selectedSize}` : null,
    `*Cantidad:* ${quantity}`,
    `*Precio:* ${formatBs(totalBs)}${quantity > 1 ? ` (${formatBs(unitPriceBs)} c/u)` : ''}`,
    `*Ciudad:* ${branchName || 'Santa Cruz'}`,
    ``,
    `¿Me confirman disponibilidad para coordinar mi entrega o pago al recibir / QR?`
  ].filter((line) => line !== null);

  const text = encodeURIComponent(lines.join('\n'));
  return `https://wa.me/${cleanPhone}?text=${text}`;
}

export const ORDER_STATUS_META = {
  pendiente: { label: 'Pendiente', color: '#B45309', bg: '#FEF3C7' },
  confirmado: { label: 'Confirmado', color: '#1D4ED8', bg: '#DBEAFE' },
  en_camino: { label: 'En camino', color: '#0F766E', bg: '#CCFBF1' },
  entregado: { label: 'Entregado', color: '#047857', bg: '#D1FAE5' },
  cancelado: { label: 'Cancelado', color: '#BE123C', bg: '#FFE4E6' }
};

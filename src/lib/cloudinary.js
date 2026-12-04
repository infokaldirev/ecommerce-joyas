export const CLOUDINARY_CLOUD_NAME =
  import.meta.env.VITE_CLOUDINARY_CLOUD_NAME || 'hsfhcaic';
export const CLOUDINARY_UPLOAD_PRESET =
  import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET || 'ecommerce';
export const CLOUDINARY_FOLDER =
  import.meta.env.VITE_CLOUDINARY_FOLDER || 'tienda';

const VIDEO_EXT_RE = /\.(mp4|webm|mov|m4v|ogg)(\?.*)?$/i;

export function isVideoUrl(url) {
  if (!url || typeof url !== 'string') return false;
  return url.includes('/video/upload/') || VIDEO_EXT_RE.test(url);
}

export function isCloudinaryUrl(url) {
  if (!url || typeof url !== 'string') return false;
  return url.includes('res.cloudinary.com/');
}

/**
 * Optimiza imágenes de Cloudinary dinámicamente (c_limit,f_auto,q_auto,...)
 * sin alterar nunca las URLs de video (/video/upload/).
 */
export function resolveAssetUrl(url, options = {}) {
  if (!url || typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed) return '';

  // Nunca modificar URLs de video
  if (isVideoUrl(trimmed)) {
    return trimmed;
  }

  // Solo transformar URLs de imágenes en Cloudinary
  if (!isCloudinaryUrl(trimmed) || !trimmed.includes('/image/upload/')) {
    return trimmed;
  }

  const {
    width = 800,
    quality = 'auto:good',
    crop = 'limit',
    format = 'auto'
  } = options;

  const marker = '/image/upload/';
  const idx = trimmed.indexOf(marker);
  if (idx === -1) return trimmed;

  const prefix = trimmed.slice(0, idx + marker.length);
  let remainder = trimmed.slice(idx + marker.length);

  // Si ya trae transformaciones previas antes de /v12345/ o del folder, limpiamos las nuestras duplicadas
  const firstSlash = remainder.indexOf('/');
  if (firstSlash > 0) {
    const firstSegment = remainder.slice(0, firstSlash);
    if (
      firstSegment.includes('f_auto') ||
      firstSegment.includes('q_auto') ||
      firstSegment.includes('c_limit') ||
      firstSegment.includes('w_')
    ) {
      remainder = remainder.slice(firstSlash + 1);
    }
  }

  const transforms = [`c_${crop}`, `f_${format}`, `q_${quality}`];
  if (width) {
    transforms.push(`w_${width}`);
  }

  return `${prefix}${transforms.join(',')}/${remainder}`;
}

/**
 * Genera un póster JPG real desde Cloudinary para videos cortos de joyas.
 */
export function getVideoPosterUrl(videoUrl, { width = 900 } = {}) {
  if (!videoUrl || typeof videoUrl !== 'string') return '';
  const trimmed = videoUrl.trim();
  if (!isCloudinaryUrl(trimmed) || !trimmed.includes('/video/upload/')) {
    return '';
  }

  const marker = '/video/upload/';
  const idx = trimmed.indexOf(marker);
  if (idx === -1) return '';

  const prefix = trimmed.slice(0, idx + marker.length);
  let remainder = trimmed.slice(idx + marker.length);

  // Quitar extensión de video y reemplazarla por .jpg
  const queryIdx = remainder.indexOf('?');
  const pathPart = queryIdx >= 0 ? remainder.slice(0, queryIdx) : remainder;
  const jpgPath = pathPart.replace(/\.(mp4|webm|mov|m4v|ogg)$/i, '.jpg');
  const finalPath = jpgPath.endsWith('.jpg') ? jpgPath : `${jpgPath}.jpg`;

  return `${prefix}so_0,c_limit,f_jpg,q_auto:good,w_${width}/${finalPath}`;
}

/**
 * Sube una imagen o video directamente a Cloudinary usando el preset configurado.
 */
export function uploadToCloudinary(file, { subfolder = '', onProgress } = {}) {
  return new Promise((resolve, reject) => {
    if (!file) {
      reject(new Error('No se seleccionó ningún archivo.'));
      return;
    }

    const isVideo = file.type.startsWith('video/') || VIDEO_EXT_RE.test(file.name);
    const resourceType = isVideo ? 'video' : 'image';
    const endpoint = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/${resourceType}/upload`;

    const folder = subfolder
      ? `${CLOUDINARY_FOLDER}/${subfolder}`.replace(/\/+/g, '/')
      : CLOUDINARY_FOLDER;

    const formData = new FormData();
    formData.append('file', file);
    formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);
    formData.append('folder', folder);

    const xhr = new XMLHttpRequest();
    xhr.open('POST', endpoint, true);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && typeof onProgress === 'function') {
        const pct = Math.round((event.loaded / event.total) * 100);
        onProgress(pct);
      }
    };

    xhr.onload = () => {
      try {
        const data = JSON.parse(xhr.responseText || '{}');
        if (xhr.status >= 200 && xhr.status < 300 && data.secure_url) {
          resolve({
            url: data.secure_url,
            publicId: data.public_id,
            resourceType: data.resource_type || resourceType,
            isVideo: (data.resource_type || resourceType) === 'video',
            width: data.width,
            height: data.height
          });
        } else {
          reject(
            new Error(
              data?.error?.message ||
                `Error al subir a Cloudinary (HTTP ${xhr.status})`
            )
          );
        }
      } catch (err) {
        reject(new Error(`Respuesta inválida de Cloudinary: ${err.message}`));
      }
    };

    xhr.onerror = () => {
      reject(new Error('Error de red al conectar con Cloudinary.'));
    };

    xhr.send(formData);
  });
}

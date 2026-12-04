export const MAX_BYTES = 25 * 1024 ** 2;
export const MAX_EDGE = 12000;
export const MAX_PIXELS = 48_000_000;
const VIEW_EDGE = 4096;

export function detectFormat(bytes) {
  const starts = (header, offset = 0) => header.every((byte, i) => bytes[offset + i] === byte);
  if (starts([0xff, 0xd8, 0xff])) return 'JPG';
  if (starts([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'PNG';
  if (starts([0x52, 0x49, 0x46, 0x46]) && starts([0x57, 0x45, 0x42, 0x50], 8)) return 'WebP';
  return null;
}

export async function loadMedia(file) {
  if (file.size > MAX_BYTES) throw new Error('Файл превышает 25 МБ.');
  const signature = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  if (!detectFormat(signature)) throw new Error('Выберите изображение JPG, PNG или WebP.');

  const original = URL.createObjectURL(file);
  let url;
  let thumbnail;
  try {
    const image = new Image();
    image.src = original;
    try {
      await image.decode();
    } catch {
      throw new Error('Файл повреждён или не может быть открыт в браузере.');
    }
    const { naturalWidth: width, naturalHeight: height } = image;
    if (width < 2 || height < 2 || width > MAX_EDGE || height > MAX_EDGE || width * height > MAX_PIXELS) {
      throw new Error('Допустимый размер: от 2 × 2 до 12 000 пикселей по стороне и до 48 Мп.');
    }
    url = Math.max(width, height) > VIEW_EDGE ? await resizedImage(image, VIEW_EDGE) : original;
    thumbnail = await resizedImage(image, 320);
    return { url, thumbnail, width, height, name: file.name.replace(/\.[^.]+$/, '').trim().slice(0, 70) || 'Без названия' };
  } catch (error) {
    if (url && url !== original) URL.revokeObjectURL(url);
    if (thumbnail) URL.revokeObjectURL(thumbnail);
    throw error;
  } finally {
    if (url !== original || !thumbnail) URL.revokeObjectURL(original);
  }
}

function resizedImage(image, maxEdge) {
  const scale = Math.min(1, maxEdge / Math.max(image.naturalWidth, image.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(URL.createObjectURL(blob));
      else reject(new Error('Не удалось подготовить изображение для просмотра.'));
    }, 'image/webp', 0.92);
  });
}

export function releaseMedia(media) {
  if (!media || media.demo) return;
  URL.revokeObjectURL(media.url);
  URL.revokeObjectURL(media.thumbnail);
}

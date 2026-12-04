export const TYPES = {
  photo: {
    label: 'Обычное фото',
    hint: 'Плоское изображение с сохранением пропорций.',
  },
  partial: {
    label: 'Частичная панорама',
    hint: 'Для эквидистантного фрагмента. Укажите его горизонтальный охват.',
  },
  sphere: {
    label: 'Сферическая 360°',
    hint: 'Для полной эквидистантной развёртки 2:1 (360° × 180°).',
  },
};

export const clamp = (number, min, max) => Math.min(max, Math.max(min, number));

export function coverageLimit(width, height) {
  return Math.max(1, Math.floor(Math.min(359, 170 * width / height)));
}

export function canUseType(media, type) {
  if (type === 'sphere') return Math.abs(media.width / media.height - 2) <= 0.02;
  if (type === 'partial') return coverageLimit(media.width, media.height) >= 20;
  return type === 'photo';
}

let nextSceneId = 0;

export function makeScene({ name, ...media }) {
  const { width, height, demo = false } = media;
  return {
    id: String(++nextSceneId),
    name,
    description: '',
    media: Object.freeze(media),
    type: demo ? 'sphere' : 'photo',
    camera: { fov: demo ? 96 : 90, yaw: demo ? -42 : 0, pitch: demo ? -7 : 0, zoom: 1, roll: 0 },
    coverage: Math.min(120, coverageLimit(width, height)),
  };
}

export function copyScene(scene) {
  return {
    ...scene,
    id: String(++nextSceneId),
    name: scene.name.slice(0, 62) + ' (копия)',
    camera: { ...scene.camera },
  };
}

export function panoramaGeometry(scene) {
  if (scene.type === 'sphere') return { width: 360, height: 180 };
  const { width, height } = scene.media;
  return { width: scene.coverage, height: scene.coverage * height / width };
}

export function requestedFov(scene) {
  return scene.camera.fov / scene.camera.zoom;
}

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

export function canUseType(scene, type) {
  if (type === 'sphere') return Math.abs(scene.width / scene.height - 2) <= 0.02;
  if (type === 'partial') return coverageLimit(scene.width, scene.height) >= 20;
  return type === 'photo';
}

let nextSceneId = 0;

export function makeScene({ name, url, thumbnail, width, height, demo = false }) {
  return {
    id: String(++nextSceneId),
    name,
    url,
    thumbnail,
    width,
    height,
    demo,
    type: demo ? 'sphere' : 'photo',
    camera: { fov: demo ? 96 : 90, yaw: demo ? -42 : 0, pitch: demo ? -7 : 0, zoom: 1, roll: 0 },
    coverage: Math.min(120, coverageLimit(width, height)),
  };
}

export function panoramaGeometry(scene) {
  if (scene.type === 'sphere') return { width: 360, height: 180 };
  return { width: scene.coverage, height: scene.coverage * scene.height / scene.width };
}

export function requestedFov(scene) {
  return scene.camera.fov / scene.camera.zoom;
}

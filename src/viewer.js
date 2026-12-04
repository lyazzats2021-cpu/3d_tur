import 'pannellum/build/pannellum.css';
import 'pannellum/build/pannellum.js';
import { createPhotoView } from './photo-view.js';
import { panoramaGeometry, requestedFov } from './scene.js';

const panoramaError = 'Проверьте, доступен ли WebGL в браузере, или откройте сцену как обычное фото.';

function createPanoramaView(host, scene, onYaw, onError, onReady) {
  const coverage = panoramaGeometry(scene);
  const partial = scene.type === 'partial';
  const limits = {
    minYaw: -coverage.width / 2,
    maxYaw: coverage.width / 2,
    minPitch: -coverage.height / 2,
    maxPitch: coverage.height / 2,
    minHfov: Math.min(10, coverage.width),
    maxHfov: Math.min(120, coverage.width),
  };
  const viewer = window.pannellum.viewer(host, {
    ...limits,
    type: 'equirectangular',
    panorama: scene.media.url,
    haov: coverage.width,
    vaov: coverage.height,
    hfov: Math.min(limits.maxHfov, requestedFov(scene)),
    yaw: scene.camera.yaw,
    pitch: scene.camera.pitch,
    horizonPitch: 0,
    horizonRoll: scene.camera.roll,
    ignoreGPanoXMP: true,
    avoidShowingBackground: partial,
    autoLoad: true,
    showControls: false,
    showZoomCtrl: false,
    showFullscreenCtrl: false,
    orientationOnByDefault: false,
    keyboardZoom: true,
    friction: 0.2,
    backgroundColor: [0.035, 0.06, 0.1],
    strings: { loadingLabel: 'Загрузка панорамы…' },
  });
  let disposed = false;
  function updateYaw() {
    if (!disposed) onYaw(viewer.getYaw());
  }

  function reset() {
    if (!viewer.isLoaded()) return;
    viewer.setHorizonRoll(scene.camera.roll);
    viewer.lookAt(scene.camera.pitch, scene.camera.yaw, requestedFov(scene), false);
    updateYaw();
  }
  viewer.on('animatefinished', updateYaw);
  viewer.on('touchend', updateYaw);
  viewer.on('mouseup', updateYaw);
  viewer.on('zoomchange', updateYaw);
  viewer.on('load', () => {
    if (disposed) {
      viewer.destroy();
      return;
    }
    reset();
    onReady();
  });
  viewer.on('error', () => {
    if (!disposed) onError(panoramaError);
  });

  return {
    reset,
    zoom(direction) {
      if (viewer.isLoaded()) viewer.setHfov(viewer.getHfov() - direction * 9, 200);
    },
    resize() {
      if (viewer.isLoaded()) viewer.resize();
    },
    destroy() {
      disposed = true;
      viewer.destroy();
    },
  };
}

export function createViewer(container, { onYaw, onError, onReady }) {
  let controller;
  const observer = new ResizeObserver(() => controller?.resize());
  observer.observe(container);

  return {
    show(scene) {
      controller?.destroy();
      controller = null;
      container.replaceChildren();
      if (!scene) return;

      const host = document.createElement('div');
      host.className = 'view-host';
      host.setAttribute('aria-label', scene.type === 'photo' ? 'Просмотр фотографии' : 'Просмотр панорамы');
      container.append(host);
      if (scene.type === 'photo') {
        controller = createPhotoView(host, scene, () => onError('Не удалось открыть фотографию.'));
        onReady();
      } else {
        try {
          controller = createPanoramaView(host, scene, onYaw, onError, onReady);
        } catch {
          onError(panoramaError);
        }
      }
    },
    reset(camera) { controller?.reset(camera); },
    zoom(direction) { controller?.zoom(direction); },
  };
}

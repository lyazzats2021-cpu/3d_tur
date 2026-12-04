import { clamp } from './scene.js';

export function createPhotoView(host, scene, onError) {
  const { url, width, height } = scene.media;
  const image = new Image();
  image.alt = scene.name;
  image.className = 'photo-image';
  image.draggable = false;
  const abort = new AbortController();
  const pointers = new Map();
  let scale = scene.camera.zoom;
  let x = 0;
  let y = 0;
  let roll = scene.camera.roll;
  let gesture;

  host.classList.add('photo-view');
  host.tabIndex = 0;
  host.append(image);

  function draw() {
    const fit = Math.min(host.clientWidth / width, host.clientHeight / height);
    const boundX = Math.max(0, (width * fit * scale - host.clientWidth) / 2);
    const boundY = Math.max(0, (height * fit * scale - host.clientHeight) / 2);
    x = clamp(x, -boundX, boundX);
    y = clamp(y, -boundY, boundY);
    image.style.transform = `translate(${x}px, ${y}px) rotate(${roll}deg) scale(${scale})`;
  }

  function zoomTo(value, clientX, clientY) {
    const next = clamp(value, 1, 5);
    if (clientX !== undefined) {
      const rect = host.getBoundingClientRect();
      const originX = clientX - rect.left - rect.width / 2;
      const originY = clientY - rect.top - rect.height / 2;
      x = originX + (x - originX) * next / scale;
      y = originY + (y - originY) * next / scale;
    }
    scale = next;
    draw();
  }

  function currentGesture() {
    const [a, b] = pointers.values();
    if (!a) return undefined;
    if (!b) return { x: a.x, y: a.y, distance: 0 };
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, distance: Math.hypot(a.x - b.x, a.y - b.y) };
  }

  const listen = (type, fn, options) => host.addEventListener(type, fn, { ...options, signal: abort.signal });
  listen('pointerdown', (event) => {
    if (event.button !== 0 || pointers.size >= 2) return;
    host.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    gesture = currentGesture();
    host.classList.add('dragging');
  });
  listen('pointermove', (event) => {
    if (!pointers.has(event.pointerId)) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const next = currentGesture();
    if (gesture.distance > 0 && next.distance > 0) {
      zoomTo(scale * next.distance / gesture.distance, gesture.x, gesture.y);
    }
    x += next.x - gesture.x;
    y += next.y - gesture.y;
    gesture = next;
    draw();
  });
  function stopPointer(event) {
    pointers.delete(event.pointerId);
    gesture = currentGesture();
    host.classList.toggle('dragging', pointers.size > 0);
  }
  listen('pointerup', stopPointer);
  listen('pointercancel', stopPointer);
  listen('lostpointercapture', stopPointer);
  listen('wheel', (event) => {
    event.preventDefault();
    zoomTo(scale * (event.deltaY > 0 ? 1 / 1.15 : 1.15), event.clientX, event.clientY);
  }, { passive: false });
  listen('keydown', (event) => {
    const steps = { ArrowLeft: [30, 0], ArrowRight: [-30, 0], ArrowUp: [0, 30], ArrowDown: [0, -30] };
    if (steps[event.key]) {
      const [dx, dy] = steps[event.key];
      x += dx;
      y += dy;
      draw();
    } else if (event.key === '+' || event.key === '=') {
      zoomTo(scale * 1.25);
    } else if (event.key === '-') {
      zoomTo(scale / 1.25);
    } else {
      return;
    }
    event.preventDefault();
  });
  image.addEventListener('error', onError, { signal: abort.signal });
  image.src = url;
  draw();

  return {
    zoom(direction) { zoomTo(scale * (direction > 0 ? 1.25 : 1 / 1.25)); },
    reset(camera) {
      x = 0;
      y = 0;
      scale = camera.zoom;
      roll = camera.roll;
      draw();
    },
    resize: draw,
    destroy() { abort.abort(); },
  };
}

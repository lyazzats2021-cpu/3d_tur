import '@fontsource-variable/manrope';
import './style.css';
import { drawIcon, icon } from './icons.js';
import { loadMedia, releaseMedia } from './media.js';
import { canUseType, coverageLimit, makeScene, panoramaGeometry, TYPES } from './scene.js';
import { createViewer } from './viewer.js';

const $ = (id) => document.getElementById(id);
const images = import.meta.env.BASE_URL + 'images/';
const fields = [
  { key: 'fov', label: 'Угол обзора', min: 30, max: 120, unit: '°', panorama: true },
  { key: 'yaw', label: 'Исходное направление', min: -180, max: 180, unit: '°', panorama: true },
  { key: 'pitch', label: 'Вертикальный угол', min: -85, max: 85, unit: '°', panorama: true },
  { key: 'zoom', label: 'Масштаб', min: 1, max: 5, step: 0.1, unit: '×' },
  { key: 'roll', label: 'Наклон горизонта', min: -25, max: 25, unit: '°' },
];

let scenes = [];
let selectedId = null;
let projectVersion = 0;
let uploadQueue = Promise.resolve();

const selectedScene = () => scenes.find((scene) => scene.id === selectedId);

for (const element of document.querySelectorAll('[data-icon]')) drawIcon(element, element.dataset.icon);

function setStatus(message) {
  $('status').textContent = message;
}

function showViewerMessage(title, message, showDemo = false) {
  $('viewer-message').hidden = false;
  $('viewer-message-title').textContent = title;
  $('viewer-message-text').textContent = message;
  $('load-demo').hidden = !showDemo;
  $('viewport-top').hidden = true;
  $('viewport-bottom').hidden = true;
}

const viewer = createViewer($('panorama'), {
  onYaw(yaw) {
    const heading = ((Math.round(yaw) % 360) + 360) % 360;
    $('orientation-angle').textContent = heading + '°';
    $('orientation').firstElementChild.style.rotate = heading + 'deg';
  },
  onReady() {
    $('viewport').classList.remove('loading');
    $('viewer-message').hidden = true;
    $('viewport-top').hidden = false;
    $('viewport-bottom').hidden = false;
  },
  onError(message) {
    $('viewport').classList.remove('loading');
    showViewerMessage('Сцена не открылась', message);
  },
});

function createSceneButton(scene, filmstrip = false) {
  const element = document.createElement('button');
  element.type = 'button';
  element.className = filmstrip ? 'thumbnail' : 'scene-item';
  element.dataset.scene = scene.id;
  element.setAttribute('aria-pressed', String(scene.id === selectedId));

  const image = new Image();
  image.alt = '';
  image.src = scene.thumbnail;
  image.decoding = 'async';
  const text = document.createElement('span');
  text.className = 'scene-item-text';
  const name = document.createElement('strong');
  name.className = 'scene-display-name';
  name.textContent = scene.name;
  name.title = scene.name;
  text.append(name);

  if (!filmstrip) {
    const caption = document.createElement('small');
    caption.textContent = scene.demo ? 'Учебный пример' : `${scene.width} × ${scene.height}`;
    text.append(caption);
  } else if (scene.type === 'sphere') {
    const label = document.createElement('span');
    label.className = 'thumbnail-badge';
    label.textContent = '360°';
    element.append(label);
  }
  element.append(image, text);
  element.addEventListener('click', () => selectScene(scene.id));
  return element;
}

function renderScenes() {
  const list = $('scene-list');
  const thumbnails = $('thumbnails');
  list.replaceChildren();
  thumbnails.replaceChildren();

  for (const scene of scenes) {
    const item = document.createElement('li');
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'icon-button remove-scene';
    remove.setAttribute('aria-label', 'Удалить сцену «' + scene.name + '»');
    remove.title = 'Удалить сцену';
    remove.append(icon('trash-2'));
    remove.addEventListener('click', () => removeScene(scene.id));
    item.append(createSceneButton(scene), remove);
    list.append(item);
    thumbnails.append(createSceneButton(scene, true));
  }

  const add = document.createElement('button');
  add.type = 'button';
  add.className = 'add-thumbnail';
  add.append(icon('plus'), document.createTextNode('Добавить фото'));
  add.addEventListener('click', () => $('file-input').click());
  thumbnails.append(add);
  $('image-count').textContent = scenes.length;
  $('scene-count').textContent = scenes.length;
}

function updateSceneLabels() {
  const scene = selectedScene();
  for (const button of document.querySelectorAll('[data-scene]')) {
    button.setAttribute('aria-pressed', String(button.dataset.scene === selectedId));
  }
  $('viewer-mode').hidden = !scene;
  if (!scene) return;
  $('viewer-mode').lastElementChild.textContent = TYPES[scene.type].label;
  $('orientation').hidden = scene.type === 'photo';
  $('scene-tag-name').textContent = scene.name;
  $('viewer-hint').textContent = scene.type === 'photo' ? 'Перетащите увеличенное фото' : 'Перетащите, чтобы осмотреться';
}

function makeRange(field, value, disabled, onChange) {
  const row = document.createElement('div');
  row.className = 'range-field';
  const label = document.createElement('label');
  label.htmlFor = 'camera-' + field.key;
  label.textContent = field.label;
  const output = document.createElement('output');
  output.htmlFor = label.htmlFor;
  const input = document.createElement('input');
  input.id = label.htmlFor;
  input.type = 'range';
  input.disabled = disabled;
  input.min = field.min;
  input.max = field.max;
  input.step = field.step || 1;
  input.value = value;
  const update = () => {
    output.value = disabled ? '—' : input.value.replace('.', ',') + field.unit;
    input.style.setProperty('--range-progress', ((input.valueAsNumber - field.min) / (field.max - field.min) * 100) + '%');
  };
  input.addEventListener('input', () => {
    update();
    if (field.key !== 'coverage') onChange(input.valueAsNumber);
  });
  if (field.key === 'coverage') input.addEventListener('change', () => onChange(input.valueAsNumber));
  row.append(label, output, input);
  update();
  return row;
}

function updateCoverageHint(scene) {
  const coverage = panoramaGeometry(scene);
  $('type-hint').textContent = `${TYPES.partial.hint} Сейчас ${coverage.width}° × ${Math.round(coverage.height)}°.`;
}

function renderInspector() {
  const scene = selectedScene();
  $('scene-name').disabled = !scene;
  $('scene-type').disabled = !scene;
  $('scene-name').value = scene?.name || '';
  $('scene-type').value = scene?.type || 'photo';
  $('type-hint').textContent = scene ? TYPES[scene.type].hint : 'Выберите изображение.';
  $('camera-hint').textContent = scene?.type === 'photo'
    ? 'Углы обзора и направления доступны для панорам.'
    : 'Сброс камеры возвращает к заданному ракурсу.';
  $('camera-fields').replaceChildren(...fields.map((field) => makeRange(
    field, scene?.camera[field.key] ?? field.min, !scene || (scene.type === 'photo' && field.panorama),
    (value) => {
      scene.camera[field.key] = value;
      viewer.reset(scene.camera);
    },
  )));

  $('partial-coverage')?.remove();
  if (scene?.type === 'partial') {
    updateCoverageHint(scene);
    const max = coverageLimit(scene.width, scene.height);
    const range = makeRange({ key: 'coverage', label: 'Горизонтальный охват', min: 20, max: Math.max(21, max), unit: '°' },
      scene.coverage, max === 20, (value) => {
        scene.coverage = value;
        updateCoverageHint(scene);
        openSelectedScene();
      });
    range.id = 'partial-coverage';
    $('type-hint').after(range);
  }
}

function openSelectedScene() {
  const scene = selectedScene();
  updateSceneLabels();
  $('viewport').classList.toggle('loading', Boolean(scene));
  if (!scene) {
    viewer.show(null);
    showViewerMessage('Добавьте изображение', 'Загрузите свою фотографию или откройте учебную панораму.', true);
    return;
  }
  showViewerMessage('Открываем изображение', 'Подготавливаем сцену к просмотру.');
  viewer.show(scene);
}

function selectScene(id) {
  if (selectedId === id) return;
  selectedId = id;
  renderInspector();
  openSelectedScene();
}

function removeScene(id) {
  const index = scenes.findIndex((scene) => scene.id === id);
  const [removed] = scenes.splice(index, 1);
  if (selectedId === id) selectScene((scenes[index] || scenes[index - 1])?.id || null);
  releaseMedia(removed);
  renderScenes();
  setStatus('Удалена сцена «' + removed.name + '».');
  (document.querySelector('.scene-list [aria-pressed="true"]') || $('dropzone')).focus();
}

function loadDemo() {
  const savedDemo = scenes.find((scene) => scene.demo);
  if (savedDemo) {
    selectScene(savedDemo.id);
    return;
  }
  const demo = makeScene({
    name: 'Павильон у моря',
    url: images + 'pavilion-360.webp',
    thumbnail: images + 'pavilion-thumb.webp',
    width: 4096,
    height: 2048,
    demo: true,
  });
  scenes.push(demo);
  selectScene(demo.id);
  renderScenes();
}

function showFileErrors(messages) {
  const alert = $('file-errors');
  alert.hidden = messages.length === 0;
  alert.replaceChildren();
  messages.forEach((message) => {
    const line = document.createElement('span');
    line.textContent = message;
    alert.append(line);
  });
}

function addFiles(files) {
  if (!files.length) return;
  const version = projectVersion;
  uploadQueue = uploadQueue.then(async () => {
    if (version !== projectVersion) return;
    showFileErrors([]);
    setStatus('Загрузка изображений…');
    const imported = [];
    const errors = [];
    for (const file of files) {
      if (version !== projectVersion) break;
      try {
        const media = await loadMedia(file);
        imported.push(makeScene(media));
      } catch (error) {
        errors.push(`${file.name}: ${error.message}`);
      }
    }

    if (version !== projectVersion) {
      imported.forEach(releaseMedia);
      return;
    }
    if (imported.length) {
      scenes.push(...imported);
      selectScene(imported[0].id);
      renderScenes();
    }
    showFileErrors(errors);
    setStatus(imported.length ? 'Добавлено изображений: ' + imported.length + '.' : 'Изображения не добавлены.');
  });
}

$('scene-type').addEventListener('change', (event) => {
  const scene = selectedScene();
  const type = event.target.value;
  if (!canUseType(scene, type)) {
    event.target.value = scene.type;
    $('type-hint').textContent = type === 'sphere'
      ? 'Для сферы нужна эквидистантная развёртка 2:1. Текущий тип сохранён.'
      : 'Изображение слишком узкое для частичной панорамы. Текущий тип сохранён.';
    setStatus($('type-hint').textContent);
    return;
  }
  scene.type = type;
  renderInspector();
  renderScenes();
  openSelectedScene();
});

$('scene-name').addEventListener('input', () => {
  const scene = selectedScene();
  scene.name = $('scene-name').value.trim() || 'Без названия';
  renderScenes();
  updateSceneLabels();
});
$('scene-name').addEventListener('blur', () => {
  if (selectedScene()) $('scene-name').value = selectedScene().name;
});
$('project-name').addEventListener('blur', (event) => {
  event.target.value = event.target.value.trim() || 'Новый проект';
});
$('new-project').addEventListener('click', () => {
  $('new-dialog').returnValue = 'cancel';
  $('new-dialog').showModal();
});
$('new-dialog').addEventListener('close', () => {
  if ($('new-dialog').returnValue !== 'create') return;
  projectVersion++;
  viewer.show(null);
  scenes.forEach(releaseMedia);
  scenes = [];
  selectedId = null;
  $('project-name').value = 'Новый проект';
  renderScenes();
  renderInspector();
  openSelectedScene();
  showFileErrors([]);
  setStatus('Создан новый проект.');
  $('project-name').focus();
  $('project-name').select();
});
$('help').addEventListener('click', () => $('help-dialog').showModal());
$('load-demo').addEventListener('click', loadDemo);
$('dropzone').addEventListener('click', () => $('file-input').click());
$('file-input').addEventListener('change', (event) => {
  addFiles(Array.from(event.target.files));
  event.target.value = '';
});

const dropzone = $('dropzone');
const hasFiles = (event) => Array.from(event.dataTransfer.types).includes('Files');
for (const type of ['dragenter', 'dragover']) {
  dropzone.addEventListener(type, (event) => {
    if (!hasFiles(event)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
    dropzone.classList.add('is-dragging');
  });
}
dropzone.addEventListener('dragleave', (event) => {
  if (!dropzone.contains(event.relatedTarget)) dropzone.classList.remove('is-dragging');
});
dropzone.addEventListener('drop', (event) => {
  event.preventDefault();
  dropzone.classList.remove('is-dragging');
  addFiles(Array.from(event.dataTransfer.files));
});
window.addEventListener('dragover', (event) => { if (hasFiles(event)) event.preventDefault(); });
window.addEventListener('drop', (event) => { if (hasFiles(event)) event.preventDefault(); });

$('zoom-out').addEventListener('click', () => viewer.zoom(-1));
$('zoom-in').addEventListener('click', () => viewer.zoom(1));
$('reset-camera').addEventListener('click', () => {
  viewer.reset(selectedScene().camera);
  setStatus('Камера возвращена к заданному ракурсу.');
});

const viewport = $('viewport');
const fullButton = $('fullscreen');
function setFullscreenLabel() {
  const expanded = document.fullscreenElement === viewport || viewport.classList.contains('expanded');
  const label = expanded ? 'Выйти из полноэкранного просмотра' : 'На весь экран';
  fullButton.title = label;
  fullButton.setAttribute('aria-label', label);
  drawIcon(fullButton.firstElementChild, expanded ? 'minimize' : 'maximize');
}
fullButton.addEventListener('click', async () => {
  const expanded = viewport.classList.contains('expanded');
  if (expanded) {
    viewport.classList.remove('expanded');
  } else if (document.fullscreenElement === viewport) {
    await document.exitFullscreen();
  } else {
    try {
      await viewport.requestFullscreen();
    } catch {
      viewport.classList.add('expanded');
    }
  }
  setFullscreenLabel();
});
document.addEventListener('fullscreenchange', setFullscreenLabel);
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && viewport.classList.contains('expanded')) {
    viewport.classList.remove('expanded');
    setFullscreenLabel();
    fullButton.focus();
  }
});

loadDemo();

import '@fontsource-variable/manrope';
import './style.css';
import { drawIcon, icon } from './icons.js';
import { loadMedia, releaseMedia } from './media.js';
import { canUseType, coverageLimit, makeScene, panoramaGeometry, TYPES } from './scene.js';
import { createViewer } from './viewer.js';
import { TourProject } from './project.js';

const $ = (id) => document.getElementById(id);
const images = import.meta.env.BASE_URL + 'images/';
const fields = [
  { key: 'fov', label: 'Угол обзора', min: 30, max: 120, unit: '°', panorama: true },
  { key: 'yaw', label: 'Исходное направление', min: -180, max: 180, unit: '°', panorama: true },
  { key: 'pitch', label: 'Вертикальный угол', min: -85, max: 85, unit: '°', panorama: true },
  { key: 'zoom', label: 'Масштаб', min: 1, max: 5, step: 0.1, unit: '×' },
  { key: 'roll', label: 'Наклон горизонта', min: -25, max: 25, unit: '°' },
];

const project = new TourProject();
let selectedId = null;
let projectVersion = 0;
let uploadQueue = Promise.resolve();

const selectedScene = () => project.find(selectedId);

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
  image.src = scene.media.thumbnail;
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
    caption.textContent = scene.media.demo ? 'Учебный пример' : `${scene.media.width} × ${scene.media.height}`;
    text.append(caption);
  } else if (scene.type === 'sphere') {
    const label = document.createElement('span');
    label.className = 'thumbnail-badge';
    label.textContent = '360°';
    element.append(label);
  }
  if (filmstrip && scene.id === project.startId) {
    const start = document.createElement('span');
    start.className = 'thumbnail-badge thumbnail-start';
    start.append(icon('star'), 'Стартовая');
    element.append(start);
    element.setAttribute('aria-label', scene.name + ', стартовая сцена');
  }
  element.append(image, text);
  element.addEventListener('click', () => selectScene(scene.id));
  return element;
}

function renderScenes() {
  const list = $('scene-list');
  const thumbnails = $('thumbnails');
  const scrollLeft = thumbnails.scrollLeft;
  const scrollTop = list.scrollTop;
  list.replaceChildren();
  thumbnails.replaceChildren();

  for (const scene of project.scenes) {
    const item = document.createElement('li');
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'icon-button remove-scene';
    remove.setAttribute('aria-label', 'Удалить сцену «' + scene.name + '»');
    remove.title = 'Удалить сцену';
    remove.append(icon('trash-2'));
    remove.addEventListener('click', () => askDeleteScene(scene));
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
  list.scrollTop = scrollTop;
  thumbnails.scrollLeft = scrollLeft;
  $('image-count').textContent = project.scenes.length;
  $('scene-count').textContent = project.scenes.length;
  updateSceneActions();
  updateProjectSummary();
}

function updateSceneActions() {
  const scene = selectedScene();
  const start = Boolean(scene && scene.id === project.startId);
  const index = project.scenes.indexOf(scene);
  $('duplicate-scene').disabled = !scene;
  $('replace-image').disabled = !scene;
  $('set-start-scene').disabled = !scene || start;
  $('set-start-scene').classList.toggle('is-start', start);
  $('set-start-label').textContent = start ? 'Стартовая сцена' : 'Сделать стартовой';
  $('move-scene-left').disabled = index <= 0;
  $('move-scene-right').disabled = index < 0 || index === project.scenes.length - 1;
}

function updateProjectSummary() {
  const start = project.find(project.startId);
  const total = 'Сцен: ' + project.scenes.length;
  $('project-summary').textContent = start ? total + ' · Стартовая — «' + start.name + '»' : total;
  $('clear-project').disabled = !project.scenes.length;
}

function revealSelectedThumbnail() {
  const strip = $('thumbnails');
  const thumbnail = strip.querySelector('[aria-pressed="true"]');
  if (!thumbnail) return;
  const track = strip.getBoundingClientRect();
  const card = thumbnail.getBoundingClientRect();
  if (card.right > track.right) strip.scrollLeft += card.right - track.right + 4;
  if (card.left < track.left) strip.scrollLeft -= track.left - card.left + 4;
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
  const photo = $('panorama').querySelector('.photo-image');
  if (photo) photo.alt = scene.name;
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
  $('scene-description').disabled = !scene;
  $('scene-type').disabled = !scene;
  $('scene-name').value = scene?.name || '';
  $('scene-description').value = scene?.description || '';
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
    const max = coverageLimit(scene.media.width, scene.media.height);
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
  revealSelectedThumbnail();
  updateSceneActions();
}

let pendingDeleteId = null;

function askDeleteScene(scene) {
  pendingDeleteId = scene.id;
  const deletingStart = scene.id === project.startId;
  const hasSuccessors = deletingStart && project.scenes.length > 1;
  $('delete-message').textContent = 'Сцена «' + scene.name + '» будет удалена из проекта.'
    + (hasSuccessors ? ' Выберите сцену, с которой будет начинаться тур.' : '');
  $('start-successor-field').hidden = !hasSuccessors;
  const choices = $('start-successor');
  choices.replaceChildren();
  if (hasSuccessors) {
    for (const [index, candidate] of project.scenes.entries()) {
      if (candidate.id !== scene.id) choices.add(new Option((index + 1) + '. ' + candidate.name, candidate.id));
    }
  }
  $('delete-dialog').returnValue = 'cancel';
  $('delete-dialog').showModal();
}

$('delete-dialog').addEventListener('close', () => {
  const id = pendingDeleteId;
  pendingDeleteId = null;
  if ($('delete-dialog').returnValue !== 'delete') return;
  const scene = project.find(id);
  if (!scene) return;
  const result = project.remove(id, $('start-successor').value);
  if (!result) {
    askDeleteScene(scene);
    return;
  }
  const { removed, neighbor, unusedMedia } = result;
  const wasStart = !$('start-successor-field').hidden;
  if (selectedId === id) selectScene(wasStart ? project.startId : neighbor?.id ?? null);
  releaseMedia(unusedMedia);
  renderScenes();
  revealSelectedThumbnail();
  const successor = wasStart ? project.find(project.startId) : null;
  setStatus('Удалена сцена «' + removed.name + '».' + (successor ? ' Стартовая — «' + successor.name + '».' : ''));
  (document.querySelector('.scene-list [aria-pressed="true"]') || $('dropzone')).focus();
});

function loadDemo() {
  const savedDemo = project.scenes.find((scene) => scene.media.demo);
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
  project.add([demo]);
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
    const progress = $('upload-progress');
    const meter = $('upload-meter');
    const count = $('upload-count');
    meter.max = files.length;
    meter.value = 0;
    count.textContent = '0 из ' + files.length;
    progress.hidden = false;
    const imported = [];
    const errors = [];
    for (const [index, file] of files.entries()) {
      if (version !== projectVersion) break;
      try {
        const media = await loadMedia(file);
        imported.push(makeScene(media));
      } catch (error) {
        errors.push(`${file.name}: ${error.message}`);
      }
      if (version === projectVersion) {
        meter.value = index + 1;
        count.textContent = (index + 1) + ' из ' + files.length;
      }
    }

    if (version !== projectVersion) {
      imported.forEach((scene) => releaseMedia(scene.media));
      return;
    }
    progress.hidden = true;
    if (imported.length) {
      project.add(imported);
      selectScene(imported[0].id);
      renderScenes();
      revealSelectedThumbnail();
    }
    showFileErrors(errors);
    setStatus(imported.length ? 'Добавлено изображений: ' + imported.length + '.' : 'Изображения не добавлены.');
  });
}

function replaceImage(id, file) {
  const version = projectVersion;
  uploadQueue = uploadQueue.then(async () => {
    if (version !== projectVersion || !project.find(id)) return;
    const progress = $('replace-progress');
    const alert = $('replace-error');
    progress.textContent = 'Подготовка нового фото…';
    progress.hidden = false;
    alert.hidden = true;

    let media;
    try {
      media = await loadMedia(file);
    } catch (error) {
      if (version === projectVersion) {
        progress.hidden = true;
        if (project.find(id)) {
          alert.textContent = file.name + ': ' + error.message;
          alert.hidden = false;
        }
      }
      return;
    }

    if (version !== projectVersion) {
      releaseMedia(media);
      return;
    }
    progress.hidden = true;
    const result = project.replaceMedia(id, media);
    if (!result) {
      releaseMedia(media);
      return;
    }
    if (id === selectedId) {
      renderInspector();
      openSelectedScene();
    }
    releaseMedia(result.unusedMedia);
    renderScenes();
    setStatus('Фото сцены «' + project.find(id).name + '» заменено.');
  });
}

$('scene-type').addEventListener('change', (event) => {
  const scene = selectedScene();
  const type = event.target.value;
  if (!canUseType(scene.media, type)) {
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
$('scene-description').addEventListener('input', () => {
  selectedScene().description = $('scene-description').value;
});
$('scene-name').addEventListener('blur', () => {
  if (selectedScene()) $('scene-name').value = selectedScene().name;
});
function setProjectName(value, fallback = 'Без названия') {
  project.name = value.trim() || fallback;
  $('project-name').value = project.name;
}

$('project-name').addEventListener('change', (event) => setProjectName(event.target.value));
$('project-settings').addEventListener('click', () => {
  $('tour-name').value = project.name;
  $('project-description').value = project.description;
  updateProjectSummary();
  $('project-dialog').returnValue = 'cancel';
  $('project-dialog').showModal();
});
$('project-dialog').addEventListener('close', () => {
  if ($('project-dialog').returnValue !== 'save') return;
  setProjectName($('tour-name').value);
  project.description = $('project-description').value.trim();
  setStatus('Данные проекта обновлены.');
});

function askProjectReset(action) {
  const clearing = action === 'clear';
  $('new-dialog-title').textContent = clearing ? 'Очистить сцены проекта?' : 'Создать новый проект?';
  $('new-dialog-message').textContent = clearing
    ? 'Все сцены и загруженные фото будут удалены из проекта. Название и описание сохранятся.'
    : 'Загруженные фото, сцены и настройки текущего проекта будут удалены из студии.';
  $('confirm-reset').textContent = clearing ? 'Очистить' : 'Создать';
  $('confirm-reset').value = action;
  $('new-dialog').returnValue = 'cancel';
  $('new-dialog').showModal();
}

$('new-project').addEventListener('click', () => askProjectReset('create'));
$('clear-project').addEventListener('click', () => askProjectReset('clear'));
$('new-dialog').addEventListener('close', () => {
  const action = $('new-dialog').returnValue;
  if (!['create', 'clear'].includes(action)) return;
  projectVersion++;
  uploadQueue = Promise.resolve();
  viewer.show(null);
  project.clear().forEach(releaseMedia);
  selectedId = null;
  if (action === 'create') {
    setProjectName('Новый проект');
    project.description = '';
  }
  renderScenes();
  renderInspector();
  openSelectedScene();
  showFileErrors([]);
  $('upload-progress').hidden = true;
  $('replace-progress').hidden = true;
  $('replace-error').hidden = true;
  if (action === 'create') {
    setStatus('Создан новый проект.');
    $('project-name').focus();
    $('project-name').select();
  } else {
    setStatus('Сцены текущего проекта удалены.');
    $('tour-name').focus();
  }
});

$('duplicate-scene').addEventListener('click', () => {
  const copy = project.duplicate(selectedId);
  if (!copy) return;
  selectScene(copy.id);
  renderScenes();
  revealSelectedThumbnail();
  setStatus('Создана сцена «' + copy.name + '».');
});

$('set-start-scene').addEventListener('click', () => {
  if (!project.setStart(selectedId)) return;
  renderScenes();
  $('thumbnails').querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true });
  setStatus('Стартовая сцена — «' + selectedScene().name + '».');
});

function moveSelectedScene(direction) {
  const focused = document.activeElement;
  if (!project.move(selectedId, direction)) return;
  renderScenes();
  revealSelectedThumbnail();
  if (focused.disabled) {
    $(direction < 0 ? 'move-scene-right' : 'move-scene-left').focus({ preventScroll: true });
  }
  const index = project.scenes.indexOf(selectedScene());
  setStatus('Позиция сцены «' + selectedScene().name + '» — ' + (index + 1) + ' из ' + project.scenes.length + '.');
}

$('move-scene-left').addEventListener('click', () => moveSelectedScene(-1));
$('move-scene-right').addEventListener('click', () => moveSelectedScene(1));

let replaceTargetId = null;
let pendingReplacement = null;
$('replace-image').addEventListener('click', () => {
  replaceTargetId = selectedId;
  $('replace-input').click();
});
$('replace-input').addEventListener('change', (event) => {
  const file = event.target.files[0];
  event.target.value = '';
  const scene = project.find(replaceTargetId);
  if (!scene || !file) return;
  pendingReplacement = { id: scene.id, file };
  $('replace-message').textContent = 'Файл «' + file.name + '» заменит текущее фото сцены «' + scene.name
    + '». Новое изображение откроется как обычное фото. Настройки камеры сохранятся.';
  $('replace-dialog').returnValue = 'cancel';
  $('replace-dialog').showModal();
});
$('replace-dialog').addEventListener('close', () => {
  const replacement = pendingReplacement;
  pendingReplacement = null;
  if (replacement && $('replace-dialog').returnValue === 'replace') {
    replaceImage(replacement.id, replacement.file);
  }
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

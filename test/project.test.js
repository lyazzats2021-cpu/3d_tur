import assert from 'node:assert/strict';
import test from 'node:test';
import { TourProject } from '../src/project.js';
import { makeScene } from '../src/scene.js';

function setupProject() {
  const project = new TourProject();
  const hall = makeScene({ name: 'Холл', width: 800, height: 400, url: 'hall', thumbnail: 'hall-thumb' });
  const room = makeScene({ name: 'Аудитория', width: 640, height: 480, url: 'room', thumbnail: 'room-thumb' });
  project.add([hall, room]);
  return { project, hall, room };
}

test('renaming and reordering preserve scene IDs and the selected start', () => {
  const { project, hall, room } = setupProject();
  const id = hall.id;
  assert.equal(project.startId, id);
  hall.name = 'Вход';
  assert.equal(project.move(id, 1), true);
  assert.equal(project.move(id, 1), false);
  assert.deepEqual(project.scenes.map((scene) => scene.id), [room.id, id]);
  assert.equal(project.find(id).name, 'Вход');
  assert.equal(project.startId, id);
  assert.equal(project.setStart(room.id), true);
  assert.equal(project.startId, room.id);
});

test('a duplicate has independent settings and keeps shared media available', () => {
  const { project, hall, room } = setupProject();
  hall.description = 'Вход в корпус';
  hall.type = 'sphere';
  const copy = project.duplicate(hall.id);
  assert.deepEqual(project.scenes, [hall, copy, room]);
  assert.equal(project.startId, hall.id);
  assert.notEqual(copy.id, hall.id);
  assert.equal(copy.description, hall.description);
  assert.equal(copy.type, hall.type);
  assert.equal(copy.media, hall.media);
  assert.deepEqual(copy.camera, hall.camera);
  copy.camera.yaw = 75;
  copy.description = 'Вид в другую сторону';
  assert.equal(hall.camera.yaw, 0);
  assert.equal(hall.description, 'Вход в корпус');
  assert.equal(project.remove(hall.id, room.id).unusedMedia, null);
  assert.equal(project.remove(copy.id).unusedMedia, copy.media);
});

test('removing the start requires a valid successor unless the project is empty', () => {
  const { project, hall, room } = setupProject();
  assert.equal(project.remove(hall.id), null);
  assert.equal(project.remove(hall.id, hall.id), null);
  assert.equal(project.remove(hall.id, 'missing'), null);
  assert.equal(project.scenes.length, 2);
  assert.equal(project.remove(hall.id, room.id).neighbor, room);
  assert.equal(project.startId, room.id);
  assert.equal(project.remove(room.id).neighbor, null);
  assert.equal(project.startId, null);
});

test('replacing a photo leaves scene identity and its camera intact', () => {
  const { project, hall } = setupProject();
  const original = hall.media;
  hall.type = 'sphere';
  hall.description = 'Начало тура';
  hall.camera.yaw = -135;
  const id = hall.id;
  const copy = project.duplicate(id);
  const newMedia = { width: 1200, height: 600, url: 'new', thumbnail: 'new-thumb' };
  assert.equal(project.replaceMedia(id, newMedia).unusedMedia, null);
  assert.equal(hall.id, id);
  assert.equal(project.startId, id);
  assert.equal(hall.camera.yaw, -135);
  assert.equal(hall.description, 'Начало тура');
  assert.equal(hall.type, 'photo');
  assert.equal(hall.media, newMedia);
  assert.equal(copy.media, original);
  assert.equal(copy.type, 'sphere');
});

test('clearing a tour releases each shared image once and preserves metadata', () => {
  const { project, hall, room } = setupProject();
  project.name = 'Корпус колледжа';
  project.description = 'Знакомство с корпусом';
  project.duplicate(hall.id);
  assert.deepEqual(project.clear(), [hall.media, room.media]);
  assert.equal(project.startId, null);
  assert.deepEqual(project.scenes, []);
  assert.equal(project.name, 'Корпус колледжа');
  assert.equal(project.description, 'Знакомство с корпусом');
});

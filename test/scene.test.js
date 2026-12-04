import assert from 'node:assert/strict';
import test from 'node:test';
import { canUseType, coverageLimit, makeScene, panoramaGeometry, requestedFov } from '../src/scene.js';

test('all uploads start as flat photos, including 2:1 images', () => {
  assert.equal(makeScene({ width: 4096, height: 2048 }).type, 'photo');
  assert.equal(makeScene({ width: 4096, height: 2048, demo: true }).type, 'sphere');
});

test('full spheres require a 2:1 equirectangular aspect ratio', () => {
  assert.equal(canUseType({ width: 4096, height: 2048 }, 'sphere'), true);
  assert.equal(canUseType({ width: 4000, height: 2001 }, 'sphere'), true);
  assert.equal(canUseType({ width: 1920, height: 1080 }, 'sphere'), false);
  assert.equal(canUseType({ width: 1000, height: 2000 }, 'sphere'), false);
  assert.deepEqual(panoramaGeometry({ type: 'sphere' }), { width: 360, height: 180 });
});

test('partial panorama uses uniform angular pixel density and bounded coverage', () => {
  const scene = { type: 'partial', coverage: 120, media: { width: 2400, height: 1000 } };
  assert.deepEqual(panoramaGeometry(scene), { width: 120, height: 50 });
  assert.equal(coverageLimit(1200, 2400), 85);
  assert.equal(coverageLimit(12000, 500), 359);
  assert.equal(canUseType({ width: 2, height: 1000 }, 'partial'), false);
});

test('starting zoom narrows the camera field of view', () => {
  assert.equal(requestedFov({ camera: { fov: 96, zoom: 2 } }), 48);
});

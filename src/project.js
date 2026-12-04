import { copyScene, coverageLimit } from './scene.js';

export class TourProject {
  name = 'Учебный проект';
  description = '';
  scenes = [];
  startId = null;

  find(id) {
    return this.scenes.find((scene) => scene.id === id);
  }

  add(scenes) {
    this.scenes.push(...scenes);
    this.startId ??= this.scenes[0]?.id ?? null;
  }

  duplicate(id) {
    const index = this.scenes.findIndex((scene) => scene.id === id);
    if (index < 0) return null;
    const copy = copyScene(this.scenes[index]);
    this.scenes.splice(index + 1, 0, copy);
    return copy;
  }

  move(id, direction) {
    const index = this.scenes.findIndex((scene) => scene.id === id);
    const destination = index + direction;
    if (index < 0 || destination === index || destination < 0 || destination >= this.scenes.length) return false;
    const [scene] = this.scenes.splice(index, 1);
    this.scenes.splice(destination, 0, scene);
    return true;
  }

  setStart(id) {
    if (!this.find(id)) return false;
    this.startId = id;
    return true;
  }

  remove(id, successorId) {
    const index = this.scenes.findIndex((scene) => scene.id === id);
    if (index < 0) return null;
    const removingStart = this.startId === id;
    if (removingStart && this.scenes.length > 1 && (id === successorId || !this.find(successorId))) {
      return null;
    }

    const [removed] = this.scenes.splice(index, 1);
    if (removingStart) this.startId = this.scenes.length ? successorId : null;
    return {
      removed,
      neighbor: this.scenes[index] ?? this.scenes[index - 1] ?? null,
      unusedMedia: this.unusedMedia(removed.media),
    };
  }

  replaceMedia(id, media) {
    const scene = this.find(id);
    if (!scene) return null;
    const previous = scene.media;
    scene.media = Object.freeze(media);
    scene.type = 'photo';
    scene.coverage = Math.min(scene.coverage, coverageLimit(media.width, media.height));
    return { unusedMedia: this.unusedMedia(previous) };
  }

  clear() {
    const media = [...new Set(this.scenes.map((scene) => scene.media))];
    this.scenes.length = 0;
    this.startId = null;
    return media;
  }

  unusedMedia(media) {
    return this.scenes.some((scene) => scene.media === media) ? null : media;
  }
}

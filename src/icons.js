import box from 'lucide-static/icons/box.svg?raw';
import folderOpen from 'lucide-static/icons/folder-open.svg?raw';
import plus from 'lucide-static/icons/plus.svg?raw';
import circleHelp from 'lucide-static/icons/circle-help.svg?raw';
import images from 'lucide-static/icons/images.svg?raw';
import cloudUpload from 'lucide-static/icons/cloud-upload.svg?raw';
import scanLine from 'lucide-static/icons/scan-line.svg?raw';
import chevronDown from 'lucide-static/icons/chevron-down.svg?raw';
import scanEye from 'lucide-static/icons/scan-eye.svg?raw';
import image from 'lucide-static/icons/image.svg?raw';
import compass from 'lucide-static/icons/compass.svg?raw';
import layers from 'lucide-static/icons/layers.svg?raw';
import maximize from 'lucide-static/icons/maximize.svg?raw';
import navigation from 'lucide-static/icons/navigation.svg?raw';
import minus from 'lucide-static/icons/minus.svg?raw';
import rotateCcw from 'lucide-static/icons/rotate-ccw.svg?raw';
import mouse from 'lucide-static/icons/mouse.svg?raw';
import zoomIn from 'lucide-static/icons/zoom-in.svg?raw';
import slidersHorizontal from 'lucide-static/icons/sliders-horizontal.svg?raw';
import aperture from 'lucide-static/icons/aperture.svg?raw';
import info from 'lucide-static/icons/info.svg?raw';
import panelsTopLeft from 'lucide-static/icons/panels-top-left.svg?raw';
import shieldCheck from 'lucide-static/icons/shield-check.svg?raw';
import trash2 from 'lucide-static/icons/trash-2.svg?raw';
import minimize from 'lucide-static/icons/minimize.svg?raw';
import copy from 'lucide-static/icons/copy.svg?raw';
import imagePlus from 'lucide-static/icons/image-plus.svg?raw';
import star from 'lucide-static/icons/star.svg?raw';
import arrowLeft from 'lucide-static/icons/arrow-left.svg?raw';
import arrowRight from 'lucide-static/icons/arrow-right.svg?raw';
import settings from 'lucide-static/icons/settings.svg?raw';

const icons = {
  box,
  'folder-open': folderOpen,
  plus,
  'circle-help': circleHelp,
  images,
  'cloud-upload': cloudUpload,
  'scan-line': scanLine,
  'chevron-down': chevronDown,
  'scan-eye': scanEye,
  image,
  compass,
  layers,
  maximize,
  navigation,
  minus,
  'rotate-ccw': rotateCcw,
  mouse,
  'zoom-in': zoomIn,
  'sliders-horizontal': slidersHorizontal,
  aperture,
  info,
  'panels-top-left': panelsTopLeft,
  'shield-check': shieldCheck,
  'trash-2': trash2,
  minimize,
  copy,
  'image-plus': imagePlus,
  star,
  'arrow-left': arrowLeft,
  'arrow-right': arrowRight,
  settings,
};

export function drawIcon(element, name) {
  const markup = icons[name];
  if (markup) element.innerHTML = markup;
  element.setAttribute('aria-hidden', 'true');
}

export function icon(name, className) {
  const element = document.createElement('span');
  if (className) element.className = className;
  drawIcon(element, name);
  return element;
}

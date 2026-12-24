'use strict';

const $ = (selector, parent = document) => parent.querySelector(selector);
const all = (selector, parent = document) => [...parent.querySelectorAll(selector)];
const looks = all('.look');
const featured = $('#featured');
const motion = matchMedia('(prefers-reduced-motion: no-preference)');
const mobile = matchMedia('(max-width: 760px)');
const wrap = (value, length) => (value + length) % length;
const count = number => String(number).padStart(2, '0');
const menuToggle = $('.menu-toggle');
const nav = $('.nav');

function menu(open) {
  nav.classList.toggle('open', open);
  menuToggle.setAttribute('aria-expanded', String(open));
  menuToggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
}
menuToggle.onclick = () => menu(!nav.classList.contains('open'));
document.addEventListener('click', event => {
  if (!menuToggle.contains(event.target)) menu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && nav.classList.contains('open')) {
    menu(false);
    menuToggle.focus();
  }
});
mobile.addEventListener('change', () => menu(false));
$('#year').textContent = new Date().getFullYear();

const portraits = all('.portraits');
const models = all('.portrait .model');
const names = looks.map(look => $('h3', look).textContent);
let selected = 0;
const slides = [$('#featured img')];

function showLook(index) {
  selected = wrap(index, looks.length);
  if (!slides[selected]) {
    const image = models[selected].cloneNode();
    image.classList.add(looks[selected].id);
    image.loading = 'eager';
    image.alt = '';
    featured.append(image);
    slides[selected] = image;
  }
  slides.forEach((image, i) => image.classList.toggle('current', i === selected));
  featured.href = '#' + looks[selected].id;
  featured.setAttribute('aria-label', 'Discover ' + names[selected]);
  $('.look-count').textContent = count(selected + 1) + ' / ' + count(looks.length);
  $('.look-name').textContent = names[selected];
}
$('.showcase .prev').onclick = () => showLook(selected - 1);
$('.showcase .next').onclick = () => showLook(selected + 1);

const sizePanel = $('.size-panel');
const infoPanel = $('.info-panel');
function openPanel(dialog) {
  if (nav.classList.contains('open')) menuToggle.focus();
  menu(false);
  dialog.showModal();
  dialog.scrollTop = 0;
}
all('[data-size-guide], [data-info]').forEach(link => {
  link.setAttribute('aria-haspopup', 'dialog');
  link.addEventListener('click', event => {
    event.preventDefault();
    openPanel(link.hasAttribute('data-info') ? infoPanel : sizePanel);
  });
});
all('dialog').forEach(dialog => {
  $('.close', dialog).onclick = () => dialog.close();
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const {left, right, top, bottom} = dialog.getBoundingClientRect();
    if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) dialog.close();
  });
});
const cells = all('td', sizePanel);
const inches = cells.map(cell => cell.textContent);
all('[data-unit]').forEach(button => {
  button.onclick = () => {
    const cm = button.dataset.unit === 'cm';
    all('[data-unit]').forEach(unit => unit.setAttribute('aria-pressed', String(unit === button)));
    cells.forEach((cell, index) => {
      cell.textContent = cm ? inches[index].split('–').map(n => (Number(n) * 2.54).toFixed(1)).join('–') : inches[index];
    });
    $('caption', sizePanel).textContent = 'Vannriti measurements in ' + (cm ? 'centimetres' : 'inches');
  };
});

// The same portraits supply the hero, the scroll sequence and the photo viewer.
const gallery = $('.gallery');
const frame = $('.gallery-frame');
const photos = portraits.flatMap(figure => all('a', figure));
let photoIndex = 0;
function setZoom(enabled) {
  frame.setAttribute('aria-pressed', String(enabled));
  frame.setAttribute('aria-label', enabled ? 'Show full photo' : 'Zoom in on the garment');
}
function showPhoto(index) {
  photoIndex = wrap(index, photos.length);
  const i = Math.floor(photoIndex / 2);
  const detail = photoIndex % 2 === 1;
  const original = $('img', photos[photoIndex]);
  const image = new Image();
  image.src = photos[photoIndex].href;
  image.alt = original.alt;
  setZoom(false);
  frame.disabled = detail;
  if (detail) frame.setAttribute('aria-label', original.alt);
  frame.className = 'gallery-frame ' + looks[i].id + (detail ? ' closeup' : '');
  frame.replaceChildren(image);
  $('#gallery-title').textContent = names[i];
  $('.gallery-label').textContent = count(photoIndex + 1) + ' / ' + count(photos.length) + (detail ? '  ·  Up close' : '  ·  On model');
}
function viewPhoto(event, index) {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  showPhoto(index);
  openPanel(gallery);
}
photos.forEach((link, i) => {
  link.setAttribute('aria-haspopup', 'dialog');
  link.addEventListener('click', event => viewPhoto(event, i));
});
all('.open-look').forEach((link, i) => {
  link.setAttribute('aria-haspopup', 'dialog');
  link.setAttribute('aria-label', 'View ' + names[i] + ' photos');
  link.addEventListener('click', event => viewPhoto(event, i * 2));
});
frame.onclick = () => setZoom(frame.getAttribute('aria-pressed') !== 'true');
$('.prev', gallery).onclick = () => showPhoto(photoIndex - 1);
$('.next', gallery).onclick = () => showPhoto(photoIndex + 1);

// Keep vertical scrolling and pinch zoom native. Only deliberate horizontal
// swipes change a photo, and only within a carousel.
function controls(region, surface, step) {
  let start;
  let swiped = false;
  region.addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    step(event.key === 'ArrowRight' ? 1 : -1);
  });
  surface.addEventListener('touchstart', event => {
    start = event.touches.length === 1 ? event.touches[0] : null;
    swiped = false;
  }, {passive: true});
  surface.addEventListener('touchcancel', () => { start = null; });
  surface.addEventListener('touchend', event => {
    if (!start || event.touches.length) return;
    const dx = event.changedTouches[0].clientX - start.clientX;
    const dy = event.changedTouches[0].clientY - start.clientY;
    start = null;
    if (Math.abs(dx) < 42 || Math.abs(dx) < 1.5 * Math.abs(dy)) return;
    swiped = true;
    step(dx < 0 ? 1 : -1);
  }, {passive: true});
  surface.addEventListener('click', event => {
    if (swiped && event.detail) {
      event.preventDefault();
      event.stopPropagation();
      swiped = false;
    }
  }, true);
}
controls($('.showcase'), $('.portal-window'), delta => showLook(selected + delta));
controls(gallery, $('.gallery-stage'), delta => showPhoto(photoIndex + delta));

// Above tablet size, one stack of real photos stays in view beside the copy.
// Short viewports and phones keep each image in its own article.
const book = $('#collection');
const stack = $('.stack');
const swatches = all('.swatches a');
const head = $('.header');
const tabs = $('.swatches');
const wide = matchMedia('(min-width: 901px) and (min-height: 728px)');
const portal = $('.portal');
const story = $('.story');
const clamp = n => Math.min(1, Math.max(0, n));
let deck = false;
let current = -1;
let scheduled = false;
let reveals;

function highlight(index) {
  current = index;
  book.style.setProperty('--wash', getComputedStyle(looks[index]).getPropertyValue('--tint'));
  looks.forEach((look, i) => {
    const active = i === index;
    look.classList.toggle('active', active);
    portraits[i].classList.toggle('active', active);
    portraits[i].inert = deck && !active;
    if (active) swatches[i].setAttribute('aria-current', 'true');
    else swatches[i].removeAttribute('aria-current');
  });
}

function updatePosition() {
  scheduled = false;
  const height = window.innerHeight;
  const middle = (height + head.offsetHeight + tabs.offsetHeight) / 2;
  const rects = looks.map(look => look.getBoundingClientRect());
  const heroBounds = portal.getBoundingClientRect();
  const storyBounds = story.getBoundingClientRect();
  const next = rects.findIndex(rect => rect.bottom > middle);
  const active = next === -1 ? looks.length - 1 : next;
  if (current !== active) highlight(active);
  if (!motion.matches) return;

  if (heroBounds.bottom >= -80) {
    const progress = clamp(window.scrollY / height);
    portal.style.setProperty('--drift', (progress * 16) + 'px');
    portal.style.setProperty('--plant-drift', (-progress * 64) + 'px');
    portal.style.setProperty('--flight-x', (-progress * 56) + 'px');
    portal.style.setProperty('--flight-y', (progress * 116) + 'px');
  }
  if (storyBounds.top < height && storyBounds.bottom > 0) {
    const progress = clamp((height - storyBounds.top) / (storyBounds.height + height));
    story.style.setProperty('--scene-y', ((.55 - progress) * 64) + 'px');
  }
  if (rects[0].top > height || rects.at(-1).bottom < 0) return;
  rects.forEach((rect, i) => {
    const progress = (middle - rect.top) / rect.height;
    const figure = portraits[i];
    figure.style.setProperty('--inset-drift', (12 - 25 * clamp(progress)) + 'px');
    if (!deck) return;
    const turn = i === rects.length - 1 ? 0 : clamp((progress - .70) / .53);
    const exit = turn * turn * (3 - 2 * turn);
    const enter = i === 0 ? 0 : 1 - clamp((progress + .32) / .58);
    // Rotate the top print away as the next settles into the frame.
    figure.style.setProperty('--sheet-x', (-exit * 178 + enter * 3) + '%');
    figure.style.setProperty('--sheet-y', (-exit * 23 + enter * 5) + '%');
    figure.style.setProperty('--tilt', (-exit * 15 + enter * 5) + 'deg');
    figure.style.setProperty('--visibility', (1 - clamp((exit - .8) * 5)) * (1 - clamp((enter - .84) * 6.25)));
  });
}

function requestUpdate() {
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(updatePosition);
}

function layout() {
  const useMotion = motion.matches && 'IntersectionObserver' in window;
  deck = wide.matches && useMotion;
  document.body.classList.toggle('deck-mode', deck);
  document.body.classList.toggle('motion', useMotion);
  portraits.forEach((figure, i) => {
    figure.classList.add(looks[i].id);
    if (deck) {
      stack.append(figure);
      figure.style.zIndex = looks.length - i;
    } else {
      looks[i].prepend(figure);
      figure.removeAttribute('style');
    }
  });
  reveals?.disconnect();
  if (useMotion) {
    reveals = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('in-view');
          reveals.unobserve(entry.target);
        }
      }
    }, {rootMargin: '0px 0px -6% 0px'});
    all('.reveal, .look').forEach(element => reveals.observe(element));
  }
  current = -1;
  updatePosition();
}
motion.addEventListener('change', layout);
wide.addEventListener('change', layout);
window.addEventListener('resize', requestUpdate);
window.addEventListener('scroll', requestUpdate, {passive: true});
window.addEventListener('pageshow', requestUpdate);
layout();
document.fonts.ready.then(requestUpdate);

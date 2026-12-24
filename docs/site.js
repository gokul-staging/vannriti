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
  if (open) $('a', nav).focus({preventScroll: true});
}
menuToggle.onclick = () => menu(!nav.classList.contains('open'));
document.addEventListener('click', event => {
  if (nav.classList.contains('open') && !menuToggle.contains(event.target)) menu(false);
});
document.addEventListener('focusin', event => {
  if (nav.classList.contains('open') && !nav.contains(event.target) && event.target !== menuToggle) menu(false);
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
if (looks.length === 1) all('.photo-controls .round').forEach(button => button.hidden = true);

function showLook(index) {
  selected = wrap(index, looks.length);
  if (!slides[selected]) {
    const image = models[selected].cloneNode();
    image.classList.add(...looks[selected].classList);
    image.classList.remove('look', 'active', 'in-view');
    image.loading = 'eager';
    image.alt = '';
    featured.append(image);
    slides[selected] = image;
  }
  slides.forEach((image, i) => {
    image.classList.toggle('current', i === selected);
    image.setAttribute('aria-hidden', String(i !== selected));
  });
  featured.href = '#' + looks[selected].id;
  featured.setAttribute('aria-label', 'Discover ' + names[selected]);
  $('.look-count').textContent = count(selected + 1) + ' / ' + count(looks.length);
  $('.look-name').textContent = names[selected];
}
$('.showcase .prev').onclick = () => showLook(selected - 1);
$('.showcase .next').onclick = () => showLook(selected + 1);

const sizePanel = $('.size-panel');
const infoPanel = $('.info-panel');
const finder = $('.finder');
const findButton = $('.find-print');
function openPanel(dialog) {
  if (nav.classList.contains('open')) menuToggle.focus();
  menu(false);
  dialog.showModal();
  dialog.scrollTop = 0;
}
function dismissPanel(dialog) {
  dialog.close();
  // Only a user dismissal clears the picker URL. A deferred close event from
  // following a result must never erase a newer navigation back to the picker.
  if (dialog === finder && location.hash === '#' + finder.id) {
    history.replaceState(history.state, '', location.pathname + location.search);
    findButton.focus({preventScroll: true});
  }
}
all('[data-size-guide], [data-info]').forEach(link => {
  link.setAttribute('aria-haspopup', 'dialog');
  link.addEventListener('click', event => {
    event.preventDefault();
    openPanel(link.hasAttribute('data-info') ? infoPanel : sizePanel);
  });
});
all('dialog').forEach(dialog => {
  $('.close', dialog).onclick = () => dismissPanel(dialog);
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    dismissPanel(dialog);
  });
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const {left, right, top, bottom} = dialog.getBoundingClientRect();
    if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) dismissPanel(dialog);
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

// Each choice stays on the device. Reuse the same fabric crops as the lookbook.
const matchLink = $('.see-match');
const finderBack = $('.finder-back');
const finderSteps = all('.finder-step');
const printChoices = all('[data-print]');
function setCard(link, look) {
  link.href = look.dataset.card;
  link.download = 'Vannriti-' + $('h3', look).textContent + '.jpg';
}
function findStep(name) {
  for (const step of finderSteps) step.hidden = step.dataset.step !== name;
  finderBack.hidden = name === 'cut';
  finderBack.onclick = () => findStep(name === 'result' ? 'colour' : 'cut');
  if (!finder.open) openPanel(finder);
  finder.scrollTop = 0;
  $('.finder-step:not([hidden]) h2', finder).focus({preventScroll: true});
}
findButton.hidden = finder.hasAttribute('data-disabled');
findButton.onclick = $('.restart').onclick = () => findStep('cut');
all('[data-options]').forEach(button => {
  button.onclick = () => {
    const choices = button.dataset.options.split(' ');
    for (const choice of printChoices) {
      choice.hidden = !choices.includes(choice.dataset.print);
      const sample = $('.sample', choice);
      if (choice.hidden || sample.childElementCount) continue;
      const source = portraits[looks.findIndex(look => look.id === choice.dataset.print)];
      const image = $('.detail img', source).cloneNode();
      image.alt = '';
      image.loading = 'eager';
      sample.append(image);
    }
    findStep('colour');
  };
});
printChoices.forEach(choice => {
  const look = document.getElementById(choice.dataset.print);
  const name = $('h3', look).textContent;
  choice.onclick = () => {
    const download = $('.save-card', finder);
    setCard(download, look);
    $('.postcard').src = download.href;
    $('.postcard').alt = models[looks.indexOf(look)].alt;
    $('.sr-only', finder).textContent = name;
    matchLink.href = '#' + look.id;
    $('span', matchLink).textContent = 'See ' + name;
    findStep('result');
  };
});
matchLink.onclick = event => {
  if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) finder.close();
};
function followFinderLink() {
  if (findButton.hidden) return;
  if (location.hash === '#' + finder.id) findStep('cut');
  else if (finder.open) finder.close();
}
window.addEventListener('hashchange', followFinderLink);

// The same portraits supply the hero, the scroll sequence and the photo viewer.
const gallery = $('.gallery');
const frame = $('.gallery-frame');
const photos = portraits.flatMap(figure => all('a', figure));
const photoLooks = photos.map(link => portraits.indexOf(link.closest('.portraits')));
const shareStatus = $('.share-status');
const shareUrl = $('.share-url');
const shareLook = $('.share-look');
let photoIndex = 0;
let noticeTimeout;
function resetShare() {
  clearTimeout(noticeTimeout);
  shareStatus.textContent = '';
  shareUrl.hidden = true;
}
gallery.addEventListener('close', resetShare);
shareLook.onclick = async () => {
  resetShare();
  const index = photoLooks[photoIndex];
  const url = new URL('#' + looks[index].id, $('link[rel="canonical"]').href).href;
  if (navigator.share) {
    try {
      await navigator.share({title: names[index] + ' by Vannriti', url});
      return;
    } catch (error) {
      if (error.name === 'AbortError') return;
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    shareStatus.textContent = names[index] + ' link copied';
    noticeTimeout = setTimeout(resetShare, 2600);
  } catch {
    shareUrl.value = url;
    shareUrl.hidden = false;
    shareUrl.focus();
    shareUrl.select();
  }
};
function setZoom(enabled) {
  frame.setAttribute('aria-pressed', String(enabled));
  frame.setAttribute('aria-label', enabled ? 'Show full photo' : 'Zoom in on the garment');
}
function showPhoto(index) {
  photoIndex = wrap(index, photos.length);
  const i = photoLooks[photoIndex];
  const detail = photos[photoIndex].classList.contains('detail');
  const extra = photos[photoIndex].classList.contains('extra-photo');
  const original = $('img', photos[photoIndex]);
  const image = new Image();
  image.src = photos[photoIndex].href;
  image.alt = original?.alt || photos[photoIndex].dataset.alt;
  setZoom(false);
  frame.disabled = detail;
  if (detail) frame.setAttribute('aria-label', original.alt);
  frame.className = 'gallery-frame ' + looks[i].id + (detail ? ' closeup' : '');
  frame.classList.toggle('cropped-fabric', looks[i].classList.contains('cropped-fabric'));
  frame.classList.toggle('cropped-model', extra || looks[i].classList.contains('cropped-model'));
  frame.replaceChildren(image);
  $('#gallery-title').textContent = names[i];
  resetShare();
  setCard($('.save-card', gallery), looks[i]);
  $('.gallery-label').textContent = count(photoIndex + 1) + ' / ' + count(photos.length) + (detail ? '  ·  Up close' : extra ? '  ·  Gallery' : '  ·  On model');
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
  link.addEventListener('click', event => viewPhoto(event, photoLooks.indexOf(i)));
});
frame.onclick = () => setZoom(frame.getAttribute('aria-pressed') !== 'true');
$('.prev', gallery).onclick = () => showPhoto(photoIndex - 1);
$('.next', gallery).onclick = () => showPhoto(photoIndex + 1);

// Keep vertical scrolling and pinch zoom native. Only deliberate horizontal
// swipes change a photo, and only within a carousel.
function controls(region, surface, step) {
  let start;
  let lastSwipe = -Infinity;
  region.addEventListener('keydown', event => {
    if (event.target === shareUrl) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    step(event.key === 'ArrowRight' ? 1 : -1);
  });
  surface.addEventListener('touchstart', event => {
    start = event.touches.length === 1 ? event.touches[0] : null;
    lastSwipe = -Infinity;
  }, {passive: true});
  surface.addEventListener('touchcancel', () => { start = null; });
  surface.addEventListener('touchend', event => {
    if (!start || event.touches.length) return;
    const dx = event.changedTouches[0].clientX - start.clientX;
    const dy = event.changedTouches[0].clientY - start.clientY;
    start = null;
    if (Math.abs(dx) < 42 || Math.abs(dx) < 1.5 * Math.abs(dy)) return;
    lastSwipe = performance.now();
    step(dx < 0 ? 1 : -1);
  }, {passive: true});
  surface.addEventListener('click', event => {
    if (performance.now() - lastSwipe < 400 && event.detail) {
      event.preventDefault();
      event.stopPropagation();
      lastSwipe = -Infinity;
    }
  }, true);
}
controls($('.showcase'), $('.portal-window'), delta => showLook(selected + delta));
controls(gallery, $('.gallery-stage'), delta => showPhoto(photoIndex + delta));

// Customer messages and photographs stay separate. Each opens the exact
// original, and the carousel never advances while someone is reading.
const reviews = $('#reviews');
if (reviews) {
  const viewer = $('.review-viewer');
  const notes = all('.customer-note', reviews);
  const messages = all('[data-view="message"]', reviews);
  const photos = all('[data-view="photo"]', reviews);
  const book = $('.review-book', reviews);
  const roll = $('.photo-roll', reviews);
  const indicator = $('.review-controls', reviews);
  let currentNote = 0;
  let viewing = [], viewingIndex = 0;
  function showNote(index) {
    currentNote = wrap(index,notes.length);
    notes.forEach((item,i) => {
      item.hidden = i !== currentNote;
    });
    if (indicator) {
      $('.review-progress b', indicator).textContent = count(currentNote + 1);
      $('.progress-thread', indicator).style.setProperty('--complete', (currentNote / (notes.length - 1) * 100)+'%');
    }
  }
  function bindArrows(container,step) {
    $('.prev',container).onclick = () => step(-1);
    $('.next',container).onclick = () => step(1);
  }
  if (indicator) {
    book.classList.add('ready');
    indicator.hidden = false;
    showNote(0);
    const turn = delta => {
      const focusMoved = notes[currentNote].contains(document.activeElement);
      showNote(currentNote + delta);
      if(focusMoved) messages[currentNote].focus({preventScroll:true});
    };
    bindArrows(indicator,turn);
    controls(book,$('.review-strip',book),turn);
  }
  if (roll) {
    const arrows = $('.album-arrows',reviews);
    function resizeRoll() {
      const overflow = roll.scrollWidth > roll.clientWidth + 2;
      arrows.hidden = !overflow;
      roll.tabIndex = overflow ? 0 : -1;
    }
    resizeRoll();
    if ('ResizeObserver' in window) {
      const observer = new ResizeObserver(resizeRoll);
      observer.observe(roll);
      photos.forEach(photo=>observer.observe(photo));
    } else window.addEventListener('resize', resizeRoll);
    photos.forEach(photo=>$('img',photo).addEventListener('load',resizeRoll));
    bindArrows(arrows,delta=>{
      const max = roll.scrollWidth-roll.clientWidth;
      const cards = all('.snapshot',roll);
      const first = cards[0].offsetLeft;
      const stops = [0,...cards.slice(1).map(photo=>Math.min(max,photo.offsetLeft-first)),max];
      const left = delta===1 ? stops.find(x=>x>roll.scrollLeft+3)??0 :
        stops.reverse().find(x=>x<roll.scrollLeft-3)??max;
      roll.scrollTo({left,behavior:motion.matches?'smooth':'instant'});
    });
  }
  function viewOriginal(index) {
    viewingIndex = wrap(index,viewing.length);
    const source = viewing[viewingIndex];
    const image = $('img',source).cloneNode();
    image.loading = 'eager';
    $('.review-full',viewer).replaceChildren(image);
    $('.viewer-title',viewer).textContent = source.dataset.title;
    $('.original-link',viewer).href = source.href;
    const kind = viewing===messages?'Message':'Photo';
    $('.viewer-actions span',viewer).textContent = kind+' '+count(viewingIndex+1)+' / '+count(viewing.length);
    all('.viewer-actions button',viewer).forEach(button=>button.hidden=viewing.length===1);
    viewer.setAttribute('aria-label',kind+' · '+source.dataset.title);
    if(!viewer.open)openPanel(viewer);
  }
  for (const group of [messages,photos]) group.forEach((link,i)=>{
    const open = event => {
      if(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      viewing=group;
      viewOriginal(i);
    };
    link.setAttribute('aria-haspopup','dialog');
    link.addEventListener('click',open);
    if(group===messages) {
      const textLink = $('.read-note',notes[i]);
      textLink.setAttribute('aria-haspopup','dialog');
      textLink.addEventListener('click',open);
    }
  });
  const step = delta => { if(viewing.length>1) viewOriginal(viewingIndex+delta); };
  bindArrows(viewer,step);
  controls(viewer,$('.review-full',viewer),step);
  viewer.addEventListener('close',()=>{
    $('.review-full',viewer).replaceChildren();
  });
}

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
  const tab = swatches[index];
  if (tabs.scrollWidth > tabs.clientWidth && (tab.offsetLeft < tabs.scrollLeft ||
    tab.offsetLeft + tab.offsetWidth > tabs.scrollLeft + tabs.clientWidth)) {
    tabs.scrollLeft = tab.offsetLeft - (tabs.clientWidth - tab.offsetWidth) / 2;
  }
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
      for (const prop of ['z-index','--inset-drift','--sheet-x','--sheet-y','--tilt','--visibility']) {
        figure.style.removeProperty(prop);
      }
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
// Shared links land immediately on the chosen look. Animate later in-page jumps.
window.addEventListener('pageshow', () => {
  requestUpdate();
  requestAnimationFrame(() => document.documentElement.classList.add('loaded'));
});
layout();
followFinderLink();
document.fonts.ready.then(requestUpdate);

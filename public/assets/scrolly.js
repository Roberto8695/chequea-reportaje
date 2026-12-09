const sections = [...document.querySelectorAll('.scrolly')].map((section) => ({
  section,
  stage: section.querySelector('.sticky-stage'),
  steps: [...section.querySelectorAll('[data-step]')],
  panes: [...section.querySelectorAll('[data-media]')],
  active: 0,
  near: false,
}));

const compact = matchMedia('(max-width: 860px), (max-height: 570px)');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const animations = new WeakMap();
let playingScene = null;
let scheduled = false;

function frameFor(slot) {
  const frame = document.createElement('iframe');
  frame.src = slot.dataset.src;
  frame.title = slot.dataset.title;
  frame.allow = 'fullscreen; encrypted-media; picture-in-picture';
  frame.allowFullscreen = true;
  if (slot.hasAttribute('data-auto-height')) {
    frame.style.height = Math.max(360, Math.min(760, innerHeight * 0.72)) + 'px';
    frame.addEventListener('load', () => {
      const content = frame.contentDocument;
      if (!content) return;
      const fitHeight = () => {
        const height = Math.max(
          content.documentElement.scrollHeight,
          content.body?.scrollHeight ?? 0,
        );
        if (height > 0) frame.style.height = height + 'px';
      };
      const observer = new ResizeObserver(fitHeight);
      if (content.body) observer.observe(content.body);
      const panels = content.querySelector('#panels');
      if (panels) observer.observe(panels);
      content.defaultView?.addEventListener('resize', fitHeight);
      fitHeight();
    }, { once: true });
  }
  return frame;
}

function flourishFor(slot) {
  const embed = document.createElement('div');
  const type = slot.dataset.flourishType === 'scatter' ? 'scatter' : 'chart';
  embed.className = 'flourish-embed flourish-' + type;
  embed.dataset.src = slot.dataset.flourish;
  embed.dataset.flourishMount = '';
  slot.append(embed);

  const script = document.createElement('script');
  script.src = 'https://public.flourish.studio/resources/embed.js';
  script.async = true;
  script.addEventListener('error', () => {
    slot.dataset.failed = 'true';
    embed.remove();
  }, { once: true });
  embed.append(script);

  const fallback = document.createElement('noscript');
  const image = document.createElement('img');
  image.src = 'https://public.flourish.studio/' + slot.dataset.flourish + '/thumbnail';
  image.setAttribute('width', '100%');
  image.alt = type + ' visualization';
  fallback.append(image);
  embed.append(fallback);
}

function videoFor(slot) {
  const player = document.createElement('div');
  player.className = 'video-player';
  const surface = document.createElement('div');
  surface.className = 'video-surface';
  const video = document.createElement('video');
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'video-toggle';
  const describeAction = () => toggle.setAttribute('aria-label', video.paused ? 'Reproducir video' : 'Pausar video');
  toggle.addEventListener('click', () => {
    if (video.paused) video.play().catch(() => {});
    else video.pause();
  });
  for (const event of ['play', 'pause', 'ended']) video.addEventListener(event, describeAction);
  describeAction();
  const progress = document.createElement('progress');
  progress.className = 'video-progress';
  progress.max = 1;
  progress.value = 0;
  progress.setAttribute('aria-label', 'Progreso de reproducción del video');
  const fallbackDuration = Number(slot.dataset.duration);
  function updateProgress() {
    const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : fallbackDuration;
    progress.value = video.ended ? 1 : duration > 0 ? Math.min(1, video.currentTime / duration) : 0;
  }
  for (const event of ['loadedmetadata', 'durationchange', 'timeupdate', 'seeking', 'ended']) {
    video.addEventListener(event, updateProgress);
  }
  video.playsInline = true;
  video.loop = true;
  video.defaultMuted = true;
  video.muted = true;
  video.preload = 'auto';
  video.setAttribute('aria-label', slot.dataset.title);
  if (slot.dataset.poster) video.poster = slot.dataset.poster;
  video.src = slot.dataset.video;
  video.addEventListener('error', () => {
    slot.dataset.failed = 'true';
    player.remove();
  }, { once: true });
  surface.append(video, toggle);
  if (slot.hasAttribute('data-audio')) {
    const sound = document.createElement('button');
    sound.type = 'button';
    sound.className = 'video-sound';
    const updateSound = () => {
      sound.textContent = video.muted ? 'Activar sonido' : 'Silenciar';
    };
    sound.addEventListener('click', () => {
      video.muted = !video.muted;
      if (!video.muted && video.paused) video.play().catch(() => {});
    });
    video.addEventListener('volumechange', updateSound);
    updateSound();
    surface.append(sound);
  }
  player.append(surface, progress);
  return player;
}

function mount(pane) {
  const slot = pane.querySelector('.frame-slot');
  if (!slot || slot.dataset.failed || slot.querySelector('iframe, video, [data-flourish-mount]')) return;
  if (slot.dataset.flourish) flourishFor(slot);
  else slot.append(slot.dataset.video ? videoFor(slot) : frameFor(slot));
}

function unmount(pane) {
  if (pane.querySelector('[data-flourish-mount]')) return;
  const player = pane.querySelector('iframe, video');
  if (player instanceof HTMLVideoElement) {
    player.pause();
    player.closest('.video-player').remove();
  } else player?.remove();
}

function cancelTransition(pane) {
  animations.get(pane)?.cancel();
  animations.delete(pane);
}

function animate(pane, keyframes, onFinish = () => {}, duration = 370) {
  const animation = pane.animate(keyframes, { duration, easing: 'ease-in-out', fill: 'both' });
  animations.set(pane, animation);
  animation.finished.then(() => {
    if (animations.get(pane) !== animation) return;
    onFinish();
    cancelTransition(pane);
  }, () => {});
}

function selectScene(sequence, index) {
  const next = sequence.panes[index];
  mount(next);
  if (index === sequence.active) return;

  const previous = sequence.panes[sequence.active];
  sequence.active = index;
  for (const pane of sequence.panes) {
    if (pane === next || !pane.hasAttribute('data-leaving')) continue;
    cancelTransition(pane);
    pane.hidden = true;
    delete pane.dataset.leaving;
    unmount(pane);
  }
  cancelTransition(previous);
  cancelTransition(next);
  previous.querySelector('video')?.pause();
  previous.inert = true;
  previous.setAttribute('aria-hidden', 'true');
  next.hidden = false;
  next.inert = false;
  next.removeAttribute('aria-hidden');
  delete next.dataset.leaving;

  const retire = () => {
    previous.hidden = true;
    delete previous.dataset.leaving;
    unmount(previous);
  };
  if (reduced.matches) {
    retire();
  } else {
    const previousVideo = previous.querySelector('video');
    const incomingVideo = next.querySelector('video');
    if (previousVideo && incomingVideo) {
      const transition = String((sequence.transition ?? 0) + 1);
      sequence.transition = Number(transition);
      previous.dataset.leaving = transition;
      const start = () => {
        clearTimeout(timeout);
        incomingVideo.removeEventListener('loadeddata', start);
        if (previous.dataset.leaving !== transition) return;
        if (reduced.matches) retire();
        else animate(previous, [{ opacity: 1 }, { opacity: 0 }], retire, 850);
      };
      const timeout = setTimeout(start, 650);
      if (incomingVideo.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) start();
      else incomingVideo.addEventListener('loadeddata', start, { once: true });
      return;
    }
    previous.dataset.leaving = '';
    animate(previous, [{ opacity: 1 }, { opacity: 0 }], retire);
    animate(next, [{ opacity: .65, transform: 'translateY(5px)' }, { opacity: 1, transform: 'translateY(0)' }]);
  }
}

function autoplay(video) {
  if (video === playingScene) return;
  playingScene?.pause();
  playingScene = video;
  if (video) {
    video.muted = true;
    video.play().catch(() => {});
  }
}

function refresh() {
  scheduled = false;
  let videoOnScreen = null;
  for (const sequence of sections) {
    const rect = sequence.section.getBoundingClientRect();
    const near = rect.bottom > 0 && rect.top < innerHeight + 190;
    if (!near) {
      if (sequence.near) sequence.panes.forEach(unmount);
      sequence.near = false;
      continue;
    }
    sequence.near = true;
    const stageTop = Number.parseFloat(getComputedStyle(sequence.stage).top);
    const trigger = compact.matches
      ? stageTop + sequence.stage.offsetHeight + 24
      : Math.min(innerHeight * .4, 340);
    const positions = sequence.steps.map((step) => step.getBoundingClientRect().top);
    let index = 0;
    while (positions[index + 1] <= trigger) index++;
    selectScene(sequence, index);

    const pane = sequence.panes[index];
    const next = sequence.panes[index + 1];
    if (next && positions[index + 1] < innerHeight + 140 && !next.hasAttribute('data-leaving')) mount(next);
    if (!document.hidden && positions[index] <= trigger && rect.bottom > trigger) {
      const stageRect = sequence.stage.getBoundingClientRect();
      if (stageRect.bottom > stageTop + 24) videoOnScreen = pane.querySelector('video');
    }
  }
  autoplay(videoOnScreen);
}

function schedule() {
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(refresh);
}

for (const pane of document.querySelectorAll('.scene-image')) {
  const pictures = [...pane.querySelectorAll('.picture')];
  if (pictures.length < 2) continue;
  const count = pane.querySelector('[data-count]');
  let active = 0;
  const change = (direction) => {
    pictures[active].hidden = true;
    active = (active + direction + pictures.length) % pictures.length;
    pictures[active].hidden = false;
    count.textContent = (active + 1) + ' / ' + pictures.length;
  };
  pane.querySelector('[data-prev]').addEventListener('click', () => change(-1));
  pane.querySelector('[data-next]').addEventListener('click', () => change(1));
}

function revealWordCloud(image, id) {
  const namespace = 'http://www.w3.org/2000/svg';
  function element(tag, attributes) {
    const node = document.createElementNS(namespace, tag);
    for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
    return node;
  }
  const { naturalWidth: width, naturalHeight: height } = image;
  const picture = image.parentElement;
  const svg = element('svg', { class: 'word-cloud-reveal', viewBox: `0 0 ${width} ${height}`, 'aria-hidden': 'true' });
  const area = { width, height };
  const mask = element('mask', { id, x: 0, y: 0, ...area, maskUnits: 'userSpaceOnUse' });
  const regions = JSON.parse(image.dataset.wordReveal);
  regions.forEach(([x, y, width, height], index) => {
    const word = element('rect', { x, y, width, height, fill: 'white' });
    word.style.animationDelay = `${100 + index * 145}ms`;
    mask.append(word);
  });
  const finish = element('rect', { ...area, fill: 'white' });
  finish.style.animationDelay = `${100 + regions.length * 145}ms`;
  finish.addEventListener('animationend', () => {
    picture.classList.remove('revealing-words');
    svg.remove();
  }, { once: true });
  mask.append(finish);
  svg.append(mask, element('rect', { ...area, fill: 'white' }),
    element('image', { ...area, href: image.currentSrc, mask: `url(#${id})` }));
  picture.append(svg);
  picture.classList.add('revealing-words');
}

if (!reduced.matches && 'IntersectionObserver' in window) {
  const clouds = [...document.querySelectorAll('img[data-word-reveal]')];
  const cloudObserver = new IntersectionObserver((entries, observer) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      observer.unobserve(target);
      const image = target.querySelector('img[data-word-reveal]');
      image.decode().then(() => {
        if (!reduced.matches) revealWordCloud(image, 'word-cloud-mask-' + clouds.indexOf(image));
      }).catch(() => {});
    }
  }, { threshold: .35 });
  clouds.forEach((image) => cloudObserver.observe(image.parentElement));
}

if (!reduced.matches && 'IntersectionObserver' in window) {
  const markerObserver = new IntersectionObserver((entries, observer) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      target.classList.remove('awaiting-marker');
      target.classList.add('marker-revealed');
      observer.unobserve(target);
    }
  }, { threshold: .45 });
  document.querySelectorAll('.editorial-marker').forEach((marker) => {
    marker.classList.add('awaiting-marker');
    markerObserver.observe(marker);
  });
}

if (sections.length) {
  for (const sequence of sections) {
    const pane = sequence.panes[0];
    if (pane?.querySelector('.frame-slot[data-eager]')) mount(pane);
  }
  addEventListener('scroll', schedule, { passive: true });
  addEventListener('resize', schedule);
  addEventListener('pageshow', schedule);
  document.addEventListener('visibilitychange', schedule);
  schedule();
}

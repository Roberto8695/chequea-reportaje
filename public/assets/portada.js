const canvas = document.querySelector('.network-canvas');
const context = canvas?.getContext('2d');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const headline = document.querySelector('.network-cover h1');
const scrollLink = document.querySelector('.cover-scroll');
const article = document.getElementById('lectura');

scrollLink?.addEventListener('click', (event) => {
  if (!article || reduced.matches || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  if (location.hash !== scrollLink.hash) history.pushState(null, '', scrollLink.hash);
  article.focus({ preventScroll: true });
  article.scrollIntoView({ behavior: 'smooth', block: 'start' });
});

function typeTitle(title) {
  const text = title.textContent;
  const visual = document.createElement('span');
  visual.setAttribute('aria-hidden', 'true');
  const parts = Array.from(text, (character) => {
    if (/\s/u.test(character)) return document.createTextNode(character);
    const letter = document.createElement('span');
    letter.className = 'cover-letter';
    letter.textContent = character;
    return letter;
  });
  visual.append(...parts);
  title.setAttribute('aria-label', text);
  title.replaceChildren(visual);
  let start;
  let count = 0;
  let current;

  function write(now) {
    start ??= now;
    const next = Math.min(parts.length, 1 + Math.floor((now - start) / 26));
    if (reduced.matches || next === parts.length) {
      title.textContent = text;
      title.removeAttribute('aria-label');
      return;
    }
    while (count < next) {
      const letter = parts[count++];
      if (!(letter instanceof HTMLElement)) continue;
      current?.classList.remove('is-current');
      letter.classList.add('is-typed', 'is-current');
      current = letter;
    }
    requestAnimationFrame(write);
  }
  requestAnimationFrame(write);
}

if (headline && !reduced.matches) typeTitle(headline);

if (context) {
  const animationDuration = 4500;
  const cyan = '#20e2ff';
  const pink = '#ff2768';
  const nodes = [
    [-.36, -.28], [-.23, -.35], [.21, -.32], [.36, -.17], [.44, .04],
    [.29, -.04], [-.21, -.04], [-.42, .05], [-.22, -.21], [-.08, -.31],
    [.19, -.19], [-.12, -.08], [.055, -.20], [-.46, -.14], [.43, -.07],
  ];
  const links = [[0, 1], [0, 8], [0, 13], [1, 2], [1, 9], [2, 3], [2, 9],
    [3, 14], [3, 10], [4, 5], [4, 10], [4, 14], [5, 6], [5, 11], [6, 7],
    [6, 11], [7, 8], [7, 13], [8, 12], [8, 9], [9, 12], [10, 12], [11, 12], [10, 14]];
  const botNodes = new Set([0, 2, 4, 6, 9, 12]);
  let width = 0;
  let height = 0;
  let time = 0;
  let last = 0;
  let frame = 0;
  let visible = true;
  const shouldAnimate = () => visible && !reduced.matches && time < animationDuration;

  function draw() {
    if (!width || !height) return;
    const t = time / 1000;
    const unit = Math.min(width, height) / 1000;
    context.clearRect(0, 0, width, height);
    const points = nodes.map(([x, y], i) => [
      width * (.5 + x + Math.sin(t * .63 + i * .47) * .01),
      height * (.5 + y + Math.cos(t * .58 + i * .6) * .012),
    ]);
    context.lineWidth = Math.max(1, unit);
    links.forEach(([start, end], i) => {
      const [ax, ay] = points[start];
      const [bx, by] = points[end];
      context.beginPath();
      context.moveTo(ax, ay);
      context.lineTo(bx, by);
      context.strokeStyle = i % 4 === 0 ? '#ff276850' : '#20e2ff56';
      context.stroke();
      const progress = (t * (.16 + (i % 3) * .065) + i * .117) % 1;
      context.beginPath();
      context.arc(ax + (bx - ax) * progress, ay + (by - ay) * progress, Math.max(1.4, 2.6 * unit), 0, Math.PI * 2);
      context.fillStyle = i % 4 === 0 ? pink : cyan;
      context.fill();
    });
    points.forEach(([x, y], i) => {
      const color = i % 3 === 0 ? pink : cyan;
      context.fillStyle = color;
      if (!botNodes.has(i)) {
        context.beginPath();
        context.arc(x, y, Math.max(1.8, 3.1 * unit), 0, Math.PI * 2);
        context.fill();
        return;
      }
      const width = (i === 12 ? 47 : 31) * unit;
      context.shadowColor = color;
      context.shadowBlur = 14 * unit;
      context.beginPath();
      context.roundRect(x - width / 2, y - width * .35, width, width * .7, 5 * unit);
      context.fillStyle = '#021c3d';
      context.strokeStyle = color;
      context.fill();
      context.stroke();
      context.shadowBlur = 0;
      context.fillStyle = color;
      context.fillRect(x - width * .22, y - 3 * unit, width * .14, width * .14);
      context.fillRect(x + width * .08, y - 3 * unit, width * .14, width * .14);
    });
  }

  function loop(now) {
    frame = 0;
    if (last) time = Math.min(animationDuration, time + now - last);
    last = now;
    draw();
    if (shouldAnimate()) frame = requestAnimationFrame(loop);
  }

  function sync() {
    if (shouldAnimate()) {
      if (!frame) { last = 0; frame = requestAnimationFrame(loop); }
    } else {
      cancelAnimationFrame(frame);
      frame = 0;
      draw();
    }
  }

  new ResizeObserver(() => {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const resolution = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * resolution);
    canvas.height = Math.round(height * resolution);
    context.setTransform(resolution, 0, 0, resolution, 0, 0);
    draw();
  }).observe(canvas);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }).observe(canvas);
  reduced.addEventListener('change', sync);
  sync();
}

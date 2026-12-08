import { useEffect, useRef } from 'react';

// The hero is a wall of one person's details. A wave turns every tile face down; a pointer lifts a few and they cover
// again on their own, each with a moment of green as it closes. Fictional data, labelled as such.
// Shade follows the exposure ramp: brighter is more sensitive.
const details = [
  ['Name', 'Maya', 1], ['Surname', 'Ellis', 1], ['City', 'Bristol', 0],
  ['Address', '12 Example Ln', 3], ['Phone', '07700 900123', 3],
  ['Email', 'maya.e@…', 2], ['Born', '14·03·1989', 3],
  ['IBAN', '•••• 4417', 4], ['Password', 'sunflower1', 4],
  ['IP', '203.0.113.7', 1], ['Employer', 'Northfield Ltd', 1],
  ['Plate', 'KX19 ABC', 2], ['Card', '•••• 0921', 4],
  ['Handle', '@maya_e', 1], ['NI number', 'QQ 12 34 56 C', 4],
  ['Wi-Fi', 'Ellis_Home', 1], ['Mother’s name', 'Ruth', 3],
  ['Gym', 'Mon 06:30', 0], ['Bank', 'Harbour Bank', 2],
  ['School', 'St Anne’s', 2], ['Postcode', 'BS1 4XX', 2],
  ['Doctor', 'Clifton Surgery', 3], ['Salary', '£41k', 3],
  ['Partner', 'Tom Ellis', 2],
] as const;

const wave = 40; // ms per diagonal
const reach = 110; // px around the pointer
const lifted = 900; // ms a lifted tile stays up
const shuffle = 1600; // ms between ambient leaks

interface Tile { el: HTMLElement; row: number; col: number; covered: boolean; timer: number }

export default function HeroTiles() {
  const mosaic = useRef<HTMLDivElement>(null);
  const count = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const grid = mosaic.current!;
    const hero = grid.parentElement!;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    let tiles: Tile[] = [];
    let cols = 0, rows = 0, size = 88, gap = 2, covered = 0;
    let timers: number[] = [];
    let frame = 0, visible = true, running = false;
    let pointer: { x: number; y: number } | null = null, moved = 0;
    let open = { x: 0, y: 0, w: 0, h: 0 }, shown: Tile[] = [];

    // Same wall on every load: a fixed seed, not Math.random.
    let seed = 7;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

    function tally(change: number) {
      covered += change;
      if (count.current) count.current.textContent = String(covered);
    }

    function build(startCovered: boolean) {
      const style = getComputedStyle(grid);
      size = parseFloat(style.getPropertyValue('--hero-tile'));
      gap = parseFloat(style.columnGap) || 0;
      const box = grid.getBoundingClientRect();
      cols = Math.ceil(box.width / (size + gap));
      rows = Math.ceil(box.height / (size + gap));
      grid.style.setProperty('--cols', String(cols));
      seed = 7;
      const html: string[] = [];
      for (let i = 0; i < cols * rows; i++) {
        const filled = rand() < .55;
        const [label, value, shade] = details[Math.floor(rand() * details.length)];
        const plain = Math.floor(rand() * 3);
        const face = filled ? `<small>${label}</small><b>${value}</b>` : '';
        html.push(`<div class="hero-tile${startCovered ? ' is-covered' : ''}"><div class="hero-tile-turn"><div class="hero-tile-face" data-shade="${filled ? shade : plain}">${face}</div><div class="hero-tile-back"></div></div></div>`);
      }
      grid.innerHTML = html.join('');
      tiles = [...grid.children].map((el, i) => ({ el: el as HTMLElement, row: Math.floor(i / cols), col: i % cols, covered: startCovered, timer: 0 }));
      covered = 0;
      tally(startCovered ? tiles.length : 0);
      measure();
    }

    // The part of the wall the headline panel leaves uncovered: to its right on wide screens, above it on phones.
    // Ambient leaks and the idle sweep stay there, where someone can see them.
    function measure() {
      const box = grid.getBoundingClientRect();
      const panel = hero.querySelector('.hero-panel')?.getBoundingClientRect();
      const step = size + gap;
      if (!panel) open = { x: 0, y: 0, w: box.width, h: box.height };
      else if (panel.width < box.width * .7) open = { x: panel.right - box.left, y: 0, w: box.right - panel.right, h: box.height };
      else open = { x: 0, y: 0, w: box.width, h: panel.top - box.top };
      shown = tiles.filter(tile => {
        const x = tile.col * step + size / 2, y = tile.row * step + size / 2;
        return x > open.x && x < open.x + open.w && y > open.y && y < open.y + open.h;
      });
    }

    function cover(tile: Tile, value: boolean, flash = false) {
      if (tile.covered === value) return;
      tile.covered = value;
      tile.el.classList.toggle('is-covered', value);
      tally(value ? 1 : -1);
      if (!value || !flash) return;
      // Green arrives once the flip has landed, then fades.
      later(() => {
        tile.el.classList.add('is-fixed');
        later(() => tile.el.classList.remove('is-fixed'), 260);
      }, 520);
    }

    function later(fn: () => void, ms: number) { timers.push(window.setTimeout(fn, ms)); }

    function lift(tile: Tile, ms: number) {
      window.clearTimeout(tile.timer);
      cover(tile, false);
      tile.timer = window.setTimeout(() => { tile.timer = 0; cover(tile, true, true); }, ms);
    }

    function ambient() {
      const pool = shown.filter(tile => tile.covered && !tile.timer);
      const tile = pool[Math.floor(Math.random() * pool.length)];
      if (tile) lift(tile, 1500);
      later(ambient, shuffle);
    }

    function probe(x: number, y: number, radius: number) {
      const step = size + gap;
      const c0 = Math.max(0, Math.floor((x - radius) / step)), c1 = Math.min(cols - 1, Math.floor((x + radius) / step));
      const r0 = Math.max(0, Math.floor((y - radius) / step)), r1 = Math.min(rows - 1, Math.floor((y + radius) / step));
      for (let r = r0; r <= r1; r++) {
        for (let c = c0; c <= c1; c++) {
          const tile = tiles[r * cols + c];
          const dx = c * step + size / 2 - x, dy = r * step + size / 2 - y;
          // Tiles the opening wave hasn't reached yet are left alone.
          if (!tile || dx * dx + dy * dy > radius * radius || (!tile.covered && !tile.timer)) continue;
          lift(tile, lifted);
        }
      }
    }

    function loop(now: number) {
      const box = grid.getBoundingClientRect();
      if (pointer && now - moved < 2500) {
        probe(pointer.x - box.left, pointer.y - box.top, reach);
      } else {
        // Nobody pointing: a slow figure-eight sweeps the open wall so it is never still.
        const t = now / 2600;
        probe(open.x + open.w * (.5 + .4 * Math.sin(t)), open.y + open.h * (.5 + .4 * Math.sin(t * 2)), 70);
      }
      frame = requestAnimationFrame(loop);
    }

    function stop() {
      running = false;
      timers.forEach(window.clearTimeout);
      timers = [];
      tiles.forEach(tile => window.clearTimeout(tile.timer));
      cancelAnimationFrame(frame);
    }

    function run(resume = true) {
      if (running || !visible || reduce.matches) return;
      running = true;
      // Coming back from a pause: anything mid-lift, or not yet reached by the wave, is put face down.
      if (resume) tiles.forEach(tile => { tile.timer = 0; cover(tile, true); });
      later(ambient, 2400);
      frame = requestAnimationFrame(loop);
    }

    function start() {
      stop();
      if (reduce.matches) { build(true); return; }
      build(false);
      tiles.forEach(tile => later(() => cover(tile, true), 700 + (tile.row + tile.col) * wave));
      run(false);
    }

    const onPointer = (event: PointerEvent) => { pointer = { x: event.clientX, y: event.clientY }; moved = performance.now(); };
    const onLeave = () => { pointer = null; };
    hero.addEventListener('pointermove', onPointer, { passive: true });
    hero.addEventListener('pointerdown', onPointer, { passive: true });
    hero.addEventListener('pointerleave', onLeave);

    // Phones resize the viewport as the address bar moves; only a new grid shape rebuilds, and quietly.
    const resize = new ResizeObserver(() => {
      const box = grid.getBoundingClientRect();
      const step = size + gap;
      if (Math.ceil(box.width / step) === cols && Math.ceil(box.height / step) === rows) { measure(); return; }
      const wasRunning = running;
      stop();
      build(true);
      if (wasRunning) run();
    });
    const watch = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) run(); else stop();
    });
    const onMotion = () => start();

    start();
    resize.observe(grid);
    watch.observe(grid);
    reduce.addEventListener('change', onMotion);

    return () => {
      stop();
      resize.disconnect();
      watch.disconnect();
      reduce.removeEventListener('change', onMotion);
      hero.removeEventListener('pointermove', onPointer);
      hero.removeEventListener('pointerdown', onPointer);
      hero.removeEventListener('pointerleave', onLeave);
    };
  }, []);

  return (
    <>
      <div className="hero-tiles" ref={mosaic} aria-hidden="true"></div>
      <p className="hero-tiles-note">
        <span className="hero-tiles-count">✓ <span ref={count}>0</span></span> details covered. All details shown are fictional.
      </p>
    </>
  );
}

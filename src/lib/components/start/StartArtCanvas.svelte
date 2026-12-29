<script lang="ts">
  import { onMount } from 'svelte';
  import { loadStartFigures } from '$lib/services/startArt/artPool';
  import { vaultVersion } from '$lib/stores/campaign';
  import {
    drawSprite, featherFigure, isDead, spawnSprite, type Rect, type Sprite,
  } from '$lib/services/startArt/scene';

  /** Der Bereich, den die Bilder meiden sollen, relativ zum Canvas. */
  let { keepOut }: { keepOut: () => Rect | null } = $props();

  let canvas: HTMLCanvasElement;

  interface Loaded { source: CanvasImageSource; aspect: number }

  const SPAWN_GAP = 450;
  const FIRST_GAP = 220;
  const SPRING = 0.012;
  const DAMPING = 0.78;
  const SPRING_STEP = 1000 / 60;
  const IDLE_FRAME = 1000 / 30;
  const PARALLAX_FRAME = 1000 / 60;
  /** rAF-Zeitstempel schwanken; ohne Spielraum fiele bei 60 Hz jeder zweite fällige Frame aus. */
  const FRAME_SLACK = 2;

  async function load(url: string): Promise<Loaded | null> {
    const img = new Image();
    img.src = url;
    try {
      await img.decode();
    } catch {
      return null;
    }
    const aspect = img.naturalWidth / img.naturalHeight;
    return { source: featherFigure(img), aspect };
  }

  onMount(() => {
    const g = canvas.getContext('2d')!;
    let urls: string[] = [];
    // Nach einer Pack-Installation sind neue Bilder da.
    const unsubscribe = vaultVersion.subscribe(() => void loadStartFigures().then((u) => (urls = u)));

    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const sprites: Sprite[] = [];
    let loading = false;
    const recent: string[] = [];
    const pointer = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0 };
    let view: Rect = { x: 0, y: 0, w: 0, h: 0 };
    let lastSpawn = -Infinity;
    let spawned = 0;
    let frame = 0;
    let lastFrame = performance.now();
    /** Eigene Uhr, die mit der Szene anhält: sonst wären nach einer Pause alle Figuren auf einmal abgelaufen. */
    let clock = 0;
    let springDebt = 0;

    function resize() {
      // Bewusst ohne devicePixelRatio: die weichen Figuren gewinnen kaum, die Kosten je Frame steigen aber mit seinem Quadrat.
      view = { x: 0, y: 0, w: canvas.clientWidth, h: canvas.clientHeight };
      canvas.width = view.w;
      canvas.height = view.h;
    }

    /** Zufällig, aber nicht dasselbe Bild zweimal kurz hintereinander. */
    function pick(): string | null {
      for (let i = 0; i < 8 && urls.length; i++) {
        const url = urls[Math.floor(Math.random() * urls.length)];
        if (!recent.includes(url)) return url;
      }
      return null;
    }

    async function request() {
      const url = pick();
      if (!url) return;
      loading = true;
      recent.push(url);
      if (recent.length > 40) recent.shift();
      const loaded = await load(url);
      loading = false;
      if (!loaded) {
        urls.splice(urls.indexOf(url), 1);
        return;
      }
      const s = spawnSprite(loaded.source, loaded.aspect, {
        view, keepOut: keepOut() ?? { x: 0, y: 0, w: 0, h: 0 }, others: sprites, now: clock,
      });
      if (still) { s.dx = 0; s.dy = 0; s.drot = 0; s.life *= 1.6; }
      sprites.push(s);
      spawned++;
    }

    const wanted = (): number => Math.max(3, Math.min(6, Math.round((view.w * view.h) / 260000)));

    /** Feste Schritte, damit die Maus-Parallaxe auf jedem Bildschirm gleich schnell nachläuft. */
    function followPointer(elapsed: number) {
      springDebt += elapsed;
      for (; springDebt >= SPRING_STEP; springDebt -= SPRING_STEP) {
        // Gedämpft knapp ohne Überschwingen: hält die Maus an, läuft die Szene mit Ease-out nach.
        pointer.vx = (pointer.vx + (pointer.tx - pointer.x) * SPRING) * DAMPING;
        pointer.vy = (pointer.vy + (pointer.ty - pointer.y) * SPRING) * DAMPING;
        pointer.x += pointer.vx;
        pointer.y += pointer.vy;
      }
    }

    const followsPointer = (): boolean =>
      !still && Math.abs(pointer.tx - pointer.x) + Math.abs(pointer.ty - pointer.y) > 0.01;

    function spawnIfDue() {
      for (let i = sprites.length - 1; i >= 0; i--) if (isDead(sprites[i], clock)) sprites.splice(i, 1);
      if (!loading && sprites.length < wanted() && clock - lastSpawn > (spawned < 3 ? FIRST_GAP : SPAWN_GAP)) {
        lastSpawn = clock;
        void request();
      }
    }

    function draw() {
      g.clearRect(0, 0, view.w, view.h);
      const p = still ? { x: 0, y: 0 } : pointer;
      for (const s of [...sprites].sort((a, b) => a.depth - b.depth)) drawSprite(g, s, clock, p);
    }

    function tick(now: number) {
      frame = requestAnimationFrame(tick);
      const elapsed = now - lastFrame;
      if (elapsed < (followsPointer() ? PARALLAX_FRAME : IDLE_FRAME) - FRAME_SLACK) return;
      lastFrame = now;
      const step = Math.min(elapsed, 100);
      clock += step;
      spawnIfDue();
      followPointer(step);
      draw();
    }

    function pause() {
      cancelAnimationFrame(frame);
      frame = 0;
    }

    function resume() {
      if (!frame) frame = requestAnimationFrame(tick);
    }

    function onPointer(e: PointerEvent) {
      pointer.tx = (e.clientX / innerWidth) * 2 - 1;
      pointer.ty = (e.clientY / innerHeight) * 2 - 1;
    }

    // Das Setzen der Canvas-Größe leert das Bild; in der Pause zeichnet es sonst niemand neu.
    const ro = new ResizeObserver(() => { resize(); draw(); });
    ro.observe(canvas);
    resize();
    addEventListener('pointermove', onPointer);
    addEventListener('blur', pause);
    addEventListener('focus', resume);
    resume();
    return () => {
      pause();
      removeEventListener('blur', pause);
      removeEventListener('focus', resume);
      unsubscribe();
      ro.disconnect();
      removeEventListener('pointermove', onPointer);
    };
  });
</script>

<canvas bind:this={canvas} aria-hidden="true"></canvas>

<style>
  canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
  }
</style>

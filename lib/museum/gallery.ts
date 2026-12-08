/**
 * The collection room: a lit gallery with one poster per project. The camera moves between
 * an overview, a standing station in front of each work, and a close look. Swipe or use the
 * arrows to move along the walls; tap a work (or press Enter) to approach; Escape steps back.
 */
import * as T from "three";
import { buildMuseum, poseFor, type Pose, type ViewMode } from "./scene";
import { createMuseumQuality } from "./quality";
import { beginSwipe, finishSwipe, updateSwipe, type Swipe } from "./gesture";

export type Exhibit = { title: string; kicker: string; place: string; label: string[]; disc: string; poster: string };

type Els = {
  room: HTMLElement; canvas: HTMLCanvasElement; space: HTMLElement; fallback: HTMLElement;
  prev: HTMLButtonElement; next: HTMLButtonElement; back: HTMLButtonElement; exit: HTMLButtonElement;
  sign: HTMLElement; edition: HTMLElement; editionKicker: HTMLElement; editionPlace: HTMLElement; status: HTMLElement;
  access: HTMLElement; cursor: HTMLElement;
};

export function createGallery(els: Els, data: Exhibit[], { onExit, isBusy }: { onExit: () => void; isBusy: () => boolean }) {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let entry = 0, arriving = false, active = false, close = false, overview = true, selected = 0;
  let ready: Promise<void> | null = null, hasWebGL = false, dead = false;
  let renderer: T.WebGLRenderer, camera: T.PerspectiveCamera, model: ReturnType<typeof buildMuseum>;
  const viewTarget = new T.Vector3();
  let animation = 0, gestureFrame = 0, resizeFrame = 0, renderWidth = 0, renderHeight = 0;
  let tween: { from: Pose; to: Pose; start: number; duration: number } | null = null;
  let gesture: Swipe<Pose> | null = null;
  let quality: ReturnType<typeof createMuseumQuality> | null = null;
  const canAct = () => active && !isBusy();
  const off: (() => void)[] = [];
  type Events = HTMLElementEventMap & { webglcontextlost: Event; visibilitychange: Event };
  const on = <K extends keyof Events>(el: HTMLElement | Document, t: K, f: (e: Events[K]) => void, o?: AddEventListenerOptions) => {
    el.addEventListener(t, f as EventListener, o);
    off.push(() => el.removeEventListener(t, f as EventListener, o));
  };

  // Keyboard-only shortcuts and a plain image fallback, built once.
  const accessButtons = data.map((w, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = w.title;
    b.onclick = () => canAct() && go(i, true);
    els.access.append(b);
    return b;
  });
  const fallbackButtons = data.map((w, i) => {
    const piece = document.createElement("button");
    piece.type = "button";
    piece.className = "fallback-piece";
    const img = new Image();
    img.dataset.src = w.poster;
    img.alt = `${w.title} poster`;
    img.draggable = false;
    const caption = document.createElement("span");
    caption.textContent = w.title;
    piece.append(img, caption);
    piece.onclick = () => canAct() && (close && selected === i ? pullBack() : go(i, true));
    els.fallback.append(piece);
    return piece;
  });

  function sync() {
    els.room.classList.toggle("is-close", close);
    els.edition.setAttribute("aria-hidden", String(!close));
    els.editionKicker.textContent = data[selected].kicker;
    els.editionPlace.textContent = data[selected].place;
    els.back.hidden = overview && !close;
    els.sign.hidden = !els.back.hidden;
    els.prev.disabled = overview || selected === 0;
    els.next.disabled = !overview && selected === data.length - 1;
    els.next.setAttribute("aria-label", overview ? "View first work" : "Next work");
    els.status.textContent = `${data[selected].title} · ${selected + 1} / ${data.length}`;
    accessButtons.forEach((b, i) => {
      b.setAttribute("aria-label", `View ${data[i].title}`);
      b.setAttribute("aria-pressed", String(close && i === selected));
      fallbackButtons[i].hidden = close && i !== selected;
    });
  }

  function fallbackMode() {
    quality?.pause();
    hasWebGL = false;
    cancelAnimationFrame(animation);
    tween = null;
    els.canvas.hidden = true;
    els.fallback.hidden = false;
    els.room.classList.add("is-fallback");
    for (const img of els.fallback.querySelectorAll("img")) if (!img.src) img.src = img.dataset.src!;
    sync();
  }

  /** A gallery label card, drawn as a texture. */
  function labelTexture(lines: string[], i: number) {
    const c = document.createElement("canvas");
    c.width = 768;
    c.height = 336;
    const g = c.getContext("2d")!;
    g.scale(2, 2);
    g.fillStyle = "#dedbd1";
    g.fillRect(0, 0, 384, 168);
    g.fillStyle = "#30342d";
    g.font = "12px ui-monospace, Menlo, monospace";
    g.fillText(`${String(i + 1).padStart(2, "0")} / ${lines[0]}`, 18, 29);
    g.font = "19px Helvetica, Arial, sans-serif";
    g.fillText(lines[1], 18, 67);
    g.font = "11px ui-monospace, Menlo, monospace";
    g.fillText(lines[2], 18, 105);
    g.fillText(lines[3], 18, 130);
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    return t;
  }

  /** Poster images are SVG data URLs; draw each into a canvas so the GPU gets plain pixels. */
  async function posterTexture(src: string, size: number) {
    const img = new Image();
    img.decoding = "async";
    img.src = src;
    await img.decode();
    const c = document.createElement("canvas");
    c.width = size;
    c.height = Math.round((size * 841.89) / 595.276);
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    return t;
  }

  const yieldUpload = () => new Promise((r) => setTimeout(r, 0));

  function ensure() {
    if (ready) return ready;
    ready = (async () => {
      try {
        renderer = new T.WebGLRenderer({ canvas: els.canvas, antialias: true, alpha: false, powerPreference: "default" });
        const mobile = innerWidth <= 760;
        renderer.setPixelRatio(Math.min(devicePixelRatio || 1, mobile ? 1.25 : 1.5));
        renderer.outputColorSpace = T.SRGBColorSpace;
        renderer.toneMapping = T.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1;
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = T.PCFSoftShadowMap;
        const textures = await Promise.all(data.map((w) => posterTexture(w.poster, mobile ? 768 : 1024).catch(() => null)));
        const labels = data.map((w, i) => labelTexture(w.label, i));
        model = buildMuseum(textures, { mobile, labels, fallback: data.map((w) => w.disc) });
        camera = new T.PerspectiveCamera(46, 1, 0.06, 60);
        renderer.shadowMap.autoUpdate = false;
        renderer.shadowMap.needsUpdate = true;
        quality = createMuseumQuality({
          state: () => ({ active: active && hasWebGL, hidden: document.hidden, moving: Boolean(tween || gesture), width: renderWidth || els.space.clientWidth, height: renderHeight || els.space.clientHeight, dpr: devicePixelRatio || 1 }),
          setRatio: (r) => { if (Math.abs(renderer.getPixelRatio() - r) > 0.01) renderer.setPixelRatio(r); },
          render,
        });
        // Upload textures and compile shaders before the first visit, so entering never stalls.
        for (const t of [...textures, ...labels]) { if (t) renderer.initTexture(t); await yieldUpload(); }
        camera.aspect = innerWidth / Math.max(280, innerHeight - (mobile ? 56 : 60));
        apply(poseFor(0, "overview", camera.aspect));
        await renderer.compileAsync(model.scene, camera);
        renderer.setSize(420, 540, false);
        camera.aspect = 420 / 540;
        apply(poseFor(0, "station", camera.aspect));
        renderer.render(model.scene, camera);
        hasWebGL = true;
        renderWidth = renderHeight = 0;
        if (active) size();
      } catch (error) {
        console.warn("Gallery using image view:", (error as Error).message);
        renderer?.dispose();
        fallbackMode();
      }
    })();
    return ready;
  }

  function render() { if (active && hasWebGL && !document.hidden) renderer.render(model.scene, camera); }
  const mode = (): ViewMode => (close ? "close" : overview ? "overview" : "station");
  const desired = () => poseFor(selected, mode(), camera.aspect);
  function apply(p: Pose) {
    camera.position.copy(p.position);
    viewTarget.copy(p.target);
    camera.fov = p.fov;
    camera.updateProjectionMatrix();
    camera.lookAt(viewTarget);
    camera.updateMatrixWorld();
  }
  const currentPose = (): Pose => ({ position: camera.position.clone(), target: viewTarget.clone(), fov: camera.fov });
  function interpolate(a: Pose, b: Pose, t: number) {
    camera.position.lerpVectors(a.position, b.position, t);
    viewTarget.lerpVectors(a.target, b.target, t);
    camera.fov = T.MathUtils.lerp(a.fov, b.fov, t);
    camera.updateProjectionMatrix();
    camera.lookAt(viewTarget);
    camera.updateMatrixWorld();
    render();
  }
  function move(p: Pose, duration = 700) {
    quality?.moving();
    cancelAnimationFrame(animation);
    if (reduced.matches || duration <= 0) {
      apply(p); render(); tween = null; quality?.settle();
      return;
    }
    tween = { from: currentPose(), to: p, start: performance.now(), duration };
    const tick = (now: number) => {
      if (!active || document.hidden || !tween) return;
      const t = Math.min(1, (now - tween.start) / tween.duration);
      interpolate(tween.from, tween.to, 1 - (1 - t) ** 3);
      if (t < 1) animation = requestAnimationFrame(tick);
      else { tween = null; animation = 0; quality?.settle(); }
    };
    animation = requestAnimationFrame(tick);
  }
  function go(i: number, near = false) {
    const next = Math.max(0, Math.min(data.length - 1, i));
    const duration = selected === 0 && next === 1 ? (near ? 1000 : 850) : near ? 780 : 650;
    selected = next;
    close = near;
    overview = false;
    sync();
    if (hasWebGL) move(desired(), duration);
    else if (!close) fallbackButtons[selected].scrollIntoView({ block: "nearest", inline: "center", behavior: reduced.matches ? "instant" : "smooth" });
  }
  function pullBack() {
    close = false;
    overview = true;
    sync();
    if (hasWebGL) move(desired(), 850);
  }
  function size() {
    if (!hasWebGL || !active) return;
    const w = els.space.clientWidth, h = els.space.clientHeight;
    if (!w || !h || (w === renderWidth && h === renderHeight)) return;
    renderWidth = w; renderHeight = h;
    quality?.moving();
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (gesture) return render();
    if (tween) return move(desired(), Math.max(180, tween.duration - (performance.now() - tween.start)));
    if (!arriving) apply(desired());
    render();
    quality?.settle();
  }
  function hit(e: PointerEvent): number | null {
    if (!hasWebGL) return null;
    const r = els.canvas.getBoundingClientRect();
    const ray = new T.Raycaster();
    ray.setFromCamera(new T.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, (-(e.clientY - r.top) / r.height) * 2 + 1), camera);
    const hits = ray.intersectObjects([...model.artMeshes, ...model.works.map((w) => w.label), ...model.occluders], false);
    const i = hits[0]?.object.userData.work;
    return Number.isInteger(i) ? i : null;
  }

  // ---- input ----
  const ownTouch = (e: TouchEvent) => { if (active && hasWebGL && e.cancelable && e.touches.length === 1) e.preventDefault(); };
  on(els.canvas, "touchstart", ownTouch, { passive: false });
  on(els.canvas, "touchmove", ownTouch, { passive: false });
  on(els.canvas, "pointerdown", (e) => {
    if (!canAct() || !hasWebGL || !e.isPrimary || e.button !== 0 || gesture) return;
    if (e.cancelable) e.preventDefault();
    quality?.moving();
    cancelAnimationFrame(animation);
    tween = null;
    gesture = beginSwipe({ id: e.pointerId, x: e.clientX, y: e.clientY, time: e.timeStamp, index: selected, width: els.space.clientWidth, from: currentPose() });
    els.canvas.setPointerCapture(e.pointerId);
  });
  on(els.canvas, "pointermove", (e) => {
    if (gesture?.id !== e.pointerId) return;
    if (e.cancelable) e.preventDefault();
    updateSwipe(gesture, e.clientX, e.clientY, e.timeStamp);
    if (gesture.axis !== "x" || reduced.matches) return;
    cancelAnimationFrame(gestureFrame);
    // Preview the walk toward the neighbouring work while the finger is down.
    gestureFrame = requestAnimationFrame(() => {
      const g = gesture;
      if (!g) return;
      const index = Math.max(0, Math.min(data.length - 1, g.index + (g.dx < 0 ? 1 : -1)));
      if (index === g.index) { apply(g.from); render(); return; }
      interpolate(g.from, poseFor(index, close ? "close" : "station", camera.aspect), Math.min(0.9, (Math.abs(g.dx) / Math.max(160, g.width)) * 1.5));
    });
  });
  const cancelGesture = () => {
    const g = gesture;
    gesture = null;
    cancelAnimationFrame(gestureFrame);
    if (g && els.canvas.hasPointerCapture(g.id)) els.canvas.releasePointerCapture(g.id);
    if (g && hasWebGL && active) move(desired(), 220);
  };
  on(els.canvas, "pointerup", (e) => {
    if (gesture?.id !== e.pointerId) return;
    if (e.cancelable) e.preventDefault();
    const g = updateSwipe(gesture, e.clientX, e.clientY, e.timeStamp);
    const result = finishSwipe(g, data.length);
    gesture = null;
    cancelAnimationFrame(gestureFrame);
    if (els.canvas.hasPointerCapture(e.pointerId)) els.canvas.releasePointerCapture(e.pointerId);
    if (result.commit && result.index !== g.index) return go(result.index, close);
    if (!result.tap) return move(desired(), 220);
    const i = hit(e);
    if (i !== null) (close && i === selected ? pullBack() : go(i, true));
    else if (close || !overview) pullBack();
    else move(desired(), 240);
  });
  on(els.canvas, "pointercancel", cancelGesture);
  on(els.canvas, "lostpointercapture", (e) => { if (gesture?.id === e.pointerId) cancelGesture(); });
  on(els.canvas, "webglcontextlost", (e) => { e.preventDefault(); fallbackMode(); });
  els.prev.onclick = () => { if (canAct() && !els.prev.disabled) go(selected - 1, close); };
  els.next.onclick = () => { if (canAct() && !els.next.disabled) go(overview ? 0 : selected + 1, close); };
  els.back.onclick = () => { if (canAct() && (close || !overview)) { pullBack(); els.canvas.focus({ preventScroll: true }); } };
  els.exit.onclick = () => { if (canAct()) onExit(); };
  on(document, "keydown", (e) => {
    if (!canAct() || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === "Escape") {
      // preventDefault also stops the dialog's own cancel.
      e.preventDefault();
      if (close || !overview) pullBack();
      else onExit();
    } else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      if (!overview || e.key === "ArrowRight") go(overview ? 0 : selected + (e.key === "ArrowRight" ? 1 : -1), close);
    } else if ((e.key === "Enter" || e.key === " ") && document.activeElement === els.canvas) {
      e.preventDefault();
      if (close) pullBack(); else go(selected, true);
    }
  });
  on(document, "visibilitychange", () => {
    if (document.hidden) { quality?.pause(); cancelAnimationFrame(animation); }
    else if (active && hasWebGL) { if (tween) move(tween.to, 350); else { render(); quality?.settle(); } }
  });
  const ro = new ResizeObserver(() => { cancelAnimationFrame(resizeFrame); resizeFrame = requestAnimationFrame(size); });
  ro.observe(els.space);
  const onReduced = () => { if (hasWebGL && active) move(desired(), 0); };
  reduced.addEventListener("change", onReduced);

  // Decorative viewfinder cursor; the real pointer stays for everyone else.
  const fine = matchMedia("(min-width:761px) and (hover:hover) and (pointer:fine)");
  const hideCursor = () => { els.cursor.hidden = true; els.cursor.classList.remove("is-pressed"); els.canvas.classList.remove("has-live-cursor"); };
  const showCursor = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" || !fine.matches || els.canvas.hidden) { hideCursor(); return false; }
    const r = els.space.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    if (x < 0 || y < 0 || x > r.width || y > r.height) { hideCursor(); return false; }
    els.cursor.style.transform = `translate3d(${x}px,${y}px,0)`;
    els.cursor.hidden = false;
    els.canvas.classList.add("has-live-cursor");
    return true;
  };
  on(els.canvas, "pointerenter", showCursor);
  on(els.canvas, "pointermove", showCursor);
  on(els.canvas, "pointerdown", (e) => { if (e.button === 0 && showCursor(e)) els.cursor.classList.add("is-pressed"); });
  on(els.canvas, "pointerup", () => els.cursor.classList.remove("is-pressed"));
  on(els.canvas, "pointerleave", hideCursor);
  on(els.canvas, "pointercancel", hideCursor);

  sync();

  return {
    prepare: ensure,
    hideCursor,
    /** Ease from the arrival offset into the overview (called as the doorway opens). */
    reveal() { arriving = false; if (active && hasWebGL) move(desired(), 550); },
    async enter({ portal = false } = {}) {
      const token = ++entry;
      arriving = portal;
      active = true;
      close = false;
      selected = 0;
      overview = true;
      sync();
      await ensure();
      if (!active || token !== entry || dead) return;
      if (!hasWebGL) return;
      size();
      const end = desired();
      const start = { position: end.position.clone(), target: end.target.clone(), fov: end.fov };
      start.position.x += camera.aspect > 1.12 ? 0.55 : 0.6;
      start.position.z += camera.aspect > 1.12 ? 0.65 : 0.6;
      start.target.y -= camera.aspect > 1.12 ? 0.12 : 0.04;
      apply(reduced.matches ? end : start);
      render();
      if (!portal) move(end, 1200);
    },
    leave() {
      entry++;
      arriving = false;
      quality?.pause();
      active = false;
      hideCursor();
      const held = gesture;
      gesture = null;
      if (held && els.canvas.hasPointerCapture(held.id)) els.canvas.releasePointerCapture(held.id);
      cancelAnimationFrame(animation);
      cancelAnimationFrame(gestureFrame);
      cancelAnimationFrame(resizeFrame);
      tween = null;
    },
    destroy() {
      dead = true;
      this.leave();
      off.forEach((f) => f());
      ro.disconnect();
      reduced.removeEventListener("change", onReduced);
      renderer?.dispose();
      model?.scene.traverse((o) => {
        const m = o as T.Mesh;
        m.geometry?.dispose();
        const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
        mats.forEach((mat) => { Object.values(mat).forEach((v) => (v as T.Texture)?.isTexture && (v as T.Texture).dispose()); mat.dispose(); });
      });
    },
  };
}

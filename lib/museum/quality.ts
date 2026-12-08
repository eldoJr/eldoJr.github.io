/** Lower pixel ratio while the camera moves, sharpen once it settles. */
export function museumPixelRatio({ width, height, dpr = 1, moving = false }: { width: number; height: number; dpr?: number; moving?: boolean }) {
  const mobile = width <= 760;
  const cap = moving ? (mobile ? 1.25 : 1.5) : mobile ? 2.25 : 2;
  return Math.min(dpr, cap, Math.sqrt(4_000_000 / Math.max(1, width * height)));
}

type State = { active: boolean; hidden: boolean; moving: boolean; width: number; height: number; dpr: number };

export function createMuseumQuality({ state, setRatio, render }: { state: () => State; setRatio: (r: number) => void; render: () => void }) {
  let timer: number | null = null;
  const usable = (s: State) => s.active && !s.hidden && !s.moving;
  const cancel = () => { if (timer !== null) clearTimeout(timer); timer = null; };
  return {
    moving() { cancel(); setRatio(museumPixelRatio({ ...state(), moving: true })); render(); },
    settle() {
      cancel();
      if (!usable(state())) return;
      timer = window.setTimeout(() => {
        timer = null;
        const s = state();
        if (!usable(s)) return;
        setRatio(museumPixelRatio(s));
        render();
      }, 180);
    },
    pause: cancel,
  };
}

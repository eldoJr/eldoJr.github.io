import type { CSSProperties } from "react";
import type { CoverMotif, Project } from "../../lib/projects";

const CREAM = "#efe9da";

/** Abstract artwork for each project, drawn in its ink (ground), cream and disc colours. */
export function Art({ motif, ink, disc }: { motif: CoverMotif; ink: string; disc: string }) {
  const line = { fill: "none", stroke: CREAM, strokeWidth: 0.6 } as const;
  switch (motif) {
    case "board": {
      // A corner of a chessboard and a knight's path across it.
      const cells = [];
      for (let r = 0; r < 5; r++)
        for (let c = 0; c < 5; c++)
          if ((r + c) % 2 === 0) cells.push(<rect key={`${r}${c}`} x={52 + c * 9.6} y={26 + r * 9.6} width="9.6" height="9.6" fill={CREAM} opacity={0.9 - r * 0.12} />);
      return (
        <>
          <rect width="100" height="74" fill={ink} />
          {cells}
          <path d="M14 66 V30 H33" {...line} strokeWidth={0.8} />
          <circle cx="14" cy="66" r="1.6" fill={CREAM} />
          <rect x="31" y="27.6" width="4.8" height="4.8" fill={disc} />
        </>
      );
    }
    case "voxels": {
      // Isometric cubes stacked into a small scene.
      const cube = (x: number, y: number, k: string, top: string) => (
        <g key={k} transform={`translate(${x} ${y})`}>
          <path d="M0 5 L9 0 L18 5 L9 10 Z" fill={top} />
          <path d="M0 5 L9 10 V21 L0 16 Z" fill={CREAM} opacity="0.55" />
          <path d="M18 5 L9 10 V21 L18 16 Z" fill={CREAM} opacity="0.28" />
        </g>
      );
      return (
        <>
          <rect width="100" height="74" fill={ink} />
          {cube(41, 40, "a", CREAM)}
          {cube(50, 45, "b", CREAM)}
          {cube(32, 45, "c", CREAM)}
          {cube(41, 50, "d", CREAM)}
          {cube(41, 29, "e", disc)}
          <path d="M8 12 H30 M8 16 H22" {...line} />
        </>
      );
    }
    case "pages":
      return (
        <>
          <rect width="100" height="74" fill={ink} />
          <rect x="22" y="14" width="34" height="46" fill={CREAM} opacity="0.35" />
          <rect x="30" y="10" width="34" height="46" fill={CREAM} opacity="0.6" />
          <rect x="38" y="6" width="34" height="50" fill={CREAM} />
          {[14, 19, 24, 29, 34, 39, 44].map((y, i) => (
            <rect key={y} x="42" y={y} width={i === 3 ? 18 : 26} height="1.1" fill={ink} opacity="0.55" />
          ))}
          <rect x="41" y="28" width="22" height="3.2" fill={disc} opacity="0.85" />
          <path d="M78 26 h4 v10 h-4" {...line} strokeWidth={0.8} />
          <text x="84" y="33" fontSize="4" fill={CREAM} fontFamily="ui-monospace, monospace">p.14</text>
        </>
      );
    case "score": {
      const r = 22, c = 2 * Math.PI * r;
      return (
        <>
          <rect width="100" height="74" fill={ink} />
          <circle cx="50" cy="37" r={r} fill="none" stroke={CREAM} strokeOpacity="0.22" strokeWidth="5" />
          <circle cx="50" cy="37" r={r} fill="none" stroke={CREAM} strokeWidth="5" strokeDasharray={`${c * 0.86} ${c}`} transform="rotate(-90 50 37)" />
          <circle cx="50" cy="15" r="2.4" fill={disc} />
          {[...Array(10)].map((_, i) => (
            <rect key={i} x={10 + i * 1.6} y={60 - (i % 4) * 3 - 6} width="0.9" height={(i % 4) * 3 + 6} fill={CREAM} opacity="0.7" />
          ))}
          <text x="50" y="40.5" textAnchor="middle" fontSize="10" fill={CREAM} fontFamily="Baskerville, 'Times New Roman', serif">86</text>
        </>
      );
    }
    case "branches":
      return (
        <>
          <rect width="100" height="74" fill={ink} />
          <path d="M12 52 H88" {...line} strokeWidth={0.9} />
          <path d="M30 52 C34 52 36 36 42 36 H68 C74 36 76 52 80 52" {...line} strokeWidth={0.9} />
          <path d="M48 36 C52 36 54 22 60 22 H72" {...line} strokeWidth={0.9} />
          {[12, 30, 54, 80, 88].map((x) => <circle key={x} cx={x} cy="52" r="2.2" fill={CREAM} />)}
          {[42, 56, 68].map((x) => <circle key={x} cx={x} cy="36" r="2.2" fill={CREAM} />)}
          <circle cx="72" cy="22" r="3" fill={disc} />
        </>
      );
    case "keys": {
      const white = [...Array(10)].map((_, i) => (
        <rect key={i} x={5 + i * 9} y="18" width="8.4" height="44" fill={i === 6 ? disc : CREAM} />
      ));
      const black = [0, 1, 3, 4, 5, 7, 8].map((i) => (
        <rect key={`b${i}`} x={10.6 + i * 9} y="18" width="5" height="27" fill={ink} />
      ));
      return (
        <>
          <rect width="100" height="74" fill={ink} />
          {white}
          {black}
          <path d="M5 10 H40" {...line} />
        </>
      );
    }
    case "trace": {
      const nodes: [number, number][] = [[14, 37], [36, 18], [36, 56], [60, 30], [84, 44]];
      const edges: [number, number, boolean][] = [[0, 1, false], [0, 2, false], [1, 3, false], [2, 3, true], [3, 4, false]];
      return (
        <>
          <rect width="100" height="74" fill={ink} />
          {edges.map(([a, b, hot], i) => (
            <line key={i} x1={nodes[a][0]} y1={nodes[a][1]} x2={nodes[b][0]} y2={nodes[b][1]} stroke={hot ? disc : CREAM} strokeWidth={hot ? 1.6 : 0.7} />
          ))}
          {nodes.map(([x, y], i) => (
            <rect key={i} x={x - 4} y={y - 3} width="8" height="6" fill={i === 3 ? disc : CREAM} />
          ))}
        </>
      );
    }
  }
}

/** Front of the case: artwork above a cream label strip, like a printed sleeve. Spans only: it sits inside a <button>. */
export function Cover({ project, index, total }: { project: Project; index: number; total: number }) {
  return (
    <span className="sb-cover" style={{ "--cover-ink": project.ink } as CSSProperties}>
      <svg className="sb-cover-art" viewBox="0 0 100 74" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <Art motif={project.motif} ink={project.ink} disc={project.disc} />
      </svg>
      <span className="sb-cover-label">
        <span className="sb-cover-title">{project.title}</span>
        <span className="sb-cover-meta">
          <span>{project.category.toUpperCase()} / {project.year}</span>
          <span>STUDIOBENCH</span>
        </span>
        <span className="sb-cover-index">
          {String(index + 1).padStart(2, "0")} / {String(total).padStart(2, "0")}
        </span>
      </span>
    </span>
  );
}

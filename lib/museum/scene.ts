import * as T from "three";
import { boxMetreUV, mineralMaterial, scaleMetreUV } from "./materials";
import { createPolishedFloor } from "./floor";

/** A-series poster proportions. */
export const ART_WIDTH = 1.16;
export const ART_HEIGHT = (ART_WIDTH * 841.89) / 595.276;

/**
 * Hanging positions, in visiting order: left wall (near to far), back wall (left to right),
 * right wall (far to near). `angle` turns the poster to face into the room.
 */
export const WORKS: { p: [number, number, number]; angle: number }[] = [
  { p: [-4.78, 1.82, 2.4], angle: Math.PI / 2 },
  { p: [-4.78, 1.82, 0.05], angle: Math.PI / 2 },
  { p: [-1.7, 1.82, -3.315], angle: 0 },
  { p: [0.7, 1.82, -3.315], angle: 0 },
  { p: [3.1, 1.82, -3.315], angle: 0 },
  { p: [4.84, 1.82, -1.1], angle: -Math.PI / 2 },
  { p: [4.84, 1.82, 0.95], angle: -Math.PI / 2 },
];

export type Pose = { position: T.Vector3; target: T.Vector3; fov: number };
export type ViewMode = "overview" | "station" | "close";

/** Camera pose for the room overview, a standing station in front of a work, or a close look. */
export function poseFor(index: number, mode: ViewMode, aspect: number): Pose {
  const work = WORKS[index];
  const target = new T.Vector3(...work.p);
  const normal = new T.Vector3(Math.sin(work.angle), 0, Math.cos(work.angle));
  const side = new T.Vector3(Math.cos(work.angle), 0, -Math.sin(work.angle));
  const deg = T.MathUtils.degToRad, rad = T.MathUtils.radToDeg;
  if (mode === "overview" && aspect > 1.12)
    return { position: new T.Vector3(-1.95, 1.94, 6), target: new T.Vector3(-2, 2.4, -1.45), fov: rad(2 * Math.atan(Math.tan(deg(24)) * Math.max(1, 1.5 / aspect))) };
  if (mode === "overview")
    return { position: new T.Vector3(-0.9, 1.85, 4.9), target: new T.Vector3(-3.2, 2.35, -1.2), fov: rad(2 * Math.atan(Math.tan(deg(35)) * Math.max(1, 0.6 / aspect))) };
  const fov = mode === "close" ? 40 : 48;
  const tangent = Math.tan(deg(fov / 2));
  const distance = mode === "close"
    ? Math.max((ART_HEIGHT * 1.23) / (2 * tangent), (ART_WIDTH * 1.25) / (2 * tangent * aspect))
    : Math.max(4.5, (ART_WIDTH * 1.9) / (2 * tangent * aspect));
  // Side walls are 9.8m apart; keep station views inside the room.
  const reach = work.angle === 0 ? distance : Math.min(distance, 8.6);
  const position = target.clone().addScaledVector(normal, reach).addScaledVector(side, mode === "close" ? 0.03 : -0.8);
  if (mode !== "close") { position.y = 1.98; target.y = 1.7; }
  return { position, target, fov };
}

export function buildMuseum(textures: (T.Texture | null)[], { mobile = false, labels = [] as T.Texture[], fallback = [] as string[] } = {}) {
  const scene = new T.Scene();
  scene.background = new T.Color("#c7c5bd");
  const walls = mineralMaterial("plaster", "#dedbd1");
  const concrete = mineralMaterial("concrete", "#a9aba4");
  const ceiling = new T.MeshStandardMaterial({ color: "#242723", roughness: 0.9 });
  const metal = new T.MeshStandardMaterial({ color: "#343a35", roughness: 0.68, metalness: 0.16 });
  const highCeiling = walls.clone();
  highCeiling.onBeforeCompile = walls.onBeforeCompile;
  highCeiling.customProgramCacheKey = walls.customProgramCacheKey;
  const windowFrame = new T.MeshStandardMaterial({ color: "#a8ada6", roughness: 0.8 });
  const glazing = new T.MeshBasicMaterial({ color: "#c6d5d3", toneMapped: false });
  const stone = new T.MeshStandardMaterial({ color: "#c1b7a2", roughness: 0.83 });
  const occluders: T.Object3D[] = [], artMeshes: T.Mesh[] = [];

  const box = (w: number, h: number, d: number, x: number, y: number, z: number, material: T.Material, shadow = true) => {
    const m = new T.Mesh(boxMetreUV(new T.BoxGeometry(w, h, d), w, h, d), material);
    m.position.set(x, y, z);
    m.castShadow = shadow;
    m.receiveShadow = true;
    scene.add(m);
    occluders.push(m);
    return m;
  };

  // Walls with real thickness, one tall left bay and a low right canopy.
  box(10.4, 3.65, 0.3, 0, 1.825, -3.5, walls);
  box(0.32, 5.1, 10, -4.99, 2.55, 1.35, walls);
  box(3.6, 1.45, 0.3, -3.4, 4.375, -3.5, walls);
  box(0.32, 3.65, 9.9, 5.05, 1.825, 1.3, walls);
  box(6.8, 0.2, 10.4, 1.8, 3.7, 1.45, ceiling);
  box(3.6, 0.2, 10.4, -3.4, 5.2, 1.45, highCeiling);
  // Frosted clerestory between the two ceiling heights.
  box(0.055, 1.2, 9.6, -1.565, 4.42, 1.45, glazing, false);
  box(0.1, 0.08, 9.7, -1.595, 3.78, 1.45, windowFrame, false);
  box(0.1, 0.08, 9.7, -1.595, 5.06, 1.45, windowFrame, false);
  const mullions = new T.InstancedMesh(new T.BoxGeometry(0.1, 1.2, 0.035), windowFrame, 5);
  for (let i = 0; i < 5; i++) mullions.setMatrixAt(i, new T.Matrix4().makeTranslation(-1.595, 4.42, -3.35 + i * 2.4));
  scene.add(mullions);
  // Slim skirting.
  box(9.72, 0.05, 0.018, 0.03, 0.025, -3.341, metal, false);
  box(0.018, 0.05, 9.7, -4.821, 0.025, 1.5, metal, false);
  box(0.018, 0.05, 9.6, 4.881, 0.025, 1.45, metal, false);
  // Arrival wall in the foreground, with its own trim.
  box(1.32, 3.65, 0.32, 3.52, 1.825, 4.15, concrete);
  box(0.05, 3.65, 0.34, 2.845, 1.825, 4.15, metal);
  box(1.32, 0.05, 0.018, 3.52, 0.025, 3.981, metal, false);
  box(1.32, 0.05, 0.018, 3.52, 0.025, 4.319, metal, false);
  box(0.018, 0.05, 0.356, 4.189, 0.025, 4.15, metal, false);

  let columns = 0;
  const column = (x: number, z: number, r = 0.35, height = 3.6) => {
    const m = new T.Mesh(new T.CylinderGeometry(r, r, height, 40), mineralMaterial("column", "#b6b3a9", { seed: 1777 + columns++ * 7919 }));
    m.position.set(x, height / 2, z);
    m.castShadow = true;
    m.receiveShadow = true;
    scene.add(m);
    occluders.push(m);
  };
  column(3.65, 2.35, 0.38);
  column(-3.3, -1.35, 0.23, 5.1);

  const floorMaterial = mineralMaterial("floor", "#201b18");
  const floor = new T.Mesh(scaleMetreUV(new T.PlaneGeometry(10.6, 12.5), 10.6, 12.5), floorMaterial);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, 2);
  floor.receiveShadow = true;
  scene.add(floor);
  scene.add(createPolishedFloor(floor.geometry.clone(), floorMaterial.map!, { mobile }));

  // Luminous ceiling ribbon with a fine grille.
  const ribbonX = 2.2;
  const luminous = new T.MeshBasicMaterial({ color: "#fff2d4", toneMapped: false });
  box(1.4, 0.055, 8.6, ribbonX, 3.57, 0.9, metal, false);
  const grille = new T.InstancedMesh(new T.BoxGeometry(0.008, 0.003, 1.1), new T.MeshBasicMaterial({ color: "#d3cdbb" }), 28);
  const matrix = new T.Matrix4();
  let g = 0;
  for (let i = 0; i < 7; i++) {
    box(1.25, 0.018, 1.1, ribbonX, 3.532, -2.75 + i * 1.23, luminous, false);
    for (let j = 0; j < 4; j++) grille.setMatrixAt(g++, matrix.makeTranslation(ribbonX - 0.47 + j * 0.31, 3.52, -2.75 + i * 1.23));
  }
  scene.add(grille);

  scene.add(new T.HemisphereLight("#f4f2e9", "#77766e", 0.95));
  const sun = new T.DirectionalLight("#fff4df", 0.85);
  sun.position.set(ribbonX, 3.42, 1.4);
  sun.target.position.set(ribbonX, 0, 1.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(mobile ? 512 : 1024, mobile ? 512 : 1024);
  Object.assign(sun.shadow.camera, { left: -8, right: 5, top: 6, bottom: -6, near: 0.05, far: 16 });
  sun.shadow.normalBias = 0.018;
  sun.shadow.bias = -0.00025;
  sun.shadow.radius = 3;
  scene.add(sun, sun.target);
  for (const z of [-1.1, 3.5]) {
    const light = new T.PointLight("#e7eff1", 23, 10, 2);
    light.position.set(-1.9, 4.45, z);
    scene.add(light);
  }
  for (let i = 0; i < 3; i++) {
    const light = new T.PointLight("#fff0d5", 11, 6, 2);
    light.position.set(ribbonX, 3.22, -2 + i * 2.8);
    scene.add(light);
  }

  const works = WORKS.slice(0, textures.length).map((work, i) => {
    const group = new T.Group();
    group.position.set(...work.p);
    group.rotation.y = work.angle;
    scene.add(group);
    const backing = new T.Mesh(new T.BoxGeometry(ART_WIDTH + 0.055, ART_HEIGHT + 0.055, 0.055), metal);
    backing.castShadow = true;
    backing.receiveShadow = true;
    group.add(backing);
    occluders.push(backing);
    const rim = new T.Mesh(new T.BoxGeometry(ART_WIDTH + 0.02, ART_HEIGHT + 0.02, 0.012), stone);
    rim.position.z = 0.034;
    group.add(rim);
    const face = new T.Mesh(
      new T.PlaneGeometry(ART_WIDTH, ART_HEIGHT),
      new T.MeshBasicMaterial({ map: textures[i] || null, color: textures[i] ? 0xffffff : new T.Color(fallback[i] || "#888"), toneMapped: false }),
    );
    face.position.z = 0.042;
    face.userData.work = i;
    group.add(face);
    artMeshes.push(face);
    const label = new T.Mesh(
      new T.PlaneGeometry(0.48, 0.21),
      new T.MeshBasicMaterial({ map: labels[i] || null, color: labels[i] ? 0xffffff : 0xd8d6cc, toneMapped: false }),
    );
    label.position.set(ART_WIDTH / 2 + 0.36, -ART_HEIGHT / 2 + 0.12, 0.014);
    label.userData.work = i;
    group.add(label);
    const spot = new T.SpotLight("#fff2df", 18, 6, Math.PI / 5, 0.85, 2);
    spot.position.copy(group.position).add(new T.Vector3(Math.sin(work.angle) * 1.2, 1.36, Math.cos(work.angle) * 1.2));
    spot.target.position.copy(group.position);
    scene.add(spot, spot.target);
    return { group, face, label };
  });

  scene.updateMatrixWorld(true);
  return { scene, artMeshes, occluders, works };
}

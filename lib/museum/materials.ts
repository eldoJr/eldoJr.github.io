import * as T from "three";

type Kind = "plaster" | "concrete" | "column" | "floor";

/** Value noise on a seeded grid, sampled with smoothstep interpolation. Baked once on the CPU. */
function noiseGrid(size: number, seed: number, rows = size) {
  const grid = new Float32Array(size * rows);
  let n = seed;
  for (let i = 0; i < grid.length; i++) {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
    grid[i] = n / 4294967296;
  }
  return (x: number, y: number) => {
    x *= size; y *= rows;
    const ix = Math.floor(x), iy = Math.floor(y);
    let fx = x - ix, fy = y - iy;
    fx = fx * fx * (3 - 2 * fx);
    fy = fy * fy * (3 - 2 * fy);
    const at = (a: number, b: number) => grid[(((b % rows) + rows) % rows) * size + (((a % size) + size) % size)];
    return T.MathUtils.lerp(T.MathUtils.lerp(at(ix, iy), at(ix + 1, iy), fx), T.MathUtils.lerp(at(ix, iy + 1), at(ix + 1, iy + 1), fx), fy);
  };
}

/** Packed surface map. R: mineral tone, G: roughness, B: relief. */
export function mineralMap(kind: Kind, { seed = 0 } = {}) {
  const column = kind === "column";
  const width = column || kind === "plaster" ? 256 : 512, rows = column ? 1024 : width;
  const data = new Uint8Array(width * rows * 4), salt = column ? seed : 0;
  const broad = noiseGrid(5, 123 + salt, column ? 13 : 5), middle = noiseGrid(19, 456 + salt, column ? 51 : 19);
  const grain = noiseGrid(127, 789 + salt, column ? 381 : 127), pores = noiseGrid(column ? 127 : 251, 912 + salt, column ? 511 : 251);
  const strokeA = noiseGrid(19, 568, 4), strokeB = noiseGrid(5, 834, 17), boardNoise = noiseGrid(33, 435 + salt, column ? 11 : 4);
  const stainMask = noiseGrid(7, 2401 + salt, 23), fineStriae = noiseGrid(91, 871 + salt, 17);
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < width; x++) {
      const u = x / width, v = y / rows, b = broad(u, v), m = middle(u, v), g = grain(u, v), p = pores(u, v);
      let color: number, rough: number, height: number;
      if (kind === "floor") {
        const stroke = 0.6 * strokeA(u + b * 0.07, v) + 0.4 * strokeB(u, v + b * 0.06);
        color = 0.78 + b * 0.14 + stroke * 0.08; rough = 0.56 + stroke * 0.22 + m * 0.06; height = 0.42 + stroke * 0.12 + g * 0.035;
      } else if (kind === "column") {
        const board = boardNoise(u, v), striae = fineStriae(u + b * 0.006, v);
        const patch = T.MathUtils.smoothstep(stainMask(u, v), 0.4, 0.78);
        const trace = Math.max(0, 0.55 - board) * patch, pit = Math.max(0, (p - 0.8) / 0.2);
        color = 0.79 + b * 0.12 + m * 0.035 - trace * 0.17 + (striae - 0.5) * patch * 0.025 - pit * 0.14;
        rough = 0.72 + m * 0.13 + patch * 0.065 + pit * 0.08;
        height = 0.46 + board * 0.035 + g * 0.025 - trace * 0.025 - pit * 0.2;
      } else if (kind === "concrete") {
        const board = boardNoise(u, v), pit = Math.max(0, (p - 0.7) / 0.3);
        color = 0.81 + b * 0.09 + board * 0.09 - pit * 0.13; rough = 0.78 + m * 0.13 + pit * 0.07; height = 0.46 + board * 0.05 + g * 0.035 - pit * 0.22;
      } else {
        color = 0.925 + b * 0.045 + m * 0.025; rough = 0.88 + m * 0.1; height = 0.45 + m * 0.045 + g * 0.055;
      }
      const i = (y * width + x) * 4;
      data[i] = Math.round(color * 255); data[i + 1] = Math.round(rough * 255); data[i + 2] = Math.round(height * 255); data[i + 3] = 255;
    }
  const map = new T.DataTexture(data, width, rows, T.RGBAFormat);
  map.name = `museum-${kind}-packed`;
  map.wrapS = map.wrapT = column ? T.ClampToEdgeWrapping : T.RepeatWrapping;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.generateMipmaps = true;
  const metres = column ? 1 : kind === "floor" ? 4 : kind === "concrete" ? 2 : 1.5;
  map.repeat.set(1 / metres, 1 / metres);
  map.needsUpdate = true;
  return map;
}

/** Standard material driven by the packed map, plus contact darkening at floors, feet and ceilings. */
export function mineralMaterial(kind: Kind, color: string, options?: { seed?: number }) {
  const map = mineralMap(kind, options);
  const material = new T.MeshStandardMaterial({
    color, map, roughness: 1, roughnessMap: map, bumpMap: map, metalness: 0,
    bumpScale: kind === "floor" ? 0.006 : kind === "column" ? 0.014 : kind === "concrete" ? 0.018 : 0.009,
  });
  material.name = `museum-${kind}`;
  material.customProgramCacheKey = () => `museum-mineral-${kind}-1`;
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 mineralWorld;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nmineralWorld=(modelMatrix*vec4(position,1.0)).xyz;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 mineralWorld;")
      .replace("#include <map_fragment>", "#ifdef USE_MAP\ndiffuseColor.rgb *= texture2D(map,vMapUv).rrr;\n#endif")
      .replace("#include <bumpmap_pars_fragment>", T.ShaderChunk.bumpmap_pars_fragment.replace(/\)\.x/g, ").b"));
    const contact =
      kind === "floor"
        ? `vec2 p=mineralWorld.xz;
   float edge=max(0.0,min(min(p.x+4.83,4.89-p.x),p.y+3.35));
   float foot=min(max(0.0,length(p-vec2(3.65,2.35))-.38),max(0.0,length(p-vec2(-3.3,-1.35))-.23));
   diffuseColor.rgb *= max(.67,1.0-.14*exp(-edge*8.0)-.22*exp(-foot*9.0));`
        : kind === "column"
          ? `float y=max(0.0,mineralWorld.y);
   float height=mineralWorld.x < -1.65 ? 5.1 : 3.6;
   float mottling=texture2D(map,vMapUv).r;
   float joinDistance=abs(y-height*.5+(mottling-.85)*.012);
   float pourJoint=exp(-pow(joinDistance/.004,2.0));
   float jointWeather=exp(-joinDistance*32.0);
   float footWear=exp(-y*14.0)*(.18+.14*(1.0-mottling));
   diffuseColor.rgb *= 1.0-.25*pourJoint-.065*jointWeather-footWear;`
          : `float low=max(0.0,mineralWorld.y);
   float top=max(0.0,(mineralWorld.x < -1.65 ? 5.1 : 3.6)-mineralWorld.y);
   diffuseColor.rgb *= 1.0-.10*exp(-low*5.0)-.07*exp(-top*4.0);`;
    shader.fragmentShader = shader.fragmentShader.replace("#include <color_fragment>", "#include <color_fragment>\n" + contact);
  };
  return material;
}

/** Metre-scaled UVs so a thin edge doesn't stretch the texture that covers a ten-metre wall. */
export function boxMetreUV(geometry: T.BoxGeometry, w: number, h: number, d: number) {
  const uv = geometry.attributes.uv, n = geometry.attributes.normal;
  for (let i = 0; i < uv.count; i++) {
    const sx = Math.abs(n.getX(i)) > 0.5 ? d : w, sy = Math.abs(n.getY(i)) > 0.5 ? d : h;
    uv.setXY(i, uv.getX(i) * sx, uv.getY(i) * sy);
  }
  return geometry;
}
export function scaleMetreUV(geometry: T.PlaneGeometry, w: number, h: number) {
  const uv = geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * h);
  return geometry;
}

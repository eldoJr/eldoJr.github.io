import * as T from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";

/** Polished charcoal resin: a low-resolution blurred reflection over a warm body, stronger at grazing angles. */
export function createPolishedFloor(geometry: T.BufferGeometry, packedMap: T.Texture, { mobile = false } = {}) {
  const resolution = mobile ? 384 : 640;
  const shader = {
    name: "Museum polished resin",
    uniforms: {
      color: { value: new T.Color("#201b18") },
      tDiffuse: { value: null },
      textureMatrix: { value: new T.Matrix4() },
      surface: { value: null as T.Texture | null },
      texel: { value: new T.Vector2(1 / resolution, 1 / resolution) },
    },
    vertexShader: `
   uniform mat4 textureMatrix;
   varying vec4 reflectionUV;
   varying vec3 floorWorld;
   void main(){
    reflectionUV=textureMatrix*vec4(position,1.0);
    floorWorld=(modelMatrix*vec4(position,1.0)).xyz;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
   }`,
    fragmentShader: `
   uniform vec3 color;
   uniform sampler2D tDiffuse;
   uniform sampler2D surface;
   uniform vec2 texel;
   varying vec4 reflectionUV;
   varying vec3 floorWorld;
   #include <common>
   void main(){
    vec2 grainUV=floorWorld.xz*.25;
    vec3 grain=texture2D(surface,grainUV).rgb;
    vec2 slope=vec2(texture2D(surface,grainUV+vec2(.004,0.0)).b-texture2D(surface,grainUV-vec2(.004,0.0)).b,
                    texture2D(surface,grainUV+vec2(0.0,.004)).b-texture2D(surface,grainUV-vec2(0.0,.004)).b);
    vec2 uv=reflectionUV.xy/reflectionUV.w+slope*.035;
    vec2 radius=texel*(1.15+grain.g*1.8);
    vec3 reflected=texture2D(tDiffuse,uv).rgb*.4;
    reflected+=texture2D(tDiffuse,uv+vec2(radius.x,0.0)).rgb*.15;
    reflected+=texture2D(tDiffuse,uv-vec2(radius.x,0.0)).rgb*.15;
    reflected+=texture2D(tDiffuse,uv+vec2(0.0,radius.y)).rgb*.15;
    reflected+=texture2D(tDiffuse,uv-vec2(0.0,radius.y)).rgb*.15;
    float facing=clamp(normalize(cameraPosition-floorWorld).y,0.0,1.0);
    float fresnel=.12+.48*pow(1.0-facing,3.0);
    vec3 body=color*(.75+grain.r*.35);
    gl_FragColor=vec4(mix(body,reflected*vec3(1.0,.985,.97),fresnel),1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`,
  };
  const floor = new Reflector(geometry, { textureWidth: resolution, textureHeight: resolution, multisample: 0, clipBias: 0.003, shader, color: "#201b18" });
  floor.name = "Polished charcoal resin floor";
  (floor.material as T.ShaderMaterial).uniforms.surface.value = packedMap;
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0.002, 2);
  // Only re-capture the reflection when the camera moved (or at a low cadence when still).
  const capture = floor.onBeforeRender;
  const previousView = new T.Matrix4(), previousProjection = new T.Matrix4();
  let last = -Infinity;
  floor.onBeforeRender = function (renderer, scene, camera, ...rest) {
    const now = performance.now();
    const moved = !previousView.equals(camera.matrixWorld) || !previousProjection.equals(camera.projectionMatrix);
    if (!moved && now - last < (mobile ? 66 : 33)) return;
    capture.call(this, renderer, scene, camera, ...rest);
    previousView.copy(camera.matrixWorld);
    previousProjection.copy(camera.projectionMatrix);
    last = now;
  };
  return floor;
}

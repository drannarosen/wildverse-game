import { useFrame, useThree } from '@react-three/fiber';
import { type RefObject, useEffect, useMemo } from 'react';
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CustomBlending,
  DataTexture,
  FloatType,
  HalfFloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix3,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  RedFormat,
  RepeatWrapping,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  type Texture,
  Vector2,
  Vector3,
  type Vector4,
  type WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import ephemeris from '../content/ephemeris.bin?url';
import { readStars, type Star } from '../content/stars';
import starFile from '../content/stars.bin?url';
import { air, lightThrough, THROUGH } from '../physics/air';
import {
  covers,
  type RealSky,
  readTables,
  realSky,
  type Tables,
  type Turn,
} from '../physics/realSky';
import { fetchLater } from '../save/kept';
import cities from './earth/cities.webp';
import clouds from './earth/clouds.webp';
import sharpClouds from './earth/clouds-sharp.webp';
import ground from './earth/ground.webp';
import sharpGround from './earth/ground-sharp.webp';
import moon from './earth/moon.webp';
import scattered from './earth/scattered.bin?url';
import sea from './earth/sea.webp';
import { earthFragment, moonFragment, moonVertex, SCATTERED } from './earthShader';
import { textureAt, useFirstNumbers, useFirstPictures } from './loaders';
import { colorOf, temperatureOf } from './starColor';
import { type Station, stationFor, TAN } from './station';

/** The Moon is drawn this many times too wide. At its true size it is 20 dots on an iPad. */
const MOON_GROWN = 5;
/** It changes between the two in about this many seconds. */
const MOON_SECONDS = 1.2;
/** Each picture is drawn this many times, each a part of a dot aside, so that edges are smooth. */
const NUDGES: [number, number][] = [
  [0, 0],
  [-0.375, 0.125],
  [0.125, 0.375],
  [0.375, -0.125],
];
/** Drawing it takes long, so it is done in strips, one in a frame. The first one is wanted sooner. */
const STRIPS = 60;
const FIRST_AT_ONCE = 6;
/** Before 2026-12-02 and after 2046, or on a device that has lost the time, it shows this evening. */
const THE_FIRST_EVENING = Date.parse('2026-12-24T01:30:00Z') / 1000;

const fullScreen = /* glsl */ `
varying vec2 vAt;
void main() {
  vAt = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const showFragment = /* glsl */ `
uniform sampler2D uBefore, uNow;
uniform vec4 uFrame;
uniform float uFade, uDown, uShow;
varying vec2 vAt;
void main() {
  // From the screen into the frame of the picture.
  vec2 at = 0.5 + 0.5 * (vAt * 2.0 - 1.0 - uFrame.xy) / uFrame.zw + vec2(0.0, uDown);
  vec3 light = mix(texture(uBefore, at).rgb, texture(uNow, at).rgb, uFade) * uShow;
  gl_FragColor = vec4(at.y > 1.0 || at.y < 0.0 || abs(at.x - 0.5) > 0.5 ? vec3(0.0) : light, 1.0);
  #include <colorspace_fragment>
  // A dot's worth of grain, or the soft dusk would show steps.
  float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  gl_FragColor.rgb += (grain - 0.5) / 255.0;
}
`;

const starVertex = /* glsl */ `
attribute vec3 tint;
attribute float size;
uniform mat3 uTurn;
uniform vec3 uEye, uForward, uSide, uTop;
uniform vec2 uSize;
uniform vec4 uFrame;
uniform float uTan, uDown, uShow;
varying vec3 vTint;
void main() {
  vec3 way = uTurn * position;
  float near = dot(uEye, way);
  // Behind Earth or its air.
  bool hidden = near < 0.0 && sqrt(dot(uEye, uEye) - near * near) < ${(air.ground + 70).toFixed(1)};
  float ahead = dot(way, uForward);
  vec2 part = uFrame.zw * uSize;
  vec2 at = vec2(dot(way, uSide) * part.y / part.x, dot(way, uTop)) / (ahead * uTan);
  at = uFrame.xy + uFrame.zw * (at - vec2(0.0, 2.0 * uDown));
  gl_Position = hidden || ahead <= 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : vec4(at, 0.0, 1.0);
  gl_PointSize = size * uSize.y;
  vTint = tint * uShow;
}
`;
const starFragment = /* glsl */ `
varying vec3 vTint;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  gl_FragColor = vec4(vTint * exp(-dot(p, p) * 11.0), 1.0);
  #include <colorspace_fragment>
}
`;

function starsAround(stars: Star[]) {
  const position = new Float32Array(stars.length * 3);
  const tint = new Float32Array(stars.length * 3);
  const size = new Float32Array(stars.length);
  for (const [i, { way, magnitude, colorIndex }] of stars.entries()) {
    position.set(way, i * 3);
    // A bright star is really 1,000 times brighter than a faint one. No screen can show that.
    const light = 10 ** (-0.4 * magnitude);
    const shown = Math.min(1, 0.84 * (light * 30) ** 0.36);
    const color = colorIndex === null ? [1, 1, 1] : colorOf(temperatureOf(colorIndex));
    tint.set(
      color.map((part) => part * shown ** 2.2),
      i * 3,
    );
    size[i] = (2 * (2.6 + 3.6 * Math.min(1, Math.sqrt(light)))) / 1640;
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(position, 3));
  geometry.setAttribute('tint', new BufferAttribute(tint, 3));
  geometry.setAttribute('size', new BufferAttribute(size, 1));
  return geometry;
}

const table = (values: Float32Array<ArrayBuffer>, width: number, height: number) => {
  const texture = new DataTexture(values, width, height);
  texture.type = FloatType;
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
};

/** One number for each dot takes a quarter of the memory. */
const single = (texture: Texture) => {
  texture.format = RedFormat;
  return aroundTheWorld(texture);
};
const aroundTheWorld = (texture: Texture) => {
  texture.wrapS = RepeatWrapping;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.anisotropy = 8;
  return texture;
};
const inColor = (texture: Texture) => {
  texture.colorSpace = SRGBColorSpace;
  return aroundTheWorld(texture);
};

const flat = (turn: Turn) => turn.flat() as Parameters<Matrix3['set']>;

/** What a picture shows. */
type View = { station: Station; real: RealSky };

/** Draws Earth into pictures, a strip at a time, and says which two to show and how to mix them. */
class Painter {
  private readonly camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly scene = new Scene();
  private pictures: WebGLRenderTarget[] = [];
  /** Finished pictures so far, and how many strips of the next one are done. */
  private finished = 0;
  private strips = 0;
  private station: Station | undefined;
  /** What is on the pictures: the last two that are finished, and the one being drawn. */
  private views: View[] = [];

  private readonly values = {
    uEye: { value: new Vector3() },
    uSun: { value: new Vector3() },
    uMoon: { value: new Vector3() },
    uForward: { value: new Vector3() },
    uSide: { value: new Vector3() },
    uTop: { value: new Vector3() },
    uSize: { value: new Vector2() },
    uNudge: { value: new Vector2() },
    uExposure: { value: 1 },
    /** How much of the picture this pass is. */
    uShare: { value: 1 },
    uTan: { value: TAN },
  };

  /** Better maps, for the next picture. */
  sharper: Record<string, Texture> = {};

  constructor(
    private readonly maps: Record<string, { value: Texture }>,
    private readonly tables: Tables,
  ) {
    const material = new ShaderMaterial({
      vertexShader: fullScreen,
      fragmentShader: earthFragment,
      uniforms: { ...maps, ...this.values },
      ...{ transparent: true, depthTest: false, depthWrite: false },
    });
    const sheet = new Mesh(new PlaneGeometry(2, 2), material);
    sheet.frustumCulled = false;
    this.scene.add(sheet);
  }

  dispose() {
    for (const picture of this.pictures) picture.dispose();
    this.pictures = [];
    this.finished = this.strips = 0;
    // Turned on its side, the screen shows other ground, so the station may have to stand elsewhere.
    this.station = undefined;
  }

  /** Something is ready to be shown. */
  get ready() {
    return this.finished > 0 || this.strips >= STRIPS;
  }

  private pictureOf(number: number) {
    return this.pictures[number % 3] as WebGLRenderTarget;
  }

  /** The two pictures to mix, and how much of the later one. A view never waits for the next. */
  get showing() {
    const now = Math.max(this.finished - 1, 0);
    const before = Math.max(now - 1, 0);
    const fade = this.finished < 2 ? 1 : this.strips / (STRIPS * NUDGES.length);
    return {
      before: this.pictureOf(before).texture,
      now: this.pictureOf(now).texture,
      fade,
      view: this.views[now % 3] as View,
    };
  }

  private begin(width: number, height: number) {
    const unix = Date.now() / 1000;
    const real = realSky(covers(unix, this.tables) ? unix : THE_FIRST_EVENING, this.tables);
    const station = stationFor(real, width / height, this.station);
    this.station = station;
    this.views[this.finished % 3] = { station, real };
    for (const [name, sharp] of Object.entries(this.sharper)) {
      const map = this.maps[name];
      map?.value.dispose();
      if (map) map.value = sharp;
    }
    this.sharper = {};
    const { values } = this;
    values.uSun.value.set(...real.sun).normalize();
    values.uMoon.value.set(...real.moon);
    values.uEye.value.set(...station.eye);
    values.uForward.value.set(...station.forward);
    values.uSide.value.set(...station.side);
    values.uTop.value.set(...station.top);
    values.uExposure.value = station.exposure;
    values.uSize.value.set(width, height);
  }

  /** Paint some more of the sky as it is seen from the deck, in a frame of this size. */
  paint(gl: WebGLRenderer, frame: Vector4) {
    const screen = gl.getDrawingBufferSize(new Vector2());
    const [width, height] = [Math.round(screen.x * frame.z), Math.round(screen.y * frame.w)];
    const old = this.pictures[0];
    if (!old || old.width !== width || old.height !== height) {
      this.dispose();
      const options = { type: HalfFloatType, depthBuffer: false } as const;
      this.pictures = [0, 1, 2].map(() => new WebGLRenderTarget(width, height, options));
    }
    const { autoClear } = gl;
    gl.autoClear = false;
    for (let i = 0; i < (this.finished === 0 ? FIRST_AT_ONCE : 1); i++)
      this.strip(gl, height, width);
    gl.setRenderTarget(null);
    gl.autoClear = autoClear;
  }

  private strip(gl: WebGLRenderer, height: number, width: number) {
    if (this.strips === 0) this.begin(width, height);
    const pass = Math.floor(this.strips / STRIPS);
    const row = this.strips % STRIPS;
    // Each pass is mixed into those before it, so that all count the same.
    this.values.uShare.value = 1 / (pass + 1);
    this.values.uNudge.value.set(...(NUDGES[pass] ?? [0, 0]));
    const picture = this.pictureOf(this.finished);
    const from = Math.floor((row * height) / STRIPS);
    picture.scissorTest = true;
    picture.scissor.set(0, from, width, Math.floor(((row + 1) * height) / STRIPS) - from);
    gl.setRenderTarget(picture);
    gl.render(this.scene, this.camera);
    this.strips += 1;
    if (this.strips === STRIPS * NUDGES.length) {
      this.strips = 0;
      this.finished += 1;
    }
  }
}

async function sharpMaps() {
  const [clouds, ground] = await Promise.all(
    [sharpClouds, sharpGround].map((map) => textureAt(map, fetchLater)),
  );
  return { uClouds: single(clouds as Texture), uGround: inColor(ground as Texture) };
}

type Props = {
  /** How far the ship has turned away from Earth: 0 at the station, 1 when it is out of sight. */
  gone: RefObject<number>;
  /** Where the picture is on the screen now, and where it is at the station: see leaving.ts. */
  frame: RefObject<Vector4>;
  home: RefObject<Vector4>;
  /** The first picture of Earth is on the screen. */
  onReady: () => void;
  /** Draw the Moon as large as it really looks. */
  moonTrue: boolean;
};

/**
 * The view from Nova Station: Earth, the Moon and the stars where they really are right now.
 * It is behind everything else, whatever the camera does.
 */
export function Earth({ gone, frame, home, moonTrue, onReady }: Props) {
  const gl = useThree((state) => state.gl);
  const [groundMap, cloudMap, seaMap, cityMap, moonMap] = useFirstPictures([
    ground,
    clouds,
    sea,
    cities,
    moon,
  ]) as [Texture, Texture, Texture, Texture, Texture];
  const [places, light, starPlaces] = useFirstNumbers([ephemeris, scattered, starFile]) as [
    ArrayBuffer,
    ArrayBuffer,
    ArrayBuffer,
  ];

  const painter = useMemo(() => {
    gl.getContext().getExtension('OES_texture_float_linear');
    const maps = {
      uGround: { value: inColor(groundMap) },
      uClouds: { value: single(cloudMap) },
      uSea: { value: single(seaMap) },
      uCities: { value: single(cityMap) },
      uThrough: { value: table(lightThrough(), THROUGH.slants, THROUGH.heights) },
      uScattered: {
        value: table(new Float32Array(light), SCATTERED.slants, SCATTERED.heights),
      },
    };
    return new Painter(maps, readTables(places));
  }, [gl, groundMap, cloudMap, seaMap, cityMap, places, light]);
  useEffect(() => {
    let gone = false;
    // They are half of all there is to download, so the first view does not wait for them.
    sharpMaps().then(
      (maps) => {
        if (!gone) painter.sharper = maps;
      },
      // Offline before they came: the soft ones stay.
      () => undefined,
    );
    return () => {
      gone = true;
      painter.dispose();
    };
  }, [painter]);

  const { sheet, starMaterial, moonMaterial, starShape, mix, turned, lit } = useMemo(() => {
    const common = {
      // Not `transparent`, or they would be drawn after the worlds, which must hide them.
      ...{ depthTest: false, depthWrite: false, blending: AdditiveBlending },
    };
    // These two are changed in every frame. A material keeps the very object it is given.
    const both = { uDown: { value: 0 }, uShow: { value: 0 }, uFrame: { value: frame.current } };
    const mix = {
      ...both,
      uBefore: { value: null as Texture | null },
      uNow: { value: null as Texture | null },
      uFade: { value: 1 },
    };
    const turned = {
      ...both,
      uTurn: { value: new Matrix3() },
      uEye: { value: new Vector3() },
      uForward: { value: new Vector3() },
      uSide: { value: new Vector3() },
      uTop: { value: new Vector3() },
      uSize: { value: new Vector2(1, 1) },
      uTan: { value: TAN },
    };
    const lit = {
      ...turned,
      uMap: { value: inColor(moonMap) },
      uSun: { value: new Vector3() },
      uMoon: { value: new Vector3() },
      uToMoon: { value: new Matrix3() },
      uExposure: { value: 1 },
      uGrown: { value: MOON_GROWN },
    };
    return {
      mix,
      turned,
      lit,
      moonMaterial: new ShaderMaterial({
        // It hides the stars behind it.
        ...{ ...common, blending: CustomBlending },
        vertexShader: moonVertex,
        fragmentShader: moonFragment,
        uniforms: lit,
      }),
      sheet: new ShaderMaterial({
        ...common,
        vertexShader: fullScreen,
        fragmentShader: showFragment,
        uniforms: mix,
      }),
      starMaterial: new ShaderMaterial({
        ...common,
        vertexShader: starVertex,
        fragmentShader: starFragment,
        uniforms: turned,
      }),
      starShape: starsAround(readStars(starPlaces)),
    };
  }, [moonMap, starPlaces, frame]);

  useFrame(({ gl }, seconds) => {
    // With motion reduced the ship is away at once, so this is told before the drawing stops.
    mix.uDown.value = gone.current;
    if (gone.current >= 1) return;
    // While the ship turns, all the time there is goes to the flight.
    if (gone.current === 0 || !painter.ready) painter.paint(gl, home.current);
    if (!painter.ready) return;
    if (mix.uShow.value === 0) onReady();
    const { before, now, fade, view } = painter.showing;
    mix.uShow.value = Math.min(mix.uShow.value + seconds / 0.8, 1);
    mix.uBefore.value = before;
    mix.uNow.value = now;
    mix.uFade.value = fade;
    const { real, station } = view;
    turned.uTurn.value.set(...flat(real.stars));
    turned.uEye.value.set(...station.eye);
    turned.uForward.value.set(...station.forward);
    turned.uSide.value.set(...station.side);
    turned.uTop.value.set(...station.top);
    gl.getDrawingBufferSize(turned.uSize.value);
    lit.uSun.value.set(...real.sun).normalize();
    lit.uMoon.value.set(...real.moon);
    lit.uToMoon.value.set(...flat(real.toMoon));
    lit.uExposure.value = station.exposure;
    // It shrinks and grows by equal ratios, which looks even.
    const step = MOON_GROWN ** (seconds / MOON_SECONDS);
    lit.uGrown.value = moonTrue
      ? Math.max(lit.uGrown.value / step, 1)
      : Math.min(lit.uGrown.value * step, MOON_GROWN);
  });

  return (
    <>
      <mesh material={sheet} renderOrder={-20} frustumCulled={false} raycast={() => null}>
        <planeGeometry args={[2, 2]} />
      </mesh>
      <points
        geometry={starShape}
        material={starMaterial}
        renderOrder={-19}
        frustumCulled={false}
        raycast={() => null}
      />
      <mesh material={moonMaterial} renderOrder={-18} frustumCulled={false} raycast={() => null}>
        <planeGeometry args={[2, 2]} />
      </mesh>
    </>
  );
}

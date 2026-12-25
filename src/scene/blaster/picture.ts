import {
  ACESFilmicToneMapping,
  Color,
  DirectionalLight,
  Group,
  HalfFloatType,
  HemisphereLight,
  InstancedMesh,
  Matrix4,
  Mesh,
  type Object3D,
  PerspectiveCamera,
  Quaternion,
  Scene,
  type ShaderMaterial,
  type Texture,
  Vector2,
  Vector3,
  WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import {
  type Blaster,
  chained,
  goalOf,
  type Rock,
  type Shot,
  shareOf,
  totalOf,
  type Wave,
} from '../../game/blaster';
import { ROUNDS } from '../../game/mission';
import { seededRandom } from '../../game/random';
import {
  cameraFrom,
  type Path,
  type Place,
  pathOf,
  ROCK,
  rockAt,
  rockStill,
  seenAt,
  shipSpot,
  type Touched,
  VIEW,
} from '../drift';
import { type Layout, pilotLook, type Spot } from '../layout';
import { Backdrop } from './backdrop';
import { Beams, Blasts, makeReticle } from './blast';
import { HEAD, makeCheese, makeSaucer, makeShip, type Saucer } from './craft';
import { mirrored, SUN } from './light';
import { rockMaterial, rockShape } from './rocks';
import { Sharpness } from './sharpness';
import { FLIGHT, HIT, HOME, HOT, VOLLEY } from './times';

export type Scenery = {
  game: Blaster;
  layout: Layout;
  calm: boolean;
  /** A rock to look at, after a long quiet spell. */
  hint: number | null;
  /** Each rock's button follows it. It gets pixels from the middle of the screen, and a size. */
  onMove: (id: number, x: number, y: number, size: number) => void;
  onStep: (step: number) => void;
  /** Something blows up. A rock is small, a saucer larger, and the big mouse is the largest. */
  onBlast: (size: number) => void;
  /** Where a finger came down last, beside the rocks. */
  poke: Poke | null;
  /** This device is too slow for it, even with the least in the picture. */
  onSlow: () => void;
};

export type Poke = { spot: Spot; what: Touched };

const TINT = {
  bolt: new Color(0.35, 1.0, 1.5),
  arc: new Color(0.85, 0.62, 2.0),
  gold: new Color(1.8, 0.85, 0.1),
  wrong: new Color(2.4, 0.3, 0.16),
  rock: new Color(1.5, 1.05, 0.6),
  mouse: new Color(1.6, 0.6, 1.3),
  dust: new Color(0.55, 0.75, 1.5),
};
/** Rocks of a new wave come one after another, in seconds. */
const APART = 0.13;
/** Seconds between two steps of the march, when all mice are there and when one is left. */
const STEP = { slow: 0.85, quick: 0.42 };
const SHAPES = 6;
/** Asteroids far away, that the ship flies past. */
const FAR_ROCKS = 90;
const MOUSE = 0.125;
const BIG_MOUSE = 0.195;
/** How long a touch is answered by the ship and by a mouse, in seconds. */
const ANSWER = 0.75;

const part = (p: number) => Math.min(Math.max(p, 0), 1);
/** Come nearer to a goal by the same share in the same time, however long a frame is. */
const nearer = (seconds: number, passed: number) => 1 - Math.exp(-passed / seconds);
const set = ({ uniforms }: ShaderMaterial, name: string, value: number) => {
  const uniform = uniforms[name];
  if (uniform) uniform.value = value;
};

/** An asteroid with a number, from when it comes until a shot has reached it. */
type Body = {
  rock: Rock;
  path: Path;
  mesh: Mesh;
  material: ShaderMaterial;
  reticle: ReturnType<typeof makeReticle>;
  at: Place;
  chosen: number;
  /** When it was chosen, and when it blows up. */
  since: number;
  dies: number;
};

/** One shot or slip, and what is still to happen after it. */
type Event = { shot: Shot; hit: boolean; at: number; target: Spot; nth: number; struck: boolean };

/** The last wave is one big mouse, that takes every shot. */
const isBig = ({ round }: Blaster) => round === ROUNDS - 1;

/**
 * The picture of Nova Blaster. It draws the state of the game and decides nothing. It is drawn in
 * more light than a screen can show, and the brightest of it spills over.
 */
export class Picture {
  private readonly gl: WebGLRenderer;
  private readonly composer: EffectComposer;
  private readonly bloom: UnrealBloomPass;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(VIEW, 1, 0.05, 40);
  private readonly backdrop = new Backdrop();
  private readonly mirror: Texture;
  private readonly shapes = Array.from({ length: SHAPES }, (_, i) => rockShape(i + 1, 26));
  private readonly far: InstancedMesh;
  private readonly farSpots: { x: number; y: number; z: number; size: number; axis: Vector3 }[];
  private readonly blasts = new Blasts();
  private readonly beams = new Beams();
  private readonly ship = makeShip();
  private readonly craft = new Group();
  private readonly mice: Saucer[];
  private readonly big: Saucer;
  private readonly falling: Mesh[];
  private bodies = new Map<number, Body>();
  private wave: Wave | null = null;
  private events: Event[] = [];
  private step = 0;
  private stepAt = 0;
  private share = 0;
  private shake = 0;
  private recoil = 0;
  private lean = 0;
  private poke: Poke | null = null;
  /** When the ship was stroked, and which mouse was startled when. */
  private stroked = -9;
  private startled = { which: 0, at: -9 };
  private unit = 1;
  private size = '';
  private readonly sharpness = new Sharpness(window.devicePixelRatio);
  /** Used again and again, so that nothing has to be thrown away while playing. */
  private readonly hand = {
    ...{ matrix: new Matrix4(), turn: new Quaternion() },
    ...{ place: new Vector3(), scale: new Vector3() },
  };

  constructor(canvas: HTMLCanvasElement) {
    this.gl = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.gl.toneMapping = ACESFilmicToneMapping;
    this.gl.toneMappingExposure = 1.12;
    this.mirror = mirrored(this.gl);
    this.scene.environment = this.mirror;
    this.scene.environmentIntensity = 0.75;
    const sun = new DirectionalLight('#fff1de', 3.4);
    sun.position.copy(SUN);
    this.scene.add(sun, new HemisphereLight('#5a4bb0', '#1c6f74', 0.9), this.camera);
    this.camera.add(this.backdrop.mesh);

    const random = seededRandom(1979);
    this.far = new InstancedMesh(rockShape(40, 7), rockMaterial(40), FAR_ROCKS);
    this.far.frustumCulled = false;
    this.farSpots = Array.from({ length: FAR_ROCKS }, () => {
      const angle = random() * 2 * Math.PI;
      const out = 0.55 + 2.6 * Math.sqrt(random());
      return {
        ...{ x: out * 1.5 * Math.cos(angle), y: out * 0.8 * Math.sin(angle), z: random() },
        size: 0.018 + 0.1 * random() ** 3,
        axis: new Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize(),
      };
    });
    this.mice = Array.from({ length: 4 }, () => makeSaucer(0));
    this.big = makeSaucer(4);
    this.falling = [makeCheese(), makeCheese()];
    this.craft.add(this.ship.group);
    this.scene.add(
      ...[this.far, this.craft, this.beams.group, this.blasts.group, this.big.group],
      ...this.mice.map(({ group }) => group),
      ...this.falling,
    );
    this.big.beam.visible = false;
    this.big.cheese.visible = false;

    // Half floats hold light brighter than white, and four samples keep the edges smooth.
    const target = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 4 });
    this.composer = new EffectComposer(this.gl, target);
    this.bloom = new UnrealBloomPass(new Vector2(1, 1), 0.3, 0.45, 1);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
  }

  dispose() {
    this.scene.traverse((thing: Object3D) => {
      if (!(thing instanceof Mesh)) return;
      thing.geometry.dispose();
      for (const material of [thing.material].flat()) material.dispose();
    });
    for (const shape of this.shapes) shape.dispose();
    this.backdrop.dispose();
    this.mirror.dispose();
    this.bloom.dispose();
    this.composer.dispose();
    this.gl.dispose();
    this.gl.forceContextLoss();
  }

  private fit(layout: Layout) {
    const { clientWidth: wide, clientHeight: high } = this.gl.domElement;
    const sharp = this.sharpness.now;
    const size = `${wide} ${high} ${sharp}`;
    if (size === this.size || wide === 0 || high === 0) return;
    this.size = size;
    this.unit = Math.min(high / layout.height, wide / layout.width);
    const seen = high / this.unit;
    const distance = cameraFrom(layout.height);
    this.camera.fov = (2 * Math.atan(seen / 2 / distance) * 180) / Math.PI;
    this.camera.aspect = wide / high;
    this.camera.position.set(0, 0, distance);
    this.camera.updateProjectionMatrix();
    this.gl.setPixelRatio(sharp);
    this.gl.setSize(wide, high, false);
    this.composer.setPixelRatio(sharp);
    this.composer.setSize(wide, high);
    const pixels = this.gl.getDrawingBufferSize(new Vector2());
    this.backdrop.draw(this.gl, pixels, wide / this.unit, seen, 30, distance);
  }

  /** One more picture was wanted after so many seconds. */
  keepUp(seconds: number, { onSlow }: Scenery) {
    this.sharpness.frame(seconds);
    if (this.sharpness.hopeless) onSlow();
  }

  draw(props: Scenery, now: number, passed: number) {
    this.fit(props.layout);
    this.bloom.enabled = this.sharpness.glow;
    this.far.visible = this.sharpness.far;
    const { game, calm } = props;
    const wave = game.stage === 'playing' ? game.puzzle : null;
    this.notice(wave, props, now);
    this.answer(wave, props, now);
    this.march(wave, props, now);
    this.drift(calm ? 0 : now);
    this.asteroids(wave, props, now, passed);
    this.fly(wave, props, now, passed);
    this.saucers(wave, props, now);
    this.cheese(props, now);
    this.beams.update(now);
    this.blasts.update(now, this.gl.getDrawingBufferSize(new Vector2()).y, calm);

    this.shake = Math.max(this.shake - passed / 0.4, 0);
    const jolt = calm ? 0 : 0.006 * this.shake ** 2;
    this.camera.position.x = jolt * Math.sin(now * 47);
    this.camera.position.y = jolt * Math.sin(now * 61 + 1);
    const slow = calm ? 0 : now;
    this.backdrop.mesh.position.x = 0.35 * Math.sin(slow * 0.05);
    this.backdrop.mesh.position.y = 0.25 * Math.sin(slow * 0.037);
    this.events = this.events.filter(({ at }) => now - at < HOME + 0.2);
    this.composer.render(passed);
  }

  /** See what has changed since the last frame, and set off what follows from it. */
  private notice(wave: Wave | null, props: Scenery, now: number) {
    const before = this.wave;
    this.wave = wave;
    if (wave === before) return;
    const fresh =
      !wave || !before || before.problem !== wave.problem || before.nextId > wave.nextId;
    if (fresh) {
      for (const body of this.bodies.values()) this.remove(body);
      this.bodies.clear();
      this.events = [];
    } else if (wave.last && wave.last !== before.last) {
      const hit = wave.done > before.done;
      const nth = before.done;
      const target = this.mouseSpot(props, nth);
      this.events.push({ ...{ shot: wave.last, hit, at: now, nth, target }, struck: false });
      if (hit) this.volley(wave.last, props, target, now);
      else this.shake = 0.6;
    }
    if (!wave) return;
    let coming = 0;
    for (const rock of wave.rocks) {
      if (this.bodies.has(rock.id)) continue;
      const wait = fresh ? 0 : HIT - 0.25;
      this.bodies.set(rock.id, this.add(rock, wave.seed, now + wait + APART * coming++));
    }
  }

  /** A finger that came down beside the rocks is answered too. */
  private answer(wave: Wave | null, props: Scenery, now: number) {
    const { poke } = props;
    if (!poke || poke === this.poke) return;
    this.poke = poke;
    const { spot, what } = poke;
    if (what === 'ship') this.stroked = now;
    else if (what === 'mice') {
      const far = (i: number) => Math.abs(this.mouseSpot(props, i).x - spot.x);
      const here = this.mice.map((_, i) => i).slice(wave?.done ?? 0);
      this.startled = { which: here.sort((a, b) => far(a) - far(b))[0] ?? 0, at: now };
    } else this.blasts.start({ ...spot, z: 0 }, 0.04, TINT.dust, now, 'dust');
  }

  private add(rock: Rock, seed: number, born: number): Body {
    const path = pathOf(rock.id + seed, rock.lane, born);
    const material = rockMaterial((rock.id * 7 + seed) % 23);
    set(material, 'uMinus', rock.n < 0 ? 1 : 0);
    const mesh = new Mesh(this.shapes[(rock.id + seed) % SHAPES], material);
    const reticle = makeReticle();
    this.scene.add(mesh, reticle);
    const at = { x: 0, y: 0, z: -9 };
    return { ...{ rock, path, mesh, material, reticle, at }, chosen: 0, since: 0, dies: Infinity };
  }

  private remove({ mesh, material, reticle }: Body) {
    this.scene.remove(mesh, reticle);
    material.dispose();
    reticle.geometry.dispose();
    reticle.material.dispose();
  }

  /** The two guns, where they end. */
  private gun(side: number): Place {
    const { x, y } = this.craft.position;
    const size = this.craft.scale.x;
    return { x: x + side * 0.72 * size, y: y + 0.3 * size, z: -0.02 };
  }

  /** A shot from each gun at every rock in turn, and then both at the saucer. */
  private volley({ rocks }: Shot, props: Scenery, target: Spot, now: number) {
    for (const [i, { id }] of rocks.entries()) {
      const body = this.bodies.get(id);
      if (!body) continue;
      const start = now + VOLLEY * i;
      body.dies = start + FLIGHT;
      for (const side of [-1, 1]) {
        const from = this.gun(side);
        const shot = { from, to: { ...body.at }, start, seconds: FLIGHT, long: 0.2, wide: 0.055 };
        this.beams.shoot(shot, TINT.bolt);
      }
    }
    const to = { ...target, z: -0.3 };
    for (const side of [-1, 1]) {
      const from = this.gun(side);
      const start = now + HIT - 0.17;
      this.beams.shoot({ from, to, start, seconds: 0.17, long: 0.3, wide: 0.085 }, TINT.gold);
    }
    this.recoil = props.calm ? 0 : 1;
  }

  private march(wave: Wave | null, { onStep }: Scenery, now: number) {
    const count = wave?.problem.goals.length ?? 1;
    const left = wave ? count - wave.done : 1;
    const pace = wave ? STEP.slow + (STEP.quick - STEP.slow) * (1 - left / count) : STEP.slow;
    if (now - this.stepAt < pace) return;
    this.stepAt = now;
    this.step++;
    if (wave && left > 0) onStep(this.step);
  }

  /** The asteroids far away come slowly nearer, and begin again behind. */
  private drift(now: number) {
    const { matrix, turn, place, scale } = this.hand;
    for (const [i, { x, y, z, size, axis }] of this.farSpots.entries()) {
      const p = (z + now * 0.011) % 1;
      const shown = part(p / 0.15) * part((1 - p) / 0.12);
      place.set(x, y, -14 + 11.8 * p);
      turn.setFromAxisAngle(axis, z * 20 + now * (0.1 + 0.25 * z));
      this.far.setMatrixAt(i, matrix.compose(place, turn, scale.setScalar(size * shown * 1.7)));
    }
    this.far.instanceMatrix.needsUpdate = true;
  }

  private asteroids(wave: Wave | null, props: Scenery, now: number, passed: number) {
    const { layout, calm, hint, onMove } = props;
    const slip = this.events.findLast(({ hit }) => !hit);
    const since = slip ? now - slip.at : 9;
    for (const [id, body] of this.bodies) {
      const { rock, path, mesh, material, reticle } = body;
      if (now >= body.dies) {
        this.blasts.start(body.at, ROCK * 0.8, TINT.rock, now, 'rock');
        props.onBlast(0.4);
        this.shake = Math.max(this.shake, 0.55);
        this.remove(body);
        this.bodies.delete(id);
        continue;
      }
      // One that is being shot waits for it where it was.
      if (body.dies === Infinity)
        body.at = calm ? rockStill(path, layout) : rockAt(path, now, layout);
      const chosen = body.dies < Infinity || wave?.chain.includes(id) === true;
      if (chosen && body.since === 0) body.since = now;
      if (!chosen) body.since = 0;
      body.chosen += ((chosen ? 1 : 0) - body.chosen) * nearer(0.06, passed);
      const wrong = slip?.shot.rocks.some((one) => one.id === id) ? part(1 - since / HOT) : 0;
      const shaking = calm ? 0 : wrong * 0.007 * Math.sin(now * 55);
      const { x, y, z } = body.at;
      mesh.position.set(x + shaking, y, z);
      // Whoever is unsure sees one rock swell, slowly.
      const hinted = hint === id ? (calm ? 1 : 0.5 - 0.5 * Math.cos(now * 3.5)) : 0;
      mesh.scale.setScalar(ROCK * 0.49 * path.size * (1 + 0.05 * body.chosen + 0.12 * hinted));
      mesh.quaternion.setFromAxisAngle(
        new Vector3(...path.axis),
        path.phase[0] + (calm ? 0 : now * path.spin),
      );
      set(material, 'uChosen', body.chosen);
      set(material, 'uWrong', wrong);
      set(material, 'uHint', hinted);
      set(material, 'uTime', calm ? 0 : now);
      const locking = calm ? 1 : part((now - body.since) / 0.2);
      reticle.visible = body.chosen > 0.02 || wrong > 0.02;
      reticle.position.set(x + shaking, y, z);
      reticle.scale.setScalar(ROCK * 0.62 * (1.7 - 0.7 * (1 - (1 - locking) ** 3)));
      set(reticle.material, 'uLight', Math.max(body.chosen, wrong));
      set(reticle.material, 'uTime', calm ? 0 : now);
      reticle.material.uniforms.uTint?.value.copy(wrong > 0 ? TINT.wrong : TINT.gold);
      if (body.dies < Infinity) continue;
      const seen = seenAt(body.at, layout.height);
      onMove(rock.id, seen.x * this.unit, -seen.y * this.unit, now < path.born ? 0 : seen.size);
    }
  }

  /** The ship, its ring, and the lightning to what he has chosen. */
  private fly(wave: Wave | null, props: Scenery, now: number, passed: number) {
    const { layout, calm, game } = props;
    const joined = wave ? chained(wave) : [];
    const spots = joined.flatMap(({ id }) => this.bodies.get(id)?.at ?? []);
    const goal = shipSpot(layout, wave !== null);
    const ease = this.craft.userData.placed && !calm ? nearer(0.28, passed) : 1;
    this.craft.userData.placed = true;
    const { position, scale, rotation } = this.craft;
    const bob = calm ? 0 : 0.004 * Math.sin(now * 1.3);
    this.recoil = Math.max(this.recoil - passed / 0.35, 0);
    position.x += (goal.x - position.x) * ease;
    position.y += (goal.y + bob - 0.02 * this.recoil ** 2 - position.y) * ease;
    position.z = 0.02;
    scale.setScalar(
      scale.x === 1 && ease === 1 ? goal.size : scale.x + (goal.size - scale.x) * ease,
    );
    const last = spots.at(-1);
    this.lean += ((calm ? 0 : (last?.x ?? 0)) - this.lean) * nearer(0.18, passed);
    const slow = calm ? 0 : now;
    const stroked = part(1 - (now - this.stroked) / ANSWER);
    rotation.set(
      -0.12 + 0.05 * Math.sin(slow * 0.9),
      this.lean * 0.6 + 0.05 * Math.sin(slow * 0.6),
      -this.lean * 0.22 + (calm ? 0 : 0.045 * stroked * Math.sin(now * 40)),
    );

    const latest = this.events.at(-1);
    const since = latest ? now - latest.at : 9;
    const slip = this.events.findLast(({ hit }) => !hit);
    const hot = slip ? part(1 - (now - slip.at) / HOT) : 0;
    let full = 0;
    if (wave) {
      const { op } = wave.problem;
      const held = latest && since < (latest.hit ? HIT : HOT) && joined.length === 0;
      if (held) full = shareOf(op, latest.shot.total, latest.shot.goal);
      else if (joined.length > 0) {
        const total = totalOf(
          op,
          joined.map(({ n }) => n),
        );
        full = shareOf(op, total, goalOf(wave));
      }
    }
    this.share += (full - this.share) * nearer(0.07, passed);
    set(this.ship.ring, 'uShare', part(this.share));
    set(this.ship.ring, 'uHot', hot);
    set(this.ship.flame, 'uTime', slow);
    set(this.ship.flame, 'uPower', 0.62 + 0.38 * part(this.share));
    this.ship.trim.color
      .set(pilotLook[game.pilot ?? 'hayes'].color)
      .multiplyScalar(2 + 2 * stroked);

    const nose = { x: position.x, y: position.y + 0.5 * scale.x, z: 0 };
    // After a slip the lightning turns red and lets go.
    if (spots.length > 0) this.beams.join([nose, ...spots], TINT.arc, 1, calm ? 0 : now);
    else if (hot > 0.4 && slip) {
      const from = slip.shot.rocks.flatMap(({ id }) => this.bodies.get(id)?.at ?? []);
      this.beams.join([nose, ...from], TINT.wrong, (hot - 0.4) * 1.6, calm ? 0 : now);
    } else this.beams.join([], TINT.arc, 0, now);
  }

  private mouseSpot({ game, layout, calm }: Scenery, which: number): Spot {
    const { x, y } = layout.blaster.mice;
    const beat = Math.sin((this.step % 8) * (Math.PI / 4));
    const aside = calm ? 0 : 0.016 * beat;
    if (isBig(game)) return { x: x + 2 * aside, y: y - 0.052 };
    const count = game.puzzle?.problem.goals.length ?? 1;
    return { x: x + (which - (count - 1) / 2) * 0.155 + aside, y };
  }

  private saucers(wave: Wave | null, props: Scenery, now: number) {
    const { game, layout, calm } = props;
    const big = wave !== null && isBig(game);
    const latest = this.events.findLast(({ hit }) => hit);
    // The one that was hit is there until the bolts reach it.
    const flying = latest !== undefined && now - latest.at < HIT;
    const gone = (wave?.done ?? 0) - (flying ? 1 : 0);
    const count = wave?.problem.goals.length ?? 4;
    if (latest && !latest.struck && !flying) {
      latest.struck = true;
      const last = latest.nth === count - 1;
      const size = big ? (last ? 0.24 : 0.08) : 0.085;
      const at = { ...latest.target, z: big ? 0.05 : -0.05 };
      this.blasts.start(at, size, TINT.mouse, now, 'saucer');
      props.onBlast(big && last ? 1 : 0.65);
      this.shake = big && last ? 1 : 0.7;
    }
    const slow = calm ? 0 : now;
    // Whoever is startled ducks behind the rim, and comes up again.
    const ducked = Math.sin(Math.PI * part((now - this.startled.at) / ANSWER));
    const headAt = (i: number) => HEAD - (big || i === this.startled.which ? 0.3 * ducked : 0);
    const glide = calm ? 1 : 0.12;
    for (const [i, { group, head, beam, cheese }] of this.mice.entries()) {
      group.visible = wave ? !big && i >= gone && i < count : i < 3;
      // One that was hit lets go of its cheese and spins away, home to where the mice live.
      const away = latest && !big && i === latest.nth ? (now - latest.at - HIT) / 0.9 : -1;
      const leaving = wave !== null && away > 0 && away < 1 && !calm;
      cheese.visible = beam.visible = !leaving;
      if (leaving && latest) {
        const { x, y } = latest.target;
        group.visible = true;
        group.position.set(x + 0.12 * away, y + 0.5 * away ** 2, -0.6 * away);
        group.rotation.set(0.24, away * 9, 0.5 * Math.sin(away * 14));
        group.scale.setScalar(MOUSE * (1 - 0.4 * away));
        continue;
      }
      if (!group.visible) continue;
      let spot = this.mouseSpot(props, i);
      let size = MOUSE;
      if (!wave) {
        // Before a game they fly past with their cheese, behind the ship.
        const wide = layout.width + 0.7;
        const x = calm ? (i - 1) * 0.42 : ((slow * 0.085 + i * 0.27) % wide) - wide / 2;
        const upright = layout.height > layout.width;
        spot = { x, y: (upright ? -0.34 : 0.11) + 0.03 * Math.sin(slow * 0.8 + i * 2) };
        size = MOUSE * 1.05;
        group.position.set(spot.x, spot.y, -0.35);
      } else {
        const fresh = group.userData.wave !== wave.problem;
        group.userData.wave = wave.problem;
        if (fresh) group.position.set(spot.x, layout.height / 2 + 0.2 + 0.1 * i, 0);
        group.position.x += (spot.x - group.position.x) * glide;
        group.position.y += (spot.y - group.position.y) * glide * 0.6;
        group.position.z = 0;
      }
      group.scale.setScalar(size);
      group.rotation.set(
        0.24,
        0.12 * Math.sin(slow * 1.1 + i),
        0.09 * Math.sin(slow * 1.7 + i * 1.9),
      );
      head.position.y = headAt(i);
      head.rotation.y = 0.55 * Math.sin(slow * 0.9 + i * 2.3);
      set(beam.material as ShaderMaterial, 'uTime', slow);
    }
    const { group, head, lights } = this.big;
    group.visible = big && gone < count;
    const last = latest && big && latest.nth === count - 1 ? (now - latest.at - HIT) / 1.6 : -1;
    if (last > 0 && last < 1 && !calm) {
      group.visible = true;
      group.position.y += 0.0004 + last ** 2 * 0.02;
      group.rotation.set(0.24, last * 12, 0.35 * Math.sin(last * 20));
      return;
    }
    if (!group.visible || !wave) return;
    const spot = this.mouseSpot(props, 0);
    const fresh = group.userData.wave !== wave.problem;
    group.userData.wave = wave.problem;
    if (fresh) group.position.set(spot.x, layout.height / 2 + 0.35, 0);
    const hurt = latest && !flying ? part(1 - (now - latest.at - HIT) / 0.5) : 0;
    group.position.x += (spot.x - group.position.x) * glide;
    group.position.y += (spot.y - group.position.y) * glide * 0.4;
    group.scale.setScalar(BIG_MOUSE);
    const wobble = calm ? 0 : hurt * 0.22 * Math.sin(now * 34);
    group.rotation.set(0.24, 0.1 * Math.sin(slow * 0.8), 0.05 * Math.sin(slow * 1.2) + wobble);
    head.position.y = headAt(0);
    head.rotation.y = 0.4 * Math.sin(slow * 0.7);
    for (const [i, light] of lights.entries()) {
      light.material.color.set('#ffcf3a').multiplyScalar(i >= gone ? 2.4 : 0.06);
    }
  }

  /** The cheese comes home. */
  private cheese({ layout, calm }: Scenery, now: number) {
    const hits = this.events.filter(({ hit }) => hit);
    for (const [i, mesh] of this.falling.entries()) {
      const event = hits.at(-1 - i);
      const p = event ? (now - event.at - HIT) / (HOME - HIT) : -1;
      mesh.visible = p > 0 && p < 1 && !calm;
      if (!event || !mesh.visible) continue;
      const home = cheeseSpot(layout, event.nth);
      const { x, y } = event.target;
      mesh.position.set(x + (home.x - x) * p, y + (home.y - y) * p ** 2 + 0.1 * p * (1 - p), 0.1);
      mesh.scale.setScalar(0.062 - 0.018 * p);
      mesh.rotation.set(p * 5, p * 7, p * 3);
    }
  }
}

/** Where a piece of cheese is kept, below the points. */
export const cheeseSpot = ({ blaster }: Layout, index: number, count = 4): Spot => ({
  x: blaster.points.x + (index - (count - 1) / 2) * 0.057,
  y: blaster.points.y - 0.036,
});

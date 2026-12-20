/**
 * Stylised live road scene (Three.js), rendered ahead of the traveller.
 *
 * What drives what:
 * - Fog thickness follows the backend's measured far-band contrast retention
 *   (fogDensity = -ln(retention_far) / FAR_BAND_M). With no usable reading it
 *   keeps the last measurement and desaturates the view.
 * - The highlighted stretch is segment S1 under roadside camera CAM-01.
 * - Everything else (traffic, trees, lights) is illustrative scenery.
 */
import * as THREE from "three";

export type TravelMode = "bus" | "car" | "cycle" | "walk";
export type SceneStatus = "GREEN" | "AMBER" | "RED" | "UNKNOWN";

export interface SceneParams {
  mode: TravelMode;
  /** Fog density in 1/m, already derived from measured retention. */
  fog: number;
  status: SceneStatus;
  /** Distance (m) from traveller to start of the camera stretch; negative once inside. */
  zoneDistance: number;
  zoneLength: number;
  reducedMotion: boolean;
  speedMps: number;
}

export const FAR_BAND_M = 280;
const WRAP = 640; // metres of recycled world ahead of the traveller
/** Lateral position: vehicles in the left lane, cyclists at the edge, walkers on the shoulder. */
const EGO_X: Record<TravelMode, number> = { bus: -1.9, car: -1.9, cycle: -3.3, walk: -5.0 };
const STATUS_HEX: Record<SceneStatus, number> = { GREEN: 0x50e3b2, AMBER: 0xffb84d, RED: 0xff5768, UNKNOWN: 0xa7b4c6 };

function noiseTexture(w: number, h: number, paint: (ctx: CanvasRenderingContext2D) => void, repeat: [number, number]) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  paint(ctx);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function rng(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

function glowSprite(color: string, size: number) {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, color);
  g.addColorStop(0.25, color.replace(/[\d.]+\)$/, "0.5)"));
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  const m = new THREE.SpriteMaterial({ map: tex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: true });
  const s = new THREE.Sprite(m);
  s.scale.set(size, size, 1);
  return s;
}

function makeVehicle(kind: TravelMode, color = 0x56d9f5): THREE.Group {
  const g = new THREE.Group();
  const paint = (c: number, rough = 0.5, metal = 0.2) => new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: metal });
  const glass = new THREE.MeshStandardMaterial({ color: 0x0b1624, roughness: 0.15, metalness: 0.6 });
  const tyre = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.9 });
  const lamp = new THREE.MeshStandardMaterial({ color: 0xfff6dd, emissive: 0xfff2cc, emissiveIntensity: 2.2 });
  const tail = new THREE.MeshStandardMaterial({ color: 0x550000, emissive: 0xff2a2a, emissiveIntensity: 1.6 });
  const wheel = (x: number, z: number, r: number, w: number) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 18), tyre);
    m.rotation.z = Math.PI / 2;
    m.position.set(x, r, z);
    g.add(m);
  };
  if (kind === "bus") {
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.6, 10), paint(0xf2b705, 0.45, 0.15));
    body.position.y = 1.75;
    g.add(body);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.15, 9.8), paint(0xe8e2d0));
    roof.position.y = 3.1;
    g.add(roof);
    const band = new THREE.Mesh(new THREE.BoxGeometry(2.52, 0.8, 8.6), glass);
    band.position.set(0, 2.35, 0.4);
    g.add(band);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.54, 0.12, 9.9), paint(0x1a1a1a));
    stripe.position.y = 1.45;
    g.add(stripe);
    const rear = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.0, 0.05), glass);
    rear.position.set(0, 2.3, 5.01);
    g.add(rear);
    [-0.95, 0.95].forEach((x) => {
      const t = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.25, 0.06), tail);
      t.position.set(x, 1.1, 5.02);
      g.add(t);
      const h = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.22, 0.06), lamp);
      h.position.set(x, 1.0, -5.02);
      g.add(h);
    });
    [-1.1, 1.1].forEach((x) => [3.2, -3.2].forEach((z) => wheel(x, z, 0.5, 0.35)));
  } else if (kind === "car") {
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.65, 4.3), paint(color, 0.3, 0.5));
    body.position.y = 0.6;
    g.add(body);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.55, 2.2), glass);
    cabin.position.set(0, 1.18, 0.25);
    g.add(cabin);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.06, 1.9), paint(color, 0.3, 0.5));
    roof.position.set(0, 1.48, 0.3);
    g.add(roof);
    [-0.7, 0.7].forEach((x) => {
      const t = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.14, 0.05), tail);
      t.position.set(x, 0.75, 2.16);
      g.add(t);
      const h = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.12, 0.05), lamp);
      h.position.set(x, 0.7, -2.16);
      g.add(h);
    });
    [-0.85, 0.85].forEach((x) => [1.35, -1.35].forEach((z) => wheel(x, z, 0.33, 0.22)));
  } else if (kind === "cycle") {
    const frameM = paint(0x56d9f5, 0.35, 0.6);
    const tube = (a: THREE.Vector3, b: THREE.Vector3, r = 0.025) => {
      const d = b.clone().sub(a);
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 8), frameM);
      m.position.copy(a.clone().add(b).multiplyScalar(0.5));
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
      g.add(m);
    };
    [0.55, -0.55].forEach((z) => {
      const w = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.03, 8, 28), tyre);
      w.rotation.y = Math.PI / 2;
      w.position.set(0, 0.36, z);
      g.add(w);
    });
    const P = (y: number, z: number) => new THREE.Vector3(0, y, z);
    tube(P(0.36, 0.55), P(0.8, 0.15));
    tube(P(0.8, 0.15), P(0.85, -0.4));
    tube(P(0.36, 0.55), P(0.4, 0));
    tube(P(0.4, 0), P(0.8, 0.15));
    tube(P(0.4, 0), P(0.85, -0.4));
    tube(P(0.85, -0.4), P(0.36, -0.55));
    tube(P(0.85, -0.4), P(1.05, -0.45));
    const jacket = paint(0xff8a3d, 0.7);
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.45, 6, 12), jacket);
    torso.position.set(0, 1.25, 0.05);
    torso.rotation.x = -0.55;
    g.add(torso);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), paint(0x8d5a3b, 0.8));
    head.position.set(0, 1.62, -0.22);
    g.add(head);
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), paint(0xf1f5f9, 0.3));
    helmet.position.set(0, 1.65, -0.22);
    g.add(helmet);
    const rl = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 0.03), tail);
    rl.position.set(0, 0.9, 0.62);
    g.add(rl);
    const fl = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.04), lamp);
    fl.position.set(0, 1.0, -0.5);
    g.add(fl);
  } else {
    const jacket = paint(0x56d9f5, 0.7);
    const legs = paint(0x26324a, 0.8);
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.5, 6, 12), jacket);
    torso.position.y = 1.25;
    g.add(torso);
    const reflect = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.42), new THREE.MeshStandardMaterial({ color: 0xdfff4f, emissive: 0xc8ff3a, emissiveIntensity: 0.6 }));
    reflect.position.y = 1.15;
    g.add(reflect);
    [-0.1, 0.1].forEach((x) => {
      const l = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.6, 4, 8), legs);
      l.position.set(x, 0.45, 0);
      l.name = "leg";
      g.add(l);
    });
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 12), paint(0x8d5a3b, 0.8));
    head.position.y = 1.75;
    g.add(head);
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.4, 0.16), paint(0xff8a3d, 0.7));
    bag.position.set(0, 1.25, 0.25);
    g.add(bag);
  }
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
    }
  });
  return g;
}

interface Mover {
  obj: THREE.Object3D;
  z: number;
  x: number;
  speed: number; // own speed m/s along -z (forward). Oncoming uses negative.
}

export class RoadScene {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(58, 1, 0.1, 1200);
  private fog = new THREE.FogExp2(0xb9c4cf, 0.002);
  private clearSky = new THREE.Color(0x6e8fb4);
  private skyTex!: THREE.CanvasTexture;
  private sun: THREE.DirectionalLight;
  private hemi: THREE.HemisphereLight;
  private dashes!: THREE.InstancedMesh;
  private world = new THREE.Group();
  private recycled: { obj: THREE.Object3D; z: number }[] = [];
  private traffic: Mover[] = [];
  private zone = new THREE.Group();
  private zoneMat!: THREE.MeshBasicMaterial;
  private zoneEdge!: THREE.MeshBasicMaterial;
  private camLed!: THREE.Mesh;
  private marker!: THREE.Sprite;
  private markerCtx!: CanvasRenderingContext2D;
  private markerTex!: THREE.CanvasTexture;
  private markerKey = "";
  private ego: THREE.Group | null = null;
  private egoMode: TravelMode | null = null;
  private headlight: THREE.SpotLight;
  private params: SceneParams = { mode: "car", fog: 0.0005, status: "GREEN", zoneDistance: 600, zoneLength: 300, reducedMotion: false, speedMps: 10 };
  private curFog = 0.0005;
  private grey = 0;
  private raf = 0;
  private last = performance.now();
  private t = 0;
  private dashOffset = 0;
  private ro: ResizeObserver;
  private disposed = false;

  constructor(private host: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    host.appendChild(this.renderer.domElement);
    this.renderer.domElement.style.display = "block";
    this.renderer.domElement.style.width = "100%";
    this.renderer.domElement.style.height = "100%";

    this.scene.fog = this.fog;
    this.buildSky();

    this.hemi = new THREE.HemisphereLight(0xd6e2f2, 0x4a5a38, 1.6);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xffd2a1, 2.2);
    this.sun.position.set(-60, 40, -120);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    Object.assign(this.sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 300 });
    this.scene.add(this.sun);
    this.scene.add(this.sun.target);

    this.headlight = new THREE.SpotLight(0xfff1d6, 60, 120, 0.45, 0.6, 1.4);
    this.scene.add(this.headlight);
    this.scene.add(this.headlight.target);

    this.buildGround();
    this.buildRoad();
    this.buildScenery();
    this.buildZone();
    this.buildTraffic();
    this.scene.add(this.world);

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    this.resize();
    this.loop = this.loop.bind(this);
    this.raf = requestAnimationFrame(this.loop);
  }

  private buildSky() {
    const c = document.createElement("canvas");
    c.width = 2;
    c.height = 256;
    const ctx = c.getContext("2d")!;
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, "#2b4466");
    g.addColorStop(0.55, "#7f9bbd");
    g.addColorStop(0.8, "#e9b48a");
    g.addColorStop(1, "#f4d3b0");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 2, 256);
    this.skyTex = new THREE.CanvasTexture(c);
    this.skyTex.colorSpace = THREE.SRGBColorSpace;
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(900, 32, 16),
      new THREE.MeshBasicMaterial({ map: this.skyTex, side: THREE.BackSide, fog: false, depthWrite: false }),
    );
    sky.name = "sky";
    this.scene.add(sky);
    this.scene.background = this.clearSky;
  }

  private buildGround() {
    const r = rng(7);
    const grass = noiseTexture(
      256,
      256,
      (ctx) => {
        ctx.fillStyle = "#4a5a2e";
        ctx.fillRect(0, 0, 256, 256);
        for (let i = 0; i < 2600; i++) {
          const v = r();
          ctx.fillStyle = v < 0.5 ? "rgba(94,112,52,0.55)" : v < 0.8 ? "rgba(62,74,38,0.6)" : "rgba(150,140,70,0.35)";
          ctx.fillRect(r() * 256, r() * 256, 2 + r() * 3, 2 + r() * 3);
        }
        // crop rows
        ctx.strokeStyle = "rgba(40,50,25,0.35)";
        for (let x = 0; x < 256; x += 8) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, 256);
          ctx.stroke();
        }
      },
      [60, 120],
    );
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(1200, 2400), new THREE.MeshStandardMaterial({ map: grass, roughness: 1 }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, -0.02, -800);
    ground.receiveShadow = true;
    ground.name = "ground";
    this.scene.add(ground);
    // mustard field patches far out (winter Haryana)
    const mustard = new THREE.MeshStandardMaterial({ color: 0xc9b23a, roughness: 1 });
    for (let i = 0; i < 18; i++) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(40 + r() * 60, 60 + r() * 120), mustard);
      p.rotation.x = -Math.PI / 2;
      const side = r() < 0.5 ? -1 : 1;
      p.position.set(side * (45 + r() * 120), 0.0, -r() * WRAP);
      p.receiveShadow = true;
      this.world.add(p);
      this.recycled.push({ obj: p, z: p.position.z });
    }
  }

  private buildRoad() {
    const r = rng(11);
    const asphalt = noiseTexture(
      256,
      256,
      (ctx) => {
        ctx.fillStyle = "#2c3036";
        ctx.fillRect(0, 0, 256, 256);
        for (let i = 0; i < 9000; i++) {
          const v = 30 + r() * 40;
          ctx.fillStyle = `rgba(${v},${v + 2},${v + 6},0.5)`;
          ctx.fillRect(r() * 256, r() * 256, 1.5, 1.5);
        }
        ctx.fillStyle = "rgba(0,0,0,0.18)";
        ctx.fillRect(70, 0, 30, 256);
        ctx.fillRect(160, 0, 30, 256);
      },
      [2, 200],
    );
    const road = new THREE.Mesh(new THREE.PlaneGeometry(8, 2400), new THREE.MeshStandardMaterial({ map: asphalt, roughness: 0.85 }));
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0.01, -800);
    road.receiveShadow = true;
    road.name = "road";
    this.scene.add(road);
    const shoulderM = new THREE.MeshStandardMaterial({ color: 0x8a7a5e, roughness: 1 });
    [-5, 5].forEach((x) => {
      const s = new THREE.Mesh(new THREE.PlaneGeometry(2, 2400), shoulderM);
      s.rotation.x = -Math.PI / 2;
      s.position.set(x, 0.005, -800);
      s.receiveShadow = true;
      this.scene.add(s);
    });
    const lineM = new THREE.MeshStandardMaterial({ color: 0xf1f1e8, roughness: 0.6, emissive: 0x222222 });
    [-3.85, 3.85].forEach((x) => {
      const l = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 2400), lineM);
      l.rotation.x = -Math.PI / 2;
      l.position.set(x, 0.02, -800);
      this.scene.add(l);
    });
    const n = 90;
    this.dashes = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.15, 3), lineM, n);
    const m = new THREE.Matrix4();
    for (let i = 0; i < n; i++) {
      m.makeRotationX(-Math.PI / 2);
      m.setPosition(0, 0.02, -i * 9);
      this.dashes.setMatrixAt(i, m);
    }
    this.scene.add(this.dashes);
  }

  private buildScenery() {
    const r = rng(3);
    // Eucalyptus-like roadside trees
    const trunkM = new THREE.MeshStandardMaterial({ color: 0xcfc6b4, roughness: 0.9 });
    const leafM = [0x3f5a34, 0x4d6b3a, 0x34502f].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.95, flatShading: true }));
    for (let i = 0; i < 70; i++) {
      const t = new THREE.Group();
      const h = 7 + r() * 6;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, h, 7), trunkM);
      trunk.position.y = h / 2;
      t.add(trunk);
      const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(1.4 + r() * 1.0, 1), leafM[i % 3]);
      crown.position.y = h - 0.5;
      crown.scale.set(1, 1.7, 1);
      t.add(crown);
      const side = i % 2 ? 1 : -1;
      t.position.set(side * (10 + r() * 14), 0, -r() * WRAP);
      t.traverse((o) => ((o as THREE.Mesh).isMesh ? ((o.castShadow = true), (o.receiveShadow = true)) : 0));
      this.world.add(t);
      this.recycled.push({ obj: t, z: t.position.z });
    }
    // Streetlights every 45 m, alternating sides
    const poleM = new THREE.MeshStandardMaterial({ color: 0x6b7480, roughness: 0.5, metalness: 0.6 });
    const headM = new THREE.MeshStandardMaterial({ color: 0xfff1c9, emissive: 0xffd98f, emissiveIntensity: 2.5 });
    for (let i = 0; i < WRAP / 45; i++) {
      const s = new THREE.Group();
      const side = i % 2 ? 1 : -1;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 8, 8), poleM);
      pole.position.y = 4;
      s.add(pole);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.08, 0.08), poleM);
      arm.position.set(-side * 1.05, 7.9, 0);
      s.add(arm);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.12, 0.25), headM);
      head.position.set(-side * 2.05, 7.82, 0);
      s.add(head);
      const glow = glowSprite("rgba(255,214,150,0.9)", 5);
      glow.position.set(-side * 2.05, 7.6, 0);
      s.add(glow);
      s.position.set(side * 5.6, 0, -i * 45);
      this.world.add(s);
      this.recycled.push({ obj: s, z: s.position.z });
    }
    // Landmark boards (same design as the camera's reference scene)
    const boardM = new THREE.MeshStandardMaterial({ color: 0xf2e9cf, roughness: 0.7 });
    const triC = document.createElement("canvas");
    triC.width = triC.height = 128;
    const tctx = triC.getContext("2d")!;
    tctx.fillStyle = "#f2e9cf";
    tctx.fillRect(0, 0, 128, 128);
    tctx.fillStyle = "#b8372a";
    tctx.beginPath();
    tctx.moveTo(64, 18);
    tctx.lineTo(112, 104);
    tctx.lineTo(16, 104);
    tctx.closePath();
    tctx.fill();
    const triTex = new THREE.CanvasTexture(triC);
    triTex.colorSpace = THREE.SRGBColorSpace;
    const faceM = new THREE.MeshStandardMaterial({ map: triTex, roughness: 0.7 });
    for (let i = 0; i < 8; i++) {
      const b = new THREE.Group();
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 4, 8), poleM);
      post.position.y = 2;
      b.add(post);
      const box = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.4, 0.12), [boardM, boardM, boardM, boardM, faceM, boardM]);
      box.position.y = 4.6;
      b.add(box);
      const side = i % 2 ? 1 : -1;
      b.position.set(side * (7 + r() * 4), 0, -40 - i * 80);
      b.traverse((o) => ((o as THREE.Mesh).isMesh ? (o.castShadow = true) : 0));
      this.world.add(b);
      this.recycled.push({ obj: b, z: b.position.z });
    }
    // Distant town silhouette (fixed, beyond the recycled band)
    const bldM = new THREE.MeshStandardMaterial({ color: 0x5b6b80, roughness: 1 });
    for (let i = 0; i < 40; i++) {
      const w = 8 + r() * 18;
      const h = 8 + r() * 30;
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 10), bldM);
      b.position.set(-260 + i * 13 + r() * 6, h / 2, -560 - r() * 60);
      this.scene.add(b);
    }
  }

  private buildZone() {
    this.zoneMat = new THREE.MeshBasicMaterial({ color: STATUS_HEX.RED, transparent: true, opacity: 0.0, depthWrite: false, fog: true });
    const overlay = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 1), this.zoneMat);
    overlay.rotation.x = -Math.PI / 2;
    overlay.position.y = 0.04;
    overlay.name = "overlay";
    this.zone.add(overlay);
    this.zoneEdge = new THREE.MeshBasicMaterial({ color: STATUS_HEX.RED, transparent: true, opacity: 0.9, fog: true });
    [-3.95, 3.95].forEach((x) => {
      const e = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 1), this.zoneEdge);
      e.rotation.x = -Math.PI / 2;
      e.position.set(x, 0.05, 0);
      e.name = "edge";
      this.zone.add(e);
    });
    // Roadside camera pole at the start of the stretch
    const poleM = new THREE.MeshStandardMaterial({ color: 0x9aa6b4, roughness: 0.4, metalness: 0.7 });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 6.5, 10), poleM);
    pole.position.set(5.2, 3.25, 0);
    this.zone.add(pole);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.1, 0.1), poleM);
    arm.position.set(4.7, 6.4, 0);
    this.zone.add(arm);
    const cam = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.3, 0.6), new THREE.MeshStandardMaterial({ color: 0xe8edf2, roughness: 0.3 }));
    cam.position.set(4.2, 6.2, 0.2);
    cam.rotation.x = 0.25;
    this.zone.add(cam);
    this.camLed = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), new THREE.MeshBasicMaterial({ color: 0x56d9f5 }));
    this.camLed.position.set(4.2, 6.2, 0.52);
    this.zone.add(this.camLed);
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.7, 0.3), poleM);
    box.position.set(5.2, 2, 0.2);
    this.zone.add(box);
    this.scene.add(this.zone);
    // Navigation-style marker over the stretch, drawn above the fog like a HUD.
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 160;
    this.markerCtx = c.getContext("2d")!;
    this.markerTex = new THREE.CanvasTexture(c);
    this.markerTex.colorSpace = THREE.SRGBColorSpace;
    this.marker = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.markerTex, fog: false, depthTest: false, transparent: true }));
    this.marker.renderOrder = 10;
    this.scene.add(this.marker);
  }

  private drawMarker(status: SceneStatus, label: string) {
    const key = status + label;
    if (key === this.markerKey) return;
    this.markerKey = key;
    const ctx = this.markerCtx;
    const col = "#" + STATUS_HEX[status].toString(16).padStart(6, "0");
    ctx.clearRect(0, 0, 512, 160);
    ctx.fillStyle = "rgba(7,13,22,0.88)";
    ctx.strokeStyle = col;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(8, 8, 496, 104, 22);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(236, 112);
    ctx.lineTo(256, 150);
    ctx.lineTo(276, 112);
    ctx.fillStyle = col;
    ctx.fill();
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(62, 60, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#F1F5F9";
    ctx.font = "600 40px Inter, system-ui, sans-serif";
    ctx.textBaseline = "middle";
    ctx.fillText(label, 104, 60);
    this.markerTex.needsUpdate = true;
  }

  private buildTraffic() {
    const colors = [0xd7dde4, 0x7a1f2b, 0x2a3f5f, 0x37474f];
    const r = rng(19);
    // same direction (left lane, India drives on the left; traveller sits in the left lane)
    for (let i = 0; i < 3; i++) {
      const kind: TravelMode = i === 1 ? "bus" : "car";
      const v = makeVehicle(kind, colors[i]);
      if (kind === "bus") v.traverse((o) => ((o as THREE.Mesh).isMesh && (o as THREE.Mesh).material instanceof THREE.MeshStandardMaterial && ((o as THREE.Mesh).material as THREE.MeshStandardMaterial).color.getHex() === 0xf2b705 ? ((o as THREE.Mesh).material = new THREE.MeshStandardMaterial({ color: 0x8b5e34, roughness: 0.6 })) : 0));
      const tl = glowSprite("rgba(255,40,40,0.9)", 2.2);
      tl.position.set(0, kind === "bus" ? 1.1 : 0.75, kind === "bus" ? 5.2 : 2.3);
      v.add(tl);
      const m: Mover = { obj: v, z: -90 - i * 140 - r() * 40, x: -1.9, speed: 0.8 + r() * 0.15 };
      this.traffic.push(m);
      this.world.add(v);
    }
    // oncoming (right lane), headlights on
    for (let i = 0; i < 3; i++) {
      const v = makeVehicle("car", colors[(i + 2) % colors.length]);
      v.rotation.y = Math.PI;
      [-0.7, 0.7].forEach((x) => {
        const hl = glowSprite("rgba(255,244,214,0.95)", 3.2);
        hl.position.set(x, 0.7, -2.4);
        v.add(hl);
      });
      const m: Mover = { obj: v, z: -150 - i * 210, x: 1.9, speed: -1.1 };
      this.traffic.push(m);
      this.world.add(v);
    }
  }

  setParams(p: Partial<SceneParams>) {
    Object.assign(this.params, p);
    if (this.params.mode !== this.egoMode) this.setEgo(this.params.mode);
  }

  private setEgo(mode: TravelMode) {
    if (this.ego) this.scene.remove(this.ego);
    this.ego = makeVehicle(mode, 0x56d9f5);
    this.egoMode = mode;
    this.ego.position.set(EGO_X[mode], 0, 0);
    this.scene.add(this.ego);
  }

  private resize() {
    const w = this.host.clientWidth || 1;
    const h = this.host.clientHeight || 1;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.fov = w / h < 0.8 ? 68 : 56;
    this.camera.updateProjectionMatrix();
  }

  private loop(now: number) {
    if (this.disposed) return;
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.t += dt;
    const p = this.params;
    const move = p.reducedMotion ? 0 : p.speedMps * dt;

    // smooth fog toward target, scene greys out when the camera has no reading
    this.curFog += (p.fog - this.curFog) * Math.min(1, dt * 1.6);
    this.fog.density = this.curFog;
    const targetGrey = p.status === "UNKNOWN" ? 1 : 0;
    this.grey += (targetGrey - this.grey) * Math.min(1, dt * 2);
    const thick = Math.min(1, this.curFog / 0.012);
    const fogColor = new THREE.Color(0xb9c4cf).lerp(new THREE.Color(0x9aa3ad), this.grey);
    this.fog.color.copy(fogColor);
    (this.scene.background as THREE.Color).copy(this.clearSky).lerp(fogColor, Math.min(1, thick * 1.4));
    const sky = this.scene.getObjectByName("sky") as THREE.Mesh;
    (sky.material as THREE.MeshBasicMaterial).opacity = 1 - Math.min(1, thick * 1.3);
    (sky.material as THREE.MeshBasicMaterial).transparent = true;
    this.sun.intensity = 2.2 * (1 - thick * 0.75);
    this.hemi.intensity = 1.6 + thick * 0.4;
    this.renderer.toneMappingExposure = 1.05 - this.grey * 0.15;
    this.headlight.intensity = 30 + thick * 90;

    // lane dashes
    this.dashOffset = (this.dashOffset + move) % 9;
    const m = new THREE.Matrix4();
    for (let i = 0; i < this.dashes.count; i++) {
      m.makeRotationX(-Math.PI / 2);
      m.setPosition(0, 0.02, -i * 9 + this.dashOffset);
      this.dashes.setMatrixAt(i, m);
    }
    this.dashes.instanceMatrix.needsUpdate = true;

    // recycled scenery
    for (const it of this.recycled) {
      it.z += move;
      if (it.z > 30) it.z -= WRAP;
      it.obj.position.z = it.z;
    }
    // traffic relative motion
    for (const v of this.traffic) {
      v.z += move - v.speed * p.speedMps * dt * (p.reducedMotion ? 0 : 1);
      if (v.speed > 0 && v.z < -WRAP) v.z = -40;
      if (v.speed > 0 && v.z > 25) v.z = -WRAP + 40;
      if (v.speed < 0 && v.z > 30) v.z = -WRAP;
      v.obj.position.set(v.x, 0, v.z);
    }

    // camera stretch
    const start = -p.zoneDistance;
    const len = p.zoneLength;
    this.zone.position.z = start;
    const overlay = this.zone.getObjectByName("overlay") as THREE.Mesh;
    overlay.scale.y = len;
    overlay.position.z = -len / 2;
    this.zone.children.forEach((c) => {
      if (c.name === "edge") {
        c.scale.y = len;
        c.position.z = -len / 2;
      }
    });
    const col = STATUS_HEX[p.status];
    this.zoneMat.color.setHex(col);
    this.zoneEdge.color.setHex(col);
    const flagged = p.status === "AMBER" || p.status === "RED" || p.status === "UNKNOWN";
    const pulse = p.reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(this.t * 3);
    this.zoneMat.opacity = flagged ? 0.16 + 0.12 * pulse : 0.05;
    this.zoneEdge.opacity = flagged ? 0.6 + 0.35 * pulse : 0.25;
    (this.camLed.material as THREE.MeshBasicMaterial).color.setHex(Math.sin(this.t * 6) > 0 ? col : 0x0a121e);
    const labels: Record<SceneStatus, string> = { RED: "Thick fog · CAM-01", AMBER: "Fog · CAM-01", GREEN: "Camera CAM-01", UNKNOWN: "No reading · CAM-01" };
    this.drawMarker(p.status, labels[p.status]);
    const ahead = Math.max(18, p.zoneDistance);
    const visible = p.zoneDistance > -p.zoneLength * 0.6 && p.zoneDistance < 1500;
    this.marker.visible = visible;
    const mz = -Math.min(ahead, 420);
    const scale = Math.max(5, Math.abs(mz) * 0.26);
    this.marker.position.set(-1.9, 3 + Math.abs(mz) * 0.07, mz);
    this.marker.scale.set(scale, scale * 0.3125, 1);

    // ego + chase camera
    if (this.ego) {
      const mode = this.egoMode!;
      const bob = p.reducedMotion ? 0 : mode === "walk" ? Math.abs(Math.sin(this.t * 6)) * 0.05 : mode === "cycle" ? Math.sin(this.t * 4) * 0.02 : 0;
      this.ego.position.y = bob;
      if (mode === "walk") {
        this.ego.children.filter((c) => c.name === "leg").forEach((l, i) => (l.rotation.x = p.reducedMotion ? 0 : Math.sin(this.t * 6 + i * Math.PI) * 0.4));
      }
      const off = { bus: [0, 6.5, 17], car: [0, 3.4, 9.5], cycle: [0, 2.6, 5.6], walk: [0, 2.4, 4.6] }[mode];
      const x = EGO_X[mode];
      const camX = mode === "walk" ? x + 1.2 : mode === "cycle" ? x + 0.6 : x;
      this.camera.position.set(camX + off[0], off[1], off[2]);
      this.camera.lookAt(camX * 0.6, off[1] * 0.35, -40);
      this.headlight.position.set(x, mode === "bus" ? 1.2 : 0.9, -2);
      this.headlight.target.position.set(x, 0, -40);
      this.sun.target.position.set(0, 0, -10);
    }

    this.renderer.render(this.scene, this.camera);
    this.raf = requestAnimationFrame(this.loop);
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    this.scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
      else mat?.dispose();
    });
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}

/** Fog density (1/m) implied by a measured far-band retention. */
export function fogFromRetention(far: number | undefined): number {
  if (far === undefined) return 0.0004;
  const r = Math.max(0.02, Math.min(1, far));
  return Math.max(0.0004, -Math.log(r) / FAR_BAND_M);
}

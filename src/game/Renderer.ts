import * as THREE from 'three';
import { BOSS_DAMAGE_FACTOR, LANE_WIDTH, MAX_VISIBLE_UNITS } from './config';
import { formationSlot, visibleCount } from './Formation';
import { bossHitsRemaining, hitsRemaining } from './Weapons';
import type { SimSnapshot, RuntimeEntity, RuntimeGateSide } from './Simulation';

const MAX_ZOMBIES = 640;
const MAX_BULLETS = 200;
/** Keep all scenery outside the flat runway (+ rails). */
const TRACK_CLEAR_X = LANE_WIDTH / 2 + 1.35;

type PartMeshes = {
  body: THREE.InstancedMesh;
  head: THREE.InstancedMesh;
  gun: THREE.InstancedMesh;
  legL: THREE.InstancedMesh;
  legR: THREE.InstancedMesh;
  armL: THREE.InstancedMesh;
  armR: THREE.InstancedMesh;
  helm: THREE.InstancedMesh;
};

function makeCanvasTex(
  w: number,
  h: number,
  paint: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  paint(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function noiseHash(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

function makeSkyTexture(): THREE.CanvasTexture {
  return makeCanvasTex(1024, 512, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#163e72');
    grad.addColorStop(0.28, '#3d7eb0');
    grad.addColorStop(0.55, '#8eb9d6');
    grad.addColorStop(0.76, '#f0d7b0');
    grad.addColorStop(1, '#d7c4a4');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Sun disk
    const sun = ctx.createRadialGradient(w * 0.72, h * 0.28, 4, w * 0.72, h * 0.28, 70);
    sun.addColorStop(0, 'rgba(255,248,220,0.95)');
    sun.addColorStop(0.35, 'rgba(255,220,150,0.35)');
    sun.addColorStop(1, 'rgba(255,220,150,0)');
    ctx.fillStyle = sun;
    ctx.fillRect(w * 0.72 - 80, h * 0.28 - 80, 160, 160);

    // Layered clouds
    for (let i = 0; i < 36; i++) {
      const cx = noiseHash(i, 1) * w;
      const cy = h * (0.12 + noiseHash(i, 2) * 0.42);
      const rw = 50 + noiseHash(i, 3) * 120;
      const rh = 16 + noiseHash(i, 5) * 28;
      ctx.fillStyle = `rgba(255,255,255,${0.42 + noiseHash(i, 4) * 0.38})`;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rw, rh, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(cx + rw * 0.35, cy + 4, rw * 0.55, rh * 0.8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Subtle grain so it isn't a plastic gradient
    const img = ctx.getImageData(0, 0, w, h);
    for (let p = 0; p < img.data.length; p += 4) {
      const n = (noiseHash(p * 0.01, p * 0.02) - 0.5) * 10;
      img.data[p] = Math.max(0, Math.min(255, img.data[p] + n));
      img.data[p + 1] = Math.max(0, Math.min(255, img.data[p + 1] + n));
      img.data[p + 2] = Math.max(0, Math.min(255, img.data[p + 2] + n * 0.7));
    }
    ctx.putImageData(img, 0, 0);
  });
}

function makeClothTexture(base: string, stitch: string): THREE.CanvasTexture {
  return makeCanvasTex(128, 128, (ctx, w, h) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 4) {
      ctx.fillStyle = stitch;
      ctx.globalAlpha = 0.18;
      ctx.fillRect(0, y, w, 1);
    }
    ctx.globalAlpha = 1;
    for (let i = 0; i < 420; i++) {
      const x = noiseHash(i, 21) * w;
      const y = noiseHash(i, 22) * h;
      const shade = 18 + Math.floor(noiseHash(i, 23) * 30);
      ctx.fillStyle = `rgba(${shade},${shade},${shade},0.22)`;
      ctx.fillRect(x, y, 1, 2);
    }
  }, 2, 2);
}

function makeSkinTexture(base: string, blotch: string): THREE.CanvasTexture {
  return makeCanvasTex(96, 96, (ctx, w, h) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) {
      const x = noiseHash(i, 31) * w;
      const y = noiseHash(i, 32) * h;
      const r = 3 + noiseHash(i, 33) * 9;
      ctx.fillStyle = blotch;
      ctx.globalAlpha = 0.12 + noiseHash(i, 34) * 0.18;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  });
}

function makeBossHideTexture(): THREE.CanvasTexture {
  return makeCanvasTex(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#3a1018';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 80; i++) {
      ctx.strokeStyle = `rgba(90,20,28,${0.25 + noiseHash(i, 41) * 0.4})`;
      ctx.lineWidth = 1 + noiseHash(i, 42) * 2;
      ctx.beginPath();
      const x = noiseHash(i, 43) * w;
      const y = noiseHash(i, 44) * h;
      ctx.moveTo(x, y);
      ctx.lineTo(x + 8 + noiseHash(i, 45) * 18, y + (noiseHash(i, 46) - 0.5) * 16);
      ctx.stroke();
    }
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = `rgba(120,20,30,${0.15 + noiseHash(i, 47) * 0.25})`;
      ctx.beginPath();
      ctx.ellipse(noiseHash(i, 48) * w, noiseHash(i, 49) * h, 4, 2, noiseHash(i, 50), 0, Math.PI * 2);
      ctx.fill();
    }
  }, 2, 2);
}

function makeGrassTexture(): THREE.CanvasTexture {
  return makeCanvasTex(
    128,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = '#5f8a45';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 900; i++) {
        const x = noiseHash(i, 11) * w;
        const y = noiseHash(i, 12) * h;
        const shade = 70 + Math.floor(noiseHash(i, 13) * 70);
        ctx.fillStyle = `rgb(${shade * 0.55},${shade},${shade * 0.35})`;
        ctx.fillRect(x, y, 1 + (i % 3), 2 + (i % 4));
      }
      // Dirt patches
      for (let i = 0; i < 18; i++) {
        const x = noiseHash(i, 21) * w;
        const y = noiseHash(i, 22) * h;
        const r = 6 + noiseHash(i, 23) * 14;
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, 'rgba(110,90,55,0.45)');
        g.addColorStop(1, 'rgba(110,90,55,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    8,
    40,
  );
}

function makeDirtTexture(): THREE.CanvasTexture {
  return makeCanvasTex(
    128,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = '#6a5a48';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 1100; i++) {
        const x = noiseHash(i, 31) * w;
        const y = noiseHash(i, 32) * h;
        const v = 80 + Math.floor(noiseHash(i, 33) * 60);
        ctx.fillStyle = `rgb(${v},${v * 0.82},${v * 0.62})`;
        ctx.fillRect(x, y, 1 + (i % 2), 1 + (i % 3));
      }
      for (let i = 0; i < 20; i++) {
        ctx.strokeStyle = `rgba(40,30,20,${0.08 + noiseHash(i, 34) * 0.12})`;
        ctx.beginPath();
        ctx.moveTo(noiseHash(i, 35) * w, noiseHash(i, 36) * h);
        ctx.lineTo(noiseHash(i, 37) * w, noiseHash(i, 38) * h);
        ctx.stroke();
      }
    },
    6,
    30,
  );
}

function makeRockTexture(): THREE.CanvasTexture {
  return makeCanvasTex(
    96,
    96,
    (ctx, w, h) => {
      ctx.fillStyle = '#6e6860';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 700; i++) {
        const x = noiseHash(i, 41) * w;
        const y = noiseHash(i, 42) * h;
        const v = 90 + Math.floor(noiseHash(i, 43) * 70);
        ctx.fillStyle = `rgb(${v},${v * 0.95},${v * 0.88})`;
        ctx.fillRect(x, y, 2, 2);
      }
    },
    2,
    2,
  );
}

function makeStoneWallTexture(): THREE.CanvasTexture {
  return makeCanvasTex(
    128,
    64,
    (ctx, w, h) => {
      ctx.fillStyle = '#8a7a65';
      ctx.fillRect(0, 0, w, h);
      const rows = 4;
      const cols = 6;
      const bh = h / rows;
      const bw = w / cols;
      for (let r = 0; r < rows; r++) {
        const off = (r % 2) * (bw * 0.5);
        for (let c = -1; c <= cols; c++) {
          const x = c * bw + off;
          const y = r * bh;
          const v = 120 + Math.floor(noiseHash(r * 17 + c, 51) * 40);
          ctx.fillStyle = `rgb(${v},${v * 0.9},${v * 0.75})`;
          ctx.fillRect(x + 1, y + 1, bw - 2, bh - 2);
          ctx.strokeStyle = 'rgba(40,30,22,0.35)';
          ctx.strokeRect(x + 1, y + 1, bw - 2, bh - 2);
        }
      }
    },
    1,
    40,
  );
}

export class Renderer {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  private root: HTMLElement;

  private trackMat!: THREE.MeshStandardMaterial;
  private sun!: THREE.DirectionalLight;

  private soldier!: PartMeshes;
  private zombie!: PartMeshes;
  private soldierHurt = new Float32Array(MAX_VISIBLE_UNITS);
  private zombieHurt = new Float32Array(MAX_ZOMBIES);
  private bossHurt = 0;
  private skyDome: THREE.Mesh | null = null;
  private backdrop: THREE.Group | null = null;
  private dummy = new THREE.Object3D();
  private tint = new THREE.Color();
  private squadLabel!: HTMLDivElement;

  private entityGroup = new THREE.Group();
  private entityVisuals = new Map<number, THREE.Object3D>();
  private labelEls = new Map<number, HTMLDivElement>();
  private bossHitBasis = new Map<number, number>();
  private bossHitsShown = new Map<number, number>();

  private projectileMesh!: THREE.InstancedMesh;
  private muzzleMesh!: THREE.InstancedMesh;
  private particles: { mesh: THREE.Mesh; life: number; vy: number; vx: number; vz: number }[] = [];
  private overlay!: HTMLDivElement;
  private themeSky = 0x87b8e8;
  private animT = 0;

  constructor(root: HTMLElement) {
    this.root = root;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(root.clientWidth, root.clientHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    root.appendChild(this.renderer.domElement);

    this.camera = new THREE.PerspectiveCamera(52, root.clientWidth / root.clientHeight, 0.1, 280);
    this.camera.position.set(0, 10, -9);

    this.scene.fog = new THREE.Fog(this.themeSky, 36, 160);
    this.scene.background = new THREE.Color(this.themeSky);

    const hemi = new THREE.HemisphereLight(0xe8f0ff, 0x3a3028, 0.85);
    this.scene.add(hemi);
    this.sun = new THREE.DirectionalLight(0xfff0d0, 1.05);
    this.sun.position.set(6, 16, -4);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.camera.near = 1;
    this.sun.shadow.camera.far = 80;
    this.sun.shadow.camera.left = -18;
    this.sun.shadow.camera.right = 18;
    this.sun.shadow.camera.top = 18;
    this.sun.shadow.camera.bottom = -18;
    this.scene.add(this.sun);

    this.buildEnvironment();
    this.soldier = this.buildCharacterSet(0x2f6dff, 0xf2c8a0, 0x1a3a8a, true);
    this.zombie = this.buildCharacterSet(0xb83a3a, 0xc45a4a, 0x5a1818, false);
    this.buildProjectiles();
    this.scene.add(this.entityGroup);

    this.overlay = document.createElement('div');
    this.overlay.className = 'world-labels';
    root.appendChild(this.overlay);

    this.squadLabel = document.createElement('div');
    this.squadLabel.className = 'world-label squad-label';
    this.overlay.appendChild(this.squadLabel);

    window.addEventListener('resize', this.onResize);
  }

  dispose() {
    window.removeEventListener('resize', this.onResize);
    this.renderer.dispose();
    this.root.innerHTML = '';
  }

  private onResize = () => {
    const w = this.root.clientWidth;
    const h = this.root.clientHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private buildEnvironment() {
    const skyTex = makeSkyTexture();
    skyTex.wrapS = THREE.ClampToEdgeWrapping;
    skyTex.wrapT = THREE.ClampToEdgeWrapping;
    skyTex.repeat.set(1, 1);
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(190, 36, 22),
      new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, depthWrite: false, fog: false }),
    );
    sky.name = 'skyDome';
    this.skyDome = sky;
    this.scene.add(sky);

    this.buildDistantBackdrop();

    const grassTex = makeGrassTexture();
    const dirtTex = makeDirtTexture();
    const rockTex = makeRockTexture();
    const stoneTex = makeStoneWallTexture();

    // Far hills — kept well outside the runway (inner edge ≥ TRACK_CLEAR_X + 2)
    const hillMat = new THREE.MeshStandardMaterial({
      map: dirtTex.clone(),
      color: 0x6a7a62,
      roughness: 1,
    });
    hillMat.map!.repeat.set(3, 2);
    const farHillMat = new THREE.MeshStandardMaterial({
      map: rockTex.clone(),
      color: 0x5a6a72,
      roughness: 1,
    });
    farHillMat.map!.repeat.set(2, 2);
    for (let i = 0; i < 16; i++) {
      const z = i * 24 - 16;
      for (const side of [-1, 1]) {
        const radius = 7 + (i % 3) * 2;
        const sx = 1.35 + (i % 3) * 0.15;
        // Place center so the scaled sphere never reaches the track
        const minCenter = TRACK_CLEAR_X + 3.5 + radius * sx;
        const centerX = side * (minCenter + (i % 4) * 2.5);
        const hill = new THREE.Mesh(
          new THREE.SphereGeometry(radius, 12, 9),
          i % 2 === 0 ? hillMat : farHillMat,
        );
        hill.position.set(centerX, -radius * 0.55, z);
        hill.scale.set(sx, 0.42 + (i % 2) * 0.1, 2.1);
        this.scene.add(hill);
      }
    }

    // Outer berms — start just outside the rails, never under the deck
    const bermMat = new THREE.MeshStandardMaterial({
      map: dirtTex,
      color: 0xc4b49a,
      roughness: 0.95,
    });
    const bermWidth = 12;
    const bermInner = TRACK_CLEAR_X + 0.15;
    for (const side of [-1, 1]) {
      const berm = new THREE.Mesh(new THREE.BoxGeometry(bermWidth, 0.45, 520), bermMat);
      berm.position.set(side * (bermInner + bermWidth / 2), -0.42, 120);
      berm.receiveShadow = true;
      this.scene.add(berm);
    }

    // Flat runway deck (raised above berms so terrain never clips through)
    this.trackMat = new THREE.MeshStandardMaterial({
      map: grassTex,
      color: 0xffffff,
      roughness: 0.92,
      metalness: 0.04,
    });
    const track = new THREE.Mesh(new THREE.BoxGeometry(LANE_WIDTH, 0.4, 500), this.trackMat);
    track.position.set(0, -0.15, 120);
    track.receiveShadow = true;
    this.scene.add(track);

    const plankMat = new THREE.MeshStandardMaterial({
      map: grassTex.clone(),
      color: 0xd8e8c0,
      roughness: 0.95,
    });
    plankMat.map!.repeat.set(6, 0.4);
    for (let i = -5; i < 60; i++) {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(LANE_WIDTH - 0.5, 0.04, 0.5), plankMat);
      plank.position.set(0, 0.06, i * 8);
      plank.receiveShadow = true;
      this.scene.add(plank);
    }

    // Side walls / rails on the deck edges
    const wallMat = new THREE.MeshStandardMaterial({
      map: stoneTex,
      color: 0xffffff,
      roughness: 0.85,
      metalness: 0.08,
    });
    const railMat = new THREE.MeshStandardMaterial({ color: 0xc4b89a, metalness: 0.35, roughness: 0.45 });
    for (const side of [-1, 1]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.4, 500), wallMat);
      wall.position.set(side * (LANE_WIDTH / 2 + 0.28), 0.5, 120);
      wall.castShadow = true;
      wall.receiveShadow = true;
      this.scene.add(wall);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 500), railMat);
      rail.position.set(side * (LANE_WIDTH / 2 + 0.08), 1.15, 120);
      this.scene.add(rail);
    }

    // Scenery props — all outside TRACK_CLEAR_X
    const rockMat = new THREE.MeshStandardMaterial({
      map: rockTex,
      color: 0xb0a898,
      roughness: 0.92,
      flatShading: true,
    });
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3a2a1c, roughness: 0.9 });
    const ruinMat = new THREE.MeshStandardMaterial({
      map: stoneTex.clone(),
      color: 0xc8c0b4,
      roughness: 0.85,
      metalness: 0.05,
    });
    ruinMat.map!.repeat.set(1, 2);
    const bushMat = new THREE.MeshStandardMaterial({
      map: grassTex.clone(),
      color: 0x6a9a55,
      roughness: 1,
      flatShading: true,
    });
    bushMat.map!.repeat.set(1, 1);
    for (let i = 0; i < 48; i++) {
      const z = i * 9.5 + 4;
      for (const side of [-1, 1]) {
        const baseX = side * (TRACK_CLEAR_X + 1.8 + (i % 4) * 1.15);
        const rockR = 0.4 + (i % 3) * 0.18;
        const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(rockR, 0), rockMat);
        rock.position.set(baseX + side * 0.35, rockR * 0.45, z);
        rock.rotation.set(i * 0.3, i * 0.5, 0.2);
        rock.castShadow = true;
        this.scene.add(rock);

        if (i % 2 === 0) {
          const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, 2.4, 5), trunkMat);
          trunk.position.set(baseX + side * 1.5, 1.1, z + 2.2);
          trunk.rotation.z = side * 0.12;
          trunk.castShadow = true;
          this.scene.add(trunk);
          const limb = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 1.2, 4), trunkMat);
          limb.position.set(baseX + side * 1.8, 2.0, z + 2.2);
          limb.rotation.z = side * 1.1;
          this.scene.add(limb);
        }
        if (i % 3 === 0) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.35, 1.6 + (i % 2), 0.35), ruinMat);
          post.position.set(baseX + side * 2.6, 0.8, z - 1.5);
          post.rotation.y = i * 0.4;
          post.castShadow = true;
          this.scene.add(post);
        }
        if (i % 4 === 1) {
          const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(0.5, 0), bushMat);
          bush.position.set(baseX + side * 0.85, 0.32, z + 4);
          bush.scale.set(1.15, 0.65, 1);
          this.scene.add(bush);
        }
      }
    }

    // Horizon haze sits in the backdrop group so it tracks the camera view

    // Finish arch
    const archMat = new THREE.MeshStandardMaterial({
      color: 0xffd24a,
      emissive: 0xaa7700,
      emissiveIntensity: 0.45,
      metalness: 0.4,
      roughness: 0.35,
    });
    const arch = new THREE.Mesh(new THREE.BoxGeometry(LANE_WIDTH + 1.4, 0.35, 0.45), archMat);
    arch.name = 'finishArch';
    arch.position.set(0, 2.6, 0);
    this.scene.add(arch);
    for (const [name, x] of [
      ['finishPostL', -LANE_WIDTH / 2],
      ['finishPostR', LANE_WIDTH / 2],
    ] as const) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.4, 2.8, 0.4), archMat);
      post.name = name;
      post.position.set(x, 1.2, 0);
      this.scene.add(post);
    }
  }

  /** Distant hills, tree line and haze. All of it stays off the flat runway. */
  private buildDistantBackdrop() {
    const g = new THREE.Group();
    g.name = 'distantBackdrop';
    const rock = makeRockTexture();
    const farMat = new THREE.MeshStandardMaterial({
      map: rock,
      color: 0x6d7d86,
      roughness: 1,
      fog: true,
    });
    const nearMat = new THREE.MeshStandardMaterial({
      map: rock.clone(),
      color: 0x5d6e58,
      roughness: 1,
    });
    for (let i = 0; i < 11; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const peak = new THREE.Mesh(new THREE.ConeGeometry(10 + (i % 4) * 3, 16 + (i % 5) * 3, 7), i % 3 === 0 ? nearMat : farMat);
      peak.position.set(side * (28 + (i % 5) * 8), 4 + (i % 3), (i % 4) * 6);
      peak.rotation.y = i * 0.4;
      g.add(peak);
      if (i < 6) {
        const ridge = new THREE.Mesh(new THREE.SphereGeometry(9 + (i % 3) * 2, 8, 6), farMat);
        ridge.position.set(side * (46 + i * 4), 1.2, 8 + i * 3);
        ridge.scale.set(1.8, 0.45, 1.1);
        g.add(ridge);
      }
    }
    // Center skyline stays high and far so the track vanishing point stays open
    const center = new THREE.Mesh(new THREE.ConeGeometry(18, 22, 8), farMat);
    center.position.set(-8, 6, 18);
    g.add(center);
    const centerR = new THREE.Mesh(new THREE.ConeGeometry(14, 18, 7), nearMat);
    centerR.position.set(16, 4.5, 22);
    g.add(centerR);

    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x2c2218, roughness: 0.95 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x3f6a38, roughness: 1 });
    for (let i = 0; i < 18; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const x = side * (18 + (i % 6) * 2.4);
      const z = -6 + (i % 7) * 3.2;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 3.2, 5), trunkMat);
      trunk.position.set(x, 1.4, z);
      g.add(trunk);
      const crown = new THREE.Mesh(new THREE.ConeGeometry(1.4, 3.4, 6), leafMat);
      crown.position.set(x, 3.6, z);
      g.add(crown);
    }

    const haze = new THREE.Mesh(
      new THREE.PlaneGeometry(260, 42),
      new THREE.MeshBasicMaterial({
        color: 0xd7c6ae,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
        fog: false,
      }),
    );
    haze.position.set(0, 10, 6);
    haze.rotation.x = -0.06;
    g.add(haze);

    this.backdrop = g;
    this.scene.add(g);
  }

  private buildCharacterSet(
    bodyColor: number,
    skinColor: number,
    accent: number,
    withGun: boolean,
  ): PartMeshes {
    const cloth = withGun
      ? makeClothTexture('#d7e2f4', '#8aa0c4')
      : makeSkinTexture('#c45a52', '#6a201c');
    const skin = withGun
      ? makeSkinTexture('#f0c8a4', '#d8a07a')
      : makeSkinTexture('#b85a52', '#6e2824');
    const mk = (
      geo: THREE.BufferGeometry,
      color: number,
      n: number,
      metal = 0.1,
      map: THREE.Texture | null = null,
      rough = 0.62,
    ) => {
      const mat = new THREE.MeshStandardMaterial({
        color,
        map,
        roughness: rough,
        metalness: metal,
      });
      const mesh = new THREE.InstancedMesh(geo, mat, n);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.castShadow = true;
      this.scene.add(mesh);
      return mesh;
    };
    const n = withGun ? MAX_VISIBLE_UNITS : MAX_ZOMBIES;
    return {
      body: mk(
        withGun
          ? new THREE.CapsuleGeometry(0.145, 0.34, 6, 12)
          : new THREE.CapsuleGeometry(0.155, 0.3, 5, 10),
        bodyColor,
        n,
        0.06,
        cloth,
        withGun ? 0.72 : 0.84,
      ),
      head: mk(new THREE.SphereGeometry(withGun ? 0.115 : 0.125, 12, 10), 0xffffff, n, 0.02, skin, 0.58),
      gun: mk(
        withGun
          ? new THREE.BoxGeometry(0.07, 0.09, 0.48)
          : new THREE.CapsuleGeometry(0.035, 0.16, 3, 6),
        withGun ? 0x2a2e38 : accent,
        n,
        withGun ? 0.55 : 0.05,
        null,
        withGun ? 0.35 : 0.7,
      ),
      legL: mk(new THREE.CapsuleGeometry(0.052, 0.24, 4, 8), accent, n, 0.08, cloth, 0.7),
      legR: mk(new THREE.CapsuleGeometry(0.052, 0.24, 4, 8), accent, n, 0.08, cloth, 0.7),
      armL: mk(new THREE.CapsuleGeometry(0.04, 0.22, 4, 8), withGun ? bodyColor : skinColor, n, 0.04, cloth, 0.68),
      armR: mk(new THREE.CapsuleGeometry(0.04, 0.22, 4, 8), withGun ? bodyColor : skinColor, n, 0.04, cloth, 0.68),
      helm: mk(
        withGun
          ? new THREE.SphereGeometry(0.13, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62)
          : new THREE.SphereGeometry(0.09, 8, 6),
        withGun ? 0x1c2c55 : 0x6a2020,
        n,
        withGun ? 0.28 : 0.04,
        withGun ? cloth : skin,
        withGun ? 0.4 : 0.8,
      ),
    };
  }

  private buildProjectiles() {
    this.projectileMesh = new THREE.InstancedMesh(
      new THREE.CapsuleGeometry(0.05, 0.35, 2, 4),
      new THREE.MeshBasicMaterial({ color: 0xffe066 }),
      MAX_BULLETS,
    );
    this.projectileMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.projectileMesh.frustumCulled = false;
    this.scene.add(this.projectileMesh);

    this.muzzleMesh = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.12, 5, 5),
      new THREE.MeshBasicMaterial({ color: 0xffaa44 }),
      MAX_VISIBLE_UNITS,
    );
    this.muzzleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.muzzleMesh.frustumCulled = false;
    this.scene.add(this.muzzleMesh);
  }

  setTheme(sky: number, ground: number) {
    this.themeSky = sky;
    // Soft fog + tinted sky dome; grass texture keeps runway detail
    this.scene.background = new THREE.Color(sky).lerp(new THREE.Color(0x1a1520), 0.1);
    if (this.scene.fog) (this.scene.fog as THREE.Fog).color.set(sky);
    this.trackMat.color.set(ground);
    const dome = this.scene.getObjectByName('skyDome') as THREE.Mesh | undefined;
    if (dome && dome.material instanceof THREE.MeshBasicMaterial) {
      // Light theme tint; sky map stays readable
      dome.material.color.set(new THREE.Color(sky).lerp(new THREE.Color(0xffffff), 0.72));
    }
  }

  syncLevelLength(length: number) {
    for (const name of ['finishArch', 'finishPostL', 'finishPostR']) {
      const o = this.scene.getObjectByName(name);
      if (o) o.position.z = length;
    }
  }

  render(snap: SimSnapshot, dt: number) {
    this.animT = snap.time;
    this.setTheme(snap.level.theme.sky, snap.level.theme.ground);
    this.syncLevelLength(snap.level.length);
    this.decayHurt(dt);
    if (this.skyDome) this.skyDome.position.set(this.camera.position.x, 0, this.camera.position.z);
    if (this.backdrop) this.backdrop.position.set(0, 0, snap.squad.z + 86);

    const target = new THREE.Vector3(snap.squad.x * 0.12, 10.2, snap.squad.z - 11);
    this.camera.position.lerp(target, 1 - Math.pow(0.001, dt));
    this.camera.lookAt(snap.squad.x * 0.18, 1.3, snap.squad.z + 14);
    this.sun.position.set(snap.squad.x + 6, 16, snap.squad.z - 4);
    this.sun.target.position.set(snap.squad.x, 0, snap.squad.z + 8);
    this.sun.target.updateMatrixWorld();

    this.drawSoldiers(snap);
    this.drawAllZombies(snap);
    this.drawEntities(snap);
    this.drawProjectiles(snap);
    this.drawMuzzles(snap);
    this.updateParticles(dt);
    this.handleEvents(snap);
    this.drawLabels(snap);

    this.renderer.render(this.scene, this.camera);
  }

  private setPart(
    mesh: THREE.InstancedMesh,
    i: number,
    x: number,
    y: number,
    z: number,
    rx: number,
    ry: number,
    rz: number,
    sx = 1,
    sy = 1,
    sz = 1,
  ) {
    this.dummy.position.set(x, y, z);
    this.dummy.rotation.set(rx, ry, rz);
    this.dummy.scale.set(sx, sy, sz);
    this.dummy.updateMatrix();
    mesh.setMatrixAt(i, this.dummy.matrix);
  }

  private hidePart(mesh: THREE.InstancedMesh, i: number) {
    this.setPart(mesh, i, 0, -20, 0, 0, 0, 0, 0, 0, 0);
  }

  private decayHurt(dt: number) {
    const fade = Math.exp(-dt * 4.2);
    for (let i = 0; i < this.soldierHurt.length; i++) this.soldierHurt[i] *= fade;
    for (let i = 0; i < this.zombieHurt.length; i++) this.zombieHurt[i] *= fade;
    this.bossHurt *= fade;
  }

  private paintHurt(mesh: THREE.InstancedMesh, i: number, hurt: number, base = 1) {
    const flash = Math.min(1, hurt);
    this.tint.setRGB(base, base * (1 - flash * 0.62), base * (1 - flash * 0.78));
    mesh.setColorAt(i, this.tint);
  }

  private flushParts(parts: PartMeshes, count: number) {
    for (const m of Object.values(parts)) {
      m.count = count;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }

  private hideCharacter(parts: PartMeshes, i: number) {
    this.hidePart(parts.body, i);
    this.hidePart(parts.head, i);
    this.hidePart(parts.gun, i);
    this.hidePart(parts.legL, i);
    this.hidePart(parts.legR, i);
    this.hidePart(parts.armL, i);
    this.hidePart(parts.armR, i);
    this.hidePart(parts.helm, i);
  }

  private drawSoldiers(snap: SimSnapshot) {
    const n = visibleCount(snap.squad.unitCount);
    const r = snap.squad.radius;
    const run = snap.phase === 'playing' && !snap.squad.blocked;
    for (let i = 0; i < MAX_VISIBLE_UNITS; i++) {
      if (i >= n) {
        this.hideCharacter(this.soldier, i);
        this.soldierHurt[i] = 0;
        continue;
      }
      const slot = formationSlot(i, n, snap.squad.x, snap.squad.z, r, this.animT);
      const phase = slot.phase * Math.PI * 2;
      // Per-soldier cadence so the pack doesn't march/fire in lockstep
      const cadence = 7.8 + slot.phase * 5.6;
      const swing = run
        ? Math.sin(this.animT * cadence + phase) * (0.48 + slot.phase * 0.22)
        : Math.sin(this.animT * 2 + phase) * 0.08;
      const bob = run ? Math.abs(Math.sin(this.animT * cadence + phase)) * (0.05 + slot.phase * 0.05) : 0;
      const yaw = (slot.phase - 0.5) * 0.55 + Math.sin(this.animT * 1.3 + phase) * 0.08;
      const lean = run ? Math.sin(this.animT * cadence * 0.5 + phase) * 0.06 : 0;
      const hurt = this.soldierHurt[i];
      const recoil = hurt * 0.42;
      const fig = 1.22;
      const x = slot.x;
      const z = slot.z - recoil;
      const y = 0.46 + bob - hurt * 0.05;
      const hitLean = lean + hurt * 0.45;
      this.setPart(this.soldier.body, i, x, y, z, 0.08 + hitLean, yaw, hitLean * 0.4, fig, fig, fig);
      this.setPart(this.soldier.head, i, x, y + 0.46, z + hurt * 0.04, hitLean * 0.5, yaw, 0, fig, fig, fig);
      this.setPart(this.soldier.helm, i, x, y + 0.54, z + hurt * 0.04, hitLean * 0.5, yaw, 0, fig, fig, fig);
      this.setPart(this.soldier.armL, i, x - 0.2, y + 0.1, z + 0.02, swing * 0.55 - hurt * 0.8, yaw, 0.2, fig, fig, fig);
      this.setPart(this.soldier.armR, i, x + 0.18, y + 0.12, z + 0.08, -0.55 + swing * 0.2 + hurt * 0.4, yaw, -0.25, fig, fig, fig);
      // Each gun aims a bit differently — individual shooters, not drill formation
      const gunYaw = yaw + Math.sin(this.animT * 2.2 + phase) * 0.12;
      const gunPitch = 0.05 + Math.sin(this.animT * cadence * 0.5 + phase) * 0.08 + hurt * 0.35;
      this.setPart(
        this.soldier.gun,
        i,
        x + 0.16 + Math.sin(yaw) * 0.05,
        y + 0.14,
        z + 0.32,
        gunPitch,
        gunYaw,
        swing * 0.12,
        fig,
        fig,
        fig,
      );
      this.setPart(this.soldier.legL, i, x - 0.08, 0.22, z, swing, yaw * 0.3, 0, fig, fig, fig);
      this.setPart(this.soldier.legR, i, x + 0.08, 0.22, z, -swing, yaw * 0.3, 0, fig, fig, fig);
      for (const m of Object.values(this.soldier)) this.paintHurt(m, i, hurt);
    }
    this.flushParts(this.soldier, n);
  }

  private drawAllZombies(snap: SimSnapshot) {
    const list: { x: number; z: number; phase: number; type: string; radius: number }[] = [];
    for (const e of snap.entities) {
      if (e.kind !== 'horde' || !e.alive) continue;
      for (const z of e.zombies) {
        if (!z.alive) continue;
        list.push({ x: z.x, z: z.z, phase: z.phase, type: z.type, radius: z.radius });
      }
    }
    list.sort((a, b) => Math.abs(a.z - snap.squad.z) - Math.abs(b.z - snap.squad.z));
    if (list.length > MAX_ZOMBIES) list.length = MAX_ZOMBIES;
    for (let i = 0; i < MAX_ZOMBIES; i++) {
      if (i >= list.length) {
        this.hideCharacter(this.zombie, i);
        this.zombieHurt[i] = 0;
        continue;
      }
      const z = list[i];
      const scale = (z.type === 'tank' ? 1.35 : z.type === 'runner' ? 0.85 : 1) * 1.18;
      const speed = z.type === 'runner' ? 14 : 7;
      const swing = Math.sin(this.animT * speed + z.phase * 6) * 0.7;
      const bob = Math.abs(Math.sin(this.animT * speed + z.phase * 6)) * 0.05;
      const hurt = this.zombieHurt[i];
      const y = 0.42 * scale + bob - hurt * 0.06;
      const zz = z.z + hurt * 0.38;
      const hunch = 0.22 + hurt * 0.35;
      this.setPart(this.zombie.body, i, z.x, y, zz, hunch, Math.PI, hurt * 0.25, scale, scale, scale);
      this.setPart(this.zombie.head, i, z.x, y + 0.38 * scale, zz - 0.02, 0.28 + hurt * 0.3, Math.PI, 0, scale, scale, scale);
      this.setPart(this.zombie.helm, i, z.x + 0.04 * scale, y + 0.42 * scale, zz - 0.04, 0.4, Math.PI, 0.3, scale * 0.7, scale * 0.5, scale * 0.7);
      this.setPart(this.zombie.armL, i, z.x - 0.16 * scale, y + 0.08, zz - 0.12, -1.15 + swing * 0.25 + hurt, Math.PI, 0.35, scale, scale, scale);
      this.setPart(this.zombie.armR, i, z.x + 0.16 * scale, y + 0.08, zz - 0.12, -1.05 - swing * 0.25 + hurt, Math.PI, -0.35, scale, scale, scale);
      this.setPart(this.zombie.gun, i, z.x + 0.2 * scale, y - 0.02, zz - 0.28, -1.2, Math.PI, 0, scale, scale, scale);
      this.setPart(this.zombie.legL, i, z.x - 0.08 * scale, 0.18 * scale, zz, swing, 0, 0, scale, scale, scale);
      this.setPart(this.zombie.legR, i, z.x + 0.08 * scale, 0.18 * scale, zz, -swing, 0, 0, scale, scale, scale);
      for (const m of Object.values(this.zombie)) this.paintHurt(m, i, hurt, 0.92);
    }
    this.flushParts(this.zombie, list.length);
  }

  private drawEntities(snap: SimSnapshot) {
    const live = new Set(snap.entities.map((e) => e.id));
    for (const [id, obj] of this.entityVisuals) {
      if (!live.has(id)) {
        this.entityGroup.remove(obj);
        this.entityVisuals.delete(id);
        const lab = this.labelEls.get(id);
        if (lab) {
          lab.remove();
          this.labelEls.delete(id);
        }
        this.bossHitBasis.delete(id);
        this.bossHitsShown.delete(id);
      }
    }
    for (const e of snap.entities) {
      let obj = this.entityVisuals.get(e.id);
      if (!obj) {
        obj = this.createEntityVisual(e);
        this.entityVisuals.set(e.id, obj);
        this.entityGroup.add(obj);
        const lab = document.createElement('div');
        lab.className = 'world-label';
        this.overlay.appendChild(lab);
        this.labelEls.set(e.id, lab);
      }
      this.updateEntityVisual(obj, e, snap);
    }
  }

  private createEntityVisual(e: RuntimeEntity): THREE.Object3D {
    const g = new THREE.Group();
    if (e.kind === 'gate') {
      // Screen-left = world +X (camera looks along +Z). children[0]=left, [1]=right
      g.add(makeGatePanel(0x3d8bff, LANE_WIDTH / 4 + 0.08));
      g.add(makeGatePanel(0x3dcc7a, -LANE_WIDTH / 4 - 0.08));
    } else if (e.kind === 'weapon') {
      g.add(makeWeaponCrate(e.weaponId));
      g.userData.spin = g.getObjectByName('crateSpin');
    } else if (e.kind === 'hazard') {
      const vis = makeHazardVisual(e.subtype, e.width, e.depth);
      g.add(vis.group);
      g.userData.spin = vis.spin;
    } else if (e.kind === 'horde') {
      g.visible = false;
    } else if (e.kind === 'boss') {
      const vis = makeBossMonster(e.size, e.mini);
      g.add(vis);
      g.userData.boss = vis.userData;
      g.userData.body = vis.userData.body;
    }
    return g;
  }

  private updateEntityVisual(obj: THREE.Object3D, e: RuntimeEntity, snap: SimSnapshot) {
    if (e.kind === 'gate') {
      obj.position.set(0, 0, e.z);
      obj.visible = !e.triggered;
      const left = obj.children[0];
      const right = obj.children[1];
      if (left) left.scale.setScalar(1 + e.left.pulse * 0.2);
      if (right) right.scale.setScalar(1 + e.right.pulse * 0.2);
    } else if (e.kind === 'weapon') {
      obj.position.set(e.x, 0, e.z);
      obj.visible = e.alive;
      if (obj.userData.spin) obj.userData.spin.rotation.y += 0.04;
    } else if (e.kind === 'hazard') {
      obj.position.set(e.x, 0, e.z);
      if (obj.userData.spin) obj.userData.spin.rotation.y += 0.1;
      if (e.hit) obj.scale.setScalar(0.85);
    } else if (e.kind === 'horde') {
      obj.visible = false;
    } else if (e.kind === 'boss') {
      obj.position.set(e.x, 0, e.z);
      obj.visible = e.alive;
      this.animateBoss(obj, e, snap);
    }
  }

  private animateBoss(
    obj: THREE.Object3D,
    e: Extract<RuntimeEntity, { kind: 'boss' }>,
    snap: SimSnapshot,
  ) {
    const parts = obj.userData.boss as BossParts | undefined;
    if (!parts) return;
    const t = snap.time;
    const dist = e.z - snap.squad.z;
    const threat = dist < 26 ? 1.35 : dist < 45 ? 1 : 0.55;
    const wind = e.windup;
    const phase = e.phase * Math.PI * 2;
    const pace = Math.sin(t * (e.mini ? 5.2 : 3.6) + phase);

    // Face / lean toward the squad
    const face = Math.atan2(snap.squad.x - e.x, Math.max(0.5, dist)) * 0.55;
    obj.rotation.y = face;
    obj.rotation.z = Math.sin(t * 2.1 + phase) * 0.04 * threat;
    obj.position.y = Math.abs(Math.sin(t * 3.4 + phase)) * 0.08 * threat + wind * 0.35;

    // Breath / snarl
    parts.body.scale.y = 0.82 + Math.sin(t * 2.8 + phase) * 0.04;
    parts.head.rotation.x = -0.15 + Math.sin(t * 3.2 + phase) * 0.08 * threat + wind * 0.25;
    parts.jaw.rotation.x = 0.15 + Math.abs(Math.sin(t * 6.5 + phase)) * 0.45 * threat + wind * 0.7;

    // Paw swings — windup raises arms then slams
    const swing = Math.sin(t * 4.8 * threat + phase) * (0.55 + 0.35 * threat);
    const slam = wind > 0.2 ? (1 - wind) * 1.6 : wind * -0.8;
    parts.armL.rotation.z = 0.85 + swing * 0.7 + wind * 1.1;
    parts.armL.rotation.x = -0.35 + swing * 0.5 - slam;
    parts.armR.rotation.z = -0.85 - swing * 0.7 - wind * 1.1;
    parts.armR.rotation.x = -0.35 - swing * 0.5 - slam;
    parts.clawL.rotation.x = Math.PI / 2 + swing * 0.4 + wind * 0.6;
    parts.clawR.rotation.x = Math.PI / 2 - swing * 0.4 + wind * 0.6;

    // Stomp legs while threatening
    parts.legL.rotation.x = pace * 0.35 * threat;
    parts.legR.rotation.x = -pace * 0.35 * threat;

    // Recoil and flash when the boss is hit or trades blows on contact
    const hit = Math.max(this.bossHurt, snap.events.some((ev) => ev.type === 'boss_hit') ? 0.85 : 0);
    obj.position.z += hit * 0.45;
    obj.rotation.x = -hit * 0.28;
    obj.scale.setScalar(1 + hit * 0.04);
    for (const eye of parts.eyes) {
      eye.scale.setScalar(1 + Math.sin(t * 8 + phase) * 0.12 * threat + hit * 0.35);
    }
    if (parts.body.material instanceof THREE.MeshStandardMaterial) {
      parts.body.material.emissiveIntensity = 0.28 + threat * 0.2 + wind * 0.35 + hit * 1.15;
      parts.body.material.color.setRGB(1, 1 - hit * 0.35, 1 - hit * 0.45);
    }
    if (parts.head.material instanceof THREE.MeshStandardMaterial) {
      parts.head.material.emissiveIntensity = 0.2 + hit * 0.9;
    }
  }

  private drawProjectiles(snap: SimSnapshot) {
    const list = snap.projectiles;
    for (let i = 0; i < MAX_BULLETS; i++) {
      if (i >= list.length) {
        this.hidePart(this.projectileMesh, i);
        continue;
      }
      const p = list[i];
      this.setPart(this.projectileMesh, i, p.x, 1.15, p.z, Math.PI / 2, 0, 0, p.scale, p.scale, p.scale);
    }
    this.projectileMesh.count = Math.min(MAX_BULLETS, list.length);
    this.projectileMesh.instanceMatrix.needsUpdate = true;
  }

  private drawMuzzles(snap: SimSnapshot) {
    const flashes = snap.events.filter((e) => e.type === 'muzzle').slice(-MAX_VISIBLE_UNITS);
    for (let i = 0; i < MAX_VISIBLE_UNITS; i++) {
      if (i >= flashes.length) {
        this.hidePart(this.muzzleMesh, i);
        continue;
      }
      const x = Number(flashes[i].payload?.x ?? 0);
      const z = Number(flashes[i].payload?.z ?? 0);
      const s = 0.8 + Math.random() * 0.6;
      this.setPart(this.muzzleMesh, i, x + 0.2, 1.2, z + 0.35, 0, 0, 0, s, s, s);
    }
    this.muzzleMesh.count = flashes.length;
    this.muzzleMesh.instanceMatrix.needsUpdate = true;
  }

  private handleEvents(snap: SimSnapshot) {
    for (const ev of snap.events) {
      if (ev.type === 'crate_break' || ev.type === 'horde_kill' || ev.type === 'boss_dead') {
        const x = Number(ev.payload?.x ?? snap.squad.x);
        const z = Number(ev.payload?.z ?? snap.squad.z + 4);
        this.burst(x, 1.2, z, ev.type === 'boss_dead' ? 0xffd24a : 0xff6644);
      }
      if (ev.type === 'horde_kill') {
        const n = Math.min(MAX_ZOMBIES, visibleCount(snap.squad.unitCount) > 0 ? 8 : 4);
        for (let i = 0; i < n; i++) this.zombieHurt[i] = Math.max(this.zombieHurt[i], 0.7);
      }
      if (ev.type === 'gate_shot') {
        // Screen-left = world +X
        const side = ev.payload?.side === 'left' ? 2 : -2;
        const z = snap.entities.find((e) => e.kind === 'gate' && e.id === ev.payload?.gateId)?.z ?? snap.squad.z + 10;
        this.burst(side, 1.8, z as number, 0xfff0a0, 4);
      }
      if (ev.type === 'boss_hit') {
        const fresh = this.bossHurt < 0.45;
        this.bossHurt = 1;
        const boss = snap.entities.find((e) => e.kind === 'boss' && e.alive);
        if (fresh && boss && boss.kind === 'boss') this.burst(boss.x, boss.size * 0.9, boss.z, 0xff8866, 6);
      }
      const contact =
        ev.type === 'horde_melee' ||
        (ev.type === 'unit_loss' &&
          (ev.payload?.reason === 'zombie' ||
            ev.payload?.reason === 'boss_contact' ||
            ev.payload?.reason === 'boss_attack'));
      if (contact) {
        const shown = visibleCount(snap.squad.unitCount);
        for (let i = 0; i < shown; i++) {
          if (i % 2 === 0 || ev.type === 'horde_melee') this.soldierHurt[i] = 1;
        }
        this.burst(snap.squad.x, 1.15, snap.squad.z + 0.4, 0xc42828, 18);
        this.burst(snap.squad.x, 1.4, snap.squad.z + 0.8, 0xffe0a0, 8);
        for (let i = 0; i < 10; i++) this.zombieHurt[i] = 1;
        if (ev.payload?.reason === 'boss_contact' || ev.payload?.reason === 'boss_attack') {
          this.bossHurt = 1;
          const boss = snap.entities.find((e) => e.kind === 'boss' && e.alive);
          if (boss && boss.kind === 'boss') this.burst(boss.x, boss.size * 0.7, boss.z - boss.size * 0.2, 0xff5533, 10);
        }
      }
    }
  }

  private burst(x: number, y: number, z: number, color: number, n = 10) {
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(
        new THREE.SphereGeometry(0.1, 4, 4),
        new THREE.MeshBasicMaterial({ color }),
      );
      m.position.set(x, y, z);
      this.scene.add(m);
      this.particles.push({
        mesh: m,
        life: 0.4 + Math.random() * 0.25,
        vy: 2 + Math.random() * 2,
        vx: (Math.random() - 0.5) * 4,
        vz: (Math.random() - 0.5) * 4,
      });
    }
  }

  private updateParticles(dt: number) {
    for (const p of this.particles) {
      p.life -= dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.z += p.vz * dt;
      p.vy -= 7 * dt;
    }
    this.particles = this.particles.filter((p) => {
      if (p.life > 0) return true;
      this.scene.remove(p.mesh);
      return false;
    });
  }

  private drawLabels(snap: SimSnapshot) {
    this.placeLabel(this.squadLabel, snap.squad.x, 2.6, snap.squad.z, String(snap.squad.unitCount));

    for (const e of snap.entities) {
      const lab = this.labelEls.get(e.id);
      if (!lab) continue;
      if (e.kind === 'gate') {
        if (e.triggered) {
          lab.style.display = 'none';
          continue;
        }
        lab.style.display = 'block';
        const lp = e.left.pulse > 0.15 ? ' pulse' : '';
        const rp = e.right.pulse > 0.15 ? ' pulse' : '';
        lab.innerHTML = `<span class="gate-l${lp}">${fmtGate(e.left)}</span> <span class="gate-r${rp}">${fmtGate(e.right)}</span>`;
        this.placeLabel(lab, 0, 2.7, e.z, '');
      } else if (e.kind === 'weapon') {
        lab.style.display = e.alive ? 'block' : 'none';
        if (e.alive) {
          const hits = hitsRemaining(e.hp, snap.squad.unitCount, snap.squad.weaponId);
          lab.innerHTML = `<div class="boss-name">${weaponLabel(e.weaponId)}</div><div class="hits">${hits} ${hitsWord(hits)}</div>`;
          this.placeLabel(lab, e.x, 2.7, e.z, '');
        }
      } else if (e.kind === 'horde') {
        lab.style.display = e.alive ? 'block' : 'none';
        if (e.alive) {
          const hits = hitsRemaining(e.totalHp, snap.squad.unitCount, snap.squad.weaponId);
          lab.innerHTML = `<div class="hits">${e.count}</div><div class="hits-sub">${hits} ${hitsWord(hits)}</div>`;
          this.placeLabel(lab, e.x, 2.5, e.z, '');
        }
      } else if (e.kind === 'boss') {
        lab.style.display = e.alive ? 'block' : 'none';
        if (e.alive) {
          const pct = Math.max(0, e.hp / e.maxHp);
          const counted = bossHitsRemaining(
            e.hp / Math.max(0.05, BOSS_DAMAGE_FACTOR),
            snap.squad.unitCount,
            snap.squad.weaponId,
            this.bossHitBasis.get(e.id) ?? 0,
            this.bossHitsShown.get(e.id),
          );
          this.bossHitBasis.set(e.id, counted.basis);
          this.bossHitsShown.set(e.id, counted.hits);
          const hits = counted.hits;
          lab.innerHTML = `<div class="boss-name">${e.mini ? 'MINI · ' : ''}${e.name}</div><div class="boss-bar"><i style="width:${pct * 100}%"></i></div><div class="hits">${hits} ${hitsWord(hits)}</div>`;
          this.placeLabel(lab, e.x, e.size + 1.6, e.z, '');
        }
      } else {
        lab.style.display = 'none';
      }
    }

    this.overlay.querySelectorAll('.float-text').forEach((n) => n.remove());
    for (const f of snap.floats) {
      const el = document.createElement('div');
      el.className = 'world-label float-text';
      el.textContent = f.text;
      el.style.color = f.color;
      this.overlay.appendChild(el);
      this.placeLabel(el, f.x, f.y, f.z, f.text);
    }
  }

  private placeLabel(el: HTMLDivElement, x: number, y: number, z: number, text: string) {
    if (text) el.textContent = text;
    const v = new THREE.Vector3(x, y, z).project(this.camera);
    const w = this.root.clientWidth;
    const h = this.root.clientHeight;
    if (v.z > 1) {
      el.style.display = 'none';
      return;
    }
    el.style.display = 'block';
    el.style.left = `${(v.x * 0.5 + 0.5) * w}px`;
    el.style.top = `${(-v.y * 0.5 + 0.5) * h}px`;
  }
}

function std(color: number, extras: Record<string, unknown> = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.45,
    metalness: 0.2,
    ...extras,
  });
}

function makeWeaponCrate(weaponId: string): THREE.Group {
  const g = new THREE.Group();
  const crate = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.7, 0.85), std(0xc9a227, { metalness: 0.45, roughness: 0.35, emissive: 0x4a3a00, emissiveIntensity: 0.2 }));
  crate.position.y = 0.42;
  crate.castShadow = true;
  crate.name = 'crateSpin';
  const lid = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.08, 0.92), std(0x6a4a12));
  lid.position.y = 0.8;
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.12, 0.18), std(0xffee66, { emissive: 0xffcc33, emissiveIntensity: 0.6 }));
  stripe.position.y = 0.42;
  const gun = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.85), std(0x2a2a32, { metalness: 0.7, roughness: 0.25 }));
  gun.position.set(0, 1.05, 0.05);
  const stock = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.22, 0.28), std(0x3a2410));
  stock.position.set(0, 0.92, -0.4);
  const mag = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.16), std(0x333338));
  mag.position.set(0, 0.88, 0.05);
  if (weaponId === 'laser') {
    gun.material = std(0x44eeff, { emissive: 0x1188aa, emissiveIntensity: 0.7, metalness: 0.4 });
  } else if (weaponId === 'shotgun') {
    gun.scale.set(1.3, 1.1, 0.85);
  }
  g.add(crate, lid, stripe, gun, stock, mag);
  return g;
}

function makeHazardVisual(subtype: string, width: number, depth: number): { group: THREE.Group; spin: THREE.Object3D | null } {
  const g = new THREE.Group();
  if (subtype === 'spikes') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(width, 0.18, depth), std(0x4a3030));
    base.position.y = 0.08;
    g.add(base);
    const cols = Math.max(2, Math.round(width / 0.45));
    for (let i = 0; i < cols; i++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.85, 5), std(0xcc3344, { metalness: 0.55, roughness: 0.25 }));
      spike.position.set(-width / 2 + 0.3 + (i * (width - 0.6)) / Math.max(1, cols - 1), 0.52, 0);
      spike.castShadow = true;
      g.add(spike);
    }
    return { group: g, spin: null };
  }
  if (subtype === 'saw') {
    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(width * 0.42, width * 0.42, 0.12, 16),
      std(0x8899aa, { metalness: 0.85, roughness: 0.2, emissive: 0x441111, emissiveIntensity: 0.2 }),
    );
    disc.rotation.z = Math.PI / 2;
    disc.position.y = 0.7;
    disc.castShadow = true;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.2, 8), std(0x333338, { metalness: 0.6 }));
    hub.rotation.z = Math.PI / 2;
    hub.position.y = 0.7;
    g.add(disc, hub);
    return { group: g, spin: disc };
  }
  if (subtype === 'laser') {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.6, 0.28), std(0x222228, { metalness: 0.5 }));
    post.position.y = 0.8;
    const beam = new THREE.Mesh(
      new THREE.BoxGeometry(Math.max(0.18, width * 0.22), 1.35, 0.18),
      new THREE.MeshStandardMaterial({
        color: 0xff2266,
        emissive: 0xff0044,
        emissiveIntensity: 0.95,
        transparent: true,
        opacity: 0.85,
      }),
    );
    beam.position.y = 0.85;
    g.add(post, beam);
    return { group: g, spin: null };
  }
  if (subtype === 'pit') {
    const hole = new THREE.Mesh(new THREE.BoxGeometry(width, 0.08, depth), std(0x0a0a0c, { roughness: 0.9 }));
    hole.position.y = 0.02;
    const rim = new THREE.Mesh(new THREE.BoxGeometry(width + 0.25, 0.12, depth + 0.25), std(0x3a2a22));
    rim.position.y = 0.04;
    g.add(rim, hole);
    return { group: g, spin: null };
  }
  const wall = new THREE.Mesh(new THREE.BoxGeometry(width, 1.6, depth), std(0x8a8680, { roughness: 0.7 }));
  wall.position.y = 0.8;
  wall.castShadow = true;
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(width * 0.9, 0.18, depth + 0.04), std(0xffcc33, { emissive: 0xaa8800, emissiveIntensity: 0.35 }));
  stripe.position.y = 0.8;
  g.add(wall, stripe);
  return { group: g, spin: null };
}

type BossParts = {
  body: THREE.Mesh;
  head: THREE.Mesh;
  jaw: THREE.Mesh;
  armL: THREE.Object3D;
  armR: THREE.Object3D;
  clawL: THREE.Object3D;
  clawR: THREE.Object3D;
  legL: THREE.Mesh;
  legR: THREE.Mesh;
  eyes: THREE.Mesh[];
};

function makeBossMonster(size: number, mini: boolean): THREE.Group {
  const s = size;
  const g = new THREE.Group();
  const hideTex = makeBossHideTexture();
  const hide = std(0x6a2430, {
    roughness: 0.58,
    metalness: 0.12,
    emissive: 0x3a0010,
    emissiveIntensity: 0.22,
    map: hideTex,
  });
  const hide2 = std(0x5a1c26, {
    roughness: 0.7,
    metalness: 0.08,
    emissive: 0x1a0008,
    emissiveIntensity: 0.12,
    map: hideTex,
  });
  const bone = std(0xe6d3b0, { roughness: 0.42, metalness: 0.08 });
  const claw = std(0x1a1412, { metalness: 0.45, roughness: 0.32 });
  const gore = std(0x8a2430, { roughness: 0.62, emissive: 0x440010, emissiveIntensity: 0.2 });

  // Hunched torso with a broader chest and visible muscle mass
  const body = new THREE.Mesh(new THREE.SphereGeometry(s * 0.48, 18, 14), hide);
  body.scale.set(1.28, 0.82, 1.38);
  body.position.y = s * 0.62;
  body.castShadow = true;
  const shoulders = new THREE.Mesh(new THREE.SphereGeometry(s * 0.38, 14, 10), hide2);
  shoulders.scale.set(1.62, 0.58, 0.95);
  shoulders.position.set(0, s * 0.94, -s * 0.05);
  shoulders.castShadow = true;
  const pecL = new THREE.Mesh(new THREE.SphereGeometry(s * 0.16, 10, 8), hide);
  pecL.position.set(-s * 0.16, s * 0.78, s * 0.28);
  pecL.scale.set(1.1, 0.7, 0.8);
  const pecR = pecL.clone();
  pecR.position.x *= -1;
  const belly = new THREE.Mesh(new THREE.SphereGeometry(s * 0.32, 12, 10), gore);
  belly.position.set(0, s * 0.46, s * 0.2);
  belly.scale.set(1.05, 0.85, 0.9);
  const wound = new THREE.Mesh(new THREE.SphereGeometry(s * 0.08, 8, 6), gore);
  wound.position.set(s * 0.12, s * 0.7, s * 0.42);
  wound.scale.set(1.4, 0.45, 0.5);

  // Skull, brow ridge, snout and jaw
  const head = new THREE.Mesh(new THREE.SphereGeometry(s * 0.32, 16, 12), hide);
  head.position.set(0, s * 1.18, s * 0.22);
  head.scale.set(1.18, 0.95, 1.38);
  head.castShadow = true;
  const snout = new THREE.Mesh(new THREE.SphereGeometry(s * 0.16, 10, 8), hide2);
  snout.position.set(0, s * 1.1, s * 0.5);
  snout.scale.set(0.85, 0.62, 1.15);
  g.add(pecL, pecR, wound, snout);
  const brow = new THREE.Mesh(new THREE.BoxGeometry(s * 0.5, s * 0.1, s * 0.22), hide2);
  brow.position.set(0, s * 1.28, s * 0.38);
  brow.rotation.x = -0.35;

  const jaw = new THREE.Mesh(new THREE.BoxGeometry(s * 0.42, s * 0.14, s * 0.36), hide2);
  jaw.position.set(0, s * 0.98, s * 0.38);
  // Teeth
  for (let i = -2; i <= 2; i++) {
    const tooth = new THREE.Mesh(new THREE.ConeGeometry(s * 0.035, s * 0.14, 4), bone);
    tooth.position.set(i * s * 0.07, s * 0.92, s * 0.52);
    tooth.rotation.x = Math.PI;
    g.add(tooth);
  }

  // Horns / antlers
  const hornL = new THREE.Mesh(new THREE.ConeGeometry(s * 0.09, s * 0.55, 5), bone);
  hornL.position.set(-s * 0.22, s * 1.45, s * 0.02);
  hornL.rotation.z = 0.55;
  hornL.rotation.x = -0.25;
  const hornR = hornL.clone();
  hornR.position.x *= -1;
  hornR.rotation.z *= -1;
  const hornL2 = new THREE.Mesh(new THREE.ConeGeometry(s * 0.05, s * 0.32, 4), bone);
  hornL2.position.set(-s * 0.32, s * 1.35, s * 0.12);
  hornL2.rotation.z = 1.05;
  const hornR2 = hornL2.clone();
  hornR2.position.x *= -1;
  hornR2.rotation.z *= -1;

  // Glowing multi-eyes
  const eyeMat = new THREE.MeshBasicMaterial({ color: mini ? 0xffaa22 : 0xff1a3a });
  const eyes: THREE.Mesh[] = [];
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(s * 0.09, 8, 8), eyeMat);
  eyeL.position.set(-s * 0.12, s * 1.18, s * 0.48);
  const eyeR = eyeL.clone();
  eyeR.position.x *= -1;
  eyes.push(eyeL, eyeR);
  if (!mini) {
    const eyeM = new THREE.Mesh(new THREE.SphereGeometry(s * 0.06, 6, 6), eyeMat.clone());
    eyeM.position.set(0, s * 1.32, s * 0.46);
    eyes.push(eyeM);
    g.add(eyeM);
  }

  // Long threatening arms + multi-claws (pivots at shoulder)
  const armL = new THREE.Group();
  const armLMesh = new THREE.Mesh(new THREE.CapsuleGeometry(s * 0.11, s * 0.72, 5, 10), hide);
  armLMesh.position.set(0, -s * 0.35, 0);
  armLMesh.castShadow = true;
  armL.add(armLMesh);
  armL.position.set(-s * 0.62, s * 0.95, s * 0.05);
  armL.rotation.z = 0.85;

  const armR = new THREE.Group();
  const armRMesh = armLMesh.clone();
  armR.add(armRMesh);
  armR.position.set(s * 0.62, s * 0.95, s * 0.05);
  armR.rotation.z = -0.85;

  const clawL = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const talon = new THREE.Mesh(new THREE.ConeGeometry(s * 0.05, s * 0.32, 4), claw);
    talon.position.set((i - 1) * s * 0.08, -s * 0.12, s * 0.02);
    talon.rotation.x = Math.PI / 2 + (i - 1) * 0.15;
    clawL.add(talon);
  }
  clawL.position.set(0, -s * 0.78, s * 0.12);
  clawL.rotation.x = Math.PI / 2;
  armL.add(clawL);

  const clawR = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const talon = new THREE.Mesh(new THREE.ConeGeometry(s * 0.05, s * 0.32, 4), claw);
    talon.position.set((i - 1) * s * 0.08, -s * 0.12, s * 0.02);
    talon.rotation.x = Math.PI / 2 + (i - 1) * 0.15;
    clawR.add(talon);
  }
  clawR.position.set(0, -s * 0.78, s * 0.12);
  clawR.rotation.x = Math.PI / 2;
  armR.add(clawR);

  const legL = new THREE.Mesh(new THREE.CapsuleGeometry(s * 0.12, s * 0.5, 5, 8), hide2);
  legL.position.set(-s * 0.22, s * 0.28, 0);
  legL.castShadow = true;
  const legR = legL.clone();
  legR.position.x *= -1;
  const footL = new THREE.Mesh(new THREE.BoxGeometry(s * 0.22, s * 0.08, s * 0.32), claw);
  footL.position.set(-s * 0.22, s * 0.05, s * 0.08);
  const footR = footL.clone();
  footR.position.x *= -1;

  // Back spikes
  for (let i = 0; i < (mini ? 3 : 5); i++) {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(s * 0.08, s * 0.38 + i * 0.04, 4), bone);
    spike.position.set((i - 2) * s * 0.08, s * (0.85 + i * 0.06), -s * 0.35);
    spike.rotation.x = -0.9 - i * 0.05;
    g.add(spike);
  }
  if (!mini) {
    const tail = new THREE.Mesh(new THREE.CapsuleGeometry(s * 0.07, s * 0.7, 3, 5), hide);
    tail.position.set(0, s * 0.4, -s * 0.55);
    tail.rotation.x = 0.9;
    g.add(tail);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(s * 0.08, s * 0.28, 4), claw);
    tip.position.set(0, s * 0.15, -s * 0.95);
    tip.rotation.x = 1.2;
    g.add(tip);
  }

  g.add(
    body,
    shoulders,
    belly,
    head,
    brow,
    jaw,
    hornL,
    hornR,
    hornL2,
    hornR2,
    eyeL,
    eyeR,
    armL,
    armR,
    legL,
    legR,
    footL,
    footR,
  );

  const parts: BossParts = {
    body,
    head,
    jaw,
    armL,
    armR,
    clawL,
    clawR,
    legL,
    legR,
    eyes,
  };
  Object.assign(g.userData, parts);
  return g;
}

function weaponLabel(id: string): string {
  const map: Record<string, string> = {
    pistol: 'Pistole',
    smg: 'SMG bedna',
    assault_rifle: 'Puška',
    shotgun: 'Brokovnice',
    laser: 'Laser',
  };
  return map[id] ?? 'Zbraň';
}

function makeGatePanel(color: number, x: number) {
  const g = new THREE.Group();
  const glass = new THREE.Mesh(
    new THREE.BoxGeometry(LANE_WIDTH / 2 - 0.35, 2.35, 0.18),
    new THREE.MeshStandardMaterial({
      color,
      transparent: true,
      opacity: 0.42,
      emissive: color,
      emissiveIntensity: 0.35,
      metalness: 0.2,
      roughness: 0.25,
    }),
  );
  glass.position.set(x, 1.25, 0);
  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(LANE_WIDTH / 2 - 0.15, 2.55, 0.08),
    new THREE.MeshStandardMaterial({
      color: 0xe8f0ff,
      emissive: color,
      emissiveIntensity: 0.55,
      metalness: 0.5,
      roughness: 0.3,
    }),
  );
  frame.position.set(x, 1.25, -0.05);
  frame.scale.set(1, 1, 1);
  // hollow-ish: thin rim via slightly larger wireframe feel — use edges
  g.add(frame, glass);
  return g;
}

function hitsWord(n: number): string {
  if (n === 1) return 'zásah';
  if (n >= 2 && n <= 4) return 'zásahy';
  return 'zásahů';
}

function fmtGate(side: RuntimeGateSide | { op: string; value: number }): string {
  const v =
    side.op === 'multiply'
      ? (Math.round(side.value * 100) / 100).toString()
      : side.op === 'add' || side.op === 'subtract'
        ? (Math.round(side.value * 10) / 10).toString()
        : String(Math.round(side.value));
  switch (side.op) {
    case 'add':
      return `+${v}`;
    case 'multiply':
      return `×${v}`;
    case 'subtract':
      return `−${v}`;
    case 'divide':
      return `÷${(Math.round(side.value * 100) / 100).toString()}`;
    default:
      return '?';
  }
}

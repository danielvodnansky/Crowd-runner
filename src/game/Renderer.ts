import * as THREE from 'three';
import { LANE_WIDTH, MAX_VISIBLE_UNITS } from './config';
import { hitsRemaining } from './Weapons';
import type { SimSnapshot, RuntimeEntity, RuntimeGateSide } from './Simulation';

export class Renderer {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  private root: HTMLElement;

  private trackMat!: THREE.MeshStandardMaterial;
  private track!: THREE.Mesh;
  private rails: THREE.Mesh[] = [];

  private squadMesh!: THREE.InstancedMesh;
  private squadDummy = new THREE.Object3D();
  private squadLabel!: HTMLDivElement;

  private entityGroup = new THREE.Group();
  private entityVisuals = new Map<number, THREE.Object3D>();
  private labelEls = new Map<number, HTMLDivElement>();

  private projectileMesh!: THREE.InstancedMesh;
  private projDummy = new THREE.Object3D();

  private particles: { mesh: THREE.Mesh; life: number; vy: number }[] = [];
  private overlay!: HTMLDivElement;
  private themeSky = 0x87b8e8;

  constructor(root: HTMLElement) {
    this.root = root;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(root.clientWidth, root.clientHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    root.appendChild(this.renderer.domElement);

    this.camera = new THREE.PerspectiveCamera(55, root.clientWidth / root.clientHeight, 0.1, 200);
    this.camera.position.set(0, 9.5, -8);

    this.scene.fog = new THREE.Fog(this.themeSky, 28, 90);
    this.scene.background = new THREE.Color(this.themeSky);

    const hemi = new THREE.HemisphereLight(0xffffff, 0x445566, 1.05);
    this.scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xfff2d0, 0.85);
    sun.position.set(5, 12, -6);
    this.scene.add(sun);

    this.buildTrack();
    this.buildSquad();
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

  private buildTrack() {
    this.trackMat = new THREE.MeshStandardMaterial({ color: 0x6b8f4e, roughness: 0.9, metalness: 0.05 });
    this.track = new THREE.Mesh(new THREE.BoxGeometry(LANE_WIDTH, 0.4, 400), this.trackMat);
    this.track.position.set(0, -0.2, 100);
    this.scene.add(this.track);

    const railMat = new THREE.MeshStandardMaterial({ color: 0x8b7355, roughness: 0.85 });
    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.7, 400), railMat);
      rail.position.set(side * (LANE_WIDTH / 2 + 0.1), 0.15, 100);
      this.scene.add(rail);
      this.rails.push(rail);
    }

    // finish arch placeholder
    const archMat = new THREE.MeshStandardMaterial({ color: 0xffd24a, emissive: 0xaa8800, emissiveIntensity: 0.35 });
    const arch = new THREE.Mesh(new THREE.BoxGeometry(LANE_WIDTH + 1, 0.4, 0.4), archMat);
    arch.name = 'finishArch';
    arch.position.set(0, 2.4, 0);
    this.scene.add(arch);
    const postL = new THREE.Mesh(new THREE.BoxGeometry(0.35, 2.6, 0.35), archMat);
    postL.position.set(-(LANE_WIDTH / 2), 1.1, 0);
    postL.name = 'finishPostL';
    this.scene.add(postL);
    const postR = postL.clone();
    postR.position.x = LANE_WIDTH / 2;
    postR.name = 'finishPostR';
    this.scene.add(postR);
  }

  private buildSquad() {
    const geo = new THREE.CapsuleGeometry(0.18, 0.35, 4, 8);
    const mat = new THREE.MeshStandardMaterial({ color: 0x3d7dff, roughness: 0.45, metalness: 0.15 });
    this.squadMesh = new THREE.InstancedMesh(geo, mat, MAX_VISIBLE_UNITS);
    this.squadMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.squadMesh.frustumCulled = false;
    this.scene.add(this.squadMesh);
  }

  private buildProjectiles() {
    const geo = new THREE.SphereGeometry(0.12, 6, 6);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffd24a });
    this.projectileMesh = new THREE.InstancedMesh(geo, mat, 120);
    this.projectileMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.projectileMesh.frustumCulled = false;
    this.scene.add(this.projectileMesh);
  }

  setTheme(sky: number, ground: number) {
    this.themeSky = sky;
    this.scene.background = new THREE.Color(sky);
    if (this.scene.fog) (this.scene.fog as THREE.Fog).color.set(sky);
    this.trackMat.color.set(ground);
  }

  syncLevelLength(length: number) {
    for (const name of ['finishArch', 'finishPostL', 'finishPostR']) {
      const o = this.scene.getObjectByName(name);
      if (o) o.position.z = length;
    }
  }

  render(snap: SimSnapshot, dt: number) {
    this.setTheme(snap.level.theme.sky, snap.level.theme.ground);
    this.syncLevelLength(snap.level.length);

    // camera follow
    const target = new THREE.Vector3(snap.squad.x * 0.15, 9.5, snap.squad.z - 10);
    this.camera.position.lerp(target, 1 - Math.pow(0.001, dt));
    this.camera.lookAt(snap.squad.x * 0.2, 1.2, snap.squad.z + 12);

    this.drawSquad(snap);
    this.drawEntities(snap);
    this.drawProjectiles(snap);
    this.updateParticles(dt);
    this.handleEvents(snap);
    this.drawLabels(snap);

    this.renderer.render(this.scene, this.camera);
  }

  private drawSquad(snap: SimSnapshot) {
    const n = Math.min(MAX_VISIBLE_UNITS, snap.squad.unitCount);
    const r = snap.squad.radius;
    for (let i = 0; i < MAX_VISIBLE_UNITS; i++) {
      if (i >= n) {
        this.squadDummy.position.set(0, -10, 0);
        this.squadDummy.scale.set(0, 0, 0);
      } else {
        const a = (i / Math.max(1, n)) * Math.PI * 2;
        const rad = r * Math.sqrt((i + 0.5) / Math.max(1, n));
        const x = snap.squad.x + Math.cos(a) * rad;
        const z = snap.squad.z + Math.sin(a) * rad * 0.55;
        this.squadDummy.position.set(x, 0.55, z);
        this.squadDummy.scale.set(1, 1, 1);
        this.squadDummy.rotation.set(0, a, 0);
      }
      this.squadDummy.updateMatrix();
      this.squadMesh.setMatrixAt(i, this.squadDummy.matrix);
    }
    this.squadMesh.instanceMatrix.needsUpdate = true;
    this.squadMesh.count = n;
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
      const left = makeGatePanel(0x3d8bff, -LANE_WIDTH / 4);
      const right = makeGatePanel(0x3dcc7a, LANE_WIDTH / 4);
      g.add(left, right);
    } else if (e.kind === 'weapon') {
      const crate = new THREE.Mesh(
        new THREE.BoxGeometry(1.2, 1.0, 1.2),
        new THREE.MeshStandardMaterial({ color: 0xffd24a, metalness: 0.4, roughness: 0.4, emissive: 0x664400, emissiveIntensity: 0.25 }),
      );
      crate.position.y = 0.6;
      const pedestal = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 0.55, 0.35, 10),
        new THREE.MeshStandardMaterial({ color: 0x555555 }),
      );
      pedestal.position.y = 0.15;
      g.add(pedestal, crate);
      g.userData.spin = crate;
    } else if (e.kind === 'hazard') {
      const color =
        e.subtype === 'spikes' || e.subtype === 'saw'
          ? 0xaa3344
          : e.subtype === 'laser'
            ? 0xff2266
            : e.subtype === 'pit'
              ? 0x222222
              : 0x888899;
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(e.width, e.subtype === 'pit' ? 0.15 : 1.1, e.depth),
        new THREE.MeshStandardMaterial({ color, metalness: 0.3, roughness: 0.5 }),
      );
      mesh.position.y = e.subtype === 'pit' ? 0.05 : 0.55;
      g.add(mesh);
      g.userData.spin = e.subtype === 'saw' || e.subtype === 'spikes' ? mesh : null;
    } else if (e.kind === 'horde') {
      const mat = new THREE.MeshStandardMaterial({ color: 0xd64545, roughness: 0.55 });
      const cluster = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.16, 0.3, 3, 6), mat, 40);
      cluster.frustumCulled = false;
      g.add(cluster);
      g.userData.cluster = cluster;
    } else if (e.kind === 'boss') {
      const body = new THREE.Mesh(
        new THREE.CapsuleGeometry(e.size * 0.35, e.size * 0.7, 6, 10),
        new THREE.MeshStandardMaterial({ color: 0x8b1e2d, metalness: 0.2, roughness: 0.45, emissive: 0x330000, emissiveIntensity: 0.2 }),
      );
      body.position.y = e.size * 0.55;
      g.add(body);
      g.userData.body = body;
    }
    return g;
  }

  private updateEntityVisual(obj: THREE.Object3D, e: RuntimeEntity, snap: SimSnapshot) {
    if (e.kind === 'gate') {
      obj.position.set(0, 0, e.z);
      obj.visible = !e.triggered;
      const left = obj.children[0];
      const right = obj.children[1];
      if (left) left.scale.setScalar(1 + e.left.pulse * 0.18);
      if (right) right.scale.setScalar(1 + e.right.pulse * 0.18);
    } else if (e.kind === 'weapon') {
      obj.position.set(e.x, 0, e.z);
      obj.visible = e.alive;
      if (obj.userData.spin) obj.userData.spin.rotation.y += 0.03;
    } else if (e.kind === 'hazard') {
      obj.position.set(e.x, 0, e.z);
      obj.visible = true;
      if (obj.userData.spin) obj.userData.spin.rotation.y += 0.08;
      // flash if hit
      if (e.hit) obj.scale.setScalar(0.85);
    } else if (e.kind === 'horde') {
      obj.position.set(e.x, 0, e.z);
      obj.visible = e.alive;
      const cluster = obj.userData.cluster as THREE.InstancedMesh;
      const n = Math.min(40, e.count);
      const dummy = new THREE.Object3D();
      for (let i = 0; i < 40; i++) {
        if (i >= n) {
          dummy.scale.set(0, 0, 0);
          dummy.position.set(0, -5, 0);
        } else {
          const a = (i / Math.max(1, n)) * Math.PI * 2;
          const rad = 0.3 + Math.sqrt(i + 1) * 0.18;
          dummy.position.set(Math.cos(a) * rad, 0.45, Math.sin(a) * rad * 0.5);
          dummy.scale.set(1, 1, 1);
        }
        dummy.updateMatrix();
        cluster.setMatrixAt(i, dummy.matrix);
      }
      cluster.count = n;
      cluster.instanceMatrix.needsUpdate = true;
    } else if (e.kind === 'boss') {
      obj.position.set(e.x, 0, e.z);
      obj.visible = e.alive;
      if (obj.userData.body && snap.events.some((ev) => ev.type === 'boss_hit')) {
        (obj.userData.body.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.8;
      } else if (obj.userData.body) {
        (obj.userData.body.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.2;
      }
    }
  }

  private drawProjectiles(snap: SimSnapshot) {
    const list = snap.projectiles;
    for (let i = 0; i < 120; i++) {
      if (i >= list.length) {
        this.projDummy.scale.set(0, 0, 0);
        this.projDummy.position.set(0, -10, 0);
      } else {
        const p = list[i];
        this.projDummy.position.set(p.x, 1.1, p.z);
        this.projDummy.scale.setScalar(p.scale);
      }
      this.projDummy.updateMatrix();
      this.projectileMesh.setMatrixAt(i, this.projDummy.matrix);
    }
    this.projectileMesh.count = Math.min(120, list.length);
    this.projectileMesh.instanceMatrix.needsUpdate = true;
  }

  private handleEvents(snap: SimSnapshot) {
    for (const ev of snap.events) {
      if (ev.type === 'crate_break' || ev.type === 'horde_kill' || ev.type === 'boss_dead') {
        const x = Number(ev.payload?.x ?? snap.squad.x);
        const z = Number(ev.payload?.z ?? snap.squad.z + 4);
        this.burst(x, 1.2, z, ev.type === 'boss_dead' ? 0xffd24a : 0xff6644);
      }
    }
  }

  private burst(x: number, y: number, z: number, color: number) {
    for (let i = 0; i < 10; i++) {
      const m = new THREE.Mesh(
        new THREE.SphereGeometry(0.12, 4, 4),
        new THREE.MeshBasicMaterial({ color }),
      );
      m.position.set(x, y, z);
      m.userData.vx = (Math.random() - 0.5) * 4;
      m.userData.vz = (Math.random() - 0.5) * 4;
      this.scene.add(m);
      this.particles.push({ mesh: m, life: 0.45 + Math.random() * 0.25, vy: 2 + Math.random() * 2 });
    }
  }

  private updateParticles(dt: number) {
    for (const p of this.particles) {
      p.life -= dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.x += (p.mesh.userData.vx as number) * dt;
      p.mesh.position.z += (p.mesh.userData.vz as number) * dt;
      p.vy -= 6 * dt;
    }
    this.particles = this.particles.filter((p) => {
      if (p.life > 0) return true;
      this.scene.remove(p.mesh);
      return false;
    });
  }

  private drawLabels(snap: SimSnapshot) {
    // squad count
    this.placeLabel(this.squadLabel, snap.squad.x, 2.4, snap.squad.z, String(snap.squad.unitCount));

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
        this.placeLabel(lab, 0, 2.6, e.z, '');
      } else if (e.kind === 'weapon') {
        lab.style.display = e.alive ? 'block' : 'none';
        if (e.alive) {
          const hits = hitsRemaining(e.hp, snap.squad.unitCount, snap.squad.weaponId);
          lab.innerHTML = `<div class="hits">${hits}</div><div class="hits-sub">${hitsWord(hits)}</div>`;
          this.placeLabel(lab, e.x, 2.4, e.z, '');
        }
      } else if (e.kind === 'horde') {
        lab.style.display = e.alive ? 'block' : 'none';
        if (e.alive) {
          const hits = hitsRemaining(e.totalHp, snap.squad.unitCount, snap.squad.weaponId);
          lab.innerHTML = `<div class="hits">${e.count}</div><div class="hits-sub">${hits} ${hitsWord(hits)}</div>`;
          this.placeLabel(lab, e.x, 2.4, e.z, '');
        }
      } else if (e.kind === 'boss') {
        lab.style.display = e.alive ? 'block' : 'none';
        if (e.alive) {
          const pct = Math.max(0, e.hp / e.maxHp);
          const hits = hitsRemaining(e.hp, snap.squad.unitCount, snap.squad.weaponId);
          lab.innerHTML = `<div class="boss-name">${e.mini ? 'MINI · ' : ''}${e.name}</div><div class="boss-bar"><i style="width:${pct * 100}%"></i></div><div class="hits">${hits} ${hitsWord(hits)}</div>`;
          this.placeLabel(lab, e.x, e.size + 1.5, e.z, '');
        }
      } else {
        lab.style.display = 'none';
      }
    }

    // floating combat text
    // reuse squad overlay children marked float
    const existing = this.overlay.querySelectorAll('.float-text');
    existing.forEach((n) => n.remove());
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

function makeGatePanel(color: number, x: number) {
  const m = new THREE.Mesh(
    new THREE.BoxGeometry(LANE_WIDTH / 2 - 0.15, 2.2, 0.25),
    new THREE.MeshStandardMaterial({
      color,
      transparent: true,
      opacity: 0.55,
      emissive: color,
      emissiveIntensity: 0.2,
    }),
  );
  m.position.set(x, 1.2, 0);
  return m;
}

function hitsWord(n: number): string {
  if (n === 1) return 'zásah';
  if (n >= 2 && n <= 4) return 'zásahy';
  return 'zásahů';
}

function fmtGate(side: RuntimeGateSide | { op: string; value: number }): string {
  const v =
    side.op === 'multiply'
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
      return `÷${v}`;
    default:
      return '?';
  }
}

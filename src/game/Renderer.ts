import * as THREE from 'three';
import { LANE_WIDTH, MAX_VISIBLE_UNITS } from './config';
import { formationSlot, visibleCount } from './Formation';
import { hitsRemaining } from './Weapons';
import type { SimSnapshot, RuntimeEntity, RuntimeGateSide } from './Simulation';

const MAX_ZOMBIES = 360;
const MAX_BULLETS = 200;

type PartMeshes = {
  body: THREE.InstancedMesh;
  head: THREE.InstancedMesh;
  gun: THREE.InstancedMesh;
  legL: THREE.InstancedMesh;
  legR: THREE.InstancedMesh;
};

export class Renderer {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  private root: HTMLElement;

  private trackMat!: THREE.MeshStandardMaterial;
  private sun!: THREE.DirectionalLight;

  private soldier!: PartMeshes;
  private zombie!: PartMeshes;
  private dummy = new THREE.Object3D();
  private squadLabel!: HTMLDivElement;

  private entityGroup = new THREE.Group();
  private entityVisuals = new Map<number, THREE.Object3D>();
  private labelEls = new Map<number, HTMLDivElement>();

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

    this.camera = new THREE.PerspectiveCamera(52, root.clientWidth / root.clientHeight, 0.1, 220);
    this.camera.position.set(0, 10, -9);

    this.scene.fog = new THREE.Fog(this.themeSky, 32, 95);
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
    // Bridge deck with plank stripes
    this.trackMat = new THREE.MeshStandardMaterial({
      color: 0x6b8f4e,
      roughness: 0.92,
      metalness: 0.04,
    });
    const track = new THREE.Mesh(new THREE.BoxGeometry(LANE_WIDTH, 0.35, 500), this.trackMat);
    track.position.set(0, -0.18, 120);
    track.receiveShadow = true;
    this.scene.add(track);

    const plankMat = new THREE.MeshStandardMaterial({ color: 0x5a7a42, roughness: 0.95 });
    for (let i = 0; i < 60; i++) {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(LANE_WIDTH - 0.4, 0.04, 0.55), plankMat);
      plank.position.set(0, 0.02, i * 8);
      plank.receiveShadow = true;
      this.scene.add(plank);
    }

    // Side walls / rails
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x8a7a65, roughness: 0.85, metalness: 0.1 });
    const railMat = new THREE.MeshStandardMaterial({ color: 0xc4b89a, metalness: 0.35, roughness: 0.45 });
    for (const side of [-1, 1]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.4, 500), wallMat);
      wall.position.set(side * (LANE_WIDTH / 2 + 0.35), 0.5, 120);
      wall.castShadow = true;
      wall.receiveShadow = true;
      this.scene.add(wall);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 500), railMat);
      rail.position.set(side * (LANE_WIDTH / 2 + 0.12), 1.15, 120);
      this.scene.add(rail);
    }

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

  private buildCharacterSet(
    bodyColor: number,
    skinColor: number,
    accent: number,
    withGun: boolean,
  ): PartMeshes {
    const mk = (geo: THREE.BufferGeometry, color: number, n: number, metal = 0.1) => {
      const mat = new THREE.MeshStandardMaterial({
        color,
        roughness: 0.55,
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
      body: mk(new THREE.CapsuleGeometry(0.16, 0.28, 3, 6), bodyColor, n),
      head: mk(new THREE.SphereGeometry(0.13, 6, 6), skinColor, n),
      gun: mk(
        new THREE.BoxGeometry(withGun ? 0.08 : 0.05, 0.08, withGun ? 0.42 : 0.2),
        withGun ? 0x333340 : accent,
        n,
        0.4,
      ),
      legL: mk(new THREE.CapsuleGeometry(0.06, 0.18, 2, 4), accent, n),
      legR: mk(new THREE.CapsuleGeometry(0.06, 0.18, 2, 4), accent, n),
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
    this.animT = snap.time;
    this.setTheme(snap.level.theme.sky, snap.level.theme.ground);
    this.syncLevelLength(snap.level.length);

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

  private drawSoldiers(snap: SimSnapshot) {
    const n = visibleCount(snap.squad.unitCount);
    const r = snap.squad.radius;
    const run = snap.phase === 'playing' && !snap.squad.blocked;
    for (let i = 0; i < MAX_VISIBLE_UNITS; i++) {
      if (i >= n) {
        this.hidePart(this.soldier.body, i);
        this.hidePart(this.soldier.head, i);
        this.hidePart(this.soldier.gun, i);
        this.hidePart(this.soldier.legL, i);
        this.hidePart(this.soldier.legR, i);
        continue;
      }
      const slot = formationSlot(i, n, snap.squad.x, snap.squad.z, r, this.animT);
      const phase = slot.phase * Math.PI * 2;
      // Per-soldier cadence so the pack doesn't march/fire in lockstep
      const cadence = 8.5 + slot.phase * 4.5;
      const swing = run
        ? Math.sin(this.animT * cadence + phase) * 0.55
        : Math.sin(this.animT * 2 + phase) * 0.08;
      const bob = run ? Math.abs(Math.sin(this.animT * cadence + phase)) * 0.07 : 0;
      const yaw = (slot.phase - 0.5) * 0.35;
      const x = slot.x;
      const z = slot.z;
      const y = 0.42 + bob;
      this.setPart(this.soldier.body, i, x, y, z, 0.08, yaw, 0);
      this.setPart(this.soldier.head, i, x, y + 0.38, z, 0, yaw, 0);
      // Each gun aims a bit differently — individual shooters, not drill formation
      const gunYaw = yaw + Math.sin(this.animT * 2.2 + phase) * 0.12;
      const gunPitch = 0.05 + Math.sin(this.animT * cadence * 0.5 + phase) * 0.08;
      this.setPart(
        this.soldier.gun,
        i,
        x + 0.16 + Math.sin(yaw) * 0.05,
        y + 0.12,
        z + 0.26,
        gunPitch,
        gunYaw,
        swing * 0.12,
      );
      this.setPart(this.soldier.legL, i, x - 0.07, 0.18, z, swing, yaw * 0.3, 0);
      this.setPart(this.soldier.legR, i, x + 0.07, 0.18, z, -swing, yaw * 0.3, 0);
    }
    for (const m of Object.values(this.soldier)) {
      m.count = n;
      m.instanceMatrix.needsUpdate = true;
    }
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
        this.hidePart(this.zombie.body, i);
        this.hidePart(this.zombie.head, i);
        this.hidePart(this.zombie.gun, i);
        this.hidePart(this.zombie.legL, i);
        this.hidePart(this.zombie.legR, i);
        continue;
      }
      const z = list[i];
      const scale = z.type === 'tank' ? 1.35 : z.type === 'runner' ? 0.85 : 1;
      const speed = z.type === 'runner' ? 14 : 7;
      const swing = Math.sin(this.animT * speed + z.phase * 6) * 0.7;
      const bob = Math.abs(Math.sin(this.animT * speed + z.phase * 6)) * 0.05;
      const y = 0.4 * scale + bob;
      this.setPart(this.zombie.body, i, z.x, y, z.z, 0.15, Math.PI, 0, scale, scale, scale);
      this.setPart(this.zombie.head, i, z.x, y + 0.36 * scale, z.z, 0.2, Math.PI, 0, scale, scale, scale);
      this.setPart(this.zombie.gun, i, z.x + 0.15 * scale, y + 0.05, z.z - 0.15, 0.4, 0, 0, scale, scale, scale); // arms out
      this.setPart(this.zombie.legL, i, z.x - 0.08 * scale, 0.16 * scale, z.z, swing, 0, 0, scale, scale, scale);
      this.setPart(this.zombie.legR, i, z.x + 0.08 * scale, 0.16 * scale, z.z, -swing, 0, 0, scale, scale, scale);
    }
    for (const m of Object.values(this.zombie)) {
      m.count = list.length;
      m.instanceMatrix.needsUpdate = true;
    }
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
      if (obj.userData.body && snap.events.some((ev) => ev.type === 'boss_hit')) {
        (obj.userData.body.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.9;
      } else if (obj.userData.body) {
        (obj.userData.body.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.25;
      }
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
      if (ev.type === 'gate_shot') {
        // Screen-left = world +X
        const side = ev.payload?.side === 'left' ? 2 : -2;
        const z = snap.entities.find((e) => e.kind === 'gate' && e.id === ev.payload?.gateId)?.z ?? snap.squad.z + 10;
        this.burst(side, 1.8, z as number, 0xfff0a0, 4);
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
          const hits = hitsRemaining(e.hp, snap.squad.unitCount, snap.squad.weaponId);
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

function makeBossMonster(size: number, mini: boolean): THREE.Group {
  const s = size;
  const g = new THREE.Group();
  const hide = std(0x3a0c14, { roughness: 0.55, metalness: 0.15, emissive: 0x220008, emissiveIntensity: 0.22 });
  const bone = std(0xc8b48a, { roughness: 0.4, metalness: 0.1 });
  const claw = std(0x1a1a1c, { metalness: 0.45, roughness: 0.3 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(s * 0.42, 10, 8), hide);
  body.scale.set(1.15, 0.85, 1.25);
  body.position.y = s * 0.55;
  body.castShadow = true;
  const belly = new THREE.Mesh(new THREE.SphereGeometry(s * 0.28, 8, 6), std(0x5a1420, { roughness: 0.7 }));
  belly.position.set(0, s * 0.42, s * 0.12);
  const head = new THREE.Mesh(new THREE.SphereGeometry(s * 0.28, 8, 8), hide);
  head.position.set(0, s * 1.05, s * 0.18);
  head.scale.set(1.1, 0.85, 1.25);
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(s * 0.38, s * 0.12, s * 0.32), hide);
  jaw.position.set(0, s * 0.88, s * 0.32);
  const hornL = new THREE.Mesh(new THREE.ConeGeometry(s * 0.08, s * 0.45, 5), bone);
  hornL.position.set(-s * 0.18, s * 1.28, s * 0.05);
  hornL.rotation.z = 0.45;
  const hornR = hornL.clone();
  hornR.position.x *= -1;
  hornR.rotation.z *= -1;
  const eyeMat = new THREE.MeshBasicMaterial({ color: mini ? 0xffaa33 : 0xff2244 });
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(s * 0.07, 6, 6), eyeMat);
  eyeL.position.set(-s * 0.1, s * 1.08, s * 0.4);
  const eyeR = eyeL.clone();
  eyeR.position.x *= -1;
  const armGeo = new THREE.CapsuleGeometry(s * 0.08, s * 0.55, 3, 5);
  const armL = new THREE.Mesh(armGeo, hide);
  armL.position.set(-s * 0.48, s * 0.55, s * 0.05);
  armL.rotation.z = 0.7;
  const armR = armL.clone();
  armR.position.x *= -1;
  armR.rotation.z *= -1;
  const clawL = new THREE.Mesh(new THREE.ConeGeometry(s * 0.07, s * 0.28, 4), claw);
  clawL.position.set(-s * 0.72, s * 0.22, s * 0.22);
  clawL.rotation.x = Math.PI / 2;
  const clawR = clawL.clone();
  clawR.position.x *= -1;
  const legL = new THREE.Mesh(new THREE.CapsuleGeometry(s * 0.09, s * 0.4, 3, 5), hide);
  legL.position.set(-s * 0.18, s * 0.22, 0);
  const legR = legL.clone();
  legR.position.x *= -1;
  g.add(body, belly, head, jaw, hornL, hornR, eyeL, eyeR, armL, armR, clawL, clawR, legL, legR);
  if (!mini) {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(s * 0.1, s * 0.4, 4), bone);
    spike.position.set(0, s * 0.95, -s * 0.25);
    spike.rotation.x = -0.8;
    g.add(spike);
  }
  g.userData.body = body;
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
      return `÷${(Math.round(side.value * 10) / 10).toString()}`;
    default:
      return '?';
  }
}

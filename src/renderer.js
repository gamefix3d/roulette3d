import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { WHEEL_ORDER, colorOf } from './roulette-engine.js';

const WHEEL_X = -2.85;
const LAYOUT_X = 1.95;
const LAYOUT_Z = 0;
const LAYOUT_W = 6.4;
const LAYOUT_D = 3.8;

// Layout grid geometry in local UV space (0..1)
// Left: 0 (0.04..0.115), Numbers: 12 cols (0.115..0.845), 2:1 cols: (0.845..0.93)
// Rows (z): 3 number rows (0.10..0.60), Dozens (0.60..0.76), Even-money (0.76..0.92)
const X0 = 0.04;
const X_NUM_START = 0.12;
const COL_W = 0.061;
const X_COL_END = X_NUM_START + 12 * COL_W; // 0.852
const X_2TO1_END = 0.94;

const Y_TOP = 0.10;
const ROW_H = 0.165;
const Y_NUM_END = Y_TOP + 3 * ROW_H; // 0.595
const Y_DOZ_END = 0.755;
const Y_OUT_END = 0.915;

function uvToWorld(u, v) {
  return {
    x: LAYOUT_X + (u - 0.5) * LAYOUT_W,
    z: LAYOUT_Z + (v - 0.5) * LAYOUT_D,
  };
}

export function getBetPosition(bet) {
  if (bet.pos) return bet.pos;
  if (bet.type === 'straight') {
    if (bet.value === 0) return uvToWorld((X0 + X_NUM_START) / 2, (Y_TOP + Y_NUM_END) / 2);
    const col = Math.floor((bet.value - 1) / 3);
    const rowFromBot = (bet.value - 1) % 3;
    const rowFromTop = 2 - rowFromBot;
    return uvToWorld(X_NUM_START + (col + 0.5) * COL_W, Y_TOP + (rowFromTop + 0.5) * ROW_H);
  }
  if (bet.type === 'col3') return uvToWorld((X_COL_END + X_2TO1_END) / 2, Y_TOP + 0.5 * ROW_H);
  if (bet.type === 'col2') return uvToWorld((X_COL_END + X_2TO1_END) / 2, Y_TOP + 1.5 * ROW_H);
  if (bet.type === 'col1') return uvToWorld((X_COL_END + X_2TO1_END) / 2, Y_TOP + 2.5 * ROW_H);
  if (bet.type === 'dozen1') return uvToWorld(X_NUM_START + 2 * COL_W, (Y_NUM_END + Y_DOZ_END) / 2);
  if (bet.type === 'dozen2') return uvToWorld(X_NUM_START + 6 * COL_W, (Y_NUM_END + Y_DOZ_END) / 2);
  if (bet.type === 'dozen3') return uvToWorld(X_NUM_START + 10 * COL_W, (Y_NUM_END + Y_DOZ_END) / 2);

  const outMap = { low: 1, even: 3, red: 5, black: 7, odd: 9, high: 11 };
  if (outMap[bet.type] !== undefined) {
    return uvToWorld(X_NUM_START + outMap[bet.type] * COL_W, (Y_DOZ_END + Y_OUT_END) / 2);
  }
  return uvToWorld(0.5, 0.5);
}

function resolveHitFromUV(u, v) {
  // Check 0
  if (u >= X0 && u < X_NUM_START && v >= Y_TOP && v <= Y_NUM_END) {
    return { type: 'straight', value: 0, pos: uvToWorld((X0 + X_NUM_START) / 2, (Y_TOP + Y_NUM_END) / 2) };
  }
  // Check 2:1 columns
  if (u >= X_COL_END && u <= X_2TO1_END && v >= Y_TOP && v <= Y_NUM_END) {
    const r = Math.min(2, Math.max(0, Math.floor((v - Y_TOP) / ROW_H)));
    const type = r === 0 ? 'col3' : r === 1 ? 'col2' : 'col1';
    return { type, value: null, pos: uvToWorld((X_COL_END + X_2TO1_END) / 2, Y_TOP + (r + 0.5) * ROW_H) };
  }
  // Check number grid (with split & corner detection!)
  if (u >= X_NUM_START && u < X_COL_END && v >= Y_TOP && v <= Y_NUM_END) {
    const colF = (u - X_NUM_START) / COL_W;
    const rowF = (v - Y_TOP) / ROW_H;
    const col = Math.min(11, Math.max(0, Math.floor(colF)));
    const row = Math.min(2, Math.max(0, Math.floor(rowF)));
    const fx = colF - col;
    const fy = rowF - row;

    const numAt = (c, r) => c * 3 + (3 - r);
    const edgeTol = 0.22;

    const nearLeft = fx < edgeTol && col > 0;
    const nearRight = fx > 1 - edgeTol && col < 11;
    const nearTop = fy < edgeTol && row > 0;
    const nearBot = fy > 1 - edgeTol && row < 2;

    // Corner (4 numbers)
    if ((nearLeft || nearRight) && (nearTop || nearBot)) {
      const c0 = nearLeft ? col - 1 : col;
      const r0 = nearTop ? row - 1 : row;
      const nums = [numAt(c0, r0), numAt(c0 + 1, r0), numAt(c0, r0 + 1), numAt(c0 + 1, r0 + 1)];
      return {
        type: 'corner',
        value: nums,
        pos: uvToWorld(X_NUM_START + (c0 + 1) * COL_W, Y_TOP + (r0 + 1) * ROW_H),
      };
    }
    // Horizontal split (across columns)
    if (nearLeft || nearRight) {
      const c0 = nearLeft ? col - 1 : col;
      const nums = [numAt(c0, row), numAt(c0 + 1, row)];
      return {
        type: 'split',
        value: nums,
        pos: uvToWorld(X_NUM_START + (c0 + 1) * COL_W, Y_TOP + (row + 0.5) * ROW_H),
      };
    }
    // Vertical split (within same column)
    if (nearTop || nearBot) {
      const r0 = nearTop ? row - 1 : row;
      const nums = [numAt(col, r0), numAt(col, r0 + 1)];
      return {
        type: 'split',
        value: nums,
        pos: uvToWorld(X_NUM_START + (col + 0.5) * COL_W, Y_TOP + (r0 + 1) * ROW_H),
      };
    }

    const n = numAt(col, row);
    return {
      type: 'straight',
      value: n,
      pos: uvToWorld(X_NUM_START + (col + 0.5) * COL_W, Y_TOP + (row + 0.5) * ROW_H),
    };
  }
  // Dozens
  if (u >= X_NUM_START && u < X_COL_END && v > Y_NUM_END && v <= Y_DOZ_END) {
    const d = Math.min(2, Math.floor((u - X_NUM_START) / (4 * COL_W)));
    const type = d === 0 ? 'dozen1' : d === 1 ? 'dozen2' : 'dozen3';
    return { type, value: null, pos: uvToWorld(X_NUM_START + (d * 4 + 2) * COL_W, (Y_NUM_END + Y_DOZ_END) / 2) };
  }
  // Even-money
  if (u >= X_NUM_START && u < X_COL_END && v > Y_DOZ_END && v <= Y_OUT_END) {
    const idx = Math.min(5, Math.floor((u - X_NUM_START) / (2 * COL_W)));
    const types = ['low', 'even', 'red', 'black', 'odd', 'high'];
    return { type: types[idx], value: null, pos: uvToWorld(X_NUM_START + (idx * 2 + 1) * COL_W, (Y_DOZ_END + Y_OUT_END) / 2) };
  }
  return null;
}

function makeWheelTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  const cx = 512;
  const cy = 512;
  const slice = (Math.PI * 2) / 37;

  WHEEL_ORDER.forEach((num, idx) => {
    const a0 = idx * slice - Math.PI / 2 - slice / 2;
    const a1 = a0 + slice;
    const col = colorOf(num);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, 480, a0, a1);
    ctx.closePath();
    ctx.fillStyle = col === 'green' ? '#16a34a' : col === 'red' ? '#dc2626' : '#18181b';
    ctx.fill();
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Inner pocket ring divider
    ctx.beginPath();
    ctx.arc(cx, cy, 345, a0, a1);
    ctx.strokeStyle = 'rgba(251,191,36,0.75)';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a0 + slice / 2);
    ctx.fillStyle = '#fafaf9';
    ctx.font = '800 30px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(num), 415, 0);
    ctx.restore();
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeLayoutTexture(feltHex = '#0b533c') {
  const W = 1280;
  const H = 760;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');

  ctx.fillStyle = feltHex;
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 3;

  // 0 cell
  const x0 = X0 * W;
  const xNumStart = X_NUM_START * W;
  const colW = COL_W * W;
  const yTop = Y_TOP * H;
  const rowH = ROW_H * H;
  const yNumEnd = Y_NUM_END * H;
  const yDozEnd = Y_DOZ_END * H;
  const yOutEnd = Y_OUT_END * H;

  ctx.fillStyle = '#15803d';
  ctx.fillRect(x0, yTop, xNumStart - x0, yNumEnd - yTop);
  ctx.strokeRect(x0, yTop, xNumStart - x0, yNumEnd - yTop);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 36px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('0', (x0 + xNumStart) / 2, (yTop + yNumEnd) / 2);

  // 3x12 numbers
  for (let col = 0; col < 12; col++) {
    for (let row = 0; row < 3; row++) {
      const n = col * 3 + (3 - row);
      const x = xNumStart + col * colW;
      const y = yTop + row * rowH;
      const isRed = colorOf(n) === 'red';
      ctx.fillStyle = isRed ? '#b91c1c' : '#18181b';
      ctx.fillRect(x, y, colW, rowH);
      ctx.strokeRect(x, y, colW, rowH);

      ctx.fillStyle = '#fafaf9';
      ctx.font = '800 28px Inter, sans-serif';
      ctx.fillText(String(n), x + colW / 2, y + rowH / 2);
    }
  }

  // 2:1 column boxes
  const xColEnd = X_COL_END * W;
  const x2to1End = X_2TO1_END * W;
  for (let row = 0; row < 3; row++) {
    const y = yTop + row * rowH;
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(xColEnd, y, x2to1End - xColEnd, rowH);
    ctx.strokeRect(xColEnd, y, x2to1End - xColEnd, rowH);
    ctx.fillStyle = '#fef08a';
    ctx.font = '700 24px Inter, sans-serif';
    ctx.fillText('2:1', (xColEnd + x2to1End) / 2, y + rowH / 2);
  }

  // Dozens
  const dozLabels = ['1st 12', '2nd 12', '3rd 12'];
  for (let d = 0; d < 3; d++) {
    const x = xNumStart + d * 4 * colW;
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(x, yNumEnd, 4 * colW, yDozEnd - yNumEnd);
    ctx.strokeRect(x, yNumEnd, 4 * colW, yDozEnd - yNumEnd);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 26px Inter, sans-serif';
    ctx.fillText(dozLabels[d], x + 2 * colW, (yNumEnd + yDozEnd) / 2);
  }

  // Even-money
  const outLabels = ['1–18', 'EVEN', 'RED', 'BLACK', 'ODD', '19–36'];
  for (let i = 0; i < 6; i++) {
    const x = xNumStart + i * 2 * colW;
    ctx.fillStyle = i === 2 ? '#b91c1c' : i === 3 ? '#18181b' : 'rgba(0,0,0,0.18)';
    ctx.fillRect(x, yDozEnd, 2 * colW, yOutEnd - yDozEnd);
    ctx.strokeRect(x, yDozEnd, 2 * colW, yOutEnd - yDozEnd);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 24px Inter, sans-serif';
    ctx.fillText(outLabels[i], x + colW, (yDozEnd + yOutEnd) / 2);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class RouletteRenderer {
  constructor(canvas, onTableClick = null) {
    this.canvas = canvas;
    this.onTableClick = onTableClick;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
    this.camera.position.set(0.2, 8.2, 6.2);

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.enablePan = false;
    this.controls.minDistance = 4.5;
    this.controls.maxDistance = 15;
    this.controls.maxPolarAngle = Math.PI / 2.25;

    this.scene.add(new THREE.HemisphereLight(0xfef3c7, 0x0f172a, 0.9));
    const key = new THREE.DirectionalLight(0xfffbeb, 1.85);
    key.position.set(4, 11, 6);
    key.castShadow = true;
    this.scene.add(key);

    this.animations = [];
    this.chipGroup = new THREE.Group();
    this.scene.add(this.chipGroup);

    this._buildScene();
    this._setupClicking();
    this.resize();
  }

  _buildScene() {
    this.feltMat = new THREE.MeshStandardMaterial({ color: 0x0b533c, roughness: 0.85 });
    this.woodMat = new THREE.MeshStandardMaterial({ color: 0x3b1f14, roughness: 0.4 });
    this.trimMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.25, metalness: 0.78 });

    // Main casino table rail + felt
    const rail = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.36, 5.8), this.woodMat);
    rail.position.y = -0.22;
    rail.receiveShadow = true;
    this.scene.add(rail);

    const table = new THREE.Mesh(new THREE.BoxGeometry(11.1, 0.14, 5.3), this.feltMat);
    table.position.y = -0.05;
    table.receiveShadow = true;
    this.scene.add(table);

    // Betting Layout Cloth on the right
    this.layoutMat = new THREE.MeshStandardMaterial({ map: makeLayoutTexture('#0b533c'), roughness: 0.75 });
    this.layoutMesh = new THREE.Mesh(new THREE.PlaneGeometry(LAYOUT_W, LAYOUT_D), this.layoutMat);
    this.layoutMesh.rotation.x = -Math.PI / 2;
    this.layoutMesh.position.set(LAYOUT_X, 0.025, LAYOUT_Z);
    this.layoutMesh.receiveShadow = true;
    this.scene.add(this.layoutMesh);

    // Winning Dolly marker
    this.dollyMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.14, 0.34, 20),
      new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.2, metalness: 0.85 })
    );
    this.dollyMesh.visible = false;
    this.dollyMesh.castShadow = true;
    this.scene.add(this.dollyMesh);

    // Roulette Wheel on the left
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(2.25, 2.38, 0.38, 48), this.woodMat);
    bowl.position.set(WHEEL_X, 0.12, 0);
    bowl.receiveShadow = true;
    bowl.castShadow = true;
    this.scene.add(bowl);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.09, 14, 48), this.trimMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(WHEEL_X, 0.31, 0);
    this.scene.add(rim);

    // 8 diamond brass deflectors on outer ball track
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI * 2) / 8;
      const def = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), this.trimMat);
      def.scale.set(1.3, 0.5, 0.8);
      def.position.set(WHEEL_X + Math.cos(a) * 1.98, 0.29, Math.sin(a) * 1.98);
      def.rotation.y = -a;
      this.scene.add(def);
    }

    // Spinning rotor disc
    this.wheelGroup = new THREE.Group();
    this.wheelGroup.position.set(WHEEL_X, 0, 0);
    const rotorMat = new THREE.MeshStandardMaterial({ map: makeWheelTexture(), roughness: 0.35, metalness: 0.15 });
    const rotor = new THREE.Mesh(new THREE.CylinderGeometry(1.82, 1.82, 0.1, 48), rotorMat);
    rotor.position.y = 0.27;
    rotor.receiveShadow = true;
    this.wheelGroup.add(rotor);

    // Brass center turret + 4 spokes
    const turret = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.48, 24), this.trimMat);
    turret.position.y = 0.52;
    turret.castShadow = true;
    this.wheelGroup.add(turret);

    for (let s = 0; s < 2; s++) {
      const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 10), this.trimMat);
      spoke.rotation.z = Math.PI / 2;
      spoke.rotation.y = (s * Math.PI) / 2;
      spoke.position.y = 0.46;
      this.wheelGroup.add(spoke);
    }
    this.scene.add(this.wheelGroup);

    // Ivory ball
    const ballMat = new THREE.MeshStandardMaterial({ color: 0xfafaf9, roughness: 0.1, metalness: 0.08 });
    this.ballMesh = new THREE.Mesh(new THREE.SphereGeometry(0.095, 20, 16), ballMat);
    this.ballMesh.castShadow = true;
    this.ballMesh.position.set(WHEEL_X + 1.5, 0.38, 0);
    this.scene.add(this.ballMesh);
  }

  _setupClicking() {
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downPos = null;

    this.canvas.addEventListener('pointerdown', (e) => {
      downPos = { x: e.clientX, y: e.clientY };
    });

    this.canvas.addEventListener('pointerup', (e) => {
      if (!downPos || !this.onTableClick) return;
      const dist = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
      downPos = null;
      if (dist > 6) return; // was an orbit drag

      const rect = this.canvas.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, this.camera);
      const hits = raycaster.intersectObject(this.layoutMesh);
      if (hits.length > 0 && hits[0].uv) {
        const uv = hits[0].uv;
        // PlaneGeometry UV y is 0 at bottom, 1 at top -> flip v for canvas top-down coords
        const bet = resolveHitFromUV(uv.x, 1 - uv.y);
        if (bet) this.onTableClick(bet);
      }
    });
  }

  syncBets(bets) {
    while (this.chipGroup.children.length > 0) {
      this.chipGroup.remove(this.chipGroup.children[0]);
    }
    for (const bet of bets) {
      const pos = getBetPosition(bet);
      const stackCount = Math.min(6, Math.max(1, Math.ceil(bet.amount / 25)));
      const chipColor =
        bet.amount >= 100 ? 0x18181b :
        bet.amount >= 25 ? 0x10b981 :
        bet.amount >= 10 ? 0x3b82f6 : 0xef4444;

      for (let i = 0; i < stackCount; i++) {
        const chip = new THREE.Mesh(
          new THREE.CylinderGeometry(0.14, 0.14, 0.045, 20),
          new THREE.MeshStandardMaterial({ color: chipColor, roughness: 0.3, metalness: 0.2 })
        );
        chip.position.set(pos.x, 0.05 + i * 0.048, pos.z);
        chip.castShadow = true;
        this.chipGroup.add(chip);
      }
    }
  }

  showDolly(winningNumber) {
    const pos = getBetPosition({ type: 'straight', value: winningNumber });
    this.dollyMesh.position.set(pos.x, 0.2, pos.z);
    this.dollyMesh.visible = true;
  }

  setTableTheme(theme) {
    if (!theme) return;
    this.feltMat.color.setHex(theme.felt);
    this.woodMat.color.setHex(theme.wood);
    this.trimMat.color.setHex(theme.trim);
    const feltHex = '#' + theme.felt.toString(16).padStart(6, '0');
    this.layoutMat.map = makeLayoutTexture(feltHex);
    this.layoutMat.needsUpdate = true;
  }

  spinTo(winningNumber, onBall = null) {
    this.dollyMesh.visible = false;
    return new Promise((resolve) => {
      let ballHops = 0;
      const idx = WHEEL_ORDER.indexOf(winningNumber);
      const slice = (Math.PI * 2) / 37;
      const startWheel = this.wheelGroup.rotation.y;
      const endWheel = startWheel + Math.PI * 6;
      const targetAngle = idx * slice + endWheel;
      const startBallAngle = Math.atan2(this.ballMesh.position.z, this.ballMesh.position.x - WHEEL_X);
      const endBallAngle = targetAngle - Math.PI * 10;

      const startTime = performance.now();
      const duration = 2600;

      this.animations.push({
        update: (now) => {
          const t = Math.min(1, (now - startTime) / duration);
          const ease = 1 - Math.pow(1 - t, 3);

          this.wheelGroup.rotation.y = startWheel + (endWheel - startWheel) * ease;
          const bAngle = startBallAngle + (endBallAngle - startBallAngle) * ease;
          const radius = 1.94 - 0.56 * ease;
          // the ball drops into the pocket after the third hop (t = 0.825 and 1.0)
          const hops = t >= 1 ? 2 : t >= 0.825 ? 1 : 0;
          while (ballHops < hops) { ballHops++; if (onBall) onBall(ballHops); }
          const drop = t > 0.65 ? Math.abs(Math.sin(((t - 0.65) / 0.35) * Math.PI * 2)) * 0.1 * (1 - t) : 0;
          this.ballMesh.position.set(
            WHEEL_X + Math.cos(bAngle) * radius,
            0.39 + drop,
            Math.sin(bAngle) * radius
          );

          if (t >= 1) {
            this.showDolly(winningNumber);
            resolve();
            return true;
          }
          return false;
        },
      });
    });
  }

  resize() {
    const p = this.canvas.parentElement;
    if (!p || !p.clientWidth || !p.clientHeight) return;
    this.camera.aspect = p.clientWidth / p.clientHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(p.clientWidth, p.clientHeight, false);
  }

  renderLoop() {
    const tick = (now) => {
      requestAnimationFrame(tick);
      for (let i = this.animations.length - 1; i >= 0; i--) {
        if (this.animations[i].update(now)) this.animations.splice(i, 1);
      }
      this.controls.update();
      this.renderer.render(this.scene, this.camera);
    };
    requestAnimationFrame(tick);
  }
}

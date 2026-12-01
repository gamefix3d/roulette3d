import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { WHEEL_ORDER, colorOf } from './roulette-engine.js';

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

export class RouletteRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
    this.camera.position.set(0, 7.6, 5.4);

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.enablePan = false;
    this.controls.minDistance = 4.5;
    this.controls.maxDistance = 14;
    this.controls.maxPolarAngle = Math.PI / 2.25;

    this.scene.add(new THREE.HemisphereLight(0xfef3c7, 0x0f172a, 0.85));
    const key = new THREE.DirectionalLight(0xfffbeb, 1.85);
    key.position.set(4, 10, 6);
    key.castShadow = true;
    this.scene.add(key);

    this.animations = [];
    this._buildScene();
    this.resize();
  }

  _buildScene() {
    this.feltMat = new THREE.MeshStandardMaterial({ color: 0x0b533c, roughness: 0.85 });
    this.woodMat = new THREE.MeshStandardMaterial({ color: 0x3b1f14, roughness: 0.4 });
    this.trimMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.25, metalness: 0.78 });

    const table = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.24, 6.8), this.feltMat);
    table.position.y = -0.14;
    table.receiveShadow = true;
    this.scene.add(table);

    // Outer wooden bowl
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(2.65, 2.75, 0.36, 48), this.woodMat);
    bowl.position.y = 0.08;
    bowl.receiveShadow = true;
    this.scene.add(bowl);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(2.58, 0.1, 14, 48), this.trimMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.26;
    this.scene.add(rim);

    // Spinning rotor disc
    this.wheelGroup = new THREE.Group();
    const rotorMat = new THREE.MeshStandardMaterial({ map: makeWheelTexture(), roughness: 0.35, metalness: 0.15 });
    const rotor = new THREE.Mesh(new THREE.CylinderGeometry(2.25, 2.25, 0.1, 48), rotorMat);
    rotor.position.y = 0.23;
    rotor.receiveShadow = true;
    this.wheelGroup.add(rotor);

    // Brass center turret
    const turret = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.55, 24), this.trimMat);
    turret.position.y = 0.52;
    turret.castShadow = true;
    this.wheelGroup.add(turret);
    this.scene.add(this.wheelGroup);

    // Ivory ball
    const ballMat = new THREE.MeshStandardMaterial({ color: 0xfafaf9, roughness: 0.12, metalness: 0.1 });
    this.ballMesh = new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 16), ballMat);
    this.ballMesh.castShadow = true;
    this.ballMesh.position.set(1.85, 0.38, 0);
    this.scene.add(this.ballMesh);
  }

  setTableTheme(theme) {
    if (!theme) return;
    this.feltMat.color.setHex(theme.felt);
    this.woodMat.color.setHex(theme.wood);
    this.trimMat.color.setHex(theme.trim);
  }

  spinTo(winningNumber) {
    return new Promise((resolve) => {
      const idx = WHEEL_ORDER.indexOf(winningNumber);
      const slice = (Math.PI * 2) / 37;
      // Pocket `idx` angle on the wheel in world space when wheel.rotation.y === 0:
      // Canvas draws idx=0 at -PI/2, so in Three.js CylinderGeometry top cap UV,
      // let's spin wheel and land ball smoothly at the corresponding pocket angle.
      const startWheel = this.wheelGroup.rotation.y;
      const endWheel = startWheel + Math.PI * 6;
      const targetAngle = idx * slice + endWheel;
      const startBallAngle = Math.atan2(this.ballMesh.position.z, this.ballMesh.position.x);
      const endBallAngle = targetAngle - Math.PI * 10;

      const startTime = performance.now();
      const duration = 2600;

      this.animations.push({
        update: (now) => {
          const t = Math.min(1, (now - startTime) / duration);
          const ease = 1 - Math.pow(1 - t, 3);

          this.wheelGroup.rotation.y = startWheel + (endWheel - startWheel) * ease;
          const bAngle = startBallAngle + (endBallAngle - startBallAngle) * ease;
          const radius = 2.38 - 0.58 * ease;
          const drop = t > 0.65 ? Math.abs(Math.sin(((t - 0.65) / 0.35) * Math.PI * 2)) * 0.1 * (1 - t) : 0;
          this.ballMesh.position.set(Math.cos(bAngle) * radius, 0.38 + drop, Math.sin(bAngle) * radius);

          if (t >= 1) {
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

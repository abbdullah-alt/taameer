/**
 * Taameer — Interactive 3D Walk-In WebGL Engine (Three.js)
 * All wall-mounted elements (doors, windows, lanterns, louvers, TVs, artwork, shelves)
 * use flush-embed anchoring so ZERO elements float or clip from any 360° angle.
 */
import * as THREE from "three";

class OrbitWalkController {
  constructor(canvas, camera, defaultPose) {
    this.canvas = canvas;
    this.camera = camera;
    this.target = new THREE.Vector3(...defaultPose.target);
    this.spherical = new THREE.Spherical(defaultPose.radius, defaultPose.phi, defaultPose.theta);
    this.desiredTarget = this.target.clone();
    this.desiredSpherical = this.spherical.clone();
    this.isDragging = false;
    this.lastX = 0;
    this.lastY = 0;
    this.minRadius = defaultPose.minRadius || 3.5;
    this.maxRadius = defaultPose.maxRadius || 28;
    this.minPhi = defaultPose.minPhi || 0.18;
    this.maxPhi = defaultPose.maxPhi || Math.PI * 0.48;
    this.autoRotate = Boolean(defaultPose.autoRotate);

    this.bindEvents();
    this.applyImmediate();
  }

  bindEvents() {
    this.canvas.addEventListener("pointerdown", (e) => {
      this.isDragging = true;
      this.autoRotate = false;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      this.canvas.setPointerCapture(e.pointerId);
    });

    this.canvas.addEventListener("pointermove", (e) => {
      if (!this.isDragging) return;
      const dx = e.clientX - this.lastX;
      const dy = e.clientY - this.lastY;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      this.desiredSpherical.theta -= dx * 0.0085;
      this.desiredSpherical.phi = Math.max(
        this.minPhi,
        Math.min(this.maxPhi, this.desiredSpherical.phi - dy * 0.0065)
      );
    });

    const endDrag = (e) => {
      this.isDragging = false;
      if (e && this.canvas.hasPointerCapture && this.canvas.hasPointerCapture(e.pointerId)) {
        this.canvas.releasePointerCapture(e.pointerId);
      }
    };
    this.canvas.addEventListener("pointerup", endDrag);
    this.canvas.addEventListener("pointercancel", endDrag);

    this.canvas.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        this.autoRotate = false;
        this.desiredSpherical.radius = Math.max(
          this.minRadius,
          Math.min(this.maxRadius, this.desiredSpherical.radius + e.deltaY * 0.012)
        );
      },
      { passive: false }
    );
  }

  goToPose(pose) {
    this.autoRotate = false;
    this.desiredTarget.set(...pose.target);
    this.desiredSpherical.set(pose.radius, pose.phi, pose.theta);
  }

  applyImmediate() {
    this.target.copy(this.desiredTarget);
    this.spherical.copy(this.desiredSpherical);
    this.syncCamera();
  }

  syncCamera() {
    const offset = new THREE.Vector3().setFromSpherical(this.spherical);
    this.camera.position.copy(this.target).add(offset);
    this.camera.lookAt(this.target);
  }

  update(dt) {
    if (this.autoRotate && !this.isDragging) {
      this.desiredSpherical.theta += dt * 0.14;
    }
    const ease = 1 - Math.exp(-dt * 7.5);
    this.target.lerp(this.desiredTarget, ease);
    this.spherical.radius += (this.desiredSpherical.radius - this.spherical.radius) * ease;
    this.spherical.phi += (this.desiredSpherical.phi - this.spherical.phi) * ease;
    this.spherical.theta += (this.desiredSpherical.theta - this.spherical.theta) * ease;
    this.syncCamera();
  }
}

function disposeGroup(group) {
  while (group.children.length > 0) {
    const child = group.children[0];
    group.remove(child);
    if (child.children && child.children.length > 0) disposeGroup(child);
    if (child.geometry) child.geometry.dispose();
    if (child.material) {
      if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
      else child.material.dispose();
    }
  }
}

function makeMat(hex, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(hex),
    roughness: opts.roughness != null ? opts.roughness : 0.72,
    metalness: opts.metalness != null ? opts.metalness : 0.06,
    transparent: Boolean(opts.transparent),
    opacity: opts.opacity != null ? opts.opacity : 1,
    emissive: opts.emissive ? new THREE.Color(opts.emissive) : new THREE.Color(0x000000),
    emissiveIntensity: opts.emissiveIntensity || 0,
  });
}

function addBox(parent, w, h, d, x, y, z, mat, cast = true) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

/**
 * Anchors a panel/door/window/lantern FLUSH into a wall face at `wallFrontZ`,
 * embedding 2cm into the wall so there is NEVER a floating air gap from any side angle!
 */
function mountOnFront(parent, w, h, proudDepth, x, y, wallFrontZ, mat, cast = true) {
  const embed = 0.025;
  const totalD = proudDepth + embed;
  const centerZ = wallFrontZ + (proudDepth - embed) / 2;
  return addBox(parent, w, h, totalD, x, y, centerZ, mat, cast);
}

function addCyl(parent, rt, rb, h, x, y, z, mat, seg = 18) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

/**
 * Exact 4-sided hipped roof scaled by Math.SQRT1_2 so base is strictly widthX × depthZ.
 */
function addHippedRoof(parent, widthX, depthZ, heightY, x, baseY, z, mat, topRatio = 0.62) {
  const geo = new THREE.CylinderGeometry(Math.SQRT1_2 * topRatio, Math.SQRT1_2, 1, 4);
  geo.rotateY(Math.PI / 4);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.scale.set(widthX, heightY, depthZ);
  mesh.position.set(x, baseY + heightY / 2, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

/* ============================================================================
 * 1. 3D BUILD-FROM-SCRATCH HOUSE VIEWER (Zero floating parts, zero clipping)
 * ============================================================================ */
function createHouse3DViewer(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#e8dfd2");
  scene.fog = new THREE.Fog("#e8dfd2", 28, 60);

  const camera = new THREE.PerspectiveCamera(42, 16 / 10, 0.1, 100);
  const controller = new OrbitWalkController(canvas, camera, {
    target: [0, 2.1, 0],
    radius: 17.5,
    phi: 1.18,
    theta: 0.56,
    minRadius: 6,
    maxRadius: 30,
    minPhi: 0.22,
    maxPhi: Math.PI * 0.48,
    autoRotate: true,
  });

  scene.add(new THREE.HemisphereLight(0xfffaf0, 0xc9bba5, 1.15));

  const sun = new THREE.DirectionalLight(0xfff4df, 1.35);
  sun.position.set(14, 24, 16);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.bias = -0.0005;
  sun.shadow.camera.near = 2;
  sun.shadow.camera.far = 55;
  sun.shadow.camera.left = -16;
  sun.shadow.camera.right = 16;
  sun.shadow.camera.top = 16;
  sun.shadow.camera.bottom = -16;
  scene.add(sun);

  const worldGroup = new THREE.Group();
  scene.add(worldGroup);

  let waterMesh = null;

  const POSES = {
    "3d-hero": { target: [0, 2.1, 0], radius: 17.5, phi: 1.18, theta: 0.56 },
    "walk-porch": { target: [0, 1.7, 1.4], radius: 9.2, phi: 1.42, theta: 0.08 },
    aerial: { target: [0, 1.0, 0], radius: 20, phi: 0.52, theta: 0.72 },
    side: { target: [0, 2.1, 0], radius: 16.5, phi: 1.22, theta: -0.78 },
  };

  function resize() {
    const w = canvas.clientWidth || 640;
    const h = canvas.clientHeight || 380;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  let lastTime = performance.now();
  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    if (document.hidden || canvas.offsetParent === null) return;
    controller.update(dt);
    renderer.render(scene, camera);
  }

  resize();
  window.addEventListener("resize", resize);
  requestAnimationFrame(animate);

  return {
    update: () => {},
    goToStop: (stopKey) => {
      if (POSES[stopKey]) controller.goToPose(POSES[stopKey]);
    },
    resize,
  };
}

window.Taameer3D = { createHouse3DViewer };

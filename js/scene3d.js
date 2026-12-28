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

  function buildHouse(est) {
    disposeGroup(worldGroup);
    waterMesh = null;

    const p = est.palette;
    const isGrey = est.tier === "grey";

    const wallMat = makeMat(isGrey ? "#b86f50" : p.wall, { roughness: isGrey ? 0.92 : 0.76 });
    const accentMat = makeMat(isGrey ? "#864b33" : p.accent, { roughness: 0.7 });
    const trimMat = makeMat(isGrey ? "#57534e" : p.trim, { roughness: 0.65 });
    const woodMat = makeMat(isGrey ? "#6d4c3d" : p.wood, { roughness: 0.62 });
    const glassMat = makeMat(isGrey ? "#475569" : "#7dd3fc", {
      roughness: 0.14,
      metalness: 0.22,
      transparent: true,
      opacity: isGrey ? 0.6 : 0.78,
    });
    const warmGlowMat = makeMat("#fef08a", { emissive: "#f59e0b", emissiveIntensity: 0.85, roughness: 0.3 });
    const tileMat = makeMat(isGrey ? "#8c523b" : "#9a3b20", { roughness: 0.78 });
    const stoneMat = makeMat("#f5f0e8", { roughness: 0.72 });
    const grassMat = makeMat("#567d46", { roughness: 0.95 });
    const paveMat = makeMat("#cfc6b8", { roughness: 0.88 });
    const treeMat = makeMat("#3f6212", { roughness: 0.9 });

    const scaleMap = {
      "3-marla": { w: 5.6, d: 5.2, plotW: 9.8, plotD: 11.4 },
      "5-marla": { w: 7.0, d: 6.0, plotW: 11.8, plotD: 13.0 },
      "7-marla": { w: 8.2, d: 6.4, plotW: 13.4, plotD: 14.0 },
      "10-marla": { w: 9.6, d: 7.0, plotW: 15.4, plotD: 15.6 },
      "1-kanal": { w: 11.4, d: 7.8, plotW: 18.4, plotD: 18.0 },
    };
    const dim = scaleMap[est.plotSizeKey] || scaleMap["5-marla"];
    const floorH = 2.35;
    const floors = est.aboveGroundFloors;
    const zHouse = -0.6;

    // Ground & Lawn (driveway / walkway placed dynamically below after doorAnchor & garageAnchor are finalized!)
    addBox(worldGroup, 60, 0.2, 60, 0, -0.16, 0, makeMat("#dfd5c5", { roughness: 0.95 }), false);
    addBox(worldGroup, dim.plotW, 0.12, dim.plotD, 0, 0.0, 0.6, grassMat, false);

    // Perimeter boundary wall resting cleanly on lawn top (y = 0.06)
    const bwH = 0.82;
    addBox(worldGroup, dim.plotW, bwH, 0.22, 0, 0.06 + bwH / 2, -dim.plotD / 2 + 0.6, stoneMat);
    addBox(worldGroup, 0.22, bwH, dim.plotD, -dim.plotW / 2, 0.06 + bwH / 2, 0.6, stoneMat);
    addBox(worldGroup, 0.22, bwH, dim.plotD, dim.plotW / 2, 0.06 + bwH / 2, 0.6, stoneMat);

    // Basement plinth (exact footprint + extensions under protruding porticos/wings/columns so NOTHING ever hovers!)
    let baseElevation = 0.06;
    let basementStairMinZ = zHouse + (dim.d + 0.16) / 2;
    if (est.hasBasement) {
      baseElevation = 0.96;
      const plinthW = dim.w + 0.16;
      const plinthD = dim.d + 0.16;
      addBox(worldGroup, plinthW, 0.9, plinthD, 0, 0.51, zHouse, makeMat("#a8a29e", { roughness: 0.9 }));
      const plinthFrontZ = zHouse + plinthD / 2;
      basementStairMinZ = plinthFrontZ;

      // Extended foundation plinths placed strictly in front of main plinth (ZERO coplanar Z-fighting!)
      if (est.designId === "spanish-arch") {
        const portW = dim.w * 0.32;
        const portD = 0.85;
        const extD = Math.max(0.2, portD - 0.08);
        addBox(worldGroup, portW + 0.06, 0.896, extD, 0, 0.508, plinthFrontZ + extD / 2, makeMat("#a8a29e", { roughness: 0.9 }));
        basementStairMinZ = plinthFrontZ + extD;
      } else if (est.designId === "walnut-louvers") {
        const rightW = dim.w * 0.44;
        const rightX = (dim.w * 0.56) / 2;
        const extD = 0.36;
        addBox(worldGroup, rightW + 0.04, 0.896, extD, rightX, 0.508, plinthFrontZ + extD / 2, makeMat("#a8a29e", { roughness: 0.9 }));
      } else if (est.designId === "mediterranean-travertine") {
        const extD = 0.62;
        addBox(worldGroup, plinthW - 0.06, 0.896, extD, 0, 0.508, plinthFrontZ + extD / 2, makeMat("#a8a29e", { roughness: 0.9 }));
        basementStairMinZ = plinthFrontZ + extD;
      } else if (est.designId === "resort-villa") {
        const mainW = dim.w * 0.72;
        const cabW = dim.w * 0.28;
        const cabX = mainW / 2;
        addBox(worldGroup, cabW + 0.35, 0.896, dim.d * 0.86, cabX + 0.14, 0.508, zHouse + 0.14, stoneMat);
      }
    }

    // Track exact main door & garage bay anchors so driveway, walkway, stairs & pool ALWAYS align cleanly!
    let doorAnchor = { show: true, x: 0, wallFrontZ: zHouse + dim.d / 2 };
    let garageAnchor = { show: false, x: 0, w: 0, wallFrontZ: zHouse + dim.d / 2 };

    // Flush-mounted windows & carport bay (ZERO skinny doors or floating gaps!)
    function addFacadeWindows(x, y, wallFrontZ, w, h, count, skipLeftPorch, skipCenterX) {
      const step = w / (count + 1);
      for (let i = 1; i <= count; i += 1) {
        const wx = x - w / 2 + i * step;
        if (skipCenterX != null && Math.abs(wx - skipCenterX) < w * 0.2) continue;
        if (skipLeftPorch && i === 1 && !est.hasBasement && w >= 5.8) {
          const pw = Math.min(2.25, Math.max(1.75, w * 0.27));
          const ph = Math.min(1.72, h * 0.72);
          const px = x - w / 2 + pw / 2 + 0.32;
          const doorLeftEdge = (skipCenterX != null ? skipCenterX : 0) - 0.72;
          if (px + pw / 2 + 0.28 < doorLeftEdge) {
            const py = y - h / 2 + ph / 2;
            // Outer garage frame & sectional shutter door (proper car-bay proportions)
            mountOnFront(worldGroup, pw, ph, 0.04, px, py, wallFrontZ, trimMat);
            mountOnFront(worldGroup, pw - 0.16, ph - 0.12, 0.055, px, py - 0.03, wallFrontZ, makeMat("#4a433d", { roughness: 0.65 }), false);
            // Top frosted glass transom strip
            mountOnFront(worldGroup, pw - 0.24, 0.18, 0.07, px, py + ph / 2 - 0.20, wallFrontZ, glassMat, false);
            // Horizontal sectional garage door slats
            for (let s = 0; s < 4; s += 1) {
              const sy = py - ph / 2 + 0.24 + s * ((ph - 0.52) / 4);
              mountOnFront(worldGroup, pw - 0.20, 0.035, 0.072, px, sy, wallFrontZ, trimMat, false);
            }
            // Warm porch sconce light above garage bay
            mountOnFront(worldGroup, 0.18, 0.08, 0.06, px, py + ph / 2 + 0.10, wallFrontZ, warmGlowMat, false);
            garageAnchor = { show: true, x: px, w: pw, wallFrontZ };
            continue;
          }
        }
        const winW = Math.min(1.26, w / (count + 1.8));
        const winH = h * 0.54;
        mountOnFront(worldGroup, winW, winH, 0.04, wx, y, wallFrontZ, trimMat);
        mountOnFront(worldGroup, winW - 0.14, winH - 0.14, 0.06, wx, y, wallFrontZ, glassMat, false);
      }
    }

    const topY = baseElevation + floors * floorH;

    if (est.designId === "modern-box") {
      const groundW = dim.w * 0.88;
      const groundX = -dim.w * 0.06;
      for (let f = 0; f < floors; f += 1) {
        const cy = baseElevation + f * floorH + floorH / 2;
        const isGround = f === 0;
        const fw = isGround ? groundW : dim.w;
        const fx = isGround ? groundX : f % 2 === 1 ? dim.w * 0.06 : 0;
        addBox(worldGroup, fw, floorH, dim.d, fx, cy, zHouse, wallMat);
        addBox(worldGroup, fw + 0.3, 0.16, dim.d + 0.3, fx, cy + floorH / 2 + 0.01, zHouse, trimMat);
        addFacadeWindows(fx, cy, zHouse + dim.d / 2, fw, floorH, dim.w > 9 ? 4 : 3, isGround, isGround ? groundX : null);
        if (!isGround && !isGrey) {
          // Proud by +0.03m on right, front, and back faces so ZERO coplanar Z-fighting with wall!
          addBox(worldGroup, 0.86, floorH - 0.06, dim.d + 0.08, fx + fw / 2 - 0.4, cy, zHouse, accentMat);
        }
      }
      if (floors > 1) {
        addBox(worldGroup, 0.28, floorH, 0.28, dim.w * 0.51, baseElevation + floorH / 2, zHouse + dim.d / 2 - 0.18, trimMat);
      }
      doorAnchor = { show: true, x: groundX + 0.25, wallFrontZ: zHouse + dim.d / 2 };
    } else if (est.designId === "spanish-arch") {
      for (let f = 0; f < floors; f += 1) {
        const cy = baseElevation + f * floorH + floorH / 2;
        addBox(worldGroup, dim.w, floorH, dim.d, 0, cy, zHouse, wallMat);
        addBox(worldGroup, dim.w + 0.22, 0.14, dim.d + 0.22, 0, cy + floorH / 2 + 0.01, zHouse, stoneMat);
        addFacadeWindows(0, cy, zHouse + dim.d / 2, dim.w, floorH, dim.w > 9 ? 4 : 3, f === 0, 0);
      }
      // Projecting Central Portico
      const portW = dim.w * 0.32;
      const portD = 0.85;
      const portH = floors * floorH;
      const portZ = zHouse + dim.d / 2 + portD / 2;
      const portFrontZ = portZ + portD / 2;
      addBox(worldGroup, portW, portH, portD, 0, baseElevation + portH / 2, portZ, wallMat);
      // Fluted columns embedded cleanly into portico front corners
      addCyl(worldGroup, 0.14, 0.16, portH, -portW / 2 + 0.18, baseElevation + portH / 2, portFrontZ - 0.04, stoneMat);
      addCyl(worldGroup, 0.14, 0.16, portH, portW / 2 - 0.18, baseElevation + portH / 2, portFrontZ - 0.04, stoneMat);

      if (floors > 1) {
        // Real 3D balcony floor slab anchored into portico + wrought-iron railing resting ON the slab!
        const balY = baseElevation + floorH;
        const balDepth = 0.36;
        addBox(worldGroup, portW * 0.72, 0.12, balDepth, 0, balY + 0.06, portFrontZ + balDepth / 2 - 0.04, stoneMat);
        addBox(worldGroup, portW * 0.7, 0.44, 0.05, 0, balY + 0.34, portFrontZ + balDepth - 0.07, trimMat);
        mountOnFront(worldGroup, portW * 0.46, floorH * 0.54, 0.04, 0, baseElevation + floorH * 1.5, portFrontZ, trimMat);
        mountOnFront(worldGroup, portW * 0.4, floorH * 0.48, 0.06, 0, baseElevation + floorH * 1.5, portFrontZ, glassMat, false);
      }
      // Wall lanterns flush-mounted directly onto portico front wall!
      if (!isGrey) {
        const lanX = Math.min(0.76, portW * 0.34);
        mountOnFront(worldGroup, 0.14, 0.22, 0.09, -lanX, baseElevation + 1.35, portFrontZ, warmGlowMat, false);
        mountOnFront(worldGroup, 0.14, 0.22, 0.09, lanX, baseElevation + 1.35, portFrontZ, warmGlowMat, false);
      }
      // Exact 3D Hipped Terracotta Roof & Portico Cap (uniform overhang on all 4 sides!)
      addHippedRoof(worldGroup, dim.w + 0.55, dim.d + 0.55, 0.82, 0, topY + 0.08, zHouse, tileMat, 0.62);
      addHippedRoof(worldGroup, portW + 0.42, portD + 0.44, 0.48, 0, topY + 0.08, portZ, tileMat, 0.52);

      doorAnchor = { show: true, x: 0, wallFrontZ: portFrontZ };
    } else if (est.designId === "walnut-louvers") {
      const leftW = dim.w * 0.56;
      const rightW = dim.w * 0.44;
      const leftX = -rightW / 2;
      const rightX = leftW / 2;
      const rightFrontZ = zHouse + 0.2 + (dim.d + 0.4) / 2;
      for (let f = 0; f < floors; f += 1) {
        const cy = baseElevation + f * floorH + floorH / 2;
        const isTop = f === floors - 1;
        const rH = isTop ? floorH + 0.28 : floorH;
        const rCy = isTop ? cy + 0.14 : cy;
        addBox(worldGroup, leftW, floorH, dim.d, leftX, cy, zHouse, wallMat);
        addBox(worldGroup, rightW, rH, dim.d + 0.4, rightX, rCy, zHouse + 0.2, makeMat(isGrey ? "#a86245" : p.floor));
        addFacadeWindows(leftX, cy, zHouse + dim.d / 2, leftW, floorH, 2, f === 0, f === 0 ? leftX + leftW * 0.18 : null);
        // Place right-wing window cleanly on the left half so vertical timber louvers never cross over glass
        const rwWinX = rightX - rightW * 0.18;
        const rwWinW = Math.min(1.15, rightW * 0.36);
        const rwWinH = floorH * 0.54;
        mountOnFront(worldGroup, rwWinW, rwWinH, 0.04, rwWinX, cy, rightFrontZ, trimMat);
        mountOnFront(worldGroup, rwWinW - 0.14, rwWinH - 0.14, 0.06, rwWinX, cy, rightFrontZ, glassMat, false);
      }
      // Flush-mounted 3D vertical timber louvers strictly on the solid right panel (zero window overlap!)
      for (let i = 0; i < 4; i += 1) {
        const fx = rightX + rightW * 0.14 + i * (rightW * 0.09);
        mountOnFront(worldGroup, 0.08, floors * floorH, 0.12, fx, baseElevation + (floors * floorH) / 2 + 0.11, rightFrontZ, woodMat);
      }
      // Pergola beams strictly on the front half of left wing (leaving back half clear for Barsati!)
      const pergolaStartZ = est.hasBarsati ? zHouse + dim.d * 0.08 : zHouse - dim.d * 0.3;
      const pergolaCount = est.hasBarsati ? 3 : 5;
      for (let i = 0; i < pergolaCount; i += 1) {
        addBox(worldGroup, leftW + 0.2, 0.14, 0.15, leftX, topY + 0.07, pergolaStartZ + i * (dim.d * 0.14), woodMat);
      }
      // Door anchored cleanly on the left wing (never straddling the wing step!)
      doorAnchor = { show: true, x: leftX + leftW * 0.18, wallFrontZ: zHouse + dim.d / 2 };
    } else if (est.designId === "corner-glass") {
      for (let f = 0; f < floors; f += 1) {
        const cy = baseElevation + f * floorH + floorH / 2;
        const fw = dim.w * (1 - f * 0.18);
        const fx = -(dim.w - fw) / 2;
        addBox(worldGroup, fw, floorH, dim.d, fx, cy, zHouse, wallMat);
        addBox(worldGroup, fw + 0.22, 0.16, dim.d + 0.22, fx, cy + floorH / 2 + 0.01, zHouse, trimMat);
        addFacadeWindows(fx, cy, zHouse + dim.d / 2, fw, floorH, 3, f === 0, f === 0 ? 0 : null);
        if (f > 0 && !isGrey) {
          const terrW = dim.w * 0.18;
          const railY = baseElevation + f * floorH + 0.44;
          const railFrontZ = zHouse + dim.d / 2 - 0.06;
          const railRightX = fx + fw / 2 + terrW - 0.04;
          // Front glass rail + right return glass rail + top metallic handrail
          addBox(worldGroup, terrW, 0.72, 0.05, fx + fw / 2 + terrW / 2, railY, railFrontZ, glassMat);
          addBox(worldGroup, terrW + 0.04, 0.05, 0.08, fx + fw / 2 + terrW / 2, railY + 0.37, railFrontZ, trimMat);
          addBox(worldGroup, 0.05, 0.72, dim.d - 0.12, railRightX, railY, zHouse, glassMat);
          addBox(worldGroup, 0.08, 0.05, dim.d - 0.08, railRightX, railY + 0.37, zHouse, trimMat);
        }
      }
    } else if (est.designId === "glass-atrium") {
      const wingW = dim.w * 0.36;
      const atriumW = dim.w * 0.28;
      const leftX = -(atriumW / 2 + wingW / 2);
      const rightX = atriumW / 2 + wingW / 2;
      for (let f = 0; f < floors; f += 1) {
        const cy = baseElevation + f * floorH + floorH / 2;
        addBox(worldGroup, wingW, floorH, dim.d, leftX, cy, zHouse, wallMat);
        addBox(worldGroup, wingW, floorH, dim.d, rightX, cy, zHouse, wallMat);
        addFacadeWindows(leftX, cy, zHouse + dim.d / 2, wingW, floorH, 1, f === 0, null);
        addFacadeWindows(rightX, cy, zHouse + dim.d / 2, wingW, floorH, 1, false, null);
      }
      const atrH = floors * floorH + 0.52;
      const atrFrontZ = zHouse + 0.16 + (dim.d * 0.92) / 2;
      addBox(worldGroup, atriumW, atrH, dim.d * 0.92, 0, baseElevation + atrH / 2, zHouse + 0.16, glassMat);
      addBox(worldGroup, atriumW + 0.34, 0.2, dim.d + 0.2, 0, baseElevation + atrH + 0.1, zHouse + 0.16, trimMat);
      // Horizontal floor-level mullion bars + upper vertical mullion (starts cleanly ABOVE the entrance door!)
      for (let f = 1; f < floors; f += 1) {
        mountOnFront(worldGroup, atriumW, 0.08, 0.06, 0, baseElevation + f * floorH, atrFrontZ, trimMat);
      }
      const upperMullionH = Math.max(0.4, atrH - 1.9);
      mountOnFront(worldGroup, 0.08, upperMullionH, 0.06, 0, baseElevation + 1.9 + upperMullionH / 2, atrFrontZ, trimMat);
      doorAnchor = { show: true, x: 0, wallFrontZ: atrFrontZ };
    } else if (est.designId === "mediterranean-travertine") {
      for (let f = 0; f < floors; f += 1) {
        const cy = baseElevation + f * floorH + floorH / 2;
        addBox(worldGroup, dim.w, floorH, dim.d, 0, cy, zHouse, wallMat);
        // Symmetrical windows behind the 4 front colonnade columns (no garage blocked by a pillar!)
        addFacadeWindows(0, cy, zHouse + dim.d / 2, dim.w, floorH, 4, false, f === 0 ? 0 : null);
      }
      const colH = floors * floorH;
      [-0.32, -0.11, 0.11, 0.32].forEach((ratio) => {
        addCyl(worldGroup, 0.17, 0.2, colH, dim.w * ratio, baseElevation + colH / 2, zHouse + dim.d / 2 + 0.44, stoneMat);
      });
      addBox(worldGroup, dim.w + 0.6, 0.28, dim.d + 1.25, 0, topY + 0.14, zHouse + 0.22, trimMat);
      addBox(worldGroup, dim.w + 0.28, 0.18, dim.d + 0.88, 0, topY + 0.37, zHouse + 0.22, accentMat);
    } else if (est.designId === "resort-villa") {
      const mainW = dim.w * 0.72;
      const cabW = dim.w * 0.28;
      const mainX = -cabW / 2;
      const cabX = mainW / 2;
      for (let f = 0; f < floors; f += 1) {
        const cy = baseElevation + f * floorH + floorH / 2;
        addBox(worldGroup, mainW, floorH, dim.d, mainX, cy, zHouse, wallMat);
        addBox(worldGroup, mainW + 0.3, 0.18, dim.d + 0.3, mainX, cy + floorH / 2 + 0.01, zHouse, trimMat);
        addFacadeWindows(mainX, cy, zHouse + dim.d / 2, mainW, floorH, 3, f === 0, f === 0 ? mainX : null);
      }
      addBox(worldGroup, cabW + 0.4, 0.2, dim.d * 0.85, cabX + 0.16, baseElevation + floorH + 0.04, zHouse + 0.15, trimMat);
      addCyl(worldGroup, 0.12, 0.12, floorH, cabX + cabW * 0.48, baseElevation + floorH / 2, zHouse + dim.d * 0.4, woodMat);
      addCyl(worldGroup, 0.12, 0.12, floorH, cabX + cabW * 0.48, baseElevation + floorH / 2, zHouse - dim.d * 0.34, woodMat);
      doorAnchor = { show: true, x: mainX, wallFrontZ: zHouse + dim.d / 2 };
    } else {
      for (let f = 0; f < floors; f += 1) {
        const cy = baseElevation + f * floorH + floorH / 2;
        const isGround = f === 0;
        const fw = isGround ? dim.w * 0.9 : dim.w;
        const mat = isGround ? makeMat(isGrey ? "#864b33" : "#3f3b38") : makeMat(isGrey ? "#b86f50" : "#b55d3c");
        addBox(worldGroup, fw, floorH, dim.d, 0, cy, zHouse, mat);
        addFacadeWindows(0, cy, zHouse + dim.d / 2, fw, floorH, 3, isGround, isGround ? 0 : null);
      }
      addBox(worldGroup, dim.w * 0.62, 0.38, dim.d + 0.12, -dim.w * 0.19, topY + 0.19, zHouse, trimMat);
    }

    // Flush-Mounted Main Entrance Door (ALWAYS embedded 2.5cm into its exact wall -> ZERO floating gap!)
    if (doorAnchor.show) {
      mountOnFront(worldGroup, 1.16, 1.88, 0.04, doorAnchor.x, baseElevation + 0.94, doorAnchor.wallFrontZ, trimMat);
      mountOnFront(worldGroup, 1.04, 1.8, 0.07, doorAnchor.x, baseElevation + 0.9, doorAnchor.wallFrontZ, woodMat);
    }

    // Universal Driveway / Entrance Stairs + Flush Walkway (ALWAYS aligned to garageAnchor or doorAnchor!)
    const stairX = doorAnchor.x;
    const stairW = 1.56;
    const plotFrontEdgeZ = 0.6 + dim.plotD / 2 - 0.12;
    if (est.hasBasement) {
      const stairStartZ = Math.max(doorAnchor.wallFrontZ, basementStairMinZ);
      // 3-step stone staircase climbing cleanly from lawn (y=0.06) to door threshold (y=0.96)
      addBox(worldGroup, stairW, 0.9, 0.36, stairX, 0.51, stairStartZ + 0.18, stoneMat);
      addBox(worldGroup, stairW, 0.6, 0.3, stairX, 0.36, stairStartZ + 0.51, stoneMat);
      addBox(worldGroup, stairW, 0.3, 0.3, stairX, 0.21, stairStartZ + 0.81, stoneMat);
      // Stone walkway flush with bottom step (zero grass gap)
      const walkStartZ = stairStartZ + 0.92;
      const walkLen = Math.max(1.2, plotFrontEdgeZ - walkStartZ);
      addBox(worldGroup, stairW, 0.045, walkLen, stairX, 0.082, walkStartZ + walkLen / 2, paveMat, false);

      // Basement lightwell windows placed ONLY where they are completely clear of the stairs
      const lwFrontZ = est.designId === "mediterranean-travertine" ? basementStairMinZ : zHouse + (dim.d + 0.16) / 2;
      [-dim.w * 0.34, dim.w * 0.34].forEach((lwX) => {
        if (Math.abs(lwX - stairX) > 1.45) {
          mountOnFront(worldGroup, 1.24, 0.34, 0.03, lwX, 0.56, lwFrontZ, trimMat, false);
          mountOnFront(worldGroup, 1.12, 0.24, 0.05, lwX, 0.56, lwFrontZ, glassMat, false);
        }
      });
    } else if (garageAnchor.show) {
      // Driveway centered strictly on the garage bay (never misaligned into the front door!)
      const driveW = garageAnchor.w + 0.22;
      const driveStartZ = garageAnchor.wallFrontZ;
      const driveLen = Math.max(1.6, plotFrontEdgeZ - driveStartZ);
      addBox(worldGroup, driveW, 0.048, driveLen, garageAnchor.x, 0.084, driveStartZ + driveLen / 2, paveMat, false);
    } else {
      // Clean ground-level entrance walkway leading directly to the front door
      const walkW = 1.42;
      const walkStartZ = doorAnchor.wallFrontZ;
      const walkLen = Math.max(1.6, plotFrontEdgeZ - walkStartZ);
      addBox(worldGroup, walkW, 0.045, walkLen, doorAnchor.x, 0.082, walkStartZ + walkLen / 2, paveMat, false);
    }

    // Barsati / Rooftop Pavilion (design-aware placement so zero roof/pergola collisions!)
    if (est.hasBarsati) {
      const bW = est.designId === "walnut-louvers" ? dim.w * 0.42 : dim.w * 0.32;
      const bD = dim.d * 0.38;
      const bX =
        est.designId === "spanish-arch"
          ? 0
          : est.designId === "walnut-louvers"
          ? -(dim.w * 0.44) / 2
          : -dim.w * 0.1;
      const bZ = est.designId === "walnut-louvers" ? zHouse - dim.d * 0.24 : zHouse - 0.15;
      const bBaseY = est.designId === "spanish-arch" ? topY + 0.88 : topY + 0.16;
      const bFrontZ = bZ + bD / 2;
      addBox(worldGroup, bW, 1.65, bD, bX, bBaseY + 0.825, bZ, wallMat);
      if (est.designId === "spanish-arch") {
        addHippedRoof(worldGroup, bW + 0.36, bD + 0.36, 0.46, bX, bBaseY + 1.65, bZ, tileMat, 0.5);
      } else {
        addBox(worldGroup, bW + 0.22, 0.15, bD + 0.22, bX, bBaseY + 1.72, bZ, trimMat);
      }
      mountOnFront(worldGroup, bW * 0.54, 0.82, 0.04, bX, bBaseY + 0.82, bFrontZ, trimMat);
      mountOnFront(worldGroup, bW * 0.46, 0.72, 0.06, bX, bBaseY + 0.82, bFrontZ, glassMat, false);
    }

    // Optional 3D Swimming Pool (positioned strictly on right-front lawn with guaranteed clearance from driveway, stairs, walkway & walls!)
    let poolBounds = null;
    if (est.includePool) {
      const clearanceLeft = garageAnchor.show
        ? garageAnchor.x + (garageAnchor.w + 0.22) / 2 + 0.55
        : stairX + stairW / 2 + 0.55;
      const maxRight = dim.plotW / 2 - 0.50;
      const availW = Math.max(1.9, maxRight - clearanceLeft);
      const poolW = Math.min(3.8, Math.max(1.35, availW - 0.60));
      const poolD = Math.min(2.15, dim.plotD * 0.15);
      const poolX = Math.min(maxRight - (poolW + 0.56) / 2, clearanceLeft + (poolW + 0.56) / 2);
      const maxFrontZ = plotFrontEdgeZ - (poolD + 0.56) / 2 - 0.25;
      const poolZ = Math.min(maxFrontZ, Math.max(zHouse + dim.d / 2 + 2.45, basementStairMinZ + 1.90));
      poolBounds = {
        minX: poolX - (poolW + 0.56) / 2 - 1.25,
        maxX: poolX + (poolW + 0.56) / 2 + 1.25,
        minZ: poolZ - (poolD + 0.56) / 2 - 1.25,
        maxZ: poolZ + (poolD + 0.56) / 2 + 1.25,
      };
      addBox(worldGroup, poolW + 0.56, 0.1, poolD + 0.56, poolX, 0.11, poolZ, stoneMat, false);
      waterMesh = addBox(
        worldGroup,
        poolW,
        0.08,
        poolD,
        poolX,
        0.18,
        poolZ,
        makeMat("#38bdf8", { roughness: 0.1, metalness: 0.15, transparent: true, opacity: 0.88 }),
        false
      );
    }

    // Trees positioned cleanly inside plot corners (never clipping into the swimming pool!)
    if (!isGrey) {
      [
        [-dim.plotW / 2 + 1.0, dim.plotD / 2 - 0.8],
        [dim.plotW / 2 - 1.0, dim.plotD / 2 - 0.8],
        [dim.plotW / 2 - 1.1, -dim.plotD / 2 + 1.8],
        [-dim.plotW / 2 + 1.1, -dim.plotD / 2 + 1.8],
      ].forEach(([tx, tz]) => {
        if (poolBounds && tx >= poolBounds.minX && tx <= poolBounds.maxX && tz >= poolBounds.minZ && tz <= poolBounds.maxZ) {
          return;
        }
        addCyl(worldGroup, 0.11, 0.15, 1.2, tx, 0.66, tz, woodMat);
        const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(0.88, 1), treeMat);
        crown.position.set(tx, 1.75, tz);
        crown.castShadow = true;
        worldGroup.add(crown);
      });
    }
  }

  let lastTime = performance.now();
  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    if (document.hidden || canvas.offsetParent === null) return;
    if (waterMesh) {
      waterMesh.position.y = 0.18 + Math.sin(now * 0.0025) * 0.012;
    }
    controller.update(dt);
    renderer.render(scene, camera);
  }

  resize();
  window.addEventListener("resize", resize);
  requestAnimationFrame(animate);

  return {
    update: buildHouse,
    goToStop: (stopKey) => {
      if (POSES[stopKey]) controller.goToPose(POSES[stopKey]);
    },
    resize,
  };
}

/* ============================================================================
 * 2. 3D DECORATE / RENOVATE WALK-IN ROOM VIEWER (Flush-anchored, Walls On/Off)
 * ============================================================================ */
function createRoom3DViewer(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#292524");

  const camera = new THREE.PerspectiveCamera(48, 16 / 10, 0.1, 60);
  const controller = new OrbitWalkController(canvas, camera, {
    target: [0, 1.4, -0.4],
    radius: 7.4,
    phi: 1.3,
    theta: 0.2,
    minRadius: 3.4,
    maxRadius: 13.0,
    minPhi: 0.25,
    maxPhi: Math.PI * 0.48,
    autoRotate: false,
  });

  scene.add(new THREE.HemisphereLight(0xfffaf0, 0x8a7e70, 1.15));

  const keyLight = new THREE.DirectionalLight(0xfff4e0, 1.1);
  keyLight.position.set(-4, 6.5, 6);
  keyLight.castShadow = true;
  keyLight.shadow.bias = -0.0005;
  scene.add(keyLight);

  const coveLight = new THREE.PointLight(0xffd280, 0.85, 14);
  coveLight.position.set(0, 2.9, -0.4);
  scene.add(coveLight);

  const roomGroup = new THREE.Group();
  scene.add(roomGroup);

  let ceilingGroup = null;
  let sideWallsGroup = null;
  let wallsVisible = true;
  let currentStop = "walk-in";
  let currentModeIsAfter = true;
  let lastEstimate = null;

  const POSES = {
    "walk-in": { target: [0, 1.4, -0.5], radius: 7.4, phi: 1.32, theta: 0.16 },
    "feature-wall": { target: [0, 1.55, -2.0], radius: 4.6, phi: 1.4, theta: 0.0 },
    dollhouse: { target: [0, 0.8, 0], radius: 10.2, phi: 0.56, theta: 0.65 },
  };

  function resize() {
    const w = canvas.clientWidth || 640;
    const h = canvas.clientHeight || 400;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  function buildRoom(est, isAfter) {
    lastEstimate = est;
    currentModeIsAfter = isAfter;
    disposeGroup(roomGroup);

    const p = isAfter
      ? est.palette
      : {
          wall: "#dcd6cc",
          accent: "#a69d91",
          trim: "#6b655e",
          wood: "#8a7f73",
          floor: "#bfb4a4",
          furniture: "#7c746b",
        };

    const addons = isAfter ? est.addons : [];
    const hasPaint = isAfter && addons.includes("paint");
    const hasWpc = isAfter && addons.includes("wpc");
    const hasCeiling = isAfter && addons.includes("ceiling");
    const hasFlooring = isAfter && addons.includes("flooring");
    const hasWoodwork = isAfter && addons.includes("woodwork");

    const wallMat = makeMat(hasPaint ? p.wall : "#dcd6cc", { roughness: 0.85 });
    const floorMat = makeMat(hasFlooring ? p.floor : "#bfb4a4", { roughness: hasFlooring ? 0.36 : 0.88 });
    const accentMat = makeMat(p.accent, { roughness: 0.72 });
    const woodMat = makeMat(p.wood, { roughness: 0.58 });
    const trimMat = makeMat(p.trim, { roughness: 0.55 });
    const furnMat = makeMat(p.furniture, { roughness: 0.82 });
    const whiteMat = makeMat("#ffffff", { roughness: 0.45 });
    const brassMat = makeMat("#d4af37", { roughness: 0.25, metalness: 0.85 });
    const warmLedMat = makeMat("#fef3c7", { emissive: "#f59e0b", emissiveIntensity: 1.1, roughness: 0.2 });

    coveLight.intensity = hasCeiling ? 1.2 : 0.55;

    const rw = 7.2;
    const rd = 5.6;
    const rh = 3.4;
    const backInnerZ = -rd / 2; // -2.80

    // Floor & Back Wall
    addBox(roomGroup, rw, 0.16, rd, 0, -0.08, 0, floorMat, false);
    addBox(roomGroup, rw, rh, 0.2, 0, rh / 2, backInnerZ - 0.1, wallMat, false);
    mountOnFront(roomGroup, rw, 0.12, 0.03, 0, 0.06, backInnerZ, trimMat, false);

    // Toggleable Side Walls Group
    sideWallsGroup = new THREE.Group();
    addBox(sideWallsGroup, 0.2, rh, rd, -rw / 2 - 0.1, rh / 2, 0, wallMat, false);
    addBox(sideWallsGroup, 0.2, rh, rd, rw / 2 + 0.1, rh / 2, 0, wallMat, false);
    addBox(sideWallsGroup, 0.06, 1.85, 2.05, -rw / 2 + 0.02, 1.85, -0.1, trimMat, false);
    addBox(sideWallsGroup, 0.06, 1.7, 1.9, -rw / 2 + 0.04, 1.85, -0.1, makeMat("#bae6fd", { emissive: "#e0f2fe", emissiveIntensity: 0.45 }), false);
    sideWallsGroup.visible = wallsVisible;
    roomGroup.add(sideWallsGroup);

    // Ceiling Group (hides in Dollhouse Top-Down mode)
    ceilingGroup = new THREE.Group();
    if (hasCeiling) {
      addBox(ceilingGroup, rw + 0.4, 0.14, rd + 0.2, 0, rh + 0.07, -0.1, whiteMat, false);
      const dropY = rh - 0.12;
      addBox(ceilingGroup, rw, 0.16, 0.65, 0, dropY, backInnerZ + 0.325, whiteMat, false);
      addBox(ceilingGroup, rw, 0.16, 0.65, 0, dropY, rd / 2 - 0.325, whiteMat, false);
      addBox(ceilingGroup, 0.65, 0.16, rd - 1.3, -rw / 2 + 0.325, dropY, 0, whiteMat, false);
      addBox(ceilingGroup, 0.65, 0.16, rd - 1.3, rw / 2 - 0.325, dropY, 0, whiteMat, false);
      addBox(ceilingGroup, rw - 1.3, 0.04, 0.05, 0, dropY - 0.02, backInnerZ + 0.67, warmLedMat, false);
      addBox(ceilingGroup, rw - 1.3, 0.04, 0.05, 0, dropY - 0.02, rd / 2 - 0.67, warmLedMat, false);
    } else {
      addBox(ceilingGroup, rw + 0.4, 0.12, rd + 0.2, 0, rh + 0.06, -0.1, makeMat("#ebe6de"), false);
    }
    ceilingGroup.visible = currentStop !== "dollhouse";
    roomGroup.add(ceilingGroup);

    // Track exact surface Z of the center feature wall so TV/artwork/shelves mount FLUSH with zero gap!
    let centerWallFrontZ = backInnerZ;

    if (isAfter && est.roomType !== "Kitchen") {
      if (est.styleKey === "marble-brass") {
        mountOnFront(roomGroup, 4.6, 2.85, 0.06, 0, 1.56, backInnerZ, makeMat("#f8fafc", { roughness: 0.15, metalness: 0.08 }));
        centerWallFrontZ = backInnerZ + 0.06;
        mountOnFront(roomGroup, 0.05, 2.85, 0.03, -1.65, 1.56, centerWallFrontZ, brassMat);
        mountOnFront(roomGroup, 0.05, 2.85, 0.03, 1.65, 1.56, centerWallFrontZ, brassMat);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.032, 12, 32), brassMat);
        ring.rotation.x = Math.PI / 2;
        ring.position.set(0, 2.82, -0.2);
        roomGroup.add(ring);
      } else if (est.styleKey === "terracotta-warm") {
        const nxPos = est.roomType === "Master Bedroom" ? 2.45 : 2.25;
        [-nxPos, nxPos].forEach((nx) => {
          mountOnFront(roomGroup, 0.9, 2.0, 0.05, nx, 1.62, backInnerZ, accentMat);
          mountOnFront(roomGroup, 0.72, 1.82, 0.03, nx, 1.62, backInnerZ + 0.05, wallMat);
          mountOnFront(roomGroup, 0.68, 0.05, 0.14, nx, 1.32, backInnerZ + 0.08, woodMat);
          mountOnFront(roomGroup, 0.68, 0.05, 0.14, nx, 1.86, backInnerZ + 0.08, woodMat);
          mountOnFront(roomGroup, 0.36, 0.04, 0.06, nx, 2.46, backInnerZ + 0.08, warmLedMat, false);
        });
      } else if (est.styleKey === "minimalist") {
        [-1.6, 0, 1.6].forEach((px) => {
          mountOnFront(roomGroup, 1.44, 2.8, 0.06, px, 1.56, backInnerZ, whiteMat);
        });
        centerWallFrontZ = backInnerZ + 0.06;
        mountOnFront(roomGroup, 4.7, 0.04, 0.04, 0, 3.0, backInnerZ, warmLedMat, false);
      } else if (hasWpc) {
        for (let sx = -2.3; sx <= 2.31; sx += 0.22) {
          mountOnFront(roomGroup, 0.08, 2.85, 0.08, sx, 1.56, backInnerZ, woodMat);
        }
        mountOnFront(roomGroup, 2.5, 2.05, 0.04, 0, 1.68, backInnerZ + 0.08, wallMat);
        centerWallFrontZ = backInnerZ + 0.12;
      } else {
        mountOnFront(roomGroup, 4.6, 0.1, 0.05, 0, 1.2, backInnerZ, woodMat);
      }
    }

    // Optional 3D UV Wardrobe on Right Wall
    if (hasWoodwork) {
      const wz = est.roomType === "Kitchen" ? 0.65 : -0.5;
      const wd = est.roomType === "Kitchen" ? 1.8 : 2.1;
      addBox(roomGroup, 0.62, 2.8, wd, rw / 2 - 0.31, 1.4, wz, woodMat);
      addBox(roomGroup, 0.04, 0.5, 0.04, rw / 2 - 0.64, 1.45, wz - 0.12, brassMat);
      addBox(roomGroup, 0.04, 0.5, 0.04, rw / 2 - 0.64, 1.45, wz + 0.12, brassMat);
    }

    // Room-Specific 3D Furniture (all wall-hung items flush-mounted onto centerWallFrontZ!)
    if (est.roomType === "Master Bedroom") {
      mountOnFront(roomGroup, 2.4, 1.22, 0.18, 0, 0.61, centerWallFrontZ, accentMat);
      const bedBackZ = centerWallFrontZ + 0.18;
      addBox(roomGroup, 2.22, 0.24, 2.4, 0, 0.12, bedBackZ + 1.2, woodMat);
      addBox(roomGroup, 2.16, 0.24, 2.34, 0, 0.36, bedBackZ + 1.2, whiteMat);
      addBox(roomGroup, 2.22, 0.16, 1.52, 0, 0.56, bedBackZ + 1.6, furnMat);
      addBox(roomGroup, 0.72, 0.18, 0.4, -0.5, 0.57, bedBackZ + 0.28, whiteMat);
      addBox(roomGroup, 0.72, 0.18, 0.4, 0.5, 0.57, bedBackZ + 0.28, whiteMat);
      [-1.62, 1.62].forEach((sx) => {
        addBox(roomGroup, 0.52, 0.5, 0.48, sx, 0.25, backInnerZ + 0.32, woodMat);
        if (isAfter) {
          addCyl(roomGroup, 0.04, 0.06, 0.18, sx, 0.59, backInnerZ + 0.32, trimMat);
          addCyl(roomGroup, 0.14, 0.17, 0.24, sx, 0.78, backInnerZ + 0.32, warmLedMat);
        }
      });
    } else if (est.roomType === "Kitchen") {
      const upperMat = isAfter && est.styleKey === "minimalist" ? whiteMat : woodMat;
      const lowerMat = isAfter && est.styleKey === "minimalist" ? trimMat : accentMat;
      mountOnFront(roomGroup, 1.95, 0.88, 0.46, -1.62, 2.42, backInnerZ, upperMat);
      mountOnFront(roomGroup, 1.95, 0.88, 0.46, 1.62, 2.42, backInnerZ, upperMat);
      mountOnFront(roomGroup, 0.42, 0.75, 0.36, 0, 2.95, backInnerZ, trimMat);
      mountOnFront(roomGroup, 1.02, 0.42, 0.54, 0, 2.38, backInnerZ, trimMat);
      mountOnFront(roomGroup, 5.2, 0.88, 0.68, 0, 0.44, backInnerZ, lowerMat);
      mountOnFront(roomGroup, 5.26, 0.07, 0.74, 0, 0.915, backInnerZ, whiteMat);
      mountOnFront(roomGroup, 5.2, 1.0, 0.03, 0, 1.46, backInnerZ, makeMat(isAfter && est.styleKey === "terracotta-warm" ? "#f3e3d3" : "#f8fafc", { roughness: 0.25 }), false);
      addBox(roomGroup, 2.7, 0.88, 0.98, 0, 0.44, 0.95, woodMat);
      addBox(roomGroup, 2.86, 0.08, 1.12, 0, 0.92, 0.95, whiteMat);
      if (isAfter && est.styleKey === "marble-brass") {
        [-0.7, 0.7].forEach((px) => {
          addCyl(roomGroup, 0.015, 0.015, 1.1, px, 2.8, 0.95, brassMat);
          addCyl(roomGroup, 0.13, 0.13, 0.18, px, 2.18, 0.95, warmLedMat);
        });
      }
    } else if (est.roomType === "Home Office") {
      mountOnFront(roomGroup, 2.2, 0.07, 0.28, 0, 2.18, centerWallFrontZ, woodMat);
      mountOnFront(roomGroup, 2.2, 0.07, 0.28, 0, 1.68, centerWallFrontZ, woodMat);
      addBox(roomGroup, 2.4, 0.08, 0.95, 0, 0.78, -0.55, woodMat);
      addBox(roomGroup, 0.09, 0.74, 0.85, -1.1, 0.37, -0.55, trimMat);
      addBox(roomGroup, 0.09, 0.74, 0.85, 1.1, 0.37, -0.55, trimMat);
      addBox(roomGroup, 0.14, 0.22, 0.14, 0, 0.93, -0.78, trimMat);
      addBox(roomGroup, 1.24, 0.58, 0.05, 0, 1.26, -0.78, makeMat("#18181b"));
      mountOnFront(roomGroup, 1.14, 0.48, 0.015, 0, 1.26, -0.755, makeMat(isAfter ? "#38bdf8" : "#52525b", { emissive: "#0284c7", emissiveIntensity: isAfter ? 0.35 : 0 }), false);
    } else if (est.roomType === "Drawing Room") {
      mountOnFront(roomGroup, 1.6, 1.12, 0.05, 0, 1.9, centerWallFrontZ, isAfter ? brassMat : trimMat);
      mountOnFront(roomGroup, 1.42, 0.94, 0.025, 0, 1.9, centerWallFrontZ + 0.05, accentMat, false);
      addBox(roomGroup, 0.9, 0.42, 2.2, -1.95, 0.21, 0.25, furnMat);
      addBox(roomGroup, 0.2, 0.44, 2.2, -2.32, 0.64, 0.25, accentMat);
      addBox(roomGroup, 0.9, 0.42, 2.2, 1.85, 0.21, 0.25, furnMat);
      addBox(roomGroup, 0.2, 0.44, 2.2, 2.22, 0.64, 0.25, accentMat);
      addBox(roomGroup, 3.2, 0.02, 2.4, -0.05, 0.01, 0.25, accentMat, false);
      addBox(roomGroup, 1.25, 0.38, 0.88, -0.05, 0.21, 0.25, isAfter ? whiteMat : woodMat);
    } else {
      // TV Lounge: Flush-mounted TV & floating console directly into centerWallFrontZ!
      mountOnFront(roomGroup, 2.1, 1.16, 0.06, 0, 1.84, centerWallFrontZ, makeMat("#18181b", { roughness: 0.22 }));
      mountOnFront(roomGroup, 1.96, 1.02, 0.015, 0, 1.84, centerWallFrontZ + 0.06, makeMat("#27272a", { roughness: 0.12 }), false);
      mountOnFront(roomGroup, 2.7, 0.4, 0.44, 0, 0.62, centerWallFrontZ, woodMat);
      if (isAfter) mountOnFront(roomGroup, 2.5, 0.04, 0.36, 0, 0.4, centerWallFrontZ, warmLedMat, false);
      addBox(roomGroup, 3.6, 0.02, 2.4, 0, 0.01, 0.55, accentMat, false);
      addBox(roomGroup, 1.35, 0.34, 0.72, 0, 0.19, 0.15, woodMat);
      addBox(roomGroup, 3.3, 0.42, 0.92, 0, 0.21, 1.46, furnMat);
      addBox(roomGroup, 3.3, 0.54, 0.22, 0, 0.69, 1.86, accentMat);
      addBox(roomGroup, 0.52, 0.3, 0.14, -1.05, 0.57, 1.66, whiteMat);
      addBox(roomGroup, 0.52, 0.3, 0.14, 1.05, 0.57, 1.66, whiteMat);
    }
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
    update: (est) => buildRoom(est, currentModeIsAfter),
    setBeforeAfter: (isAfter) => {
      currentModeIsAfter = isAfter;
      if (lastEstimate) buildRoom(lastEstimate, isAfter);
    },
    setWallsVisible: (visible) => {
      wallsVisible = Boolean(visible);
      if (sideWallsGroup) sideWallsGroup.visible = wallsVisible;
    },
    goToStop: (stopKey) => {
      currentStop = stopKey;
      if (ceilingGroup) ceilingGroup.visible = stopKey !== "dollhouse";
      if (POSES[stopKey]) controller.goToPose(POSES[stopKey]);
    },
    resize,
  };
}

// Expose global bridge for js/app.js
window.Taameer3D = (function () {
  let houseViewer = null;
  let roomViewer = null;

  function ensureHouse() {
    const canvas = document.getElementById("scratch-3d-canvas");
    if (!canvas) return null;
    if (!houseViewer) {
      try {
        houseViewer = createHouse3DViewer(canvas);
      } catch (err) {
        console.warn("WebGL unavailable for 3D house viewer:", err);
        return null;
      }
    }
    return houseViewer;
  }

  function ensureRoom() {
    const canvas = document.getElementById("renovate-3d-canvas");
    if (!canvas) return null;
    if (!roomViewer) {
      try {
        roomViewer = createRoom3DViewer(canvas);
      } catch (err) {
        console.warn("WebGL unavailable for 3D room viewer:", err);
        return null;
      }
    }
    return roomViewer;
  }

  return {
    updateHouse(est) {
      const v = ensureHouse();
      if (v) v.update(est);
    },
    setHouseStop(stopKey) {
      const v = ensureHouse();
      if (v) v.goToStop(stopKey);
    },
    resizeHouse() {
      if (houseViewer) houseViewer.resize();
    },
    updateRoom(est) {
      const v = ensureRoom();
      if (v) v.update(est);
    },
    setRoomBeforeAfter(isAfter) {
      const v = ensureRoom();
      if (v) v.setBeforeAfter(isAfter);
    },
    setRoomWallsVisible(visible) {
      const v = ensureRoom();
      if (v) v.setWallsVisible(visible);
    },
    setRoomStop(stopKey) {
      const v = ensureRoom();
      if (v) v.goToStop(stopKey);
    },
    resizeRoom() {
      if (roomViewer) roomViewer.resize();
    },
  };
})();

window.dispatchEvent(new CustomEvent("taameer-3d-ready"));

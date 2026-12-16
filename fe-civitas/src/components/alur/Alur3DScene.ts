import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

export interface Alur3DController {
  setActiveStage: (stageIndex: number) => void;
  resetCamera: () => void;
  resize: (width: number, height: number) => void;
  start: () => void;
  stop: () => void;
  dispose: () => void;
}

const STATION_X = [-10.5, -3.5, 3.5, 10.5] as const;

/** Durasi perpindahan kamera antar tahap (zoom out lalu zoom in), dalam ms. */
export const STAGE_TRANSITION_MS = 1700;

const _targetPos = new THREE.Vector3();
const _pointerNdc = new THREE.Vector2();

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2") || canvas.getContext("webgl");
    if (!gl) return true;
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || "");
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function createCanvasTexture(
  width: number,
  height: number,
  maxAnisotropy: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (ctx) draw(ctx, width, height);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 18, 128, 128, 122);
    grad.addColorStop(0, "rgba(4, 9, 22, 0.72)");
    grad.addColorStop(0.55, "rgba(4, 9, 22, 0.28)");
    grad.addColorStop(1, "rgba(4, 9, 22, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function roundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  s.moveTo(-hw + r, -hh);
  s.lineTo(hw - r, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + r);
  s.lineTo(hw, hh - r);
  s.quadraticCurveTo(hw, hh, hw - r, hh);
  s.lineTo(-hw + r, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - r);
  s.lineTo(-hw, -hh + r);
  s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return s;
}

function shieldShape(scale = 1): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(0, 1.05 * scale);
  s.lineTo(0.84 * scale, 0.74 * scale);
  s.lineTo(0.84 * scale, 0.08 * scale);
  s.bezierCurveTo(
    0.84 * scale,
    -0.46 * scale,
    0.46 * scale,
    -0.88 * scale,
    0,
    -1.08 * scale,
  );
  s.bezierCurveTo(
    -0.46 * scale,
    -0.88 * scale,
    -0.84 * scale,
    -0.46 * scale,
    -0.84 * scale,
    0.08 * scale,
  );
  s.lineTo(-0.84 * scale, 0.74 * scale);
  s.closePath();
  return s;
}

export function createAlur3DScene(
  container: HTMLElement,
  onSelectStage: (stageIndex: number) => void,
): Alur3DController {
  const isSoftwareGl = detectSoftwareGl();
  const reducedMotion =
    typeof window !== "undefined" &&
    !!window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: "high-performance",
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.setPixelRatio(
    isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
  );
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.style.width = "100%";
  renderer.domElement.style.height = "100%";
  renderer.domElement.style.display = "block";
  renderer.domElement.style.cursor = "grab";
  renderer.domElement.setAttribute("role", "img");
  renderer.domElement.setAttribute(
    "aria-label",
    "Visualisasi 3D 4 tahap alur laporan CIVITAS",
  );
  container.appendChild(renderer.domElement);

  const maxAniso = isSoftwareGl
    ? 1
    : Math.min(8, renderer.capabilities.getMaxAnisotropy());

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b1530);
  scene.fog = new THREE.FogExp2(0x0b1530, 0.02);

  // Procedural studio environment map for PBR specular reflections
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 140);
  camera.position.set(STATION_X[0] + 0.6, 3.6, 8.8);

  const isCoarsePointer =
    typeof window !== "undefined" &&
    !!window.matchMedia &&
    window.matchMedia("(pointer: coarse)").matches;

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = !isSoftwareGl;
  controls.dampingFactor = 0.06;
  controls.enablePan = false;
  // Zoom oleh pengguna dimatikan (wheel dan pinch). Jarak kamera hanya
  // diatur oleh animasi perpindahan tahap, jadi rentang jarak dibuat longgar.
  controls.enableZoom = false;
  controls.minDistance = 3;
  controls.maxDistance = 32;
  controls.minPolarAngle = 0.25;
  controls.maxPolarAngle = Math.PI / 2 - 0.06;
  // Rotasi drag hanya di sekitar sisi depan panggung.
  controls.minAzimuthAngle = -0.65;
  controls.maxAzimuthAngle = 0.65;
  if (isCoarsePointer) {
    // Layar sentuh: tanpa rotasi supaya scroll vertikal halaman tidak terblokir.
    controls.enableRotate = false;
    renderer.domElement.style.touchAction = "pan-y";
    renderer.domElement.style.cursor = "default";
  }
  controls.target.set(STATION_X[0], 1.55, 0);
  controls.update();

  // Balanced 3-point studio rig + dynamic stage spotlight
  const hemi = new THREE.HemisphereLight(0xdce8ff, 0x101c3a, 0.72);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xfff4e2, 1.55);
  keyLight.position.set(8, 14, 10);
  if (!isSoftwareGl) {
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 42;
    keyLight.shadow.camera.left = -18;
    keyLight.shadow.camera.right = 18;
    keyLight.shadow.camera.top = 10;
    keyLight.shadow.camera.bottom = -10;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
  }
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x88b4ff, 0.75);
  rimLight.position.set(-10, 8, -10);
  scene.add(rimLight);

  const stageAccentLight = new THREE.PointLight(0xfca311, 2.4, 15, 1.7);
  stageAccentLight.position.set(STATION_X[0], 4.4, 2.2);
  scene.add(stageAccentLight);

  // Shared PBR Materials
  const navyChassisMat = new THREE.MeshStandardMaterial({
    color: 0x14213d,
    roughness: 0.34,
    metalness: 0.62,
  });
  const deepSlateMat = new THREE.MeshStandardMaterial({
    color: 0x1a2c50,
    roughness: 0.55,
    metalness: 0.25,
  });
  const brushedSteelMat = new THREE.MeshStandardMaterial({
    color: 0xd9e1ee,
    roughness: 0.22,
    metalness: 0.88,
  });
  const amberMetalMat = new THREE.MeshStandardMaterial({
    color: 0xfca311,
    roughness: 0.24,
    metalness: 0.72,
    emissive: 0x8a4e00,
    emissiveIntensity: 0.32,
  });
  const amberGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfca311,
    roughness: 0.2,
    metalness: 0.2,
    emissive: 0xfca311,
    emissiveIntensity: 1.05,
  });
  const greenVerifyMat = new THREE.MeshStandardMaterial({
    color: 0x2e7d5b,
    roughness: 0.28,
    metalness: 0.35,
    emissive: 0x1b5a3e,
    emissiveIntensity: 0.45,
  });
  const whiteMatteMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.45,
    metalness: 0.08,
  });
  const redAlertMat = new THREE.MeshStandardMaterial({
    color: 0xc0392b,
    roughness: 0.3,
    metalness: 0.25,
    emissive: 0x7c1d13,
    emissiveIntensity: 0.45,
  });

  // Architectural Studio Floor & Grid
  const floorGeo = new THREE.PlaneGeometry(140, 140);
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0x0c1733,
    roughness: 0.78,
    metalness: 0.15,
  });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0;
  floor.receiveShadow = !isSoftwareGl;
  scene.add(floor);

  const grid = new THREE.GridHelper(90, 45, 0x243b6b, 0x15254a);
  grid.position.y = 0.015;
  const gridMats = Array.isArray(grid.material)
    ? grid.material
    : [grid.material];
  gridMats.forEach((m) => {
    m.transparent = true;
    m.opacity = 0.35;
    m.polygonOffset = true;
    m.polygonOffsetFactor = -1;
    m.polygonOffsetUnits = -1;
  });
  scene.add(grid);

  const shadowTex = createContactShadowTexture();
  const shadowPlaneMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.72,
  });

  // Civic Pipeline Track connecting Station 01 -> 04
  const trackSpan = STATION_X[3] - STATION_X[0];
  const trackRailGeo = new THREE.BoxGeometry(trackSpan, 0.06, 0.08);
  const railFront = new THREE.Mesh(trackRailGeo, brushedSteelMat);
  railFront.position.set(0, 0.14, 0.24);
  scene.add(railFront);

  const railBack = new THREE.Mesh(trackRailGeo, brushedSteelMat);
  railBack.position.set(0, 0.14, -0.24);
  scene.add(railBack);

  const coreTrack = new THREE.Mesh(
    new THREE.BoxGeometry(trackSpan, 0.04, 0.14),
    new THREE.MeshStandardMaterial({
      color: 0xfca311,
      emissive: 0xfca311,
      emissiveIntensity: 0.65,
      roughness: 0.3,
    }),
  );
  coreTrack.position.set(0, 0.13, 0);
  scene.add(coreTrack);

  // Flowing report data packets along the pipeline
  const packets: Array<{ mesh: THREE.Mesh; offset: number }> = [];
  const packetGeo = new THREE.CapsuleGeometry(0.085, 0.18, 8, 12);
  packetGeo.rotateZ(Math.PI / 2);
  for (let i = 0; i < 8; i++) {
    const pMesh = new THREE.Mesh(packetGeo, amberGlowMat);
    pMesh.position.set(STATION_X[0], 0.28, 0);
    scene.add(pMesh);
    packets.push({ mesh: pMesh, offset: i / 8 });
  }

  // Hit proxies for clicking any station directly in 3D
  const hitProxies: THREE.Mesh[] = [];
  const podiumRings: THREE.MeshStandardMaterial[] = [];

  const stationLabels = [
    { num: "01", label: "KIRIM LAPORAN" },
    { num: "02", label: "SMART TRIAGE" },
    { num: "03", label: "PENANGANAN & SLA" },
    { num: "04", label: "SELESAI & AUDIT" },
  ];

  function createPodium(index: number, accentHex: number): THREE.Group {
    const group = new THREE.Group();
    group.position.set(STATION_X[index], 0, 0);

    // Contact shadow plane flush above floor
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(6.6, 6.6),
      shadowPlaneMat,
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.02;
    group.add(shadow);

    // Outer stepped plinth
    const basePlinth = new THREE.Mesh(
      new THREE.CylinderGeometry(2.55, 2.75, 0.18, 48),
      deepSlateMat,
    );
    basePlinth.position.y = 0.09;
    basePlinth.receiveShadow = !isSoftwareGl;
    group.add(basePlinth);

    // Upper platform deck
    const topDeck = new THREE.Mesh(
      new THREE.CylinderGeometry(2.15, 2.28, 0.18, 48),
      navyChassisMat,
    );
    topDeck.position.y = 0.27;
    topDeck.receiveShadow = !isSoftwareGl;
    group.add(topDeck);

    // Glowing accent collar ring
    const ringMat = new THREE.MeshStandardMaterial({
      color: accentHex,
      emissive: accentHex,
      emissiveIntensity: 0.75,
      roughness: 0.25,
      metalness: 0.4,
    });
    podiumRings.push(ringMat);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(2.2, 0.045, 16, 64),
      ringMat,
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.36;
    group.add(ring);

    // Grounded front stage plaque
    const plaqueTex = createCanvasTexture(512, 128, maxAniso, (ctx, w, h) => {
      ctx.fillStyle = "#14213D";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#FCA311";
      ctx.fillRect(0, 0, 12, h);
      ctx.fillStyle = "#FCA311";
      ctx.font = "700 34px 'JetBrains Mono', monospace";
      ctx.fillText(stationLabels[index].num, 32, 76);
      ctx.fillStyle = "#FFFFFF";
      ctx.font = "700 32px 'Plus Jakarta Sans', sans-serif";
      ctx.fillText(stationLabels[index].label, 104, 76);
    });
    const plaque = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 0.48, 0.08),
      [
        navyChassisMat,
        navyChassisMat,
        navyChassisMat,
        navyChassisMat,
        new THREE.MeshStandardMaterial({ map: plaqueTex, roughness: 0.4 }),
        navyChassisMat,
      ],
    );
    plaque.position.set(0, 0.28, 2.35);
    plaque.rotation.x = -0.55;
    group.add(plaque);

    // Invisible click proxy on layer 1
    const proxy = new THREE.Mesh(
      new THREE.CylinderGeometry(2.6, 2.6, 4.4, 16),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    proxy.position.y = 2.2;
    proxy.userData.stageIndex = index;
    proxy.layers.set(1);
    group.add(proxy);
    hitProxies.push(proxy);

    scene.add(group);
    return group;
  }

  // =========================================================================
  // STATION 01: KIRIM LAPORAN — 3D Civic Terminal + GPS Pin + Emerging Ticket
  // =========================================================================
  const st1Group = createPodium(0, 0xfca311);
  const terminalGroup = new THREE.Group();
  terminalGroup.position.set(-0.35, 2.0, 0);
  terminalGroup.rotation.set(-0.1, 0.24, 0);
  st1Group.add(terminalGroup);

  // Beveled phone/terminal chassis
  const phoneGeo = new THREE.ExtrudeGeometry(roundedRectShape(1.65, 2.75, 0.18), {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 4,
  });
  phoneGeo.center();
  const phoneBody = new THREE.Mesh(phoneGeo, navyChassisMat);
  phoneBody.castShadow = !isSoftwareGl;
  terminalGroup.add(phoneBody);

  // Metallic outer side bezel accent
  const phoneBezel = new THREE.Mesh(
    new THREE.BoxGeometry(1.78, 0.35, 0.06),
    brushedSteelMat,
  );
  phoneBezel.position.set(0, 0.55, 0);
  terminalGroup.add(phoneBezel);

  // Procedural live civic report form screen
  const screenTex = createCanvasTexture(512, 820, maxAniso, (ctx, w, h) => {
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, w, h);

    // Header
    ctx.fillStyle = "#14213D";
    ctx.fillRect(0, 0, w, 108);
    ctx.fillStyle = "#FCA311";
    ctx.fillRect(0, 100, w, 8);
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "800 32px 'Plus Jakarta Sans', sans-serif";
    ctx.fillText("CIVITAS", 34, 62);
    ctx.fillStyle = "rgba(255,255,255,0.75)";
    ctx.font = "600 20px 'Public Sans', sans-serif";
    ctx.fillText("Lapor Cepat · Tanpa Login", 184, 61);

    // Form fields
    ctx.fillStyle = "#6B768C";
    ctx.font = "700 18px sans-serif";
    ctx.fillText("JUDUL LAPORAN", 34, 156);
    ctx.fillStyle = "#F4F6FA";
    ctx.fillRect(34, 170, w - 68, 86);
    ctx.strokeStyle = "#E5E5E5";
    ctx.lineWidth = 3;
    ctx.strokeRect(34, 170, w - 68, 86);
    ctx.fillStyle = "#14213D";
    ctx.font = "700 24px sans-serif";
    ctx.fillText("Kabel PJU putus menjuntai", 52, 208);
    ctx.font = "500 21px sans-serif";
    ctx.fillText("Jl. Pemuda No. 55 · Sekayu", 52, 240);

    // Photo attachment box
    ctx.fillStyle = "#6B768C";
    ctx.font = "700 18px sans-serif";
    ctx.fillText("BUKTI FOTO LAPANGAN", 34, 304);
    ctx.fillStyle = "#14213D";
    ctx.fillRect(34, 318, w - 68, 175);
    // Stylized streetlamp illustration on photo preview
    ctx.fillStyle = "#1E325C";
    ctx.fillRect(46, 330, w - 92, 151);
    ctx.strokeStyle = "#FCA311";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(155, 480);
    ctx.lineTo(155, 360);
    ctx.quadraticCurveTo(155, 340, 210, 345);
    ctx.stroke();
    ctx.fillStyle = "#FCA311";
    ctx.beginPath();
    ctx.arc(216, 348, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#2E7D5B";
    ctx.fillRect(w - 205, 434, 150, 38);
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "700 18px sans-serif";
    ctx.fillText("✓ Terunggah", w - 186, 459);

    // Anonymous toggle
    ctx.fillStyle = "#F4F6FA";
    ctx.fillRect(34, 524, w - 68, 68);
    ctx.fillStyle = "#14213D";
    ctx.font = "700 22px sans-serif";
    ctx.fillText("Mode Pelapor Anonim", 54, 566);
    ctx.fillStyle = "#2E7D5B";
    ctx.beginPath();
    ctx.roundRect(w - 122, 540, 68, 36, 18);
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.arc(w - 72, 558, 13, 0, Math.PI * 2);
    ctx.fill();

    // Primary Amber CTA button
    ctx.fillStyle = "#FCA311";
    ctx.beginPath();
    ctx.roundRect(34, 626, w - 68, 72, 14);
    ctx.fill();
    ctx.fillStyle = "#14213D";
    ctx.font = "800 26px sans-serif";
    ctx.fillText("KIRIM LAPORAN", 150, 671);

    // Footer status
    ctx.fillStyle = "#2E7D5B";
    ctx.font = "700 20px 'JetBrains Mono', monospace";
    ctx.fillText("TIKET OTOMATIS · CIV-2026-001", 86, 756);
  });

  const screenMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.48, 2.48),
    new THREE.MeshStandardMaterial({
      map: screenTex,
      roughness: 0.2,
      metalness: 0.05,
      emissive: 0xffffff,
      emissiveMap: screenTex,
      emissiveIntensity: 0.25,
    }),
  );
  screenMesh.position.z = 0.115;
  terminalGroup.add(screenMesh);

  // Emerging 3D Ticket Pass
  const ticketTex = createCanvasTexture(512, 256, maxAniso, (ctx, w, h) => {
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#FCA311";
    ctx.fillRect(0, 0, w, 44);
    ctx.fillStyle = "#14213D";
    ctx.font = "800 22px 'Plus Jakarta Sans', sans-serif";
    ctx.fillText("TIKET TERBIT · BARU", 24, 30);
    ctx.font = "800 44px 'JetBrains Mono', monospace";
    ctx.fillText("CIV-2026-001", 24, 118);
    ctx.fillStyle = "#4A5568";
    ctx.font = "600 24px sans-serif";
    ctx.fillText("Kabel PJU · Jl. Pemuda No. 55", 24, 166);
    // Mini barcode strips
    ctx.fillStyle = "#14213D";
    for (let x = 24; x < 310; x += 12) {
      ctx.fillRect(x, 196, x % 24 === 0 ? 6 : 3, 36);
    }
    ctx.fillStyle = "#2E7D5B";
    ctx.fillRect(350, 196, 138, 36);
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "700 18px sans-serif";
    ctx.fillText("ANONIM OK", 368, 221);
  });

  const ticketPass = new THREE.Mesh(
    new THREE.BoxGeometry(1.75, 0.88, 0.06),
    [
      amberMetalMat,
      amberMetalMat,
      amberMetalMat,
      amberMetalMat,
      new THREE.MeshStandardMaterial({
        map: ticketTex,
        roughness: 0.3,
        emissive: 0xffffff,
        emissiveMap: ticketTex,
        emissiveIntensity: 0.2,
      }),
      navyChassisMat,
    ],
  );
  ticketPass.position.set(1.25, 3.1, 0.45);
  ticketPass.castShadow = !isSoftwareGl;
  st1Group.add(ticketPass);

  // 3D Sculpted GPS Location Pin
  const pinGroup = new THREE.Group();
  pinGroup.position.set(1.42, 1.45, -0.2);
  st1Group.add(pinGroup);

  const pinHead = new THREE.Mesh(
    new THREE.SphereGeometry(0.36, 24, 24),
    amberMetalMat,
  );
  pinHead.position.y = 0.48;
  pinGroup.add(pinHead);

  const pinTip = new THREE.Mesh(
    new THREE.ConeGeometry(0.32, 0.65, 24),
    amberMetalMat,
  );
  pinTip.rotation.x = Math.PI;
  pinTip.position.y = 0.05;
  pinGroup.add(pinTip);

  const pinHole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.14, 0.74, 20),
    whiteMatteMat,
  );
  pinHole.rotation.x = Math.PI / 2;
  pinHole.position.y = 0.48;
  pinGroup.add(pinHole);

  const pinHalo = new THREE.Mesh(
    new THREE.TorusGeometry(0.45, 0.025, 12, 36),
    amberGlowMat,
  );
  pinHalo.rotation.x = Math.PI / 2;
  pinHalo.position.y = -0.35;
  pinGroup.add(pinHalo);

  // =========================================================================
  // STATION 02: SMART TRIAGE — Analytical Core + 5 Real Agency Satellites
  // =========================================================================
  const st2Group = createPodium(1, 0xfca311);

  const triageCoreGroup = new THREE.Group();
  triageCoreGroup.position.set(0, 2.25, 0);
  st2Group.add(triageCoreGroup);

  const corePoly = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.72, 1),
    new THREE.MeshStandardMaterial({
      color: 0x162952,
      roughness: 0.25,
      metalness: 0.75,
      flatShading: true,
    }),
  );
  corePoly.castShadow = !isSoftwareGl;
  triageCoreGroup.add(corePoly);

  const coreWire = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(0.76, 1)),
    new THREE.LineBasicMaterial({ color: 0xfca311 }),
  );
  triageCoreGroup.add(coreWire);

  const gimbalOuter = new THREE.Mesh(
    new THREE.TorusGeometry(1.12, 0.045, 16, 64),
    amberMetalMat,
  );
  triageCoreGroup.add(gimbalOuter);

  const gimbalInner = new THREE.Mesh(
    new THREE.TorusGeometry(0.94, 0.032, 16, 48),
    brushedSteelMat,
  );
  gimbalInner.rotation.x = Math.PI / 3;
  triageCoreGroup.add(gimbalInner);

  // Floating Triage Telemetry Readout Plate
  const triageReadoutTex = createCanvasTexture(512, 220, maxAniso, (ctx, w, h) => {
    ctx.fillStyle = "#14213D";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#FCA311";
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, w - 8, h - 8);
    ctx.fillStyle = "#FCA311";
    ctx.font = "700 22px 'JetBrains Mono', monospace";
    ctx.fillText("SMART TRIAGE · ATURAN #1", 26, 48);
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "700 28px 'Plus Jakarta Sans', sans-serif";
    ctx.fillText('Cocok: "kabel putus"', 26, 98);
    ctx.fillStyle = "#C0392B";
    ctx.fillRect(26, 126, 200, 44);
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "800 22px sans-serif";
    ctx.fillText("DARURAT · 96/100", 38, 155);
    ctx.fillStyle = "#FCA311";
    ctx.font = "700 22px 'JetBrains Mono', monospace";
    ctx.fillText("→ DISHUB (4 JAM)", 246, 155);
  });

  const triageReadout = new THREE.Mesh(
    new THREE.PlaneGeometry(2.15, 0.92),
    new THREE.MeshBasicMaterial({ map: triageReadoutTex }),
  );
  triageReadout.position.set(0, 3.85, 0);
  st2Group.add(triageReadout);

  // 5 CIVITAS Agency Satellite Towers around podium rim
  const agencyCodes = ["DISHUB", "DPU", "DLH", "SATPOL", "DINSOS"];
  const agencyNodes: Array<{
    group: THREE.Group;
    badge: THREE.Mesh;
    isMatched: boolean;
  }> = [];

  agencyCodes.forEach((code, idx) => {
    const angle = -Math.PI * 0.82 + (idx / (agencyCodes.length - 1)) * Math.PI * 0.82 * 2;
    const radius = 1.78;
    const x = Math.sin(angle) * radius;
    const z = Math.cos(angle) * radius * 0.65 - 0.15;
    const isMatched = code === "DISHUB";

    const nodeGroup = new THREE.Group();
    nodeGroup.position.set(x, 0.36, z);

    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.15, isMatched ? 0.95 : 0.65, 16),
      isMatched ? amberMetalMat : deepSlateMat,
    );
    pillar.position.y = isMatched ? 0.475 : 0.325;
    nodeGroup.add(pillar);

    const badgeTex = createCanvasTexture(256, 110, maxAniso, (ctx, w, h) => {
      ctx.fillStyle = isMatched ? "#FCA311" : "#1B2E58";
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = isMatched ? "#FFFFFF" : "rgba(255,255,255,0.35)";
      ctx.lineWidth = 6;
      ctx.strokeRect(4, 4, w - 8, h - 8);
      ctx.fillStyle = isMatched ? "#14213D" : "#FFFFFF";
      ctx.font = "800 42px 'JetBrains Mono', monospace";
      ctx.textAlign = "center";
      ctx.fillText(code, w / 2, 70);
    });

    const badge = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 0.34, 0.08),
      [
        navyChassisMat,
        navyChassisMat,
        navyChassisMat,
        navyChassisMat,
        new THREE.MeshStandardMaterial({
          map: badgeTex,
          roughness: 0.3,
          emissive: isMatched ? 0xfca311 : 0x000000,
          emissiveIntensity: isMatched ? 0.18 : 0,
        }),
        navyChassisMat,
      ],
    );
    badge.position.y = isMatched ? 1.15 : 0.84;
    nodeGroup.add(badge);

    st2Group.add(nodeGroup);
    agencyNodes.push({ group: nodeGroup, badge, isMatched });
  });

  // Glowing Routing Beam from Triage Core -> Matched DISHUB Tower
  const dishubPos = agencyNodes[0].group.position;
  const beamStart = new THREE.Vector3(0, 2.25, 0);
  const beamEnd = new THREE.Vector3(dishubPos.x, 1.5, dishubPos.z);
  const beamCurve = new THREE.QuadraticBezierCurve3(
    beamStart,
    new THREE.Vector3(dishubPos.x * 0.55, 2.55, dishubPos.z * 0.55),
    beamEnd,
  );
  const beamTube = new THREE.Mesh(
    new THREE.TubeGeometry(beamCurve, 28, 0.036, 10, false),
    amberGlowMat,
  );
  st2Group.add(beamTube);

  const routingOrb = new THREE.Mesh(
    new THREE.SphereGeometry(0.12, 16, 16),
    whiteMatteMat,
  );
  st2Group.add(routingOrb);

  // =========================================================================
  // STATION 03: PENANGANAN & SLA — 3D Civic Chronometer + 3-Zone SLA + PJU Unit
  // =========================================================================
  const st3Group = createPodium(2, 0x2e7d5b);

  const chronoGroup = new THREE.Group();
  chronoGroup.position.set(-0.35, 2.15, 0);
  st3Group.add(chronoGroup);

  // Machined clock body
  const clockBody = new THREE.Mesh(
    new THREE.CylinderGeometry(1.22, 1.26, 0.28, 48),
    navyChassisMat,
  );
  clockBody.rotation.x = Math.PI / 2;
  clockBody.castShadow = !isSoftwareGl;
  chronoGroup.add(clockBody);

  // Brushed outer metallic bezel
  const clockBezel = new THREE.Mesh(
    new THREE.TorusGeometry(1.24, 0.08, 16, 64),
    brushedSteelMat,
  );
  clockBezel.position.z = 0.08;
  chronoGroup.add(clockBezel);

  // Procedural high-contrast SLA dial face
  const dialTex = createCanvasTexture(512, 512, maxAniso, (ctx, w, h) => {
    ctx.fillStyle = "#101D3B";
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, w / 2, 0, Math.PI * 2);
    ctx.fill();

    // Radial ticks
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const r1 = i % 3 === 0 ? 196 : 212;
      const r2 = 232;
      ctx.strokeStyle = i % 3 === 0 ? "#FCA311" : "rgba(255,255,255,0.4)";
      ctx.lineWidth = i % 3 === 0 ? 6 : 3;
      ctx.beginPath();
      ctx.moveTo(w / 2 + Math.cos(a) * r1, h / 2 + Math.sin(a) * r1);
      ctx.lineTo(w / 2 + Math.cos(a) * r2, h / 2 + Math.sin(a) * r2);
      ctx.stroke();
    }

    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(255,255,255,0.72)";
    ctx.font = "700 22px 'Plus Jakarta Sans', sans-serif";
    ctx.fillText("SLA DARURAT · 4 JAM", w / 2, 180);

    ctx.fillStyle = "#FFFFFF";
    ctx.font = "800 50px 'JetBrains Mono', monospace";
    ctx.fillText("01:36:00", w / 2, 318);

    ctx.fillStyle = "#2E7D5B";
    ctx.beginPath();
    ctx.roundRect(w / 2 - 118, 344, 236, 40, 20);
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "700 20px sans-serif";
    ctx.fillText("DIPROSES · 62%", w / 2, 371);
  });

  const dialFace = new THREE.Mesh(
    new THREE.CircleGeometry(1.12, 48),
    new THREE.MeshStandardMaterial({
      map: dialTex,
      roughness: 0.25,
      emissive: 0xffffff,
      emissiveMap: dialTex,
      emissiveIntensity: 0.22,
    }),
  );
  dialFace.position.z = 0.145;
  chronoGroup.add(dialFace);

  // 3-Zone SLA Torus Arcs (Green 0-74%, Amber 75-99%, Red 100%)
  const arcRadius = 1.42;
  const greenArc = new THREE.Mesh(
    new THREE.TorusGeometry(arcRadius, 0.07, 14, 48, Math.PI * 2 * 0.62),
    greenVerifyMat,
  );
  greenArc.rotation.z = Math.PI / 2;
  chronoGroup.add(greenArc);

  const amberArc = new THREE.Mesh(
    new THREE.TorusGeometry(arcRadius, 0.06, 14, 24, Math.PI * 2 * 0.2),
    amberMetalMat,
  );
  amberArc.rotation.z = Math.PI / 2 + Math.PI * 2 * 0.65;
  chronoGroup.add(amberArc);

  const redArc = new THREE.Mesh(
    new THREE.TorusGeometry(arcRadius, 0.06, 14, 20, Math.PI * 2 * 0.1),
    redAlertMat,
  );
  redArc.rotation.z = Math.PI / 2 + Math.PI * 2 * 0.88;
  chronoGroup.add(redArc);

  // Sweeping clock hand pivot
  const handPivot = new THREE.Group();
  handPivot.position.z = 0.175;
  chronoGroup.add(handPivot);

  const minuteHand = new THREE.Mesh(
    new THREE.BoxGeometry(0.065, 0.88, 0.04),
    amberGlowMat,
  );
  minuteHand.position.y = 0.36;
  handPivot.add(minuteHand);

  const centerPinion = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.11, 0.09, 20),
    brushedSteelMat,
  );
  centerPinion.rotation.x = Math.PI / 2;
  chronoGroup.add(centerPinion);

  // Miniature 3D Streetlamp (PJU) Field Unit standing on the right of podium 3
  const pjuGroup = new THREE.Group();
  pjuGroup.position.set(1.42, 0.36, 0.15);
  st3Group.add(pjuGroup);

  const pjuBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.28, 0.22, 16),
    deepSlateMat,
  );
  pjuBase.position.y = 0.11;
  pjuGroup.add(pjuBase);

  const pjuPole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.08, 2.35, 16),
    brushedSteelMat,
  );
  pjuPole.position.y = 1.3;
  pjuGroup.add(pjuPole);

  const pjuArm = new THREE.Mesh(
    new THREE.BoxGeometry(0.65, 0.06, 0.06),
    brushedSteelMat,
  );
  pjuArm.position.set(-0.28, 2.45, 0);
  pjuGroup.add(pjuArm);

  const pjuLamp = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.1, 0.16),
    amberGlowMat,
  );
  pjuLamp.position.set(-0.52, 2.4, 0);
  pjuGroup.add(pjuLamp);

  // =========================================================================
  // STATION 04: SELESAI & AUDIT — 3D SHA-256 Ledger Chain + Verification Shield
  // =========================================================================
  const st4Group = createPodium(3, 0x2e7d5b);

  const blockConfigs = [
    { seq: "#1", event: "CREATED", hash: "a3f9c1d0…7e2b", x: -1.35 },
    { seq: "#2", event: "DIPROSES", hash: "7b0e4d91…91af", x: 0 },
    { seq: "#3", event: "SELESAI", hash: "c81d6a0f…e04f", x: 1.35 },
  ];

  const auditBlocks: THREE.Group[] = [];
  const chainCollars: THREE.Mesh[] = [];

  blockConfigs.forEach((cfg, idx) => {
    const bGroup = new THREE.Group();
    bGroup.position.set(cfg.x, 1.35, 0);

    const faceTex = createCanvasTexture(256, 256, maxAniso, (ctx, w, h) => {
      ctx.fillStyle = "#14213D";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = idx === 2 ? "#2E7D5B" : "#FCA311";
      ctx.fillRect(0, 0, w, 46);
      ctx.fillStyle = idx === 2 ? "#FFFFFF" : "#14213D";
      ctx.font = "800 28px 'JetBrains Mono', monospace";
      ctx.fillText(cfg.seq, 18, 33);
      ctx.font = "700 20px sans-serif";
      ctx.fillText(cfg.event, 86, 31);
      ctx.fillStyle = "rgba(255,255,255,0.65)";
      ctx.font = "700 18px 'JetBrains Mono', monospace";
      ctx.fillText("SHA-256", 18, 108);
      ctx.fillStyle = "#FFFFFF";
      ctx.font = "700 22px 'JetBrains Mono', monospace";
      ctx.fillText(cfg.hash, 18, 152);
      ctx.strokeStyle = "rgba(252,163,17,0.45)";
      ctx.lineWidth = 4;
      ctx.strokeRect(14, 188, w - 28, 44);
      ctx.fillStyle = "#FCA311";
      ctx.font = "700 18px sans-serif";
      ctx.fillText("LOCKED · VALID", 42, 217);
    });

    const blockCube = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, 0.92, 0.92),
      [
        navyChassisMat,
        navyChassisMat,
        amberMetalMat,
        navyChassisMat,
        new THREE.MeshStandardMaterial({
          map: faceTex,
          roughness: 0.3,
          metalness: 0.15,
          emissive: 0xffffff,
          emissiveMap: faceTex,
          emissiveIntensity: 0.18,
        }),
        navyChassisMat,
      ],
    );
    blockCube.castShadow = !isSoftwareGl;
    bGroup.add(blockCube);

    // Metallic top cap bevel
    const cap = new THREE.Mesh(
      new THREE.BoxGeometry(0.98, 0.08, 0.98),
      idx === 2 ? greenVerifyMat : amberMetalMat,
    );
    cap.position.y = 0.48;
    bGroup.add(cap);

    st4Group.add(bGroup);
    auditBlocks.push(bGroup);

    // Link bridges between blocks
    if (idx < 2) {
      const linkX = (cfg.x + blockConfigs[idx + 1].x) / 2;
      const rod = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.06, 0.5, 16),
        amberGlowMat,
      );
      rod.rotation.z = Math.PI / 2;
      rod.position.set(linkX, 1.35, 0);
      st4Group.add(rod);

      const collar = new THREE.Mesh(
        new THREE.TorusGeometry(0.16, 0.035, 12, 24),
        brushedSteelMat,
      );
      collar.rotation.y = Math.PI / 2;
      collar.position.set(linkX, 1.35, 0);
      st4Group.add(collar);
      chainCollars.push(collar);
    }
  });

  // Crowning 3D Extruded Civic Verification Shield
  const shieldGroup = new THREE.Group();
  shieldGroup.position.set(0, 3.05, 0);
  st4Group.add(shieldGroup);

  const shieldGeo = new THREE.ExtrudeGeometry(shieldShape(0.68), {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.035,
    bevelSegments: 4,
  });
  shieldGeo.center();
  const shieldMesh = new THREE.Mesh(shieldGeo, greenVerifyMat);
  shieldMesh.castShadow = !isSoftwareGl;
  shieldGroup.add(shieldMesh);

  // Crisp extruded white checkmark mounted on the shield face
  const checkLeft = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.08, 0.06),
    whiteMatteMat,
  );
  checkLeft.position.set(-0.1, -0.05, 0.11);
  checkLeft.rotation.z = -Math.PI / 4;
  shieldGroup.add(checkLeft);

  const checkRight = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.08, 0.06),
    whiteMatteMat,
  );
  checkRight.position.set(0.11, 0.05, 0.11);
  checkRight.rotation.z = Math.PI / 4;
  shieldGroup.add(checkRight);

  // Orbiting verification halo ring
  const verifyHalo = new THREE.Mesh(
    new THREE.TorusGeometry(0.95, 0.025, 12, 48),
    amberGlowMat,
  );
  verifyHalo.rotation.x = Math.PI / 2.6;
  shieldGroup.add(verifyHalo);

  // =========================================================================
  // Camera Glide, Interaction & Render Loop (Software-WebGL Paced)
  // =========================================================================
  interface CameraTransition {
    t: number;
    fromPos: THREE.Vector3;
    toPos: THREE.Vector3;
    fromLook: THREE.Vector3;
    toLook: THREE.Vector3;
    pull: number;
  }

  let activeStage = 0;
  let transition: CameraTransition | null = null;
  let userDragging = false;
  let elapsed = 0;
  let running = false;
  let frameId = 0;
  let lastNow = performance.now();

  const onControlsStart = () => {
    userDragging = true;
    transition = null;
    if (!isCoarsePointer) renderer.domElement.style.cursor = "grabbing";
  };
  const onControlsEnd = () => {
    userDragging = false;
    if (!isCoarsePointer) renderer.domElement.style.cursor = "grab";
  };
  controls.addEventListener("start", onControlsStart);
  controls.addEventListener("end", onControlsEnd);

  // Click raycasting on station hit proxies (layer 1)
  const raycaster = new THREE.Raycaster();
  raycaster.layers.set(1);
  let pointerDownPos = { x: 0, y: 0 };

  const onPointerDown = (e: PointerEvent) => {
    pointerDownPos = { x: e.clientX, y: e.clientY };
  };
  const onPointerUp = (e: PointerEvent) => {
    const dx = e.clientX - pointerDownPos.x;
    const dy = e.clientY - pointerDownPos.y;
    if (Math.hypot(dx, dy) > 8) return; // Ignore drags
    const rect = renderer.domElement.getBoundingClientRect();
    _pointerNdc.set(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1,
    );
    raycaster.setFromCamera(_pointerNdc, camera);
    const hits = raycaster.intersectObjects(hitProxies, false);
    if (hits.length > 0) {
      const idx = hits[0].object.userData.stageIndex;
      if (typeof idx === "number") {
        onSelectStage(idx);
      }
    }
  };
  renderer.domElement.addEventListener("pointerdown", onPointerDown);
  renderer.domElement.addEventListener("pointerup", onPointerUp);

  // Posisi kamera standar per tahap. Jaraknya menyesuaikan rasio kanvas supaya
  // satu stasiun selalu utuh, baik di layar lebar maupun sempit.
  function stagePreset(stageIndex: number) {
    const sx = STATION_X[stageIndex];
    const camZ = THREE.MathUtils.clamp(7.7 / (camera.aspect * 0.7279), 8.2, 15);
    const camY = 3.55 + (camZ - 8.4) * 0.25;
    return {
      pos: new THREE.Vector3(sx + 0.45, camY, camZ),
      look: new THREE.Vector3(sx, 1.65, 0),
    };
  }

  function snapToPreset() {
    const p = stagePreset(activeStage);
    camera.position.copy(p.pos);
    controls.target.copy(p.look);
    controls.update();
  }

  function renderOnce() {
    updateScene(0.016);
    renderer.render(scene, camera);
  }

  // Perpindahan dua fase: kamera menjauh (zoom out) sambil bergeser ke
  // stasiun berikutnya, lalu mendekat (zoom in) tepat di stasiun tujuan.
  function beginTransition(nextIndex: number, prevIndex: number) {
    transition = null;
    if (reducedMotion) {
      snapToPreset();
      if (running) renderOnce();
      return;
    }
    const preset = stagePreset(nextIndex);
    const gap = Math.abs(nextIndex - prevIndex);
    transition = {
      t: 0,
      fromPos: camera.position.clone(),
      toPos: preset.pos,
      fromLook: controls.target.clone(),
      toLook: preset.look,
      pull: gap === 0 ? 1.6 : 3.2 + 1.7 * gap,
    };
  }

  function setActiveStage(stageIndex: number) {
    const next = Math.max(0, Math.min(3, stageIndex));
    if (next === activeStage) return;
    const prev = activeStage;
    activeStage = next;
    beginTransition(next, prev);
  }

  function resetCamera() {
    beginTransition(activeStage, activeStage);
  }

  function resize(width: number, height: number) {
    const safeW = Math.max(1, Math.round(width));
    const safeH = Math.max(1, Math.round(height));
    camera.aspect = safeW / safeH;
    camera.updateProjectionMatrix();
    renderer.setSize(safeW, safeH, false);
    if (!transition && !userDragging) snapToPreset();
    // Mode reduced-motion tidak punya loop render, jadi gambar ulang manual.
    if (running && reducedMotion) renderOnce();
  }

  function updateScene(dt: number) {
    if (!reducedMotion) {
      elapsed += dt;
    }

    const sx = STATION_X[activeStage];

    // Smoothly glide spotlight toward active station
    stageAccentLight.position.x = THREE.MathUtils.damp(
      stageAccentLight.position.x,
      sx,
      4.5,
      dt,
    );

    // Perpindahan kamera antar tahap: zoom out lalu zoom in
    if (transition && !userDragging) {
      transition.t = Math.min(
        1,
        transition.t + (dt * 1000) / STAGE_TRANSITION_MS,
      );
      const e = easeInOutCubic(transition.t);
      const bump = Math.sin(Math.PI * e); // 0 -> 1 -> 0
      camera.position.lerpVectors(transition.fromPos, transition.toPos, e);
      camera.position.z += bump * transition.pull;
      camera.position.y += bump * transition.pull * 0.35;
      controls.target.lerpVectors(transition.fromLook, transition.toLook, e);
      if (transition.t >= 1) transition = null;
    }

    controls.update();

    // Podium glow highlight for active station
    podiumRings.forEach((mat, idx) => {
      const targetIntensity = idx === activeStage ? 1.15 : 0.3;
      mat.emissiveIntensity = THREE.MathUtils.damp(
        mat.emissiveIntensity,
        targetIntensity,
        5,
        dt,
      );
    });

    // Station 01 animation: terminal hover + emerging ticket + GPS halo
    terminalGroup.rotation.y = 0.24 + Math.sin(elapsed * 0.85) * 0.12;
    terminalGroup.position.y = 2.0 + Math.sin(elapsed * 1.1) * 0.06;
    ticketPass.position.y = 3.08 + Math.sin(elapsed * 1.55) * 0.12;
    ticketPass.rotation.y = -0.18 + Math.sin(elapsed * 0.9) * 0.08;
    pinGroup.position.y = 1.45 + Math.sin(elapsed * 1.9 + 0.6) * 0.1;
    const haloScale = 0.85 + ((elapsed * 0.7) % 1) * 0.55;
    pinHalo.scale.setScalar(haloScale);

    // Station 02 animation: analytical triage core + gimbals + routing orb
    corePoly.rotation.y = elapsed * 0.55;
    corePoly.rotation.x = Math.sin(elapsed * 0.4) * 0.22;
    coreWire.rotation.copy(corePoly.rotation);
    gimbalOuter.rotation.x = elapsed * 0.7;
    gimbalOuter.rotation.y = elapsed * 0.35;
    gimbalInner.rotation.y = -elapsed * 0.85;
    triageReadout.lookAt(camera.position);

    const beamT = (elapsed * 0.55) % 1;
    beamCurve.getPoint(beamT, routingOrb.position);

    agencyNodes.forEach((n, idx) => {
      if (n.isMatched) {
        n.badge.position.y = 1.15 + Math.sin(elapsed * 2.4) * 0.07;
      } else {
        n.badge.position.y = 0.84 + Math.sin(elapsed * 1.2 + idx) * 0.025;
      }
      n.badge.lookAt(camera.position.x, n.badge.getWorldPosition(_targetPos).y, camera.position.z);
    });

    // Station 03 animation: sweeping chronometer hand + gentle streetlamp glow
    handPivot.rotation.z = -elapsed * 0.75;
    chronoGroup.rotation.y = Math.sin(elapsed * 0.6) * 0.12;

    // Station 04 animation: floating hash chain blocks + rotating collars + verification shield
    auditBlocks.forEach((b, idx) => {
      b.position.y = 1.35 + Math.sin(elapsed * 1.35 + idx * 0.9) * 0.06;
    });
    chainCollars.forEach((c, idx) => {
      c.rotation.x = elapsed * (1.2 + idx * 0.3);
    });
    shieldGroup.position.y = 3.05 + Math.sin(elapsed * 1.4) * 0.08;
    shieldGroup.rotation.y = Math.sin(elapsed * 0.8) * 0.22;
    verifyHalo.rotation.z = elapsed * 0.9;

    // Continuous data packets flowing along civic pipeline
    packets.forEach((p) => {
      const t = (p.offset + elapsed * 0.07) % 1;
      const px = STATION_X[0] + t * trackSpan;
      const py = 0.26 + Math.abs(Math.sin(t * Math.PI * 3)) * 0.18;
      p.mesh.position.set(px, py, 0);
    });
  }

  function afterDraw(cb: () => void) {
    const gl = renderer.getContext() as WebGL2RenderingContext;
    if (gl && typeof gl.fenceSync === "function") {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (!running) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    } else {
      frameId = window.setTimeout(cb, 80);
    }
  }

  function tick() {
    if (!running) return;
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
    lastNow = now;

    updateScene(dt);
    renderer.render(scene, camera);

    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }
  }

  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }

  function start() {
    if (running) return;
    running = true;
    lastNow = performance.now();
    if (reducedMotion) {
      updateScene(0.016);
      renderer.render(scene, camera);
      return;
    }
    if (isSoftwareGl) {
      tick();
    } else {
      frameId = requestAnimationFrame(tick);
    }
  }

  function stop() {
    running = false;
    cancelAnimationFrame(frameId);
    clearTimeout(frameId);
  }

  function dispose() {
    stop();
    controls.removeEventListener("start", onControlsStart);
    controls.removeEventListener("end", onControlsEnd);
    renderer.domElement.removeEventListener("pointerdown", onPointerDown);
    renderer.domElement.removeEventListener("pointerup", onPointerUp);
    controls.dispose();

    scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        const mats = Array.isArray(mesh.material)
          ? mesh.material
          : [mesh.material];
        mats.forEach((m) => {
          if (!m) return;
          const std = m as THREE.MeshStandardMaterial;
          std.map?.dispose();
          std.emissiveMap?.dispose();
          m.dispose();
        });
      }
    });

    envTex.dispose();
    shadowTex.dispose();
    renderer.dispose();
    if (renderer.domElement.parentNode === container) {
      container.removeChild(renderer.domElement);
    }
  }

  return {
    setActiveStage,
    resetCamera,
    resize,
    start,
    stop,
    dispose,
  };
}
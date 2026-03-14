/**
 * viewer.js — Three.js Integration for EduViz
 * Blender-inspired dark viewport with infinite grid + floating control panel
 */

let scene, camera, renderer, controls, currentModel;
let gridHelper, fineGrid;
let isWireframe = false;
let isAutoRotate = false;
let storedCamPos = null;
let storedTarget = null;

// New interaction state
let raycaster = new THREE.Raycaster();
let mouse = new THREE.Vector2();
let partsData = [];
let isExploded = false;
let originalPositions = new Map();
let highlightedPart = null;
let currentModelPath = null;

// ── Per-model explosion distance config ──────────────────
// Each model can have its own explosion distance tuned independently.
// Key = model path (as it appears in the API), value = explosion distance in world units.
const MODEL_EXPLODE_CONFIG = {
  '/models/dc_motor.glb': { dist: 50, yBias: 0.4 },  // small model — wide spread
  '/models/transistor.glb': { dist: 3.5, yBias: 2.5 },  // needs strong upward lift
  '/models/jet_engine.glb': { dist: 7.0, yBias: 2.5 },  // huge model — strong upward lift
  '/models/esp32.glb': { dist: 2.0, yBias: 0.5 },
  '/models/v6_car_engine_with_engine_morethem.glb': { dist: 6.0, yBias: 0.6 },
};
const DEFAULT_EXPLODE_DIST = 4.0;
const DEFAULT_EXPLODE_YBIAS = 0.4;

// ── Per-model part names config ──────────────────────
// Key = model path, value = object where keys are part index numbers (as strings)
// and values are { name, desc } for the right panel.
const MODEL_PARTS_CONFIG = {
  '/models/dc_motor.glb': {
    1: { name: 'Cover Metal (Lid)', desc: 'The outer metal cover or lid that encloses and protects the internal components of the motor from dust and physical damage.' },
    5: { name: 'End Housing', desc: 'The rear end cap that supports the motor shaft bearing and closes off the back of the motor casing.' },
    6: { name: 'Rotor (Commutator & Armature)', desc: 'The rotating core of the motor. The armature carries current-bearing coils that interact with the magnetic field to produce rotation, while the commutator reverses current direction to keep rotation consistent.', jsonId: ['rotor'] },
    7: { name: 'Stationary Magnets', desc: 'Permanent magnets fixed inside the motor casing that create the static magnetic field the rotor armature pushes against to generate torque.', jsonId: ['stator'] },
    8: { name: 'Screw', desc: 'A fastening screw that holds the motor casing and end housing together securely.' },
    9: { name: 'Screw', desc: 'A fastening screw that holds the motor casing and end housing together securely.' },
  },
  '/models/jet_engine.glb': {
    1: { name: 'Rear Engine Mount', desc: 'The structural attachment point at the rear of the engine that connects it to the aircraft pylon or airframe, absorbing thrust and vertical loads.' },
    2: { name: 'Fan Bleed Port', desc: 'An opening that extracts a small portion of fan air for secondary uses such as aircraft pressurisation, cooling, or anti-icing systems.' },
    3: { name: 'Customer Bleed Port', desc: 'A dedicated port where compressed air is tapped from the engine and supplied to aircraft systems such as cabin air conditioning and pneumatic systems.' },
    4: { name: 'Engine Forward Mount', desc: 'The front structural mount that connects the engine to the aircraft pylon, carrying lateral and vertical loads while allowing controlled axial movement.' },
    5: { name: 'Inlet Mount Flange', desc: 'The mounting ring at the very front of the engine where the intake cowling or nacelle inlet attach, sealing and aligning the airflow path into the fan.' },
    7: { name: 'Fuel Inlet Port', desc: 'The connection point where fuel is delivered from the aircraft fuel system into the engine fuel control unit and then to the combustion chamber injectors.' },
    10: { name: 'Fan', desc: 'The large multi-blade front fan that draws in massive volumes of air. Most of this air bypasses the core and is expelled directly for thrust, while the rest enters the compressor stages.', jsonId: ['fan'] },
  },
  '/models/transistor.glb': {
    1: { name: 'Epoxy Resin Package', desc: 'The black plastic or epoxy casing that encapsulates and hermetically seals the delicate semiconductor die inside, protecting it from moisture, dust, and physical damage.', jsonId: ['package'] },
    2: { name: 'Semiconductor Body (B / E / C)', desc: 'The combined Base, Emitter, and Collector semiconductor structure. The Base controls current flow, the Emitter is the source of charge carriers, and the Collector gathers them — together they amplify or switch electrical signals.', jsonId: ['base', 'collector', 'emitter'] },
  },
};

const viewerSlot = document.getElementById('viewer-slot');
const placeholder = document.getElementById('viewer-placeholder');

/* ════════════════════════════════════════════════════════
   INJECTED STYLES  (viewer-scoped, keeps styles.css clean)
════════════════════════════════════════════════════════ */
function injectStyles() {
  if (document.getElementById('viewer-styles')) return;
  const s = document.createElement('style');
  s.id = 'viewer-styles';
  s.textContent = `
    /* Dark Blender-like viewport background */
    #viewer-slot { background: #1a1d23 !important; }

    /* Placeholder must sit above the canvas */
    #viewer-placeholder {
      position: relative;
      z-index: 2;
    }

    /* ── Floating control panel ─────────────────────── */
    #viewer-controls {
      position: absolute;
      top: 12px;
      right: 12px;
      z-index: 10;
      display: flex;
      flex-direction: column;
      gap: 6px;
      pointer-events: all;
      user-select: none;
    }

    .vc-group {
      background: rgba(14, 16, 21, 0.80);
      border: 1px solid rgba(255,255,255,0.07);
      border-radius: 10px;
      backdrop-filter: blur(14px);
      -webkit-backdrop-filter: blur(14px);
      padding: 5px;
      display: flex;
      flex-direction: column;
      gap: 1px;
      min-width: 120px;
    }

    .vc-group-label {
      font-family: 'Space Mono', monospace;
      font-size: 0.52rem;
      text-transform: uppercase;
      letter-spacing: 0.12em;
      color: rgba(255,255,255,0.22);
      padding: 3px 9px 4px;
    }

    .vc-sep {
      height: 1px;
      background: rgba(255,255,255,0.06);
      margin: 2px 4px;
    }

    .vc-btn {
      display: flex;
      align-items: center;
      gap: 7px;
      padding: 6px 9px;
      border: none;
      border-radius: 6px;
      background: transparent;
      color: rgba(255,255,255,0.55);
      font-family: 'Space Mono', monospace;
      font-size: 0.61rem;
      letter-spacing: 0.03em;
      cursor: pointer;
      transition: background 0.14s, color 0.14s;
      white-space: nowrap;
      text-align: left;
      width: 100%;
      line-height: 1;
    }
    .vc-btn svg {
      width: 12px;
      height: 12px;
      flex-shrink: 0;
      opacity: 0.65;
      transition: opacity 0.14s;
    }
    .vc-btn:hover {
      background: rgba(255,255,255,0.07);
      color: rgba(255,255,255,0.9);
    }
    .vc-btn:hover svg { opacity: 1; }
    .vc-btn:active { background: rgba(255,255,255,0.12); }

    /* Active / toggled state */
    .vc-btn.is-active {
      background: rgba(59,111,212,0.22);
      color: #7aa4f4;
    }
    .vc-btn.is-active svg { opacity: 1; color: #7aa4f4; }

    /* ── Bottom hint bar ────────────────────────────── */
    #viewer-hint {
      position: absolute;
      bottom: 10px;
      left: 50%;
      transform: translateX(-50%);
      font-family: 'Space Mono', monospace;
      font-size: 0.57rem;
      color: rgba(255,255,255,0.18);
      letter-spacing: 0.05em;
      pointer-events: none;
      white-space: nowrap;
    }

    /* ── Axis badge (bottom-left) ───────────────────── */
    #viewer-axes-badge {
      position: absolute;
      bottom: 12px;
      left: 12px;
      width: 60px;
      height: 60px;
      pointer-events: none;
      z-index: 10;
    }
  `;
  document.head.appendChild(s);
}

/* ════════════════════════════════════════════════════════
   CONTROL PANEL  DOM + EVENT WIRING
════════════════════════════════════════════════════════ */
function createControlPanel() {
  const panel = document.createElement('div');
  panel.id = 'viewer-controls';
  panel.innerHTML = `
    <!-- Camera group -->
    <div class="vc-group">
      <div class="vc-group-label">Camera</div>
      <button class="vc-btn" id="vc-reset" title="Reset camera">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>
        </svg>Reset
      </button>
      <div class="vc-sep"></div>
      <button class="vc-btn vc-view" id="vc-front" title="Front view">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
          <rect x="3" y="3" width="18" height="18" rx="2"/>
          <path d="M3 9h18M3 15h18"/>
        </svg>Front
      </button>
      <button class="vc-btn vc-view" id="vc-top" title="Top view">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
          <rect x="3" y="3" width="18" height="18" rx="2"/>
          <path d="M9 3v18M15 3v18"/>
        </svg>Top
      </button>
      <button class="vc-btn vc-view" id="vc-side" title="Side view">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
          <rect x="3" y="3" width="18" height="18" rx="2"/>
          <path d="M12 3v18M3 12h18"/>
        </svg>Side
      </button>
    </div>

    <!-- Display group -->
    <div class="vc-group">
      <div class="vc-group-label">Display</div>
      <button class="vc-btn" id="vc-wireframe" title="Toggle wireframe">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/>
        </svg>Wireframe
      </button>
      <button class="vc-btn is-active" id="vc-grid" title="Toggle grid">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/>
          <rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/>
        </svg>Grid
      </button>
      <button class="vc-btn" id="vc-autorotate" title="Toggle auto-rotate">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
          <path d="M21.5 2v6h-6M2.5 22v-6h6M2 11.5a10 10 0 0 1 18.8-4.3M22 12.5a10 10 0 0 1-18.8 4.3"/>
        </svg>Auto-Rotate
      </button>
    </div>

    <!-- Zoom group -->
    <div class="vc-group">
      <div class="vc-group-label">Zoom</div>
      <button class="vc-btn" id="vc-zoom-in" title="Zoom in">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
          <circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35M11 8v6M8 11h6"/>
        </svg>Zoom In
      </button>
      <button class="vc-btn" id="vc-zoom-out" title="Zoom out">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
          <circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35M8 11h6"/>
        </svg>Zoom Out
      </button>
    </div>

    <!-- Actions group -->
    <div class="vc-group">
      <div class="vc-group-label">Actions</div>
      <button class="vc-btn" id="vc-split" title="Split Parts">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M4 4h16v16H4V4z"/>
        </svg><span id="split-text">Split Parts</span>
      </button>
    </div>
  `;
  viewerSlot.appendChild(panel);

  // Hint bar
  const hint = document.createElement('div');
  hint.id = 'viewer-hint';
  hint.textContent = 'Drag to orbit · Scroll to zoom · Right-drag to pan';
  viewerSlot.appendChild(hint);

  // Wire buttons
  document.getElementById('vc-reset').addEventListener('click', resetCamera);
  document.getElementById('vc-wireframe').addEventListener('click', toggleWireframe);
  document.getElementById('vc-grid').addEventListener('click', toggleGrid);
  document.getElementById('vc-autorotate').addEventListener('click', toggleAutoRotate);
  document.getElementById('vc-zoom-in').addEventListener('click', () => zoomStep(-1));
  document.getElementById('vc-zoom-out').addEventListener('click', () => zoomStep(1));
  document.getElementById('vc-front').addEventListener('click', () => setView('front'));
  document.getElementById('vc-top').addEventListener('click', () => setView('top'));
  document.getElementById('vc-side').addEventListener('click', () => setView('side'));
  document.getElementById('vc-split').addEventListener('click', toggleSplit);
}

/* ════════════════════════════════════════════════════════
   CAMERA HELPERS
════════════════════════════════════════════════════════ */

/** Smooth cubic-ease camera transition */
function animateCameraTo(newPos, newTarget, duration = 550) {
  const startPos = camera.position.clone();
  const startTarget = controls.target.clone();
  const t0 = performance.now();

  (function step(now) {
    const p = Math.min((now - t0) / duration, 1);
    const eased = 1 - Math.pow(1 - p, 3);   // cubic ease-out
    camera.position.lerpVectors(startPos, newPos, eased);
    controls.target.lerpVectors(startTarget, newTarget, eased);
    controls.update();
    if (p < 1) requestAnimationFrame(step);
  })(t0);
}

function resetCamera() {
  if (!storedCamPos) {
    animateCameraTo(new THREE.Vector3(0, 2, 5), new THREE.Vector3(0, 0, 0));
    return;
  }
  animateCameraTo(storedCamPos.clone(), storedTarget.clone());
}

function zoomStep(dir) {
  if (!camera || !controls) return;
  const direction = camera.position.clone().sub(controls.target).normalize();
  camera.position.addScaledVector(direction, dir * 0.7);
  controls.update();
}

function setView(view) {
  if (!camera || !controls) return;
  const dist = Math.max(camera.position.distanceTo(controls.target), 0.5);
  const target = controls.target.clone();
  let newPos;
  if (view === 'front') newPos = new THREE.Vector3(target.x, target.y, target.z + dist);
  if (view === 'top') newPos = new THREE.Vector3(target.x, target.y + dist, target.z + 0.001);
  if (view === 'side') newPos = new THREE.Vector3(target.x + dist, target.y, target.z);
  if (newPos) animateCameraTo(newPos, target);
}

/* ════════════════════════════════════════════════════════
   TOGGLE HELPERS
════════════════════════════════════════════════════════ */
function toggleWireframe() {
  isWireframe = !isWireframe;
  document.getElementById('vc-wireframe')?.classList.toggle('is-active', isWireframe);
  if (!currentModel) return;
  currentModel.traverse(obj => {
    if (obj.isMesh) obj.material.wireframe = isWireframe;
  });
}

function toggleGrid() {
  if (!gridHelper) return;
  const next = !gridHelper.visible;
  gridHelper.visible = next;
  fineGrid.visible = next;
  document.getElementById('vc-grid')?.classList.toggle('is-active', next);
}

function toggleAutoRotate() {
  isAutoRotate = !isAutoRotate;
  controls.autoRotate = isAutoRotate;
  document.getElementById('vc-autorotate')?.classList.toggle('is-active', isAutoRotate);
}

function toggleSplit() {
  if (!currentModel) return;
  isExploded = !isExploded;

  const splitBtn = document.getElementById('vc-split');
  const splitText = document.getElementById('split-text');

  if (isExploded) {
    if (splitBtn) splitBtn.classList.add('is-active');
    if (splitText) splitText.textContent = "Assemble Parts";
  } else {
    if (splitBtn) splitBtn.classList.remove('is-active');
    if (splitText) splitText.textContent = "Split Parts";
  }

  // Find center of whole model in world space
  const box = new THREE.Box3().setFromObject(currentModel);
  const center = box.getCenter(new THREE.Vector3());

  // Look up per-model explosion config, fallback to defaults
  const config = MODEL_EXPLODE_CONFIG[currentModelPath] || {};
  const explosionDist = config.dist ?? DEFAULT_EXPLODE_DIST;
  const explosionYBias = config.yBias ?? DEFAULT_EXPLODE_YBIAS;

  currentModel.traverse((child) => {
    if (child.isMesh) {
      if (isExploded) {
        const originalPos = originalPositions.get(child.uuid);
        if (originalPos) {
          // Get the world-space center of this specific part for a reliable direction vector
          const childBox = new THREE.Box3().setFromObject(child);
          const childCenter = childBox.getCenter(new THREE.Vector3());

          // Direction is strictly outwards from the model's world-space center
          let dir = new THREE.Vector3().subVectors(childCenter, center).normalize();

          if (dir.lengthSq() < 0.001) {
            dir.set(0, 1, 0); // fallback for perfectly centered parts
          }

          // Per-model upward bias so parts don't sink through the floor
          if (dir.y < 0.2) dir.y += explosionYBias;
          dir.normalize();

          // Apply the clamped explosion distance
          const targetPos = originalPos.clone().add(dir.multiplyScalar(explosionDist));

          // Hard floor so nothing goes below the grid
          if (targetPos.y < 0) targetPos.y = explosionDist * 0.2;

          child.userData.targetPosition = targetPos;
        }
      } else {
        // Return to original assembled position
        const originalPos = originalPositions.get(child.uuid);
        if (originalPos) {
          child.userData.targetPosition = originalPos.clone();
        }
      }
    }
  });
}

function onMouseClick(event) {
  if (!currentModel || !renderer) return;

  // Calculate mouse position in normalized device coordinates
  const rect = renderer.domElement.getBoundingClientRect();
  mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

  raycaster.setFromCamera(mouse, camera);
  const intersects = raycaster.intersectObject(currentModel, true);

  if (intersects.length > 0) {
    const clickedMesh = intersects[0].object;
    if (clickedMesh.userData && clickedMesh.userData.partId) {

      // Remove highlight from previous part
      if (highlightedPart && highlightedPart !== clickedMesh) {
        if (highlightedPart.material && highlightedPart.material.emissive) {
          highlightedPart.material.emissive.copy(highlightedPart.userData.originalEmissive);
        }
      }

      // Apply highlight to new part
      highlightedPart = clickedMesh;
      if (clickedMesh.material && clickedMesh.material.emissive) {
        // Highlight with a glowing blue/cyan color
        clickedMesh.material.emissive.setHex(0x3b6fd4);
      }

      const partId = clickedMesh.userData.partId;
      const partInfo = partsData.find(p => p.id === partId);

      if (partInfo) {
        const titleEl = document.getElementById('overlay-title');
        const descEl = document.getElementById('overlay-desc');

        if (titleEl) {
          // Setting just the number as the title string
          titleEl.textContent = partInfo.name;
          titleEl.style.color = '#7aa4f4';
          titleEl.style.transition = 'none';
          titleEl.style.transform = 'scale(1.05)';
          setTimeout(() => {
            titleEl.style.transition = 'transform 0.3s ease';
            titleEl.style.transform = 'scale(1)';
          }, 50);
        }
        if (descEl) descEl.textContent = partInfo.functionDesc;
      }
    }
  }
}

/* ════════════════════════════════════════════════════════
   THREE.JS CORE INIT
════════════════════════════════════════════════════════ */
function initThreeJS() {
  /* ── Scene ─────────────────────────────────────────── */
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1a1d23);    // dark blue-grey
  scene.fog = new THREE.FogExp2(0x1a1d23, 0.016);  // subtle depth fog

  /* ── Camera ─────────────────────────────────────────── */
  camera = new THREE.PerspectiveCamera(
    45,
    viewerSlot.clientWidth / viewerSlot.clientHeight,
    0.05,
    300
  );
  camera.position.set(0, 2, 5);

  /* ── Renderer ───────────────────────────────────────── */
  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(viewerSlot.clientWidth, viewerSlot.clientHeight);
  renderer.setPixelRatio(window.devicePixelRatio);
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;

  const canvas = renderer.domElement;
  canvas.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;z-index:1;';
  viewerSlot.appendChild(canvas);

  /* ── OrbitControls ──────────────────────────────────── */
  controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.055;
  controls.autoRotateSpeed = 1.4;
  controls.minDistance = 0.3;
  controls.maxDistance = 80;

  /* ── Blender-style double grid ──────────────────────── */
  // Coarse grid — accent-blue center lines, dark grid lines
  gridHelper = new THREE.GridHelper(60, 30, 0x3b6fd4, 0x2a2e38);
  gridHelper.position.y = 0;
  gridHelper.material.opacity = 0.65;
  gridHelper.material.transparent = true;
  scene.add(gridHelper);

  // Fine overlay grid — very subtle subdivision
  fineGrid = new THREE.GridHelper(60, 120, 0x252830, 0x252830);
  fineGrid.position.y = 0.001;
  fineGrid.material.opacity = 0.30;
  fineGrid.material.transparent = true;
  scene.add(fineGrid);

  /* ── World axes ─────────────────────────────────────── */
  const axes = new THREE.AxesHelper(1.4);
  axes.position.y = 0.002;
  scene.add(axes);

  /* ── Lights — tuned for dark scene ─────────────────── */
  scene.add(new THREE.AmbientLight(0xffffff, 0.40));

  const key = new THREE.DirectionalLight(0xffffff, 0.95);
  key.position.set(5, 10, 7.5);
  scene.add(key);

  const fill = new THREE.DirectionalLight(0x6080ff, 0.30);
  fill.position.set(-5, 3, -5);
  scene.add(fill);

  const rim = new THREE.DirectionalLight(0xffffff, 0.22);
  rim.position.set(0, -5, -5);
  scene.add(rim);

  /* ── UI ─────────────────────────────────────────────── */
  injectStyles();
  createControlPanel();

  viewerSlot.addEventListener('click', onMouseClick, false);

  window.addEventListener('resize', onWindowResize);
  animate();
}

/* ════════════════════════════════════════════════════════
   RENDER LOOP
════════════════════════════════════════════════════════ */
function onWindowResize() {
  if (!renderer || !camera || !viewerSlot) return;
  camera.aspect = viewerSlot.clientWidth / viewerSlot.clientHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(viewerSlot.clientWidth, viewerSlot.clientHeight);
}

function animate() {
  requestAnimationFrame(animate);
  if (controls) controls.update();

  if (currentModel) {
    currentModel.traverse((child) => {
      // Smoothly interpolate towards target position
      if (child.isMesh && child.userData && child.userData.targetPosition) {
        child.position.lerp(child.userData.targetPosition, 0.08);
      }
    });
  }

  if (renderer && scene && camera) renderer.render(scene, camera);
}

/* ════════════════════════════════════════════════════════
   MODEL LOADING
════════════════════════════════════════════════════════ */
function loadModel(modelPath) {
  if (currentModel) {
    scene.remove(currentModel);
    currentModel = null;
  }

  // Reset display toggles for the fresh model
  isWireframe = false;
  document.getElementById('vc-wireframe')?.classList.remove('is-active');

  const loader = new THREE.GLTFLoader();
  const baseUrl = (window.EDUVIZ_API || 'http://localhost:5000').replace(/\/$/, '');

  loader.load(
    baseUrl + modelPath,
    function (gltf) {
      currentModel = gltf.scene;

      // Compute bounding box
      const box = new THREE.Box3().setFromObject(currentModel);
      const center = box.getCenter(new THREE.Vector3());
      const size = box.getSize(new THREE.Vector3());

      // Center the model horizontally, sit it on the grid (y=0)
      currentModel.position.set(
        -center.x,
        -box.min.y,
        -center.z
      );

      scene.add(currentModel);

      // --- Identification & Position Caching ---
      let index = 1;
      partsData = [];
      originalPositions.clear();
      isExploded = false;

      const splitBtn = document.getElementById('vc-split');
      const splitText = document.getElementById('split-text');
      if (splitBtn?.classList) splitBtn.classList.remove('is-active');
      if (splitText) splitText.textContent = "Split Parts";

      currentModel.traverse((child) => {
        if (child.isMesh) {
          child.userData.partId = index;
          originalPositions.set(child.uuid, child.position.clone());
          child.userData.targetPosition = child.position.clone();

          // Store original emissive color for highlighting restoration
          if (child.material) {
            // Because materials can be shared across meshes, clone it so we can highlight individually
            child.material = child.material.clone();
            if (child.material.emissive) {
              child.userData.originalEmissive = child.material.emissive.clone();
            } else {
              child.userData.originalEmissive = new THREE.Color(0x000000);
            }
          }

          const modelParts = MODEL_PARTS_CONFIG[currentModelPath] || {};
          const partInfo = modelParts[index];
          partsData.push({
            id: index,
            name: partInfo ? partInfo.name : `Part ${index}`,
            functionDesc: partInfo ? partInfo.desc : `Part ${index} — function not yet identified.`,
            jsonId: (partInfo && partInfo.jsonId) ? partInfo.jsonId : []
          });

          index++;
        }
      });
      console.log(`[EduViz] Found ${index - 1} interactive parts.`);

      // Fit camera to model
      const maxDim = Math.max(size.x, size.y, size.z);
      const fovRad = camera.fov * (Math.PI / 180);
      const dist = Math.abs((maxDim / 2) / Math.tan(fovRad / 2)) * 2.6;

      const camTarget = new THREE.Vector3(0, size.y * 0.4, 0);
      const camPos = new THREE.Vector3(dist * 0.7, dist * 0.55, dist);

      storedCamPos = camPos.clone();
      storedTarget = camTarget.clone();

      animateCameraTo(camPos, camTarget, 800);

      if (placeholder) placeholder.style.display = 'none';
    },
    function (xhr) {
      if (xhr.total) console.log(`[EduViz] Model ${Math.round(xhr.loaded / xhr.total * 100)}% loaded`);
    },
    function (error) {
      console.error('[EduViz] Error loading 3D model:', error);
    }
  );
}

/* ════════════════════════════════════════════════════════
   BOOT + EVENT BRIDGE
════════════════════════════════════════════════════════ */
document.addEventListener('DOMContentLoaded', () => {
  initThreeJS();

  window.addEventListener('conceptSelected', (e) => {
    const concept = e.detail;
    if (concept.model) {
      currentModelPath = concept.model; // track which model is loaded
      setTimeout(() => {
        onWindowResize();
        loadModel(concept.model);
      }, 110);
    }
  });

  window.addEventListener('conceptClosed', () => {
    if (currentModel) {
      scene.remove(currentModel);
      currentModel = null;
    }

    // Reset all state
    storedCamPos = null;
    storedTarget = null;
    isWireframe = false;
    isAutoRotate = false;
    isExploded = false;
    highlightedPart = null;
    controls.autoRotate = false;
    document.getElementById('vc-wireframe')?.classList.remove('is-active');
    document.getElementById('vc-autorotate')?.classList.remove('is-active');

    animateCameraTo(new THREE.Vector3(0, 2, 5), new THREE.Vector3(0, 0, 0), 400);
    if (placeholder) placeholder.style.display = 'flex';
  });

  // Listen for clicks on the guided steps panel
  window.addEventListener('stepClicked', (e) => {
    const focusId = e.detail;
    if (!focusId || !currentModel) return;

    // Automatically expand the model if it's currently assembled
    if (!isExploded) {
      toggleSplit();
    }

    // Lookup part info by the newly added jsonId matching
    const partInfo = partsData.find(p => p.jsonId && p.jsonId.includes(focusId));
    if (!partInfo) return;

    // Find the 3D mesh associated with this part ID
    let targetMesh = null;
    currentModel.traverse((child) => {
      if (child.isMesh && child.userData.partId === partInfo.id) {
        targetMesh = child;
      }
    });

    if (targetMesh) {
      // Remove glow from previously highlighted part
      if (highlightedPart && highlightedPart !== targetMesh) {
        if (highlightedPart.material && highlightedPart.material.emissive) {
          highlightedPart.material.emissive.copy(highlightedPart.userData.originalEmissive);
        }
      }

      // Add the glowing blue emissive material to the new part
      highlightedPart = targetMesh;
      if (targetMesh.material && targetMesh.material.emissive) {
        targetMesh.material.emissive.setHex(0x3b6fd4);
      }

      // Update the right panel UI
      const titleEl = document.getElementById('overlay-title');
      const descEl = document.getElementById('overlay-desc');

      if (titleEl) {
        titleEl.textContent = partInfo.name;
        titleEl.style.color = '#7aa4f4';
        titleEl.style.transition = 'none';
        titleEl.style.transform = 'scale(1.05)';
        setTimeout(() => {
          titleEl.style.transition = 'transform 0.3s ease';
          titleEl.style.transform = 'scale(1)';
        }, 50);
      }
      if (descEl) descEl.textContent = partInfo.functionDesc;
    }
  });
});

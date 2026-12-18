<blank line>
***<>
```html
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>R2: Sierpinski Tapestry</title>
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
<style>
  html, body { margin: 0; padding: 0; width: 100%; height: 100%; overflow: hidden; background: #000; }
  #ui { position: absolute; top: 0; left: 0; width: 100%; color: #0ff; font-family: monospace; font-size: 14px; background: rgba(0,10,20,0.8); padding: 10px; box-sizing: border-box; display: flex; justify-content: space-between; z-index: 10; user-select: none; -webkit-user-select: none; }
  #loading { position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); color: #fff; font-family: sans-serif; font-size: 20px; pointer-events: none; transition: opacity 0.3s; }
</style>
<!-- Using Three.js r128 for stability -->
<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>
</head>
<body>
<div id="ui">
  <span>R2: Sierpinski</span>
  <span id="status">Loading...</span>
</div>
<div id="loading">Baking Fractals...</div>

<script>
/**
 * R2: Sierpinski Tapestry
 * Logic: Bake base texture -> Iterate n=1 to MAX -> Draw each cell of 3x3 grid using previous level texture.
 * Seamlessness: Level 0 contains Level N-1 in center. Zooming into Level 0 reveals the center which IS Level N-1.
 */

// --- CONFIG ---
const MAX_LEVELS = 3; // 0 to 2
const BASE_COLOR = '#00ffff';
const BASE_BG_COLOR = '#000000'; // Will be transparent where gap exists

// Global State
let scene, camera, renderer, mesh;
let textureStack = [];
let currentTexture = null;
let basePixelSize = 0; // Calculated on resize

function init() {
  const loading = document.getElementById('loading');
  const status = document.getElementById('status');

  // Wait for Three.js
  if (typeof THREE === 'undefined') {
      status.innerText = "Error: Three.js not loaded.";
      return;
  }

  // 1. Setup Three.js
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 100);
  
  renderer = new THREE.WebGLRenderer({ alpha: false, antialias: false }); // Antialias off for raw pixel scale
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2.0));
  document.body.appendChild(renderer.domElement);

  // 2. Determine Layout
  updateLayout();

  // 3. Bake Textures
  bakeTextures();

  // 4. Create Mesh (Cover full viewport initially)
  const geometry = new THREE.PlaneGeometry(2, 2);
  // PlaneGeometry width is -1 to 1 (width=2)
  // Texture coordinates (0 to 1) map to plane.
  const material = new THREE.MeshBasicMaterial({
    map: currentTexture,
    side: THREE.DoubleSide,
    depthTest: false,
    depthWrite: false
  });
  mesh = new THREE.Mesh(geometry, material);
  scene.add(mesh);

  // 5. Events
  window.addEventListener('resize', onWindowResize);
  window.addEventListener('wheel', onWheel);

  loading.style.opacity = 0;
  setTimeout(() => loading.style.display = 'none', 500);

  animate();
}

function updateLayout() {
  // Plan R2 requirement: Parent bitmap at max(viewport) * 1.1
  const maxDim = Math.max(window.innerWidth, window.innerHeight);
  basePixelSize = Math.max(maxDim * 1.1, 512); // Min 512px for clarity

  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}

function bakeTextures() {
  textureStack = [];
  
  // --- Textures Array ---
  // [0] -> Level 0 (Base)
  // [1] -> Level 1
  // [2] -> Level 2

  // BAKE LEVEL 0 (Base)
  const lvl0 = createLevelTexture(0, 0);
  textureStack.push(lvl0);

  // BAKE LEVELS 1 to MAX-1
  for (let n = 1; n < MAX_LEVELS; n++) {
    const lvl = createLevelTexture(n, basePixelSize * Math.pow(3, n));
    textureStack.push(lvl);
  }

  // Set initial view
  setLevel(0);
}

/**
 * Creates a Sierpinski Level N texture from Level (N-1).
 * @param levelIndex 0-based index in textureStack
 * @param size Size of the canvas in pixels
 */
function createLevelTexture(levelIndex, size) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Fill Background
  ctx.fillStyle = BASE_BG_COLOR;
  ctx.fillRect(0, 0, size, size);

  const prevTex = textureStack[levelIndex - 1];
  const prevWidth = textureStack[levelIndex - 1].image.width;
  const blockSize = size / 3;

  // Draw 3x3 Grid
  for (let y = -1; y <= 1; y++) {
    for (let x = -1; x <= 1; x++) {
      
      const bx = size/2 + (x * blockSize);
      const by = size/2 + (y * blockSize);

      // If (0,0) - Center Hole
      if (x === 0 && y === 0) {
        // If this is the deepest level, it's empty (black hole)
        // Else, it should contain Level (N-1) scaled down
        if (levelIndex === MAX_LEVELS - 1) {
           // Draw nothing, hole remains black
        } else {
           // Draw Level (N-1) scaled to 1/3 size into this hole
           const sourceSize = prevWidth;
           const destSize = blockSize;
           
           // Center ripple? No, just square capture.
           ctx.drawImage(prevTex, 
             (size - sourceSize)/2, (size - sourceSize)/2, sourceSize, sourceSize, // Source (center of L-1)
             bx - destSize/2, by - destSize/2, destSize, destSize // Dest (center of hole)
           );
        }
      } else {
        // Draw Level (N-1) square everywhere else
        // Draw L-1 (which takes up the center of the CELL)
        const sourceSize = prevWidth;
        const destSize = blockSize;
        
        // Sierpinski logic: The tile *is* L-1.
        // We keep L-1 centered in this block? Or cover the whole block?
        // "Parent bitmap drawn at..." 
        // Let's center the child inside the parent cell to preserve alignment with neighbors
        ctx.drawImage(prevTex,
           (size - sourceSize)/2, (size - sourceSize)/2, sourceSize, sourceSize,
           bx - destSize/2, by - destSize/2, destSize, destSize
        );
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.minFilter = THREE.LinearFilter; // Smoothness
  tex.magFilter = THREE.LinearFilter;
  tex.colorSpace = THREE.NoColorSpace; // Keep as is
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy() || 1;
  tex.needsUpdate = true;
  return tex;
}

// --- INTERACTION ---

function setLevel(index) {
  if (index < 0) index = 0;
  if (index >= textureStack.length) index = textureStack.length - 1;
  
  // Only swap if different to avoid state bugs
  if (mesh.material.map !== textureStack[index]) {
    mesh.material.map = textureStack[index];
    mesh.material.needsUpdate = true;
    currentTexture = textureStack[index];
    document.getElementById('status').innerText = `Level: ${index}`;
    document.getElementById('status').focus();
  }
}

function onWheel(e) {
  const threshold = 0.05; // Sensitivity
  const currentScale = 1.0 / Math.pow(3, 1); // Current zoom factor essentially (1 is base)

  // Actually, let's use texture index and auto-scale logic
  const lastIdx = textureStack.length - 1;
  const isBase = (mesh.material.map === textureStack[0]);

  if (isBase) {
    // Scroll Up (In) -> Go deeper until last
    if (e.deltaY < 0) {
      // Go deeper
      // Simple transition: just increment index
      setLevel(Math.min(1, lastIdx));
    }
    // Scroll Down (Out) -> Back to base
    else {
      setLevel(0);
    }
  } else {
    // We are at a deep level
    if (e.deltaY > 0 && mesh.material.map !== textureStack[0]) {
      // Scroll down while deep, go up
      setLevel(textureStack.indexOf(mesh.material.map) - 1);
    } else if (e.deltaY < 0 && mesh.material.map !== textureStack[lastIdx]) {
      // Scroll up while deep, go deeper
      setLevel(textureStack.indexOf(mesh.material.map) + 1);
    } else {
      // At boundaries, snap to base if scrolling down  while last, or snap to last if scrolling up while 0
      if (e.deltaY > 0) setLevel(0);
      if (e.deltaY < 0) setLevel(lastIdx);
    }
  }
}

function onWindowResize() {
  updateLayout();
  if (mesh) {
    mesh.geometry = new THREE.PlaneGeometry(2, 2); // Reset geometry ref
  }
}

function animate() {
  requestAnimationFrame(animate);
  renderer.render(scene, camera);
}

// Start
init();

</script>
</body>
</html>
```

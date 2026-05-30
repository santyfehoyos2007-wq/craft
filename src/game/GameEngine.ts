import * as THREE from "three";
import { BlockType, BLOCK_CONFIGS, SavedWorld, BlockEdit, Position } from "../types";
import { getBlockMaterials } from "./textures";
import { Bear } from "./Bear";

function randRange(min: number, max: number): number {
  return Math.random() * (max - min) + min;
}

export class GameEngine {
  // Elements
  private container: HTMLDivElement;
  private canvas: HTMLCanvasElement;
  private stateCallback: (state: {
    x: number;
    y: number;
    z: number;
    isOnGround: boolean;
    activeBlocksCount: number;
    currentSeed: number;
  }) => void;
  private saveCallback: (edits: BlockEdit[], playerPos: Position, playerRot: { y: number; x: number }) => void;

  // Saved World info
  private seed: number;
  private edits: Map<string, BlockType> = new Map(); // Key: "x,y,z"

  // ThreeJS Scene
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private renderer!: THREE.WebGLRenderer;
  private lights: THREE.Light[] = [];
  private ambientLight!: THREE.AmbientLight;
  private dirLight!: THREE.DirectionalLight;

  // Geometry
  private blockGeometry!: THREE.BoxGeometry;
  private wireframeGeometry!: THREE.EdgesGeometry;
  private selectionBox!: THREE.LineSegments;

  // Sliding loading boundary
  private loadedMeshes: Map<string, THREE.Mesh> = new Map(); // Key: "x,y,z"
  private activeVoxelRadius = 14; // Blocks radius around player
  private lastVoxelCenter = new THREE.Vector3(-999, -999, -999);

  // Player & Physics values
  private playerPos = new THREE.Vector3(0, 15, 0);
  private playerVelocity = new THREE.Vector3(0, 0, 0);
  private yaw = 0; // Left-Right rotation
  private pitch = 0; // Up-Down rotation
  private isOnGround = false;
  private isFlying = false; // Fast sandbox exploration toggle

  // Dimensions
  private playerHeight = 1.8;
  private playerRadius = 0.35;
  private eyeHeight = 1.55;

  // Game loop controls
  private animationFrameId: number | null = null;
  private prevTime = performance.now();
  private keysPressed: Record<string, boolean> = {};

  // Raycasting & Interaction
  private raycaster = new THREE.Raycaster();
  private mouse = new THREE.Vector2(0, 0); // Always center screen
  private hoverBlock: { pos: THREE.Vector3; normal: THREE.Vector3 } | null = null;
  public selectedBuildBlock: BlockType = BlockType.GRASS;

  // Break Particles
  private particles: {
    points: THREE.Points;
    velocities: THREE.Vector3[];
    lifespan: number;
    maxLifespan: number;
  }[] = [];

  // Bear entities and tracking
  private bears: Bear[] = [];
  private spawnedHoneycombBears = new Set<string>();

  constructor(
    container: HTMLDivElement,
    savedWorld: SavedWorld,
    stateCallback: (state: any) => void,
    saveCallback: (edits: BlockEdit[], playerPos: Position, playerRot: { y: number; x: number }) => void
  ) {
    this.container = container;
    this.stateCallback = stateCallback;
    this.saveCallback = saveCallback;

    this.seed = savedWorld.seed;
    this.yaw = savedWorld.playerRotation.y;
    this.pitch = savedWorld.playerRotation.x;

    // Load edits map
    if (savedWorld.edits) {
      savedWorld.edits.forEach((e) => {
        this.edits.set(`${e.x},${e.y},${e.z}`, e.type);
      });
    }

    // Set spawn height dynamically based on seed terrain at (0,0) if spawning at default or first load
    const terrainHeightAtSpawn = this.getSurfaceHeight(0, 0);
    if (savedWorld.playerPosition.x === 0 && savedWorld.playerPosition.y === 15 && savedWorld.playerPosition.z === 0) {
      this.playerPos.set(0, terrainHeightAtSpawn + 0.1, 0);
    } else {
      this.playerPos.set(
        savedWorld.playerPosition.x,
        savedWorld.playerPosition.y,
        savedWorld.playerPosition.z
      );
    }

    // Create canvas
    this.canvas = document.createElement("canvas");
    this.canvas.className = "w-full h-full block cursor-crosshair focus:outline-none";
    this.canvas.id = "minecraft-canvas";
    this.container.appendChild(this.canvas);

    this.initThree();
    this.initControls();
    this.initSlidingWindow();
    this.animate();
  }

  // Generate deterministic heightmap using fractal sines depending on the world seed
  private getSurfaceHeight(x: number, z: number): number {
    // Basic multi-octave sine noise based on world's seed
    const s = this.seed * 0.05;
    const h1 = Math.sin(x * 0.04 + s) * Math.cos(z * 0.04 - s) * 7;
    const h2 = Math.sin(x * 0.095 - s * 0.3) * Math.cos(z * 0.07 + s * 1.2) * 3.5;
    const h3 = Math.sin(x * 0.01 + s * 0.1) * Math.sin(z * 0.015) * 11;
    const base = Math.floor(h3 + h1 + h2 + 10);
    return Math.max(1, base); // Keep above bedrock (y=0)
  }

  // Resolve what block should naturally stand at these exact coords
  public getNaturalBlock(x: number, y: number, z: number): BlockType {
    if (y < 0) return BlockType.BEDROCK;
    if (y === 0) return BlockType.BEDROCK;

    // Check tree structures procedurally
    const treeBlock = this.getProceduralTreeBlock(x, y, z);
    if (treeBlock !== null) {
      return treeBlock;
    }

    const surface = this.getSurfaceHeight(x, z);

    if (y > surface) {
      return BlockType.AIR;
    }

    // Sand layer on sea heights (lower ranges)
    if (y <= 5 && surface <= 5) {
      return BlockType.SAND;
    }

    // Top Soil, Dirt Layer, and subterranean stones
    if (y === surface) {
      return BlockType.GRASS;
    } else if (y >= surface - 3) {
      return BlockType.DIRT;
    } else {
      // Underneath Stone with rare mineral ores
      const hash = Math.abs(Math.sin(x * 123.456 + y * 789.012 + z * 345.678 + this.seed));
      if (y < 4 && hash < 0.018) {
        return BlockType.DIAMOND_ORE;
      } else if (y < 6 && hash < 0.032) {
        return BlockType.GOLD_ORE;
      } else if (y < 10 && hash < 0.058) {
        return BlockType.IRON_ORE;
      } else if (y < 13 && hash < 0.088) {
        return BlockType.COAL_ORE;
      }
      return BlockType.STONE;
    }
  }

  // Check if organic trees are procedurally placed near here
  private getProceduralTreeBlock(x: number, y: number, z: number): BlockType | null {
    // Define tree spawn coordinates procedurally by checking a grid modulo
    // We only spawn trees on coordinates that match specific hashes
    const treeGridSize = 12;
    const gx = Math.floor(x / treeGridSize) * treeGridSize;
    const gz = Math.floor(z / treeGridSize) * treeGridSize;

    // Unique offset coordinates for this tree grid cell
    const hash = Math.abs(Math.sin(gx * 567.89 + gz * 123.45 + this.seed));
    const offset_x = Math.floor(hash * (treeGridSize - 4)) + 2;
    const offset_z = Math.floor((hash * 77.7) % (treeGridSize - 4)) + 2;

    const treeX = gx + offset_x;
    const treeZ = gz + offset_z;

    const treeBaseY = this.getSurfaceHeight(treeX, treeZ);

    // Filter tree growth so they don't spawn under water/sands
    if (treeBaseY <= 5) return null;

    const treeHeight = 4 + Math.floor((hash * 10) % 3); // 4-6 blocks

    // Coordinates of this block relative to the tree trunk
    const dx = x - treeX;
    const dz = z - treeZ;
    const dy = y - (treeBaseY + 1);

    // 35% of trees have a Honeycomb block hanging on the side of the trunk
    const hasHoneycomb = hash < 0.35;
    const honeycombHeight = Math.max(1, treeHeight - 3);
    if (hasHoneycomb && dy === honeycombHeight) {
      const direction = Math.floor(hash * 100) % 4;
      if (direction === 0 && dx === 1 && dz === 0) return BlockType.HONEYCOMB;
      if (direction === 1 && dx === -1 && dz === 0) return BlockType.HONEYCOMB;
      if (direction === 2 && dx === 0 && dz === 1) return BlockType.HONEYCOMB;
      if (direction === 3 && dx === 0 && dz === -1) return BlockType.HONEYCOMB;
    }

    // Leaves crown shape (5x5x3 leaf blocks centered at the crown tip)
    if (dx >= -2 && dx <= 2 && dz >= -2 && dz <= 2 && dy >= treeHeight - 2 && dy <= treeHeight + 1) {
      // Leaf block details
      const isCorner = Math.abs(dx) === 2 && Math.abs(dz) === 2;
      const isTopCorner = dy === treeHeight + 1 && (Math.abs(dx) >= 1 || Math.abs(dz) >= 1);
      
      // Avoid solid corner cube to make foliage look rounded and natural
      if (isCorner && Math.random() > 0.4 && dy < treeHeight) return BlockType.LEAVES;
      if (isTopCorner && (Math.abs(dx) === 2 || Math.abs(dz) === 2)) return null;
      
      // Keep outer limits procedural
      if (dx === 0 && dz === 0 && dy < treeHeight) {
        // Wood Log takes preference in core trunk
        return BlockType.WOOD;
      }
      return BlockType.LEAVES;
    }

    // Wood log trunk
    if (dx === 0 && dz === 0 && dy >= 0 && dy < treeHeight) {
      return BlockType.WOOD;
    }

    return null;
  }

  // Get current active block type at absolute (x,y,z) taking edits into account
  public getBlockTypeAt(x: number, y: number, z: number): BlockType {
    const key = `${Math.floor(x)},${Math.floor(y)},${Math.floor(z)}`;
    
    // Check local overrides (breaking or custom design placing)
    if (this.edits.has(key)) {
      return this.edits.get(key) as BlockType;
    }

    return this.getNaturalBlock(Math.floor(x), Math.floor(y), Math.floor(z));
  }

  // Check if a block at these absolute coordinates has solid collision physics
  public isSolidBlockAt(x: number, y: number, z: number): boolean {
    const bType = this.getBlockTypeAt(x, y, z);
    return BLOCK_CONFIGS[bType].isSolid;
  }

  // Initialize ThreeJS Graphics Scene
  private initThree() {
    this.scene = new THREE.Scene();
    
    // Aesthetic Sky and foggy horizon - Minecraft Classic aesthetic
    this.scene.background = new THREE.Color("#7dd3fc"); // Soft sky blue
    this.scene.fog = new THREE.FogExp2("#bbf7d0", 0.024); // Atmospheric cyan/greenish ground fog

    this.camera = new THREE.PerspectiveCamera(75, this.canvas.clientWidth / this.canvas.clientHeight, 0.1, 1000);
    
    // Adjust camera rotation directly using yaw and pitch
    this.camera.rotation.order = "YXZ";
    this.camera.rotation.set(this.pitch, this.yaw, 0);

    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: false });
    this.renderer.setSize(this.canvas.clientWidth, this.canvas.clientHeight, false);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    // Atmospheric dynamic lighting
    this.ambientLight = new THREE.AmbientLight("#e0f2fe", 0.65);
    this.scene.add(this.ambientLight);

    this.dirLight = new THREE.DirectionalLight("#fffbeb", 0.7);
    this.dirLight.position.set(24, 40, 16);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.mapSize.width = 1024;
    this.dirLight.shadow.mapSize.height = 1024;
    this.dirLight.shadow.camera.near = 0.5;
    this.dirLight.shadow.camera.far = 100;
    
    const d = 30;
    this.dirLight.shadow.camera.left = -d;
    this.dirLight.shadow.camera.right = d;
    this.dirLight.shadow.camera.top = d;
    this.dirLight.shadow.camera.bottom = -d;
    
    this.scene.add(this.dirLight);

    // Cache standard cubes geometry
    this.blockGeometry = new THREE.BoxGeometry(1, 1, 1);

    // Focused voxel hover wireframe guide
    this.wireframeGeometry = new THREE.EdgesGeometry(this.blockGeometry);
    this.selectionBox = new THREE.LineSegments(
      this.wireframeGeometry,
      new THREE.LineBasicMaterial({ color: 0x000000, linewidth: 2 })
    );
    this.selectionBox.visible = false;
    this.scene.add(this.selectionBox);

    // Event listener for canvas resize
    window.addEventListener("resize", this.handleResize);
  }

  // Capture user movement and click configurations
  private initControls() {
    // 1. Pointer Lock for immersive first person mouse steering
    this.canvas.addEventListener("click", () => {
      this.canvas.requestPointerLock();
    });

    document.addEventListener("pointerlockchange", () => {
      // No extra UI, handled cleanly by screens
    });

    // Mouse drift listener
    window.addEventListener("mousemove", (e) => {
      if (document.pointerLockElement !== this.canvas) return;

      const sensitivity = 0.0022;
      this.yaw -= e.movementX * sensitivity;
      this.pitch -= e.movementY * sensitivity;

      // Lock vertical pitch angle so player doesn't loop their neck upside down
      this.pitch = Math.max(-Math.PI / 2 + 0.01, Math.min(Math.PI / 2 - 0.01, this.pitch));

      this.camera.rotation.set(this.pitch, this.yaw, 0);
    });

    // Keyboard keys inputs hooks
    window.addEventListener("keydown", (e) => {
      this.keysPressed[e.key.toLowerCase()] = true;

      // Sandbox dynamic flight mode cheat - toggle when "f" is pressed
      if (e.key.toLowerCase() === "f") {
        this.isFlying = !this.isFlying;
        this.playerVelocity.set(0, 0, 0);
      }
    });

    window.addEventListener("keyup", (e) => {
      this.keysPressed[e.key.toLowerCase()] = false;
    });

    // Voxel breaking / placing clicks
    window.addEventListener("mousedown", (e) => {
      if (document.pointerLockElement !== this.canvas) return;

      if (e.button === 0) {
        // Left click: Break Block
        this.breakFocusedBlock();
      } else if (e.button === 2) {
        // Right click: Place Block
        this.placeBlockAtHover();
      }
    });
  }

  // Draw or dispose meshes in a sliding radius around the player position
  private initSlidingWindow() {
    this.updateSlidingWindow(true);
  }

  // Redraw meshes that are exposed to air in the surrounding field
  private updateSlidingWindow(forceRedraw = false) {
    const curVoxelX = Math.floor(this.playerPos.x);
    const curVoxelY = Math.floor(this.playerPos.y);
    const curVoxelZ = Math.floor(this.playerPos.z);

    const centerVec = new THREE.Vector3(curVoxelX, curVoxelY, curVoxelZ);

    // Only recalculate sliding meshes if user moves across blocks
    if (!forceRedraw && centerVec.distanceTo(this.lastVoxelCenter) < 1.0) {
      return;
    }

    this.lastVoxelCenter.copy(centerVec);

    const neededKeys = new Set<string>();

    const r = this.activeVoxelRadius;
    const boundMinX = curVoxelX - r;
    const boundMaxX = curVoxelX + r;
    // Cap vertical layout to protect FPS limits but still represent deep bedrock and high peaks up to y=128
    const boundMinY = Math.max(0, curVoxelY - 12);
    const boundMaxY = Math.min(128, curVoxelY + 16);
    const boundMinZ = curVoxelZ - r;
    const boundMaxZ = curVoxelZ + r;

    // Scan all space coords in bounding radius
    for (let x = boundMinX; x <= boundMaxX; x++) {
      for (let z = boundMinZ; z <= boundMaxZ; z++) {
        for (let y = boundMinY; y <= boundMaxY; y++) {
          const type = this.getBlockTypeAt(x, y, z);
          
          if (type !== BlockType.AIR) {
            // Trigger bear spawning near honeycombs
            if (type === BlockType.HONEYCOMB) {
              const hKey = `${x},${y},${z}`;
              if (!this.spawnedHoneycombBears.has(hKey)) {
                this.spawnedHoneycombBears.add(hKey);
                this.spawnBearNextTo(x, y, z);
              }
            }

            // Optimization: check if this voxel is exposed to air. Only generate mesh if so!
            if (this.isExposedBlock(x, y, z)) {
              const key = `${x},${y},${z}`;
              neededKeys.add(key);

              if (!this.loadedMeshes.has(key)) {
                this.addBlockMesh(x, y, z, type);
              }
            }
          }
        }
      }
    }

    // Clean up meshes that are out of rendering bounds to prevent memory lag
    for (const [key, mesh] of this.loadedMeshes.entries()) {
      if (!neededKeys.has(key)) {
        this.scene.remove(mesh);
        // Important: Dispose ThreeJS materials of discarded meshes
        if (Array.isArray(mesh.material)) {
          // materials we created from textures.ts
        }
        mesh.geometry.dispose();
        this.loadedMeshes.delete(key);
      }
    }

    // Reposition Directional Light to cast high quality shadows above the player center
    this.dirLight.position.set(this.playerPos.x + 20, this.playerPos.y + 35, this.playerPos.z + 15);
    this.dirLight.target.position.set(this.playerPos.x, this.playerPos.y, this.playerPos.z);
    this.dirLight.target.updateMatrixWorld();
  }

  // Check if a block touches the air. If completely surrounded, we don't render it.
  private isExposedBlock(x: number, y: number, z: number): boolean {
    const neighbors = [
      [x + 1, y, z],
      [x - 1, y, z],
      [x, y + 1, z],
      [x, y - 1, z],
      [x, y, z + 1],
      [x, y, z - 1],
    ];

    for (const [nx, ny, nz] of neighbors) {
      const type = this.getBlockTypeAt(nx, ny, nz);
      if (type === BlockType.AIR || BLOCK_CONFIGS[type].isTransparent) {
        return true;
      }
    }
    return false;
  }

  // Add block graphical cube to scene and cache it
  private addBlockMesh(x: number, y: number, z: number, type: BlockType) {
    const key = `${x},${y},${z}`;
    const materials = getBlockMaterials(type);
    
    const mesh = new THREE.Mesh(this.blockGeometry, materials);
    mesh.position.set(x + 0.5, y + 0.5, z + 0.5); // align block center to grid
    mesh.castShadow = (type !== BlockType.GLASS);
    mesh.receiveShadow = true;
    
    // Store voxel coordinates inside userData for easy raycaster mapping
    mesh.userData = { voxelCoord: new THREE.Vector3(x, y, z), blockType: type };

    this.scene.add(mesh);
    this.loadedMeshes.set(key, mesh);
  }

  // Helper to remove mesh graphics and update state cache
  private removeBlockMesh(x: number, y: number, z: number) {
    const key = `${x},${y},${z}`;
    const mesh = this.loadedMeshes.get(key);
    if (mesh) {
      this.scene.remove(mesh);
      mesh.geometry.dispose();
      this.loadedMeshes.delete(key);
    }
  }

  // Update specific block coords when placed or broken
  private updateBlockAt(x: number, y: number, z: number, type: BlockType) {
    const key = `${x},${y},${z}`;
    
    if (type === BlockType.AIR) {
      this.edits.set(key, BlockType.AIR);
      this.removeBlockMesh(x, y, z);
      this.spawnedHoneycombBears.delete(key);
    } else {
      this.edits.set(key, type);
      this.removeBlockMesh(x, y, z); // Clear previous if any
      this.addBlockMesh(x, y, z, type);

      if (type === BlockType.HONEYCOMB) {
        if (!this.spawnedHoneycombBears.has(key)) {
          this.spawnedHoneycombBears.add(key);
          this.spawnBearNextTo(x, y, z);
        }
      }
    }

    // Trigger update of neighbors in case their exposed-to-air flag has changed!
    const neighbors = [
      [x + 1, y, z],
      [x - 1, y, z],
      [x, y + 1, z],
      [x, y - 1, z],
      [x, y, z + 1],
      [x, y, z - 1],
    ];

    neighbors.forEach(([nx, ny, nz]) => {
      const nKey = `${nx},${ny},${nz}`;
      const nType = this.getBlockTypeAt(nx, ny, nz);
      
      if (nType !== BlockType.AIR) {
        const isExposed = this.isExposedBlock(nx, ny, nz);
        const hasMesh = this.loadedMeshes.has(nKey);

        if (isExposed && !hasMesh) {
          this.addBlockMesh(nx, ny, nz, nType);
        } else if (!isExposed && hasMesh) {
          this.removeBlockMesh(nx, ny, nz);
        }
      }
    });

    // Trigger React autosave or state reporting callback
    this.reportState();
    
    // Convert edits map to simple objects array
    const editsArray: BlockEdit[] = [];
    this.edits.forEach((v, k) => {
      const [ex, ey, ez] = k.split(",").map(Number);
      editsArray.push({ x: ex, y: ey, z: ez, type: v });
    });
    this.saveCallback(editsArray, { x: this.playerPos.x, y: this.playerPos.y, z: this.playerPos.z }, { y: this.yaw, x: this.pitch });
  }

  // Cast ray from camera centerline to retrieve focused voxel block
  private checkRaycast() {
    if (document.pointerLockElement !== this.canvas) {
      this.selectionBox.visible = false;
      this.hoverBlock = null;
      return;
    }

    this.raycaster.setFromCamera(this.mouse, this.camera);
    // Grab all visible block meshes
    const meshes = Array.from(this.loadedMeshes.values());
    const intersects = this.raycaster.intersectObjects(meshes);

    if (intersects.length > 0 && intersects[0].distance < 6.5) {
      const intersect = intersects[0];
      const voxelData = intersect.object.userData;

      if (voxelData && voxelData.voxelCoord) {
        const voxel = voxelData.voxelCoord as THREE.Vector3;
        const norm = intersect.face?.normal ? intersect.face.normal.clone() : new THREE.Vector3();

        this.hoverBlock = { pos: voxel.clone(), normal: norm };

        // Position selection wirebox overlay nicely over the targeted block
        this.selectionBox.position.set(voxel.x + 0.5, voxel.y + 0.5, voxel.z + 0.5);
        this.selectionBox.visible = true;
        return;
      }
    }

    this.selectionBox.visible = false;
    this.hoverBlock = null;
  }

  // Break targeted voxel
  private breakFocusedBlock() {
    this.checkRaycast();
    if (this.hoverBlock) {
      const { pos } = this.hoverBlock;
      const bType = this.getBlockTypeAt(pos.x, pos.y, pos.z);

      if (bType !== BlockType.AIR && bType !== BlockType.BEDROCK) {
        // Bedrock cannot be broken (Sandbox borders safeguard)
        
        // Spawn voxel break color particles burst
        this.spawnParticles(pos, bType);

        // Clear block
        this.updateBlockAt(pos.x, pos.y, pos.z, BlockType.AIR);
      }
    }
  }

  // Place active build material block on adjacent vacant cell
  private placeBlockAtHover() {
    this.checkRaycast();
    if (this.hoverBlock && this.selectedBuildBlock !== BlockType.AIR) {
      const { pos, normal } = this.hoverBlock;
      
      const px = pos.x + Math.round(normal.x);
      const py = pos.y + Math.round(normal.y);
      const pz = pos.z + Math.round(normal.z);

      // Check collision so player doesn't place a block inside their own body
      const playerBlockMinX = Math.floor(this.playerPos.x - this.playerRadius);
      const playerBlockMaxX = Math.floor(this.playerPos.x + this.playerRadius);
      const playerBlockMinY = Math.floor(this.playerPos.y);
      const playerBlockMaxY = Math.floor(this.playerPos.y + this.playerHeight);
      const playerBlockMinZ = Math.floor(this.playerPos.z - this.playerRadius);
      const playerBlockMaxZ = Math.floor(this.playerPos.z + this.playerRadius);

      if (
        px >= playerBlockMinX &&
        px <= playerBlockMaxX &&
        py >= playerBlockMinY &&
        py <= playerBlockMaxY &&
        pz >= playerBlockMinZ &&
        pz <= playerBlockMaxZ
      ) {
        // Player is blocking this tile, do not place!
        return;
      }

      // Safeguard peak bounds up to y=128
      if (py >= 0 && py < 128) {
        this.updateBlockAt(px, py, pz, this.selectedBuildBlock);
      }
    }
  }

  // Build colorful debris particles when blocks are broken
  private spawnParticles(pos: THREE.Vector3, type: BlockType) {
    const pCount = 14;
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(pCount * 3);
    const velocities: THREE.Vector3[] = [];

    const config = BLOCK_CONFIGS[type];
    const color = new THREE.Color(config.color);

    // Dynamic coloring based on material block
    const colors = new Float32Array(pCount * 3);

    for (let i = 0; i < pCount; i++) {
      // Stratify points around voxel box center
      positions[i * 3] = pos.x + 0.5 + randRange(-0.35, 0.35);
      positions[i * 3 + 1] = pos.y + 0.5 + randRange(-0.35, 0.35);
      positions[i * 3 + 2] = pos.z + 0.5 + randRange(-0.35, 0.35);

      // Radial scatter velocity vector
      velocities.push(
        new THREE.Vector3(
          randRange(-0.1, 0.1),
          randRange(0.08, 0.22), // Initial upward pop
          randRange(-0.1, 0.1)
        )
      );

      // Slight color variance for pixel feel
      const varFactor = randRange(0.85, 1.15);
      colors[i * 3] = Math.min(1.0, color.r * varFactor);
      colors[i * 3 + 1] = Math.min(1.0, color.g * varFactor);
      colors[i * 3 + 2] = Math.min(1.0, color.b * varFactor);
    }

    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));

    // Material with round shapes representing crumbs
    const material = new THREE.PointsMaterial({
      size: 0.15,
      vertexColors: true,
      transparent: true,
      opacity: 1.0,
    });

    const points = new THREE.Points(geometry, material);
    this.scene.add(points);

    this.particles.push({
      points,
      velocities,
      lifespan: 0,
      maxLifespan: 38, // ticks
    });
  }

  // Process particle animation ticks
  private updateParticles() {
    for (let pIndex = this.particles.length - 1; pIndex >= 0; pIndex--) {
      const p = this.particles[pIndex];
      p.lifespan++;

      if (p.lifespan >= p.maxLifespan) {
        this.scene.remove(p.points);
        p.points.geometry.dispose();
        if (Array.isArray(p.points.material)) {
          // empty
        } else {
          p.points.material.dispose();
        }
        this.particles.splice(pIndex, 1);
        continue;
      }

      const posAttr = p.points.geometry.getAttribute("position") as THREE.BufferAttribute;
      const positions = posAttr.array as Float32Array;

      // Apply vertical gravity and update coordinates
      for (let i = 0; i < p.velocities.length; i++) {
        const vel = p.velocities[i];
        vel.y -= 0.009; // gravity push

        positions[i * 3] += vel.x;
        positions[i * 3 + 1] += vel.y;
        positions[i * 3 + 2] += vel.z;
      }

      posAttr.needsUpdate = true;

      // Blend opacity slider towards extinction
      const mat = p.points.material as THREE.PointsMaterial;
      mat.opacity = 1.0 - p.lifespan / p.maxLifespan;
    }
  }

  private spawnBearNextTo(hx: number, hy: number, hz: number) {
    // Choose a slightly randomized offset in angle relative to honeycomb
    const angle = Math.random() * Math.PI * 2;
    const distance = 1.5;
    const spawnX = hx + Math.sin(angle) * distance;
    const spawnZ = hz + Math.cos(angle) * distance;

    // Search for ground below honeycomb (downwards up to 12 blocks)
    let spawnY = hy;
    let foundGround = false;
    for (let attempts = 0; attempts < 12; attempts++) {
      if (this.isSolidBlockAt(Math.floor(spawnX), Math.floor(spawnY - 1), Math.floor(spawnZ))) {
        foundGround = true;
        break;
      }
      spawnY--;
    }

    if (!foundGround) {
      spawnY = this.getSurfaceHeight(Math.floor(spawnX), Math.floor(spawnZ)) + 1.0;
    }

    const bear = new Bear(spawnX, spawnY, spawnZ);
    this.bears.push(bear);
    this.scene.add(bear.mesh);
  }

  private updateBears(deltaTime: number) {
    const maxDespawnDist = this.activeVoxelRadius * 2.5;

    for (let i = this.bears.length - 1; i >= 0; i--) {
      const bear = this.bears[i];
      const dist = bear.position.distanceTo(this.playerPos);

      if (dist > maxDespawnDist) {
        this.scene.remove(bear.mesh);
        this.bears.splice(i, 1);

        // Allow spawning near this honeycomb again since the previous bear despawned
        for (const key of Array.from(this.spawnedHoneycombBears)) {
          const [hx, hy, hz] = key.split(",").map(Number);
          const hPos = new THREE.Vector3(hx, hy, hz);
          if (bear.position.distanceTo(hPos) < 15.0) {
            this.spawnedHoneycombBears.delete(key);
            break;
          }
        }
      } else {
        bear.update(deltaTime, {
          isSolidBlockAt: (bx, by, bz) => this.isSolidBlockAt(bx, by, bz),
          getBlockTypeAt: (bx, by, bz) => this.getBlockTypeAt(bx, by, bz),
          playerPos: this.playerPos,
          selectedBuildBlock: this.selectedBuildBlock,
          spawnParticles: (pos, type) => this.spawnParticles(pos, type),
        });
      }
    }
  }

  // Solid Box physical collision resolver
  private checkCollision(testPos: THREE.Vector3): boolean {
    const radius = this.playerRadius;
    const height = this.playerHeight;

    // Check collision bounding points around outer layer offsets
    // Bottom, Middle, and Top checks to cover full block vertical profiles
    const testPoints = [
      new THREE.Vector3(testPos.x - radius, testPos.y + 0.1, testPos.z - radius),
      new THREE.Vector3(testPos.x + radius, testPos.y + 0.1, testPos.z - radius),
      new THREE.Vector3(testPos.x - radius, testPos.y + 0.1, testPos.z + radius),
      new THREE.Vector3(testPos.x + radius, testPos.y + 0.1, testPos.z + radius),

      new THREE.Vector3(testPos.x - radius, testPos.y + height / 2, testPos.z - radius),
      new THREE.Vector3(testPos.x + radius, testPos.y + height / 2, testPos.z - radius),
      new THREE.Vector3(testPos.x - radius, testPos.y + height / 2, testPos.z + radius),
      new THREE.Vector3(testPos.x + radius, testPos.y + height / 2, testPos.z + radius),

      new THREE.Vector3(testPos.x - radius, testPos.y + height - 0.1, testPos.z - radius),
      new THREE.Vector3(testPos.x + radius, testPos.y + height - 0.1, testPos.z - radius),
      new THREE.Vector3(testPos.x - radius, testPos.y + height - 0.1, testPos.z + radius),
      new THREE.Vector3(testPos.x + radius, testPos.y + height - 0.1, testPos.z + radius),
    ];

    for (const p of testPoints) {
      if (this.isSolidBlockAt(Math.floor(p.x), Math.floor(p.y), Math.floor(p.z))) {
        return true;
      }
    }
    return false;
  }

  // Update physical positions, gravity, friction, and jumping ticks
  private updatePhysics(deltaTime: number) {
    const moveSpeed = this.isFlying ? 12.0 : 4.4; // horizontal blocks/sec
    const dragCoeff = 10.0; // sliding drag deceleration
    const seconds = Math.min(deltaTime, 0.1); // prevent massive frame breaks on focus pause

    // Apply movement keys relative to Yaw camera coordinates
    let forward = 0;
    let side = 0;

    if (this.keysPressed["w"] || this.keysPressed["arrowup"]) forward = 1;
    if (this.keysPressed["s"] || this.keysPressed["arrowdown"]) forward = -1;
    if (this.keysPressed["a"] || this.keysPressed["arrowleft"]) side = -1;
    if (this.keysPressed["d"] || this.keysPressed["arrowright"]) side = 1;

    // Calculate relative horizontal direction
    const moveVector = new THREE.Vector3();
    if (forward !== 0 || side !== 0) {
      const camDirForward = new THREE.Vector3(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw).normalize();
      const camDirRight = new THREE.Vector3(1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw).normalize();

      moveVector.addScaledVector(camDirForward, forward);
      moveVector.addScaledVector(camDirRight, side);
      moveVector.normalize();
    }

    // Apply horizontal acceleration
    if (moveVector.lengthSq() > 0) {
      this.playerVelocity.x = moveVector.x * moveSpeed;
      this.playerVelocity.z = moveVector.z * moveSpeed;
    } else {
      // Decay speed smoothly via friction dragging
      this.playerVelocity.x -= this.playerVelocity.x * dragCoeff * seconds;
      this.playerVelocity.z -= this.playerVelocity.z * dragCoeff * seconds;
      if (Math.abs(this.playerVelocity.x) < 0.05) this.playerVelocity.x = 0;
      if (Math.abs(this.playerVelocity.z) < 0.05) this.playerVelocity.z = 0;
    }

    // Vertical handling
    if (this.isFlying) {
      // Jetpack flight controls
      this.playerVelocity.y = 0;
      if (this.keysPressed[" "]) this.playerVelocity.y = moveSpeed * 0.8;
      if (this.keysPressed["shift"]) this.playerVelocity.y = -moveSpeed * 0.8;
      
      // Update coordinates without gravity
      const dPos = this.playerVelocity.clone().multiplyScalar(seconds);
      this.playerPos.add(dPos);
      this.isOnGround = false;
    } else {
      // Standard gravity physical simulator
      // Constant downward acceleration
      this.playerVelocity.y -= 22.0 * seconds; // standard gravity
      this.playerVelocity.y = Math.max(-40, this.playerVelocity.y); // cap terminal velocity

      // Jump request check
      if (this.keysPressed[" "] && this.isOnGround) {
        this.playerVelocity.y = 8.0; // jump impulse force
        this.isOnGround = false;
      }

      // X/Z physics collision stepping
      const dx = this.playerVelocity.x * seconds;
      const dz = this.playerVelocity.z * seconds;

      // Handle X axis slide
      const nextPosX = this.playerPos.clone();
      nextPosX.x += dx;
      if (!this.checkCollision(nextPosX)) {
        this.playerPos.x = nextPosX.x;
      } else {
        this.playerVelocity.x = 0;
      }

      // Handle Z axis slide
      const nextPosZ = this.playerPos.clone();
      nextPosZ.z += dz;
      if (!this.checkCollision(nextPosZ)) {
        this.playerPos.z = nextPosZ.z;
      } else {
        this.playerVelocity.z = 0;
      }

      // Handle Y axis landing / drop collisions
      const dy = this.playerVelocity.y * seconds;
      const nextPosY = this.playerPos.clone();
      nextPosY.y += dy;

      if (!this.checkCollision(nextPosY)) {
        this.playerPos.y = nextPosY.y;
        this.isOnGround = false;
      } else {
        // Collided in Y direction!
        if (this.playerVelocity.y < 0) {
          // Landed flat on top of a tile
          this.isOnGround = true;
          // Secure feet precisely level with the voxel mesh top boundary
          this.playerPos.y = Math.floor(this.playerPos.y);
          // Safety loop: push out of floor layers if slightly clipped
          while (this.checkCollision(this.playerPos)) {
            this.playerPos.y += 0.05;
          }
        }
        this.playerVelocity.y = 0;
      }

      // Void protection trigger (fall safeguard)
      if (this.playerPos.y < -15) {
        // Warp back to a solid coordinate top layer
        this.playerPos.set(0, 18, 0);
        this.playerVelocity.set(0, 0, 0);
      }
    }

    // Bind WebGL Camera exactly to eyes offset inside character box
    this.camera.position.set(this.playerPos.x, this.playerPos.y + this.eyeHeight, this.playerPos.z);
  }

  // React state sync notifier
  private reportState() {
    this.stateCallback({
      x: parseFloat(this.playerPos.x.toFixed(2)),
      y: parseFloat(this.playerPos.y.toFixed(2)),
      z: parseFloat(this.playerPos.z.toFixed(2)),
      isOnGround: this.isOnGround,
      activeBlocksCount: this.loadedMeshes.size,
      currentSeed: this.seed,
    });
  }

  // Core RequestAnimationFrame graphic loop
  private animate = () => {
    this.animationFrameId = requestAnimationFrame(this.animate);

    const currentTime = performance.now();
    const deltaTime = (currentTime - this.prevTime) / 1000;
    this.prevTime = currentTime;

    // Apply motion updates
    this.updatePhysics(deltaTime);
    this.updateBears(deltaTime);
    this.updateParticles();
    this.checkRaycast();
    this.updateSlidingWindow();

    // Limit React stats callbacks to avoid spamming DOM re-renders inside 60FPS loop
    if (Math.random() < 0.08) {
      this.reportState();
    }

    this.renderer.render(this.scene, this.camera);
  };

  // Adjust aspect ratio and canvas when browser undergoes size resizing
  private handleResize = () => {
    if (!this.canvas) return;
    this.camera.aspect = this.canvas.clientWidth / this.canvas.clientHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(this.canvas.clientWidth, this.canvas.clientHeight, false);
  };

  // Gracefully terminate event listeners, loops, and dispose references
  public dispose() {
    if (this.animationFrameId) {
      cancelAnimationFrame(this.animationFrameId);
    }

    window.removeEventListener("resize", this.handleResize);

    // Dispose bears from scene
    for (const bear of this.bears) {
      this.scene.remove(bear.mesh);
    }
    this.bears = [];
    this.spawnedHoneycombBears.clear();

    // Dispose meshes
    for (const mesh of this.loadedMeshes.values()) {
      this.scene.remove(mesh);
      mesh.geometry.dispose();
    }
    this.loadedMeshes.clear();

    // Dispose geometry
    this.blockGeometry.dispose();
    this.wireframeGeometry.dispose();

    // Dispose canvas
    if (this.canvas && this.canvas.parentNode) {
      this.canvas.parentNode.removeChild(this.canvas);
    }
  }
}

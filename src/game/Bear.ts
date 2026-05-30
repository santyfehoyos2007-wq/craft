import * as THREE from "three";
import { BlockType } from "../types";

// Helper to generate a random number within a range
function randRange(min: number, max: number): number {
  return Math.random() * (max - min) + min;
}

// Procedural texture cache for Bear materials so we don't recreate them constantly
const textureCache: Record<string, THREE.Texture> = {};

function getBearTexture(tint: "dark" | "tan" | "light" | "inner_ears"): THREE.Texture {
  if (textureCache[tint]) return textureCache[tint];

  const size = 16;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;

  // Map tint to specific Minecraft bear base RGBs
  let baseR = 74, baseG = 49, baseB = 25; // Default Grizzly Brown
  if (tint === "tan") {
    // Muzzle/Snout
    baseR = 175; baseG = 135; baseB = 89;
  } else if (tint === "light") {
    // Secondary shoulder / shoulder humps
    baseR = 100; baseG = 71; baseB = 41;
  } else if (tint === "inner_ears") {
    // Inner ear detailing
    baseR = 122; baseG = 82; baseB = 58;
  }

  // Draw with pixelated noise
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const factor = 0.84 + Math.random() * 0.28; // classic pixel shading
      const r = Math.max(0, Math.min(255, Math.floor(baseR * factor)));
      const g = Math.max(0, Math.min(255, Math.floor(baseG * factor)));
      const b = Math.max(0, Math.min(255, Math.floor(baseB * factor)));
      ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
      ctx.fillRect(x, y, 1, 1);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  textureCache[tint] = texture;
  return texture;
}

// Low-level WebAudio synthesizer for cute Minecraft Bear sounds (friendly low growls/puffs)
export class BearAudio {
  private static ctx: AudioContext | null = null;

  static playGrowl() {
    try {
      const AudioCtxClass = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtxClass) return;
      if (!this.ctx) {
        this.ctx = new AudioCtxClass();
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume();
      }

      const ctx = this.ctx;
      const osc = ctx.createOscillator();
      const gainNode = ctx.createGain();
      const filter = ctx.createBiquadFilter();

      // Low rumbly triangle wave
      osc.type = "triangle";
      osc.frequency.setValueAtTime(85, ctx.currentTime);
      osc.frequency.linearRampToValueAtTime(32, ctx.currentTime + 1.3);

      // Low pass filter to make it animalistic and muffled
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(160, ctx.currentTime);
      filter.frequency.linearRampToValueAtTime(65, ctx.currentTime + 1.3);

      // Growl envelope
      gainNode.gain.setValueAtTime(0, ctx.currentTime);
      gainNode.gain.linearRampToValueAtTime(0.25, ctx.currentTime + 0.12);
      gainNode.gain.linearRampToValueAtTime(0.22, ctx.currentTime + 0.7);
      gainNode.gain.linearRampToValueAtTime(0.01, ctx.currentTime + 1.3);

      // Vibrato modulator (to simulate standard bear growling vocal chord vibration!)
      const mod = ctx.createOscillator();
      const modGain = ctx.createGain();
      mod.frequency.value = 22; // rumbling tremors per second
      modGain.gain.value = 14;

      mod.connect(modGain);
      modGain.connect(osc.frequency);

      osc.connect(filter);
      filter.connect(gainNode);
      gainNode.connect(ctx.destination);

      mod.start();
      osc.start();

      mod.stop(ctx.currentTime + 1.3);
      osc.stop(ctx.currentTime + 1.3);
    } catch (_) {
      // Audio context blocked by click requirement of browser - ignore silently
    }
  }

  static playEating() {
    try {
      const AudioCtxClass = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtxClass || !this.ctx) return;
      const ctx = this.ctx;

      // Make eating "crunch" sounds using white noise
      const bufferSize = ctx.sampleRate * 0.1; // 0.1 seconds static
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      const noise = ctx.createBufferSource();
      noise.buffer = buffer;

      const bandpass = ctx.createBiquadFilter();
      bandpass.type = "bandpass";
      bandpass.frequency.value = 400; // woody crackly sound

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.08);

      noise.connect(bandpass);
      bandpass.connect(gain);
      gain.connect(ctx.destination);

      noise.start();
    } catch (_) {}
  }
}

export type BearState = "wandering" | "targeting_honey" | "eating_honey" | "rearing";

export class Bear {
  public id: string;
  public position = new THREE.Vector3();
  public velocity = new THREE.Vector3();
  public yaw = 0; // heading angle
  public targetYaw = 0;
  
  // State Machine
  public state: BearState = "wandering";
  private stateTimer = 0;
  private soundTimer = randRange(2, 6);
  
  // Animation variables
  public isRearing = false;
  private rearProgress = 0; // lerping from 0 (walking/horizontal) to 1 (standing/rearing)
  private legSwing = 0;
  private headWobble = 0;
  private targetHoneycomb: THREE.Vector3 | null = null;

  // 3D Visual elements
  public mesh: THREE.Group;
  
  // Hierarchical parts for active rigging/animations
  private torsoGroup: THREE.Group;
  private torsoMesh: THREE.Mesh;
  private headGroup: THREE.Group;
  private armLGroup: THREE.Group;
  private armRGroup: THREE.Group;
  private legL: THREE.Mesh;
  private legR: THREE.Mesh;

  constructor(x: number, y: number, z: number) {
    this.id = Math.random().toString(36).substring(2, 11);
    this.position.set(x, y, z);
    this.yaw = Math.random() * Math.PI * 2;
    this.targetYaw = this.yaw;

    // Generate Bear 3D parts & Rigging hierarchy
    this.mesh = new THREE.Group();
    this.mesh.position.copy(this.position);
    this.mesh.rotation.y = this.yaw;

    // Materials setup
    const furMat = new THREE.MeshLambertMaterial({ map: getBearTexture("dark") });
    const collarMat = new THREE.MeshLambertMaterial({ map: getBearTexture("light") });
    const snoutMat = new THREE.MeshLambertMaterial({ map: getBearTexture("tan") });
    const earMat = new THREE.MeshLambertMaterial({ map: getBearTexture("inner_ears") });
    const blackMat = new THREE.MeshLambertMaterial({ color: 0x111111 });
    const whiteMat = new THREE.MeshLambertMaterial({ color: 0xeeeeee });

    // Pivot definition
    // Torso pivots near the hips (z: -0.4, y: 0.3) so rotating it lifts the front!
    this.torsoGroup = new THREE.Group();
    this.torsoGroup.position.set(0, 0.45, -0.45); // Set relative position within bear mesh
    this.mesh.add(this.torsoGroup);

    // Torso block (Minecraft Grizzly dimensions 1.1x1.1x1.7, skewed slightly back for balance)
    const torsoGeom = new THREE.BoxGeometry(1.2, 1.1, 1.7);
    this.torsoMesh = new THREE.Mesh(torsoGeom, [furMat, furMat, collarMat, furMat, furMat, furMat]);
    this.torsoMesh.position.set(0, 0.55, 0.8); // Offset center so pivot lies at hips (z=0)
    this.torsoMesh.castShadow = true;
    this.torsoMesh.receiveShadow = true;
    this.torsoGroup.add(this.torsoMesh);

    // Shoulder Hump (classic Grizzly Bear look!)
    const humpGeom = new THREE.BoxGeometry(1.0, 0.35, 0.7);
    const hump = new THREE.Mesh(humpGeom, collarMat);
    hump.position.set(0, 0.725, 0.95);
    hump.castShadow = true;
    this.torsoMesh.add(hump);

    // Head group (anchored at front of Torso Group so it pivots nicely when rearing up!)
    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 0.7, 1.6); // Front-top of body
    this.torsoGroup.add(this.headGroup);

    // Head Cube (size: 0.65x0.65x0.65)
    const headGeom = new THREE.BoxGeometry(0.65, 0.65, 0.65);
    const headPart = new THREE.Mesh(headGeom, furMat);
    headPart.position.set(0, 0.28, 0.1); // center
    headPart.castShadow = true;
    this.headGroup.add(headPart);

    // Snout/Muzzle (extends in front of the head)
    const snoutGeom = new THREE.BoxGeometry(0.38, 0.24, 0.32);
    const snout = new THREE.Mesh(snoutGeom, snoutMat);
    snout.position.set(0, 0.13, 0.42);
    snout.castShadow = true;
    this.headGroup.add(snout);

    // 3D nose plates for depth
    const noseGeom = new THREE.BoxGeometry(0.18, 0.08, 0.06);
    const nose = new THREE.Mesh(noseGeom, blackMat);
    nose.position.set(0, 0.09, 0.18);
    snout.add(nose);

    // Left and Right ears
    const earGeom = new THREE.BoxGeometry(0.18, 0.18, 0.1);
    const earLFace = new THREE.Mesh(earGeom, [furMat, furMat, furMat, furMat, earMat, furMat]);
    earLFace.position.set(-0.25, 0.65, 0.02);
    earLFace.rotation.y = 0.05;
    this.headGroup.add(earLFace);

    const earRFace = new THREE.Mesh(earGeom, [furMat, furMat, furMat, furMat, earMat, furMat]);
    earRFace.position.set(0.25, 0.65, 0.02);
    earRFace.rotation.y = -0.05;
    this.headGroup.add(earRFace);

    // 3D Eyes (small plates on the white grid look)
    const eyeGeom = new THREE.BoxGeometry(0.14, 0.08, 0.015);
    const pupilGeom = new THREE.BoxGeometry(0.06, 0.08, 0.02);

    // Left Eye
    const eyeL = new THREE.Mesh(eyeGeom, whiteMat);
    eyeL.position.set(-0.18, 0.32, 0.421);
    this.headGroup.add(eyeL);
    const pupilL = new THREE.Mesh(pupilGeom, blackMat);
    pupilL.position.set(-0.16, 0.32, 0.423);
    this.headGroup.add(pupilL);

    // Right Eye
    const eyeR = new THREE.Mesh(eyeGeom, whiteMat);
    eyeR.position.set(0.18, 0.32, 0.421);
    this.headGroup.add(eyeR);
    const pupilR = new THREE.Mesh(pupilGeom, blackMat);
    pupilR.position.set(0.16, 0.32, 0.423);
    this.headGroup.add(pupilR);

    // Front Left Leg Group (anchored to front bottom of torso so it pivots as shoulder)
    this.armLGroup = new THREE.Group();
    this.armLGroup.position.set(-0.4, 0.1, 1.25);
    this.torsoGroup.add(this.armLGroup);

    const armLMesh = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.7, 0.35), furMat);
    armLMesh.position.set(0, -0.35, 0);
    armLMesh.castShadow = true;
    this.armLGroup.add(armLMesh);

    // Front Right Leg Group
    this.armRGroup = new THREE.Group();
    this.armRGroup.position.set(0.4, 0.1, 1.25);
    this.torsoGroup.add(this.armRGroup);

    const armRMesh = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.7, 0.35), furMat);
    armRMesh.position.set(0, -0.35, 0);
    armRMesh.castShadow = true;
    this.armRGroup.add(armRMesh);

    // Back Left Leg (Connected straight to Root Group so it stays flat on floor)
    this.legL = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.7, 0.38), furMat);
    this.legL.position.set(-0.4, 0.35, -0.4);
    this.legL.castShadow = true;
    this.legL.receiveShadow = true;
    this.mesh.add(this.legL);

    // Back Right Leg
    this.legR = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.7, 0.38), furMat);
    this.legR.position.set(0.4, 0.35, -0.4);
    this.legR.castShadow = true;
    this.legR.receiveShadow = true;
    this.mesh.add(this.legR);
  }

  // Update routine executed in 60fps game frame loop
  public update(
    deltaTime: number,
    game: {
      isSolidBlockAt(x: number, y: number, z: number): boolean;
      getBlockTypeAt(x: number, y: number, z: number): BlockType;
      playerPos: THREE.Vector3;
      selectedBuildBlock: BlockType;
      spawnParticles?: (pos: THREE.Vector3, type: BlockType) => void;
    }
  ) {
    this.stateTimer -= deltaTime;
    this.soundTimer -= deltaTime;

    // Spontaneous growl effects
    if (this.soundTimer <= 0) {
      if (this.state === "eating_honey") {
        BearAudio.playEating();
      } else {
        // Only growl if relatively near player to prevent annoying ghost noises
        const distToPlayer = this.position.distanceTo(game.playerPos);
        if (distToPlayer < 24) {
          BearAudio.playGrowl();
        }
      }
      this.soundTimer = randRange(4, 9);
    }

    // STATE MACHINE DECISION ENGINE
    const distToPlayer = this.position.distanceTo(game.playerPos);
    const holdsHoneyColor = game.selectedBuildBlock === BlockType.HONEYCOMB;

    if (this.state === "eating_honey") {
      this.isRearing = true;
      this.velocity.set(0, this.velocity.y, 0); // Stand still
      
      // Look at honey or do eating animations
      if (this.targetHoneycomb) {
        const angle = Math.atan2(this.targetHoneycomb.x - this.position.x, this.targetHoneycomb.z - this.position.z);
        this.yaw = angle;
        
        // Spawn honey crunching particles
        if (Math.random() < 0.25 && game.spawnParticles) {
          const honeyPos = this.targetHoneycomb.clone().add(new THREE.Vector3(0.5, 0.5, 0.5));
          game.spawnParticles(honeyPos, BlockType.HONEYCOMB);
          BearAudio.playEating();
        }
      }

      if (this.stateTimer <= 0) {
        this.state = "wandering";
        this.stateTimer = randRange(3, 8);
        this.isRearing = false;
        this.targetHoneycomb = null;
      }
    } else {
      // Re-scan surrounding area for honeycombs (radius of 12 blocks)
      const honeycombVector = this.scanForHoneycomb(game);
      if (honeycombVector) {
        this.state = "targeting_honey";
        this.targetHoneycomb = honeycombVector;
      } else if (distToPlayer < 4.5) {
        // Interactive state: rear up to look at player
        this.state = "rearing";
        this.isRearing = true;
        
        // Face player smoothly
        this.targetYaw = Math.atan2(game.playerPos.x - this.position.x, game.playerPos.z - this.position.z);
      } else {
        // Normal wandering state
        if (this.state === "rearing") {
          this.isRearing = false;
          this.state = "wandering";
          this.stateTimer = randRange(2, 6);
        }
        
        if (this.stateTimer <= 0) {
          this.state = "wandering";
          this.stateTimer = randRange(4, 8);
          this.targetYaw = this.yaw + randRange(-Math.PI / 2, Math.PI / 2);
        }
      }

      // Execute movement
      if (this.state === "targeting_honey" && this.targetHoneycomb) {
        const dist = this.position.distanceTo(this.targetHoneycomb);
        this.targetYaw = Math.atan2(this.targetHoneycomb.x - this.position.x, this.targetHoneycomb.z - this.position.z);
        
        if (dist < 2.0) {
          // Reached the delicious honeycomb! Start eating!
          this.state = "eating_honey";
          this.stateTimer = 5.0; // eat for 5 seconds
          this.isRearing = true;
          this.velocity.set(0, this.velocity.y, 0);
          BearAudio.playGrowl();
        } else {
          // Charge target with 1.8 units speed
          this.yaw = this.lerpAngle(this.yaw, this.targetYaw, 0.08);
          this.velocity.x = Math.sin(this.yaw) * 1.8;
          this.velocity.z = Math.cos(this.yaw) * 1.8;
        }
      } else if (holdsHoneyColor && distToPlayer < 12.0) {
        // Player holds honey in hands! Attract bear nicely
        this.targetYaw = Math.atan2(game.playerPos.x - this.position.x, game.playerPos.z - this.position.z);
        this.yaw = this.lerpAngle(this.yaw, this.targetYaw, 0.08);
        
        if (distToPlayer > 3.0) {
          this.velocity.x = Math.sin(this.yaw) * 1.6;
          this.velocity.z = Math.cos(this.yaw) * 1.6;
          this.isRearing = false;
        } else {
          // Stop and ask/rear up nicely!
          this.velocity.set(0, this.velocity.y, 0);
          this.isRearing = true;
        }
      } else {
        // Standard Wander physics
        this.yaw = this.lerpAngle(this.yaw, this.targetYaw, 0.04);
        this.velocity.x = Math.sin(this.yaw) * 0.9;
        this.velocity.z = Math.cos(this.yaw) * 0.9;
      }
    }

    // Apply GRAVITY Physics
    const gravity = 9.8;
    this.velocity.y -= gravity * deltaTime;

    // Slide and check collisions in XYZ
    const nextX = this.position.clone();
    nextX.x += this.velocity.x * deltaTime;
    if (!this.checkBlocksCollision(nextX.x, this.position.y, this.position.z, game)) {
      this.position.x = nextX.x;
    } else {
      // Jump up 1 step automatically to step block obstacles (autostep!)
      if (!this.checkBlocksCollision(nextX.x, this.position.y + 1.1, this.position.z, game)) {
        this.position.x = nextX.x;
        this.position.y += 0.5;
      } else {
        this.velocity.x = 0;
        this.targetYaw += Math.PI / 2; // turn away
      }
    }

    const nextZ = this.position.clone();
    nextZ.z += this.velocity.z * deltaTime;
    if (!this.checkBlocksCollision(this.position.x, this.position.y, nextZ.z, game)) {
      this.position.z = nextZ.z;
    } else {
      // Autostep block barrier
      if (!this.checkBlocksCollision(this.position.x, this.position.y + 1.1, nextZ.z, game)) {
        this.position.z = nextZ.z;
        this.position.y += 0.5;
      } else {
        this.velocity.z = 0;
        this.targetYaw += Math.PI / 2;
      }
    }

    const nextY = this.position.clone();
    nextY.y += this.velocity.y * deltaTime;
    if (!this.checkBlocksCollision(this.position.x, nextY.y, this.position.z, game)) {
      this.position.y = nextY.y;
    } else {
      if (this.velocity.y < 0) {
        // Landed perfectly on a voxel, snap to integer
        this.position.y = Math.floor(this.position.y);
        this.velocity.y = 0;
      } else {
        this.velocity.y = 0;
      }
    }

    // Snapping boundary limits
    if (this.position.y < -1) {
      this.position.y = 15;
      this.velocity.set(0, 0, 0);
    }

    // SYNC THREE MESH GRAPHICS
    this.mesh.position.copy(this.position);
    this.mesh.rotation.y = this.yaw;

    // ANIMATE RIGS Smoothly depending on bearing state
    // Lerner rearProgress between 0 and 1
    const targetRear = this.isRearing ? 1.0 : 0.0;
    this.rearProgress += (targetRear - this.rearProgress) * 0.1;

    // Torso rotation tilts up around back hip pivot
    const maxTilt = -Math.PI / 2.3; // Stand up ~78 degrees
    this.torsoGroup.rotation.x = this.rearProgress * maxTilt;

    // Synchronize Leg Walk loop animations
    const isMoving = Math.abs(this.velocity.x) > 0.1 || Math.abs(this.velocity.z) > 0.1;
    if (isMoving && !this.isRearing) {
      this.legSwing += deltaTime * 5.0;
      this.headWobble = Math.sin(this.legSwing * 2.0) * 0.04;
    } else {
      this.legSwing = 0;
      this.headWobble += (0 - this.headWobble) * 0.1;
    }

    // Walk limb swinging math
    const swingFactor = Math.sin(this.legSwing) * 0.45;
    
    // Front Legs / arms (are children of Torso, so they rotate with it)
    if (this.rearProgress > 0.1) {
      // If rearing up, front paws stay raised and wave around sniffing
      const wave = Math.sin(performance.now() * 0.005) * 0.12;
      const waveOffset = Math.sin(performance.now() * 0.003) * 0.05;
      this.armLGroup.rotation.x = -Math.PI / 4 + wave + waveOffset;
      this.armRGroup.rotation.x = -Math.PI / 4 - wave + waveOffset;
      this.armLGroup.rotation.z = -0.1;
      this.armRGroup.rotation.z = 0.1;
    } else {
      // standard walking swings opposite limbs
      this.armLGroup.rotation.x = swingFactor;
      this.armRGroup.rotation.x = -swingFactor;
      this.armLGroup.rotation.z = 0;
      this.armRGroup.rotation.z = 0;
    }

    // Rear Legs remain attached directly to the Root node (so they remain supporting the weight below torso)
    if (this.rearProgress > 0.1) {
      // Rear slightly wider base pose
      this.legL.rotation.x = -this.rearProgress * 0.15;
      this.legR.rotation.x = -this.rearProgress * 0.15;
    } else {
      this.legL.rotation.x = -swingFactor;
      this.legR.rotation.x = swingFactor;
    }

    // Make Head wobble slightly and look straight forward / face slightly upwards if reared
    this.headGroup.rotation.z = this.headWobble;
    this.headGroup.rotation.x = (this.isRearing ? 0.35 : 0.0) + Math.sin(performance.now() * 0.001) * 0.03;
  }

  // Helper method: locate honeycombs around bear coordinates
  private scanForHoneycomb(game: { getBlockTypeAt(x: number, y: number, z: number): BlockType }): THREE.Vector3 | null {
    const rx = Math.floor(this.position.x);
    const ry = Math.floor(this.position.y);
    const rz = Math.floor(this.position.z);
    
    const range = 10;
    let nearestHoney: THREE.Vector3 | null = null;
    let minDist = 9999;

    for (let dx = -range; dx <= range; dx++) {
      for (let dy = -4; dy <= 6; dy++) {
        for (let dz = -range; dz <= range; dz++) {
          const type = game.getBlockTypeAt(rx + dx, ry + dy, rz + dz);
          if (type === BlockType.HONEYCOMB) {
            const pos = new THREE.Vector3(rx + dx, ry + dy, rz + dz);
            const dist = this.position.distanceTo(pos);
            if (dist < minDist) {
              minDist = dist;
              nearestHoney = pos;
            }
          }
        }
      }
    }
    return nearestHoney;
  }

  // Bound check collision simulator
  private checkBlocksCollision(
    px: number,
    py: number,
    pz: number,
    game: { isSolidBlockAt(x: number, y: number, z: number): boolean }
  ): boolean {
    const r = 0.55; // horizontal radius bounding box of bear
    const h = 1.1;  // height of bear body
    
    // Test points at front, back, sides, and bottom
    const points = [
      new THREE.Vector3(px - r, py + 0.1, pz - r),
      new THREE.Vector3(px + r, py + 0.1, pz - r),
      new THREE.Vector3(px - r, py + 0.1, pz + r),
      new THREE.Vector3(px + r, py + 0.1, pz + r),
      new THREE.Vector3(px - r, py + h - 0.2, pz - r),
      new THREE.Vector3(px + r, py + h - 0.2, pz - r),
      new THREE.Vector3(px - r, py + h - 0.2, pz + r),
      new THREE.Vector3(px + r, py + h - 0.2, pz + r)
    ];

    for (const p of points) {
      if (game.isSolidBlockAt(Math.floor(p.x), Math.floor(p.y), Math.floor(p.z))) {
        return true;
      }
    }
    return false;
  }

  private lerpAngle(current: number, target: number, speed: number): number {
    let diff = target - current;
    while (diff < -Math.PI) diff += Math.PI * 2;
    while (diff > Math.PI) diff -= Math.PI * 2;
    return current + diff * speed;
  }
}

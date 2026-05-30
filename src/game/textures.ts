import * as THREE from "three";
import { BlockType } from "../types";

// Helper to generate a random number within a range
function randRange(min: number, max: number): number {
  return Math.random() * (max - min) + min;
}

// Generate procedurally generated 16x16 pixel textures
export function createPixelTexture(textureType: string): THREE.Texture {
  const size = 16;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");

  if (!ctx) {
    // Fallback if canvas context fails
    return new THREE.DataTexture(new Uint8Array([255, 0, 0, 255]), 1, 1);
  }

  // Draw pixel data depending on the texture type
  switch (textureType) {
    case "grass_top":
      // Vibrant green with organic noise and shadow spots
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const g = Math.floor(randRange(160, 210));
          const r = Math.floor(g * 0.45);
          const b = Math.floor(g * 0.2);
          ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
          ctx.fillRect(x, y, 1, 1);
        }
      }
      break;

    case "dirt":
      // Rich earth brown with some gravel chunks
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const r = Math.floor(randRange(90, 125));
          const g = Math.floor(r * 0.65);
          const b = Math.floor(r * 0.45);
          ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
          ctx.fillRect(x, y, 1, 1);
        }
      }
      break;

    case "grass_side":
      // Top 3-5 pixels are grass (green), bottom are dirt (brown) with standard staggered tooth transition
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const grassHeight = 3 + Math.floor(Math.sin(x * 12.0) * 1) + (x % 3 === 0 ? 1 : 0);
          if (y < grassHeight) {
            // Grass green
            const g = Math.floor(randRange(150, 195));
            const r = Math.floor(g * 0.45);
            const b = Math.floor(g * 0.25);
            ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
          } else {
            // Dirt brown
            const r = Math.floor(randRange(90, 125));
            const g = Math.floor(r * 0.65);
            const b = Math.floor(r * 0.45);
            ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
          }
          ctx.fillRect(x, y, 1, 1);
        }
      }
      break;

    case "stone":
      // Slate gray with natural cracks
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const noise = randRange(110, 140);
          const drawCracks = Math.random() < 0.08;
          const tone = drawCracks ? noise * 0.7 : noise;
          ctx.fillStyle = `rgb(${tone}, ${tone}, ${tone})`;
          ctx.fillRect(x, y, 1, 1);
        }
      }
      break;

    case "wood_top":
      // Concentric circles representing tree rings
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const dx = x - 7.5;
          const dy = y - 7.5;
          const dist = Math.sqrt(dx * dx + dy * dy);
          const ring = Math.floor(dist) % 3;
          let r = 160;
          let g = 120;
          let b = 80;

          if (dist > 7) {
            // Bark color
            r = 74;
            g = 52;
            b = 30;
          } else if (ring === 0) {
            r = 145;
            g = 105;
            b = 70;
          }
          // Add minor noise
          const factor = randRange(0.9, 1.05);
          ctx.fillStyle = `rgb(${Math.floor(r * factor)}, ${Math.floor(g * factor)}, ${Math.floor(b * factor)})`;
          ctx.fillRect(x, y, 1, 1);
        }
      }
      break;

    case "wood_side":
      // Rough dark brown bark texture with vertical ridges
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const stripe = (x % 4 === 0) || (x % 7 === 0 && Math.random() > 0.4);
          let r = stripe ? randRange(55, 75) : randRange(85, 110);
          let g = r * 0.65;
          let b = r * 0.45;
          ctx.fillStyle = `rgb(${Math.floor(r)}, ${Math.floor(g)}, ${Math.floor(b)})`;
          ctx.fillRect(x, y, 1, 1);
        }
      }
      break;

    case "leaves":
      // Dark/light green with random air gaps (transparency)
      ctx.clearRect(0, 0, size, size);
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          if (Math.random() < 0.18) {
            // Transparent speckles
            continue;
          }
          const g = Math.floor(randRange(80, 150));
          const r = Math.floor(g * 0.15);
          const b = Math.floor(g * 0.2);
          ctx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.95)`;
          ctx.fillRect(x, y, 1, 1);
        }
      }
      break;

    case "plank":
      // Pine wood plank with borders and lines
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const isBorder = (y === 0 || y === 15 || y === 8 || x === 0 || x === 15);
          let r = 194;
          let g = 142;
          let b = 90;

          if (isBorder) {
            r = 139;
            g = 95;
            b = 52;
          }
          const factor = randRange(0.85, 1.1);
          ctx.fillStyle = `rgb(${Math.floor(r * factor)}, ${Math.floor(g * factor)}, ${Math.floor(b * factor)})`;
          ctx.fillRect(x, y, 1, 1);
        }
      }
      break;

    case "glass":
      // Mostly clear with blue highlights and frame lines
      ctx.clearRect(0, 0, size, size);
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const isBorder = (y === 0 || y === 15 || x === 0 || x === 15);
          const isStreak = (x + y === 12 && x > 3 && x < 10) || (x + y === 14 && x > 7 && x < 12);

          if (isBorder) {
            ctx.fillStyle = "rgba(226, 232, 240, 0.75)";
            ctx.fillRect(x, y, 1, 1);
          } else if (isStreak) {
            ctx.fillStyle = "rgba(255, 255, 255, 0.65)";
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
      break;

    case "sand":
      // Light yellow, dry desert texture
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const r = Math.floor(randRange(225, 245));
          const g = Math.floor(r * 0.93);
          const b = Math.floor(r * 0.68);
          ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
          ctx.fillRect(x, y, 1, 1);
        }
      }
      break;

    case "brick":
      // Red rectangular layout bricks with gray cement lines
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const isMortar = (y % 4 === 0) || ((y < 4 || (y >= 8 && y < 12)) ? x % 8 === 0 : (x + 4) % 8 === 0);
          if (isMortar) {
            ctx.fillStyle = "#cbd5e1"; // gray mortar
          } else {
            const r = Math.floor(randRange(155, 190));
            const g = Math.floor(r * 0.3);
            const b = Math.floor(r * 0.25);
            ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
          }
          ctx.fillRect(x, y, 1, 1);
        }
      }
      break;

    case "cobblestone":
      // Rough gray stone fragments in mortar
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const isMortar = ((x + y) % 5 === 0) || Math.random() < 0.15;
          if (isMortar) {
            ctx.fillStyle = "#44403c"; // stone shadow
          } else {
            const r = Math.floor(randRange(95, 125));
            ctx.fillStyle = `rgb(${r}, ${r}, ${r})`;
          }
          ctx.fillRect(x, y, 1, 1);
        }
      }
      break;

    case "coal":
    case "iron":
    case "gold":
    case "diamond": {
      // Gray stone baseline, with flecks of ore
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          ctx.fillStyle = `rgb(${Math.floor(randRange(110, 130))}, ${Math.floor(randRange(110, 130))}, ${Math.floor(randRange(110, 130))})`;
          ctx.fillRect(x, y, 1, 1);
        }
      }
      // Determine mineral color
      let mineralColor = "#000";
      if (textureType === "coal") mineralColor = "#1a1a1a";
      else if (textureType === "iron") mineralColor = "#d7a17c";
      else if (textureType === "gold") mineralColor = "#facc15";
      else if (textureType === "diamond") mineralColor = "#22d3ee";

      // Draw ore deposits in clusters
      const clusters = textureType === "diamond" ? 2 : 3;
      for (let c = 0; c < clusters; c++) {
        const cx = Math.floor(randRange(2, 13));
        const cy = Math.floor(randRange(2, 13));
        ctx.fillStyle = mineralColor;
        ctx.fillRect(cx, cy, 1, 1);
        if (Math.random() > 0.3) ctx.fillRect(cx + 1, cy, 1, 1);
        if (Math.random() > 0.4) ctx.fillRect(cx, cy + 1, 1, 1);
        if (Math.random() > 0.5) ctx.fillRect(cx - 1, cy, 1, 1);
      }
      break;
    }

    case "bedrock": {
      // Intense, dark, contrast-heavy obsidian/bedrock blend
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const dark = Math.random() > 0.5;
          const scale = dark ? randRange(10, 25) : randRange(40, 65);
          ctx.fillStyle = `rgb(${scale}, ${scale}, ${scale})`;
          ctx.fillRect(x, y, 1, 1);
        }
      }
      break;
    }

    case "honeycomb_side": {
      // Beehive look: horizontal stripes with rich yellow and orange colors, and some honey oozing out plus small bee holes!
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const isDarkBorder = (y % 4 === 0);
          const isHoney = (x >= 4 && x <= 6 && y >= 5 && y <= 8) || (x >= 11 && x <= 12 && y >= 9 && y <= 12);
          const isBeeHole = (y === 6 && x === 8) || (y === 7 && x === 8) || (y === 10 && x === 3) || (y === 11 && x === 3);

          if (isBeeHole) {
            ctx.fillStyle = "#1e1b4b";
          } else if (isHoney) {
            const factor = randRange(0.95, 1.15);
            ctx.fillStyle = `rgb(${Math.floor(245 * factor)}, ${Math.floor(158 * factor)}, ${Math.floor(11 * factor)})`;
          } else if (isDarkBorder) {
            const factor = randRange(0.95, 1.05);
            ctx.fillStyle = `rgb(${Math.floor(161 * factor)}, ${Math.floor(98 * factor)}, ${Math.floor(7 * factor)})`;
          } else {
            const factor = randRange(0.95, 1.08);
            ctx.fillStyle = `rgb(${Math.floor(234 * factor)}, ${Math.floor(179 * factor)}, ${Math.floor(8 * factor)})`;
          }
          ctx.fillRect(x, y, 1, 1);
        }
      }
      break;
    }

    case "honeycomb_top": {
      // Top concentric ring pattern in dark gold/orange
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const dx = x - 7.5;
          const dy = y - 7.5;
          const dist = Math.sqrt(dx * dx + dy * dy);
          const ring = Math.floor(dist) % 4;
          
          let r = 234;
          let g = 179;
          let b = 8;
          
          if (ring === 0) {
            r = 161;
            g = 98;
            b = 7;
          } else if (ring === 2) {
            r = 202;
            g = 138;
            b = 4;
          }
          
          const factor = randRange(0.95, 1.05);
          ctx.fillStyle = `rgb(${Math.floor(r * factor)}, ${Math.floor(g * factor)}, ${Math.floor(b * factor)})`;
          ctx.fillRect(x, y, 1, 1);
        }
      }
      break;
    }

    default:
      // Fallback grid pattern
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, size, size);
      ctx.fillStyle = "#cccccc";
      ctx.fillRect(0, 0, size / 2, size / 2);
      ctx.fillRect(size / 2, size / 2, size / 2, size / 2);
  }

  const texture = new THREE.CanvasTexture(canvas);
  // Important: Disable anti-aliasing to make pixel art crisp!
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

// Map each material / BlockType to an array of textures [PX, NX, PY, NY, PZ, NZ] (corresponding to ThreeJS cuboid materials order: right, left, top, bottom, front, back)
export function getBlockMaterials(type: BlockType): THREE.Material[] {
  const materials: THREE.Material[] = [];
  
  // Cache to avoid creating textures on every block model.
  if (!globalTextureCache) {
    globalTextureCache = {};
  }

  const getCachedTexture = (key: string) => {
    if (!globalTextureCache[key]) {
      globalTextureCache[key] = createPixelTexture(key);
    }
    return globalTextureCache[key];
  };

  const createMaterial = (textureKey: string, transparent = false) => {
    return new THREE.MeshLambertMaterial({
      map: getCachedTexture(textureKey),
      transparent: transparent,
      alphaTest: transparent ? 0.1 : 0.0,
      shadowSide: THREE.DoubleSide,
    });
  };

  switch (type) {
    case BlockType.GRASS: {
      const side = createMaterial("grass_side");
      const top = createMaterial("grass_top");
      const bottom = createMaterial("dirt");
      // PX, NX, PY, NY, PZ, NZ => Right, Left, Top, Bottom, Front, Back
      return [side, side, top, bottom, side, side];
    }
    case BlockType.DIRT: {
      const mat = createMaterial("dirt");
      return [mat, mat, mat, mat, mat, mat];
    }
    case BlockType.STONE: {
      const mat = createMaterial("stone");
      return [mat, mat, mat, mat, mat, mat];
    }
    case BlockType.WOOD: {
      const side = createMaterial("wood_side");
      const topBottom = createMaterial("wood_top");
      return [side, side, topBottom, topBottom, side, side];
    }
    case BlockType.LEAVES: {
      const mat = createMaterial("leaves", true);
      return [mat, mat, mat, mat, mat, mat];
    }
    case BlockType.PLANK: {
      const mat = createMaterial("plank");
      return [mat, mat, mat, mat, mat, mat];
    }
    case BlockType.GLASS: {
      const mat = new THREE.MeshPhysicalMaterial({
        map: getCachedTexture("glass"),
        transparent: true,
        opacity: 0.95,
        roughness: 0.1,
        metalness: 0.1,
        transmission: 0.6,
        thickness: 0.1,
        side: THREE.DoubleSide,
        depthWrite: true,
      });
      return [mat, mat, mat, mat, mat, mat];
    }
    case BlockType.SAND: {
      const mat = createMaterial("sand");
      return [mat, mat, mat, mat, mat, mat];
    }
    case BlockType.BRICK: {
      const mat = createMaterial("brick");
      return [mat, mat, mat, mat, mat, mat];
    }
    case BlockType.COBBLESTONE: {
      const mat = createMaterial("cobblestone");
      return [mat, mat, mat, mat, mat, mat];
    }
    case BlockType.COAL_ORE: {
      const mat = createMaterial("coal");
      return [mat, mat, mat, mat, mat, mat];
    }
    case BlockType.IRON_ORE: {
      const mat = createMaterial("iron");
      return [mat, mat, mat, mat, mat, mat];
    }
    case BlockType.GOLD_ORE: {
      const mat = createMaterial("gold");
      return [mat, mat, mat, mat, mat, mat];
    }
    case BlockType.DIAMOND_ORE: {
      const mat = createMaterial("diamond");
      return [mat, mat, mat, mat, mat, mat];
    }
    case BlockType.BEDROCK: {
      const mat = createMaterial("bedrock");
      return [mat, mat, mat, mat, mat, mat];
    }
    case BlockType.HONEYCOMB: {
      const side = createMaterial("honeycomb_side");
      const topBottom = createMaterial("honeycomb_top");
      return [side, side, topBottom, topBottom, side, side];
    }
    default: {
      const fallback = new THREE.MeshBasicMaterial({ color: 0xff00ff });
      return [fallback, fallback, fallback, fallback, fallback, fallback];
    }
  }
}

let globalTextureCache: Record<string, THREE.Texture> | null = null;
export function clearTextureCache() {
  if (globalTextureCache) {
    Object.values(globalTextureCache).forEach((t) => t.dispose());
    globalTextureCache = null;
  }
}

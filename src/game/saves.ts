import { SavedWorld, BlockType, Position } from "../types";

const LOCAL_STORAGE_KEY = "minecraft_js_saved_worlds";

export function getSavedWorlds(): SavedWorld[] {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch (e) {
    console.error("Failed to load saved worlds:", e);
    return [];
  }
}

export function saveWorld(world: SavedWorld): void {
  try {
    const worlds = getSavedWorlds();
    const index = worlds.findIndex((w) => w.id === world.id);
    if (index >= 0) {
      worlds[index] = world;
    } else {
      worlds.push(world);
    }
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(worlds));
  } catch (e) {
    console.error("Failed to save world:", e);
  }
}

export function deleteWorld(id: string): void {
  try {
    const worlds = getSavedWorlds();
    const filtered = worlds.filter((w) => w.id !== id);
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(filtered));
  } catch (e) {
    console.error("Failed to delete world:", e);
  }
}

export function createNewWorld(name: string): SavedWorld {
  const defaultHotbar = [
    BlockType.GRASS,
    BlockType.DIRT,
    BlockType.STONE,
    BlockType.WOOD,
    BlockType.LEAVES,
    BlockType.PLANK,
    BlockType.GLASS,
    BlockType.SAND,
    BlockType.BRICK,
  ];

  const defaultPlayerPos: Position = { x: 0, y: 15, z: 0 };

  const newWorld: SavedWorld = {
    id: `world_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    name: name.trim() || `Mundo Nuevo #${Date.now().toString().slice(-4)}`,
    createdAt: new Date().toLocaleDateString("es-ES", {
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }),
    seed: Math.floor(Math.random() * 1000000),
    edits: [], // No block adjustments initially
    playerPosition: defaultPlayerPos,
    playerRotation: { y: 0, x: 0 },
    hotbar: defaultHotbar,
  };

  saveWorld(newWorld);
  return newWorld;
}

// Generate some sample mock world if list is empty
export function initializeDefaultWorldsIfEmpty(): SavedWorld[] {
  const worlds = getSavedWorlds();
  if (worlds.length === 0) {
    const world1 = createNewWorld("Supervivencia Clásica");
    const world2 = createNewWorld("Mundo Plano (Creador)");
    // Modify second world seed to evoke a flat world vibe in generator if we want, or just a sample
    world2.seed = 9999;
    return [world1, world2];
  }
  return worlds;
}

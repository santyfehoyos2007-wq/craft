export enum BlockType {
  AIR = 0,
  GRASS = 1,
  DIRT = 2,
  STONE = 3,
  WOOD = 4,
  LEAVES = 5,
  PLANK = 6,
  GLASS = 7,
  SAND = 8,
  BRICK = 9,
  COBBLESTONE = 10,
  COAL_ORE = 11,
  IRON_ORE = 12,
  GOLD_ORE = 13,
  DIAMOND_ORE = 14,
  BEDROCK = 15,
  HONEYCOMB = 16,
}

export interface BlockConfig {
  type: BlockType;
  name: string;
  icon: string; // Dynamic icon or emoji
  color: string; // Fallback flat hex color
  textureType: string; // Pattern style for procedural texturing
  isSolid: boolean;
  isTransparent: boolean;
}

export const BLOCK_CONFIGS: Record<BlockType, BlockConfig> = {
  [BlockType.AIR]: {
    type: BlockType.AIR,
    name: "Aire",
    icon: "💨",
    color: "#000000",
    textureType: "transparent",
    isSolid: false,
    isTransparent: true,
  },
  [BlockType.GRASS]: {
    type: BlockType.GRASS,
    name: "Césped",
    icon: "🌱",
    color: "#4ade80",
    textureType: "grass",
    isSolid: true,
    isTransparent: false,
  },
  [BlockType.DIRT]: {
    type: BlockType.DIRT,
    name: "Tierra",
    icon: "🟫",
    color: "#854d0e",
    textureType: "dirt",
    isSolid: true,
    isTransparent: false,
  },
  [BlockType.STONE]: {
    type: BlockType.STONE,
    name: "Piedra",
    icon: "🪨",
    color: "#78716c",
    textureType: "stone",
    isSolid: true,
    isTransparent: false,
  },
  [BlockType.WOOD]: {
    type: BlockType.WOOD,
    name: "Tronco",
    icon: "🪵",
    color: "#b45309",
    textureType: "wood",
    isSolid: true,
    isTransparent: false,
  },
  [BlockType.LEAVES]: {
    type: BlockType.LEAVES,
    name: "Hojas",
    icon: "🍃",
    color: "#15803d",
    textureType: "leaves",
    isSolid: true,
    isTransparent: true,
  },
  [BlockType.PLANK]: {
    type: BlockType.PLANK,
    name: "Madera",
    icon: "📦",
    color: "#d97706",
    textureType: "plank",
    isSolid: true,
    isTransparent: false,
  },
  [BlockType.GLASS]: {
    type: BlockType.GLASS,
    name: "Vidrio",
    icon: "⬜",
    color: "#e2e8f0",
    textureType: "glass",
    isSolid: true,
    isTransparent: true,
  },
  [BlockType.SAND]: {
    type: BlockType.SAND,
    name: "Arena",
    icon: "⏳",
    color: "#fef08a",
    textureType: "sand",
    isSolid: true,
    isTransparent: false,
  },
  [BlockType.BRICK]: {
    type: BlockType.BRICK,
    name: "Ladrillo",
    icon: "🧱",
    color: "#b91c1c",
    textureType: "brick",
    isSolid: true,
    isTransparent: false,
  },
  [BlockType.COBBLESTONE]: {
    type: BlockType.COBBLESTONE,
    name: "Adoquín",
    icon: "🧱",
    color: "#57534e",
    textureType: "cobblestone",
    isSolid: true,
    isTransparent: false,
  },
  [BlockType.COAL_ORE]: {
    type: BlockType.COAL_ORE,
    name: "Carbón",
    icon: "🌑",
    color: "#292524",
    textureType: "coal",
    isSolid: true,
    isTransparent: false,
  },
  [BlockType.IRON_ORE]: {
    type: BlockType.IRON_ORE,
    name: "Hierro",
    icon: "⛓️",
    color: "#a8a29e",
    textureType: "iron",
    isSolid: true,
    isTransparent: false,
  },
  [BlockType.GOLD_ORE]: {
    type: BlockType.GOLD_ORE,
    name: "Oro",
    icon: "🪙",
    color: "#eab308",
    textureType: "gold",
    isSolid: true,
    isTransparent: false,
  },
  [BlockType.DIAMOND_ORE]: {
    type: BlockType.DIAMOND_ORE,
    name: "Diamante",
    icon: "💎",
    color: "#06b6d4",
    textureType: "diamond",
    isSolid: true,
    isTransparent: false,
  },
  [BlockType.BEDROCK]: {
    type: BlockType.BEDROCK,
    name: "Bedrock",
    icon: "⬛",
    color: "#1c1917",
    textureType: "bedrock",
    isSolid: true,
    isTransparent: false,
  },
  [BlockType.HONEYCOMB]: {
    type: BlockType.HONEYCOMB,
    name: "Panal de Miel",
    icon: "🍯",
    color: "#eab308",
    textureType: "honeycomb",
    isSolid: true,
    isTransparent: false,
  },
};

export interface Position {
  x: number;
  y: number;
  z: number;
}

// Struct to store user block edits in the world (placed or broken)
export interface BlockEdit {
  x: number;
  y: number;
  z: number;
  type: BlockType; // What block is here. AIR if deleted.
}

export interface SavedWorld {
  id: string;
  name: string;
  createdAt: string;
  seed: number;
  edits: BlockEdit[];
  playerPosition: Position;
  playerRotation: { y: number; x: number }; // yaw, pitch
  hotbar: BlockType[];
}

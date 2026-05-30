/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from "react";
import {
  SavedWorld,
  BlockType,
  BLOCK_CONFIGS,
  Position,
  BlockEdit,
} from "./types";
import {
  getSavedWorlds,
  createNewWorld,
  deleteWorld,
  saveWorld,
  initializeDefaultWorldsIfEmpty,
} from "./game/saves";
import { GameEngine } from "./game/GameEngine";
import { HUD } from "./components/HUD";
import { Inventory } from "./components/Inventory";
import { InstructionScreen } from "./components/InstructionScreen";
import { EyeOff, Layers, BookOpen, Compass } from "lucide-react";

export default function App() {
  const containerRef = useRef<HTMLDivElement>(null);
  const gameEngineRef = useRef<GameEngine | null>(null);

  // States
  const [worlds, setWorlds] = useState<SavedWorld[]>([]);
  const [activeWorld, setActiveWorld] = useState<SavedWorld | null>(null);
  
  // Game metrics
  const [currentVoxel, setCurrentVoxel] = useState({
    x: 0,
    y: 15,
    z: 0,
    isOnGround: false,
    activeBlocksCount: 0,
    currentSeed: 0,
  });

  // UI States
  const [isInventoryOpen, setIsInventoryOpen] = useState(false);
  const [isPointerLocked, setIsPointerLocked] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState(0);
  const [flightActive, setFlightActive] = useState(false);

  // Initialize saved worlds from storage on mounting
  useEffect(() => {
    const loadedWorlds = initializeDefaultWorldsIfEmpty();
    setWorlds(loadedWorlds);
    
    // Select the first world by default
    if (loadedWorlds.length > 0) {
      setActiveWorld(loadedWorlds[0]);
    }
  }, []);

  // Set up Pointer Lock listeners to toggle overlay screens when user taps ESC
  useEffect(() => {
    const handlePointerLockChange = () => {
      const isLocked = document.pointerLockElement !== null && 
                       document.pointerLockElement.id === "minecraft-canvas";
      setIsPointerLocked(isLocked);
      
      // If pointer lock was lost and inventory is NOT open, 
      // the game is paused (re-trigger overlays)
      if (!isLocked && !isInventoryOpen) {
        // pointer lost
      }
    };

    document.addEventListener("pointerlockchange", handlePointerLockChange);
    return () => {
      document.removeEventListener("pointerlockchange", handlePointerLockChange);
    };
  }, [isInventoryOpen]);

  // Capture global key shortcuts: Number keys (1-9) to swap slots, "E" to toggle inventory, "F" for flight
  useEffect(() => {
    const handleGlobalKeys = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();

      // Swipe through active quick slot numbers
      if (key >= "1" && key <= "9") {
        const slotIdx = parseInt(key) - 1;
        setSelectedSlot(slotIdx);
        if (gameEngineRef.current && activeWorld) {
          gameEngineRef.current.selectedBuildBlock = activeWorld.hotbar[slotIdx];
        }
      }

      // E key opens/closes inventory palette
      if (key === "e") {
        e.preventDefault();
        toggleInventory();
      }

      // F key toggles active gravity physics
      if (key === "f") {
        setFlightActive((prev) => !prev);
      }
    };

    window.addEventListener("keydown", handleGlobalKeys);
    return () => {
      window.removeEventListener("keydown", handleGlobalKeys);
    };
  }, [activeWorld, isInventoryOpen, selectedSlot]);

  // Instantiates the 3D game rendering engine on the container
  useEffect(() => {
    if (!containerRef.current || !activeWorld) return;

    // Dispose old engine if loading a different world
    if (gameEngineRef.current) {
      gameEngineRef.current.dispose();
      gameEngineRef.current = null;
    }

    const stateCallback = (gameState: any) => {
      setCurrentVoxel(gameState);
    };

    // Incremental Autosave callback triggered on placing/breaking blocks or moving
    const saveCallback = (
      edits: BlockEdit[],
      playerPos: Position,
      playerRot: { y: number; x: number }
    ) => {
      setActiveWorld((current) => {
        if (!current) return null;
        const updated: SavedWorld = {
          ...current,
          edits,
          playerPosition: playerPos,
          playerRotation: playerRot,
        };
        // Persist directly to LocalStorage
        saveWorld(updated);
        return updated;
      });
    };

    // Instantiate core ThreeJS Engine
    const engine = new GameEngine(
      containerRef.current,
      activeWorld,
      stateCallback,
      saveCallback
    );

    // Synchronize initial build block assignment
    engine.selectedBuildBlock = activeWorld.hotbar[selectedSlot];
    gameEngineRef.current = engine;

    return () => {
      if (gameEngineRef.current) {
        gameEngineRef.current.dispose();
        gameEngineRef.current = null;
      }
    };
  }, [activeWorld?.id]);

  // Adjust active build block when player clicks slots on HUD
  const handleSelectSlot = (idx: number) => {
    setSelectedSlot(idx);
    if (gameEngineRef.current && activeWorld) {
      gameEngineRef.current.selectedBuildBlock = activeWorld.hotbar[idx];
    }
  };

  // Synchronize dynamic hotbar assignments from the inventory config mapper
  const handleUpdateHotbar = (newHotbar: BlockType[]) => {
    if (!activeWorld) return;

    const updatedWorld = {
      ...activeWorld,
      hotbar: newHotbar,
    };
    
    // Save to database
    saveWorld(updatedWorld);
    setActiveWorld(updatedWorld);

    // Sync state lists
    setWorlds(getSavedWorlds());

    // Update active building cursor in game engine
    if (gameEngineRef.current) {
      gameEngineRef.current.selectedBuildBlock = newHotbar[selectedSlot];
    }
  };

  // Toggle Inventory window opening
  const toggleInventory = () => {
    setIsInventoryOpen((prev) => {
      const targetState = !prev;
      if (targetState) {
        // Exiting pointer lock when launching overlay picker
        document.exitPointerLock();
      } else {
        // Re-focus on canvas when closing inventory
        setTimeout(() => {
          const canvas = document.getElementById("minecraft-canvas");
          canvas?.requestPointerLock();
        }, 120);
      }
      return targetState;
    });
  };

  // Start pointer lock capture when clicking play screen or canvas pause
  const handleStartGameAndLock = () => {
    setIsInventoryOpen(false);
    const canvas = document.getElementById("minecraft-canvas");
    canvas?.requestPointerLock();
  };

  // World Saves Management actions
  const handleLoadWorld = (id: string) => {
    const list = getSavedWorlds();
    const target = list.find((w) => w.id === id);
    if (target) {
      setActiveWorld(target);
      setIsInventoryOpen(false);
    }
  };

  const handleDeleteWorld = (id: string) => {
    deleteWorld(id);
    const remaining = getSavedWorlds();
    setWorlds(remaining);
    
    // Fallback if deleted active world
    if (activeWorld?.id === id && remaining.length > 0) {
      setActiveWorld(remaining[0]);
    }
  };

  const handleCreateNewWorld = (name: string) => {
    const w = createNewWorld(name);
    setWorlds(getSavedWorlds());
    setActiveWorld(w);
    setIsInventoryOpen(false);
    
    // Re-lock
    setTimeout(() => {
      handleStartGameAndLock();
    }, 200);
  };

  const handleResetCurrentWorld = () => {
    if (!activeWorld) return;
    
    const confirmWipe = window.confirm(
      "¿Seguro que quieres REINICIAR este mundo? Se borrarán todos los bloques colocados y excavados."
    );
    if (!confirmWipe) return;

    const clearedWorld: SavedWorld = {
      ...activeWorld,
      edits: [],
      playerPosition: { x: 0, y: 15, z: 0 },
      playerRotation: { y: 0, x: 0 },
    };

    saveWorld(clearedWorld);
    setActiveWorld(clearedWorld);
    setWorlds(getSavedWorlds());

    // Force engine reloading
    setTimeout(() => {
      handleStartGameAndLock();
    }, 150);
  };

  const handleManualBackup = () => {
    if (!activeWorld || !gameEngineRef.current) return;
    saveWorld(activeWorld);
  };

  const handleToggleFlightCreative = () => {
    setFlightActive((prev) => !prev);
    // Simulate keyboard trigger inside game engine
    const e = new KeyboardEvent("keydown", { key: "f" });
    window.dispatchEvent(e);
  };

  return (
    <main className="w-screen h-screen bg-slate-950 text-slate-100 flex overflow-hidden relative selection:bg-emerald-500/30 select-none">
      
      {/* 3D Visual Context Map Container */}
      <div
        ref={containerRef}
        className="w-full h-full relative"
        id="minecraft-canvas-container"
      />

      {/* OVERLAY 1: Landing instruction menu / Control Pause Screen (Toggled when pointer is lost and inventory is closed) */}
      {!isPointerLocked && !isInventoryOpen && activeWorld && (
        <InstructionScreen
          worldName={activeWorld.name}
          onStart={handleStartGameAndLock}
        />
      )}

      {/* OVERLAY 2: Interactive Material Inventory picker map (Toggled via "E" or pressing bottom button) */}
      {isInventoryOpen && activeWorld && (
        <Inventory
          hotbar={activeWorld.hotbar}
          onUpdateHotbar={handleUpdateHotbar}
          onClose={toggleInventory}
        />
      )}

      {/* OVERLAY 3: Main Heads-up dashboard and persistent coordinate telemetry */}
      {activeWorld && (
        <HUD
          currentVoxel={currentVoxel}
          isOnGround={currentVoxel.isOnGround}
          activeBlocksCount={currentVoxel.activeBlocksCount}
          activeWorld={activeWorld}
          savedWorldsList={worlds}
          onLoadWorld={handleLoadWorld}
          onDeleteWorld={handleDeleteWorld}
          onNewWorld={handleCreateNewWorld}
          onResetWorld={handleResetCurrentWorld}
          hotbar={activeWorld.hotbar}
          selectedSlot={selectedSlot}
          onSelectSlot={handleSelectSlot}
          onOpenInventory={toggleInventory}
          flightActive={flightActive}
          onToggleFlight={handleToggleFlightCreative}
          onManualSave={handleManualBackup}
        />
      )}

      {/* Side HUD info on first initial load without interaction */}
      {!isPointerLocked && (
        <div className="absolute top-1/2 left-4 -translate-y-1/2 z-35 max-w-[220px] hidden lg:flex flex-col gap-3 text-slate-200 text-xs glass-panel p-4 rounded-2xl pointer-events-none shadow-xl border-white/10">
          <div className="flex items-center gap-1.5 text-emerald-300 tracking-wider font-bold uppercase text-[10px] border-b border-white/10 pb-2">
            <Compass className="w-4 h-4 text-emerald-400" /> Vistas del Entorno
          </div>
          <p className="leading-relaxed text-[11px] font-medium text-slate-300">
            Voxelización generada mediante alturas fractales matemáticas deterministas.
          </p>
          <div className="space-y-1.5 pt-1 text-[11px] font-bold text-slate-200">
            <span className="flex items-center gap-1.5 font-bold">
              <Layers className="w-3.5 h-3.5 text-emerald-400" /> Texturas 16x16
            </span>
            <span className="flex items-center gap-1.5 font-bold">
              <BookOpen className="w-3.5 h-3.5 text-emerald-400" /> Físicas Reales
            </span>
            <span className="text-emerald-300 bg-emerald-500/10 px-2 py-1.5 border border-emerald-500/20 rounded-lg block font-extrabold text-[10px] leading-snug mt-1.5">
              💡 Haz click en el centro para capturar el puntero y moverte.
            </span>
          </div>
        </div>
      )}

    </main>
  );
}


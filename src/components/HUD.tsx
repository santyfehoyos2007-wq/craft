import React, { useState } from "react";
import { FolderOpen, Plus, Trash, RotateCcw, Save, Compass, Layers, Globe, ShieldAlert, Navigation } from "lucide-react";
import { BlockType, BLOCK_CONFIGS, SavedWorld } from "../types";

interface HUDProps {
  currentVoxel: { x: number; y: number; z: number; currentSeed: number };
  isOnGround: boolean;
  activeBlocksCount: number;
  activeWorld: SavedWorld;
  savedWorldsList: SavedWorld[];
  onLoadWorld: (id: string) => void;
  onDeleteWorld: (id: string) => void;
  onNewWorld: (name: string) => void;
  onResetWorld: () => void;
  hotbar: BlockType[];
  selectedSlot: number;
  onSelectSlot: (idx: number) => void;
  onOpenInventory: () => void;
  flightActive: boolean;
  onToggleFlight: () => void;
  onManualSave: () => void;
}

export function HUD({
  currentVoxel,
  isOnGround,
  activeBlocksCount,
  activeWorld,
  savedWorldsList,
  onLoadWorld,
  onDeleteWorld,
  onNewWorld,
  onResetWorld,
  hotbar,
  selectedSlot,
  onSelectSlot,
  onOpenInventory,
  flightActive,
  onToggleFlight,
  onManualSave,
}: HUDProps) {
  const [newWorldName, setNewWorldName] = useState("");
  const [savingFeedback, setSavingFeedback] = useState(false);

  const handleCreateWorldSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onNewWorld(newWorldName);
    setNewWorldName("");
  };

  const triggerManualSaveLocal = () => {
    onManualSave();
    setSavingFeedback(true);
    setTimeout(() => {
      setSavingFeedback(false);
    }, 1800);
  };

  return (
    <div className="absolute inset-0 pointer-events-none z-10 flex flex-col justify-between p-4 font-sans select-none">
      
      {/* 1. CENTER SCREEN CROSSHAIR (HUD ONLY) */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-6 h-6 border-2 border-white/50 pointer-events-none">
        <div className="absolute top-1/2 left-0 w-full h-[2px] bg-white/50 -translate-y-1/2"></div>
        <div className="absolute top-0 left-1/2 h-full w-[2px] bg-white/50 -translate-x-1/2"></div>
      </div>

      {/* 2. TOP PANEL: WORLD CONTROLLERS / SAVES OVERLAYS */}
      <div className="flex flex-col md:flex-row gap-4 items-start justify-between w-full pointer-events-auto">
        
        {/* Top Left: World Selector Panel with Frosted Glass */}
        <div className="glass-panel p-4 rounded-2xl shadow-xl max-w-sm w-full">
          <div className="flex items-center justify-between mb-3 border-b border-white/10 pb-2">
            <span className="font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 font-mono text-slate-200">
              <Globe className="w-3.5 h-3.5 text-emerald-400" /> Mundos Guardados
            </span>
            <span className="text-[9px] font-bold bg-white/10 text-emerald-350 border border-white/10 px-2 py-0.5 rounded-md">
              LOCAL
            </span>
          </div>

          {/* List of saved worlds */}
          <div className="space-y-1.5 max-h-32 overflow-y-auto pr-1">
            {savedWorldsList.map((world) => {
              const isActive = world.id === activeWorld.id;
              return (
                <div
                  key={world.id}
                  className={`flex items-center justify-between p-2 rounded-xl border transition-all ${
                    isActive
                      ? "bg-emerald-500/10 border-emerald-500/40"
                      : "bg-white/5 border-white/10 hover:bg-white/10"
                  }`}
                >
                  <button
                    onClick={() => onLoadWorld(world.id)}
                    className={`flex-1 text-left text-xs font-bold truncate cursor-pointer ${
                      isActive ? "text-emerald-300 font-extrabold" : "text-slate-300 font-medium"
                    }`}
                    title={`Creado: ${world.createdAt}`}
                  >
                    {isActive ? "✨ " : ""}
                    {world.name}
                  </button>
                  
                  {/* Delete button */}
                  {savedWorldsList.length > 1 && (
                    <button
                      onClick={() => onDeleteWorld(world.id)}
                      className="text-slate-400 hover:text-red-400 p-1 cursor-pointer transition-colors"
                      title="Eliminar mundo"
                    >
                      <Trash className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* Form to create a new world */}
          <form onSubmit={handleCreateWorldSubmit} className="mt-3.5 flex gap-1.5">
            <input
              type="text"
              placeholder="Nombre del nuevo mundo..."
              value={newWorldName}
              onChange={(e) => setNewWorldName(e.target.value)}
              maxLength={22}
              className="glass-input text-xs px-3 py-1.5 focus:outline-none flex-1 text-white font-medium placeholder-slate-400 focus:ring-1 focus:ring-emerald-500/50"
            />
            <button
              type="submit"
              className="p-2 glass-button rounded-xl text-slate-200 shrink-0 cursor-pointer flex items-center justify-center hover:text-emerald-400"
              title="Crear mundo nuevo"
            >
              <Plus className="w-4 h-4" />
            </button>
          </form>
        </div>

        {/* Top Right: Core stats, diagnostic display box */}
        <div className="glass-panel-dark p-4 rounded-2xl shadow-xl text-[11px] space-y-2.5 font-mono text-white min-w-[250px] md:self-stretch flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-slate-300 pb-1.5 mb-1.5 border-b border-white/10 uppercase tracking-widest font-bold">
              <span className="flex items-center gap-1 text-[10px] text-cyan-400">
                <Compass className="w-3.5 h-3.5" /> DIAGNÓSTICO
              </span>
              <span className="text-slate-500 text-[9px]">v1.0.0</span>
            </div>
            
            <div className="space-y-1 text-slate-250">
              <div className="flex justify-between">
                <span>Coordenadas:</span>
                <span className="text-yellow-400 font-bold">
                  X:{Math.floor(currentVoxel.x)} Y:{Math.floor(currentVoxel.y)} Z:{Math.floor(currentVoxel.z)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Semilla:</span>
                <span className="text-cyan-300 font-semibold">{currentVoxel.currentSeed}</span>
              </div>
              <div className="flex justify-between">
                <span>Suelo:</span>
                <span className={isOnGround ? "text-[#00ff00] font-bold" : "text-amber-400"}>
                  {isOnGround ? "SINC" : "VUELO / CAÍDA"}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Bloques:</span>
                <span className="text-slate-300 font-bold">{activeBlocksCount}</span>
              </div>
            </div>
          </div>

          {/* Admin Tools Row */}
          <div className="grid grid-cols-2 gap-1.5 pointer-events-auto">
            {/* Reset current world */}
            <button
              onClick={onResetWorld}
              className="glass-button py-1.5 text-[9px] uppercase font-mono font-bold flex items-center justify-center gap-1 transition-all cursor-pointer hover:text-amber-400"
              title="Borra tus modificaciones y regenera el terreno original"
            >
              <RotateCcw className="w-3 h-3 text-slate-350" /> Reiniciar
            </button>

            {/* Force save indicator */}
            <button
              onClick={triggerManualSaveLocal}
              className={`py-1.5 text-[9px] uppercase font-mono font-bold flex items-center justify-center gap-1 transition-all cursor-pointer border ${
                savingFeedback
                  ? "glass-button-green text-emerald-300 border-emerald-400"
                  : "glass-button"
              }`}
              title="Guardado automático activo."
            >
              <Save className="w-3 h-3" /> {savingFeedback ? "¡Guardado!" : "Guardar"}
            </button>
          </div>
        </div>

      </div>

      {/* 3. MIDDLE PANEL: FLIGHT TOGGLE */}
      <div className="flex flex-col gap-2 items-center justify-center self-center pointer-events-auto mt-4">
        {flightActive && (
          <div className="bg-cyan-950/60 border border-cyan-405/30 px-3.5 py-1 text-[9px] text-cyan-300 font-mono font-bold uppercase tracking-widest flex items-center gap-1.5 animate-pulse rounded-full shadow-lg">
            <Navigation className="w-3 h-3 fill-cyan-405" /> MODO VUELO [F]
          </div>
        )}
      </div>

      {/* 4. BOTTOM PANEL: THE HOTBAR & INVENTORY BUTTON */}
      <div className="w-full flex flex-col items-center gap-2.5 pointer-events-auto">
        
        {/* Active Block HUD label readout */}
        <div className="glass-panel-dark px-4 py-1.5 rounded-full text-xs max-w-xs flex items-center justify-center gap-2.5 shadow-xl font-mono border-white/10">
          <span className="text-xl leading-none">{BLOCK_CONFIGS[hotbar[selectedSlot]]?.icon}</span>
          <div className="flex flex-col text-left">
            <span className="font-bold text-yellow-300 uppercase leading-none">
              {BLOCK_CONFIGS[hotbar[selectedSlot]]?.name}
            </span>
            <span className="text-[8px] text-slate-400">Ranura Activa [{(selectedSlot + 1)}]</span>
          </div>
        </div>

        {/* Hotbar Container Frame with Authentic beveling */}
        <div className="flex items-center gap-2">
          
          {/* Main 9-slot Hotbar Grid */}
          <div className="bg-slate-950/40 backdrop-blur-md border border-white/15 p-1.5 rounded-2xl flex gap-1.5 shadow-2xl justify-center items-center">
            {hotbar.map((blockType, idx) => {
              const active = idx === selectedSlot;
              const config = BLOCK_CONFIGS[blockType];

              return (
                <button
                  key={idx}
                  id={`hotbar-slot-button-${idx}`}
                  onClick={() => onSelectSlot(idx)}
                  className={`aspect-square w-11 h-11 sm:w-13 sm:h-13 flex flex-col justify-center items-center relative transition-all duration-150 rounded-xl cursor-pointer ${
                    active
                      ? "bg-emerald-500/10 border-2 border-emerald-400 scale-[1.08] shadow-lg shadow-emerald-500/10"
                      : "bg-white/5 border border-white/10 hover:bg-white/15"
                  }`}
                >
                  {/* Top corner index indicator */}
                  <span className="absolute top-1 left-1.5 text-[8px] font-mono font-bold text-slate-400">
                    {idx + 1}
                  </span>

                  {/* Voxel emoji graphic */}
                  <span className="text-lg sm:text-xl mt-1 select-none leading-none">
                    {config ? config.icon : "💨"}
                  </span>

                  {/* Infinite block amount design */}
                  <span className="absolute bottom-1 right-1.5 text-[8px] font-bold text-slate-400 font-mono">
                    ∞
                  </span>
                </button>
              );
            })}
          </div>

          {/* Quick-Access inventory button right next to hotbar */}
          <button
            id="btn-trigger-inventory"
            onClick={onOpenInventory}
            className="aspect-square w-11 h-11 sm:w-13 sm:h-13 glass-button p-1 shadow-2xl flex flex-col items-center justify-center cursor-pointer rounded-xl group hover:border-emerald-500/50 hover:text-emerald-400 duration-150"
            title="Abre el inventario de materiales [Tecla E]"
          >
            <Layers className="w-5 h-5 text-slate-300 group-hover:scale-105 transition-transform" />
            <span className="text-[8px] font-mono text-slate-400 group-hover:text-emerald-300 mt-1 uppercase font-bold">E</span>
          </button>
        </div>

      </div>

    </div>
  );
}

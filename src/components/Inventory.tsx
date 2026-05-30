import React, { useState } from "react";
import { X, Layers, Sparkles, Check } from "lucide-react";
import { BlockType, BLOCK_CONFIGS, BlockConfig } from "../types";

interface InventoryProps {
  hotbar: BlockType[];
  onUpdateHotbar: (newHotbar: BlockType[]) => void;
  onClose: () => void;
}

export function Inventory({ hotbar, onUpdateHotbar, onClose }: InventoryProps) {
  // Currently chosen block in the item catalog
  const [selectedCatalogBlock, setSelectedCatalogBlock] = useState<BlockType | null>(null);

  // Filter catalog list to remove AIR
  const catalogBlocks = Object.values(BLOCK_CONFIGS).filter(
    (config) => config.type !== BlockType.AIR
  );

  // Assign a selected catalog block to a hotbar index (0 - 8)
  const assignSlot = (index: number) => {
    if (selectedCatalogBlock === null) return;
    
    // Copy and swap hotbar assignments
    const nextHotbar = [...hotbar];
    nextHotbar[index] = selectedCatalogBlock;
    onUpdateHotbar(nextHotbar);

    // Provide visual feedback by deselecting catalog selection automatically
    setSelectedCatalogBlock(null);
  };

  return (
    <div className="absolute inset-0 bg-slate-950/50 backdrop-blur-md z-40 flex items-center justify-center p-4 text-white font-sans animate-zoom-in">
      <div className="glass-panel max-w-xl w-full rounded-2xl overflow-hidden shadow-2xl flex flex-col max-h-[92vh]">
        
        {/* Header bar */}
        <div className="bg-white/5 px-5 py-4 border-b border-white/10 flex justify-between items-center shadow-sm">
          <div className="flex items-center gap-2">
            <Layers className="w-5 h-5 text-emerald-400" />
            <h2 className="font-display font-extrabold text-white uppercase tracking-wider text-sm">
              Inven. de Materiales
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              id="btn-close-inventory"
              onClick={onClose}
              className="p-2 glass-button rounded-xl hover:text-red-400 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Catalog instructions */}
        <div className="bg-white/5 border border-white/10 px-5 py-3 text-slate-300 text-[11px] leading-normal rounded-xl mx-4 mt-4 shadow-inner">
          <p className="flex items-center gap-1 font-bold text-yellow-300 uppercase tracking-wider font-mono mb-1">
            <Sparkles className="w-3.5 h-3.5 text-yellow-300 shrink-0" />
            Configura tus accesos rápidos
          </p>
          1. Haz click en un bloque del <span className="font-bold text-yellow-300">Catálogo</span> para seleccionarlo.<br />
          2. Luego, asignalo haciendo click en un <span className="font-bold text-emerald-300">casillero [1-9]</span> de la barra inferior.
        </div>

        {/* Content body split to catalog & hotbar mapper */}
        <div className="p-5 overflow-y-auto space-y-5 flex-1">
          
          {/* Main Block Palette Selector */}
          <div>
            <h3 className="text-slate-400 text-[10px] uppercase font-bold tracking-widest mb-3 font-mono">
              Catálogo de Bloques
            </h3>
            <div className="grid grid-cols-4 sm:grid-cols-5 gap-2.5">
              {catalogBlocks.map((config) => {
                const isSelected = selectedCatalogBlock === config.type;
                const isCurrentlyEquipped = hotbar.includes(config.type);

                return (
                  <button
                    key={config.type}
                    id={`inventory-block-option-${config.type}`}
                    onClick={() => setSelectedCatalogBlock(config.type)}
                    className={`aspect-square flex flex-col items-center justify-center p-2 rounded-xl relative transition-all duration-150 cursor-pointer ${
                      isSelected
                        ? "bg-emerald-500/20 border-2 border-emerald-400 scale-[1.05] shadow-lg shadow-emerald-500/10"
                        : "bg-white/5 border border-white/10 hover:bg-white/15"
                    }`}
                  >
                    {/* Visual Item Emoji */}
                    <span className="text-2xl sm:text-3xl select-none">{config.icon}</span>
                    
                    {/* Label */}
                    <span className="text-[10px] text-center font-bold mt-1.5 truncate w-full select-none text-slate-200">
                      {config.name}
                    </span>

                    {/* Equipped Badge indicator */}
                    {isCurrentlyEquipped && (
                      <span className="absolute -top-1 -right-1 bg-cyan-500/80 text-[8px] font-bold text-white px-1 py-0.2 border border-white/20 rounded-md flex items-center gap-0.5 shadow-sm">
                        <Check className="w-1.5 h-1.5" /> Eq
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Active selection feedback */}
          <div className="bg-white/5 border border-white/10 rounded-xl p-2.5 text-center min-h-[36px] flex items-center justify-center">
            {selectedCatalogBlock !== null ? (
              <span className="text-xs text-slate-250 font-bold">
                👉 Elegido: <span className="text-emerald-300 font-extrabold">{BLOCK_CONFIGS[selectedCatalogBlock].name}</span>. ¡Haz click abajo para equiparlo!
              </span>
            ) : (
              <span className="text-slate-400 text-[10px] font-mono leading-none">
                [ Elige un material de arriba para equiparlo en tu barra ]
              </span>
            )}
          </div>

          {/* Player Hotbar Grid */}
          <div>
            <h3 className="text-slate-400 text-[10px] uppercase font-bold tracking-widest mb-3 font-mono">
              Fila de Acceso Rápido [Hotbar]
            </h3>
            <div className="grid grid-cols-9 gap-1.5">
              {hotbar.map((blockType, idx) => {
                const config = BLOCK_CONFIGS[blockType];
                const canAssign = selectedCatalogBlock !== null;

                return (
                  <button
                    key={idx}
                    id={`inventory-hotbar-slot-${idx}`}
                    onClick={() => assignSlot(idx)}
                    disabled={!canAssign}
                    className={`aspect-square border flex flex-col items-center justify-center p-1.5 rounded-xl relative transition-all duration-150 ${
                      canAssign
                        ? "bg-emerald-500/10 border-dashed border-emerald-400/40 hover:bg-emerald-500/20 hover:scale-[1.05] cursor-pointer"
                        : "bg-white/5 border border-white/10"
                    }`}
                    title={config ? config.name : "Vacío"}
                  >
                    <span className="text-xl select-none leading-none">{config ? config.icon : "💨"}</span>
                    <span className="absolute bottom-0.5 right-1.5 text-[8px] text-slate-400 select-none leading-none font-bold font-mono">
                      {idx + 1}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

        </div>

        {/* Footer actions */}
        <div className="bg-white/5 px-5 py-3.5 border-t border-white/10 text-right flex justify-between items-center">
          <span className="text-[10px] font-bold text-slate-400 font-mono uppercase">VoxelEngine v1</span>
          <button
            id="btn-close-inventory-footer"
            onClick={onClose}
            className="glass-button-green px-5 py-2 text-xs font-bold tracking-wider cursor-pointer shadow-md"
          >
            Confirmar y Volver
          </button>
        </div>

      </div>
    </div>
  );
}

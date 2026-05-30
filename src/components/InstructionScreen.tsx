import React from "react";
import { Play, MousePointer, Move, HelpCircle, Layers, Settings, Compass } from "lucide-react";

interface InstructionScreenProps {
  onStart: () => void;
  worldName: string;
}

export function InstructionScreen({ onStart, worldName }: InstructionScreenProps) {
  return (
    <div className="absolute inset-0 bg-slate-950/50 backdrop-blur-md z-40 flex items-center justify-center p-6 text-white font-sans animate-fade-in select-none">
      <div className="max-w-2xl w-full glass-panel-dark p-6 md:p-8 rounded-2xl flex flex-col relative max-h-[95vh] overflow-y-auto">
        
        {/* Header Title with modern display style */}
        <div className="text-center mb-6 relative">
          <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-12 text-4xl select-none mt-2">⛏️</div>
          <h1 className="text-2xl md:text-3xl font-display font-extrabold tracking-tight text-white mt-4">
            Minecraft 3D
          </h1>
          <p className="text-xs text-slate-400 mt-2 font-mono uppercase tracking-widest font-semibold flex items-center justify-center gap-2">
            Mundo Activo: 
            <span className="text-emerald-300 bg-emerald-500/10 px-2.5 py-0.5 border border-emerald-500/20 rounded-md font-mono font-bold">
              {worldName}
            </span>
          </p>
        </div>

        {/* Controls Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-6 text-xs text-slate-300">
          {/* Left Column: Movement Controls */}
          <div className="bg-white/5 border border-white/10 rounded-xl p-4">
            <h3 className="font-bold text-slate-100 flex items-center gap-2 mb-3.5 uppercase tracking-wider pb-1.5 border-b border-white/10">
              <Move className="w-4 h-4 text-emerald-400" /> Movimiento
            </h3>
            <ul className="space-y-2 font-medium">
              <li className="flex justify-between items-center bg-white/5 p-2 rounded-lg border border-white/5">
                <span>Caminar</span>
                <span className="font-mono text-xs text-emerald-300 bg-white/10 border border-white/10 px-2 py-0.5 rounded-md font-bold">W A S D</span>
              </li>
              <li className="flex justify-between items-center bg-white/5 p-2 rounded-lg border border-white/5">
                <span>Saltar</span>
                <span className="font-mono text-xs text-emerald-300 bg-white/10 border border-white/10 px-2 py-0.5 rounded-md font-bold">Espacio</span>
              </li>
              <li className="flex justify-between items-center bg-white/5 p-2 rounded-lg border border-white/5">
                <span>Modo Vuelo</span>
                <span className="font-mono text-xs text-cyan-300 bg-cyan-500/15 border border-cyan-500/20 px-2 py-0.5 rounded-md font-bold">F</span>
              </li>
              <li className="flex justify-between items-center bg-white/5 p-2 rounded-lg border border-white/5">
                <span>Volar Arriba / Abajo</span>
                <span className="font-mono text-xs text-emerald-300 bg-white/10 border border-white/10 px-2 py-0.5 rounded-md font-bold">Espacio / Shift</span>
              </li>
            </ul>
          </div>

          {/* Right Column: Interaction Controls */}
          <div className="bg-white/5 border border-white/10 rounded-xl p-4">
            <h3 className="font-bold text-slate-100 flex items-center gap-2 mb-3.5 uppercase tracking-wider pb-1.5 border-b border-white/10">
              <MousePointer className="w-4 h-4 text-emerald-400" /> Interacciones
            </h3>
            <ul className="space-y-2 font-medium">
              <li className="flex justify-between items-center bg-white/5 p-2 rounded-lg border border-white/5">
                <span>Mirar alrededor</span>
                <span className="font-mono text-xs text-emerald-300 bg-white/10 border border-white/10 px-2 py-0.5 rounded-md font-bold">Mouse</span>
              </li>
              <li className="flex justify-between items-center bg-white/5 p-2 rounded-lg border border-white/5">
                <span>Romper Bloque</span>
                <span className="font-mono text-xs text-red-300 bg-red-500/15 border border-red-500/20 px-2 py-0.5 rounded-md font-bold">Click Izq.</span>
              </li>
              <li className="flex justify-between items-center bg-white/5 p-2 rounded-lg border border-white/5">
                <span>Colocar Bloque</span>
                <span className="font-mono text-xs text-emerald-300 bg-emerald-500/15 border border-emerald-500/20 px-2 py-0.5 rounded-md font-bold">Click Der.</span>
              </li>
              <li className="flex justify-between items-center bg-white/5 p-2 rounded-lg border border-white/5">
                <span>Seleccionar Ranura</span>
                <span className="font-mono text-xs text-emerald-300 bg-white/10 border border-white/10 px-2 py-0.5 rounded-md font-bold">1 - 9</span>
              </li>
            </ul>
          </div>
        </div>

        {/* Dynamic Extra Shortcuts in a gorgeous frosted note block */}
        <div className="bg-yellow-500/10 border border-yellow-500/20 p-4 rounded-xl mb-6 text-left text-yellow-100/90 text-xs leading-relaxed shadow-sm">
          <div className="flex items-center gap-1.5 text-yellow-300 font-bold uppercase tracking-wide mb-1 font-mono">
            <span className="text-[13px]">🎮</span> Consejo del inventario
          </div>
          <p>
            Presiona la tecla <span className="font-mono bg-white/15 text-white border border-white/20 px-1.5 py-0.5 rounded-md font-bold">E</span> en cualquier momento para abrir el panel de materiales y personalizar tu barra de accesos rápidos inferior.
          </p>
          <p className="mt-1">
            Presiona la tecla <span className="font-mono bg-white/15 text-white border border-white/20 px-1.5 py-0.5 rounded-md font-bold">ESC</span> para liberar el cursor del ratón de la ventana de juego.
          </p>
        </div>

        {/* Start CTA Button - Gorgeous Frosted Green Neon glass-button */}
        <div className="flex justify-center mt-1">
          <button
            id="btn-play-minecraft"
            onClick={onStart}
            className="w-full sm:w-auto flex items-center justify-center gap-3 glass-button-green px-10 py-3.5 text-xs tracking-wider uppercase font-extrabold cursor-pointer hover:shadow-emerald-500/20 active:scale-[0.98] transition-transform shadow-lg"
          >
            <Play className="w-4 h-4 fill-emerald-400 text-emerald-400" />
            ¡Entrar y Jugar!
          </button>
        </div>

      </div>
    </div>
  );
}

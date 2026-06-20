import { useState } from 'react';
import { RobloxScript } from '../types';
import { Copy, Check, FileCode, Database, FolderGit, Terminal, HelpCircle } from 'lucide-react';

interface CodeExporterProps {
  scripts: RobloxScript[];
}

export default function CodeExporter({ scripts }: CodeExporterProps) {
  const [activeTab, setActiveTab] = useState<number>(3); // Set bootstrapper as default tab for supreme experience!
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);

  const handleCopyCode = (code: string, index: number) => {
    navigator.clipboard.writeText(code);
    setCopiedIndex(index);
    setTimeout(() => {
      setCopiedIndex(null);
    }, 2000);
  };

  const activeScript = scripts[activeTab] || scripts[0] || { title: '', filename: '', location: '', description: '', code: '' };


  return (
    <div className="flex flex-col gap-5 w-full font-mono" id="export-code-panel">
      {/* Visual Directory Mapping */}
      <div className="bg-[#0b0b0b] border border-neutral-800 rounded p-5 flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="text-xs font-mono font-bold text-white uppercase flex items-center gap-2 tracking-wider">
            <FolderGit className="h-4 w-4 text-brand-red" /> ROBLOX STUDIO SCRIPTS CONFIG HIERARCHY
          </h3>
          <span className="text-[10px] bg-brand-red/10 border border-brand-red/30 text-brand-red px-2.5 py-1 rounded font-bold uppercase tracking-wider animate-pulse">
            ★ Best: 1-Click Auto Setup Bootstrapper Tab below!
          </span>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="md:col-span-2 bg-[#050505] p-4 rounded border border-neutral-850 text-xs text-neutral-300 leading-relaxed font-mono flex flex-col gap-1.5">
            <div className="flex items-center gap-1.5 text-neutral-500">• Workspace</div>
            <div className="flex items-center gap-1.5 text-neutral-400 pl-4">┌ 📂 ReplicatedStorage</div>
            <div className="flex items-center gap-1.5 text-neutral-400 pl-8 text-brand-red">├ 📡 BuyItem (RemoteEvent)</div>
            <div className="flex items-center gap-1.5 text-neutral-400 pl-8 text-brand-red">└ 📡 EquipItem (RemoteEvent)</div>
            
            <div className="flex items-center gap-1.5 text-neutral-300 pl-4">├ 📂 ServerScriptService</div>
            <div className="flex items-center gap-1.5 text-emerald-400 pl-8 font-bold">
              └ 📜 WeaponShopSystem.lua <span className="text-[10px] text-neutral-500 font-normal ml-2">(Script)</span>
            </div>

            <div className="flex items-center gap-1.5 text-neutral-300 pl-4">└ 📂 StarterPlayer</div>
            <div className="flex items-center gap-1.5 text-neutral-400 pl-8">└ 📂 StarterPlayerScripts</div>
            <div className="flex items-center gap-1.5 text-emerald-400 pl-12 font-bold">
              ├ 📜 MovementController.client.lua <span className="text-[10px] text-neutral-500 font-normal ml-2">(LocalScript)</span>
            </div>
            <div className="flex items-center gap-1.5 text-emerald-400 pl-12 font-bold">
              └ 📜 WeaponRecoilHandler.client.lua <span className="text-[10px] text-neutral-500 font-normal ml-2">(LocalScript)</span>
            </div>
          </div>

          <div className="bg-[#050505] p-4 rounded border border-neutral-850 text-xs text-neutral-400 leading-relaxed font-mono flex flex-col justify-center gap-3">
            <div className="flex items-center gap-1.5 text-brand-red font-bold uppercase tracking-wider text-[11px]">
              <HelpCircle className="h-4 w-4 shrink-0" /> HOW TO USE AUTO SETUP:
            </div>
            <ol className="list-decimal pl-4 space-y-1 text-[10.5px]">
              <li>Open your project inside <span className="text-white hover:underline">Roblox Studio</span></li>
              <li>Go to <span className="text-white font-bold">View</span> and enable <span className="text-white font-bold">Command Bar</span></li>
              <li>Select Tab 4 <span className="text-brand-red font-bold">RobloxStudioBootstrapper.lua</span></li>
              <li>Click <span className="text-white font-bold border border-neutral-800 px-1 rounded">COPY CODE</span>, paste it in the Command Bar, and hit <span className="text-white font-bold">Enter</span>!</li>
            </ol>
          </div>
        </div>
      </div>

      {/* Code Export Stage */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        
        {/* Left Nav Tabs */}
        <div className="lg:col-span-1 flex flex-col gap-2">
          {scripts.map((s, idx) => {
            const isSelected = activeTab === idx;
            
            // Map icons based on index
            let TabIcon = FileCode;
            if (idx === 2) {
              TabIcon = Database;
            } else if (idx === 3) {
              TabIcon = Terminal;
            }

            return (
              <button
                key={idx}
                onClick={() => setActiveTab(idx)}
                className={`w-full text-left p-3 text-xs leading-normal font-mono rounded border text-ellipsis overflow-hidden transition-all flex items-center gap-2.5 cursor-pointer ${
                  isSelected
                    ? 'bg-neutral-900 text-white border-brand-red shadow-sm font-bold'
                    : 'bg-neutral-950 hover:bg-neutral-900 text-neutral-400 border-neutral-800'
                } ${idx === 3 ? 'relative border-brand-red/45 bg-amber-950/5' : ''}`}
              >
                <TabIcon className={`h-4.5 w-4.5 shrink-0 ${idx === 3 ? 'text-amber-400' : 'text-brand-red'}`} />
                <div className="flex flex-col items-start overflow-hidden">
                  <span className="font-bold truncate text-[11px] block text-left w-full">
                    {s.filename}
                    {idx === 3 && <span className="ml-1 text-[8px] bg-brand-red text-white py-0.5 px-1.5 rounded uppercase font-bold tracking-wider">🔥 Auto</span>}
                  </span>
                  <span className="text-[9px] text-neutral-500 truncate block text-left w-full">{s.location}</span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Right Code Display */}
        <div className="lg:col-span-3 flex flex-col bg-[#0b0b0b] border border-neutral-800 rounded overflow-hidden shadow-sm h-[480px]">
          <div className="bg-[#050505] px-4 py-3 border-b border-neutral-850 flex justify-between items-center">
            <div className="flex flex-col gap-0.5 font-mono">
              <span className="text-[10px] text-brand-red font-bold uppercase tracking-wider">{activeScript.title}</span>
              <span className="text-[10px] text-neutral-400 uppercase">LOCATION: {activeScript.location}</span>
            </div>

            <button
              onClick={() => handleCopyCode(activeScript.code, activeTab)}
              id="copy-code-btn"
              className="flex items-center gap-2 px-4 py-2 bg-neutral-950 hover:bg-neutral-900 border border-neutral-800 text-neutral-200 rounded text-xs transition duration-150 cursor-pointer"
            >
              {copiedIndex === activeTab ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  <span className="text-emerald-400 font-bold tracking-widest text-[10px]">COPIED</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span className="tracking-widest font-mono text-[10px]">COPY CODE</span>
                </>
              )}
            </button>
          </div>

          <div className="bg-[#050505] p-4 border-b border-neutral-850/60 font-mono">
            <span className="text-[10px] text-brand-red uppercase font-bold flex items-center gap-1.5">
              <Terminal className="h-3 w-3" /> BEHAVIOR ENGINE DESCRIPTION
            </span>
            <p className="text-[11px] text-neutral-300 mt-1 leading-relaxed border-l-2 border-brand-red/40 pl-2">
              {activeScript.description}
            </p>
          </div>

          {/* Copy-paste text box scroll */}
          <div className="overflow-y-auto p-5 bg-[#050505] text-[11px] leading-relaxed text-neutral-300 select-all font-mono whitespace-pre h-full">
            <code>{activeScript.code}</code>
          </div>
        </div>

      </div>
    </div>
  );
}

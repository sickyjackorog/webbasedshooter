import React, { useState, startTransition } from 'react';
import { Weapon, Attachment, Ability, RobloxScript } from './types';
import Playground from './components/Playground';
import RecoilSimulator from './components/RecoilSimulator';
import ShopSimulator from './components/ShopSimulator';
import CodeExporter from './components/CodeExporter';
import { Sparkles, Gamepad2, Flame, ShoppingBag, Code2 } from 'lucide-react';
import { INITIAL_WEAPONS } from './weaponsList';

const INITIAL_ATTACHMENTS: Attachment[] = [
  {
    id: 'laser',
    name: 'Tactical Red Laser',
    category: 'laser',
    cost: 300,
    statBonus: '+15% Hip-fire Accuracy',
    description: 'Improves weapon stability and decreases random bullet spread dispersion.',
    unlocked: true,
    equipped: false,
    benefits: { accuracyBonus: 0.15 }
  },
  {
    id: 'silencer',
    name: 'Carbon Suppressor',
    category: 'silencer',
    cost: 650,
    statBonus: '-25% Recoil Displacement',
    description: 'Suppresses muzzle noise and redirects internal gases to reduce camera kickback.',
    unlocked: false,
    equipped: false,
    benefits: { recoilReduction: 0.25 }
  },
  {
    id: 'extended_mag',
    name: 'Extended Drum Mag',
    category: 'mag',
    cost: 800,
    statBonus: '+10 Magazine Round Capacity',
    description: 'Taps an extra physical spring feed to expand total standard bullet counts.',
    unlocked: false,
    equipped: false,
    benefits: { capacityBonus: 10 }
  },
  {
    id: 'holographic',
    name: 'Holo Sight Optic',
    category: 'optic',
    cost: 500,
    statBonus: '-15% Visual Screen Shake',
    description: 'Holographic lens allows fast target alignment and lowers gun sway during movement cycles.',
    unlocked: false,
    equipped: false,
    benefits: { accuracyBonus: 0.10 }
  }
];

const INITIAL_ABILITIES: Ability[] = [
  {
    id: 'speed_stim',
    name: 'Adrenaline Stim',
    cost: 1000,
    description: 'Enables rapid cell acceleration. Grants +50% running velocity for 5 seconds.',
    cooldown: 12,
    unlocked: false,
    equipped: false,
  },
  {
    id: 'grapple_hook',
    name: 'Grapple Claw',
    cost: 1500,
    description: 'Deploys a physical tensile wire. Aim towards open space and press key [G] to hook shot!',
    cooldown: 8,
    unlocked: false,
    equipped: false,
  },
  {
    id: 'nano_heal',
    name: 'Nano Core Repair',
    cost: 1200,
    description: 'Unleashes dynamic medical nanites to restore player health to 100 HP immediately. Hotkey [F].',
    cooldown: 15,
    unlocked: false,
    equipped: false,
  }
];

export default function App() {
  const [weapons, setWeapons] = useState<Weapon[]>(INITIAL_WEAPONS);
  const [attachments, setAttachments] = useState<Attachment[]>(INITIAL_ATTACHMENTS);
  const [abilities, setAbilities] = useState<Ability[]>(INITIAL_ABILITIES);
  const [cash, setCash] = useState<number>(2000); // Start with $2000 so the user can play right away
  const [activeTab, setActiveTab] = useState<'sandbox' | 'recoil' | 'shop' | 'code'>('sandbox');
  
  // Unified Valve C++ Source Integration
  const [isDevUnlocked, setIsDevUnlocked] = useState<boolean>(true);
  const [fetchedScripts, setFetchedScripts] = useState<RobloxScript[]>([]);
  const [showUnlockModal, setShowUnlockModal] = useState<boolean>(false);
  const [passcodeVal, setPasscodeVal] = useState<string>('');
  const [passcodeError, setPasscodeError] = useState<string>('');
  const [isValidating, setIsValidating] = useState<boolean>(false);

  // Auto-fetch if previous secure passkey is stored in client browser
  React.useEffect(() => {
    const savedKey = localStorage.getItem('kinetic_security_passkey');
    if (savedKey) {
      setIsValidating(true);
      fetch('/api/roblox-scripts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passkey: savedKey })
      })
      .then((res) => {
        if (!res.ok) throw new Error();
        return res.json();
      })
      .then((data) => {
        if (data.status === 'success' && data.scripts) {
          setFetchedScripts(data.scripts);
          setIsDevUnlocked(true);
        } else {
          localStorage.removeItem('kinetic_security_passkey');
        }
      })
      .catch(() => {
        localStorage.removeItem('kinetic_security_passkey');
      })
      .finally(() => {
        setIsValidating(false);
      });
    }
  }, []);

  const handleVerifyPasscode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passcodeVal.trim()) return;
    
    setIsValidating(true);
    setPasscodeError('');
    
    try {
      const response = await fetch('/api/roblox-scripts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passkey: passcodeVal })
      });
      const data = await response.json();
      
      if (response.ok && data.status === 'success' && data.scripts) {
        setFetchedScripts(data.scripts);
        setIsDevUnlocked(true);
        localStorage.setItem('kinetic_security_passkey', passcodeVal);
        setShowUnlockModal(false);
        setPasscodeVal('');
      } else {
        setPasscodeError(data.message || 'INVALID SECURITY ACCESS BYPASS KEY');
      }
    } catch (err) {
      setPasscodeError('CONNECTION FAILURE DURING SECURITY VALIDATION');
    } finally {
      setIsValidating(false);
    }
  };

  const handleLockDeveloperMode = () => {
    setIsDevUnlocked(false);
    setFetchedScripts([]);
    localStorage.removeItem('kinetic_security_passkey');
    setActiveTab('sandbox');
    setShowUnlockModal(false);
  };

  const activeWeapon = weapons.find((w) => w.equipped) || weapons[0];

  const handleEarnCash = (amount: number) => {
    setCash((prev) => prev + amount);
  };

  const handleGrantTestingCash = () => {
    setCash((prev) => prev + 10000);
  };

  const handleBuyWeapon = (id: string, cost: number) => {
    if (cash < cost) return;
    setCash((prev) => prev - cost);
    setWeapons((prev) =>
      prev.map((w) => (w.id === id ? { ...w, unlocked: true } : w))
    );
  };

  const handleEquipWeapon = (id: string) => {
    setWeapons((prev) =>
      prev.map((w) => ({
        ...w,
        equipped: w.id === id,
      }))
    );
  };

  const handleBuyAttachment = (id: string, cost: number) => {
    if (cash < cost) return;
    setCash((prev) => prev - cost);
    setAttachments((prev) =>
      prev.map((a) => (a.id === id ? { ...a, unlocked: true } : a))
    );
  };

  const handleEquipAttachment = (id: string) => {
    setAttachments((prev) =>
      prev.map((a) => (a.id === id ? { ...a, equipped: !a.equipped } : a))
    );
  };

  const handleBuyAbility = (id: string, cost: number) => {
    if (cash < cost) return;
    setCash((prev) => prev - cost);
    setAbilities((prev) =>
      prev.map((ab) => (ab.id === id ? { ...ab, unlocked: true } : ab))
    );
  };

  const handleEquipAbility = (id: string) => {
    setAbilities((prev) =>
      prev.map((ab) => (ab.id === id ? { ...ab, equipped: !ab.equipped } : ab))
    );
  };

  return (
    <div className="min-h-screen bg-[#050505] text-white font-sans antialiased selection:bg-brand-red selection:text-white relative" id="main-studio-dashboard">
      <div className="absolute inset-0 editorial-grid-overlay pointer-events-none" />
      
      <header className="border-b border-neutral-900 bg-[#050505]/80 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-[12px] h-[12px] bg-brand-red animate-pulse rounded-full" />
            <div className="flex flex-col">
              <span className="text-sm font-bold tracking-[0.2em] text-white flex items-center gap-1.5 uppercase font-mono">
                Kinetic Shift{" "}
                <button
                  onClick={handleLockDeveloperMode}
                  className="text-[10px] bg-emerald-950/40 hover:bg-emerald-900/40 border border-emerald-500/30 text-emerald-400 font-bold px-2 py-0.5 rounded tracking-normal cursor-pointer transition flex items-center gap-1"
                  title="Valve SDK active. Click to Lock."
                >
                  ● SOURCE SDK UNLOCKED
                </button>
              </span>
              <span className="text-[10px] text-neutral-500 font-mono tracking-wider">VALVE SOURCE ENGINE PHYSIC SIMULATOR</span>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="bg-[#0b0b0b] px-4 py-2 rounded border border-neutral-800 flex items-center gap-2">
              <span className="text-[10px] text-neutral-500 font-mono tracking-widest">WALLET</span>
              <span className="text-sm font-bold font-mono text-emerald-400">${cash.toLocaleString()}</span>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col gap-10 relative z-10">
        
        {/* Editorial Title Block */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between border-b border-neutral-800 pb-8 gap-6">
          <div className="flex flex-col">
            <h1 className="text-7xl sm:text-8xl font-black tracking-tighter leading-none m-0 uppercase font-display">
              KINETIC<br />
              <span className="text-brand-red">SHIFT</span>
            </h1>
            <div className="text-xs tracking-[0.4em] text-brand-red mt-2.5 font-bold uppercase font-mono">
              Advanced Movement & Recoil Engine
            </div>
          </div>

          <div className="max-w-md bg-neutral-950/60 p-5 border-l-2 border-brand-red font-mono text-xs text-neutral-400 leading-relaxed">
            <p className="mb-2 text-neutral-200">
              PHYSICS Blueprints for Roblox Studio. Emulates high-tier physical engine kinematics including double jump velocities, vector-based sliding friction, and static projectile displacement matrices.
            </p>
            <div className="text-[10px] text-neutral-500">
              COMPILE TARGET: Luau VMs & Workspace services
            </div>
          </div>
        </div>

        {/* Dashboard Nav Bar Tabs Selector - Editorial Aesthetic with Left/Top Red Bar */}
        <div className="border-b border-neutral-900 flex flex-wrap gap-2">
          <button
            onClick={() => startTransition(() => setActiveTab('sandbox'))}
            className={`px-6 py-4.5 text-xs font-mono font-bold uppercase tracking-widest transition flex items-center gap-2.5 border-t-2 -mt-[2px] transition-all duration-200 ${
              activeTab === 'sandbox'
                ? 'border-brand-red text-white bg-neutral-950/40'
                : 'border-transparent text-neutral-500 hover:text-neutral-300'
            }`}
          >
            <Gamepad2 className="h-4 w-4" /> DEPLOYMENT SANDBOX
          </button>

          <button
            onClick={() => startTransition(() => setActiveTab('recoil'))}
            className={`px-6 py-4.5 text-xs font-mono font-bold uppercase tracking-widest transition flex items-center gap-2.5 border-t-2 -mt-[2px] transition-all duration-200 ${
              activeTab === 'recoil'
                ? 'border-brand-red text-white bg-neutral-950/40'
                : 'border-transparent text-neutral-500 hover:text-neutral-300'
            }`}
          >
            <Flame className="h-4 w-4" /> RECOIL SPRINGS TARGET
          </button>

          <button
            onClick={() => startTransition(() => setActiveTab('shop'))}
            className={`px-6 py-4.5 text-xs font-mono font-bold uppercase tracking-widest transition flex items-center gap-2.5 border-t-2 -mt-[2px] transition-all duration-200 ${
              activeTab === 'shop'
                ? 'border-brand-red text-white bg-neutral-950/40'
                : 'border-transparent text-neutral-500 hover:text-neutral-300'
            }`}
          >
            <ShoppingBag className="h-4 w-4" /> ARMORY SHOP ({weapons.filter((w) => w.unlocked).length + attachments.filter((a) => a.unlocked).length + abilities.filter((ab) => ab.unlocked).length}/{weapons.length + attachments.length + abilities.length})
          </button>

          <button
            onClick={() => startTransition(() => setActiveTab('code'))}
            className={`px-6 py-4.5 text-xs font-mono font-bold uppercase tracking-widest transition flex items-center gap-2.5 border-t-2 -mt-[2px] transition-all duration-200 ${
              activeTab === 'code'
                ? 'border-brand-red text-emerald-400 bg-neutral-950/40'
                : 'border-transparent text-neutral-500 hover:text-neutral-300'
            }`}
          >
            <Code2 className="h-4 w-4" /> EXPORT VALVE C++
          </button>
        </div>

        {/* Dynamic Panels */}
        <div className="min-h-[460px] flex w-full">
          {activeTab === 'sandbox' && (
            <Playground
              activeWeapon={activeWeapon}
              weapons={weapons}
              onEquipWeapon={handleEquipWeapon}
              attachments={attachments}
              abilities={abilities}
              onEquipAttachment={handleEquipAttachment}
              onEquipAbility={handleEquipAbility}
              cash={cash}
              onEarnCash={handleEarnCash}
            />
          )}

          {activeTab === 'recoil' && (
            <RecoilSimulator activeWeapon={activeWeapon} />
          )}

          {activeTab === 'shop' && (
            <ShopSimulator
              weapons={weapons}
              attachments={attachments}
              abilities={abilities}
              cash={cash}
              onBuyWeapon={handleBuyWeapon}
              onEquipWeapon={handleEquipWeapon}
              onBuyAttachment={handleBuyAttachment}
              onEquipAttachment={handleEquipAttachment}
              onBuyAbility={handleBuyAbility}
              onEquipAbility={handleEquipAbility}
              onGrantTestingCash={handleGrantTestingCash}
            />
          )}

          {activeTab === 'code' && <CodeExporter />}
        </div>
      </main>

      <footer className="border-t border-neutral-950 bg-[#020202] py-10 mt-16 text-center">
        <p className="text-[10px] text-neutral-600 font-mono tracking-widest uppercase">
          KINETIC SHIFT • VALVE COMPOSABLE MOTION LIBRARY • HIGH FIDELITY C++ & CFG ARCHIVE
        </p>
      </footer>

    </div>
  );
}

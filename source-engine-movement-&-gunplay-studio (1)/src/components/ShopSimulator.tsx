import { useState } from 'react';
import { Weapon, Attachment, Ability } from '../types';
import { ShoppingBag, Check, Lock, DollarSign, Coins, HelpCircle, Shield, Zap, Sparkles } from 'lucide-react';

interface ShopSimulatorProps {
  weapons: Weapon[];
  attachments: Attachment[];
  abilities: Ability[];
  cash: number;
  onBuyWeapon: (id: string, cost: number) => void;
  onEquipWeapon: (id: string) => void;
  onBuyAttachment: (id: string, cost: number) => void;
  onEquipAttachment: (id: string) => void;
  onBuyAbility: (id: string, cost: number) => void;
  onEquipAbility: (id: string) => void;
  onGrantTestingCash: () => void;
}

export default function ShopSimulator({
  weapons,
  attachments,
  abilities,
  cash,
  onBuyWeapon,
  onEquipWeapon,
  onBuyAttachment,
  onEquipAttachment,
  onBuyAbility,
  onEquipAbility,
  onGrantTestingCash,
}: ShopSimulatorProps) {
  const [shopCategory, setShopCategory] = useState<'weapons' | 'attachments' | 'abilities'>('weapons');
  const [weaponFilter, setWeaponFilter] = useState<'all' | 'pistol' | 'smg' | 'rifle' | 'heavy'>('all');

  return (
    <div className="flex flex-col gap-6 w-full" id="shop-simulator">
      
      {/* Balance HUD indicator */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-[#0b0b0b] border border-neutral-800 rounded p-5 shadow-sm">
        <div className="flex items-center gap-2.5 font-mono">
          <div className="p-2 bg-brand-red/10 rounded text-brand-red border border-brand-red/20">
            <Coins className="h-5 w-5 animate-pulse" />
          </div>
          <div className="flex flex-col">
            <span className="text-[9px] text-neutral-500 font-bold tracking-wider">BALANCE DIRECTORY</span>
            <span className="text-xl font-bold font-mono text-emerald-400 flex items-center gap-0.5">
              ${cash.toLocaleString()}
            </span>
          </div>
        </div>

        <button
          onClick={onGrantTestingCash}
          id="mock-cash-btn"
          className="flex items-center gap-1.5 px-4 py-2.5 bg-neutral-950 border border-neutral-800 text-neutral-200 font-bold hover:bg-neutral-900 transition-all text-xs font-mono rounded tracking-widest cursor-pointer"
        >
          <DollarSign className="h-3.5 w-3.5" />
          GRANT +$10,000 BUDGET LIQUIDITY
        </button>
      </div>

      {/* Categories select tab bar */}
      <div className="flex border-b border-neutral-900 gap-1 overflow-x-auto">
        <button
          onClick={() => setShopCategory('weapons')}
          className={`px-5 py-3 text-xs font-mono tracking-widest uppercase font-bold border-b-2 -mb-[1px] transition-all cursor-pointer ${
            shopCategory === 'weapons'
              ? 'border-brand-red text-white bg-neutral-950'
              : 'border-transparent text-neutral-500 hover:text-neutral-350'
          }`}
        >
          [ WEAPONS PROFILE ({weapons.filter(w => w.unlocked).length}/{weapons.length}) ]
        </button>

        <button
          onClick={() => setShopCategory('attachments')}
          className={`px-5 py-3 text-xs font-mono tracking-widest uppercase font-bold border-b-2 -mb-[1px] transition-all cursor-pointer ${
            shopCategory === 'attachments'
              ? 'border-brand-red text-white bg-neutral-950'
              : 'border-transparent text-neutral-500 hover:text-neutral-350'
          }`}
        >
          [ ATTACHMENTS ({attachments.filter(a => a.unlocked).length}/{attachments.length}) ]
        </button>

        <button
          onClick={() => setShopCategory('abilities')}
          className={`px-5 py-3 text-xs font-mono tracking-widest uppercase font-bold border-b-2 -mb-[1px] transition-all cursor-pointer ${
            shopCategory === 'abilities'
              ? 'border-brand-red text-white bg-neutral-950'
              : 'border-transparent text-neutral-500 hover:text-neutral-350'
          }`}
        >
          [ ABILITIES & PERKS ({abilities.filter(ab => ab.unlocked).length}/{abilities.length}) ]
        </button>
      </div>

      {/* Grid content based on active shop category */}
      {shopCategory === 'weapons' && (
        <div className="flex flex-col gap-5">
          {/* Weapon Categories Class Filter Chips */}
          <div className="flex flex-wrap gap-2 bg-neutral-950/60 p-2 border border-neutral-900 rounded">
            {(['all', 'pistol', 'smg', 'rifle', 'heavy'] as const).map((cat) => (
              <button
                key={cat}
                onClick={() => setWeaponFilter(cat)}
                className={`px-3 py-1.5 text-[10px] font-mono font-bold uppercase tracking-wider rounded border transition-all cursor-pointer ${
                  weaponFilter === cat
                    ? 'bg-brand-red border-brand-red text-white font-bold shadow'
                    : 'bg-[#101010] border-neutral-850 hover:border-neutral-750 text-neutral-400 hover:text-white'
                }`}
              >
                {cat === 'all' ? 'ALL PROFILES' : `${cat.toUpperCase()}S`}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {weapons
              .filter((w) => weaponFilter === 'all' || w.category === weaponFilter)
              .map((w) => {
                const isEquipped = w.equipped;
                const isUnlocked = w.unlocked;
                const canAfford = cash >= w.cost;

                return (
                  <div
                    key={w.id}
                    className={`relative bg-[#0b0b0b] border rounded p-6 flex flex-col gap-5 shadow-sm transition-all ${
                      isEquipped
                        ? 'border-brand-red ring-1 ring-brand-red/20'
                        : isUnlocked
                        ? 'border-neutral-800 hover:border-neutral-700'
                        : 'border-neutral-950 opacity-80'
                    }`}
                  >
                    {isEquipped && (
                      <span className="absolute top-4 right-4 text-[9px] bg-brand-red text-white font-bold font-mono border border-brand-red/20 px-2 py-0.5 rounded uppercase tracking-wider">
                        EQUIPPED
                      </span>
                    )}

                    <div className="flex flex-col gap-1">
                      <span className="text-[10px] text-brand-red uppercase font-bold font-mono tracking-wider">{w.category}</span>
                      <h3 className="text-lg font-black text-white font-sans tracking-tight uppercase">{w.name}</h3>
                      <p className="text-xs text-neutral-400 leading-normal min-h-[36px] font-sans">{w.description}</p>
                    </div>

                    {/* Weapon Stats Bar Graphs */}
                    <div className="flex flex-col gap-3 bg-[#050505] border border-neutral-850 p-4 rounded font-mono">
                      <div className="flex flex-col gap-1">
                        <div className="flex justify-between text-[8px] font-bold text-neutral-500 tracking-wider">
                          <span>AIMED IMPACT DAMAGE</span>
                          <span className="text-white">{w.damage} HP</span>
                        </div>
                        <div className="w-full bg-neutral-900 h-1 rounded overflow-hidden">
                          <div
                            className="bg-brand-red h-full rounded"
                            style={{ width: `${Math.min(100, (w.damage / 100) * 100)}%` }}
                          />
                        </div>
                      </div>

                      <div className="flex flex-col gap-1">
                        <div className="flex justify-between text-[8px] font-bold text-neutral-500 tracking-wider">
                          <span>CYCLICAL FIRE RATE</span>
                          <span className="text-white">{w.fireRate} MS</span>
                        </div>
                        <div className="w-full bg-neutral-900 h-1 rounded overflow-hidden">
                          <div
                            className="bg-white h-full rounded"
                            style={{ width: `${Math.min(100, (1 - w.fireRate / 1100) * 100)}%` }}
                          />
                        </div>
                      </div>

                      <div className="flex flex-col gap-1">
                        <div className="flex justify-between text-[8px] font-bold text-neutral-500 tracking-wider">
                          <span>CAMERA VECTOR RECOIL KICK</span>
                          <span className="text-white">{w.recoilKick} DEG</span>
                        </div>
                        <div className="w-full bg-neutral-900 h-1 rounded overflow-hidden">
                          <div
                            className="bg-brand-red h-full rounded"
                            style={{ width: `${Math.min(100, (w.recoilKick / 5) * 100)}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Purchase/Equip Button */}
                    <div className="mt-auto flex items-center justify-between border-t border-neutral-900 pt-4">
                      <div className="flex flex-col font-mono">
                        <span className="text-[9px] text-neutral-500 font-bold tracking-wider uppercase font-mono">NET VALUE</span>
                        <span className="text-sm font-bold text-white leading-none mt-0.5">
                          {isUnlocked ? (
                            <span className="text-[10px] text-neutral-400 font-bold uppercase tracking-wider">AVAILABLE</span>
                          ) : (
                            <span className="text-emerald-400 font-bold">${w.cost.toLocaleString()}</span>
                          )}
                        </span>
                      </div>

                      {isUnlocked ? (
                        isEquipped ? (
                          <div className="flex items-center gap-1.5 px-4 py-2 bg-neutral-950 border border-neutral-800 text-brand-red font-mono text-[10px] font-bold tracking-widest rounded shadow-sm">
                            <Check className="h-3.5 w-3.5 text-brand-red" />
                            ACTIVE
                          </div>
                        ) : (
                          <button
                            onClick={() => onEquipWeapon(w.id)}
                            className="px-4 py-2 bg-neutral-950 hover:bg-neutral-900 text-neutral-200 border border-neutral-800 transition font-mono text-[10px] font-bold tracking-widest rounded cursor-pointer"
                          >
                            SELECT PROFILE
                          </button>
                        )
                      ) : (
                        <button
                          onClick={() => onBuyWeapon(w.id, w.cost)}
                          disabled={!canAfford}
                          className={`flex items-center gap-1.5 px-4 py-2 text-[10px] tracking-widest font-mono font-bold rounded transition cursor-pointer ${
                            canAfford
                              ? 'bg-brand-red hover:bg-[#e03d20] text-white font-bold'
                              : 'bg-neutral-950 text-neutral-600 cursor-not-allowed border border-neutral-900'
                          }`}
                        >
                          {!canAfford && <Lock className="h-3 w-3 text-neutral-600" />}
                          UNLOCK ACTIVE
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* Tactical Attachments Categories */}
      {shopCategory === 'attachments' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {attachments.map((a) => {
            const isEquipped = a.equipped;
            const isUnlocked = a.unlocked;
            const canAfford = cash >= a.cost;

            return (
              <div
                key={a.id}
                className={`relative bg-[#0b0b0b] border rounded p-6 flex flex-col gap-5 shadow-sm transition-all ${
                  isEquipped
                    ? 'border-brand-red ring-1 ring-brand-red/20'
                    : isUnlocked
                    ? 'border-neutral-800 hover:border-neutral-700'
                    : 'border-neutral-950 opacity-80'
                }`}
              >
                {isEquipped && (
                  <span className="absolute top-4 right-4 text-[9px] bg-brand-red text-white font-bold font-mono border border-brand-red/20 px-2 py-0.5 rounded uppercase tracking-wider">
                    EQUIPPED / ON
                  </span>
                )}

                <div className="flex flex-col gap-1">
                  <span className="text-[10px] text-brand-red uppercase font-bold font-mono tracking-wider">{a.category} BUFF</span>
                  <h3 className="text-lg font-black text-white font-sans tracking-tight uppercase">{a.name}</h3>
                  <p className="text-xs text-neutral-400 leading-normal min-h-[36px] font-sans">{a.description}</p>
                </div>

                {/* Attachment Specific spec details */}
                <div className="bg-[#050505] border border-neutral-850 p-4 rounded font-mono text-xs flex flex-col gap-2">
                  <div className="flex justify-between items-center text-neutral-400">
                    <span>BUFF MODIFIER:</span>
                    <span className="text-emerald-400 font-bold text-[11px] uppercase tracking-wider">{a.statBonus}</span>
                  </div>
                  <div className="text-[10px] text-neutral-500 leading-normal border-t border-neutral-900/60 pt-2">
                    * Applies automatically onto equipped weapons inside the sandbox environment.
                  </div>
                </div>

                {/* Purchase/Equip Trigger */}
                <div className="mt-auto flex items-center justify-between border-t border-neutral-900 pt-4">
                  <div className="flex flex-col font-mono">
                    <span className="text-[9px] text-neutral-500 font-bold tracking-wider uppercase">MATERIAL VALUE</span>
                    <span className="text-sm font-bold text-white leading-none mt-0.5">
                      {isUnlocked ? (
                        <span className="text-[10px] text-neutral-400 font-bold uppercase tracking-wider">INSTALLED</span>
                      ) : (
                        <span className="text-emerald-400 font-bold">${a.cost.toLocaleString()}</span>
                      )}
                    </span>
                  </div>

                  {isUnlocked ? (
                    isEquipped ? (
                      <button
                        onClick={() => onEquipAttachment(a.id)}
                        className="px-4 py-2 bg-neutral-950 hover:bg-neutral-900 border border-neutral-800 text-brand-red font-mono text-[10px] font-bold tracking-widest rounded cursor-pointer transition-all"
                      >
                        ENGAGED [X]
                      </button>
                    ) : (
                      <button
                        onClick={() => onEquipAttachment(a.id)}
                        className="px-4 py-2 bg-neutral-900 hover:bg-neutral-850 text-neutral-300 border border-neutral-800 transition font-mono text-[10px] font-bold tracking-widest rounded cursor-pointer"
                      >
                        DEPLOY ATTACHMENT
                      </button>
                    )
                  ) : (
                    <button
                      onClick={() => onBuyAttachment(a.id, a.cost)}
                      disabled={!canAfford}
                      className={`flex items-center gap-1.5 px-4 py-2 text-[10px] tracking-widest font-mono font-bold rounded transition cursor-pointer ${
                        canAfford
                          ? 'bg-brand-red hover:bg-[#e03d20] text-white font-bold'
                          : 'bg-neutral-950 text-neutral-600 cursor-not-allowed border border-neutral-900'
                      }`}
                    >
                      {!canAfford && <Lock className="h-3 w-3 text-neutral-600" />}
                      ACQUIRE UPGRADE
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Active Abilities Grid mapping */}
      {shopCategory === 'abilities' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {abilities.map((ab) => {
            const isEquipped = ab.equipped;
            const isUnlocked = ab.unlocked;
            const canAfford = cash >= ab.cost;

            return (
              <div
                key={ab.id}
                className={`relative bg-[#0b0b0b] border rounded p-6 flex flex-col gap-5 shadow-sm transition-all ${
                  isEquipped
                    ? 'border-brand-red ring-1 ring-brand-red/20'
                    : isUnlocked
                    ? 'border-neutral-800 hover:border-neutral-700'
                    : 'border-neutral-950 opacity-80'
                }`}
              >
                {isEquipped && (
                  <span className="absolute top-4 right-4 text-[9px] bg-brand-red text-white font-bold font-mono border border-brand-red/20 px-2 py-0.5 rounded uppercase tracking-wider">
                    KEYBOUND ACTIVE
                  </span>
                )}

                <div className="flex flex-col gap-1">
                  <span className="text-[10px] text-brand-red uppercase font-bold font-mono tracking-wider">PERK CORE / COOLDOWN: {ab.cooldown}s</span>
                  <h3 className="text-lg font-black text-white font-sans tracking-tight uppercase">{ab.name}</h3>
                  <p className="text-xs text-neutral-400 leading-normal min-h-[36px] font-sans">{ab.description}</p>
                </div>

                {/* Cooldown and hotkey detail mapping */}
                <div className="bg-[#050505] border border-neutral-850 p-4 rounded font-mono text-xs flex flex-col gap-1.5">
                  <div className="flex justify-between items-center text-neutral-405">
                    <span>HOTKEY TRIGGER:</span>
                    <span className="text-white font-bold bg-neutral-900 px-2 py-0.5 rounded border border-neutral-800 text-[10px]">
                      {ab.id === 'speed_stim' ? 'KEY [F]' : ab.id === 'grapple_hook' ? 'KEY [E]' : 'KEY [Q]'}
                    </span>
                  </div>
                  <div className="flex justify-between items-center text-neutral-405">
                    <span>COOLDOWN STEP:</span>
                    <span className="text-yellow-400 font-bold">{ab.cooldown} SECONDS</span>
                  </div>
                </div>

                {/* Purchase/Equip panel */}
                <div className="mt-auto flex items-center justify-between border-t border-neutral-900 pt-4">
                  <div className="flex flex-col font-mono">
                    <span className="text-[9px] text-neutral-500 font-bold tracking-wider uppercase">NET COST</span>
                    <span className="text-sm font-bold text-white leading-none mt-0.5">
                      {isUnlocked ? (
                        <span className="text-[10px] text-neutral-400 font-bold uppercase tracking-wider">EQUIP READY</span>
                      ) : (
                        <span className="text-emerald-400 font-bold">${ab.cost.toLocaleString()}</span>
                      )}
                    </span>
                  </div>

                  {isUnlocked ? (
                    isEquipped ? (
                      <button
                        onClick={() => onEquipAbility(ab.id)}
                        className="px-4 py-2 bg-neutral-950 hover:bg-neutral-900 border border-neutral-800 text-brand-red font-mono text-[10px] font-bold tracking-widest rounded cursor-pointer transition-all"
                      >
                        DISENGAGE CORE
                      </button>
                    ) : (
                      <button
                        onClick={() => onEquipAbility(ab.id)}
                        className="px-4 py-2 bg-neutral-900 hover:bg-neutral-850 text-neutral-300 border border-neutral-800 transition font-mono text-[10px] font-bold tracking-widest rounded cursor-pointer"
                      >
                        SLOT ABILITY
                      </button>
                    )
                  ) : (
                    <button
                      onClick={() => onBuyAbility(ab.id, ab.cost)}
                      disabled={!canAfford}
                      className={`flex items-center gap-1.5 px-4 py-2 text-[10px] tracking-widest font-mono font-bold rounded transition cursor-pointer ${
                        canAfford
                          ? 'bg-brand-red hover:bg-[#e03d20] text-white font-bold'
                          : 'bg-neutral-950 text-neutral-600 cursor-not-allowed border border-neutral-900'
                      }`}
                    >
                      {!canAfford && <Lock className="h-3 w-3 text-neutral-600" />}
                      UNLOCK ABILITY
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

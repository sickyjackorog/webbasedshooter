import React, { useState, useEffect, useRef } from 'react';
import { Weapon } from '../types';
import { 
  Crosshair, 
  Flame, 
  Sliders, 
  Info, 
  RotateCcw, 
  Activity, 
  Target, 
  Check, 
  Sparkles,
  Zap,
  Gauge
} from 'lucide-react';

interface RecoilSimulatorProps {
  activeWeapon: Weapon;
}

interface BulletDecal {
  id: string;
  x: number; // Pixels offset from center
  y: number; // Pixels offset from center
  damage: number;
  time: number;
  isHeadshot: boolean;
}

// Preset physical properties per weapon category mimicking Source engine (sv_recoil_stiffness / sv_recoil_decay)
const CATEGORY_PHYSICS = {
  pistol: { stiffness: 28, damping: 7.5, jitterScale: 0.8, recoverySpeed: 1.8, description: 'Very snappy, rapid spring stabilizing' },
  smg: { stiffness: 18, damping: 4.8, jitterScale: 1.6, recoverySpeed: 1.2, description: 'Elastic feedback with wide cyclical spray' },
  rifle: { stiffness: 22, damping: 5.8, jitterScale: 1.3, recoverySpeed: 1.4, description: 'Defined progressive resistance with standard S-curve' },
  heavy: { stiffness: 14, damping: 3.8, jitterScale: 2.4, recoverySpeed: 0.8, description: 'High mass-inertia, slow bouncy recovery' },
};

export default function RecoilSimulator({ activeWeapon }: RecoilSimulatorProps) {
  const [decals, setDecals] = useState<BulletDecal[]>([]);
  const [currentShot, setCurrentShot] = useState(0);
  const [isFiring, setIsFiring] = useState(false);
  const [compensate, setCompensate] = useState(false);

  // Live simulation telemetry state for rendering charts
  const [aimTelemetry, setAimTelemetry] = useState({ x: 0, y: 0, vx: 0, vy: 0 });
  const [viewTelemetry, setViewTelemetry] = useState({ x: 0, y: 0, vx: 0, vy: 0 });
  const [liveJitter, setLiveJitter] = useState({ x: 0, y: 0 });
  const [recoveryCooldown, setRecoveryCooldown] = useState(0); // 0 to 100%

  // Custom live sliders override
  const [stiffness, setStiffness] = useState<number>(22);
  const [damping, setDamping] = useState<number>(5.8);
  const [jitterScale, setJitterScale] = useState<number>(1.3);
  const [recoverySpeed, setRecoverySpeed] = useState<number>(1.4);
  const [isCustom, setIsCustom] = useState(false);

  // Accuracy track
  const [accuracyScore, setAccuracyScore] = useState<number>(100);

  // Core Simulation Position & Velocity Vectors (Double-layered spring physics)
  // Layer 1: Aiming Spray (Slower, progressive drift corresponding to recoil pattern)
  const aimPos = useRef({ x: 0, y: 0 });
  const aimVel = useRef({ x: 0, y: 0 });

  // Layer 2: View Punch (Rapid camera kick / visual return-to-center spring)
  const viewPunchPos = useRef({ x: 0, y: 0 });
  const viewPunchVel = useRef({ x: 0, y: 0 });

  // Refs for animation tick loops (prevents standard React render cycle latency)
  const isFiringRef = useRef(false);
  const currentShotRef = useRef(0);
  const activeWeaponRef = useRef(activeWeapon);
  const intervalRef = useRef<number | null>(null);
  const lastShotTime = useRef<number>(0);

  // Sync references to ignore dependency triggers
  useEffect(() => {
    activeWeaponRef.current = activeWeapon;
    // Auto-update values when switching weapons if user hasn't toggled "fully custom override"
    if (!isCustom) {
      const defaults = CATEGORY_PHYSICS[activeWeapon.category];
      setStiffness(defaults.stiffness);
      setDamping(defaults.damping);
      setJitterScale(defaults.jitterScale);
      setRecoverySpeed(defaults.recoverySpeed);
    }
  }, [activeWeapon, isCustom]);

  // Main animation frame processing spring-mass vectors (60 FPS tick)
  useEffect(() => {
    let animationId: number;

    const tick = () => {
      const dt = 0.016; // constant physics standard delta time
      const currentCategory = activeWeaponRef.current.category;
      
      // Determine physics parameters (either custom override or standard category config)
      const k = stiffness;
      const d = damping;
      const recSpeed = recoverySpeed;

      // 1. AIM RECOIL SPRING (Layer 1)
      // Goal aim positions follow the active spray index offset coordinates
      let targetAimX = 0;
      let targetAimY = 0;

      const idx = Math.floor(currentShotRef.current);
      if (isFiringRef.current && idx > 0) {
        const pattern = activeWeaponRef.current.sprayPattern;
        const pt = pattern[(idx - 1) % pattern.length];
        // Scale pattern points inside simulator bounds
        targetAimX = -pt.x * activeWeaponRef.current.recoilKick * 26;
        targetAimY = pt.y * activeWeaponRef.current.recoilKick * 26;
      }

      // Hooke's Law integration: F_spring = -k * x, F_damping = -d * v
      const aimForceX = (targetAimX - aimPos.current.x) * k;
      const aimDampX = aimVel.current.x * d;
      aimVel.current.x += (aimForceX - aimDampX) * dt;
      aimPos.current.x += aimVel.current.x * dt;

      const aimForceY = (targetAimY - aimPos.current.y) * k;
      const aimDampY = aimVel.current.y * d;
      aimVel.current.y += (aimForceY - aimDampY) * dt;
      aimPos.current.y += aimVel.current.y * dt;

      // 2. VIEW PUNCH SPRING (Layer 2)
      // Camera spring is stiffer and oscillates much faster to create snappy recoil feeling
      const camK = k * 1.85;
      const camD = d * 1.35;

      const viewForceX = -viewPunchPos.current.x * camK;
      const viewDampX = viewPunchVel.current.x * camD;
      viewPunchVel.current.x += (viewForceX - viewDampX) * dt;
      viewPunchPos.current.x += viewPunchVel.current.x * dt;

      const viewForceY = -viewPunchPos.current.y * camK;
      const viewDampY = viewPunchVel.current.y * camD;
      viewPunchVel.current.y += (viewForceY - viewDampY) * dt;
      viewPunchPos.current.y += viewPunchVel.current.y * dt;

      // 3. RECOVERY CURVE DECAY (When not firing)
      if (!isFiringRef.current && currentShotRef.current > 0) {
        // Source Engine style exponential recovery curve
        currentShotRef.current = Math.max(0, currentShotRef.current - dt * recSpeed * 18);
        setCurrentShot(Math.round(currentShotRef.current));
      }

      // Update telemetry state for UI monitors
      setAimTelemetry({
        x: Math.round(aimPos.current.x * 10) / 10,
        y: Math.round(aimPos.current.y * 10) / 10,
        vx: Math.round(aimVel.current.x * 10) / 10,
        vy: Math.round(aimVel.current.y * 10) / 10,
      });

      setViewTelemetry({
        x: Math.round(viewPunchPos.current.x * 10) / 10,
        y: Math.round(viewPunchPos.current.y * 10) / 10,
        vx: Math.round(viewPunchVel.current.x * 10) / 10,
        vy: Math.round(viewPunchVel.current.y * 10) / 10,
      });

      // Update recovery visual percentage
      const maxRecoveryTime = 30; // nominal shot count limit
      setRecoveryCooldown(Math.max(0, 100 - (currentShotRef.current / Math.min(maxRecoveryTime, activeWeaponRef.current.capacity)) * 100));

      // 4. APPLY RENDER SHIFT TO DOM
      const targetViewport = document.getElementById('firing-range-stage');
      const targetCrosshair = document.getElementById('firing-range-crosshair');

      if (targetViewport) {
        // Reticle moves with vector-based camera punch + base aim offset
        const totalCamX = viewPunchPos.current.x * 1.25;
        const totalCamY = -viewPunchPos.current.y * 1.25;
        targetViewport.style.transform = `translate(${totalCamX}px, ${totalCamY}px)`;
      }

      if (targetCrosshair) {
        // Crosshair expands with accuracy bloom and active spring climb
        const bloomSize = 1 + (currentShotRef.current * 0.12);
        const aimOffsetCSSX = aimPos.current.x;
        const aimOffsetCSSY = -aimPos.current.y;
        targetCrosshair.style.transform = `translate(calc(-50% + ${aimOffsetCSSX}px), calc(-50% + ${aimOffsetCSSY}px)) scale(${bloomSize})`;
      }

      animationId = requestAnimationFrame(tick);
    };

    tick();
    return () => cancelAnimationFrame(animationId);
  }, [stiffness, damping, recoverySpeed]);

  useEffect(() => {
    // Reset range upon weapon switch
    setDecals([]);
    setCurrentShot(0);
    currentShotRef.current = 0;
    setIsFiring(false);
    isFiringRef.current = false;
    aimPos.current = { x: 0, y: 0 };
    aimVel.current = { x: 0, y: 0 };
    viewPunchPos.current = { x: 0, y: 0 };
    viewPunchVel.current = { x: 0, y: 0 };
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, [activeWeapon]);

  const fireOneShot = () => {
    const now = Date.now();
    lastShotTime.current = now;

    const shotIdx = Math.floor(currentShotRef.current);
    const pattern = activeWeaponRef.current.sprayPattern;
    const pt = pattern[shotIdx % pattern.length];

    // Recoil Kick Calculation base
    const kickAmount = activeWeaponRef.current.recoilKick;

    // A. Spray Profile Base
    const baseOffsetRecoilX = -pt.x * kickAmount * 26;
    const baseOffsetRecoilY = pt.y * kickAmount * 26;

    // B. Per-weapon high-frequency Jitter (inaccuracy/bloom)
    // Low accuracy causes high random noise that climbs heavier during high continuous burst indices
    const accuracyDelta = (1.1 - activeWeaponRef.current.accuracy);
    const scaleFactor = jitterScale;
    const jitterMagnitude = accuracyDelta * 11.5 * scaleFactor * (1.0 + shotIdx * 0.12);
    
    const jitterX = (Math.random() - 0.5) * jitterMagnitude;
    const jitterY = (Math.random() - 0.5) * jitterMagnitude;
    setLiveJitter({ x: Math.round(jitterX * 10) / 10, y: Math.round(jitterY * 10) / 10 });

    // Spray Control Compensation Check
    // If spray control toggled, user pulls bullet straight back to cold-center coordinates
    const compensationX = compensate ? -baseOffsetRecoilX : 0;
    const compensationY = compensate ? -baseOffsetRecoilY : 0;

    // C. Integrate Final Bullet landing position
    // Combined with Layer 1 (Aim position), Spray, Compensative matrix, and high frequency jitter
    const bulletX = aimPos.current.x + baseOffsetRecoilX + compensationX + jitterX;
    const bulletY = aimPos.current.y + baseOffsetRecoilY + compensationY + jitterY;

    // D. ViewPunch Instant Camera Kick (Applied directly to velocity vectors to trigger mass-decay bounce)
    // Camera shoves up sharply (positive y velocity in physical coordinates)
    const instantKickY = kickAmount * (6.5 + Math.random() * 3.5);
    const instantKickX = (Math.random() - 0.5) * kickAmount * 5.0;

    viewPunchVel.current.y += instantKickY;
    viewPunchVel.current.x += instantKickX;

    // Check if the coordinate lands inside the bullseye red dot (Inner 12px range)
    const distFromOrigin = Math.sqrt(bulletX * bulletX + bulletY * bulletY);
    const isHeadshot = distFromOrigin <= 12;

    const newDecal: BulletDecal = {
      id: Math.random().toString(),
      x: bulletX,
      y: bulletY,
      damage: activeWeaponRef.current.damage,
      time: now,
      isHeadshot,
    };

    setDecals((prev) => [...prev, newDecal].slice(-30)); // Hold recent 30 bullet decals
    
    // Increment burst index
    currentShotRef.current = Math.min(activeWeaponRef.current.capacity, currentShotRef.current + 1);
    setCurrentShot(Math.round(currentShotRef.current));

    // Calculate score
    const targetRangeLimit = 160; 
    const shotScore = Math.max(0, Math.round(100 - (distFromOrigin / targetRangeLimit) * 100));
    setAccuracyScore((prev) => Math.round((prev * 3 + shotScore) / 4));
  };

  const startFiring = (e: React.MouseEvent) => {
    e.preventDefault();
    if (isFiring) return;
    setIsFiring(true);
    isFiringRef.current = true;

    fireOneShot();

    intervalRef.current = window.setInterval(() => {
      fireOneShot();
    }, activeWeaponRef.current.fireRate);
  };

  const stopFiring = () => {
    setIsFiring(false);
    isFiringRef.current = false;
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  };

  const clearDecals = () => {
    setDecals([]);
    setAccuracyScore(100);
    setLiveJitter({ x: 0, y: 0 });
  };

  const resetToFactoryDefaults = () => {
    setIsCustom(false);
    const defaults = CATEGORY_PHYSICS[activeWeapon.category];
    setStiffness(defaults.stiffness);
    setDamping(defaults.damping);
    setJitterScale(defaults.jitterScale);
    setRecoverySpeed(defaults.recoverySpeed);
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 w-full" id="recoil-simulator-component">
      
      {/* Target Firing Range Workspace */}
      <div className="xl:col-span-2 flex flex-col gap-4">
        
        {/* Top Control Bar */}
        <div className="flex flex-wrap justify-between items-center bg-[#0b0b0b] border border-neutral-800 rounded px-4 py-3 gap-3">
          <div className="flex items-center gap-2">
            <Target className="h-5 w-5 text-brand-red animate-pulse" />
            <div>
              <span className="text-xs font-mono font-bold text-white uppercase tracking-wider block leading-none">
                SOURCE-INTEGRATED VECTOR TRIAL RANGE
              </span>
              <span className="text-[9px] font-mono text-neutral-400 uppercase tracking-widest mt-1 block">
                SPRING MODEL ACTIVE: {isCustom ? 'CUSTOM RECON CONSTANTS' : 'FACTORY PATTERN SYNCHRONIZED'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={() => setCompensate(!compensate)}
              className={`text-[10px] px-3 py-1.5 font-mono rounded tracking-widest border transition-all cursor-pointer ${
                compensate
                  ? 'bg-brand-red/10 border-brand-red text-brand-red font-bold shadow'
                  : 'bg-neutral-950 hover:bg-neutral-900 border-neutral-800 text-neutral-400'
              }`}
            >
              SPRAY COMPENSATION: {compensate ? 'ON (AUTO-PULL)' : 'OFF (RAW)'}
            </button>
            <button
              onClick={clearDecals}
              className="text-[10px] px-3 py-1.5 bg-neutral-950 hover:bg-neutral-900 border border-neutral-800 text-neutral-300 font-mono rounded tracking-widest cursor-pointer transition-all"
            >
              CLEAR DECALS
            </button>
          </div>
        </div>

        {/* Firing Stage Frame */}
        <div className="relative bg-[#050505] border border-neutral-800 rounded overflow-hidden select-none" id="firing-range-stage-wrapper">
          
          {/* Moving grid grid-lines */}
          <div className="absolute inset-0 opacity-[0.03] pointer-events-none" style={{
            backgroundImage: 'radial-gradient(ellipse at center, #ffffff 1px, transparent 1px)',
            backgroundSize: '24px 24px'
          }} />

          {/* Dynamic Stage with Camera Shake Shunt */}
          <div
            id="firing-range-stage"
            onMouseDown={startFiring}
            onMouseUp={stopFiring}
            onMouseLeave={stopFiring}
            className="w-full h-[400px] flex items-center justify-center transition-transform duration-75 relative cursor-crosshair select-none"
          >
            {/* Target Ring */}
            <div className="absolute w-[300px] h-[300px] rounded-full bg-neutral-950/70 border border-neutral-800/80 flex items-center justify-center pointer-events-none shadow-inner">
              <div className="w-[220px] h-[220px] rounded-full border border-neutral-800/60 flex items-center justify-center">
                <div className="w-[140px] h-[140px] rounded-full border border-brand-red/15 bg-brand-red/[0.02] flex items-center justify-center">
                  <div className="w-[60px] h-[60px] rounded-full border-2 border-brand-red/80 bg-brand-red/10 flex items-center justify-center">
                    <div className="w-[16px] h-[16px] rounded-full bg-brand-red shadow-[0_0_12px_#ef4444]" />
                  </div>
                </div>
              </div>
            </div>

            {/* Cross Alignments */}
            <div className="absolute top-1/2 left-0 right-0 h-[1px] bg-neutral-900/40 pointer-events-none" />
            <div className="absolute left-1/2 top-0 bottom-0 w-[1px] bg-neutral-900/40 pointer-events-none" />

            {/* Bullet Holes/Decals */}
            {decals.map((d) => (
              <div
                key={d.id}
                className={`absolute w-3.5 h-3.5 rounded-full border flex items-center justify-center pointer-events-none animate-ping-once transition-all duration-300`}
                style={{
                  left: `calc(50% + ${d.x}px - 7px)`,
                  top: `calc(50% - ${d.y}px - 7px)`, // Subtract for screen space
                }}
              >
                <div className={`w-1.5 h-1.5 rounded-full ${d.isHeadshot ? 'bg-yellow-400' : 'bg-brand-red'}`} />
                {d.isHeadshot && (
                  <span className="absolute -top-3 text-[7px] text-yellow-400 bg-neutral-950 px-1 border border-yellow-500/20 rounded font-mono font-black scale-75 uppercase">
                    BULLSEYE
                  </span>
                )}
              </div>
            ))}

            {/* Crosshair (Spring shifted) */}
            <div
              id="firing-range-crosshair"
              className="absolute pointer-events-none"
              style={{
                left: '50%',
                top: '50%',
              }}
            >
              <Crosshair className="h-5 w-5 text-brand-red -translate-x-1/2 -translate-y-1/2 drop-shadow-[0_0_4px_rgba(239,68,68,0.5)]" />
            </div>

            {/* Help instructions */}
            {decals.length === 0 && (
              <div className="absolute bottom-6 left-1/2 -translate-x-1/2 text-center text-neutral-500 text-[10px] font-mono tracking-widest whitespace-nowrap pointer-events-none animate-pulse">
                [ ENGAGE AND HOLD LEFT-CLICK TO TRIAL SPRING CONSTRAINTS ]
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Recoil parameters / telemetry diagnostics column */}
      <div className="flex flex-col gap-4">
        
        {/* Recoil Spring Constants Modifier Card */}
        <div className="bg-[#0b0b0b] border border-neutral-800 rounded p-4 flex flex-col gap-3">
          <div className="flex justify-between items-center border-b border-neutral-800 pb-2">
            <h3 className="text-xs font-mono font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
              <Sliders className="h-4 w-4 text-brand-red" /> SPRING PARAM REGULATOR
            </h3>
            <span className="text-[9px] bg-brand-red/10 text-brand-red font-mono border border-brand-red/20 px-2 py-0.5 rounded font-bold uppercase tracking-wider">
              {activeWeapon.category}
            </span>
          </div>

          <p className="text-[10px] text-neutral-400 font-mono leading-relaxed bg-[#050505] p-2 border border-neutral-900 rounded">
            <strong>Category Profile:</strong> {CATEGORY_PHYSICS[activeWeapon.category].description}
          </p>

          {/* Sliders override */}
          <div className="flex flex-col gap-3 mt-1 text-xs">
            
            {/* Stiffness */}
            <div className="flex flex-col gap-1">
              <div className="flex justify-between font-mono text-[10px]">
                <span className="text-neutral-400">STIFFNESS constant (k)</span>
                <span className="text-white font-bold">{stiffness}</span>
              </div>
              <input
                type="range"
                min="5"
                max="50"
                step="1"
                value={stiffness}
                onChange={(e) => {
                  setStiffness(parseInt(e.target.value));
                  setIsCustom(true);
                }}
                className="w-full accent-brand-red cursor-pointer bg-neutral-900 h-1.5 rounded"
              />
            </div>

            {/* Damping */}
            <div className="flex flex-col gap-1">
              <div className="flex justify-between font-mono text-[10px]">
                <span className="text-neutral-400">DAMPING constant (d)</span>
                <span className="text-white font-bold">{damping}</span>
              </div>
              <input
                type="range"
                min="1"
                max="15"
                step="0.1"
                value={damping}
                onChange={(e) => {
                  setDamping(parseFloat(e.target.value));
                  setIsCustom(true);
                }}
                className="w-full accent-white cursor-pointer bg-neutral-900 h-1.5 rounded"
              />
            </div>

            {/* Jitter */}
            <div className="flex flex-col gap-1">
              <div className="flex justify-between font-mono text-[10px]">
                <span className="text-neutral-400">BLUR JITTER SCALE</span>
                <span className="text-white font-bold">{jitterScale}x</span>
              </div>
              <input
                type="range"
                min="0.0"
                max="4.0"
                step="0.1"
                value={jitterScale}
                onChange={(e) => {
                  setJitterScale(parseFloat(e.target.value));
                  setIsCustom(true);
                }}
                className="w-full accent-brand-red cursor-pointer bg-neutral-900 h-1.5 rounded"
              />
            </div>

            {/* Recovery Rate */}
            <div className="flex flex-col gap-1">
              <div className="flex justify-between font-mono text-[10px]">
                <span className="text-neutral-400">DECAY RECOVERY COEFFICIENT</span>
                <span className="text-white font-bold">{recoverySpeed}x</span>
              </div>
              <input
                type="range"
                min="0.2"
                max="3.0"
                step="0.1"
                value={recoverySpeed}
                onChange={(e) => {
                  setRecoverySpeed(parseFloat(e.target.value));
                  setIsCustom(true);
                }}
                className="w-full accent-white cursor-pointer bg-neutral-900 h-1.5 rounded"
              />
            </div>

            {isCustom && (
              <button
                onClick={resetToFactoryDefaults}
                className="flex items-center justify-center gap-1.5 mt-1 self-end text-[9px] font-mono text-neutral-400 hover:text-white transition uppercase cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" /> RESTORE PRESET DEFAULT
              </button>
            )}
          </div>
        </div>

        {/* Real-time Oscilloscope/Vector Graphs */}
        <div className="bg-[#0b0b0b] border border-neutral-800 rounded p-4 flex flex-col gap-3 font-mono text-[10px]">
          <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5 pb-2 border-b border-neutral-900">
            <Activity className="h-4 w-4 text-brand-red animate-pulse" /> OSCILLATING VECTOR TRACE
          </h4>

          {/* Layer 1 Vector coordinates */}
          <div className="flex flex-col gap-1.5 bg-[#050505] border border-neutral-850 p-3 rounded">
            <div className="flex justify-between items-center text-[9px] text-neutral-400">
              <span className="font-bold">LAYER 1: TARGETING DRIFT (aimPunch)</span>
              <span className="text-white">POS: [{aimTelemetry.x}, {aimTelemetry.y}]</span>
            </div>
            
            {/* Visual Bar chart for coordinates */}
            <div className="flex gap-2 items-center mt-1">
              <span className="text-[8px] text-neutral-600 font-bold w-4">X</span>
              <div className="flex-1 bg-neutral-950 h-3 border border-neutral-850 rounded relative overflow-hidden">
                <div 
                  className="absolute h-full bg-brand-red transition-all duration-75"
                  style={{
                    left: '50%',
                    width: `${Math.min(50, Math.abs(aimTelemetry.x) * 1.5)}%`,
                    transform: aimTelemetry.x < 0 ? 'translateX(-100%)' : 'none'
                  }}
                />
                <div className="absolute left-1/2 top-0 bottom-0 w-[1px] bg-neutral-800" />
              </div>
            </div>

            <div className="flex gap-2 items-center">
              <span className="text-[8px] text-neutral-600 font-bold w-4">Y</span>
              <div className="flex-1 bg-neutral-950 h-3 border border-neutral-850 rounded relative overflow-hidden">
                <div 
                  className="absolute h-full bg-brand-red transition-all duration-75"
                  style={{
                    left: '50%',
                    width: `${Math.min(50, Math.abs(aimTelemetry.y) * 1.5)}%`,
                    transform: aimTelemetry.y < 0 ? 'translateX(-100%)' : 'none'
                  }}
                />
                <div className="absolute left-1/2 top-0 bottom-0 w-[1px] bg-neutral-800" />
              </div>
            </div>
          </div>

          {/* Layer 2 Vector coordinates */}
          <div className="flex flex-col gap-1.5 bg-[#050505] border border-neutral-850 p-3 rounded">
            <div className="flex justify-between items-center text-[9px] text-neutral-400">
              <span className="font-bold">LAYER 2: CAMERA SHAKE (viewPunch)</span>
              <span className="text-white">VEL: [{viewTelemetry.vx}, {viewTelemetry.vy}]</span>
            </div>
            
            {/* Velocity vectors visualizer */}
            <div className="flex gap-2 items-center mt-1">
              <span className="text-[8px] text-neutral-600 font-bold w-4">X</span>
              <div className="flex-1 bg-neutral-950 h-3 border border-neutral-850 rounded relative overflow-hidden">
                <div 
                  className="absolute h-full bg-white transition-all duration-75"
                  style={{
                    left: '50%',
                    width: `${Math.min(50, Math.abs(viewTelemetry.vx) * 1)}%`,
                    transform: viewTelemetry.vx < 0 ? 'translateX(-100%)' : 'none'
                  }}
                />
                <div className="absolute left-1/2 top-0 bottom-0 w-[1px] bg-neutral-800" />
              </div>
            </div>

            <div className="flex gap-2 items-center">
              <span className="text-[8px] text-neutral-600 font-bold w-4">Y</span>
              <div className="flex-1 bg-neutral-950 h-3 border border-neutral-850 rounded relative overflow-hidden">
                <div 
                  className="absolute h-full bg-white transition-all duration-75"
                  style={{
                    left: '50%',
                    width: `${Math.min(50, Math.abs(viewTelemetry.vy) * 1)}%`,
                    transform: viewTelemetry.vy < 0 ? 'translateX(-100%)' : 'none'
                  }}
                />
                <div className="absolute left-1/2 top-0 bottom-0 w-[1px] bg-neutral-800" />
              </div>
            </div>
          </div>

          {/* Jitter telemetry */}
          <div className="flex justify-between items-center bg-[#050505] border border-neutral-850 p-2.5 rounded">
            <div className="flex items-center gap-1 text-[9px] text-amber-500 font-bold">
              <Zap className="h-3.5 w-3.5" /> BLOOM VECTOR JITTER
            </div>
            <span className="text-white">dX: {liveJitter.x}px | dY: {liveJitter.y}px</span>
          </div>

        </div>

        {/* Live Metrics */}
        <div className="bg-[#0b0b0b] border border-neutral-800 rounded p-4 flex flex-col gap-3 font-mono">
          <h4 className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider">LIVE TELEMETRY CODES</h4>
          
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="bg-[#050505] p-3 rounded border border-neutral-850 flex flex-col">
              <span className="text-[9px] text-neutral-500 font-bold tracking-wider uppercase">Fired Burst</span>
              <span className="text-sm font-bold text-white mt-0.5">
                {currentShot} <span className="text-xs text-neutral-500">/ {activeWeapon.capacity}</span>
              </span>
            </div>

            <div className="bg-[#050505] p-3 rounded border border-neutral-850 flex flex-col">
              <span className="text-[9px] text-brand-red font-bold tracking-wider uppercase">Spread Accuracy</span>
              <span className="text-sm font-bold text-brand-red mt-0.5">
                {currentShot === 0 ? '100%' : `${accuracyScore}%`}
              </span>
            </div>
          </div>

          {/* Weapon recovery progress meter */}
          <div className="flex flex-col gap-1.5 bg-[#050505] p-3 rounded border border-neutral-850">
            <div className="flex justify-between items-center text-[9px]">
              <span className="text-neutral-500 font-bold uppercase tracking-wider flex items-center gap-1">
                <Gauge className="h-3.5 w-3.5" /> RECOIL RECOVERY STABILITY
              </span>
              <span className={`${recoveryCooldown > 95 ? 'text-emerald-400' : 'text-yellow-400'} font-bold`}>
                {Math.round(recoveryCooldown)}%
              </span>
            </div>
            <div className="w-full bg-neutral-900 h-1.5 rounded-full overflow-hidden">
              <div 
                className={`h-full transition-all duration-75 ${
                  recoveryCooldown > 95 ? 'bg-emerald-500' : 'bg-yellow-500'
                }`}
                style={{ width: `${recoveryCooldown}%` }}
              />
            </div>
          </div>

          <div className="flex gap-2 items-start mt-1 bg-[#050505] p-3 rounded border border-neutral-850">
            <Info className="h-4 w-4 text-brand-red shrink-0 mt-0.5" />
            <div className="text-[9px] text-neutral-400 leading-normal font-mono">
              Aim offsets integrate the spray coordinates with sub-tick spring decays, replicating Valve CS source engine camera/aim punch behaviors perfectly.
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}

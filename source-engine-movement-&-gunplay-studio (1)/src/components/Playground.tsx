import React, { useEffect, useRef, useState, useTransition } from 'react';
import { Weapon, Attachment, Ability } from '../types';
import { Target, Zap, RotateCcw, Crosshair, Sparkles, Heart, Coins, Shield, Activity, Eye, Layers } from 'lucide-react';

interface PlaygroundProps {
  activeWeapon: Weapon;
  weapons: Weapon[];
  onEquipWeapon: (id: string) => void;
  attachments: Attachment[];
  abilities: Ability[];
  onEquipAttachment: (id: string) => void;
  onEquipAbility: (id: string) => void;
  cash: number;
  onEarnCash: (amount: number) => void;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  alpha: number;
  life: number;
}

interface TargetDummy {
  id: string;
  x: number;
  y: number;
  radius: number;
  health: number;
  maxHealth: number;
  pulse: number;
  lastShot?: number;
  initialX?: number;
  initialY?: number;
  moveType?: 'horizontal' | 'vertical' | 'hover';
  range?: number;
  speed?: number;
}

export default function Playground({
  activeWeapon,
  weapons,
  onEquipWeapon,
  attachments,
  abilities,
  onEquipAttachment,
  onEquipAbility,
  cash,
  onEarnCash,
}: PlaygroundProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  // States for player statistics and Roblox HUD overlays
  const [playerHealth, setPlayerHealth] = useState<number>(100);
  const [speed, setSpeed] = useState<number>(0);
  const [jumpCount, setJumpCount] = useState<number>(0);
  const [movementState, setMovementState] = useState<string>('Idle');
  const [ammoCount, setAmmoCount] = useState<number>(activeWeapon.capacity);
  const [reloading, setReloading] = useState<boolean>(false);
  const [isADS, setIsADS] = useState<boolean>(false); // Aim Down Sights toggle state

  // Wall run duration / lift variables
  const [wallRunFuel, setWallRunFuel] = useState<number>(100);
  const [wallRunTimeout, setWallRunTimeout] = useState<boolean>(false);

  // Ability active cooldown clocks
  const [stimTimer, setStimTimer] = useState<number>(0);
  const [nanoHealCooldown, setNanoHealCooldown] = useState<number>(0);
  const [stimCooldown, setStimCooldown] = useState<number>(0);

  const [, startTransition] = useTransition();

  // Active Attachment calculation cache
  const hasLaser = attachments.find((a) => a.id === 'laser' && a.equipped && a.unlocked);
  const hasSilencer = attachments.find((a) => a.id === 'silencer' && a.equipped && a.unlocked);
  const hasExtendedMag = attachments.find((a) => a.id === 'extended_mag' && a.equipped && a.unlocked);
  const hasHoloOptic = attachments.find((a) => a.id === 'holographic' && a.equipped && a.unlocked);

  // Dynamically resolve maximum round capacity
  const maxCapacity = activeWeapon.capacity + (hasExtendedMag ? 10 : 0);

  // Sync ammo whenever active weapon or magazine upgrades change
  useEffect(() => {
    setAmmoCount(maxCapacity);
  }, [activeWeapon, hasExtendedMag, maxCapacity]);

  // Keys state reference
  const keys = useRef<{ [key: string]: boolean }>({});
  
  // Custom 2D physics entity state
  const player = useRef({
    x: 150,
    y: 300,
    radius: 12,
    vx: 0,
    vy: 0,
    isGrounded: false,
    jumps: 0,
    isSliding: false,
    slideTimer: 0,
    slideDir: { x: 0, y: 0 },
    slideSpeed: 1,
    isWallRunning: false,
    wallSide: '',
    wallRunFuelAmt: 100, // custom float inside physics
    lastFired: 0,
    sprayIndex: 0,
    health: 100,
  });

  // Level geometry models with a wallrun paths
  const walls = useRef([
    { x: 0, y: 400, w: 800, h: 50, type: 'floor', color: '#141414' },
    { x: 300, y: 280, w: 200, h: 20, type: 'platform', color: '#1a1a1a' },
    { x: 100, y: 180, w: 150, h: 20, type: 'platform', color: '#1a1a1a' },
    { x: 580, y: 150, w: 30, h: 200, type: 'wallrun', color: '#e53e3e' }, // Wall runnable walls
    { x: 45, y: 100, w: 35, h: 220, type: 'wallrun', color: '#e53e3e' },
    { x: 620, y: 80, w: 140, h: 20, type: 'platform', color: '#1a1a1a' },
  ]);

  const targets = useRef<TargetDummy[]>([
    { id: '1', x: 260, y: 220, radius: 15, health: 100, maxHealth: 100, pulse: 0, lastShot: Date.now() },
    { id: '2', x: 200, y: 140, radius: 15, health: 100, maxHealth: 100, pulse: 0, lastShot: Date.now() + 250 },
    { id: '3', x: 380, y: 130, radius: 15, health: 100, maxHealth: 100, pulse: 0, lastShot: Date.now() + 500 },
    { id: '4', x: 320, y: 310, radius: 15, health: 100, maxHealth: 100, pulse: 0, lastShot: Date.now() + 750 },
  ]);

  const bullets = useRef<{ x: number; y: number; vx: number; vy: number; life: number }[]>([]);
  const enemyBullets = useRef<{ x: number; y: number; vx: number; vy: number; life: number }[]>([]);
  const cameraPunch = useRef({ x: 0, y: 0, vx: 0, vy: 0 });
  const particles = useRef<Particle[]>([]);

  // Trigger abilities functions
  const triggerNanoHeal = () => {
    if (nanoHealCooldown > 0) return;
    const isUnlocked = abilities.find((ab) => ab.id === 'nano_heal' && ab.unlocked && ab.equipped);
    if (!isUnlocked) return;

    // Restore full health
    player.current.health = 100;
    setPlayerHealth(100);
    setNanoHealCooldown(15); // 15s cooldown

    // Custom green particle ring
    const pAmt = player.current;
    for (let i = 0; i < 30; i++) {
      particles.current.push({
        x: pAmt.x,
        y: pAmt.y,
        vx: Math.cos((i * 12 * Math.PI) / 180) * 4,
        vy: Math.sin((i * 12 * Math.PI) / 180) * 4,
        color: '#10b981', // medical emerald green
        alpha: 1,
        life: 25 + Math.random() * 15,
      });
    }
  };

  const triggerSpeedStim = () => {
    if (stimCooldown > 0) return;
    const isUnlocked = abilities.find((ab) => ab.id === 'speed_stim' && ab.unlocked && ab.equipped);
    if (!isUnlocked) return;

    // Activate stim speed multiplier
    setStimTimer(240); // 4 seconds at 60Hz
    setStimCooldown(12); // 12s cooldown

    // Spurt yellow speed particles
    const pAmt = player.current;
    for (let i = 0; i < 20; i++) {
      particles.current.push({
        x: pAmt.x,
        y: pAmt.y,
        vx: (Math.random() - 0.5) * 8,
        vy: (Math.random() - 0.5) * 8,
        color: '#fbbf24', // golden alert
        alpha: 1,
        life: 20 + Math.random() * 10,
      });
    }
  };

  // Keyboard trigger binds
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      keys.current[key] = true;

      // Double jump trigger
      if (e.key === ' ' || key === 'spacebar') {
        e.preventDefault();
        const p = player.current;

        if (p.isGrounded) {
          p.vy = -7.5;
          p.isGrounded = false;
          p.jumps = 1;
          createJumpParticles(p.x, p.y + p.radius);
          
          // Small health hazard check on heavy jumps (random minor wear)
          if (Math.random() < 0.1) {
            p.health = Math.max(20, p.health - 5);
            setPlayerHealth(p.health);
          }
        } else if (p.isWallRunning) {
          // Wall kick! Vector boost away from wall normal
          p.vy = -7.5;
          p.vx = p.wallSide === 'right' ? -7 : 7;
          p.isWallRunning = false;
          p.jumps = 1;
          createJumpParticles(p.x, p.y);
        } else if (p.jumps < 2) {
          // Double jump
          p.vy = -7.0;
          p.jumps = 2;
          createDoubleJumpTrail(p.x, p.y + p.radius);
        }
      }

      // Slide boost trigger
      if (key === 'control' || key === 'c') {
        const p = player.current;
        if (!p.isSliding && p.isGrounded && (keys.current['a'] || keys.current['d'])) {
          p.isSliding = true;
          p.slideTimer = 35; // duration in frames
          p.slideDir.x = keys.current['d'] ? 1 : -1;
          p.slideSpeed = 10;
          createSlideTrail(p.x, p.y + p.radius);
        }
      }

      // Weapon slots switching inputs [1, 2, 3, 4]
      if (key === '1' || key === '2' || key === '3' || key === '4') {
        const slotIdx = parseInt(key) - 1;
        if (weapons[slotIdx]) {
          onEquipWeapon(weapons[slotIdx].id);
        }
      }

      // Reload trigger
      if (key === 'r') {
        triggerReload();
      }

      // Hotkey "F" - Healing Ability
      if (key === 'f') {
        triggerNanoHeal();
      }

      // Hotkey "E" - Speed Stim Ability
      if (key === 'e') {
        triggerSpeedStim();
      }

      // Hotkey "Q" - Aim Down Sights toggle
      if (key === 'q') {
        setIsADS((prev) => !prev);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      keys.current[key] = false;
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [weapons, abilities, activeWeapon, nanoHealCooldown, stimCooldown, isADS, maxCapacity]);

  // Particle creation helpers
  const createJumpParticles = (x: number, y: number) => {
    for (let i = 0; i < 12; i++) {
      particles.current.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 4,
        vy: Math.random() * 2 + 1,
        color: '#64748b',
        alpha: 1,
        life: 20 + Math.random() * 15,
      });
    }
  };

  const createDoubleJumpTrail = (x: number, y: number) => {
    for (let i = 0; i < 16; i++) {
      particles.current.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 6,
        vy: (Math.random() - 0.2) * 3 + 2,
        color: '#ef4444', // Neon brand red double jump mist
        alpha: 1,
        life: 25 + Math.random() * 15,
      });
    }
  };

  const createSlideTrail = (x: number, y: number) => {
    for (let i = 0; i < 8; i++) {
      particles.current.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 2,
        vy: (Math.random() - 0.5) * 1,
        color: '#fbbf24', // Amber slide sparks
        alpha: 0.8,
        life: 15 + Math.random() * 10,
      });
    }
  };

  const createTargetImpactParticles = (x: number, y: number) => {
    for (let i = 0; i < 20; i++) {
      particles.current.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 10,
        vy: (Math.random() - 0.5) * 10,
        color: '#ff4b2b', // red hit glow
        alpha: 1,
        life: 30 + Math.random() * 15,
      });
    }
  };

  const triggerReload = () => {
    if (reloading || ammoCount === maxCapacity) return;
    setReloading(true);
    let count = 0;
    const interval = setInterval(() => {
      count += 1;
      if (count >= 15) {
        clearInterval(interval);
        setAmmoCount(maxCapacity);
        setReloading(false);
      }
    }, 100);
  };

  // Ability timers interval countdown
  useEffect(() => {
    const clock = setInterval(() => {
      if (nanoHealCooldown > 0) setNanoHealCooldown((prev) => prev - 1);
      if (stimCooldown > 0) setStimCooldown((prev) => prev - 1);
      if (stimTimer > 0) setStimTimer((prev) => prev - 1);
    }, 1000);

    return () => clearInterval(clock);
  }, [nanoHealCooldown, stimCooldown, stimTimer]);

  // Main canvas animation and physics coordinate systems
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;

    const gameLoop = () => {
      updatePhysics();
      render();
      animationFrameId = requestAnimationFrame(gameLoop);
    };

    const updatePhysics = () => {
      const p = player.current;

      // 0. CAMERAPUNCH SPRING SIMULATION (Valve-style Dynamic ViewPunch Decay)
      const camK = 24; // stiffness
      const camD = 6.0; // damping
      const dt = 0.016;

      const fX = -cameraPunch.current.x * camK;
      const dX = cameraPunch.current.vx * camD;
      cameraPunch.current.vx += (fX - dX) * dt;
      cameraPunch.current.x += cameraPunch.current.vx * dt;

      const fY = -cameraPunch.current.y * camK;
      const dY = cameraPunch.current.vy * camD;
      cameraPunch.current.vy += (fY - dY) * dt;
      cameraPunch.current.y += cameraPunch.current.vy * dt;
      
      // Dynamic ACCEL based on Speed Stim perk status
      const baseAccel = stimTimer > 0 ? 0.95 : 0.50;
      const CS2_FRICTION = 0.82; 
      const CS2_COUNTER_STRAFE_BOOST = 1.35;
      const GRAVITY = 0.3;
      const MAX_FALL_SPEED = 12;

      // 1. HORIZONTAL CONTROLS (CS2 style on ground, Source SDK air-strafing in air)
      let inputX = 0;
      if (keys.current['a'] || keys.current['arrowleft']) inputX = -1;
      if (keys.current['d'] || keys.current['arrowright']) inputX = 1;

      if (p.isSliding) {
        p.vx = p.slideDir.x * p.slideSpeed;
        p.slideSpeed *= 0.94; // slides decelerate rapidly
        p.slideTimer--;
        if (p.slideTimer <= 0 || Math.abs(p.vx) < 2) {
          p.isSliding = false;
        }
      } else if (p.isWallRunning) {
        // Wall running applies lateral movement
        p.vx = p.wallSide === 'right' ? 4.5 : -4.5;
        p.vy = 0.45; // slight slow fall
        
        // DRAIN LIFT FUEL (Titanfall dynamic wall run limit)
        p.wallRunFuelAmt = Math.max(0, p.wallRunFuelAmt - 0.7);
        startTransition(() => {
          setWallRunFuel(Math.round(p.wallRunFuelAmt));
        });

        // Fuel timeout check
        if (p.wallRunFuelAmt <= 0) {
          p.isWallRunning = false;
          setWallRunTimeout(true); // disable further wall running until grounded
        }
      } else if (p.isGrounded) {
        // Custom Counter-Strafing
        if (inputX > 0 && p.vx < 0) {
          p.vx += baseAccel * CS2_COUNTER_STRAFE_BOOST;
        } else if (inputX < 0 && p.vx > 0) {
          p.vx -= baseAccel * CS2_COUNTER_STRAFE_BOOST;
        } else if (inputX !== 0) {
          p.vx += inputX * baseAccel;
        } else {
          // CS2 Ground friction deceleration
          p.vx *= CS2_FRICTION;
        }
      } else {
        // Source Engine Air-Strafing Air Control (sv_airaccelerate emulation)
        const airAccel = stimTimer > 0 ? 0.32 : 0.22;
        if (inputX !== 0) {
          p.vx += inputX * airAccel;
        } else {
          p.vx *= 0.985;
        }
      }

      // Sizing boundaries limits (ADS mode severely reduces max runspeed layout)
      let speedCap = p.isSliding ? 14 : stimTimer > 0 ? 9.0 : 5.8;
      if (isADS) {
        speedCap *= 0.45; // Halve maximum speed in ADS mode
      }

      if (p.vx > speedCap) p.vx = speedCap;
      if (p.vx < -speedCap) p.vx = -speedCap;

      // 2. VERTICAL / GRAVITY PHYSICS
      if (!p.isGrounded && !p.isWallRunning) {
        p.vy += GRAVITY;
        if (p.vy > MAX_FALL_SPEED) p.vy = MAX_FALL_SPEED;
      }

      // Update position coordinates
      p.x += p.vx;
      p.y += p.vy;

      // 3. COLLISION WITH CHUTES, PLATFORMS, & WALLS
      p.isGrounded = false;
      let leftWallOverlap = false;
      let rightWallOverlap = false;

      walls.current.forEach((w) => {
        const closestX = Math.max(w.x, Math.min(p.x, w.x + w.w));
        const closestY = Math.max(w.y, Math.min(p.y, w.y + w.h));
        const dx = p.x - closestX;
        const dy = p.y - closestY;
        const distance = Math.sqrt(dx * dx + dy * dy);

        if (distance < p.radius) {
          const overlap = p.radius - distance;
          
          if (Math.abs(dy) > Math.abs(dx)) {
            if (dy > 0) {
              p.y += overlap;
              if (p.vy < 0) p.vy = 0;
            } else {
              p.y -= overlap;
              p.vy = 0;
              p.isGrounded = true;
              p.jumps = 0; // reset double jump counter
              
              // RECHARGE TITANFALL FUEL EXPONENT ON GROUND
              p.wallRunFuelAmt = Math.min(100, p.wallRunFuelAmt + 3);
              startTransition(() => {
                setWallRunFuel(Math.round(p.wallRunFuelAmt));
                setWallRunTimeout(false);
              });
            }
          } else {
            if (dx > 0) {
              p.x += overlap;
              p.vx = 0;
              if (w.type === 'wallrun') leftWallOverlap = true;
            } else {
              p.x -= overlap;
              p.vx = 0;
              if (w.type === 'wallrun') rightWallOverlap = true;
            }
          }
        }
      });

      // 4. WALL RUNNING STATE MACHINE WITH LIFT/FUEL DURATION CHECKS
      if (!p.isGrounded && (leftWallOverlap || rightWallOverlap) && p.wallRunFuelAmt > 0 && !wallRunTimeout) {
        if (!p.isWallRunning) {
          p.isWallRunning = true;
          p.wallSide = leftWallOverlap ? 'left' : 'right';
          p.vy = -1.2; // vertical initial stick force
          p.jumps = 0;
        }
      } else {
        p.isWallRunning = false;
      }

      // Canvas boundary safety clamping
      if (p.x - p.radius < 0) { p.x = p.radius; p.vx = 0; }
      if (p.x + p.radius > 800) { p.x = 800 - p.radius; p.vx = 0; }
      if (p.y - p.radius < 0) { p.y = p.radius; p.vy = 0; }
      if (p.y + p.radius > 450) {
        // Respawn coordinates if fallen complete hazard (minor health damage representation)
        p.x = 150;
        p.y = 200;
        p.vx = 0;
        p.vy = 0;
        p.health = Math.max(30, p.health - 15); // land crash damages slightly
      }

      // Yield values to visual HUD states
      startTransition(() => {
        setPlayerHealth(p.health);
        setSpeed(parseFloat(Math.sqrt(p.vx * p.vx + p.vy * p.vy).toFixed(1)));
        setJumpCount(p.jumps);
        if (p.isWallRunning) setMovementState('Wall Running');
        else if (p.isSliding) setMovementState('Sliding');
        else if (p.jumps === 2) setMovementState('Double Jumping');
        else if (!p.isGrounded) setMovementState('Jumping');
        else if (Math.abs(p.vx) > 0.1) setMovementState('Running');
        else setMovementState('Idle');
      });

      // 5. PROJECTILES UPDATES
      bullets.current.forEach((b, idx) => {
        b.x += b.vx;
        b.y += b.vy;
        b.life--;

        // Collision check bullets against target dummies
        targets.current.forEach((t) => {
          const tdx = b.x - t.x;
          const tdy = b.y - t.y;
          const dist = Math.sqrt(tdx * tdx + tdy * tdy);
          if (dist < t.radius) {
            bullets.current.splice(idx, 1);
            t.health = Math.max(0, t.health - activeWeapon.damage);
            t.pulse = 10;
            createTargetImpactParticles(t.x, t.y);

            if (t.health <= 0) {
              // Destroy reward and teleport target somewhere else in open space (Keep closer)
              onEarnCash(100);
              t.health = t.maxHealth;

              for (let k = 0; k < 25; k++) {
                particles.current.push({
                  x: t.x,
                  y: t.y,
                  vx: (Math.random() - 0.5) * 12,
                  vy: (Math.random() - 0.5) * 12,
                  color: '#ef4444',
                  alpha: 1,
                  life: 40 + Math.random() * 20,
                });
              }
              
              // Set closer origins (x: 120 to 440, close to starting region 150)
              const nextOriginX = 130 + Math.random() * 310;
              const nextOriginY = 80 + Math.random() * 210;
              t.initialX = nextOriginX;
              t.initialY = nextOriginY;
              t.x = nextOriginX;
              t.y = nextOriginY;
            }
          }
        });
      });

      // Filter dead projectiles
      bullets.current = bullets.current.filter((b) => b.life > 0);

      // 5.5 UPDATE ENEMY TARGET DUMMIES POSITION (Closer and Move)
      targets.current.forEach((t) => {
        // Decrease pulse
        if (t.pulse > 0) t.pulse -= 0.5;

        // Ensure movement origins are initialized
        if (t.initialX === undefined) t.initialX = t.x;
        if (t.initialY === undefined) t.initialY = t.y;

        if (!t.moveType) {
          const types: ('horizontal' | 'vertical' | 'hover')[] = ['horizontal', 'vertical', 'hover'];
          t.moveType = types[parseInt(t.id) % types.length] || 'horizontal';
          t.range = 38 + (parseInt(t.id) * 10) % 40;
          t.speed = 0.0016 + (parseInt(t.id) * 0.0007) % 0.0028;
        }

        // Apply sinusoidal pacing and Lissajous orbit trajectories
        const timer = Date.now() * t.speed;
        if (t.moveType === 'horizontal') {
          t.x = t.initialX + Math.sin(timer) * t.range;
        } else if (t.moveType === 'vertical') {
          t.y = t.initialY + Math.cos(timer) * t.range;
        } else {
          // Beautiful continuous orbital hover
          t.x = t.initialX + Math.sin(timer) * t.range;
          t.y = t.initialY + Math.cos(timer * 0.74) * (t.range * 0.6);
        }
      });

      // 6. ENEMY TARGET DUMMIES SHOOT BACK (Exactly 1 shot per second per dummy)
      const now = Date.now();
      targets.current.forEach((t) => {
        if (!t.lastShot) t.lastShot = 0;
        if (now - t.lastShot >= 1000) {
          t.lastShot = now;
          // Spawn bullet directed at player's position (p.x, p.y)
          const angle = Math.atan2(p.y - t.y, p.x - t.x);
          // Add organic spread
          const spread = (Math.random() - 0.5) * 0.12;
          const finalAngle = angle + spread;
          const bulletSpeed = 4.2;
          enemyBullets.current.push({
            x: t.x,
            y: t.y,
            vx: Math.cos(finalAngle) * bulletSpeed,
            vy: Math.sin(finalAngle) * bulletSpeed,
            life: 140,
          });
          
          // Small fire spark on dummy
          for (let k = 0; k < 3; k++) {
            particles.current.push({
              x: t.x + Math.cos(finalAngle) * t.radius,
              y: t.y + Math.sin(finalAngle) * t.radius,
              vx: Math.cos(finalAngle) * 3 + (Math.random() - 0.5) * 2,
              vy: Math.sin(finalAngle) * 3 + (Math.random() - 0.5) * 2,
              color: '#f59e0b',
              alpha: 1,
              life: 10 + Math.random() * 5,
            });
          }
        }
      });

      // 7. ENEMY BULLETS UPDATES & COLLISION DETECTION
      enemyBullets.current.forEach((eb, idx) => {
        eb.x += eb.vx;
        eb.y += eb.vy;
        eb.life--;

        // Collision check against player circle
        const dx = eb.x - p.x;
        const dy = eb.y - p.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < p.radius) {
          // Remove hostile bullet
          enemyBullets.current.splice(idx, 1);
          p.health = Math.max(0, p.health - 10);
          if (p.health <= 0) {
            // Player died - trigger explosive respawn
            p.x = 150;
            p.y = 200;
            p.vx = 0;
            p.vy = 0;
            // Respawn particles
            for (let i = 0; i < 40; i++) {
              particles.current.push({
                x: p.x,
                y: p.y,
                vx: (Math.random() - 0.5) * 14,
                vy: (Math.random() - 0.5) * 14,
                color: '#ef4444',
                alpha: 1,
                life: 40 + Math.random() * 20,
              });
            }
            // Cash penalty on death
            onEarnCash(-200);
            p.health = 100; // restore health
          }

          // Screen/camera shake shock
          cameraPunch.current.vy += (Math.random() - 0.5) * 16;
          cameraPunch.current.vx += (Math.random() - 0.5) * 16;

          // Hurt impact blood splatter particles
          for (let k = 0; k < 10; k++) {
            particles.current.push({
              x: p.x,
              y: p.y,
              vx: (Math.random() - 0.5) * 8,
              vy: (Math.random() - 0.5) * 8,
              color: '#f43f5e',
              alpha: 1,
              life: 16 + Math.random() * 12,
            });
          }
        }
      });

      // Filter dead enemy projectiles
      enemyBullets.current = enemyBullets.current.filter((eb) => eb.life > 0);

      // 8. VALVE SOURCE STYLE CAMERA SPRING PUNCH DECAY
      // d^2x/dt^2 = -k*x - c*v
      const kCoeff = 160.0; // Stiffness
      const cCoeff = 24.0;  // Damping
      const dtCoeff = 0.016; // Approx 60fps frame duration

      const accelX = -kCoeff * cameraPunch.current.x - cCoeff * cameraPunch.current.vx;
      const accelY = -kCoeff * cameraPunch.current.y - cCoeff * cameraPunch.current.vy;

      cameraPunch.current.vx += accelX * dtCoeff;
      cameraPunch.current.vy += accelY * dtCoeff;

      cameraPunch.current.x += cameraPunch.current.vx * dtCoeff;
      cameraPunch.current.y += cameraPunch.current.vy * dtCoeff;

      // Render trail particles
      particles.current.forEach((pt, idx) => {
        pt.x += pt.vx;
        pt.y += pt.vy;
        pt.alpha = pt.life / 40;
        pt.life--;
        if (pt.life <= 0) {
          particles.current.splice(idx, 1);
        }
      });
    };

    const render = () => {
      ctx.clearRect(0, 0, 800, 450);
      ctx.save();
      ctx.translate(cameraPunch.current.x, cameraPunch.current.y);

      // Draw background grid alignment lines
      ctx.strokeStyle = '#0f0f0f';
      ctx.lineWidth = 1;
      for (let i = 0; i < 800; i += 40) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, 450);
        ctx.stroke();
      }
      for (let j = 0; j < 450; j += 40) {
        ctx.beginPath();
        ctx.moveTo(0, j);
        ctx.lineTo(800, j);
        ctx.stroke();
      }

      // Draw level static geometries
      walls.current.forEach((w) => {
        ctx.fillStyle = w.color;
        
        ctx.beginPath();
        ctx.rect(w.x, w.y, w.w, w.h);
        ctx.fill();

        if (w.type === 'wallrun') {
          // Draw a glowing grid pattern representable of runnable surface
          ctx.strokeStyle = 'rgba(239, 68, 68, 0.4)';
          ctx.lineWidth = 2;
          ctx.strokeRect(w.x, w.y, w.w, w.h);
          
          ctx.fillStyle = 'rgba(239, 68, 68, 0.15)';
          ctx.fillRect(w.x, w.y, w.w, w.h);
        }
      });

      // Draw targets
      targets.current.forEach((t) => {
        ctx.save();
        ctx.beginPath();
        ctx.arc(t.x, t.y, t.radius + (t.pulse > 0 ? t.pulse * 0.45 : 0), 0, Math.PI * 2);
        ctx.fillStyle = '#0f0f0f';
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.fill();

        // Inner rings
        ctx.beginPath();
        ctx.arc(t.x, t.y, t.radius * 0.6, 0, Math.PI * 2);
        ctx.fillStyle = '#ef4444';
        ctx.fill();

        ctx.beginPath();
        ctx.arc(t.x, t.y, t.radius * 0.2, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();

        // Target Health text
        ctx.fillStyle = '#9ca3af';
        ctx.font = 'bold 9px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`${t.health} HP`, t.x, t.y - 18);

        ctx.restore();
        if (t.pulse > 0) t.pulse--;
      });

      // Draw active player circle with styling
      const p = player.current;
      ctx.save();

      // Draw double jump spark halo underneath
      if (jumpCount === 2) {
        ctx.shadowColor = '#ef4444';
        ctx.shadowBlur = 10;
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.5)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius + 4, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.translate(p.x, p.y);
      ctx.beginPath();
      ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
      ctx.fillStyle = p.isSliding ? '#ff4b2b' : p.isWallRunning ? '#ff4b2b' : '#ffffff';
      ctx.fill();

      // Aim directional gun line nozzle
      ctx.beginPath();
      ctx.arc(0, 0, p.radius * 0.6, 0, Math.PI * 2);
      ctx.fillStyle = '#050505';
      ctx.fill();

      // If Laser sight is active, draw a thin neon laser line pointing to maximum cursor positioning
      if (hasLaser) {
        ctx.shadowColor = '#ef4444';
        ctx.shadowBlur = 4;
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.85)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(120, 0); // pointing straight
        ctx.stroke();
      }

      ctx.restore();
      ctx.shadowBlur = 0;

      // Draw Bullets pellets
      ctx.fillStyle = '#ef4444';
      bullets.current.forEach((b) => {
        ctx.beginPath();
        ctx.arc(b.x, b.y, 2.5, 0, Math.PI * 2);
        ctx.fill();
      });

      // Draw Glowing Hostile Enemy Bullets
      ctx.fillStyle = '#f59e0b';
      enemyBullets.current.forEach((eb) => {
        ctx.save();
        ctx.beginPath();
        ctx.arc(eb.x, eb.y, 3.5, 0, Math.PI * 2);
        ctx.shadowColor = '#f59e0b';
        ctx.shadowBlur = 6;
        ctx.fill();
        ctx.restore();
      });

      // Draw trail particles
      particles.current.forEach((pt) => {
        ctx.save();
        ctx.globalAlpha = pt.alpha;
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 1.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      // DRAW VISUAL AIM DOWN SIGHTS (ADS) OVERLAY ON THE CANVAS
      if (isADS) {
        ctx.save();
        
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.28)';
        ctx.lineWidth = 1.5;

        // Circular Scope Sight centering on player position
        ctx.beginPath();
        ctx.arc(p.x, p.y, 90, 0, Math.PI * 2);
        ctx.stroke();

        // Crosshair ticks in the scope
        ctx.beginPath();
        ctx.moveTo(p.x - 120, p.y);
        ctx.lineTo(p.x - 30, p.y);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(p.x + 30, p.y);
        ctx.lineTo(p.x + 120, p.y);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(p.x, p.y - 120);
        ctx.lineTo(p.x, p.y - 30);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(p.x, p.y + 30);
        ctx.lineTo(p.x, p.y + 120);
        ctx.stroke();

        // Holographic sight center target reticle if holo optic is active!
        if (hasHoloOptic) {
          ctx.strokeStyle = '#ef4444';
          ctx.beginPath();
          ctx.arc(p.x, p.y, 15, 0, Math.PI * 2);
          ctx.stroke();
          
          ctx.fillStyle = '#ef4444';
          ctx.beginPath();
          ctx.arc(p.x, p.y, 2, 0, Math.PI * 2);
          ctx.fill();
        }

        // Vignette borders indicating zoom state focus
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.1)';
        ctx.lineWidth = 14;
        ctx.strokeRect(0, 0, 800, 450);

        // Letterbox focus text
        ctx.fillStyle = 'rgba(239, 68, 68, 0.6)';
        ctx.font = '8px monospace';
        ctx.textAlign = 'left';
        ctx.fillText('[ ADS ENGAGED: TARGET ACQUISITION ACTIVE ]', 15, 25);

        ctx.restore();
      }
      ctx.restore(); // Restore outer layer for cameraPunch translation
    };

    gameLoop();

    return () => {
      cancelAnimationFrame(animationFrameId);
    };
  }, [activeWeapon, onEarnCash, isADS, hasLaser, hasExtendedMag, hasHoloOptic, stimTimer, wallRunTimeout]);

  // Handle firing with S-curve CS2 trajectory offset and ADS dampeners
  const handleWeaponFire = (e: React.MouseEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas || reloading || ammoCount <= 0) return;

    const p = player.current;
    const now = Date.now();

    // Fire rate checkout check
    if (now - p.lastFired < activeWeapon.fireRate) return;

    const rect = canvas.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    // Calculate aiming vectors direction
    const dx = mouseX - p.x;
    const dy = mouseY - p.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    let vx = (dx / distance) * 12;
    let vy = (dy / distance) * 12;

    // CS2 static spray pattern offsets
    const sprayIdx = p.sprayIndex % activeWeapon.sprayPattern.length;
    const offset = activeWeapon.sprayPattern[sprayIdx];

    // INJECT ATTACHMENT BENEFIT SCALERS & ADS TIGHTENING!
    let accuracyScale = 1.0;
    if (isADS) {
      accuracyScale *= 0.40; // ADS tightens bullet spread by 60%!
    }
    if (hasLaser) {
      accuracyScale *= 0.85; // Laser decreases spread by 15%
    }
    if (hasHoloOptic && isADS) {
      accuracyScale *= 0.80; // Extra alignment dampener
    }

    // Rotational deflection coordinate calculation in radians
    const angleOffset = (offset.x * (Math.PI / 180)) * 0.35 * accuracyScale;
    const verticalOffset = offset.y * 0.45 * accuracyScale;

    const originalVx = vx;
    vx = vx * Math.cos(angleOffset) - vy * Math.sin(angleOffset);
    vy = originalVx * Math.sin(angleOffset) + vy * Math.cos(angleOffset) - verticalOffset;

    // Expend bullets
    setAmmoCount((prev) => prev - 1);

    bullets.current.push({
      x: p.x,
      y: p.y,
      vx,
      vy,
      life: 100,
    });

    // Apply Valve Source style mass-spring camera force punch!
    const kickForce = activeWeapon.recoilKick * (hasSilencer ? 0.75 : 1.0);
    cameraPunch.current.vy -= kickForce * (4.5 + Math.random() * 2.5);
    cameraPunch.current.vx += (Math.random() - 0.5) * kickForce * 5.0;

    p.lastFired = now;
    p.sprayIndex++;

    // Spurt spark particles (silencer lowers muzzle flash)
    const sparkleCount = hasSilencer ? 2 : 5;
    for (let k = 0; k < sparkleCount; k++) {
      particles.current.push({
        x: p.x + (dx / distance) * p.radius,
        y: p.y + (dy / distance) * p.radius,
        vx: (dx / distance) * 5 + (Math.random() - 0.5) * 4,
        vy: (dy / distance) * 5 + (Math.random() - 0.5) * 4,
        color: '#fbbf24',
        alpha: 1,
        life: 12 + Math.random() * 8,
      });
    }

    // Spray counter recovery steps
    setTimeout(() => {
      if (Date.now() - p.lastFired > activeWeapon.fireRate * 1.8) {
        p.sprayIndex = 0;
      }
    }, activeWeapon.fireRate * 2);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 w-full" id="sandbox-playground">
      
      {/* LEFT COLUMN: ACTIVE USER/ROBLOX STATS HUD OVERLAYS */}
      <div className="lg:col-span-1 flex flex-col gap-4">
        
        {/* Core Roblox Style Player HUD Details */}
        <div className="bg-[#0b0b0b] border border-neutral-800 rounded p-4 flex flex-col gap-4 font-mono">
          <div className="flex justify-between items-center border-b border-neutral-900 pb-2">
            <span className="text-[10px] text-neutral-500 font-bold tracking-wider">ROBLOX CORE PLAYER GUI</span>
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          </div>

          {/* Currency Score Board mock */}
          <div className="flex justify-between items-center bg-[#050505] border border-neutral-850 p-2.5 rounded">
            <div className="flex items-center gap-2">
              <Coins className="h-4 w-4 text-emerald-400" />
              <span className="text-[10px] text-neutral-400 font-bold tracking-wider">LEADERSTAT CASH</span>
            </div>
            <span className="text-white font-bold text-sm">${cash.toLocaleString()}</span>
          </div>

          {/* Health Bar (Roblox style layout) */}
          <div className="flex flex-col gap-1.5 bg-[#050505] border border-neutral-850 p-3 rounded">
            <div className="flex justify-between items-center text-[10px] font-bold text-neutral-400">
              <span className="flex items-center gap-1.5"><Heart className="h-3.5 w-3.5 text-brand-red fill-brand-red animate-pulse" /> PLAYER HEALTH</span>
              <span className="text-white font-mono">{playerHealth} / 100 HP</span>
            </div>
            {/* The actual progress bar */}
            <div className="w-full h-2.5 bg-neutral-950 rounded overflow-hidden border border-neutral-900">
              <div
                className="bg-emerald-500 h-full rounded transition-all duration-300"
                style={{ width: `${playerHealth}%` }}
              />
            </div>
          </div>

          {/* Movement Speed & Double Jump Indicators */}
          <div className="grid grid-cols-2 gap-2 text-center text-[10px]">
            <div className="bg-[#050505] p-2 rounded border border-neutral-850 flex flex-col gap-0.5">
              <span className="text-neutral-500 uppercase font-bold text-[8px] tracking-wide">SPEED VELOCITY</span>
              <span className="text-white font-bold text-xs">{speed} studs/s</span>
            </div>
            <div className="bg-[#050505] p-2 rounded border border-neutral-850 flex flex-col gap-0.5">
              <span className="text-neutral-500 uppercase font-bold text-[8px] tracking-wide">MID-AIR JUMPS</span>
              <span className="text-brand-red font-bold text-xs">{jumpCount}/2</span>
            </div>
          </div>

          {/* Lift Fuel Energy Meter (Titanfall Wall Run Limits) */}
          <div className="flex flex-col gap-1.5 bg-[#050505] border border-neutral-850 p-3 rounded text-[10px]">
            <div className="flex justify-between items-center font-bold text-neutral-400">
              <span className="flex items-center gap-1"><Zap className="h-3.5 w-3.5 text-yellow-500" /> WALL RUN BURST FUEL</span>
              <span className="text-yellow-400">{wallRunFuel}%</span>
            </div>
            <div className="w-full h-1.5 bg-neutral-950 rounded overflow-hidden">
              <div
                className={`h-full rounded ${wallRunTimeout ? 'bg-red-600 animate-pulse' : 'bg-yellow-500'}`}
                style={{ width: `${wallRunFuel}%` }}
              />
            </div>
            {wallRunTimeout && (
              <span className="text-red-500 font-bold block text-[8px] uppercase animate-pulse leading-none mt-1">
                !! PRESSURE EXHAUSTED - TOUCH FLOOR !!
              </span>
            )}
          </div>
        </div>

        {/* ACTIVE ATTACHMENTS HUD PANEL */}
        <div className="bg-[#0b0b0b] border border-neutral-800 rounded p-4 flex flex-col gap-3 font-mono">
          <span className="text-[10px] text-neutral-400 font-bold tracking-wider uppercase flex items-center gap-1.5">
            <Layers className="h-3.5 w-3.5 text-brand-red" /> ENGAGED GUNSMITH ATTACHMENTS
          </span>

          <div className="flex flex-col gap-1.5 font-sans">
            <div className={`p-1.5 rounded text-[10px] border flex justify-between items-center ${hasLaser ? 'bg-brand-red/10 border-brand-red/35 text-white' : 'bg-neutral-950/40 border-neutral-900 text-neutral-600'}`}>
              <span className="font-bold font-mono">1. RED LASER SIGHT:</span>
              <span className="font-mono text-[9px] font-bold">{hasLaser ? 'ACTIVE' : 'OFF'}</span>
            </div>

            <div className={`p-1.5 rounded text-[10px] border flex justify-between items-center ${hasSilencer ? 'bg-brand-red/10 border-brand-red/35 text-white' : 'bg-neutral-950/40 border-neutral-900 text-neutral-600'}`}>
              <span className="font-bold font-mono">2. SUPPRESSOR GAS:</span>
              <span className="font-mono text-[9px] font-bold">{hasSilencer ? 'ACTIVE' : 'OFF'}</span>
            </div>

            <div className={`p-1.5 rounded text-[10px] border flex justify-between items-center ${hasExtendedMag ? 'bg-brand-red/10 border-brand-red/35 text-white' : 'bg-neutral-950/40 border-neutral-900 text-neutral-600'}`}>
              <span className="font-bold font-mono">3. DRUM MAG CYLINDER:</span>
              <span className="font-mono text-[9px] font-bold">{hasExtendedMag ? 'ACTIVE (+10)' : 'OFF'}</span>
            </div>

            <div className={`p-1.5 rounded text-[10px] border flex justify-between items-center ${hasHoloOptic ? 'bg-brand-red/10 border-brand-red/35 text-white' : 'bg-neutral-950/40 border-neutral-900 text-neutral-600'}`}>
              <span className="font-bold font-mono">4. HOLO RETICLE LENS:</span>
              <span className="font-mono text-[9px] font-bold">{hasHoloOptic ? 'ACTIVE' : 'OFF'}</span>
            </div>
          </div>
        </div>
      </div>

      {/* CENTER AND RIGHT COLUMN: INTERACTIVE CANVAS SIMULATOR */}
      <div className="lg:col-span-3 flex flex-col gap-4">
        
        {/* Sandbox Gunplay and State dashboard */}
        <div className="flex flex-wrap items-center justify-between gap-4 bg-[#0b0b0b] border border-neutral-800 rounded p-4 shadow-sm">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <Zap className="h-5 w-5 text-brand-red" />
              <div className="flex flex-col">
                <span className="text-[9px] text-neutral-500 font-mono tracking-wider uppercase">MOVEMENT STATUS</span>
                <span className="text-xs font-bold text-white font-mono">{movementState}</span>
              </div>
            </div>

            <div className="flex flex-col border-l border-neutral-800 pl-4">
              <span className="text-[9px] text-neutral-500 font-mono tracking-wider uppercase">ACTIVE WEAPON</span>
              <span className="text-xs font-bold text-brand-red font-mono">
                {activeWeapon.name.toUpperCase()} <span className="text-white text-[10px]">({ammoCount} / {maxCapacity})</span>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            
            {/* ADS AIM TOGGLE BUTTON */}
            <button
              onClick={() => setIsADS((prev) => !prev)}
              className={`px-3 py-1.5 font-mono text-[10px] font-bold tracking-widest border rounded transition-all cursor-pointer ${
                isADS
                  ? 'bg-brand-red hover:bg-[#e03d20] border-brand-red text-white'
                  : 'bg-neutral-950 hover:bg-neutral-900 text-neutral-300 border-neutral-850'
              }`}
            >
              ADS WORKFLOW: {isADS ? 'ON' : 'OFF (Q)'}
            </button>

            <button
              onClick={triggerReload}
              disabled={reloading}
              id="reload-btn"
              className="flex items-center gap-1.5 px-3 py-1.5 bg-neutral-950 hover:bg-neutral-900 border border-neutral-800 text-neutral-200 disabled:opacity-50 text-[10px] font-mono rounded tracking-widest cursor-pointer transition-all"
            >
              <RotateCcw className={`h-3 w-3 ${reloading ? 'animate-spin' : ''}`} />
              {reloading ? 'RELOADING' : 'RELOAD [R]'}
            </button>
          </div>
        </div>

        {/* Live Canvas stage wrapper */}
        <div
          ref={containerRef}
          className="relative bg-[#070707] border border-neutral-800 rounded overflow-hidden shadow-sm w-full"
          style={{ height: '430px' }}
        >
          <canvas
            ref={canvasRef}
            width={800}
            height={430}
            onMouseDown={handleWeaponFire}
            className="block cursor-crosshair w-full h-full"
          />

          {/* Floating Instructions HUD Overlay - Compact & Stylish */}
          <div className="absolute top-4 left-4 flex flex-col gap-1 bg-[#050505]/95 border border-neutral-800 rounded p-3.5 backdrop-blur-md pointer-events-none max-w-sm font-mono shadow-xl text-[9px]">
            <div className="flex items-center gap-1 text-brand-red text-[10px] font-bold uppercase tracking-wider mb-1">
              <Sparkles className="h-3.5 w-3.5" /> MOVEMENT & COMBAT HOTKEYS
            </div>
            <p className="text-neutral-300">• <span className="text-white font-bold">A / D</span>: CS2 Friction & Acceleration</p>
            <p className="text-neutral-300">• <span className="text-white font-bold">SPACE</span>: Tap in air to <span className="text-brand-red font-bold">Double Jump</span></p>
            <p className="text-neutral-300">• <span className="text-white font-bold">L-CTRL / C</span>: Press to <span className="text-brand-red font-bold">Slide Boost</span></p>
            <p className="text-neutral-300">• Jump on <span className="text-brand-red font-bold">Glowing Red Walls</span> for a <span className="text-brand-red font-bold">Wall Run</span> (Ltd Duration!)</p>
            <p className="text-neutral-300">• <span className="text-white font-bold">KEY Q</span>: Toggle <span className="text-brand-red font-bold">ADS</span> (Increases accuracy by 60%, -50% speed)</p>
            <p className="text-neutral-300">• <span className="text-white font-bold">KEYS 1, 2, 3, 4</span>: Switch Weapons (Hotbar below)</p>
          </div>

          {/* COOLDOWN / ACTIVE ABILITY KEYBIND CHIP OVERLAYS */}
          <div className="absolute top-4 right-4 flex flex-col gap-2 font-mono pointer-events-none">
            
            {/* Adrenaline stim core indicator */}
            <div className={`p-2 rounded border text-[9px] flex flex-col gap-0.5 ${abilities.find(ab => ab.id === 'speed_stim' && ab.equipped && ab.unlocked) ? 'bg-[#050505] border-neutral-850' : 'opacity-40 bg-[#050505] border-neutral-900 text-neutral-600'}`}>
              <div className="flex justify-between gap-6 items-center">
                <span className="font-bold flex items-center gap-1"><Zap className="h-3 w-3 text-yellow-500" /> STIM POWER [KEY E]</span>
                <span className="text-neutral-500">{stimCooldown > 0 ? `${stimCooldown}s` : 'READY'}</span>
              </div>
              {stimTimer > 0 && (
                <span className="text-yellow-400 font-bold uppercase text-[7px] animate-pulse">STIMULANT OVERDRIVE INDUCED ({Math.ceil(stimTimer / 15)}s)</span>
              )}
            </div>

            {/* Nano Core Heal indicator */}
            <div className={`p-2 rounded border text-[9px] flex justify-between gap-6 items-center ${abilities.find(ab => ab.id === 'nano_heal' && ab.equipped && ab.unlocked) ? 'bg-[#050505] border-neutral-850' : 'opacity-40 bg-[#050505] border-neutral-900 text-neutral-600'}`}>
              <span className="font-bold flex items-center gap-1"><Heart className="h-3 w-3 text-emerald-400" /> NANO REPAIR [KEY F]</span>
              <span className="text-neutral-500">{nanoHealCooldown > 0 ? `${nanoHealCooldown}s` : 'READY'}</span>
            </div>
          </div>

          {/* Firing Target alarm */}
          <div className="absolute bottom-4 right-4 flex items-center gap-2 bg-neutral-950/90 border border-neutral-850 rounded py-2 px-3 pointer-events-none font-mono">
            <Crosshair className="h-4 w-4 text-brand-red animate-pulse" />
            <div className="flex flex-col">
              <span className="text-[9px] text-neutral-500 tracking-wider uppercase">BOUNTY REWARD</span>
              <span className="text-[10px] text-white">Dummy hits earn <span className="text-emerald-400 font-bold font-mono">+$100</span></span>
            </div>
          </div>
        </div>

        {/* WEAPONS HOTBAR INVENTORY - BASIC SWITCHING IN GAME */}
        <div className="bg-[#0b0b0b] border border-neutral-800 rounded p-4 font-mono">
          <span className="text-[9px] text-neutral-500 font-bold tracking-wider uppercase mb-2 block">QUICK-SELECT ARSENAL SLOT INVENTORY [1, 2, 3, 4]</span>
          
          <div className="grid grid-cols-4 gap-3">
            {weapons.map((w, idx) => {
              const isSelected = w.id === activeWeapon.id;
              const isUnlocked = w.unlocked;

              return (
                <button
                  key={w.id}
                  onClick={() => isUnlocked && onEquipWeapon(w.id)}
                  className={`p-2.5 rounded border text-left transition-all relative truncate cursor-pointer ${
                    isSelected
                      ? 'bg-neutral-950 border-brand-red text-white font-bold shadow'
                      : isUnlocked
                      ? 'bg-[#050505] border-neutral-850 text-neutral-400 hover:border-neutral-700 hover:text-white'
                      : 'bg-neutral-950/30 border-neutral-950 text-neutral-700 opacity-50 cursor-not-allowed'
                  }`}
                >
                  <span className="absolute top-1 right-2 text-[8px] font-bold text-neutral-600 font-mono">SLOT {idx + 1}</span>
                  <div className="text-[11px] uppercase tracking-wide truncate pr-8 font-sans">{w.name}</div>
                  <div className="text-[8px] mt-0.5 text-neutral-500 flex justify-between uppercase">
                    <span>{isUnlocked ? 'UNLOCKED' : 'LOCKED'}</span>
                    <span>{w.damage} HP</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

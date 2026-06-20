export interface Weapon {
  id: string;
  name: string;
  cost: number;
  damage: number;
  fireRate: number; // in ms between shots
  capacity: number;
  category: 'rifle' | 'smg' | 'pistol' | 'heavy';
  description: string;
  sprayPattern: { x: number; y: number }[]; // Coordinates of spray offset for each shot
  recoilKick: number; // visual camera push
  unlocked: boolean;
  equipped: boolean;
  accuracy: number; // 0 to 1
}

export interface Attachment {
  id: string;
  name: string;
  category: 'laser' | 'silencer' | 'mag' | 'optic';
  cost: number;
  statBonus: string;
  description: string;
  unlocked: boolean;
  equipped: boolean;
  benefits: {
    accuracyBonus?: number;
    recoilReduction?: number;
    capacityBonus?: number;
    fireRateBonus?: number;
  };
}

export interface Ability {
  id: string;
  name: string;
  cost: number;
  description: string;
  cooldown: number; // in seconds
  unlocked: boolean;
  equipped: boolean;
  activeUntil?: number; // timestamp
}

export interface PlayerStats {
  cash: number;
  bestStreak: number;
  totalShots: number;
  targetsHit: number;
  wallRunTime: number;
}

export interface RobloxScript {
  title: string;
  filename: string;
  location: string;
  language: string;
  description: string;
  code: string;
}


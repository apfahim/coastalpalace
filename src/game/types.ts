export type Vector2 = { x: number; y: number };

export type WeaponType = 'trident' | 'sword' | 'arrow';

export interface Entity {
  id: string;
  position: Vector2;
  velocity: Vector2;
  width: number;
  height: number;
  color: string;
  active: boolean;
}

export type PowerUpType = 'rapidFire' | 'shield' | 'damageBoost';

export interface PowerUp extends Entity {
  type: PowerUpType;
  duration: number; // How long the effect lasts after pickup (in frames)
}

export interface Player extends Entity {
  hp: number;
  maxHp: number;
  weapon: WeaponType;
  facingRight: boolean;
  attackCooldown: number;
  invincibilityTimer: number;
  activePowerUps: {
    [key in PowerUpType]?: number; // Remaining duration in frames
  };
}

export interface Enemy extends Entity {
  type: 'jellyfish' | 'octopus' | 'shark' | 'godzilla' | 'leviathan' | 'seaSerpent' | 'dragon' | 'whale';
  hp: number;
  maxHp: number;
  damage: number;
  scoreValue: number;
  speedMultiplier: number;
  canShoot: boolean;
}

export interface Projectile extends Entity {
  type: WeaponType | 'hex';
  damage: number;
  duration: number; // For sword slash or arrow lifetime
  owner: 'player' | 'enemy';
}

export interface Particle extends Entity {
  life: number;
  maxLife: number;
  isBubble?: boolean;
}

export interface Plant {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
  swayOffset: number;
  type: 'kelp' | 'coral' | 'sponge' | 'brainCoral' | 'tubeSponge';
}

export type GameStatus = 'start' | 'playing' | 'gameover' | 'victory';

export interface PuzzleOrb {
  id: string;
  x: number;
  y: number;
  active: boolean;
  color: string;
}

export interface Platform {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  type: 'rock' | 'ruin' | 'spike' | 'steel' | 'coralWall';
  lethal?: boolean;
}

export interface GameState {
  status: GameStatus;
  player: Player;
  enemies: Enemy[];
  projectiles: Projectile[];
  particles: Particle[];
  plants: Plant[];
  puzzleOrbs: PuzzleOrb[];
  platforms: Platform[];
  powerUps: PowerUp[];
  gateOpen: boolean;
  score: number;
  distance: number; // Vertical progress (depth)
  cameraY: number;
  waveTimer: number;
  superHexTimer: number;
}

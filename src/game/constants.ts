export const CANVAS_WIDTH = 800;
export const CANVAS_HEIGHT = 600;
export const TARGET_DEPTH = 5000; // Meters to reach the castle (Vertical Depth)

export const PLAYER_SPEED = 5;
export const PLAYER_SIZE = 40;
export const PLAYER_MAX_HP = 100;

export const WEAPONS = {
  trident: {
    damage: 100, // High damage
    cooldown: 30, // Frames
    speed: 15,
    color: '#FFD700', // Gold
    size: 10,
    duration: 60,
  },
  sword: {
    damage: 150, // Very high damage
    cooldown: 20,
    speed: 0, // Melee Arc
    color: '#FFD700', // Gold
    size: 70, // Range
    duration: 15, // Frames active
    hexEffect: true, // Sword now triggers hex technique
  },
  arrow: {
    damage: 20,
    cooldown: 10,
    speed: 25,
    color: '#FFD700', // Gold
    size: 6,
    duration: 120,
    hexEffect: true, // Slows enemies
  },
};

export const ENEMIES = {
  jellyfish: {
    hp: 30,
    speed: 1.5,
    damage: 10,
    color: '#FF69B4',
    size: 40,
    score: 100,
    spawnChance: 0.3, // Reduced
    canShoot: false,
  },
  octopus: {
    hp: 60,
    speed: 2,
    damage: 15,
    color: '#800080',
    size: 50,
    score: 200,
    spawnChance: 0.2, // Reduced
    canShoot: true, // Hex attack
  },
  shark: {
    hp: 120,
    speed: 5, // Fast charger
    damage: 30,
    color: '#708090', // Slate Gray
    size: 80, // Large
    score: 400,
    spawnChance: 0.1, // Reduced
    canShoot: false,
  },
  whale: { // New giant enemy
    hp: 400,
    speed: 1.2, // Very slow
    damage: 50, // High collision damage
    color: '#00BFFF', // Deep sky blue
    size: 150, // Enormous
    score: 1500,
    spawnChance: 0.05,
    canShoot: false,
  },
  dragon: { // Cyberpunk Neon Dragon
    hp: 250,
    speed: 3.5,
    damage: 40,
    color: '#00FFFF', // Cyan/Magenta vibes
    size: 90,
    score: 800,
    spawnChance: 0.05,
    canShoot: true, // Hex attack
  },
  godzilla: {
    hp: 500,
    speed: 0.8,
    damage: 50,
    color: '#2F4F4F',
    size: 100,
    score: 2000,
    spawnChance: 0.02,
    canShoot: true, // Shoots hex breath
  },
  leviathan: {
    hp: 300,
    speed: 1.5,
    damage: 40,
    color: '#00008B',
    size: 80,
    score: 1000,
    spawnChance: 0.03,
    canShoot: true,
  },
  seaSerpent: {
    hp: 200,
    speed: 4,
    damage: 30,
    color: '#20B2AA',
    size: 60,
    score: 1200,
    spawnChance: 0.02,
    canShoot: false,
  },
};

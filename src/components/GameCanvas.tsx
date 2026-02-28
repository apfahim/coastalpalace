import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowUp, Sword, Crosshair, Heart, Shield, Skull } from 'lucide-react';
import {
  CANVAS_WIDTH,
  CANVAS_HEIGHT,
  PLAYER_SPEED,
  PLAYER_SIZE,
  PLAYER_MAX_HP,
  WEAPONS,
  ENEMIES,
  TARGET_DEPTH,
} from '../game/constants';
import {
  GameState,
  Player,
  Enemy,
  Projectile,
  Particle,
  Plant,
  WeaponType,
  Vector2,
  Entity,
  PowerUp,
  PowerUpType,
} from '../game/types';

const GameCanvas: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [gameState, setGameState] = useState<GameState['status']>('start');
  const [score, setScore] = useState(0);
  const [depth, setDepth] = useState(0);
  const [hp, setHp] = useState(PLAYER_MAX_HP);
  const [currentWeapon, setCurrentWeapon] = useState<WeaponType>('trident');

  // Game Loop Refs (to avoid re-renders)
  const stateRef = useRef<{
    player: Player;
    enemies: Enemy[];
    projectiles: Projectile[];
    particles: Particle[];
    keys: Set<string>;
    mouse: Vector2;
    lastTime: number;
    spawnTimer: number;
    gameStatus: GameState['status'];
    depth: number;
    powerUps: PowerUp[];
  }>({
    player: {
      id: 'player',
      position: { x: CANVAS_WIDTH / 2, y: CANVAS_HEIGHT / 4 },
      velocity: { x: 0, y: 0 },
      width: PLAYER_SIZE,
      height: PLAYER_SIZE,
      color: '#00BFFF',
      active: true,
      hp: PLAYER_MAX_HP,
      maxHp: PLAYER_MAX_HP,
      weapon: 'trident',
      facingRight: true,
      attackCooldown: 0,
      invincibilityTimer: 0,
      activePowerUps: {},
    },
    enemies: [],
    projectiles: [],
    particles: [],
    plants: [],
    puzzleOrbs: [],
    platforms: [],
    powerUps: [],
    gateOpen: false,
    keys: new Set(),
    mouse: { x: 0, y: 0 },
    lastTime: 0,
    spawnTimer: 0,
    gameStatus: 'start',
    distance: 0,
    cameraY: 0,
    superHexTimer: 0,
  });

  // Audio Context Ref
  const audioCtxRef = useRef<AudioContext | null>(null);
  const bgImageRef = useRef<HTMLImageElement | null>(null);

  // Sprite Image Refs
  const spriteRefs = useRef<Record<string, HTMLImageElement | null>>({
    seaGod: null,
    godzilla: null,
    leviathan: null,
    shark: null,
    whale: null,
    dragon: null,
    octopus: null,
  });

  useEffect(() => {
    audioCtxRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();

    // Load background image
    const img = new Image();
    img.src = './assets/bg.png';
    img.onload = () => {
      bgImageRef.current = img;
    };

    // Load sprite images
    const spriteMap: Record<string, string> = {
      seaGod: './assets/sea_god.png',
      godzilla: './assets/godzilla.png',
      leviathan: './assets/leviathan.png',
      shark: './assets/shark.png',
      whale: './assets/whale.png',
      dragon: './assets/dragon.png',
      octopus: './assets/octopus.png',
    };
    Object.entries(spriteMap).forEach(([key, src]) => {
      const sImg = new Image();
      sImg.src = src;
      sImg.onload = () => {
        spriteRefs.current[key] = sImg;
      };
    });

    return () => {
      audioCtxRef.current?.close();
    }
  }, []);

  const playSound = (type: 'hit' | 'shoot' | 'damage' | 'theme', subtype?: string) => {
    const ctx = audioCtxRef.current;
    if (!ctx) return;

    // Resume context if suspended (browser policy)
    if (ctx.state === 'suspended') {
      ctx.resume();
    }

    if (type === 'theme') {
      // Mission Impossible Theme Approximation (5/4 time signature pattern)
      // Notes: G, G, Bb, C, G, G, F, F#
      const notes = [196.00, 196.00, 233.08, 261.63, 196.00, 196.00, 174.61, 185.00];
      const timingOffset = [0, 0.75, 1.5, 1.875, 2.25, 3.0, 3.75, 4.125];
      const baseTime = ctx.currentTime;

      for (let i = 0; i < notes.length; i++) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(notes[i], baseTime + timingOffset[i]);

        gain.gain.setValueAtTime(0, baseTime + timingOffset[i]);
        gain.gain.linearRampToValueAtTime(0.05, baseTime + timingOffset[i] + 0.05); // low volume
        gain.gain.exponentialRampToValueAtTime(0.001, baseTime + timingOffset[i] + 0.3);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(baseTime + timingOffset[i]);
        osc.stop(baseTime + timingOffset[i] + 0.3);
      }
      // Schedule next loop (4.5 seconds pattern loop)
      setTimeout(() => { if (stateRef.current.gameStatus === 'playing') playSound('theme') }, 4500);
      return;
    }

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (type === 'damage') {
      // Low thud / crunch
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(150, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(50, ctx.currentTime + 0.1);
      gain.gain.setValueAtTime(0.5, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.1);
      osc.start();
      osc.stop(ctx.currentTime + 0.1);
    } else if (type === 'hit') {
      // Enemy hit (squish/impact)
      osc.type = 'square';
      osc.frequency.setValueAtTime(200, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(100, ctx.currentTime + 0.1);
      gain.gain.setValueAtTime(0.2, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.1);
      osc.start();
      osc.stop(ctx.currentTime + 0.1);
    } else if (type === 'shoot') {
      // Weapon sounds
      if (subtype === 'trident') {
        // Laser-like zap
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(400, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(100, ctx.currentTime + 0.2);
      } else if (subtype === 'sword') {
        // Swoosh
        osc.type = 'sine';
        osc.frequency.setValueAtTime(300, ctx.currentTime);
        osc.frequency.linearRampToValueAtTime(100, ctx.currentTime + 0.1);
      } else if (subtype === 'arrow') {
        // High pitch ping
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(600, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(800, ctx.currentTime + 0.1);
      }
      gain.gain.setValueAtTime(0.1, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.2);
      osc.start();
      osc.stop(ctx.currentTime + 0.2);
    }
  };

  // Helper Functions
  const checkCollision = (a: Entity, b: Entity) => {
    const dx = a.position.x - b.position.x;
    const dy = a.position.y - b.position.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    return distance < (a.width / 2 + b.width / 2);
  };

  const createParticles = (pos: Vector2, color: string, count: number) => {
    for (let i = 0; i < count; i++) {
      stateRef.current.particles.push({
        id: `part-${Date.now()}-${i}`,
        position: { ...pos },
        velocity: { x: (Math.random() - 0.5) * 5, y: (Math.random() - 0.5) * 5 },
        width: 4,
        height: 4,
        color: color,
        active: true,
        life: 30 + Math.random() * 20,
        maxLife: 50,
      });
    }
  };

  const createExplosion = (pos: Vector2, count: number) => {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 2 + Math.random() * 6;
      const isGold = Math.random() > 0.5;
      stateRef.current.particles.push({
        id: `exp-${Date.now()}-${i}`,
        position: { ...pos },
        velocity: { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed },
        width: 5 + Math.random() * 5,
        height: 5 + Math.random() * 5,
        color: isGold ? '#FFD700' : '#8A2BE2', // Gold or Purple
        active: true,
        life: 40 + Math.random() * 30,
        maxLife: 70,
      });
    }
  };

  const spawnEnemy = () => {
    const distance = stateRef.current.distance;
    let types = Object.keys(ENEMIES) as Enemy['type'][];

    // Sea Serpent Logic: Only spawn after 1500m
    if (distance < 1500) {
      types = types.filter(t => t !== 'seaSerpent');
    } else {
      if (Math.random() < 0.05) {
        types = ['seaSerpent'];
      } else {
        types = types.filter(t => t !== 'seaSerpent');
      }
    }

    // Choose based on spawn chance
    const rand = Math.random();
    let cumulative = 0;
    let selectedType = types[0];
    for (const t of types) {
      cumulative += ENEMIES[t].spawnChance;
      if (rand < cumulative) {
        selectedType = t;
        break;
      }
    }
    const type = selectedType;
    const stats = ENEMIES[type];

    // Spawn below the player (bottom of screen + buffer)
    const y = stateRef.current.cameraY + CANVAS_HEIGHT + 100 + Math.random() * 200;
    // Random X within the tunnel (between 120 and CANVAS_WIDTH - 120)
    const x = 120 + Math.random() * (CANVAS_WIDTH - 240);

    stateRef.current.enemies.push({
      id: `enemy-${Date.now()}`,
      position: { x, y },
      velocity: { x: 0, y: -1 }, // Swim up
      width: stats.size,
      height: stats.size,
      color: stats.color,
      active: true,
      type: type,
      hp: stats.hp,
      maxHp: stats.hp,
      damage: stats.damage,
      scoreValue: stats.score,
      speedMultiplier: 1,
      canShoot: stats.canShoot,
    });
  };

  const attemptAttack = () => {
    const { player, mouse, projectiles } = stateRef.current;
    if (player.attackCooldown > 0) return;

    const weaponStats = WEAPONS[player.weapon];
    let cooldown = weaponStats.cooldown;
    if (player.activePowerUps.rapidFire) {
      cooldown = Math.max(2, Math.floor(cooldown / 2));
    }
    player.attackCooldown = cooldown;

    // Calculate angle towards mouse
    // The player is always drawn at `player.position.y - stateRef.current.cameraY` on screen.
    const screenPlayerY = player.position.y - stateRef.current.cameraY;
    const dx = mouse.x - player.position.x;
    const dy = mouse.y - screenPlayerY;
    const angle = Math.atan2(dy, dx);

    if (player.weapon === 'sword') {
      playSound('shoot', 'sword');
      projectiles.push({
        id: `slash-${Date.now()}`,
        position: { ...player.position },
        velocity: { x: Math.cos(angle) * 2, y: Math.sin(angle) * 2 },
        width: weaponStats.size,
        height: weaponStats.size,
        color: 'rgba(255, 255, 255, 0.5)',
        active: true,
        type: 'sword',
        damage: weaponStats.damage,
        duration: weaponStats.duration,
        owner: 'player',
      });
    } else {
      playSound('shoot', player.weapon);
      projectiles.push({
        id: `proj-${Date.now()}`,
        position: { ...player.position },
        velocity: {
          x: Math.cos(angle) * weaponStats.speed,
          y: Math.sin(angle) * weaponStats.speed,
        },
        width: weaponStats.size,
        height: weaponStats.size,
        color: weaponStats.color,
        active: true,
        type: player.weapon,
        damage: weaponStats.damage,
        duration: weaponStats.duration,
        owner: 'player',
      });
    }
  };

  const switchWeapon = (weapon: WeaponType) => {
    stateRef.current.player.weapon = weapon;
    setCurrentWeapon(weapon);
  };

  const activateSuperHex = () => {
    const state = stateRef.current;
    if (state.player.hp <= 5) return; // Prevent using at very low HP

    // Visuals
    state.superHexTimer = 30; // Flash duration

    // Cost (Half of current HP)
    const cost = Math.floor(state.player.hp / 2);
    state.player.hp -= cost;
    setHp(state.player.hp);

    // Destroy Enemies
    state.enemies.forEach(e => {
      createParticles(e.position, e.color, 15);
      setScore(s => s + e.scoreValue);
    });
    state.enemies = []; // Clear all
  };

  const startGame = () => {
    stateRef.current = {
      ...stateRef.current,
      player: {
        ...stateRef.current.player,
        position: { x: CANVAS_WIDTH / 2, y: 100 }, // Start at top
        hp: PLAYER_MAX_HP,
        active: true,
        activePowerUps: {},
      },
      enemies: [],
      projectiles: [],
      particles: [],
      plants: [],
      powerUps: [],
      puzzleOrbs: [],
      gateOpen: false,
      gameStatus: 'playing',
      spawnTimer: 0,
      distance: 0,
      cameraY: 0,
      superHexTimer: 0,
    };
    setGameState('playing');
    setScore(0);
    setDepth(0);
    setHp(PLAYER_MAX_HP);

    // Start Theme Music Loop
    playSound('theme');
  };

  // Input Handling
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      stateRef.current.keys.add(e.code);
      if (e.code === 'Digit1') switchWeapon('trident');
      if (e.code === 'Digit2') switchWeapon('sword');
      if (e.code === 'Digit3') switchWeapon('arrow');
      if (e.code === 'Space') activateSuperHex();
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      stateRef.current.keys.delete(e.code);
    };
    const handleMouseMove = (e: MouseEvent) => {
      if (!canvasRef.current) return;
      const rect = canvasRef.current.getBoundingClientRect();
      stateRef.current.mouse = {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
      };
    };
    const handleMouseDown = () => {
      if (stateRef.current.gameStatus === 'playing') {
        attemptAttack();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    // Attach mouse events to canvas in the render loop or ref, but window is safer for dragging
    // Actually, let's attach to the canvas container or window
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mousedown', handleMouseDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mousedown', handleMouseDown);
    };
  }, []);

  const spawnPowerUp = () => {
    // 1% chance per frame to spawn a powerup if fewer than 3 exist
    if (Math.random() < 0.005 && stateRef.current.powerUps.length < 3) {
      const types: PowerUpType[] = ['rapidFire', 'shield', 'damageBoost'];
      const type = types[Math.floor(Math.random() * types.length)];

      const y = stateRef.current.cameraY + CANVAS_HEIGHT + 100;
      const x = 150 + Math.random() * (CANVAS_WIDTH - 300);

      stateRef.current.powerUps.push({
        id: `pu-${Date.now()}`,
        position: { x, y },
        velocity: { x: 0, y: 0 },
        width: 30,
        height: 30,
        color: type === 'rapidFire' ? '#FF4500' : (type === 'shield' ? '#00BFFF' : '#8A2BE2'),
        active: true,
        type,
        duration: 600, // 10 seconds
      });
    }
  };

  // Game Loop
  useEffect(() => {
    let animationFrameId: number;

    const loop = (timestamp: number) => {
      const state = stateRef.current;
      const dt = timestamp - state.lastTime;
      state.lastTime = timestamp;

      if (state.gameStatus === 'playing') {
        update(dt);
      }
      draw();

      animationFrameId = requestAnimationFrame(loop);
    };

    const update = (dt: number) => {
      const state = stateRef.current;
      const { player, keys } = state;

      // 1. Player Movement
      const moveSpeed = PLAYER_SPEED;
      const autoScrollSpeed = 3; // Constant diving speed
      let dx = 0;
      let dy = autoScrollSpeed; // Always moving down

      if (keys.has('KeyA') || keys.has('ArrowLeft')) dx -= moveSpeed;
      if (keys.has('KeyD') || keys.has('ArrowRight')) dx += moveSpeed;
      if (keys.has('KeyS') || keys.has('ArrowDown')) dy += moveSpeed; // Dive faster
      if (keys.has('KeyW') || keys.has('ArrowUp')) dy -= moveSpeed; // Slow descent

      // Proposed new position
      let nextX = player.position.x + dx;
      let nextY = player.position.y + dy;

      // Platform Collision (Solid & Lethal)
      let canMoveX = true;
      let canMoveY = true;

      state.platforms.forEach(plat => {
        // Check X Axis Collision
        if (
          player.position.y < plat.y + plat.height &&
          player.position.y + player.height > plat.y &&
          nextX < plat.x + plat.width &&
          nextX + player.width > plat.x
        ) {
          if (plat.lethal) {
            if (!player.activePowerUps.shield) {
              player.hp = 0;
              state.gameStatus = 'gameover';
              setGameState('gameover');
              createParticles(player.position, '#FF0000', 50);
            } else {
              // Shield protects from lethal wall once? Or just bounce?
              // Let's just bounce for now if shielded, or maybe shield doesn't protect from walls?
              // User said "temporary shield", usually implies damage protection.
              // Let's assume shield protects from damage, but walls are physical barriers.
              // If lethal wall, maybe shield breaks?
              // For now, let's keep lethal walls lethal unless we decide otherwise.
              // Actually, let's make shield protect from lethal walls too (bounce off).
              createParticles(player.position, '#00BFFF', 10);
            }
          }
          canMoveX = false;
        }

        // Check Y Axis Collision
        if (
          nextY < plat.y + plat.height &&
          nextY + player.height > plat.y &&
          player.position.x < plat.x + plat.width &&
          player.position.x + player.width > plat.x
        ) {
          if (plat.lethal) {
            if (!player.activePowerUps.shield) {
              player.hp = 0;
              state.gameStatus = 'gameover';
              setGameState('gameover');
              createParticles(player.position, '#FF0000', 50);
            } else {
              createParticles(player.position, '#00BFFF', 10);
            }
          }
          canMoveY = false;
        }
      });

      if (canMoveX) player.position.x += dx;
      if (canMoveY) player.position.y += dy;

      // Camera Follow (Vertical)
      // Keep player in upper 1/3 of screen
      const cameraTargetY = player.position.y - CANVAS_HEIGHT / 3;
      state.cameraY += (cameraTargetY - state.cameraY) * 0.1;
      if (state.cameraY < 0) state.cameraY = 0; // Don't scroll above start

      // Clamp player to world bounds (Top wall is 0)
      player.position.y = Math.max(0, player.position.y);
      player.position.x = Math.max(0, Math.min(CANVAS_WIDTH - player.width, player.position.x));

      // 2. Cooldowns
      if (player.attackCooldown > 0) player.attackCooldown--;
      if (player.invincibilityTimer > 0) player.invincibilityTimer--;
      if (state.superHexTimer > 0) state.superHexTimer--;

      // Update PowerUps
      Object.keys(player.activePowerUps).forEach(key => {
        const type = key as PowerUpType;
        if (player.activePowerUps[type]! > 0) {
          player.activePowerUps[type]!--;
        } else {
          delete player.activePowerUps[type];
        }
      });

      // 3. Progress (Distance/Depth)
      state.distance = Math.floor(player.position.y);
      if (state.distance % 10 === 0) setDepth(state.distance);

      // Water Bubbles (Flowing upwards)
      if (Math.random() < 0.2) {
        state.particles.push({
          id: `bubble-${Date.now()}-${Math.random()}`,
          position: {
            x: Math.random() * CANVAS_WIDTH,
            y: state.cameraY + CANVAS_HEIGHT + 20
          },
          velocity: {
            x: (Math.random() - 0.5) * 2,
            y: -2 - Math.random() * 3
          },
          width: 4 + Math.random() * 8,
          height: 4 + Math.random() * 8,
          color: 'rgba(255, 255, 255, 0.6)',
          active: true,
          life: 100,
          maxLife: 100,
          isBubble: true
        });
      }

      // Generate Platforms (Steel Tunnel - Vertical)
      const spawnY = state.cameraY + CANVAS_HEIGHT + 100;
      let lowestY = 0;
      state.platforms.forEach(p => lowestY = Math.max(lowestY, p.y + p.height));

      if (lowestY < spawnY) {
        const newY = lowestY === 0 ? -200 : lowestY; // Start from beginning if empty
        const segmentHeight = 200;

        // Tunnel Dimensions
        const wallWidth = 100;

        // Left Wall
        state.platforms.push({
          id: `left-${newY}`,
          x: 0,
          y: newY,
          width: wallWidth,
          height: segmentHeight,
          type: 'steel',
          lethal: false
        });

        // Chance to spawn background coral/plant on the left wall
        if (Math.random() < 0.4) {
          const plantTypes: Plant['type'][] = ['kelp', 'coral', 'sponge', 'brainCoral', 'tubeSponge'];
          const ptype = plantTypes[Math.floor(Math.random() * plantTypes.length)];
          state.plants.push({
            id: `plant-l-${newY}`,
            x: wallWidth - 10 + Math.random() * 20, // Clinging to the wall edge
            y: newY + Math.random() * segmentHeight,
            width: 20 + Math.random() * 30,
            height: 40 + Math.random() * 80,
            color: ptype === 'kelp' ? '#228B22' : ptype === 'coral' ? '#FF7F50' : ptype === 'brainCoral' ? '#FF69B4' : ptype === 'tubeSponge' ? '#DAA520' : '#FFD700',
            swayOffset: Math.random() * Math.PI * 2,
            type: ptype,
          });
        }

        // Right Wall
        state.platforms.push({
          id: `right-${newY}`,
          x: CANVAS_WIDTH - wallWidth,
          y: newY,
          width: wallWidth,
          height: segmentHeight,
          type: 'steel',
          lethal: false
        });

        // Chance to spawn background coral/plant on the right wall
        if (Math.random() < 0.4) {
          const plantTypes: Plant['type'][] = ['kelp', 'coral', 'sponge', 'brainCoral', 'tubeSponge'];
          const ptype = plantTypes[Math.floor(Math.random() * plantTypes.length)];
          state.plants.push({
            id: `plant-r-${newY}`,
            x: CANVAS_WIDTH - wallWidth - 10 - Math.random() * 20, // Clinging to the wall edge
            y: newY + Math.random() * segmentHeight,
            width: 20 + Math.random() * 30,
            height: 40 + Math.random() * 80,
            color: ptype === 'kelp' ? '#228B22' : ptype === 'coral' ? '#FF7F50' : ptype === 'brainCoral' ? '#FF69B4' : ptype === 'tubeSponge' ? '#DAA520' : '#FFD700',
            swayOffset: Math.random() * Math.PI * 2,
            type: ptype,
          });
        }
      }

      // Cleanup Platforms
      state.platforms = state.platforms.filter(p => p.y + p.height > state.cameraY - 100);

      // Puzzle Orbs & Gate Logic (Vertical)
      const ORB_LOCATIONS = [1200, 2800, 4200];

      ORB_LOCATIONS.forEach(loc => {
        const orbId = `orb-${loc}`;
        const existing = state.puzzleOrbs.find(o => o.id === orbId);

        if (!existing && state.distance > loc - 500 && state.distance < loc + 500) {
          // Find a safe X position (middle of tunnel)
          let spawnX = CANVAS_WIDTH / 2;
          if ((loc % 2000) > 1200) {
            spawnX = CANVAS_WIDTH / 2 + Math.sin(loc / 300) * 150;
          }

          state.puzzleOrbs.push({
            id: orbId,
            x: spawnX,
            y: loc,
            active: false,
            color: '#00FFFF'
          });
        }
      });

      // Update Orbs (Collision)
      state.puzzleOrbs.forEach(orb => {
        if (!orb.active) {
          // Player Collision
          const dx = player.position.x - orb.x;
          const dy = player.position.y - orb.y;
          if (Math.sqrt(dx * dx + dy * dy) < 40) {
            orb.active = true;
            orb.color = '#FFD700'; // Gold
            createParticles({ x: orb.x, y: orb.y }, '#FFD700', 20);
          }

          // Projectile Collision
          state.projectiles.forEach(p => {
            if (p.active) {
              const pdx = p.position.x - orb.x;
              const pdy = p.position.y - orb.y;
              if (Math.sqrt(pdx * pdx + pdy * pdy) < 30) {
                orb.active = true;
                orb.color = '#FFD700'; // Gold
                createParticles({ x: orb.x, y: orb.y }, '#FFD700', 20);
                p.active = false;
              }
            }
          });
        }
      });

      // Spawn PowerUps
      spawnPowerUp();

      // Update PowerUps
      state.powerUps.forEach(pu => {
        // Check collision with player
        if (checkCollision(player, pu)) {
          pu.active = false;
          player.activePowerUps[pu.type] = pu.duration;
          createParticles(pu.position, pu.color, 20);
          playSound('shoot', 'trident'); // Use a sound for pickup
        }
      });
      state.powerUps = state.powerUps.filter(pu => pu.active && pu.position.y > state.cameraY - 100);

      // Gate at End
      const TARGET_DISTANCE = 5000;
      if (state.distance >= TARGET_DISTANCE - 800 && !state.gateOpen) {
        const activeOrbs = state.puzzleOrbs.filter(o => o.active).length;
        if (activeOrbs >= 3) {
          state.gateOpen = true;
          createParticles({ x: CANVAS_WIDTH / 2, y: TARGET_DISTANCE + 400 }, '#FFD700', 50);
        }
      }

      // Victory
      if (state.distance > TARGET_DISTANCE + 600 && state.gateOpen) {
        state.gameStatus = 'victory';
        setGameState('victory');
      }

      if (state.depth >= TARGET_DEPTH) {
        state.gameStatus = 'victory';
        setGameState('victory');
      }

      // 4. Spawning Enemies
      state.spawnTimer++;
      if (state.spawnTimer > 60) { // Spawn every ~1 second
        state.spawnTimer = 0;
        spawnEnemy();
      }

      // 5. Update Projectiles
      state.projectiles.forEach((p) => {
        p.position.x += p.velocity.x;
        p.position.y += p.velocity.y;
        p.duration--;
        if (p.duration <= 0) p.active = false;

        // Sword follows player
        if (p.type === 'sword') {
          p.position.x = player.position.x + p.velocity.x * 10;
          p.position.y = player.position.y + p.velocity.y * 10;
        }
      });
      state.projectiles = state.projectiles.filter((p) => p.active);

      // 6. Update Enemies
      state.enemies.forEach((e) => {
        const dx = player.position.x - e.position.x;
        const dy = player.position.y - e.position.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist > 0) {
          const speed = (ENEMIES[e.type as keyof typeof ENEMIES]?.speed || 1) * e.speedMultiplier;
          e.velocity.x = (dx / dist) * speed;
          e.velocity.y = (dy / dist) * speed;
        }

        e.position.x += e.velocity.x;
        e.position.y += e.velocity.y;

        // Hex Attack (Shooting up at player)
        if (e.canShoot && Math.random() < 0.01 && e.position.y > player.position.y) {
          const shootAngle = Math.atan2(dy, dx);
          state.projectiles.push({
            id: `hex-${Date.now()}-${Math.random()}`,
            position: { ...e.position },
            velocity: { x: Math.cos(shootAngle) * 8, y: Math.sin(shootAngle) * 8 },
            width: 15,
            height: 15,
            color: '#8A2BE2', // Purple hex energy
            active: true,
            type: 'hex',
            damage: 20,
            duration: 200,
            owner: 'enemy',
          });
        }

        // Collision with Player
        if (checkCollision(player, e) && player.invincibilityTimer <= 0) {
          if (!player.activePowerUps.shield) {
            player.hp -= e.damage;
            playSound('damage');
            player.invincibilityTimer = 60; // 1 second invincibility
            setHp(player.hp);
            createParticles(player.position, '#FF0000', 10);
            if (player.hp <= 0) {
              state.gameStatus = 'gameover';
              setGameState('gameover');
            }
          } else {
            // Shield Hit
            createParticles(player.position, '#00BFFF', 10);
            // Maybe knockback enemy?
            e.position.x += 20;
          }
        }

        // Collision with Projectiles
        state.projectiles.forEach((p) => {
          if (p.owner === 'player' && checkCollision(p, e)) {
            let damage = p.damage;
            if (player.activePowerUps.damageBoost) {
              damage *= 2;
            }

            e.hp -= damage;
            playSound('hit');
            p.active = p.type !== 'sword';

            let impactColor = '#FFD700'; // All weapons are gold now
            createParticles(e.position, impactColor, 8);

            // Hex Effect (Sword or Arrow hexes enemies)
            if (p.type === 'arrow' || p.type === 'sword') {
              e.speedMultiplier = 0.5; // Slow down
              createParticles(e.position, '#8A2BE2', 5); // Purple hex particles
            }

            if (e.hp <= 0) {
              e.active = false;
              setScore((s) => s + e.scoreValue);
              createExplosion(e.position, 30);
            }
          } else if (p.owner === 'enemy' && checkCollision(p, player) && player.invincibilityTimer <= 0) {
            if (!player.activePowerUps.shield) {
              player.hp -= p.damage;
              playSound('damage');
              player.invincibilityTimer = 60;
              setHp(player.hp);
              createParticles(player.position, '#FF0000', 10);
              if (player.hp <= 0) {
                state.gameStatus = 'gameover';
                setGameState('gameover');
              }
            }
            p.active = false;
          }
        });
      });
      state.enemies = state.enemies.filter((e) => e.active);

      // Update Particles
      state.particles.forEach((p) => {
        p.position.x += p.velocity.x;
        p.position.y += p.velocity.y;

        if (p.isBubble) {
          // Wiggle bubbles
          p.velocity.x += (Math.random() - 0.5) * 0.5;
        } else {
          // Drag on normal particles
          p.velocity.x *= 0.95;
          p.velocity.y *= 0.95;
          p.life--;
        }

        if (p.life <= 0 || p.position.y < state.cameraY - 50) p.active = false;
      });
      state.particles = state.particles.filter((p) => p.active);

      // Spawn bubbles from bottom of screen
      if (Math.random() < 0.1) { // Adjust frequency as needed
        state.particles.push({
          id: `bubble-${Date.now()}-${Math.random()}`,
          position: { x: Math.random() * CANVAS_WIDTH, y: state.cameraY + CANVAS_HEIGHT + 20 },
          velocity: { x: 0, y: -0.5 - Math.random() * 0.5 },
          width: 5 + Math.random() * 10,
          height: 0, // Not used for bubbles
          color: 'white',
          active: true,
          life: 200 + Math.random() * 100,
          maxLife: 300,
          isBubble: true,
        });
      }
    };

    const draw = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const time = Date.now();

      // Clear
      ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

      const depthFactor = Math.min(1, Math.max(0, stateRef.current.distance / TARGET_DEPTH));

      // 1. Background (Screen Space)
      if (bgImageRef.current) {
        const bgHeight = CANVAS_HEIGHT;
        const parallaxSpeed = 0.5;
        const yOffset = stateRef.current.cameraY * parallaxSpeed;

        for (let i = -1; i <= 2; i++) {
          const index = Math.floor(yOffset / bgHeight) + i;
          const drawY = (index * bgHeight) - yOffset;

          if (drawY > CANVAS_HEIGHT || drawY + bgHeight < 0) continue; // Skip if offscreen

          ctx.save();
          if (Math.abs(index) % 2 === 1) {
            // Render mirrored
            ctx.translate(0, drawY + bgHeight);
            ctx.scale(1, -1);
            ctx.drawImage(bgImageRef.current, 0, 0, CANVAS_WIDTH, bgHeight);
          } else {
            ctx.drawImage(bgImageRef.current, 0, drawY, CANVAS_WIDTH, bgHeight);
          }
          ctx.restore();
        }
      } else {
        const gradient = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
        const alpha1 = Math.max(0, Math.min(1, 1 - depthFactor * 0.8));
        const alpha2 = Math.max(0, Math.min(1, 1 - depthFactor * 0.5));

        // Near surface = Light blue, Deep = pitch black/dark blue
        gradient.addColorStop(0, `rgba(0, 191, 255, ${alpha1})`); // DeepSkyBlue
        gradient.addColorStop(0.5, `rgba(0, 50, 100, ${alpha2})`);
        gradient.addColorStop(1, `rgba(0, 0, 20, 1)`); // Abyss

        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      }

      // 1.5 Darken Background (Abyssal Overlay)
      ctx.fillStyle = `rgba(0, 5, 10, ${0.3 + depthFactor * 0.5})`; // Increasingly dark and less colorful
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

      // 2. Sun Rays (Screen Space - mostly visible near surface)
      if (depthFactor < 0.6) {
        ctx.save();
        ctx.translate(CANVAS_WIDTH / 2, -50); // Rays come from top center
        ctx.rotate(Math.sin(time / 2000) * 0.05);
        const rayCount = 8;
        for (let i = 0; i < rayCount; i++) {
          ctx.fillStyle = `rgba(255, 255, 255, ${0.1 * (1 - depthFactor) + Math.sin(time / 1000 + i) * 0.02})`;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          const angle = (i / rayCount) * Math.PI; // Spread downward
          const spread = Math.PI / 8;
          ctx.lineTo(Math.cos(angle - spread / 2) * CANVAS_HEIGHT * 1.5, Math.sin(angle - spread / 2) * CANVAS_HEIGHT * 1.5);
          ctx.lineTo(Math.cos(angle + spread / 2) * CANVAS_HEIGHT * 1.5, Math.sin(angle + spread / 2) * CANVAS_HEIGHT * 1.5);
          ctx.fill();
        }
        ctx.restore();
      }

      // 3. World Objects (Camera Space)
      ctx.save();
      ctx.translate(0, -stateRef.current.cameraY);

      // Draw Platforms (Steel / Coral Walls)
      stateRef.current.platforms.forEach(plat => {
        if (plat.y + plat.height < stateRef.current.cameraY || plat.y > stateRef.current.cameraY + CANVAS_HEIGHT) return;

        ctx.save();
        ctx.translate(plat.x, plat.y);

        // Outer Ocean Wall Texture
        ctx.fillStyle = '#2F4F4F'; // DarkSlateGray
        ctx.fillRect(0, 0, plat.width, plat.height);

        // Detail lines
        ctx.fillStyle = '#1A3333';
        ctx.fillRect(plat.x === 0 ? plat.width - 10 : 0, 0, 10, plat.height);

        ctx.restore();
      });

      // Draw Puzzle Orbs
      stateRef.current.puzzleOrbs.forEach(orb => {
        ctx.save();
        ctx.translate(orb.x, orb.y);

        // Base Glow
        ctx.shadowBlur = 20;
        ctx.shadowColor = orb.color;

        if (orb.active) {
          // Stronger Pulsating Glow
          const pulse = Math.sin(time / 150) * 20 + 40; // 20 to 60 radius
          ctx.shadowBlur = pulse;
          ctx.shadowColor = '#FFD700'; // Gold
        }

        ctx.fillStyle = orb.active ? '#FFD700' : orb.color;
        ctx.beginPath();
        ctx.arc(0, 0, 15, 0, Math.PI * 2);
        ctx.fill();

        // Inner core
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(0, 0, 5, 0, Math.PI * 2);
        ctx.fill();

        // Extra Rings for active orbs
        if (orb.active) {
          // Ring 1 (Pulsing)
          ctx.strokeStyle = '#FFD700';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(0, 0, 22 + Math.sin(time / 200) * 4, 0, Math.PI * 2);
          ctx.stroke();

          // Ring 2 (Rotating)
          ctx.save();
          ctx.rotate(time / 500);
          ctx.strokeStyle = '#FFA500'; // Orange Gold
          ctx.lineWidth = 2;
          ctx.setLineDash([10, 10]);
          ctx.beginPath();
          ctx.arc(0, 0, 30, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        ctx.restore();
      });

      // Draw Gate (Vertical - at the bottom)
      const TARGET_DISTANCE = 5000;
      if (stateRef.current.distance >= TARGET_DISTANCE - 1000) {
        ctx.save();
        ctx.translate(CANVAS_WIDTH / 2, TARGET_DISTANCE + 300);

        // Gate Frame
        ctx.fillStyle = '#4B0082'; // Indigo
        ctx.fillRect(-200, 0, 400, 40); // Horizontal Pillar

        // Energy Field
        if (!stateRef.current.gateOpen) {
          ctx.fillStyle = `rgba(255, 0, 255, ${0.5 + Math.sin(time / 200) * 0.2})`;
          ctx.fillRect(-180, 0, 360, 20);
        }

        ctx.restore();
      }





      // Draw Plants (Background)
      stateRef.current.plants.forEach(plant => {
        const sway = Math.sin(time / 500 + plant.swayOffset) * (plant.type === 'kelp' ? 10 : 2);
        ctx.fillStyle = plant.color;

        if (plant.type === 'kelp') {
          // Wavy Kelp
          ctx.beginPath();
          ctx.moveTo(plant.x, plant.y);
          ctx.quadraticCurveTo(plant.x + sway, plant.y - plant.height / 2, plant.x + sway / 2, plant.y - plant.height);
          ctx.quadraticCurveTo(plant.x - sway, plant.y - plant.height / 2, plant.x - plant.width, plant.y);
          ctx.fill();
        } else if (plant.type === 'coral') {
          // Branching Coral
          ctx.beginPath();
          ctx.moveTo(plant.x, plant.y);
          ctx.lineTo(plant.x, plant.y - plant.height * 0.3);
          // Branch 1
          ctx.lineTo(plant.x - plant.width / 2, plant.y - plant.height);
          ctx.lineTo(plant.x - plant.width / 2 + 10, plant.y - plant.height);
          ctx.lineTo(plant.x + 5, plant.y - plant.height * 0.4);
          // Branch 2
          ctx.lineTo(plant.x + plant.width / 2 - 10, plant.y - plant.height * 0.8);
          ctx.lineTo(plant.x + plant.width / 2, plant.y - plant.height * 0.8);
          ctx.lineTo(plant.x + 10, plant.y);
          ctx.fill();
        } else {
          // Sponge (Tube)
          ctx.beginPath();
          ctx.ellipse(plant.x, plant.y - plant.height, plant.width / 2, 10, 0, 0, Math.PI * 2); // Top rim
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(plant.x - plant.width / 2, plant.y - plant.height);
          ctx.quadraticCurveTo(plant.x - plant.width / 4, plant.y - plant.height / 2, plant.x - plant.width / 3, plant.y);
          ctx.lineTo(plant.x + plant.width / 3, plant.y);
          ctx.quadraticCurveTo(plant.x + plant.width / 4, plant.y - plant.height / 2, plant.x + plant.width / 2, plant.y - plant.height);
          ctx.fill();
          // Darker inside
          ctx.fillStyle = 'rgba(0,0,0,0.3)';
          ctx.beginPath();
          ctx.ellipse(plant.x, plant.y - plant.height, plant.width / 2 - 4, 6, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      });

      // Draw Golden Castle (at bottom of abyss)
      if (stateRef.current.distance > TARGET_DISTANCE - 1000) {
        ctx.save();
        ctx.translate(CANVAS_WIDTH / 2, TARGET_DISTANCE + 600); // Bottom center

        // Glow
        ctx.shadowBlur = 50;
        ctx.shadowColor = '#FFD700';

        // Castle Base
        ctx.fillStyle = '#DAA520'; // Goldenrod
        ctx.fillRect(-150, -100, 300, 100);

        // Towers
        ctx.fillStyle = '#FFD700'; // Gold
        ctx.fillRect(-150, -250, 60, 150); // Left Tower
        ctx.fillRect(90, -250, 60, 150); // Right Tower
        ctx.fillRect(-50, -300, 100, 200); // Main Tower

        // Roofs
        ctx.fillStyle = '#B8860B'; // Dark Goldenrod
        ctx.beginPath(); ctx.moveTo(-160, -250); ctx.lineTo(-120, -300); ctx.lineTo(-80, -250); ctx.fill();
        ctx.beginPath(); ctx.moveTo(80, -250); ctx.lineTo(120, -300); ctx.lineTo(160, -250); ctx.fill();
        ctx.beginPath(); ctx.moveTo(-60, -300); ctx.lineTo(0, -380); ctx.lineTo(60, -300); ctx.fill();

        // Windows
        ctx.fillStyle = '#00FFFF'; // Cyan light
        ctx.fillRect(-30, -250, 20, 40);
        ctx.fillRect(10, -250, 20, 40);

        // Victory Celebration Fireworks (if gate open)
        if (stateRef.current.gateOpen) {
          for (let i = 0; i < 5; i++) {
            const x = Math.sin(time / 200 + i) * 200;
            const y = -100 - Math.cos(time / 300 + i) * 150;
            ctx.shadowBlur = 20;
            ctx.shadowColor = `hsl(${(time / 10 + i * 50) % 360}, 100%, 50%)`;
            ctx.fillStyle = '#FFFFFF';
            ctx.beginPath(); ctx.arc(x, y, 4 + Math.random() * 2, 0, Math.PI * 2); ctx.fill();
          }
        }

        ctx.restore();
      }

      // Helper: Draw Hexagon
      const drawHexagon = (ctx: CanvasRenderingContext2D, x: number, y: number, radius: number) => {
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const angle = (Math.PI / 3) * i;
          const px = x + radius * Math.cos(angle);
          const py = y + radius * Math.sin(angle);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
      };

      // Draw Particles
      stateRef.current.particles.forEach((p) => {
        drawParticle(ctx, p);
      });

      // Draw Enemies
      stateRef.current.enemies.forEach((e) => {
        drawEnemy(ctx, e, time);
      });

      // Draw Power-ups (Glowing Tech Orbs)
      stateRef.current.powerUps.forEach((pu) => {
        if (!pu.active) return;
        ctx.save();
        ctx.translate(pu.position.x, pu.position.y);

        // Pulsing Glow
        const pulse = Math.sin(time / 200) * 5;
        ctx.shadowBlur = 15 + pulse;
        ctx.shadowColor = pu.color;

        // Outer tech ring
        ctx.strokeStyle = pu.color;
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        ctx.save();
        ctx.rotate(time / 500);
        ctx.beginPath();
        ctx.arc(0, 0, 15 + pulse / 2, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        // Core Orb
        const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 10);
        gradient.addColorStop(0, '#FFFFFF');
        gradient.addColorStop(0.5, pu.color);
        gradient.addColorStop(1, 'rgba(0,0,0,0)');

        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(0, 0, 10, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      });

      // Draw Projectiles
      stateRef.current.projectiles.forEach((p) => {
        ctx.fillStyle = p.color;
        ctx.save();
        ctx.translate(p.position.x, p.position.y);
        ctx.rotate(Math.atan2(p.velocity.y, p.velocity.x));

        if (p.type === 'hex') {
          // Purple hex bullet
          ctx.fillStyle = p.color;
          ctx.shadowBlur = 10;
          ctx.shadowColor = p.color;
          drawHexagon(ctx, 0, 0, p.width / 2);
          ctx.fill();
        } else if (p.type === 'trident') {
          // Reverted Cyan Trident Trail
          if (time % 100 < 50) {
            ctx.fillStyle = 'rgba(0, 255, 255, 0.3)';
            drawHexagon(ctx, -20, 0, 8);
            ctx.fill();
          }

          // Cyan Trident
          ctx.fillStyle = '#00FFFF';
          ctx.fillRect(-15, -2, 30, 4);
          ctx.fillStyle = '#E0FFFF';

          // Tips
          drawHexagon(ctx, 25, 0, 4); ctx.fill();
          drawHexagon(ctx, 20, -6, 3); ctx.fill();
          drawHexagon(ctx, 20, 6, 3); ctx.fill();
          ctx.fillRect(12, -8, 3, 16);


        } else if (p.type === 'arrow') {
          // Glowing Golden Arrow
          ctx.fillStyle = '#FFD700';
          ctx.fillRect(-15, -1, 30, 2);
          ctx.beginPath();
          ctx.moveTo(15, -4);
          ctx.lineTo(25, 0);
          ctx.lineTo(15, 4);
          ctx.fill();
          ctx.fillStyle = '#DAA520'; // Darker gold feathers
          ctx.beginPath();
          ctx.moveTo(-15, 0); ctx.lineTo(-20, -4); ctx.lineTo(-18, 0); ctx.lineTo(-20, 4); ctx.fill();
        } else if (p.type === 'sword') {
          // Golden Sword slash arc
          ctx.beginPath();
          ctx.arc(0, 0, p.width, -Math.PI / 3, Math.PI / 3);
          ctx.strokeStyle = '#FFD700'; // Gold
          ctx.shadowBlur = 15;
          ctx.shadowColor = '#FFD700';
          ctx.lineWidth = 4;
          ctx.stroke();

          // Hex particles along the slash
          ctx.fillStyle = 'rgba(255, 215, 0, 0.8)';
          for (let i = 0; i < 3; i++) {
            const angle = -Math.PI / 3 + Math.random() * (2 * Math.PI / 3);
            const r = p.width * (0.8 + Math.random() * 0.4);
            drawHexagon(ctx, Math.cos(angle) * r, Math.sin(angle) * r, 5);
            ctx.fill();
          }
        }
        ctx.restore();
      });

      // Draw Player (Poseidon)
      const p = stateRef.current.player;
      if (p.invincibilityTimer % 10 < 5) { // Flicker when hit
        drawPoseidon(ctx, p, stateRef.current.mouse, time);
      }

      // Restore Camera Transform (End of World Drawing)
      ctx.restore();

      // Screen Space Effects (HUD-like)
      // Super Hex Flash
      if (stateRef.current.superHexTimer > 0) {
        const timer = stateRef.current.superHexTimer;
        const maxTime = 30;
        const progress = 1 - (timer / maxTime); // 0 to 1

        ctx.save();

        // 1. Expanding Violet Gradient (Screen Center)
        const cx = CANVAS_WIDTH / 2;
        const cy = CANVAS_HEIGHT / 2;
        const maxDist = Math.sqrt(cx * cx + cy * cy);

        // Create a gradient that moves outward
        const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, maxDist);
        // We want a wave of violet
        const p = progress;
        // Peak opacity at 'p', tapering off
        grad.addColorStop(Math.max(0, p - 0.3), 'rgba(138, 43, 226, 0)');
        grad.addColorStop(Math.min(1, Math.max(0, p)), `rgba(138, 43, 226, ${0.6 * (1 - p)})`);
        grad.addColorStop(Math.min(1, p + 0.3), 'rgba(138, 43, 226, 0)');

        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

        // 2. Gold Shockwave (Player Center)
        const px = stateRef.current.player.position.x;
        const py = stateRef.current.player.position.y - stateRef.current.cameraY;

        ctx.shadowBlur = 30;
        ctx.shadowColor = '#FFD700';
        ctx.strokeStyle = '#FFD700';

        // Main Ring
        ctx.lineWidth = 20 * (1 - progress) + 5;
        ctx.beginPath();
        ctx.arc(px, py, progress * 1000, 0, Math.PI * 2);
        ctx.stroke();

        // Inner Ring
        ctx.lineWidth = 10 * (1 - progress) + 2;
        ctx.beginPath();
        ctx.arc(px, py, progress * 700, 0, Math.PI * 2);
        ctx.stroke();

        ctx.restore();
      }

      // 3. Cinematic HUD Scanlines & Ripple
      ctx.save();
      ctx.globalAlpha = 0.05;
      ctx.fillStyle = '#00FFFF'; // Subtle cyan tint
      for (let i = 0; i < CANVAS_HEIGHT; i += 4) {
        ctx.fillRect(0, i + (time % 40) / 10, CANVAS_WIDTH, 1);
      }

      // Vignette
      const vignette = ctx.createRadialGradient(CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2, CANVAS_WIDTH / 3, CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2, CANVAS_WIDTH);
      vignette.addColorStop(0, 'rgba(0,0,0,0)');
      vignette.addColorStop(1, 'rgba(0,0,20,0.4)');
      ctx.globalAlpha = 0.3;
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      ctx.restore();
    };

    const drawParticle = (ctx: CanvasRenderingContext2D, p: Particle) => {
      ctx.save();
      ctx.translate(p.position.x, p.position.y);
      ctx.globalAlpha = p.life / p.maxLife;
      if (p.isBubble) {
        ctx.strokeStyle = 'white';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(0, 0, p.width / 2, 0, Math.PI * 2);
        ctx.stroke();
        // Tiny highlight
        ctx.fillStyle = 'white';
        ctx.beginPath();
        ctx.arc(-p.width / 4, -p.width / 4, p.width / 6, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = p.color;
        ctx.shadowBlur = 10;
        ctx.shadowColor = p.color;
        ctx.beginPath();
        ctx.arc(0, 0, p.width / 2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };
    const drawPoseidon = (ctx: CanvasRenderingContext2D, p: Player, mouse: Vector2, time: number) => {
      ctx.save();
      ctx.translate(p.position.x, p.position.y);

      // Power-up Visuals
      if (p.activePowerUps.shield) {
        ctx.save();
        ctx.strokeStyle = '#00BFFF';
        ctx.lineWidth = 2;
        ctx.globalAlpha = 0.5 + Math.sin(time / 200) * 0.2;
        ctx.beginPath();
        ctx.arc(0, 0, p.width, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(0, 191, 255, 0.2)';
        ctx.fill();
        ctx.restore();
      }

      if (p.activePowerUps.damageBoost) {
        ctx.shadowBlur = 20;
        ctx.shadowColor = '#8A2BE2';
      }

      if (p.activePowerUps.rapidFire) {
        ctx.save();
        ctx.strokeStyle = '#FF4500';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.arc(0, 0, p.width * 0.8, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      if (p.invincibilityTimer > 0 && Math.floor(time / 100) % 2 === 0) {
        ctx.globalAlpha = 0.5;
      }

      // NO rotation here - user wants head upside and legs downside.
      // Since canvas +Y is down, drawing normally makes the head (-Y) up and legs (+Y) down.
      // This solves "rotate the character to vertical nad the head wil be upside and legs will be downside".

      // Realistic Movement Animation
      const sway = Math.sin(time / 500) * 2;
      const tilt = (p.velocity?.x || 0) * 0.05; // Lean into horizontal movement
      const diveTilt = Math.max(-0.2, Math.min(0.2, (p.velocity?.y || 0) * 0.01)); // Slight tilt on fast dive

      ctx.rotate(tilt + diveTilt);

      // Try to draw sprite image first
      const seaGodSprite = spriteRefs.current.seaGod;
      if (seaGodSprite) {
        const spriteW = p.width * 2.8; // Slightly larger for the new epic sprite
        const spriteH = p.height * 2.8;

        // Floating effect
        ctx.translate(0, sway);
        ctx.drawImage(seaGodSprite, -spriteW / 2, -spriteH / 2, spriteW, spriteH);

        // Still draw weapon over the sprite
        ctx.save();
        // Aim weapon towards mouse
        const screenPlayerY = p.position.y - stateRef.current.cameraY;
        const aimDx = mouse.x - p.position.x;
        const aimDy = mouse.y - screenPlayerY;
        const aimAngle = Math.atan2(aimDy, aimDx);
        ctx.rotate(aimAngle);

        if (p.weapon === 'trident') {
          ctx.fillStyle = '#00FFFF';
          ctx.fillRect(10, -20, 2, 40);
          ctx.fillRect(8, -25, 6, 2);
          ctx.fillRect(8, -35, 2, 10);
          ctx.fillRect(10, -35, 2, 10);
          ctx.fillRect(12, -35, 2, 10);
        } else if (p.weapon === 'sword') {
          ctx.fillStyle = '#C0C0C0';
          ctx.fillRect(10, -15, 4, 30);
          ctx.fillStyle = '#8B4513';
          ctx.fillRect(10, 15, 4, 8);
        } else if (p.weapon === 'arrow') {
          ctx.fillStyle = '#FFD700';
          ctx.fillRect(5, -2, 20, 4);
        }
        ctx.restore();

        ctx.restore();
        return;
      }

      // Body Sway Animation (already defined above)

      // Cape
      ctx.fillStyle = '#FF4500'; // OrangeRed
      ctx.beginPath();
      ctx.moveTo(-5, -10 + sway);
      ctx.quadraticCurveTo(-25, 0 + sway, -30, 20 + sway * 2);
      ctx.lineTo(-10, 20 + sway);
      ctx.lineTo(-5, -10 + sway);
      ctx.fill();

      // Legs
      const kick = Math.sin(time / 200) * 5;
      ctx.fillStyle = '#FFDAB9'; // PeachPuff
      ctx.save();
      ctx.rotate(Math.PI / 8 + kick * 0.05);
      ctx.fillRect(-5, 10, 6, 15);
      ctx.restore();
      ctx.save();
      ctx.rotate(-Math.PI / 8 - kick * 0.05);
      ctx.fillRect(0, 10, 6, 15);
      ctx.restore();

      // Torso
      ctx.fillStyle = '#FFDAB9';
      ctx.beginPath();
      ctx.moveTo(-8, -10 + sway);
      ctx.lineTo(8, -10 + sway);
      ctx.lineTo(5, 10 + sway);
      ctx.lineTo(-5, 10 + sway);
      ctx.fill();

      // Armor
      ctx.fillStyle = '#FFD700'; // Gold
      ctx.beginPath();
      ctx.moveTo(-8, -10 + sway);
      ctx.lineTo(8, -10 + sway);
      ctx.lineTo(6, 0 + sway);
      ctx.lineTo(-6, 0 + sway);
      ctx.fill();

      // Head
      ctx.fillStyle = '#FFDAB9';
      ctx.beginPath();
      ctx.arc(0, -18 + sway, 8, 0, Math.PI * 2);
      ctx.fill();

      // Beard & Hair
      ctx.fillStyle = 'white';
      ctx.beginPath();
      ctx.arc(0, -18 + sway, 9, Math.PI, 0);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-8, -15 + sway);
      ctx.quadraticCurveTo(0, -5 + sway, 8, -15 + sway);
      ctx.lineTo(0, -8 + sway);
      ctx.fill();

      // Crown
      ctx.fillStyle = '#FFD700';
      ctx.beginPath();
      ctx.moveTo(-8, -22 + sway);
      ctx.lineTo(-4, -28 + sway);
      ctx.lineTo(0, -22 + sway);
      ctx.lineTo(4, -28 + sway);
      ctx.lineTo(8, -22 + sway);
      ctx.lineTo(8, -20 + sway);
      ctx.lineTo(-8, -20 + sway);
      ctx.fill();

      // Weapons Base Angle
      let armAngle = Math.PI / 2; // Point weapon down naturally

      // Arms (Holding Weapon)
      ctx.fillStyle = '#FFDAB9';
      ctx.save();
      ctx.translate(0, -8 + sway);
      ctx.rotate(armAngle);
      ctx.fillRect(0, -3, 15, 6);

      if (p.weapon === 'trident') {
        // Revert to original cyan trident
        ctx.fillStyle = '#00FFFF';
        ctx.fillRect(10, -20, 2, 40);
        ctx.fillRect(8, -25, 6, 2);
        ctx.fillRect(8, -35, 2, 10);
        ctx.fillRect(10, -35, 2, 10);
        ctx.fillRect(12, -35, 2, 10);
      } else if (p.weapon === 'sword') {
        ctx.fillStyle = '#C0C0C0';
        ctx.fillRect(10, -15, 4, 30);
        ctx.fillStyle = '#8B4513';
        ctx.fillRect(10, 15, 4, 8);
      } else if (p.weapon === 'arrow') {
        // Revert to original simple arrow placement inside hands
        ctx.fillStyle = '#FFD700';
        ctx.fillRect(5, -2, 20, 4);
      }

      ctx.restore();
      ctx.restore();
    };

    const drawEnemy = (ctx: CanvasRenderingContext2D, e: Enemy, time: number) => {
      ctx.save();
      ctx.translate(e.position.x, e.position.y);

      // Monsters face the player character
      const pState = stateRef.current.player;
      const angleToPlayer = Math.atan2(pState.position.y - e.position.y, pState.position.x - e.position.x);

      // We want the monster's "front" to face the player. 
      // Most sprites are horizontally oriented (facing right).
      // So we rotate by the angleToPlayer.
      ctx.rotate(angleToPlayer);

      // Map enemy types to sprite keys
      const spriteKeyMap: Record<string, string> = {
        godzilla: 'godzilla',
        leviathan: 'leviathan',
        shark: 'shark',
        whale: 'whale',
        dragon: 'dragon',
        octopus: 'octopus',
        seaSerpent: 'dragon', // Reuse dragon sprite for sea serpent
        jellyfish: 'octopus', // Reuse octopus sprite for jellyfish (fallback)
      };

      const spriteKey = spriteKeyMap[e.type] || null;

      if (spriteKey && spriteRefs.current[spriteKey]) {
        const sprite = spriteRefs.current[spriteKey]!;
        const spriteW = e.width * 2.5;
        const spriteH = e.height * 2.5;

        // Realistic swimming animations
        const bob = Math.sin(time / 300 + e.position.x * 0.01) * 4; // Vertical bobbing
        const sway = Math.sin(time / 500 + e.position.y * 0.005) * 3; // Horizontal sway
        const tilt = Math.sin(time / 400 + e.position.x * 0.02) * 0.08; // Subtle rotation tilt
        const breathe = 1 + Math.sin(time / 600 + e.position.y * 0.01) * 0.05; // Breathing scale

        ctx.translate(sway, bob);
        ctx.rotate(tilt);
        ctx.scale(breathe, breathe);

        // Apply unique tints for monster distinction
        if (e.type === 'seaSerpent' || e.type === 'jellyfish') {
          ctx.filter = 'hue-rotate(150deg) brightness(1.2)';
        } else if (e.type === 'dragon') {
          ctx.filter = 'hue-rotate(-30deg) saturate(1.5)';
        }

        ctx.drawImage(sprite, -spriteW / 2, -spriteH / 2, spriteW, spriteH);
        ctx.filter = 'none'; // Reset filter for HP bar and other elements

        // HP Bar (above the sprite)
        ctx.scale(1 / breathe, 1 / breathe);
        if (e.hp < e.maxHp) {
          ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
          ctx.fillRect(-e.width / 2, -spriteH / 2 - 12, e.width, 6);
          ctx.fillStyle = '#FF3333';
          ctx.fillRect(-e.width / 2, -spriteH / 2 - 12, e.width * (e.hp / e.maxHp), 6);
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 0.5;
          ctx.strokeRect(-e.width / 2, -spriteH / 2 - 12, e.width, 6);
        }
        ctx.restore();
        return;
      }

      if (e.type === 'jellyfish') {
        const pulse = Math.sin(time / 200) * 2;
        ctx.fillStyle = '#FF69B4'; // Revert back to original HotPink style
        ctx.beginPath();
        ctx.arc(0, -5, e.width / 2 + pulse, Math.PI, 0);
        ctx.lineTo(e.width / 2, 0);
        ctx.bezierCurveTo(e.width / 2, 10, -e.width / 2, 10, -e.width / 2, 0);
        ctx.fill();

        // Revert to original Tentacles
        ctx.strokeStyle = '#FF1493';
        ctx.lineWidth = 2;
        for (let i = -2; i <= 2; i++) {
          ctx.beginPath();
          ctx.moveTo(i * 5, 5);
          ctx.quadraticCurveTo(i * 10 + Math.sin(time / 100 + i) * 5, 15, i * 5, 25);
          ctx.stroke();
        }

      } else if (e.type === 'octopus') {
        // Revert to original Octopus
        ctx.fillStyle = '#800080';
        ctx.beginPath();
        ctx.ellipse(0, -10, e.width / 2, e.height / 2, 0, 0, Math.PI * 2);
        ctx.fill();
        // Eyes
        ctx.fillStyle = 'white';
        ctx.beginPath(); ctx.arc(-8, -10, 4, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(8, -10, 4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'black';
        ctx.beginPath(); ctx.arc(-8, -10, 1, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(8, -10, 1, 0, Math.PI * 2); ctx.fill();

        // Wiggling Legs
        ctx.strokeStyle = '#800080';
        ctx.lineWidth = 4;
        for (let i = 0; i < 8; i++) {
          const angle = (i / 8) * Math.PI * 2;
          const wiggle = Math.sin(time / 150 + i) * 5;
          ctx.beginPath();
          ctx.moveTo(Math.cos(angle) * 10, Math.sin(angle) * 10);
          ctx.lineTo(Math.cos(angle) * (25 + wiggle), Math.sin(angle) * (25 + wiggle));
          ctx.stroke();
        }

      } else if (e.type === 'godzilla') {
        const scale = 1.2 * (e.width / 100);
        ctx.scale(scale, scale);

        ctx.fillStyle = '#1A1A1A'; // Dark Silhouette
        // Body (thick, hunched posture)
        ctx.beginPath();
        ctx.moveTo(10, 20); // Base tail
        ctx.quadraticCurveTo(40, -10, 50, -40); // Back arching up
        ctx.quadraticCurveTo(45, -50, 30, -50); // Neck/head top
        ctx.lineTo(20, -45); // Snout
        ctx.lineTo(15, -35); // Jaw
        ctx.quadraticCurveTo(-10, -20, -10, 30); // Chest and belly down
        ctx.lineTo(10, 20); // Back to tail
        ctx.fill();

        // Thick legs standing upright
        ctx.beginPath();
        ctx.ellipse(-10, 25, 20, 15, Math.PI / 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-25, 30);
        ctx.lineTo(-30, 45); // Foot
        ctx.lineTo(-10, 45);
        ctx.lineTo(-5, 35);
        ctx.fill();

        // Small arms
        ctx.beginPath();
        ctx.moveTo(5, -20);
        ctx.quadraticCurveTo(-15, -15, -10, -5);
        ctx.lineTo(-5, -5);
        ctx.quadraticCurveTo(0, -15, 15, -20);
        ctx.fill();

        // Jagged Dorsal Fins (Stegosaurus style)
        ctx.beginPath();
        // Down the back arch
        for (let i = 0; i < 5; i++) {
          const x = 50 - i * 10;
          const y = -40 + i * 15;
          ctx.moveTo(x, y);
          ctx.lineTo(x + 15, y - 10 + i * 2); // Spikes angling out
          ctx.lineTo(x - 5, y + 10);
        }
        ctx.fill();

        // Solid Glowing Eye (White/Cyan) for silhouette contrast
        ctx.fillStyle = '#E0FFFF';
        ctx.beginPath();
        ctx.moveTo(25, -45);
        ctx.lineTo(28, -42);
        ctx.lineTo(25, -40);
        ctx.fill();

        ctx.scale(1 / scale, 1 / scale);

      } else if (e.type === 'leviathan') {
        ctx.fillStyle = '#00008B';
        for (let i = 0; i < 6; i++) {
          const xOff = i * 25;
          const yOff = Math.sin(time / 300 + i) * 15;
          ctx.beginPath();
          ctx.arc(-40 + xOff, yOff, 20 - i * 2, 0, Math.PI * 2);
          ctx.fill();

          // Spines
          ctx.fillStyle = '#00FFFF';
          ctx.beginPath();
          ctx.moveTo(-40 + xOff, yOff - 20 + i * 2);
          ctx.lineTo(-35 + xOff, yOff - 35 + i * 2);
          ctx.lineTo(-30 + xOff, yOff - 20 + i * 2);
          ctx.fill();
          ctx.fillStyle = '#00008B';
        }
        ctx.fillStyle = '#191970';
        ctx.beginPath();
        ctx.moveTo(-60, 0);
        ctx.lineTo(-20, -25);
        ctx.lineTo(-20, 25);
        ctx.fill();
        ctx.fillStyle = '#00FF00';
        ctx.shadowBlur = 15;
        ctx.shadowColor = '#00FF00';
        ctx.beginPath(); ctx.arc(-45, -8, 5, 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 0;

      } else if (e.type === 'seaSerpent') {
        ctx.fillStyle = '#20B2AA';
        for (let i = 0; i < 10; i++) {
          const xOff = i * 20;
          const yOff = Math.sin(time / 100 + i) * 25; // Violent wave
          ctx.beginPath();
          ctx.arc(-30 + xOff, yOff, 15 - i, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#008B8B';
        ctx.beginPath();
        ctx.moveTo(-50, 0);
        ctx.lineTo(-20, -15);
        ctx.lineTo(-20, 15);
        ctx.fill();
        ctx.fillStyle = '#FF4500';
        ctx.beginPath(); ctx.arc(-40, -5, 4, 0, Math.PI * 2); ctx.fill();

      } else if (e.type === 'dragon') {
        // Cyberpunk Dragon (Teal/Magenta/Dark Blue)
        const flap = Math.sin(time / 100) * 15;
        const scale = e.width / 100;
        ctx.scale(scale, scale);

        // Cybernetic Skeleton/Core
        ctx.fillStyle = '#0F0F2D'; // Deep midnight blue base

        // Tail
        ctx.strokeStyle = '#0F0F2D';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(0, 30);
        ctx.quadraticCurveTo(-30, 50, -10 + Math.sin(time / 200) * 20, 80);
        ctx.stroke();

        // Neon teal spine circuits
        ctx.strokeStyle = '#00FFFF'; // Cyan
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(0, 30);
        ctx.quadraticCurveTo(-30, 50, -10 + Math.sin(time / 200) * 20, 80);
        ctx.stroke();
        ctx.setLineDash([]);

        // Body Plate
        ctx.beginPath();
        ctx.moveTo(0, 30);
        ctx.quadraticCurveTo(-20, 0, 0, -30); // Back arch
        ctx.quadraticCurveTo(20, 0, 0, 30); // Chest
        ctx.fill();
        ctx.strokeStyle = '#FF00FF'; // Magenta panel lines
        ctx.stroke();

        // Tech Neck & Head
        ctx.beginPath();
        ctx.moveTo(0, -30);
        ctx.lineTo(-10, -50);
        ctx.lineTo(-5, -60); // Snout
        ctx.lineTo(10, -50);
        ctx.lineTo(5, -30);
        ctx.fill();
        ctx.stroke(); // Magenta outline

        // Purple glowing jaw/mouth
        ctx.fillStyle = '#8A2BE2';
        ctx.beginPath();
        ctx.moveTo(-10, -50);
        ctx.lineTo(-5, -45 + Math.sin(time / 100) * 2); // Roaring jaw
        ctx.lineTo(5, -45 + Math.sin(time / 100) * 2);
        ctx.fill();

        // Piercing Magenta Eyes
        ctx.fillStyle = '#FF00FF';
        ctx.shadowBlur = 10;
        ctx.shadowColor = '#FF00FF';
        ctx.beginPath(); ctx.arc(-2, -55, 3, 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 0;

        // Cyber Wings (Geometric, Teal/Cyan energy)
        ctx.fillStyle = 'rgba(0, 255, 255, 0.2)'; // Translucent cyan membrane
        ctx.strokeStyle = '#00FFFF'; // Cyan structural struts
        ctx.lineWidth = 2;

        for (let side of [-1, 1]) {
          ctx.save();
          ctx.scale(side, 1);
          // Struts
          ctx.beginPath();
          ctx.moveTo(0, -10);
          ctx.lineTo(30, -30 + flap); // Upper wing joint
          ctx.lineTo(50, -10 + flap * 1.5); // Wing tip
          ctx.lineTo(30, 10 + flap * 0.5); // Lower point
          ctx.lineTo(20, 20); // Base connection
          ctx.fill();
          // Draw struts over membrane
          ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(30, -30 + flap); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(30, -30 + flap); ctx.lineTo(50, -10 + flap * 1.5); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(30, -30 + flap); ctx.lineTo(30, 10 + flap * 0.5); ctx.stroke();
          ctx.restore();
        }

        ctx.scale(1 / scale, 1 / scale);

      } else if (e.type === 'shark') {
        // Current Shark code keeping it as standard Shark
        // Original Shark Re-Implementation
        const bodyGrad = ctx.createLinearGradient(0, -20, 0, 20);
        bodyGrad.addColorStop(0, '#708090'); // Slate Gray top
        bodyGrad.addColorStop(1, '#FFFFFF'); // White belly
        ctx.fillStyle = bodyGrad;

        ctx.beginPath();
        ctx.moveTo(-40, 0); // Nose
        ctx.quadraticCurveTo(-20, -25, 10, -15); // Top arch
        ctx.lineTo(40, -5); // Tail joint top
        ctx.lineTo(55, -20); // Top tail fin
        ctx.lineTo(45, 0); // Tail middle
        ctx.lineTo(55, 20); // Bottom tail fin
        ctx.lineTo(40, 5); // Tail joint bottom
        ctx.quadraticCurveTo(-10, 20, -40, 0); // Bottom arch
        ctx.fill();

        ctx.fillStyle = '#708090'; // Dorsal
        ctx.beginPath(); ctx.moveTo(-5, -20); ctx.lineTo(0, -35); ctx.quadraticCurveTo(15, -25, 10, -15); ctx.fill();

        ctx.fillStyle = '#778899'; // Pectoral
        ctx.beginPath(); ctx.moveTo(0, 15); ctx.lineTo(-5, 35); ctx.quadraticCurveTo(10, 25, 15, 12); ctx.fill();

        ctx.fillStyle = '#000000'; // Eye
        ctx.beginPath(); ctx.arc(-25, -5, 2, 0, Math.PI * 2); ctx.fill();

        ctx.fillStyle = '#8B0000'; // Mouth
        ctx.beginPath(); ctx.moveTo(-35, 8); ctx.quadraticCurveTo(-20, 15, -15, 5); ctx.fill();

      } else if (e.type === 'whale') {
        // Massive Blue Whale Silhouette
        ctx.fillStyle = '#4682B4'; // SteelBlue
        const scale = e.width / 150;
        ctx.scale(scale, scale);

        // Huge Body
        ctx.beginPath();
        ctx.moveTo(-70, 0); // Nose
        ctx.quadraticCurveTo(-30, -40, 30, -20); // Huge back
        ctx.lineTo(70, -5); // Tail joint
        ctx.lineTo(90, -25); // Top fluke
        ctx.lineTo(80, 0);
        ctx.lineTo(90, 25); // Bottom fluke
        ctx.lineTo(70, 5);
        ctx.quadraticCurveTo(0, 30, -70, 0); // Huge underbelly
        ctx.fill();

        // Jaw grooves (Baleen plates representation)
        ctx.strokeStyle = '#2F4F4F';
        ctx.lineWidth = 1;
        for (let i = 0; i < 5; i++) {
          ctx.beginPath();
          ctx.moveTo(-60 + i * 5, 5);
          ctx.lineTo(-40 + i * 10, 20);
          ctx.stroke();
        }

        // Tiny eye
        ctx.fillStyle = 'black';
        ctx.beginPath(); ctx.arc(-50, -5, 1.5, 0, Math.PI * 2); ctx.fill();

        // Pectoral fin (long and sleek)
        ctx.fillStyle = '#4169E1'; // RoyalBlue
        ctx.beginPath();
        ctx.moveTo(-10, 20);
        ctx.quadraticCurveTo(-20, 50, -5, 60);
        ctx.quadraticCurveTo(5, 40, 10, 20);
        ctx.fill();

        // Blowhole Spout (animated)
        if (time % 200 < 50) {
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-30, -35); // Above head
          ctx.quadraticCurveTo(-40, -50 - Math.random() * 10, -50, -60);
          ctx.moveTo(-30, -35);
          ctx.quadraticCurveTo(-20, -50 - Math.random() * 10, -10, -60);
          ctx.stroke();
        }

        ctx.scale(1 / scale, 1 / scale);
      }

      ctx.restore();
    };

    animationFrameId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animationFrameId);
  }, []);

  return (
    <div className="relative flex flex-col items-center justify-center min-h-screen bg-slate-900 p-4">
      {/* HUD */}
      <div className="absolute top-4 left-1/2 -translate-x-1/2 w-full max-w-[800px] flex justify-between items-start px-4 pointer-events-none z-10">
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2 bg-black/50 p-2 rounded-lg text-white">
            <Heart className="text-red-500 fill-red-500" />
            <div className="w-48 h-4 bg-gray-700 rounded-full overflow-hidden">
              <div
                className="h-full bg-red-500 transition-all duration-200"
                style={{ width: `${(hp / PLAYER_MAX_HP) * 100}%` }}
              />
            </div>
            <span>{hp}/{PLAYER_MAX_HP}</span>
          </div>
        </div>

        <div className="flex items-center gap-2 bg-black/50 p-2 rounded-lg text-white pointer-events-auto">
          <div
            onClick={() => switchWeapon('trident')}
            className={`p-2 rounded cursor-pointer transition-colors hover:bg-white/10 ${currentWeapon === 'trident' ? 'bg-blue-600 hover:bg-blue-500' : 'bg-transparent'}`}
          >
            <span className="text-xs font-bold block text-center">1</span>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#FFD700" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-crosshair"><circle cx="12" cy="12" r="10" /><line x1="22" x2="18" y1="12" y2="12" /><line x1="6" x2="2" y1="12" y2="12" /><line x1="12" x2="12" y1="6" y2="2" /><line x1="12" x2="12" y1="22" y2="18" /></svg>
          </div>
          <div
            onClick={() => switchWeapon('sword')}
            className={`p-2 rounded cursor-pointer transition-colors hover:bg-white/10 ${currentWeapon === 'sword' ? 'bg-blue-600 hover:bg-blue-500' : 'bg-transparent'}`}
          >
            <span className="text-xs font-bold block text-center">2</span>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#FFD700" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-sword"><path d="M20.94 15.23A6.66 6.66 0 0 0 16 10a6.66 6.66 0 0 0-4.94 5.23L2 22l7-7 7-7 7 7-7 7z" /></svg>
          </div>
          <div
            onClick={() => switchWeapon('arrow')}
            className={`p-2 rounded cursor-pointer transition-colors hover:bg-white/10 ${currentWeapon === 'arrow' ? 'bg-blue-600 hover:bg-blue-500' : 'bg-transparent'}`}
          >
            <span className="text-xs font-bold block text-center">3</span>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#FFD700" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-arrow-up-right"><path d="M7 7h10v10" /><path d="M7 17 17 7" /></svg>
          </div>
        </div>
      </div>

      {/* Depth & Score HUD */}
      {gameState === 'playing' && (
        <div className="absolute top-4 left-4 right-4 flex justify-between px-4" style={{ pointerEvents: 'none' }}>
          <div className="text-2xl font-bold bg-black/50 px-4 py-2 rounded-lg border border-cyan-500 shadow-[0_0_10px_rgba(0,255,255,0.5)]">
            Score: {score}
          </div>
          <div className="text-2xl font-bold bg-black/50 px-4 py-2 rounded-lg border border-cyan-500 shadow-[0_0_10px_rgba(0,255,255,0.5)] text-cyan-400">
            Depth: {depth}m / {TARGET_DEPTH}m
          </div>
        </div>
      )}

      {/* Canvas */}
      <canvas
        ref={canvasRef}
        width={CANVAS_WIDTH}
        height={CANVAS_HEIGHT}
        className="border-4 border-blue-900 rounded-lg shadow-2xl bg-black cursor-crosshair"
      />

      {/* Overlays */}
      {gameState === 'start' && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/80 z-20">
          <div className="text-center text-white p-8 max-w-md">
            <h1 className="text-5xl font-bold mb-4 text-blue-400 font-serif">CoastalCastle</h1>
            <p className="mb-6 text-gray-300">
              Journey beneath the surface to the Golden Castle.
              Defeat the sea monsters guarding the abyss.
            </p>
            <div className="grid grid-cols-2 gap-4 text-left mb-8 text-sm bg-blue-900/30 p-4 rounded">
              <div><span className="font-bold text-yellow-400">WASD</span> to Move</div>
              <div><span className="font-bold text-yellow-400">Mouse</span> to Aim</div>
              <div><span className="font-bold text-yellow-400">Click</span> to Attack</div>
              <div><span className="font-bold text-yellow-400">1, 2, 3</span> to Switch Weapons</div>
            </div>
            <button
              onClick={startGame}
              className="px-8 py-3 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-full text-xl transition-all transform hover:scale-105"
            >
              Dive In
            </button>
          </div>
        </div>
      )}

      {gameState === 'gameover' && (
        <div className="absolute inset-0 flex items-center justify-center bg-red-900/80 z-20">
          <div className="text-center text-white">
            <Skull size={64} className="mx-auto mb-4 text-red-300" />
            <h2 className="text-4xl font-bold mb-2">Defeated</h2>
            <p className="text-xl mb-6">The abyss has claimed you.</p>
            <p className="text-2xl font-mono mb-8">Final Score: {score}</p>
            <button
              onClick={startGame}
              className="px-8 py-3 bg-white text-red-900 font-bold rounded-full hover:bg-gray-200 transition-all"
            >
              Try Again
            </button>
          </div>
        </div>
      )}

      {gameState === 'victory' && (
        <div className="absolute inset-0 flex items-center justify-center bg-yellow-900/80 z-20">
          <div className="text-center text-white">
            <Shield size={64} className="mx-auto mb-4 text-yellow-300" />
            <h2 className="text-4xl font-bold mb-2">Victory!</h2>
            <p className="text-xl mb-6">You have reached the Golden Castle!</p>
            <p className="text-2xl font-mono mb-8">Final Score: {score}</p>
            <button
              onClick={startGame}
              className="px-8 py-3 bg-yellow-500 text-black font-bold rounded-full hover:bg-yellow-400 transition-all"
            >
              Play Again
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default GameCanvas;

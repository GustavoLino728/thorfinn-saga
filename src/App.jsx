import React, { useRef, useEffect, useState } from 'react';
import { Sword, Skull, Heart, Zap, RefreshCw, Trophy, Plus, Target, Wind, Activity, Shield, Cross, Crown, MousePointer2, Pause } from 'lucide-react';

export default function ThorfinnAction() {
  const canvasRef = useRef(null);
  
  // UI States
  const [uiState, setUiState] = useState('MENU'); // MENU, WEAPON_SELECT, PLAYING, LEVEL_UP, GAMEOVER, PAUSED
  const [score, setScore] = useState(0);
  const [health, setHealth] = useState(120); 
  const [maxHealth, setMaxHealth] = useState(120);
  const [rage, setRage] = useState(0);
  const [bossHealth, setBossHealth] = useState(0);
  const [bossMaxHealth, setBossMaxHealth] = useState(0);
  
  // RPG States
  const [xp, setXp] = useState(0);
  const [level, setLevel] = useState(1);
  const [skillPoints, setSkillPoints] = useState(0);
  
  const skillPointsRef = useRef(0);

  const [attributes, setAttributes] = useState({
    strength: 1,     
    agility: 1,      
    vitality: 1,     
    reach: 1,        
    regeneration: 1, 
    hasRevive: false,
    revivePurchased: false
  });

  // LOGIC Refs
  const gameStateRef = useRef('MENU');
  const gameLoopRef = useRef(null);
  const keysRef = useRef({});
  const mouseRef = useRef({ x: 0, y: 0 });
  
  // Controle de Jogo
  const gameRef = useRef({
    level: 1,           
    bossPending: false, 
    bossActive: false,  
    bossType: null      
  });

  // Entidades
  const playerRef = useRef({
    x: 400, y: 300, 
    radius: 15, 
    baseSpeed: 4.5, 
    speed: 4.5, 
    angle: 0,
    weapon: 'GUNS', // 'GUNS' ou 'DAGGERS'
    
    // Combat
    damage: 15, 
    reachMult: 1.15, 
    gunSide: 1, 
    
    // Health & Revive Logic
    hp: 120,         
    maxHp: 120,      
    regenRate: 1,    
    regenTimer: 0,   
    hasReviveItem: false,
    pendingReviveBlast: false,
    
    // Status
    isDashing: false,
    dashCooldown: 0,
    isAttacking: false,
    attackCooldown: 0,
    attackDuration: 0,
    throwCooldown: 0,

    invincible: 0,
    rageValue: 0,        
    isRageMode: false,
    
    // RPG Logic
    currentXp: 0,
    xpToNextLevel: 100
  });
  
  const enemiesRef = useRef([]);
  const particlesRef = useRef([]);
  const projectilesRef = useRef([]);
  const waveRef = useRef(1);

  useEffect(() => {
    skillPointsRef.current = skillPoints;
  }, [skillPoints]);

  // --- CONTROLES ---
  useEffect(() => {
    const handleKeyDown = (e) => { 
      keysRef.current[e.code] = true; 

      if (e.code === 'Space' && gameStateRef.current === 'PLAYING') {
        const p = playerRef.current;
        if (p.rageValue >= 100 && !p.isRageMode) {
          p.isRageMode = true;
          createShockwave(p.x, p.y, '#ef4444');
        }
      }
      
      if (e.code === 'KeyC') {
        if (gameStateRef.current === 'PLAYING' && skillPointsRef.current > 0) {
            toggleLevelUpMenu();
        } else if (gameStateRef.current === 'LEVEL_UP') {
            toggleLevelUpMenu();
        }
      }

      // NOVO: Atalho para Pausar com ESC
      if (e.code === 'Escape') {
        if (gameStateRef.current === 'PLAYING' || gameStateRef.current === 'PAUSED') {
            togglePauseMenu();
        }
      }
    };
    
    const handleKeyUp = (e) => { keysRef.current[e.code] = false; };
    
    const handleMouseMove = (e) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;
      mouseRef.current = {
        x: (e.clientX - rect.left) * scaleX,
        y: (e.clientY - rect.top) * scaleY
      };
    };

    const handleMouseDown = (e) => {
      if (gameStateRef.current === 'PLAYING') {
         const p = playerRef.current;
         
         // --- LÓGICA DE ARMAS ---
         if (p.weapon === 'GUNS') {
             // Botão Esquerdo: Tiro Rápido
             if (e.button === 0) {
               if (p.attackCooldown <= 0 && !p.isDashing) {
                  p.isAttacking = true;
                  p.attackCooldown = p.isRageMode ? 4 : 8; 
                  shootProjectile(p, 'light');
               }
             }
             // Botão Direito: Tiro Pesado
             if (e.button === 2) {
               if (p.throwCooldown <= 0) {
                 shootProjectile(p, 'heavy');
                 p.throwCooldown = p.isRageMode ? 20 : 50; 
               }
             }
         } else {
             // WEAPON: DAGGERS
             // Botão Esquerdo: Slash Melee
             if (e.button === 0) {
                const cooldownTime = p.isRageMode ? 10 : 20; 
                if (p.attackCooldown <= 0 && !p.isDashing) {
                   p.isAttacking = true;
                   p.attackDuration = 10; // Duração do hitbox melee
                   p.attackCooldown = cooldownTime;
                   createSlashEffect(p.x, p.y, p.angle, p.isRageMode);
                }
             }
             // Botão Direito: Arremessar Adaga
             if (e.button === 2) {
               if (p.throwCooldown <= 0) {
                 throwDaggerProjectile(p);
                 // Cooldown igual ao heavy shot para balancear, ou um pouco menor
                 p.throwCooldown = p.isRageMode ? 15 : 30; 
               }
             }
         }
      }
    };
    
    const handleContextMenu = (e) => e.preventDefault();

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('contextmenu', handleContextMenu);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('contextmenu', handleContextMenu);
      if (gameLoopRef.current) cancelAnimationFrame(gameLoopRef.current);
    };
  }, []);

  // --- COMBAT ACTIONS ---

  // Tiro das Pistolas
  const shootProjectile = (p, type) => {
    const isHeavy = type === 'heavy';
    let spawnOffset = 0;
    if (!isHeavy) {
        spawnOffset = p.gunSide * 8; 
        p.gunSide *= -1; 
    }

    const spawnX = p.x + Math.cos(p.angle) * 15 - Math.sin(p.angle) * spawnOffset;
    const spawnY = p.y + Math.sin(p.angle) * 15 + Math.cos(p.angle) * spawnOffset;

    const speed = isHeavy ? 20 : 12;
    // Buff: Light shot agora dá 100% do dano (antes 0.6)
    const damage = isHeavy ? p.damage * 4 : p.damage; 
    const radius = isHeavy ? 6 : 3;
    const life = 60 + (p.reachMult * 10);
    const color = isHeavy ? '#f59e0b' : '#fef08a';

    projectilesRef.current.push({
      x: spawnX, y: spawnY,
      vx: Math.cos(p.angle) * speed,
      vy: Math.sin(p.angle) * speed,
      damage: damage,
      angle: p.angle,
      life: life,
      radius: radius,
      color: color,
      isEnemy: false,
      type: 'BULLET'
    });

    createSpark(spawnX, spawnY, p.angle, isHeavy);
  };

  // Arremesso de Adaga
  const throwDaggerProjectile = (p) => {
    projectilesRef.current.push({
      x: p.x, 
      y: p.y,
      vx: Math.cos(p.angle) * 14,
      vy: Math.sin(p.angle) * 14,
      damage: p.damage * 1.5, // Um pouco mais forte que tiro normal
      angle: p.angle,
      life: 50,
      radius: 4,
      isEnemy: false,
      type: 'DAGGER' // Para desenhar diferente
    });
  };

  const createSpark = (x, y, angle, big) => {
      const count = big ? 5 : 2;
      for(let i=0; i<count; i++) {
          particlesRef.current.push({
              x: x, y: y,
              vx: Math.cos(angle + (Math.random()-0.5)) * (big ? 5 : 3),
              vy: Math.sin(angle + (Math.random()-0.5)) * (big ? 5 : 3),
              life: 5,
              color: '#ffffff',
              size: big ? 2 : 1
          })
      }
  };

  // --- UTILS ---
  const gainXp = (amount) => {
    const p = playerRef.current;
    const g = gameRef.current;
    
    p.currentXp += amount;
    
    if (p.currentXp >= p.xpToNextLevel) {
      p.currentXp -= p.xpToNextLevel;
      p.xpToNextLevel = Math.floor(p.xpToNextLevel * 1.2);
      g.level += 1;
      setLevel(g.level);
      setSkillPoints(s => s + 1);
      createLevelUpEffect(p.x, p.y);
      if (g.level % 10 === 0) g.bossPending = true;
    }
    setXp(p.currentXp);
  };

  const upgradeAttribute = (type) => {
    const cost = type === 'revive' ? 3 : 1;
    if (skillPoints < cost) return;
    
    const p = playerRef.current;
    
    if (type === 'revive') {
        if (attributes.revivePurchased) return; 
        p.hasReviveItem = true;
        setAttributes(prev => ({ ...prev, hasRevive: true, revivePurchased: true }));
    } else {
        setAttributes(prev => ({ ...prev, [type]: prev[type] + 1 }));
    }

    setSkillPoints(s => s - cost);

    if (type === 'strength') p.damage += 5; 
    else if (type === 'agility') p.baseSpeed += 0.5;
    else if (type === 'vitality') {
        const hpIncrease = 20;
        p.maxHp += hpIncrease;
        p.hp += hpIncrease; 
        setMaxHealth(p.maxHp);
        setHealth(p.hp);
    }
    else if (type === 'reach') p.reachMult += 0.15;
    else if (type === 'regeneration') p.regenRate += 1;
  };
  
  const toggleLevelUpMenu = () => {
    if (gameStateRef.current === 'LEVEL_UP') {
      setUiState('PLAYING');
      gameStateRef.current = 'PLAYING';
      loop();
    } else {
      setUiState('LEVEL_UP');
      gameStateRef.current = 'LEVEL_UP';
    }
  };

  const togglePauseMenu = () => {
    if (gameStateRef.current === 'PAUSED') {
      setUiState('PLAYING');
      gameStateRef.current = 'PLAYING';
      loop();
    } else if (gameStateRef.current === 'PLAYING') {
      setUiState('PAUSED');
      gameStateRef.current = 'PAUSED';
    }
  };

  const quitToMenu = () => {
    setUiState('MENU');
    gameStateRef.current = 'MENU';
  };

  const spawnBoss = (p, canvas) => {
    const isMage = Math.random() > 0.5;
    const g = gameRef.current;
    const bossHp = 1000 + (g.level * 100);
    
    enemiesRef.current.push({
        x: canvas.width / 2, 
        y: -150, 
        radius: isMage ? 25 : 40,
        speed: isMage ? 2 : 3.5,
        hp: bossHp, maxHp: bossHp,
        type: isMage ? 'BOSS_MAGE' : 'BOSS_WARRIOR',
        color: isMage ? '#7e22ce' : '#eab308', 
        score: 5000, xp: 1000,
        actionTimer: 0, dashCooldown: 0, summonCooldown: 0
    });

    g.bossActive = true;
    g.bossType = isMage ? 'MAGE' : 'WARRIOR';
    g.bossPending = false;
    setBossHealth(bossHp);
    setBossMaxHealth(bossHp);
  };

  const spawnNormalEnemy = (canvas, level, x = null, y = null) => {
      let ex = x, ey = y;
      if (ex === null) {
          if (Math.random() < 0.5) {
            ex = Math.random() < 0.5 ? -50 : canvas.width + 50;
            ey = Math.random() * canvas.height;
          } else {
            ex = Math.random() * canvas.width;
            ey = Math.random() < 0.5 ? -50 : canvas.height + 50;
          }
      }

      const rand = Math.random();
      let type = 'SOLDIER';
      let baseSpd = 1.5 + (level * 0.1);
      let stats = { radius: 12, speed: baseSpd, hp: 10 + (level*2), color: '#991b1b', score: 10, xp: 10 };

      if (rand > 0.95) {
        type = 'JOMSVIKING';
        stats = { radius: 25, speed: baseSpd * 0.5, hp: 120 + (level*5), color: '#064e3b', score: 100, xp: 50 };
      } else if (rand > 0.85) {
        type = 'TANK';
        stats = { radius: 18, speed: baseSpd * 0.7, hp: 40 + (level*3), color: '#7f1d1d', score: 30, xp: 20 };
      } else if (rand > 0.70) {
        type = 'SCOUT';
        stats = { radius: 10, speed: baseSpd * 1.5, hp: 10 + level, color: '#7e22ce', score: 20, xp: 15 };
      }

      enemiesRef.current.push({ x: ex, y: ey, ...stats, type: type, maxHp: stats.hp });
  };

  const createSlashEffect = (x, y, angle, big = false) => {
    const count = big ? 10 : 5;
    const speed = big ? 8 : 5;
    for (let i = 0; i < count; i++) {
      particlesRef.current.push({
        x: x + Math.cos(angle) * 20,
        y: y + Math.sin(angle) * 20,
        vx: Math.cos(angle + (Math.random() - 0.5)) * speed,
        vy: Math.sin(angle + (Math.random() - 0.5)) * speed,
        life: 10,
        color: big ? '#fca5a5' : '#e2e8f0', 
        size: big ? 4 : 2
      });
    }
  };

  const createBlood = (x, y, amount, color) => {
    for (let i = 0; i < amount; i++) {
      particlesRef.current.push({
        x: x, y: y,
        vx: (Math.random() - 0.5) * 6,
        vy: (Math.random() - 0.5) * 6,
        life: 20 + Math.random() * 20,
        color: color,
        size: 3 + Math.random() * 3
      });
    }
  };

  const createShockwave = (x, y, color = '#ef4444') => {
    for (let i = 0; i < 360; i += 10) {
      const rad = (i * Math.PI) / 180;
      particlesRef.current.push({
        x: x, y: y,
        vx: Math.cos(rad) * 8,
        vy: Math.sin(rad) * 8,
        life: 30,
        color: color,
        size: 4
      });
    }
  };
  
  const createLevelUpEffect = (x, y) => {
     for (let i = 0; i < 20; i++) {
      particlesRef.current.push({
        x: x, y: y,
        vx: (Math.random() - 0.5) * 2,
        vy: -Math.random() * 5,
        life: 60,
        color: '#fbbf24',
        size: 4
      });
    }
  };

  const triggerRevive = () => {
      const p = playerRef.current;
      p.hasReviveItem = false;
      p.pendingReviveBlast = true; 
      p.hp = p.maxHp;
      p.invincible = 120;
      p.isRageMode = true;
      p.rageValue = 100;
      setAttributes(prev => ({ ...prev, hasRevive: false })); 
      setHealth(p.maxHp);
      setRage(100);
      createShockwave(p.x, p.y, '#ffffff'); 
      createLevelUpEffect(p.x, p.y);
  };

  const performReviveBlast = () => {
      const p = playerRef.current;
      enemiesRef.current = enemiesRef.current.filter(enemy => {
          if (enemy.type.includes('BOSS')) return true; 
          const dist = Math.hypot(p.x - enemy.x, p.y - enemy.y);
          if (dist < 300) { 
              createBlood(enemy.x, enemy.y, 10, '#ffffff');
              return false; 
          }
          return true;
      });
  };

  // --- GAMEPLAY CONTROL ---
  
  // Inicializa com a arma escolhida
  const startGame = (selectedWeapon) => {
    gameStateRef.current = 'PLAYING';
    waveRef.current = 1;
    
    gameRef.current = { level: 1, bossPending: false, bossActive: false, bossType: null };

    playerRef.current = { 
      x: 400, y: 300, radius: 15, 
      baseSpeed: 4.5, speed: 4.5, 
      angle: 0, isDashing: false, dashCooldown: 0, 
      isAttacking: false, attackCooldown: 0, attackDuration: 0, 
      throwCooldown: 0,
      invincible: 0, rageValue: 0, isRageMode: false,
      damage: 15, reachMult: 1.15,
      currentXp: 0, xpToNextLevel: 100,
      gunSide: 1,
      hp: 120, maxHp: 120, regenRate: 1, regenTimer: 0,
      hasReviveItem: false, pendingReviveBlast: false,
      weapon: selectedWeapon // Define a arma aqui
    };
    
    enemiesRef.current = [];
    particlesRef.current = [];
    projectilesRef.current = [];

    setUiState('PLAYING');
    setScore(0);
    setHealth(120);
    setMaxHealth(120);
    setRage(0);
    setXp(0);
    setLevel(1);
    setSkillPoints(0);
    setAttributes({ strength: 1, agility: 1, vitality: 1, reach: 1, regeneration: 1, hasRevive: false, revivePurchased: false });
    setBossHealth(0);

    if (gameLoopRef.current) cancelAnimationFrame(gameLoopRef.current);
    loop();
  };

  const loop = () => {
    if (gameStateRef.current === 'PLAYING') {
      update();
      draw();
      gameLoopRef.current = requestAnimationFrame(loop);
    } else if (gameStateRef.current === 'GAMEOVER') {
      draw();
    } else if (gameStateRef.current === 'LEVEL_UP' || gameStateRef.current === 'PAUSED') {
      draw(); 
    }
  };

  const update = () => {
    const p = playerRef.current;
    const g = gameRef.current;
    const canvas = canvasRef.current;
    if (!canvas) return;

    // Rage & Regen
    if (p.isRageMode) {
      p.rageValue -= 0.5;
      if (p.rageValue <= 0) { p.rageValue = 0; p.isRageMode = false; }
      setRage(p.rageValue);
    }
    if (p.regenRate > 0 && p.hp < p.maxHp && gameStateRef.current === 'PLAYING') {
      p.regenTimer++;
      if (p.regenTimer >= 60) {
        p.regenTimer = 0;
        p.hp = Math.min(p.maxHp, p.hp + p.regenRate);
        setHealth(p.hp);
      }
    }

    // Player Movement
    let dx = 0, dy = 0;
    if (keysRef.current['KeyW'] || keysRef.current['ArrowUp']) dy -= 1;
    if (keysRef.current['KeyS'] || keysRef.current['ArrowDown']) dy += 1;
    if (keysRef.current['KeyA'] || keysRef.current['ArrowLeft']) dx -= 1;
    if (keysRef.current['KeyD'] || keysRef.current['ArrowRight']) dx += 1;

    if ((keysRef.current['ShiftLeft'] || keysRef.current['ShiftRight']) && p.dashCooldown <= 0 && (dx !== 0 || dy !== 0)) {
      p.isDashing = true;
      p.dashCooldown = p.isRageMode ? 30 : 60;
      p.invincible = 15;
      for(let i=0; i<8; i++) {
        particlesRef.current.push({
            x: p.x, y: p.y,
            vx: -dx * 3 + (Math.random()-0.5), vy: -dy * 3 + (Math.random()-0.5),
            life: 20, color: p.isRageMode ? '#ef4444' : '#60a5fa', size: 3
        });
      }
    }

    if (dx !== 0 || dy !== 0) {
      const length = Math.sqrt(dx * dx + dy * dy);
      let currentSpeed = p.baseSpeed;
      if (p.isDashing) currentSpeed *= 3;
      if (p.isRageMode) currentSpeed *= 1.5;
      p.x += (dx / length) * currentSpeed;
      p.y += (dy / length) * currentSpeed;
    }

    p.x = Math.max(p.radius, Math.min(canvas.width - p.radius, p.x));
    p.y = Math.max(p.radius, Math.min(canvas.height - p.radius, p.y));

    if (p.isDashing && p.invincible <= 5) p.isDashing = false;
    if (p.dashCooldown > 0) p.dashCooldown--;
    if (p.attackCooldown > 0) p.attackCooldown--;
    if (p.throwCooldown > 0) p.throwCooldown--;
    if (p.attackDuration > 0) p.attackDuration--;
    if (p.invincible > 0) p.invincible--;

    p.angle = Math.atan2(mouseRef.current.y - p.y, mouseRef.current.x - p.x);

    // Projectiles Update
    for (let i = projectilesRef.current.length - 1; i >= 0; i--) {
      const proj = projectilesRef.current[i];
      proj.x += proj.vx;
      proj.y += proj.vy;
      proj.life--;
      
      if (proj.isEnemy) {
          const distToPlayer = Math.hypot(proj.x - p.x, proj.y - p.y);
          if (distToPlayer < p.radius + proj.radius && p.invincible <= 0) {
              p.hp -= proj.damage;
              setHealth(p.hp);
              p.invincible = 20;
              createBlood(p.x, p.y, 5, '#ef4444');
              if (p.hp <= 0) {
                if (p.hasReviveItem) triggerRevive();
                else { p.hp = 0; gameStateRef.current = 'GAMEOVER'; setUiState('GAMEOVER'); }
              }
              projectilesRef.current.splice(i, 1);
              continue;
          }
      }
      
      if (proj.life <= 0 || proj.x < 0 || proj.x > canvas.width || proj.y < 0 || proj.y > canvas.height) {
        projectilesRef.current.splice(i, 1);
      }
    }

    // Spawn Logic
    if (g.bossPending) {
        if (enemiesRef.current.length === 0) spawnBoss(p, canvas);
    } else if (g.bossActive) {
        // No spawn
    } else {
        if (Math.random() < 0.02 + (waveRef.current * 0.005)) {
            spawnNormalEnemy(canvas, g.level);
        }
    }
    if (Math.random() < 0.001) waveRef.current++;

    // Enemy Loop
    for (let i = enemiesRef.current.length - 1; i >= 0; i--) {
      const enemy = enemiesRef.current[i];
      let enemyDied = false;

      // Boss AI
      if (enemy.type.includes('BOSS')) {
          if (enemy.y < 100) enemy.y += 2; 
          else {
              if (enemy.type === 'BOSS_WARRIOR') {
                  const distToPlayer = Math.hypot(p.x - enemy.x, p.y - enemy.y);
                  if (enemy.dashCooldown > 0) enemy.dashCooldown--;
                  if (distToPlayer < 200 && enemy.dashCooldown <= 0) {
                      enemy.speed = 10; enemy.dashCooldown = 120;
                  } else {
                      const angle = Math.atan2(p.y - enemy.y, p.x - enemy.x);
                      enemy.x += Math.cos(angle) * enemy.speed;
                      enemy.y += Math.sin(angle) * enemy.speed;
                      if (enemy.speed > 3.5) enemy.speed *= 0.95;
                      else enemy.speed = 3.5;
                  }
              }
              else if (enemy.type === 'BOSS_MAGE') {
                  const distToPlayer = Math.hypot(p.x - enemy.x, p.y - enemy.y);
                  if (distToPlayer < 250) {
                      const escapeAngle = Math.atan2(p.y - enemy.y, p.x - enemy.x) + Math.PI;
                      enemy.x += Math.cos(escapeAngle) * 2;
                      enemy.y += Math.sin(escapeAngle) * 2;
                  } else {
                      const angle = Math.atan2(p.y - enemy.y, p.x - enemy.x);
                      enemy.x += Math.cos(angle) * 0.5;
                      enemy.y += Math.sin(angle) * 0.5;
                  }
                  if (enemy.summonCooldown > 0) enemy.summonCooldown--;
                  else {
                      enemy.summonCooldown = 300;
                      for(let k=0; k<3; k++) spawnNormalEnemy(canvas, g.level, enemy.x, enemy.y);
                  }
                  if (enemy.actionTimer > 0) enemy.actionTimer--;
                  else {
                      enemy.actionTimer = 90;
                      const angleToP = Math.atan2(p.y - enemy.y, p.x - enemy.x);
                      projectilesRef.current.push({
                          x: enemy.x, y: enemy.y,
                          vx: Math.cos(angleToP) * 6, vy: Math.sin(angleToP) * 6,
                          damage: 30, angle: angleToP, life: 120, radius: 8,
                          isEnemy: true, color: '#9333ea'
                      });
                  }
              }
          }
      } else {
          const angle = Math.atan2(p.y - enemy.y, p.x - enemy.x);
          enemy.x += Math.cos(angle) * enemy.speed;
          enemy.y += Math.sin(angle) * enemy.speed;
      }

      // 1. Colisão Player
      const dist = Math.hypot(p.x - enemy.x, p.y - enemy.y);
      if (dist < p.radius + enemy.radius && p.invincible <= 0) {
        let damage = 20;
        if (enemy.type === 'JOMSVIKING') damage = 40;
        if (enemy.type.includes('BOSS')) damage = 50;
        
        p.hp -= damage;
        if (p.hp <= 0) {
            if (p.hasReviveItem) triggerRevive();
            else { p.hp = 0; gameStateRef.current = 'GAMEOVER'; setUiState('GAMEOVER'); }
        }
        setHealth(p.hp);
        p.invincible = 30;
        createBlood(p.x, p.y, 10, '#ef4444');
        
        if (!enemy.type.includes('BOSS')) {
            enemyDied = true;
        } else {
            const pushAngle = Math.atan2(enemy.y - p.y, enemy.x - p.x);
            enemy.x += Math.cos(pushAngle) * 50;
            enemy.y += Math.sin(pushAngle) * 50;
        }
      }

      // 2. Melee Hit (Apenas se usar ADAGAS)
      if (p.weapon === 'DAGGERS' && !enemyDied && p.attackDuration > 0) {
        const enemyDist = Math.hypot(enemy.x - p.x, enemy.y - p.y);
        const angleToEnemy = Math.atan2(enemy.y - p.y, enemy.x - p.x);
        let angleDiff = angleToEnemy - p.angle;
        while (angleDiff <= -Math.PI) angleDiff += Math.PI*2;
        while (angleDiff > Math.PI) angleDiff -= Math.PI*2;

        const baseRange = 70 * p.reachMult;
        const hitRange = p.isRageMode ? baseRange * 1.5 : baseRange;
        const hitAngle = p.isRageMode ? 1.8 : 1.2; // Arco maior

        if (enemyDist < hitRange && Math.abs(angleDiff) < hitAngle) {
          let dmg = p.damage * 1.5; // Adagas dão mais dano melee
          if(p.isRageMode) dmg *= 1.5;
          enemy.hp -= dmg;
          createBlood(enemy.x, enemy.y, 3, '#fca5a5');
          const knockback = enemy.type.includes('BOSS') ? 2 : (p.isRageMode ? 40 : 20);
          enemy.x += Math.cos(p.angle) * knockback;
          enemy.y += Math.sin(p.angle) * knockback;
          if (enemy.hp <= 0) enemyDied = true;
        }
      }

      // 3. Projectile Hit
      if (!enemyDied) {
        for (let j = projectilesRef.current.length - 1; j >= 0; j--) {
            const proj = projectilesRef.current[j];
            if (proj.isEnemy) continue;

            const distProj = Math.hypot(proj.x - enemy.x, proj.y - enemy.y);
            if (distProj < enemy.radius + proj.radius + 5) {
                enemy.hp -= proj.damage;
                createBlood(enemy.x, enemy.y, 3, '#e2e8f0');
                projectilesRef.current.splice(j, 1);
                enemy.x += Math.cos(proj.angle) * 2;
                enemy.y += Math.sin(proj.angle) * 2;
                if (enemy.hp <= 0) enemyDied = true;
                break;
            }
        }
      }

      if (enemyDied) {
        enemiesRef.current.splice(i, 1);
        setScore(prev => prev + enemy.score);
        gainXp(enemy.xp);
        if (enemy.type.includes('BOSS')) {
            g.bossActive = false;
            setBossHealth(0);
            p.hp = p.maxHp;
            setHealth(p.maxHp);
            createShockwave(enemy.x, enemy.y, '#fbbf24');
        }
        if (!p.isRageMode) {
            const rageGain = enemy.type.includes('BOSS') ? 100 : (enemy.type === 'JOMSVIKING' ? 20 : 5);
            p.rageValue = Math.min(100, p.rageValue + rageGain);
            setRage(p.rageValue);
        }
        createBlood(enemy.x, enemy.y, 15, '#991b1b');
      } else {
          if (enemy.type.includes('BOSS')) setBossHealth(enemy.hp);
      }
    }

    if (p.pendingReviveBlast) {
        performReviveBlast();
        p.pendingReviveBlast = false;
    }

    for (let i = particlesRef.current.length - 1; i >= 0; i--) {
      const part = particlesRef.current[i];
      part.x += part.vx; part.y += part.vy; part.life--; part.size *= 0.95;
      if (part.life <= 0) particlesRef.current.splice(i, 1);
    }
  };

  const draw = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const p = playerRef.current;
    
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#334155'; ctx.lineWidth = 1; ctx.beginPath();
    for (let i = 0; i < canvas.width; i += 50) { ctx.moveTo(i, 0); ctx.lineTo(i, canvas.height); }
    for (let i = 0; i < canvas.height; i += 50) { ctx.moveTo(0, i); ctx.lineTo(canvas.width, i); }
    ctx.stroke();

    if (p.isRageMode) {
        ctx.save(); ctx.translate(p.x, p.y);
        ctx.fillStyle = `rgba(239, 68, 68, ${0.3 + Math.random() * 0.2})`;
        ctx.beginPath(); ctx.arc(0, 0, p.radius * 2.5, 0, Math.PI*2); ctx.fill();
        ctx.restore();
    }

    particlesRef.current.forEach(part => {
      ctx.fillStyle = part.color;
      ctx.beginPath(); ctx.arc(part.x, part.y, part.size, 0, Math.PI * 2); ctx.fill();
    });

    projectilesRef.current.forEach(proj => {
      ctx.save();
      ctx.translate(proj.x, proj.y);
      if (!proj.isEnemy) {
          ctx.rotate(proj.angle);
          ctx.fillStyle = proj.color;
          if (proj.type === 'DAGGER') {
             // Desenha Adaga
             ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(-4, 3); ctx.lineTo(-4, -3); ctx.fill();
          } else {
             // Desenha Bala
             if (proj.radius > 4) { ctx.beginPath(); ctx.rect(-6, -3, 12, 6); ctx.fill(); } 
             else { ctx.beginPath(); ctx.rect(-4, -2, 8, 4); ctx.fill(); }
          }
      } else {
          ctx.fillStyle = proj.color || '#9333ea';
          ctx.beginPath(); ctx.arc(0,0, proj.radius, 0, Math.PI*2); ctx.fill();
      }
      ctx.restore();
    });

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    ctx.fillStyle = p.invincible > 0 ? '#ffffff' : (p.isRageMode ? '#ef4444' : '#fbbf24');
    ctx.beginPath(); ctx.arc(0, 0, p.radius, 0, Math.PI * 2); ctx.fill();
    
    if (p.hasReviveItem) {
        ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, p.radius + 5, 0, Math.PI * 2); ctx.stroke();
    }

    if (p.isRageMode) {
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(5, -4, 2, 0, Math.PI*2); ctx.fill();
        ctx.beginPath(); ctx.arc(5, 4, 2, 0, Math.PI*2); ctx.fill();
    }

    // DRAW WEAPON
    ctx.fillStyle = p.isRageMode ? '#fee2e2' : '#e2e8f0';
    if (p.weapon === 'GUNS') {
        ctx.fillStyle = p.isRageMode ? '#fee2e2' : '#94a3b8'; 
        ctx.fillRect(10, -10, 15, 5); 
        ctx.fillRect(10, 5, 15, 5);
    } else {
        // Daggers
        ctx.fillRect(8, -10, p.isRageMode ? 20 : 15, 4);
        ctx.fillRect(8, 6, p.isRageMode ? 20 : 15, 4);
        
        // Visual Slash
        if (p.attackDuration > 0) {
            ctx.strokeStyle = p.isRageMode ? 'rgba(255, 100, 100, 0.9)' : 'rgba(255,255,255,0.8)';
            ctx.lineWidth = p.isRageMode ? 5 : 3;
            ctx.beginPath();
            const arcSize = p.isRageMode ? 1.0 : 0.6;
            const radius = 40 + (p.reachMult - 1) * 20 + (p.isRageMode ? 20 : 0);
            ctx.arc(0, 0, radius, -arcSize, arcSize);
            ctx.stroke();
        }
    }

    ctx.restore();

    enemiesRef.current.forEach(enemy => {
      ctx.save();
      ctx.translate(enemy.x, enemy.y);
      
      if (enemy.type === 'BOSS_WARRIOR') {
          ctx.fillStyle = enemy.color;
          ctx.fillRect(-25, -25, 50, 50); 
          ctx.fillStyle = '#fbbf24';
          ctx.beginPath(); ctx.moveTo(-10, -35); ctx.lineTo(0, -25); ctx.lineTo(10, -35); ctx.lineTo(10, -25); ctx.lineTo(-10, -25); ctx.fill();
      } else if (enemy.type === 'BOSS_MAGE') {
          ctx.fillStyle = enemy.color;
          ctx.beginPath(); ctx.arc(0,0, 25, 0, Math.PI*2); ctx.fill();
          ctx.strokeStyle = '#a855f7'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(15, 10); ctx.lineTo(25, -20); ctx.stroke();
          ctx.beginPath(); ctx.arc(25, -20, 5, 0, Math.PI*2); ctx.fillStyle='#d8b4fe'; ctx.fill();
      } else {
        ctx.rotate(Math.atan2(p.y - enemy.y, p.x - enemy.x));
        ctx.fillStyle = enemy.color;
        if (enemy.type === 'JOMSVIKING') ctx.fillRect(-20, -20, 40, 40);
        else if (enemy.type === 'TANK') ctx.fillRect(-15, -15, 30, 30);
        else if (enemy.type === 'SCOUT') { ctx.beginPath(); ctx.moveTo(15, 0); ctx.lineTo(-10, 10); ctx.lineTo(-5, 0); ctx.lineTo(-10, -10); ctx.fill(); }
        else { ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(-10, 7); ctx.lineTo(-10, -7); ctx.fill(); }
      }
      
      if (enemy.type === 'JOMSVIKING' || enemy.type === 'TANK') {
           ctx.fillStyle = 'red'; ctx.fillRect(-15, -30, 30 * (enemy.hp / enemy.maxHp), 4);
      }
      ctx.restore();
    });
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-slate-950 p-4 font-sans text-slate-100 select-none overflow-hidden">
      
      {/* HUD UI Layers */}
      <div className="w-full max-w-[800px] flex flex-col gap-2 justify-end items-center mb-2 z-10">
        {gameRef.current.bossActive && (
             <div className="w-full bg-slate-900/90 border-2 border-purple-500 rounded-full h-8 relative overflow-hidden shadow-[0_0_15px_rgba(168,85,247,0.5)] animate-in fade-in slide-in-from-top-4 duration-500">
                <div className="h-full bg-purple-600 transition-all duration-200" style={{ width: `${(Math.max(0, bossHealth) / bossMaxHealth) * 100}%` }}></div>
                <div className="absolute inset-0 flex items-center justify-center font-bold text-sm tracking-widest uppercase text-white drop-shadow-md">
                    {gameRef.current.bossType === 'WARRIOR' ? 'THORKELL THE TALL' : 'ASKELADD THE STRATEGIST'}
                </div>
             </div>
        )}

        <div className="w-full flex justify-between items-end bg-slate-900/80 p-3 rounded-xl border border-slate-800 shadow-xl backdrop-blur-sm">
            <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2">
                <Heart className="text-red-500 fill-current w-5 h-5" />
                <div className="w-32 h-4 bg-slate-800 rounded-full overflow-hidden border border-slate-700 relative">
                <div className="h-full bg-red-600 transition-all duration-300" style={{ width: `${(Math.max(0, health) / maxHealth) * 100}%` }}></div>
                <span className="absolute inset-0 text-[9px] flex items-center justify-center font-bold text-white/90">{Math.ceil(health)}/{maxHealth}</span>
                </div>
                {attributes.hasRevive && <Cross size={16} className="text-yellow-400 animate-pulse" title="Reviver Ativo"/>}
            </div>
            <div className="flex items-center gap-2">
                <Zap className="text-yellow-400 w-5 h-5" />
                <div className="w-32 h-2 bg-slate-800 rounded-full overflow-hidden border border-slate-700">
                <div className="h-full bg-yellow-500 transition-all duration-300" style={{ width: `${(xp / playerRef.current.xpToNextLevel) * 100}%` }}></div>
                </div>
                <span className="text-xs font-bold text-yellow-400">Lv.{level}</span>
            </div>
            </div>
            <div className="flex flex-col items-center pb-1">
            <Trophy size={24} className="text-yellow-400 mb-1"/>
            <span className="font-mono text-xl font-bold">{score}</span>
            </div>
            <div className="flex items-center gap-2">
            <div className={`w-32 h-6 bg-slate-800 rounded-full overflow-hidden border relative ${rage >= 100 ? 'border-red-500 shadow-[0_0_10px_rgba(239,68,68,0.6)]' : 'border-slate-700'}`}>
                <div className={`h-full transition-all duration-75 ${rage >= 100 ? 'bg-red-600 animate-pulse' : 'bg-blue-600'}`} style={{ width: `${rage}%` }}></div>
                <span className="absolute inset-0 text-[10px] flex items-center justify-center font-bold tracking-widest text-white drop-shadow-md">
                {rage >= 100 ? 'PRESS SPACE!' : 'RAGE'}
                </span>
            </div>
            </div>
        </div>
      </div>

      <div className="relative group cursor-crosshair">
        <canvas ref={canvasRef} width={800} height={600} className={`bg-slate-900 rounded-lg shadow-2xl border-2 max-w-full h-auto ${rage >= 100 ? 'border-red-500 shadow-red-500/20' : 'border-slate-700'} ${uiState === 'LEVEL_UP' || uiState === 'PAUSED' ? 'blur-sm' : ''}`}/>

        {/* SELEÇÃO DE ARMAS */}
        {uiState === 'MENU' && (
          <div className="absolute inset-0 bg-black/90 flex flex-col items-center justify-center rounded-lg backdrop-blur-sm z-50 p-8">
            <div className="text-6xl font-black italic text-transparent bg-clip-text bg-gradient-to-r from-red-500 to-orange-600 mb-8 text-center">
              ESCOLHA SEU ESTILO
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 w-full max-w-2xl">
                <button onClick={() => startGame('DAGGERS')} className="group flex flex-col items-center gap-4 p-8 bg-slate-800 hover:bg-red-900/30 border-2 border-slate-700 hover:border-red-500 rounded-xl transition-all hover:scale-105">
                    <Sword size={64} className="text-slate-400 group-hover:text-red-500 transition-colors"/>
                    <div className="text-center">
                        <h3 className="text-2xl font-bold text-white mb-2">ADAGAS GÊMEAS</h3>
                        <p className="text-slate-400 text-sm">Corpo a corpo ágil. Arremesso de faca. Alto risco, dano em área.</p>
                    </div>
                </button>
                <button onClick={() => startGame('GUNS')} className="group flex flex-col items-center gap-4 p-8 bg-slate-800 hover:bg-blue-900/30 border-2 border-slate-700 hover:border-blue-500 rounded-xl transition-all hover:scale-105">
                    <MousePointer2 size={64} className="text-slate-400 group-hover:text-blue-500 transition-colors"/>
                    <div className="text-center">
                        <h3 className="text-2xl font-bold text-white mb-2">DUAL BERETTAS</h3>
                        <p className="text-slate-400 text-sm">Tiro rápido à distância. Munição pesada. Controle de campo.</p>
                    </div>
                </button>
            </div>
          </div>
        )}

        {/* MENU DE PAUSA */}
        {uiState === 'PAUSED' && (
          <div className="absolute inset-0 bg-black/60 flex items-center justify-center z-50 backdrop-blur-sm">
            <div className="bg-slate-800 p-8 rounded-xl border-2 border-blue-500 shadow-2xl w-[400px] text-center">
              <Pause size={64} className="text-blue-500 mx-auto mb-4" />
              <h2 className="text-4xl font-bold text-white mb-6">PAUSADO</h2>
              <button onClick={togglePauseMenu} className="w-full mb-4 py-3 bg-blue-600 hover:bg-blue-500 text-white rounded font-bold transition-colors">
                CONTINUAR
              </button>
              <button onClick={quitToMenu} className="w-full py-3 bg-slate-700 hover:bg-slate-600 text-white rounded font-bold transition-colors">
                MENU PRINCIPAL
              </button>
            </div>
          </div>
        )}

        {/* LEVEL UP */}
        {uiState === 'LEVEL_UP' && (
          <div className="absolute inset-0 bg-black/60 flex items-center justify-center z-40 backdrop-blur-sm">
            <div className="bg-slate-800 p-8 rounded-xl border-2 border-yellow-500 shadow-2xl w-[400px]">
              <h2 className="text-3xl font-bold text-yellow-400 text-center mb-2">LEVEL UP!</h2>
              <p className="text-center text-slate-400 mb-6">Pontos: <span className="text-white font-bold text-xl">{skillPoints}</span></p>
              <div className="space-y-3 overflow-y-auto max-h-[400px] pr-2">
                {['strength', 'agility', 'vitality', 'regeneration', 'revive', 'reach'].map(attr => (
                    <div key={attr} className="flex items-center justify-between p-3 bg-slate-700 rounded-lg border border-slate-600">
                        <div className="flex items-center gap-3">
                            <div className={`p-2 rounded ${attr === 'strength' ? 'bg-red-900/50 text-red-400' : attr === 'agility' ? 'bg-blue-900/50 text-blue-400' : attr === 'revive' ? 'bg-yellow-900/50 text-yellow-400' : 'bg-green-900/50 text-green-400'}`}>
                                {attr === 'strength' && <Sword size={20}/>}
                                {attr === 'agility' && <Wind size={20}/>}
                                {attr === 'vitality' && <Shield size={20}/>}
                                {attr === 'regeneration' && <Activity size={20}/>}
                                {attr === 'revive' && <Cross size={20}/>}
                                {attr === 'reach' && <Target size={20}/>}
                            </div>
                            <div>
                                <div className="font-bold capitalize">{attr === 'revive' ? 'Segunda Chance' : attr}</div>
                                <div className="text-xs text-slate-400">{attr === 'revive' ? 'Reviver (Único)' : 'Aumentar Status'}</div>
                            </div>
                        </div>
                        <div className="flex items-center gap-2">
                            <span className="font-mono text-yellow-500 text-sm">{attr === 'revive' ? (attributes.revivePurchased ? "ESGOTADO" : "3 PTS") : attributes[attr]}</span>
                            <button 
                                onClick={() => upgradeAttribute(attr)} 
                                disabled={skillPoints < (attr === 'revive' ? 3 : 1) || (attr === 'revive' && attributes.revivePurchased)} 
                                className="p-1 bg-slate-600 hover:bg-slate-500 rounded disabled:opacity-30"
                            >
                                <Plus size={16}/>
                            </button>
                        </div>
                    </div>
                ))}
              </div>
              <button onClick={toggleLevelUpMenu} className="w-full mt-6 py-3 bg-slate-600 hover:bg-slate-500 rounded font-bold transition-colors">VOLTAR AO COMBATE</button>
            </div>
          </div>
        )}

        {uiState === 'GAMEOVER' && (
          <div className="absolute inset-0 bg-red-900/90 flex flex-col items-center justify-center rounded-lg backdrop-blur-sm z-50 animate-in fade-in zoom-in duration-300">
            <Skull size={64} className="text-white mb-4 animate-bounce" />
            <h2 className="text-4xl md:text-5xl font-bold text-white mb-2">MORTO EM COMBATE</h2>
            <p className="text-red-200 mb-6 text-xl">Nível Alcançado: {level}</p>
            <button onClick={() => setUiState('MENU')} className="px-8 py-3 bg-white text-red-900 hover:bg-slate-200 font-bold rounded-full flex items-center gap-2 transition-transform hover:scale-105">
              <RefreshCw size={20} /> MENU PRINCIPAL
            </button>
          </div>
        )}

        {skillPoints > 0 && uiState === 'PLAYING' && (
           <button onClick={toggleLevelUpMenu} className="absolute top-4 right-4 animate-bounce bg-yellow-500 text-black font-bold py-2 px-4 rounded-full shadow-lg border-2 border-white z-30 hover:bg-yellow-400">
             Level Up! ({skillPoints}) [C]
           </button>
        )}
      </div>
    </div>
  );
}
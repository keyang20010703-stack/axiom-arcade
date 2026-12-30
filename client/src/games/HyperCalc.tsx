import { glow, sprite, useSprites, type SpriteSet } from './art';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Rocket,
  Zap,
  Shield,
  Flame,
  ArrowLeft,
  Coins,
  Sparkles,
  Crosshair,
  Flag,
  Bomb,
} from 'lucide-react';
import type { PublicSettings, Question, QuestionResultLog, RunResponse, Student } from '../types';
import { QuestionDeck } from '../utils/mathGrader';
import { QuestionPanel } from '../components/QuestionPanel';
import { RunSummaryModal } from '../components/RunSummaryModal';
import { api } from '../api';
import { sfx } from '../utils/sfx';

interface HyperCalcProps {
  student: Student;
  questions: Question[];
  settings: PublicSettings;
  onExit: () => void;
  onStudentUpdated: (student: Student) => void;
  onOpenLeaderboard: () => void;
}

type Phase = 'warp_reload' | 'hangar_shop' | 'combat_flight' | 'gameover';

interface ShipUpgrades {
  cannonLevel: number; // 1=Single, 2=Twin, 3=Triple Spread, 4=Quad Plasma
  fireRateLevel: number; // 1..4
  missileLevel: number; // 0..3 homing missiles
  magnetLevel: number; // 1..3 gem pull + score mult
  maxShield: number; // 5..8
}

interface Bullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  dmg: number;
  color: string;
  homing?: boolean;
  fromEnemy?: boolean;
  radius: number;
}

interface SpaceEnemy {
  id: number;
  kind: 'scout' | 'asteroid' | 'interceptor' | 'boss';
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  radius: number;
  color: string;
  shootTimer: number;
  angle: number;
  scoreValue: number;
}

interface Gem {
  x: number;
  y: number;
  vy: number;
  value: number;
  kind: 'score' | 'shield';
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  ttl: number;
  maxTtl: number;
  size: number;
}

const W = 820;
const H = 500;

const FLIGHT_ART = ['nebula', 'ship-1', 'ship-2', 'ship-3', 'ship-4',
  'asteroid', 'scout', 'interceptor', 'dreadnought'];
const HULLS = ['Ion Interceptor', 'Twin Comet', 'Shadow Trident', 'Solar Vanguard'];
const HALF_SPAN = W * .23;

// The outer wings taper towards their tips. Keep the collision volume inside the shield.
function overlaps(e: SpaceEnemy, x: number, y: number, radius: number) {
  if (e.kind !== 'boss') return Math.hypot(e.x - x, e.y - y) < e.radius + radius;
  return ((e.x - x) / (HALF_SPAN * .93 + radius)) ** 2 +
    ((e.y - y) / (64 + radius)) ** 2 < 1;
}

function flagship(ctx: CanvasRenderingContext2D, art: SpriteSet, health: number, time: number) {
  const span = HALF_SPAN;
  ctx.drawImage(art.dreadnought, -span, -80, span * 2, 160);
  ctx.beginPath();
  ctx.moveTo(-span - 12, 0);
  ctx.lineTo(-span * .68, -83);
  ctx.lineTo(span * .68, -83);
  ctx.lineTo(span + 12, 0);
  ctx.lineTo(span * .68, 83);
  ctx.lineTo(-span * .68, 83);
  ctx.closePath();
  ctx.fillStyle = '#ae69ff18';
  ctx.fill();
  ctx.strokeStyle = health > .3 ? '#be94ffb0' : '#ff604499';
  ctx.lineWidth = 2;
  ctx.stroke();
  if (health < .3) {
    for (const offset of [-100, 65, 108]) {
      for (let i = 0; i < 7; i++) {
        const p = (time / 760 + i / 7 + Math.abs(offset)) % 1;
        const x = offset + 16 * Math.sin(offset + i) * p;
        glow(ctx, x, 6 - 85 * p, 9 + p * 20, '#24212daa');
        glow(ctx, offset - 2 * (x - offset), 13 - 55 * p, 4 * (1 - p), '#ffcf5d');
      }
      glow(ctx, offset, 8, 22 + 6 * Math.sin(time / 40 + offset), '#ff6a0b');
    }
  }
}

function drawShot(ctx: CanvasRenderingContext2D, b: Bullet) {
  const length = b.homing ? 42 : b.fromEnemy ? 12 : 24;
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(Math.atan2(b.vy, b.vx));
  const trail = ctx.createLinearGradient(-length, 0, 2, 0);
  trail.addColorStop(0, 'transparent');
  trail.addColorStop(.68, b.color);
  trail.addColorStop(1, '#fff');
  ctx.fillStyle = trail;
  ctx.beginPath();
  ctx.ellipse(-length * .45, 0, length * .64, b.radius * .8, 0, 0, Math.PI * 2);
  ctx.fill();
  glow(ctx, 0, 0, b.radius * 2.4, b.color);
  if (b.homing) {
    ctx.fillStyle = '#e3cbff';
    ctx.beginPath();
    ctx.moveTo(8, 0);
    ctx.lineTo(-6, 5);
    ctx.lineTo(-3, 0);
    ctx.lineTo(-6, -5);
    ctx.fill();
  }
  ctx.restore();
}

function HangarDisplay({ level }: { level: number }) {
  return (
    <div className="hangar-display">
      <img key={level} src={`/art/ship-${level}.webp`} alt={HULLS[level - 1]} />
      <div>
        <small>HULL 0{level} / 04</small>
        <h2>{HULLS[level - 1]}</h2>
        <div className="hull-lineup">
          {HULLS.map((name, i) =>
            <img key={name} title={name} alt={name} aria-current={level === i + 1}
              src={`/art/ship-${i + 1}.webp`} />)}
        </div>
      </div>
    </div>
  );
}

export const HyperCalc: React.FC<HyperCalcProps> = ({
  student,
  questions,
  settings,
  onExit,
  onStudentUpdated,
  onOpenLeaderboard,
}) => {
  const { art, loading } = useSprites(FLIGHT_ART);
  const scale = Math.min(1.5, window.devicePixelRatio || 1);
  const deck = useMemo(() => new QuestionDeck(questions), [questions]);
  const qsPerWave = Math.max(2, Math.min(5, settings.hypercalcQuestionsPerWave || 3));

  const [phase, setPhase] = useState<Phase>('warp_reload');
  const [wave, setWave] = useState(1);
  const [techCredits, setTechCredits] = useState(40);
  const [shield, setShield] = useState(5);
  const [novaBombs, setNovaBombs] = useState(1);
  const [upgrades, setUpgrades] = useState<ShipUpgrades>({
    cannonLevel: 1,
    fireRateLevel: 1,
    missileLevel: 0,
    magnetLevel: 1,
    maxShield: 5,
  });

  const [reloadCount, setReloadCount] = useState(0);
  const [reloadHits, setReloadHits] = useState(0);
  const [overdriveBonus, setOverdriveBonus] = useState(1);

  const [currentQ, setCurrentQ] = useState<Question>(() => deck.draw());
  const [streak, setStreak] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);
  const [answered, setAnswered] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [kills, setKills] = useState(0);
  const [score, setScore] = useState(0);
  const [waveTimeLeft, setWaveTimeLeft] = useState(16);
  const [statusMsg, setStatusMsg] = useState(
    `Warp Reload: Answer ${qsPerWave} math questions to charge your weapons & earn Tech Credits!`
  );

  const [runResult, setRunResult] = useState<RunResponse | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const questionResultsRef = useRef<QuestionResultLog[]>([]);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const keysRef = useRef<Record<string, boolean>>({});
  const pointerRef = useRef<{ active: boolean; x: number; y: number }>({
    active: false,
    x: W / 2,
    y: H - 70,
  });

  const flightRef = useRef({
    bank: 0,
    blasts: [] as { x: number; y: number; age: number; size: number }[],
    shipX: W / 2,
    shipY: H - 72,
    invuln: 0,
    fireCooldown: 0,
    missileCooldown: 1.5,
    spawnTimer: 0.4,
    timeLeft: 16,
    nextId: 1,
    bullets: [] as Bullet[],
    enemies: [] as SpaceEnemy[],
    gems: [] as Gem[],
    particles: [] as Particle[],
    stars: [] as { x: number; y: number; speed: number; size: number }[],
    shield: 5,
    score: 0,
    kills: 0,
    novaBombs: 1,
    bossSpawned: false,
    flashAlpha: 0,
  });

  const finishRun = async (finalScore: number, totalKills: number, wavesDone: number) => {
    setPhase('gameover');
    if (submitting || runResult) return;
    setSubmitting(true);
    try {
      const res = await api.submitRun({
        studentId: student.id,
        game: 'hypercalc',
        score: finalScore,
        answered,
        correct,
        maxStreak,
        questionResults: questionResultsRef.current,
        meta: { wavesReached: wavesDone, enemiesDestroyed: totalKills },
      });
      setRunResult(res);
      onStudentUpdated(res.student);
    } catch (e) {
      console.error('HyperCalc submit failed', e);
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Warp Reload math answers
  const handleReloadResult = (isCorrect: boolean, q: Question) => {
    questionResultsRef.current.push({ questionId: q.id, isCorrect });
    setAnswered((a) => a + 1);
    const nextCount = reloadCount + 1;
    let nextHits = reloadHits;

    if (isCorrect) {
      nextHits++;
      const nextStreak = streak + 1;
      setCorrect((c) => c + 1);
      setStreak(nextStreak);
      setMaxStreak((m) => Math.max(m, nextStreak));

      const base = q.difficulty === 'easy' ? 45 : q.difficulty === 'hard' ? 90 : 65;
      const earned = Math.round(base * (1 + Math.min(nextStreak - 1, 5) * 0.1));
      setTechCredits((tc) => tc + earned);
      setScore((s) => s + 60);
      flightRef.current.score += 60;
      setStatusMsg(`Weapon Core Charged! +${earned} Tech Credits!`);
    } else {
      setStreak(0);
      deck.requeueMissed(q);
      setStatusMsg('Charge misfire — stay sharp for the remaining reload questions!');
    }

    setReloadCount(nextCount);
    setReloadHits(nextHits);
    setCurrentQ(deck.draw());

    if (nextCount >= qsPerWave) {
      // Calculate Wave Overdrive bonus based on accuracy in this Warp Reload
      const perfect = nextHits === qsPerWave;
      const mult = perfect ? 1.5 : nextHits >= Math.ceil(qsPerWave / 2) ? 1.2 : 1.0;
      setOverdriveBonus(mult);
      if (perfect) {
        sfx.upgrade();
        setTechCredits((tc) => tc + 45);
        setStatusMsg('PERFECT RELOAD! +45 Bonus Credits & 1.5× Wave Score Overdrive!');
      } else {
        setStatusMsg('Reload complete! Spend Tech Credits in the Hangar, then launch manual combat!');
      }
      setPhase('hangar_shop');
    }
  };

  // Trigger Nova Bomb in flight
  const triggerNovaBomb = () => {
    const f = flightRef.current;
    if (phase !== 'combat_flight' || f.novaBombs <= 0) return;
    f.novaBombs--;
    setNovaBombs(f.novaBombs);
    sfx.emp();
    f.flashAlpha = 0.7;

    // Clear all enemy bullets
    f.bullets = f.bullets.filter((b) => !b.fromEnemy);

    // Massive damage to all enemies
    for (const e of f.enemies) {
      e.hp -= 120;
      for (let p = 0; p < 12; p++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 60 + Math.random() * 180;
        f.particles.push({
          x: e.x,
          y: e.y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          color: '#00f0ff',
          ttl: 0.5,
          maxTtl: 0.5,
          size: 3,
        });
      }
    }
  };

  // Launch 16-second manual combat wave!
  const launchCombatWave = () => {
    sfx.upgrade();
    const waveDuration = wave % 3 === 0 ? 20 : 16;
    const f = flightRef.current;
    f.bank = 0;
    f.blasts = [];
    f.stars = Array.from({ length: 108 }, (_, i) => ({
      x: Math.random() * W, y: Math.random() * H,
      speed: 55 + (i % 3) * 100 + Math.random() * 65, size: .9 + (i % 3) * .76,
    }));
    pointerRef.current.active = false;
    f.shipX = W / 2;
    f.shipY = H - 72;
    f.invuln = 1.2;
    f.fireCooldown = 0.1;
    f.missileCooldown = 1.0;
    f.spawnTimer = 0.3;
    f.timeLeft = waveDuration;
    f.bullets = [];
    f.enemies = [];
    f.gems = [];
    f.particles = [];
    f.shield = shield;
    f.score = score;
    f.kills = kills;
    f.novaBombs = novaBombs;
    f.bossSpawned = false;
    f.flashAlpha = 0;

    setWaveTimeLeft(waveDuration);
    setStatusMsg(
      wave % 3 === 0
        ? `WAVE ${wave} DREADNOUGHT BOSS! Fly with WASD / Arrows / Mouse / Touch!`
        : `WAVE ${wave} ENGAGED! Dodge fire, blast enemies, grab gems!`
    );
    setPhase('combat_flight');
  };

  // Keyboard listeners for manual piloting
  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key) && phase === 'combat_flight') {
        e.preventDefault();
      }
      keysRef.current[e.key.toLowerCase()] = true;
      if (e.key === ' ' && phase === 'combat_flight') {
        triggerNovaBomb();
      }
    };
    const onUp = (e: KeyboardEvent) => {
      keysRef.current[e.key.toLowerCase()] = false;
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, [phase]);

  // 60fps Manual Arcade Flight Loop
  useEffect(() => {
    if (phase !== 'combat_flight' || !art) return;

    let rafId = 0;
    let lastTime = performance.now();
    const enemySpeedScale =
      settings.classroomPace === 'relaxed' ? 0.78 : settings.classroomPace === 'blitz' ? 1.18 : 1.0;
    const scoreMult = overdriveBonus * (1 + (upgrades.magnetLevel - 1) * 0.25);

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const f = flightRef.current;

      // Countdown wave timer
      f.timeLeft -= dt;
      setWaveTimeLeft(Math.max(0, Math.ceil(f.timeLeft)));

      if (f.timeLeft <= 0 && !f.enemies.some((e) => e.kind === 'boss')) {
        // Wave Cleared!
        sfx.victory();
        const waveBonus = Math.round((150 + wave * 40) * scoreMult);
        f.score += waveBonus;
        setScore(f.score);
        setShield(f.shield);
        setKills(f.kills);
        setWave((w) => w + 1);
        setReloadCount(0);
        setReloadHits(0);
        setPhase('warp_reload');
        setStatusMsg(
          `Wave ${wave} Cleared (+${waveBonus} pts)! Answer ${qsPerWave} math questions to reload & upgrade!`
        );
        return;
      }

      // 1. Move Stars
      for (const s of f.stars) {
        s.y += s.speed * (overdriveBonus >= 1.5 ? 1.5 : 1) * dt;
        if (s.y > H) {
          s.y = -4;
          s.x = Math.random() * W;
        }
      }

      // 2. Manual Ship Piloting (Keyboard + Mouse/Touch)
      const previousX = f.shipX;
      const moveSpeed = 370;
      const k = keysRef.current;
      let dx = 0;
      let dy = 0;
      if (k['a'] || k['arrowleft']) dx -= 1;
      if (k['d'] || k['arrowright']) dx += 1;
      if (k['w'] || k['arrowup']) dy -= 1;
      if (k['s'] || k['arrowdown']) dy += 1;

      if (dx !== 0 || dy !== 0) {
        const len = Math.hypot(dx, dy);
        f.shipX += (dx / len) * moveSpeed * dt;
        f.shipY += (dy / len) * moveSpeed * dt;
        pointerRef.current.active = false;
      } else if (pointerRef.current.active) {
        // Smooth crisp follow toward pointer / finger
        f.shipX += (pointerRef.current.x - f.shipX) * Math.min(1, dt * 15);
        f.shipY += (pointerRef.current.y - f.shipY) * Math.min(1, dt * 15);
      }

      f.shipX = Math.max(24, Math.min(W - 24, f.shipX));
      f.shipY = Math.max(55, Math.min(H - 26, f.shipY));
      const turn = (f.shipX - previousX) / Math.max(.01, dt * moveSpeed);
      f.bank += (Math.min(1, Math.max(-1, turn)) - f.bank) * Math.min(1, dt * 10);
      if (f.invuln > 0) f.invuln -= dt;
      if (f.flashAlpha > 0) f.flashAlpha = Math.max(0, f.flashAlpha - dt * 1.8);

      // 3. Auto-Fire Upgraded Weapons
      const baseFireCd = Math.max(0.11, 0.27 - (upgrades.fireRateLevel - 1) * 0.045);
      f.fireCooldown -= dt;
      if (f.fireCooldown <= 0) {
        f.fireCooldown = baseFireCd;
        const cl = upgrades.cannonLevel;
        if (cl === 1) {
          f.bullets.push({ x: f.shipX, y: f.shipY - 22, vx: 0, vy: -580, dmg: 18, color: '#00f0ff', radius: 4 });
        } else if (cl === 2) {
          f.bullets.push({ x: f.shipX - 11, y: f.shipY - 16, vx: 0, vy: -600, dmg: 18, color: '#00f0ff', radius: 4 });
          f.bullets.push({ x: f.shipX + 11, y: f.shipY - 16, vx: 0, vy: -600, dmg: 18, color: '#00f0ff', radius: 4 });
        } else if (cl === 3) {
          f.bullets.push({ x: f.shipX, y: f.shipY - 22, vx: 0, vy: -620, dmg: 20, color: '#ec4899', radius: 4.5 });
          f.bullets.push({ x: f.shipX - 12, y: f.shipY - 14, vx: -95, vy: -600, dmg: 18, color: '#00f0ff', radius: 4 });
          f.bullets.push({ x: f.shipX + 12, y: f.shipY - 14, vx: 95, vy: -600, dmg: 18, color: '#00f0ff', radius: 4 });
        } else {
          f.bullets.push({ x: f.shipX - 8, y: f.shipY - 20, vx: -25, vy: -640, dmg: 22, color: '#ffb020', radius: 4.5 });
          f.bullets.push({ x: f.shipX + 8, y: f.shipY - 20, vx: 25, vy: -640, dmg: 22, color: '#ffb020', radius: 4.5 });
          f.bullets.push({ x: f.shipX - 16, y: f.shipY - 12, vx: -135, vy: -600, dmg: 19, color: '#ec4899', radius: 4 });
          f.bullets.push({ x: f.shipX + 16, y: f.shipY - 12, vx: 135, vy: -600, dmg: 19, color: '#ec4899', radius: 4 });
        }
      }

      // Homing Missiles
      if (upgrades.missileLevel > 0) {
        f.missileCooldown -= dt;
        if (f.missileCooldown <= 0 && f.enemies.length > 0) {
          f.missileCooldown = Math.max(0.8, 2.2 - upgrades.missileLevel * 0.42);
          for (let m = 0; m < Math.min(2, upgrades.missileLevel); m++) {
            f.bullets.push({
              x: f.shipX + (m === 0 ? -18 : 18),
              y: f.shipY,
              vx: m === 0 ? -110 : 110,
              vy: -240,
              dmg: 38 + upgrades.missileLevel * 10,
              color: '#a855f7',
              homing: true,
              radius: 5.5,
            });
          }
        }
      }

      // 4. Spawn Enemies & Bosses
      if (wave % 3 === 0 && !f.bossSpawned && f.timeLeft < 18) {
        f.bossSpawned = true;
        sfx.boss();
        const bossHp = 260 + wave * 65;
        f.enemies.push({
          id: f.nextId++,
          kind: 'boss',
          x: W / 2,
          y: -50,
          vx: 85 * enemySpeedScale,
          vy: 60,
          hp: bossHp,
          maxHp: bossHp,
          radius: 36,
          color: '#ff3366',
          shootTimer: 1.2,
          angle: 0,
          scoreValue: 650,
        });
      }

      f.spawnTimer -= dt;
      if (f.spawnTimer <= 0 && f.timeLeft > 1.5) {
        f.spawnTimer = Math.max(0.38, 1.05 - wave * 0.06);
        const roll = Math.random();
        if (roll < 0.38) {
          const hp = 24 + wave * 7;
          f.enemies.push({
            id: f.nextId++,
            kind: 'asteroid',
            x: 40 + Math.random() * (W - 80),
            y: -25,
            vx: (Math.random() - 0.5) * 60,
            vy: (95 + Math.random() * 55) * enemySpeedScale,
            hp,
            maxHp: hp,
            radius: 18 + Math.random() * 8,
            color: '#94a3b8',
            shootTimer: 99,
            angle: 0,
            scoreValue: 75,
          });
        } else if (roll < 0.78) {
          const hp = 32 + wave * 9;
          f.enemies.push({
            id: f.nextId++,
            kind: 'scout',
            x: 45 + Math.random() * (W - 90),
            y: -25,
            vx: (Math.random() - 0.5) * 110,
            vy: (80 + wave * 4) * enemySpeedScale,
            hp,
            maxHp: hp,
            radius: 16,
            color: '#ec4899',
            shootTimer: 1.1 + Math.random() * 1.1,
            angle: 0,
            scoreValue: 110,
          });
        } else {
          const hp = 48 + wave * 12;
          f.enemies.push({
            id: f.nextId++,
            kind: 'interceptor',
            x: 50 + Math.random() * (W - 100),
            y: -25,
            vx: 0,
            vy: (125 + wave * 5) * enemySpeedScale,
            hp,
            maxHp: hp,
            radius: 17,
            color: '#ffb020',
            shootTimer: 1.4,
            angle: 0,
            scoreValue: 145,
          });
        }
      }

      // 5. Update Bullets
      for (let i = f.bullets.length - 1; i >= 0; i--) {
        const b = f.bullets[i];
        if (b.homing && f.enemies.length > 0) {
          let nearest = f.enemies[0];
          let minDist = Infinity;
          for (const e of f.enemies) {
            const d = Math.hypot(e.x - b.x, e.y - b.y);
            if (d < minDist) {
              minDist = d;
              nearest = e;
            }
          }
          const ang = Math.atan2(nearest.y - b.y, nearest.x - b.x);
          b.vx += Math.cos(ang) * 900 * dt;
          b.vy += Math.sin(ang) * 900 * dt;
          const spd = Math.hypot(b.vx, b.vy);
          if (spd > 470) {
            b.vx = (b.vx / spd) * 470;
            b.vy = (b.vy / spd) * 470;
          }
        }
        b.x += b.vx * dt;
        b.y += b.vy * dt;

        if (b.x < -30 || b.x > W + 30 || b.y < -30 || b.y > H + 30) {
          f.bullets.splice(i, 1);
          continue;
        }

        if (b.fromEnemy) {
          if (f.invuln <= 0 && Math.hypot(b.x - f.shipX, b.y - f.shipY) < b.radius + 15) {
            f.bullets.splice(i, 1);
            f.shield--;
            f.invuln = 1.1;
            setShield(f.shield);
            sfx.wrong();
            if (f.shield <= 0) {
              setScore(f.score);
              setKills(f.kills);
              finishRun(f.score, f.kills, wave);
              return;
            }
          }
        } else {
          for (const e of f.enemies) {
            if (overlaps(e, b.x, b.y, b.radius)) {
              e.hp -= b.dmg;
              f.bullets.splice(i, 1);
              f.particles.push({
                x: b.x,
                y: b.y,
                vx: (Math.random() - 0.5) * 140,
                vy: (Math.random() - 0.5) * 140,
                color: b.color,
                ttl: 0.22,
                maxTtl: 0.22,
                size: 2.5,
              });
              break;
            }
          }
        }
      }

      // 6. Update Enemies
      for (let i = f.enemies.length - 1; i >= 0; i--) {
        const e = f.enemies[i];
        e.angle += dt * 2.2;

        if (e.kind === 'boss') {
          if (e.y < 95) e.y += e.vy * dt;
          else {
            e.x += e.vx * dt;
            if (e.x < HALF_SPAN + 12 || e.x > W - HALF_SPAN - 12) e.vx *= -1;
          }
          e.shootTimer -= dt;
          if (e.shootTimer <= 0) {
            e.shootTimer = Math.max(0.75, 1.45 - wave * 0.04);
            for (const spread of [-0.38, 0, 0.38]) {
              const muzzle = e.x + spread * 290;
              const ang = Math.atan2(f.shipY - e.y - 38, f.shipX - muzzle) + spread;
              f.bullets.push({
                x: muzzle,
                y: e.y + 38,
                vx: Math.cos(ang) * 210 * enemySpeedScale,
                vy: Math.sin(ang) * 210 * enemySpeedScale,
                dmg: 1,
                color: '#ff3366',
                fromEnemy: true,
                radius: 5.5,
              });
            }
          }
        } else {
          if (e.kind === 'interceptor') {
            e.x += Math.sign(f.shipX - e.x) * 48 * dt;
          } else {
            e.x += e.vx * dt;
            if (e.x < 24 || e.x > W - 24) e.vx *= -1;
          }
          e.y += e.vy * dt;

          if (e.kind === 'scout') {
            e.shootTimer -= dt;
            if (e.shootTimer <= 0 && e.y > 20 && e.y < H - 140) {
              e.shootTimer = 2.1;
              const ang = Math.atan2(f.shipY - e.y, f.shipX - e.x);
              f.bullets.push({
                x: e.x,
                y: e.y + 12,
                vx: Math.cos(ang) * 185 * enemySpeedScale,
                vy: Math.sin(ang) * 185 * enemySpeedScale,
                dmg: 1,
                color: '#fb7185',
                fromEnemy: true,
                radius: 4.5,
              });
            }
          }
        }

        // Destroyed enemy
        if (e.hp <= 0) {
          sfx.explosion();
          f.kills++;
          setKills(f.kills);
          const pts = Math.round(e.scoreValue * scoreMult);
          f.score += pts;
          setScore(f.score);

          f.blasts.push({ x: e.x, y: e.y, age: 0, size: e.kind === 'boss' ? 198 : 60 });
          const count = e.kind === 'boss' ? 32 : 12;
          for (let p = 0; p < count; p++) {
            const a = Math.random() * Math.PI * 2;
            const spd = 40 + Math.random() * 190;
            f.particles.push({
              x: e.x,
              y: e.y,
              vx: Math.cos(a) * spd,
              vy: Math.sin(a) * spd,
              color: e.color,
              ttl: 0.45,
              maxTtl: 0.45,
              size: e.kind === 'boss' ? 4 : 2.8,
            });
          }

          // Drop Gems (or occasional Shield Cell)
          if (e.kind === 'boss') {
            for (let g = 0; g < 6; g++) {
              f.gems.push({
                x: e.x + (Math.random() - 0.5) * 60,
                y: e.y + (Math.random() - 0.5) * 40,
                vy: 90,
                value: 80,
                kind: g === 0 ? 'shield' : 'score',
              });
            }
          } else {
            f.gems.push({
              x: e.x,
              y: e.y,
              vy: 105,
              value: 45,
              kind: Math.random() < 0.08 ? 'shield' : 'score',
            });
          }

          f.enemies.splice(i, 1);
          continue;
        }

        // Collision with player ship
        if (f.invuln <= 0 && overlaps(e, f.shipX, f.shipY, 16)) {
          if (e.kind !== 'boss') f.enemies.splice(i, 1);
          f.shield--;
          f.invuln = 1.2;
          setShield(f.shield);
          sfx.wrong();
          if (f.shield <= 0) {
            setScore(f.score);
            setKills(f.kills);
            finishRun(f.score, f.kills, wave);
            return;
          }
          continue;
        }

        if (e.y > H + 40) {
          f.enemies.splice(i, 1);
        }
      }

      // 7. Update Gems (Magnetic Pull!)
      const magnetRadius = 90 + (upgrades.magnetLevel - 1) * 75;
      for (let i = f.gems.length - 1; i >= 0; i--) {
        const g = f.gems[i];
        const dist = Math.hypot(f.shipX - g.x, f.shipY - g.y);
        if (dist < magnetRadius) {
          const ang = Math.atan2(f.shipY - g.y, f.shipX - g.x);
          g.x += Math.cos(ang) * 340 * dt;
          g.y += Math.sin(ang) * 340 * dt;
        } else {
          g.y += g.vy * dt;
        }

        if (dist < 24) {
          if (g.kind === 'shield') {
            sfx.shield();
            f.shield = Math.min(upgrades.maxShield, f.shield + 1);
            setShield(f.shield);
          } else {
            sfx.click();
            f.score += Math.round(g.value * scoreMult);
            setScore(f.score);
          }
          f.gems.splice(i, 1);
          continue;
        }
        if (g.y > H + 20) f.gems.splice(i, 1);
      }

      // 8. Update Particles
      for (let i = f.particles.length - 1; i >= 0; i--) {
        const p = f.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.ttl -= dt;
        if (p.ttl <= 0) f.particles.splice(i, 1);
      }

      // ==================== RENDER SPACE CANVAS ====================
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.setTransform(scale, 0, 0, scale, 0, 0);
          ctx.drawImage(art.nebula, -16 - (f.shipX - W / 2) * .036, -24 + f.shipY * .04, W + 32, H + 32);
          ctx.fillStyle = '#08061a59';
          ctx.fillRect(0, 0, W, H);
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          for (const s of f.stars) {
            const warp = overdriveBonus >= 1.5;
            ctx.fillStyle = warp ? s.size > 1.9 ? '#ffb342ae' : '#b564ff99' : '#dadfffab';
            ctx.fillRect(s.x, s.y, s.size * .65, warp ? s.speed * .12 : s.size * 1.3);
          }
          ctx.restore();

          for (const g of f.gems) {
            ctx.save();
            ctx.translate(g.x, g.y);
            const colour = g.kind === 'shield' ? '#10e59d' : '#ffb020';
            glow(ctx, 0, 0, 16, colour);
            ctx.strokeStyle = '#fff';
            ctx.fillStyle = colour;
            ctx.beginPath();
            ctx.moveTo(0, -9);
            ctx.lineTo(6, -2);
            ctx.lineTo(0, 9);
            ctx.lineTo(-6, -2);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#fff';
            ctx.fillRect(-3, -2, 6, 2);
            if (g.kind === 'shield') ctx.fillRect(-1, -4, 2, 6);
            ctx.restore();
          }

          for (const e of f.enemies) {
            ctx.save();
            ctx.translate(e.x, e.y);
            const boss = e.kind === 'boss';
            if (boss) flagship(ctx, art, e.hp / e.maxHp, now);
            else {
              if (e.kind === 'asteroid') ctx.rotate(e.angle);
              sprite(ctx, art[e.kind], 0, 0, e.radius * 2.35);
            }
            ctx.restore();
            if (boss || e.hp < e.maxHp) {
              const bw = boss ? 230 : 30;
              const y = boss ? Math.max(4, e.y - 91) : e.y - e.radius - 10;
              ctx.fillStyle = '#08061a';
              ctx.fillRect(e.x - bw / 2, y, bw, 5);
              ctx.fillStyle = boss ? '#ff2a85' : '#ff9f1c';
              ctx.fillRect(e.x - bw / 2, y, bw * Math.max(0, e.hp / e.maxHp), 5);
            }
          }

          ctx.save();
          ctx.translate(f.shipX, f.shipY);
          ctx.rotate(f.bank * .24);
          ctx.scale(1 - Math.abs(f.bank) * .19, 1);
          const level = upgrades.cannonLevel;
          const jet = level === 4 ? '#ffb32d' : level === 3 ? '#ff2a85' : '#00f0ff';
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.scale(1, 1.35 + .2 * Math.sin(now / 22));
          for (const offset of level === 1 ? [0] : [-9, 9]) {
            glow(ctx, offset, 18, 13, jet);
            glow(ctx, offset, 14, 7, '#fff');
          }
          ctx.restore();
          if (f.invuln > 0) ctx.globalAlpha = .67 + .3 * Math.sin(now / 49);
          sprite(ctx, art[`ship-${level}`], 0, 0, 46 + 2 * level);
          ctx.restore();

          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          for (const b of f.bullets) drawShot(ctx, b);
          for (const p of f.particles) {
            ctx.globalAlpha = p.ttl / p.maxTtl;
            glow(ctx, p.x, p.y, p.size * 2, p.color);
          }
          for (let i = f.blasts.length - 1; i >= 0; i--) {
            const fx = f.blasts[i];
            fx.age += dt;
            if (fx.age > .55) { f.blasts.splice(i, 1); continue; }
            const progress = fx.age / .55;
            const r = fx.size * Math.sqrt(progress);
            ctx.globalAlpha = 1 - progress;
            glow(ctx, fx.x, fx.y, r + 6, '#ff3f0c');
            glow(ctx, fx.x, fx.y, .66 * r, '#ffb024');
            glow(ctx, fx.x, fx.y, .36 * r, '#fff');
            ctx.beginPath();
            ctx.arc(fx.x, fx.y, r, 0, Math.PI * 2);
            ctx.lineWidth = 3 - 2 * progress;
            ctx.strokeStyle = '#ffa52e';
            ctx.stroke();
          }
          ctx.restore();
          // Nova Flash
          if (f.flashAlpha > 0) {
            ctx.fillStyle = `rgba(0, 240, 255, ${f.flashAlpha})`;
            ctx.fillRect(0, 0, W, H);
          }
        }
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [art, scale, phase, wave, upgrades, overdriveBonus, settings.classroomPace]);

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * W;
    const y = ((e.clientY - rect.top) / rect.height) * H;
    pointerRef.current = { active: true, x, y };
  };

  // Shop Upgrade helpers
  const shopItems = [
    {
      id: 'cannon',
      name:
        upgrades.cannonLevel === 1
          ? 'Twin Laser Array'
          : upgrades.cannonLevel === 2
            ? 'Triple Spread Cannon'
            : upgrades.cannonLevel === 3
              ? 'Quad Plasma Battery'
              : 'Quad Plasma (MAX)',
      level: `${upgrades.cannonLevel}/4`,
      cost: upgrades.cannonLevel * 75,
      maxed: upgrades.cannonLevel >= 4,
      desc: 'Adds extra laser barrels & wider coverage.',
      buy: () => setUpgrades((u) => ({ ...u, cannonLevel: u.cannonLevel + 1 })),
    },
    {
      id: 'firerate',
      name: 'Fire Rate Overclock',
      level: `${upgrades.fireRateLevel}/4`,
      cost: upgrades.fireRateLevel * 60,
      maxed: upgrades.fireRateLevel >= 4,
      desc: 'Faster auto-fire plasma pulse rate.',
      buy: () => setUpgrades((u) => ({ ...u, fireRateLevel: u.fireRateLevel + 1 })),
    },
    {
      id: 'missile',
      name: 'Homing Missiles',
      level: `${upgrades.missileLevel}/3`,
      cost: 80 + upgrades.missileLevel * 65,
      maxed: upgrades.missileLevel >= 3,
      desc: 'Auto-launches heat-seeking violet missiles.',
      buy: () => setUpgrades((u) => ({ ...u, missileLevel: u.missileLevel + 1 })),
    },
    {
      id: 'magnet',
      name: 'Score Magnet & Mult',
      level: `${upgrades.magnetLevel}/3`,
      cost: 65 + (upgrades.magnetLevel - 1) * 65,
      maxed: upgrades.magnetLevel >= 3,
      desc: 'Wider gem pull radius & +25% score multiplier.',
      buy: () => setUpgrades((u) => ({ ...u, magnetLevel: u.magnetLevel + 1 })),
    },
    {
      id: 'shield',
      name: 'Shield Repair & Boost',
      level: `${shield}/${upgrades.maxShield}`,
      cost: 55,
      maxed: shield >= 8,
      desc: 'Restores +2 Shields (raises Max up to 8).',
      buy: () => {
        const nextMax = Math.min(8, Math.max(upgrades.maxShield, shield + 1));
        setUpgrades((u) => ({ ...u, maxShield: nextMax }));
        setShield((s) => Math.min(nextMax, s + 2));
      },
    },
    {
      id: 'nova',
      name: 'Nova Bomb Charge',
      level: `${novaBombs} held`,
      cost: 60,
      maxed: novaBombs >= 4,
      desc: 'Press SPACE in flight to wipe bullets & blast all foes.',
      buy: () => setNovaBombs((n) => n + 1),
    },
  ];

  const restartGame = () => {
    questionResultsRef.current = [];
    setPhase('warp_reload');
    setWave(1);
    setTechCredits(40);
    setShield(5);
    setNovaBombs(1);
    setUpgrades({
      cannonLevel: 1,
      fireRateLevel: 1,
      missileLevel: 0,
      magnetLevel: 1,
      maxShield: 5,
    });
    setReloadCount(0);
    setReloadHits(0);
    setOverdriveBonus(1);
    setStreak(0);
    setMaxStreak(0);
    setAnswered(0);
    setCorrect(0);
    setKills(0);
    setScore(0);
    flightRef.current.score = 0;
    flightRef.current.kills = 0;
    setRunResult(null);
    setCurrentQ(deck.draw());
    setStatusMsg(`Warp Reload: Answer ${qsPerWave} math questions to charge your weapons!`);
  };

  if (!art) return loading;

  return (
    <div className="container">
      {/* Header HUD */}
      <div
        className="glass-panel"
        style={{
          padding: '12px 18px',
          marginBottom: 16,
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onExit}>
            <ArrowLeft size={15} /> Hub
          </button>
          <div>
            <div className="font-display" style={{ fontSize: 18, fontWeight: 800, color: '#f472b6' }}>
              HYPERCALC
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{statusMsg}</div>
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <span className="pill pill-magenta font-mono">WAVE {wave}</span>
          <span className="pill pill-amber font-mono">
            <Coins size={13} /> {techCredits} TC
          </span>
          <span className="pill pill-emerald font-mono">
            <Shield size={13} /> {shield}/{upgrades.maxShield}
          </span>
          <span className="pill pill-cyan font-mono">
            <Bomb size={13} /> {novaBombs} Nova
          </span>
          <span className="pill pill-violet font-mono">SCORE {score.toLocaleString()}</span>
          {phase !== 'combat_flight' && answered > 0 && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => finishRun(score, kills, wave)}
            >
              <Flag size={14} /> Bank Score
            </button>
          )}
        </div>
      </div>

      {/* PHASE 1: WARP RELOAD (100% Focused Math Charging) */}
      {phase === 'warp_reload' && (
        <div className="warp-layout">
          <div className="glass-panel flight-panel">
            <HangarDisplay level={upgrades.cannonLevel} />
            <div
              className="glass-panel"
              style={{
                padding: '14px 18px',
                marginBottom: 14,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 10,
                borderColor: 'rgba(236, 72, 153, 0.35)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <Zap size={18} color="#f472b6" />
                <div>
                  <div className="font-display" style={{ fontSize: 15, fontWeight: 800 }}>
                    STEP 1: WARP RELOAD — WAVE {wave}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                    Flight paused. Solve {qsPerWave} questions to earn Tech Credits. A perfect reload gives you 1.5× Overdrive.
                  </div>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                {Array.from({ length: qsPerWave }).map((_, i) => (
                  <div
                    key={i}
                    style={{
                      width: 28,
                      height: 10,
                      borderRadius: 99,
                      background:
                        i < reloadCount
                          ? '#ec4899'
                          : i === reloadCount
                            ? 'rgba(0, 240, 255, 0.7)'
                            : 'rgba(148, 163, 184, 0.2)',
                    }}
                  />
                ))}
              </div>
            </div>
          </div>
          <QuestionPanel
            question={currentQ}
            streak={streak}
            accentColor="magenta"
            headerNote={`Reload ${reloadCount + 1}/${qsPerWave}`}
            onResult={handleReloadResult}
          />
        </div>
      )}

      {/* PHASE 2: ROGUELITE SHIP UPGRADE HANGAR */}
      {phase === 'hangar_shop' && (
        <div className="glass-panel anim-pop hangar" style={{ padding: 20, maxWidth: 1100, margin: '0 auto' }}>
          <HangarDisplay level={upgrades.cannonLevel} />
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              marginBottom: 20,
            }}
          >
            <div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 6 }}>
                <span className="pill pill-cyan">STEP 2: SHIP TECH HANGAR</span>
                {overdriveBonus >= 1.5 && (
                  <span className="pill pill-amber">
                    <Sparkles size={12} /> PERFECT RELOAD: 1.5× OVERDRIVE!
                  </span>
                )}
              </div>
              <h2 className="font-display" style={{ margin: 0, fontSize: 22 }}>
                UPGRADE YOUR STARFIGHTER
              </h2>
            </div>
            <button
              type="button"
              className="btn btn-magenta"
              style={{ padding: '13px 26px', fontSize: 15 }}
              onClick={launchCombatWave}
            >
              <Rocket size={18} /> LAUNCH WAVE {wave} (MANUAL FLIGHT)
            </button>
          </div>

          <div className="grid-3">
            {shopItems.map((item) => {
              const canBuy = !item.maxed && techCredits >= item.cost;
              return (
                <div
                  key={item.id}
                  className="neon-card"
                  style={{
                    padding: 18,
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    opacity: item.maxed ? 0.65 : 1,
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                      <strong className="font-heading" style={{ fontSize: 15, color: '#f8fafc' }}>
                        {item.name}
                      </strong>
                      <span className="pill pill-slate font-mono" style={{ fontSize: 11 }}>
                        {item.level}
                      </span>
                    </div>
                    <p style={{ margin: '0 0 14px', fontSize: 13, color: 'var(--text-secondary)' }}>
                      {item.desc}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={!canBuy}
                    className={`btn btn-sm ${canBuy ? 'btn-amber' : 'btn-ghost'}`}
                    style={{ width: '100%' }}
                    onClick={() => {
                      if (!canBuy) return;
                      sfx.upgrade();
                      setTechCredits((tc) => tc - item.cost);
                      item.buy();
                    }}
                  >
                    {item.maxed ? 'MAXED OUT' : `Upgrade • ${item.cost} TC`}
                  </button>
                </div>
              );
            })}
          </div>
          <div className="radar-strip">
            <strong>WAVE {wave} RADAR</strong>
            <span><img src="/art/asteroid.webp" alt="" /> Crystal Asteroid</span>
            <span><img src="/art/scout.webp" alt="" /> Neon Scout</span>
            <span><img src="/art/interceptor.webp" alt="" /> Interceptor</span>
            {wave % 3 === 0 && <span><img src="/art/dreadnought.webp" alt="" /> Dreadnought</span>}
          </div>
        </div>
      )}

      {/* PHASE 3: PURE MANUAL ARCADE FLIGHT */}
      {phase === 'combat_flight' && (
        <div style={{ maxWidth: 860, margin: '0 auto' }}>
          <div className="glass-panel" style={{ padding: 14, borderColor: 'rgba(236, 72, 153, 0.45)' }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 10,
                flexWrap: 'wrap',
                gap: 8,
              }}
            >
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                <span className="pill pill-magenta font-mono">
                  <Crosshair size={13} /> TIME LEFT: {waveTimeLeft}s
                </span>
                <span className="pill pill-amber font-mono">
                  <Flame size={13} /> MULTIPLIER {(overdriveBonus * (1 + (upgrades.magnetLevel - 1) * 0.25)).toFixed(2)}×
                </span>
                <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                  Steer: <strong>WASD / Arrows / Mouse / Touch</strong> (Auto-Fire ON)
                </span>
              </div>
              <button
                type="button"
                disabled={novaBombs <= 0}
                onClick={triggerNovaBomb}
                className={`btn btn-sm ${novaBombs > 0 ? 'btn-cyan' : 'btn-ghost'}`}
              >
                <Bomb size={14} /> Fire Nova Bomb [SPACE] ({novaBombs})
              </button>
            </div>

            <canvas
              ref={canvasRef}
              width={Math.round(W * scale)}
              height={Math.round(H * scale)}
              aria-label="Starfighter combat. Use WASD, arrow keys, mouse or touch to fly."
              onPointerMove={handlePointerMove}
              onPointerDown={handlePointerMove}
              style={{
                width: '100%',
                height: 'auto',
                display: 'block',
                borderRadius: 12,
                border: '1px solid rgba(236, 72, 153, 0.35)',
                touchAction: 'none',
                cursor: 'none',
              }}
            />
          </div>
        </div>
      )}

      {phase === 'gameover' && (
        <RunSummaryModal
          title="STARFIGHTER MISSION COMPLETE"
          subtitle={`You flew through Wave ${wave} and destroyed ${kills} alien targets!`}
          victory={wave >= 4}
          score={score}
          answered={answered}
          correct={correct}
          maxStreak={maxStreak}
          extraStats={[
            { label: 'Wave Reached', value: String(wave) },
            { label: 'Targets Destroyed', value: String(kills) },
            { label: 'Cannon Tier', value: `Lv.${upgrades.cannonLevel}` },
          ]}
          runResult={runResult}
          submitting={submitting}
          onPlayAgain={restartGame}
          onBackToHub={onExit}
          onViewLeaderboard={onOpenLeaderboard}
        />
      )}
    </div>
  );
};

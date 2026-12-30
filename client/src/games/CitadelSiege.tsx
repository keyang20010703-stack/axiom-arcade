import { glow, sprite, useSprites, type SpriteSet } from './art';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Shield,
  Zap,
  Play,
  Wrench,
  ArrowLeft,
  Coins,
  Heart,
  Flame,
  Trash2,
  ArrowUpCircle,
  PauseCircle,
  Flag,
} from 'lucide-react';
import type { PublicSettings, Question, QuestionResultLog, RunResponse, Student } from '../types';
import { QuestionDeck } from '../utils/mathGrader';
import { QuestionPanel } from '../components/QuestionPanel';
import { RunSummaryModal } from '../components/RunSummaryModal';
import { api } from '../api';
import { sfx } from '../utils/sfx';

interface CitadelSiegeProps {
  student: Student;
  questions: Question[];
  settings: PublicSettings;
  onExit: () => void;
  onStudentUpdated: (student: Student) => void;
  onOpenLeaderboard: () => void;
}

type TowerKind = 'pulse' | 'cryo' | 'plasma' | 'prism';
type Phase = 'prep_math' | 'build' | 'wave' | 'overdrive_math' | 'victory_prompt' | 'gameover';

interface TowerDef {
  kind: TowerKind;
  name: string;
  cost: number;
  upgradeCosts: [number, number];
  color: string;
  range: [number, number, number]; // in grid cells
  damage: [number, number, number];
  cooldown: [number, number, number]; // seconds
  desc: string;
}

const TOWER_DEFS: Record<TowerKind, TowerDef> = {
  pulse: {
    kind: 'pulse',
    name: 'Arcane Ballista',
    cost: 60,
    upgradeCosts: [75, 120],
    color: '#00f0ff',
    range: [2.8, 3.2, 3.7],
    damage: [18, 32, 52],
    cooldown: [0.55, 0.45, 0.36],
    desc: 'Rapid single-target arcane bolts.',
  },
  cryo: {
    kind: 'cryo',
    name: 'Frost Obelisk',
    cost: 85,
    upgradeCosts: [95, 150],
    color: '#38bdf8',
    range: [2.5, 2.9, 3.3],
    damage: [10, 18, 28],
    cooldown: [1.05, 0.9, 0.78],
    desc: 'Slows enemies by 40–60% for 2.5s.',
  },
  plasma: {
    kind: 'plasma',
    name: 'Alchemist Mortar',
    cost: 120,
    upgradeCosts: [130, 190],
    color: '#ffb020',
    range: [3.2, 3.6, 4.1],
    damage: [45, 78, 125],
    cooldown: [1.55, 1.38, 1.2],
    desc: 'Heavy splash blast (1.3 cell AOE).',
  },
  prism: {
    kind: 'prism',
    name: 'Astral Orrery',
    cost: 110,
    upgradeCosts: [120, 180],
    color: '#d9a6ff',
    range: [2.3, 2.6, 3.0],
    damage: [0, 0, 0],
    cooldown: [1, 1, 1],
    desc: 'Boosts nearby tower speed +25/40/55%.',
  },
};

const COLS = 12;
const ROWS = 8;
const CELL = 60;
const CANVAS_W = COLS * CELL; // 720
const CANVAS_H = ROWS * CELL; // 480

// S-curve winding path (grid coords)
const PATH_POINTS: Array<[number, number]> = [
  [0, 1],
  [3, 1],
  [3, 6],
  [6, 6],
  [6, 1],
  [9, 1],
  [9, 5],
  [11, 5],
];

// Compute all occupied path cells
function buildPathSet(): Set<string> {
  const set = new Set<string>();
  for (let i = 0; i < PATH_POINTS.length - 1; i++) {
    const [x1, y1] = PATH_POINTS[i];
    const [x2, y2] = PATH_POINTS[i + 1];
    const dx = Math.sign(x2 - x1);
    const dy = Math.sign(y2 - y1);
    let cx = x1;
    let cy = y1;
    set.add(`${cx},${cy}`);
    while (cx !== x2 || cy !== y2) {
      cx += dx;
      cy += dy;
      set.add(`${cx},${cy}`);
    }
  }
  return set;
}

const PATH_CELLS = buildPathSet();
const PIXEL_WAYPOINTS = PATH_POINTS.map(([c, r]) => ({
  x: c * CELL + CELL / 2,
  y: r * CELL + CELL / 2,
}));

interface PlacedTower {
  firedAt?: number;
  id: string;
  col: number;
  row: number;
  kind: TowerKind;
  level: 1 | 2 | 3;
  angle: number;
  cooldownLeft: number;
  totalSpent: number;
}

interface Enemy {
  flashUntil?: number;
  id: number;
  kind: 'runner' | 'drone' | 'armor' | 'splitter' | 'boss';
  x: number;
  y: number;
  wpIndex: number;
  hp: number;
  maxHp: number;
  speed: number;
  radius: number;
  color: string;
  slowTimer: number;
  slowFactor: number;
  freezeTimer: number;
  reward: number;
  coreDamage: number;
}

interface BeamFx {
  kind: TowerKind;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  ttl: number;
  maxTtl: number;
  width: number;
}

interface RingFx {
  effect?: 'shatter' | 'plasma' | 'cryo';
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  ttl: number;
  maxTtl: number;
}

interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  ttl: number;
}

const SIEGE_ART = ['valley', 'road', 'bridge', 'pad', 'portal', 'gate', 'pulse', 'cryo',
  'plasma', 'prism', 'runner', 'drone', 'armor', 'splitter', 'titan'];

// Rasterise the terrain once. Road and collision cells always use the same route.
function makeTerrain(art: SpriteSet, scale: number) {
  const base = document.createElement('canvas');
  base.width = CANVAS_W * scale;
  base.height = CANVAS_H * scale;
  const ctx = base.getContext('2d')!;
  ctx.scale(scale, scale);
  ctx.drawImage(art.valley, 0, 0, CANVAS_W, CANVAS_H);
  ctx.fillStyle = '#0927232d';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  const trail = new Path2D();
  for (const point of PIXEL_WAYPOINTS) trail.lineTo(point.x, point.y);
  ctx.lineJoin = ctx.lineCap = 'round';
  ctx.strokeStyle = '#503622ac';
  ctx.lineWidth = 47;
  ctx.shadowColor = '#28160d';
  ctx.shadowBlur = 7;
  ctx.stroke(trail);
  ctx.shadowBlur = 0;
  const stones = ctx.createPattern(art.road, 'repeat')!;
  stones.setTransform(new DOMMatrix().scale(64 / art.road.width));
  ctx.strokeStyle = stones;
  ctx.lineWidth = 43;
  ctx.stroke(trail);
  ctx.drawImage(art.bridge, CELL * 4, CELL * 6 - 1, CELL * 2, CELL + 2);
  sprite(ctx, art.portal, 32, 86, 67);
  sprite(ctx, art.gate, 683, 325, 77);
  // Tint once, so hit flashes need no per-frame pixel reads or filters.
  const flashes: Record<string, HTMLCanvasElement> = {};
  for (const { art: key } of INVADERS) {
    const mask = document.createElement('canvas');
    mask.width = art[key].width;
    mask.height = art[key].height;
    const layer = mask.getContext('2d')!;
    layer.drawImage(art[key], 0, 0);
    layer.globalCompositeOperation = 'source-in';
    layer.fillStyle = '#fff';
    layer.fillRect(0, 0, mask.width, mask.height);
    flashes[key] = mask;
  }
  return { base, trail, flashes };
}

const INVADERS = [
  { art: 'drone', name: 'Vector Drone', trait: 'Clockwork infantry', wave: 1 },
  { art: 'runner', name: 'Byte Runner', trait: 'Fast scout', wave: 2 },
  { art: 'armor', name: 'Iron Polyhedron', trait: 'Resists ballista bolts', wave: 3 },
  { art: 'splitter', name: 'Phase Splitter', trait: 'Splits into two scouts', wave: 4 },
  { art: 'titan', name: 'Omega Titan', trait: 'Siege boss', wave: 5 },
];

function WavePreview({ wave }: { wave: number }) {
  return (
    <aside className="glass-panel invaders">
      <h3>Approaching Axiom Citadel</h3>
      {INVADERS.filter(unit => unit.art === 'titan' ? wave % 5 === 0 : wave >= unit.wave).map(unit => (
        <div key={unit.art}>
          <img src={`/art/${unit.art}.webp`} alt="" />
          <strong>{unit.name}</strong>
          <span>{unit.trait}</span>
        </div>
      ))}
    </aside>
  );
}

function drawTower(ctx: CanvasRenderingContext2D, art: SpriteSet, t: PlacedTower, seconds: number) {
  const size = 44 + t.level * 4;
  const hue = TOWER_DEFS[t.kind].color;
  ctx.save();
  ctx.translate((t.col + .5) * CELL, (t.row + .5) * CELL);
  sprite(ctx, art.pad, 0, 3, 53);
  if (t.level > 1) {
    glow(ctx, 0, 0, 36, hue);
    ctx.save();
    ctx.rotate(seconds);
    ctx.setLineDash([10, 5]);
    ctx.lineWidth = t.level;
    ctx.strokeStyle = t.level === 3 ? '#ffdc7e' : hue;
    ctx.beginPath();
    ctx.arc(0, 0, 27, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  ctx.save();
  if (t.kind === 'prism') ctx.rotate(seconds * .85);
  else if (t.kind === 'cryo') ctx.translate(0, -4 + 2 * Math.sin(seconds * 3));
  else ctx.rotate(t.angle + Math.PI / 2);
  const kick = Math.max(0, 1 - (seconds - (t.firedAt ?? -1)) / .24);
  if (t.kind === 'plasma' && kick > 0) {
    // The carriage stays planted while the barrel slides back.
    ctx.save();
    ctx.beginPath();
    ctx.rect(-size / 2, -size * .19, size, size);
    ctx.clip();
    sprite(ctx, art.plasma, 0, 0, size);
    ctx.restore();
    ctx.beginPath();
    ctx.rect(-size * .26, -size / 2, size * .52, size * .68);
    ctx.clip();
    sprite(ctx, art.plasma, 0, kick * 8, size);
    glow(ctx, 0, -size * .4, 17 * kick, '#ffbf32');
  } else sprite(ctx, art[t.kind], 0, 0, size);
  ctx.restore();
  if (t.kind === 'cryo') {
    glow(ctx, Math.cos(t.angle) * 18, Math.sin(t.angle) * 18, 11, '#bcf7ff');
  }
  ctx.textAlign = 'center';
  ctx.font = 'bold 13px Georgia';
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#261605';
  ctx.fillStyle = '#ffd571';
  const badge = '✦'.repeat(t.level);
  ctx.strokeText(badge, 0, 25);
  ctx.fillText(badge, 0, 25);
  ctx.restore();
}

function drawBurst(ctx: CanvasRenderingContext2D, r: RingFx, p: number, rad: number) {
  if (!r.effect) return;
  const fire = r.effect === 'plasma';
  const frost = r.effect === 'cryo';
  const count = frost ? 8 : 13;
  if (fire) glow(ctx, r.x, r.y, rad + 24, '#ff7c16');
  for (let i = 0; i < count; i++) {
    const angle = 2 * Math.PI * i / count;
    const reach = rad * (frost ? 1 : .54 + .48 * Math.abs(Math.cos(i * 16)));
    ctx.save();
    ctx.translate(r.x + Math.cos(angle) * reach, r.y + Math.sin(angle) * reach + (frost ? 0 : 14 * p * p));
    ctx.rotate(angle + (frost ? 0 : p * 5));
    ctx.fillStyle = frost ? '#e5fbff' : i % 2 ? r.color : '#fff0bc';
    if (fire) glow(ctx, 0, 0, 10 + p * 12, p > .5 ? '#4e4344' : '#ffd667');
    else {
      ctx.beginPath();
      ctx.moveTo(-7, 0);
      ctx.lineTo(4, -2);
      ctx.lineTo(9, 1);
      ctx.lineTo(0, 3);
      ctx.fill();
    }
    ctx.restore();
  }
}

export const CitadelSiege: React.FC<CitadelSiegeProps> = ({
  student,
  questions,
  settings,
  onExit,
  onStudentUpdated,
  onOpenLeaderboard,
}) => {
  const { art, loading } = useSprites(SIEGE_ART);
  const clock = useRef(0);
  const scale = Math.min(1.5, window.devicePixelRatio || 1);
  const terrain = useMemo(() => art && makeTerrain(art, scale), [art, scale]);
  const deck = useMemo(() => new QuestionDeck(questions), [questions]);
  const questionsPerPrep = Math.max(2, Math.min(6, settings.citadelQuestionsPerPrep || 4));

  const [phase, setPhase] = useState<Phase>('prep_math');
  const [wave, setWave] = useState(1);
  const [credits, setCredits] = useState(90);
  const [coreHp, setCoreHp] = useState(20);
  const [streak, setStreak] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);
  const [empCharge, setEmpCharge] = useState(0);
  const [answered, setAnswered] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [prepAnswered, setPrepAnswered] = useState(0);
  const [enemiesDefeated, setEnemiesDefeated] = useState(0);
  const [wavesCleared, setWavesCleared] = useState(0);
  const [score, setScore] = useState(0);
  const [overdriveUsedThisWave, setOverdriveUsedThisWave] = useState(false);

  const [currentQ, setCurrentQ] = useState<Question>(() => deck.draw());
  const [selectedTool, setSelectedTool] = useState<TowerKind>('pulse');
  const [selectedTowerId, setSelectedTowerId] = useState<string | null>(null);
  const [towers, setTowers] = useState<PlacedTower[]>([]);
  const hover = useRef<{ col: number; row: number } | null>(null);
  const [statusMsg, setStatusMsg] = useState('Solve math problems to earn Credits before deploying your defense!');
  const [runResult, setRunResult] = useState<RunResponse | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const questionResultsRef = useRef<QuestionResultLog[]>([]);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Mutable simulation state kept in refs for silky 60fps Canvas rendering
  const simRef = useRef<{
    enemies: Enemy[];
    spawnQueue: Array<{ delay: number; enemy: Omit<Enemy, 'id'> }>;
    spawnTimer: number;
    nextEnemyId: number;
    beams: BeamFx[];
    rings: RingFx[];
    texts: FloatingText[];
    towers: PlacedTower[];
    coreHp: number;
    credits: number;
    score: number;
    enemiesDefeated: number;
    phase: Phase;
    wave: number;
  }>({
    enemies: [],
    spawnQueue: [],
    spawnTimer: 0,
    nextEnemyId: 1,
    beams: [],
    rings: [],
    texts: [],
    towers: [],
    coreHp: 20,
    credits: 90,
    score: 0,
    enemiesDefeated: 0,
    phase: 'prep_math',
    wave: 1,
  });

  // Sync key React states into simRef
  useEffect(() => {
    simRef.current.towers = towers;
  }, [towers]);

  useEffect(() => {
    simRef.current.phase = phase;
  }, [phase]);

  useEffect(() => {
    simRef.current.coreHp = coreHp;
  }, [coreHp]);

  useEffect(() => {
    simRef.current.credits = credits;
  }, [credits]);

  useEffect(() => {
    simRef.current.wave = wave;
  }, [wave]);

  const submitFinalRun = async (finalScore: number, cleared: number, isVictory: boolean) => {
    if (submitting || runResult) return;
    setSubmitting(true);
    try {
      const res = await api.submitRun({
        studentId: student.id,
        game: 'citadel',
        score: finalScore,
        answered,
        correct,
        maxStreak,
        questionResults: questionResultsRef.current,
        meta: { wavesCleared: cleared, victory: isVictory },
      });
      setRunResult(res);
      onStudentUpdated(res.student);
    } catch (e) {
      console.error('Submit run failed', e);
    } finally {
      setSubmitting(false);
    }
  };

  const triggerGameOver = (victory = false) => {
    const finalScore =
      simRef.current.score +
      wavesCleared * 250 +
      correct * 40 +
      Math.max(0, simRef.current.coreHp) * 20 +
      maxStreak * 35;
    setScore(finalScore);
    setPhase('gameover');
    if (victory) sfx.victory();
    else sfx.wrong();
    submitFinalRun(finalScore, wavesCleared, victory);
  };

  // Trigger EMP shockwave
  const fireEmpShockwave = (freeFromOverdrive = false) => {
    const sim = simRef.current;
    if (!freeFromOverdrive && empCharge < 5) return;
    if (!freeFromOverdrive) setEmpCharge(0);
    sfx.emp();

    sim.rings.push({
      x: CANVAS_W / 2,
      y: CANVAS_H / 2,
      radius: 20,
      maxRadius: 460,
      color: '#00f0ff',
      ttl: 0.75,
      maxTtl: 0.75,
    });

    for (const enemy of sim.enemies) {
      const dmg = Math.round(enemy.maxHp * 0.35);
      enemy.hp -= dmg;
      enemy.flashUntil = clock.current + .1;
      enemy.freezeTimer = Math.max(enemy.freezeTimer, 3.2);
      sim.texts.push({
        x: enemy.x,
        y: enemy.y - 14,
        text: `EMP -${dmg}`,
        color: '#00f0ff',
        ttl: 0.9,
      });
    }
    setStatusMsg('EMP SHOCKWAVE DEPLOYED! All enemies damaged & frozen for 3.2s!');
  };

  const handleMathResult = (isCorrect: boolean, q: Question) => {
    questionResultsRef.current.push({ questionId: q.id, isCorrect });
    setAnswered((a) => a + 1);

    if (phase === 'overdrive_math') {
      if (isCorrect) {
        const nextStreak = streak + 1;
        setCorrect((c) => c + 1);
        setStreak(nextStreak);
        setMaxStreak((m) => Math.max(m, nextStreak));
        setCredits((c) => c + 40);
        fireEmpShockwave(true);
      } else {
        setStreak(0);
        deck.requeueMissed(q);
        setStatusMsg('Overdrive missed! Returning to live defense.');
      }
      setCurrentQ(deck.draw());
      setPhase('wave');
      return;
    }

    // Normal PREP_MATH phase
    const nextPrepCount = prepAnswered + 1;
    setPrepAnswered(nextPrepCount);

    if (isCorrect) {
      const nextStreak = streak + 1;
      setCorrect((c) => c + 1);
      setStreak(nextStreak);
      setMaxStreak((m) => Math.max(m, nextStreak));
      setEmpCharge((e) => Math.min(5, e + 1));

      const base = q.difficulty === 'easy' ? 50 : q.difficulty === 'hard' ? 95 : 70;
      const mult = 1 + Math.min(nextStreak - 1, 6) * 0.1;
      const earned = Math.round(base * mult);
      setCredits((c) => c + earned);
      simRef.current.score += 30;
      setScore(simRef.current.score);
      setStatusMsg(`+${earned} Credits charged! (${nextStreak} Streak)`);
    } else {
      setStreak(0);
      deck.requeueMissed(q);
      setStatusMsg('Streak reset — keep charging or head to Build Phase!');
    }

    setCurrentQ(deck.draw());
    if (nextPrepCount >= questionsPerPrep) {
      setPhase('build');
      setStatusMsg(`Charging complete! Deploy & upgrade towers, then click Launch Wave ${wave}.`);
    }
  };

  // Build enemy wave queue
  const launchWave = () => {
    sfx.click();
    const sim = simRef.current;
    const w = wave;
    const hpScale = 1 + 0.28 * (w - 1) + 0.035 * (w - 1) * (w - 1);
    const paceSpeedMult =
      settings.classroomPace === 'relaxed' ? 0.82 : settings.classroomPace === 'blitz' ? 1.15 : 1.0;

    const queue: Array<{ delay: number; enemy: Omit<Enemy, 'id'> }> = [];
    const totalCount = 6 + w * 2;
    const start = PIXEL_WAYPOINTS[0];

    for (let i = 0; i < totalCount; i++) {
      let kind: Enemy['kind'] = 'drone';
      if (w >= 2 && i % 4 === 1) kind = 'runner';
      if (w >= 3 && i % 5 === 3) kind = 'armor';
      if (w >= 4 && i % 6 === 5) kind = 'splitter';

      const baseHp = kind === 'runner' ? 32 : kind === 'armor' ? 95 : kind === 'splitter' ? 62 : 48;
      const baseSpeed = kind === 'runner' ? 92 : kind === 'armor' ? 44 : kind === 'splitter' ? 62 : 64;
      const color =
        kind === 'runner'
          ? '#38bdf8'
          : kind === 'armor'
            ? '#ffb020'
            : kind === 'splitter'
              ? '#ec4899'
              : '#fb7185';
      const maxHp = Math.round(baseHp * hpScale);

      queue.push({
        delay: i === 0 ? 0.3 : 0.95 - Math.min(0.4, w * 0.03),
        enemy: {
          kind,
          x: start.x,
          y: start.y,
          wpIndex: 1,
          hp: maxHp,
          maxHp,
          speed: baseSpeed * paceSpeedMult,
          radius: kind === 'armor' ? 16 : kind === 'runner' ? 11 : 13,
          color,
          slowTimer: 0,
          slowFactor: 1,
          freezeTimer: 0,
          reward: kind === 'armor' ? 16 : 10,
          coreDamage: kind === 'armor' ? 2 : 1,
        },
      });
    }

    // Every 5th wave adds OMEGA TITAN Boss!
    if (w % 5 === 0) {
      sfx.boss();
      const bossHp = Math.round(360 * hpScale);
      queue.push({
        delay: 1.8,
        enemy: {
          kind: 'boss',
          x: start.x,
          y: start.y,
          wpIndex: 1,
          hp: bossHp,
          maxHp: bossHp,
          speed: 36 * paceSpeedMult,
          radius: 23,
          color: '#ff3366',
          slowTimer: 0,
          slowFactor: 1,
          freezeTimer: 0,
          reward: 90,
          coreDamage: 5,
        },
      });
    }

    sim.enemies = [];
    sim.spawnQueue = queue;
    sim.spawnTimer = 0.2;
    setOverdriveUsedThisWave(false);
    setSelectedTowerId(null);
    setPhase('wave');
    setStatusMsg(
      w % 5 === 0
        ? `WARNING: Wave ${w} — OMEGA TITAN BOSS INBOUND!`
        : `Wave ${w} active! Watch your turrets defend the Axiom Core.`
    );
  };

  // Main 60fps simulation & render loop
  useEffect(() => {
    if (!art || !terrain) return;
    let rafId = 0;
    let lastTime = performance.now();

    const step = (now: number) => {
      if (simRef.current.phase !== 'wave' && now - lastTime < 1000 / 24) {
        rafId = requestAnimationFrame(step);
        return;
      }
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const sim = simRef.current;
      if (sim.phase === 'overdrive_math') {
        rafId = requestAnimationFrame(step);
        return;
      }
      clock.current += dt;

      // Update simulation only during live WAVE phase
      if (sim.phase === 'wave') {
        // Spawning
        if (sim.spawnQueue.length > 0) {
          sim.spawnTimer -= dt;
          if (sim.spawnTimer <= 0) {
            const next = sim.spawnQueue.shift()!;
            sim.enemies.push({ id: sim.nextEnemyId++, ...next.enemy });
            sim.spawnTimer = sim.spawnQueue[0]?.delay ?? 0.8;
          }
        }

        // Move enemies
        const spawnedChildren: Enemy[] = [];
        for (let i = sim.enemies.length - 1; i >= 0; i--) {
          const e = sim.enemies[i];
          if (e.hp <= 0) {
            sfx.explosion();
            sim.enemiesDefeated++;
            setEnemiesDefeated(sim.enemiesDefeated);
            sim.credits += e.reward;
            setCredits(sim.credits);

            // Check nearby prism for score boost
            let scoreBonus = e.kind === 'boss' ? 500 : 18;
            for (const t of sim.towers) {
              if (t.kind === 'prism') {
                const tx = t.col * CELL + CELL / 2;
                const ty = t.row * CELL + CELL / 2;
                const r = TOWER_DEFS.prism.range[t.level - 1] * CELL;
                if (Math.hypot(e.x - tx, e.y - ty) <= r) {
                  scoreBonus = Math.round(scoreBonus * 1.2);
                  break;
                }
              }
            }
            sim.score += scoreBonus;
            setScore(sim.score);

            sim.rings.push({
              effect: 'shatter',
              x: e.x,
              y: e.y,
              radius: 4,
              maxRadius: e.kind === 'boss' ? 56 : 26,
              color: e.color,
              ttl: 0.35,
              maxTtl: 0.35,
            });
            sim.texts.push({
              x: e.x,
              y: e.y - 10,
              text: `+${e.reward}c`,
              color: '#ffb020',
              ttl: 0.75,
            });

            if (e.kind === 'splitter') {
              for (let s = 0; s < 2; s++) {
                spawnedChildren.push({
                  id: sim.nextEnemyId++,
                  kind: 'runner',
                  x: e.x + (s === 0 ? -10 : 10),
                  y: e.y + (s === 0 ? -6 : 6),
                  wpIndex: e.wpIndex,
                  hp: Math.round(e.maxHp * 0.35),
                  maxHp: Math.round(e.maxHp * 0.35),
                  speed: e.speed * 1.35,
                  radius: 10,
                  color: '#f472b6',
                  slowTimer: 0,
                  slowFactor: 1,
                  freezeTimer: 0,
                  reward: 6,
                  coreDamage: 1,
                });
              }
            }
            sim.enemies.splice(i, 1);
            continue;
          }

          if (e.freezeTimer > 0) {
            e.freezeTimer -= dt;
            continue;
          }
          if (e.slowTimer > 0) {
            e.slowTimer -= dt;
            if (e.slowTimer <= 0) e.slowFactor = 1;
          }

          const target = PIXEL_WAYPOINTS[e.wpIndex];
          if (!target) continue;
          const dx = target.x - e.x;
          const dy = target.y - e.y;
          const dist = Math.hypot(dx, dy);
          const move = e.speed * e.slowFactor * dt;

          if (dist <= move) {
            e.x = target.x;
            e.y = target.y;
            e.wpIndex++;
            if (e.wpIndex >= PIXEL_WAYPOINTS.length) {
              // Breached core!
              sim.coreHp = Math.max(0, sim.coreHp - e.coreDamage);
              setCoreHp(sim.coreHp);
              sfx.wrong();
              sim.rings.push({
                x: e.x,
                y: e.y,
                radius: 8,
                maxRadius: 44,
                color: '#ff3366',
                ttl: 0.4,
                maxTtl: 0.4,
              });
              sim.enemies.splice(i, 1);
              if (sim.coreHp <= 0) {
                triggerGameOver(false);
                break;
              }
            }
          } else {
            e.x += (dx / dist) * move;
            e.y += (dy / dist) * move;
          }
        }

        if (spawnedChildren.length > 0) {
          sim.enemies.push(...spawnedChildren);
        }

        // Towers fire
        for (const t of sim.towers) {
          if (t.kind === 'prism') continue;
          const def = TOWER_DEFS[t.kind];
          const tx = t.col * CELL + CELL / 2;
          const ty = t.row * CELL + CELL / 2;
          const rangePx = def.range[t.level - 1] * CELL;

          // Compute Prism speed boost
          let speedMult = 1;
          for (const other of sim.towers) {
            if (other.kind === 'prism') {
              const ox = other.col * CELL + CELL / 2;
              const oy = other.row * CELL + CELL / 2;
              const pr = TOWER_DEFS.prism.range[other.level - 1] * CELL;
              if (Math.hypot(tx - ox, ty - oy) <= pr) {
                const boost = other.level === 1 ? 1.25 : other.level === 2 ? 1.4 : 1.55;
                speedMult = Math.max(speedMult, boost);
              }
            }
          }

          t.cooldownLeft -= dt * speedMult;

          // Find target furthest along the path inside range
          let bestTarget: Enemy | null = null;
          let bestProgress = -1;
          for (const e of sim.enemies) {
            if (e.hp <= 0) continue;
            const d = Math.hypot(e.x - tx, e.y - ty);
            if (d <= rangePx) {
              const prog = e.wpIndex * 1000 - Math.hypot(
                (PIXEL_WAYPOINTS[e.wpIndex]?.x || e.x) - e.x,
                (PIXEL_WAYPOINTS[e.wpIndex]?.y || e.y) - e.y
              );
              if (prog > bestProgress) {
                bestProgress = prog;
                bestTarget = e;
              }
            }
          }

          if (bestTarget) {
            t.angle = Math.atan2(bestTarget.y - ty, bestTarget.x - tx);
            if (t.cooldownLeft > 0) continue;
            t.firedAt = clock.current;
            bestTarget.flashUntil = clock.current + .105;
            t.cooldownLeft = def.cooldown[t.level - 1];
            const dmg = def.damage[t.level - 1];

            sfx.laser();
            sim.beams.push({
              kind: t.kind,
              x1: tx,
              y1: ty,
              x2: bestTarget.x,
              y2: bestTarget.y,
              color: def.color,
              ttl: 0.14,
              maxTtl: 0.14,
              width: t.kind === 'plasma' ? 4 : 2.2,
            });

            if (t.kind === 'plasma') {
              const splashR = 1.3 * CELL;
              sim.rings.push({
                effect: 'plasma',
                x: bestTarget.x,
                y: bestTarget.y,
                radius: 6,
                maxRadius: splashR,
                color: '#ffb020',
                ttl: 0.25,
                maxTtl: 0.25,
              });
              for (const other of sim.enemies) {
                if (Math.hypot(other.x - bestTarget.x, other.y - bestTarget.y) <= splashR) {
                  other.flashUntil = clock.current + .105;
                  other.hp -= dmg;
                }
              }
            } else if (t.kind === 'cryo') {
              bestTarget.hp -= dmg;
              bestTarget.slowFactor = t.level === 1 ? 0.6 : t.level === 2 ? 0.5 : 0.4;
              bestTarget.slowTimer = 2.5;
              sim.rings.push({
                effect: 'cryo',
                x: bestTarget.x,
                y: bestTarget.y,
                radius: 5,
                maxRadius: 24,
                color: '#38bdf8',
                ttl: 0.25,
                maxTtl: 0.25,
              });
            } else {
              const actual = bestTarget.kind === 'armor' ? Math.round(dmg * 0.8) : dmg;
              bestTarget.hp -= actual;
            }
          }
        }

        // Check wave clear
        if (sim.spawnQueue.length === 0 && sim.enemies.length === 0 && sim.coreHp > 0) {
          const cleared = sim.wave;
          const waveBonus = 50 + cleared * 15;
          sim.credits += waveBonus;
          sim.score += 200;
          setCredits(sim.credits);
          setScore(sim.score);
          setWavesCleared(cleared);
          sfx.upgrade();

          if (cleared === 10) {
            setPhase('victory_prompt');
            setStatusMsg('WAVE 10 CONQUERED! Claim Victory or push Endless Overclock!');
          } else {
            setWave(cleared + 1);
            setPrepAnswered(0);
            setPhase('prep_math');
            setStatusMsg(`Wave ${cleared} cleared (+${waveBonus} Credits)! Charge up for Wave ${cleared + 1}.`);
          }
        }
      }

      // Decay FX
      for (let i = sim.beams.length - 1; i >= 0; i--) {
        sim.beams[i].ttl -= dt;
        if (sim.beams[i].ttl <= 0) sim.beams.splice(i, 1);
      }
      for (let i = sim.rings.length - 1; i >= 0; i--) {
        sim.rings[i].ttl -= dt;
        if (sim.rings[i].ttl <= 0) sim.rings.splice(i, 1);
      }
      for (let i = sim.texts.length - 1; i >= 0; i--) {
        sim.texts[i].y -= 24 * dt;
        sim.texts[i].ttl -= dt;
        if (sim.texts[i].ttl <= 0) sim.texts.splice(i, 1);
      }

      // ==================== RENDER CANVAS ====================
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.setTransform(scale, 0, 0, scale, 0, 0);
          ctx.drawImage(terrain.base, 0, 0, CANVAS_W, CANVAS_H);
          const seconds = clock.current;
          ctx.save();
          ctx.setLineDash([4, 22]);
          ctx.lineDashOffset = -seconds * 25;
          ctx.lineWidth = 2.5;
          ctx.strokeStyle = '#d7f8ffad';
          ctx.stroke(terrain.trail);
          ctx.restore();
          glow(ctx, 30, 90, 40, '#ff2cdfa6');
          glow(ctx, 686, 330, 42, '#38bdf898');
          for (let i = 0; i < 24; i++) {
            const x = (i * 137 + 13 * Math.sin(seconds + i)) % CANVAS_W;
            const y = (i * 79 + 10 * Math.cos(seconds * .65 + i)) % CANVAS_H;
            glow(ctx, x, y, 3 + 2 * Math.sin(i + seconds * 2), '#fffa8c');
          }
          if (sim.phase === 'build' || sim.phase === 'wave') {
            ctx.globalAlpha = sim.phase === 'build' ? .78 : .35;
            for (let r = 0; r < ROWS; r++) {
              for (let c = 0; c < COLS; c++) {
                if (!PATH_CELLS.has(`${c},${r}`)) sprite(ctx, art.pad, (c + .5) * CELL, (r + .5) * CELL, 33);
              }
            }
            ctx.globalAlpha = 1;
          }

          const hoverCell = hover.current;
          if (hoverCell && (sim.phase === 'build' || sim.phase === 'wave')) {
            const { col, row } = hoverCell;
            const occupied =
              PATH_CELLS.has(`${col},${row}`) ||
              sim.towers.some((t) => t.col === col && t.row === row);
            const cx = col * CELL + CELL / 2;
            const cy = row * CELL + CELL / 2;
            if (!occupied) {
              const def = TOWER_DEFS[selectedTool];
              ctx.save();
              ctx.fillStyle = 'rgba(0, 240, 255, 0.08)';
              ctx.strokeStyle = def.color + '88';
              ctx.lineWidth = 1.5;
              ctx.beginPath();
              ctx.arc(cx, cy, def.range[0] * CELL, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
              ctx.globalAlpha = .75;
              sprite(ctx, art[selectedTool], cx, cy, 48);
              ctx.restore();
            }
          }

          // Prism Aura Lines
          for (const t of sim.towers) {
            if (t.kind === 'prism') {
              const tx = t.col * CELL + CELL / 2;
              const ty = t.row * CELL + CELL / 2;
              const r = TOWER_DEFS.prism.range[t.level - 1] * CELL;
              ctx.save();
              ctx.setLineDash([8, 4, 2, 4]);
              ctx.lineDashOffset = -seconds * 30;
              ctx.strokeStyle = '#ffe08e';
              ctx.lineWidth = 2.4;
              for (const ally of sim.towers) {
                if (ally.kind === 'prism') continue;
                const x = (ally.col + .5) * CELL, y = (ally.row + .5) * CELL;
                if (Math.hypot(x - tx, y - ty) > r) continue;
                ctx.beginPath();
                ctx.moveTo(tx, ty);
                ctx.lineTo(x, y);
                ctx.stroke();
              }
              ctx.restore();
            }
          }

          // Towers
          for (const t of sim.towers) {
            const def = TOWER_DEFS[t.kind];
            const tx = t.col * CELL + CELL / 2;
            const ty = t.row * CELL + CELL / 2;

            if (t.id === selectedTowerId) {
              ctx.save();
              ctx.strokeStyle = def.color;
              ctx.fillStyle = def.color + '18';
              ctx.lineWidth = 1.5;
              ctx.beginPath();
              ctx.arc(tx, ty, def.range[t.level - 1] * CELL, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
              ctx.restore();
            }

            drawTower(ctx, art, t, seconds);
          }

          for (const e of sim.enemies) {
            const size = e.kind === 'boss' ? 90 : e.radius * 3.45;
            const gait = e.freezeTimer > 0 ? 0 : Math.sin(seconds * 11 + e.id);
            ctx.save();
            ctx.translate(e.x, e.y - 4 - Math.abs(gait) * 2);
            ctx.rotate(gait * .07);
            const key = e.kind === 'boss' ? 'titan' : e.kind;
            sprite(ctx, art[key], 0, 0, size);
            if ((e.flashUntil ?? 0) > seconds) {
              ctx.globalAlpha = .78;
              sprite(ctx, terrain.flashes[key], 0, 0, size);
            }
            if (e.freezeTimer > 0 || e.slowTimer > 0) {
              glow(ctx, 0, 0, size * .65, e.freezeTimer > 0 ? '#b5efffdd' : '#64cffff0');
            }
            ctx.restore();
            const barY = Math.max(2, e.y - size / 2 - 12);
            // HP bar
            const barW = e.kind === 'boss' ? 46 : 28;
            const pct = Math.max(0, e.hp / e.maxHp);
            ctx.fillStyle = 'rgba(0,0,0,0.7)';
            ctx.fillRect(e.x - barW / 2, barY, barW, 4);
            ctx.fillStyle = pct > 0.5 ? '#10b981' : pct > 0.25 ? '#ffb020' : '#ff3366';
            ctx.fillRect(e.x - barW / 2, barY, barW * pct, 4);
          }

          // Beams
          for (const b of sim.beams) {
            ctx.save();
            ctx.globalAlpha = b.ttl / b.maxTtl;
            ctx.strokeStyle = b.color;
            ctx.lineWidth = b.width;
            ctx.shadowColor = b.color;
            ctx.shadowBlur = 10;
            const p = Math.min(1, (1 - b.ttl / b.maxTtl) * 1.4);
            const dx = b.x2 - b.x1, dy = b.y2 - b.y1;
            ctx.translate(b.x1, b.y1);
            ctx.rotate(Math.atan2(dy, dx));
            const dist = Math.hypot(dx, dy) * p;
            const tail = ctx.createLinearGradient(dist - 76, 0, dist + 1, 0);
            tail.addColorStop(0, 'transparent');
            tail.addColorStop(.7, b.color);
            tail.addColorStop(1, '#fff');
            ctx.fillStyle = tail;
            ctx.fillRect(Math.max(0, dist - 76), -b.width / 2, Math.min(dist, 76), b.width);
            if (b.kind === 'pulse') {
              ctx.beginPath();
              ctx.moveTo(dist + 9, 0);
              ctx.lineTo(dist - 6, -4);
              ctx.lineTo(dist - 3, 0);
              ctx.lineTo(dist - 6, 4);
              ctx.fill();
            } else glow(ctx, dist, 0, 16, '#fff');
            ctx.restore();
          }

          // Rings
          for (const r of sim.rings) {
            const p = 1 - r.ttl / r.maxTtl;
            const rad = r.radius + (r.maxRadius - r.radius) * p;
            ctx.save();
            ctx.globalAlpha = r.ttl / r.maxTtl;
            ctx.strokeStyle = r.color;
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(r.x, r.y, rad, 0, Math.PI * 2);
            ctx.stroke();
            drawBurst(ctx, r, p, rad);
            ctx.restore();
          }

          // Floating texts
          for (const ft of sim.texts) {
            ctx.save();
            ctx.globalAlpha = Math.min(1, ft.ttl * 1.4);
            ctx.fillStyle = ft.color;
            ctx.font = 'bold 12px JetBrains Mono, monospace';
            ctx.textAlign = 'center';
            ctx.fillText(ft.text, ft.x, ft.y);
            ctx.restore();
          }

        }
      }

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [art, terrain, scale, selectedTool, selectedTowerId]);

  const getCellFromMouse = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const scaleX = CANVAS_W / rect.width;
    const scaleY = CANVAS_H / rect.height;
    const col = Math.floor(((e.clientX - rect.left) * scaleX) / CELL);
    const row = Math.floor(((e.clientY - rect.top) * scaleY) / CELL);
    if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return null;
    return { col, row };
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (phase !== 'build' && phase !== 'wave') return;
    const cell = getCellFromMouse(e);
    if (!cell) return;

    const existing = towers.find((t) => t.col === cell.col && t.row === cell.row);
    if (existing) {
      sfx.click();
      setSelectedTowerId(existing.id === selectedTowerId ? null : existing.id);
      return;
    }

    if (PATH_CELLS.has(`${cell.col},${cell.row}`)) {
      setSelectedTowerId(null);
      return;
    }

    const def = TOWER_DEFS[selectedTool];
    if (credits < def.cost) {
      sfx.wrong();
      setStatusMsg(`Need ${def.cost} Credits to deploy ${def.name}.`);
      return;
    }

    const newTower: PlacedTower = {
      id: `tw-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      col: cell.col,
      row: cell.row,
      kind: selectedTool,
      level: 1,
      angle: 0,
      cooldownLeft: 0,
      totalSpent: def.cost,
    };
    sfx.upgrade();
    setCredits((c) => c - def.cost);
    setTowers((prev) => [...prev, newTower]);
    setSelectedTowerId(newTower.id);
    setStatusMsg(`${def.name} deployed!`);
  };

  const selectedTower = towers.find((t) => t.id === selectedTowerId) || null;

  const upgradeSelectedTower = () => {
    if (!selectedTower || selectedTower.level >= 3) return;
    const def = TOWER_DEFS[selectedTower.kind];
    const cost = def.upgradeCosts[selectedTower.level - 1];
    if (credits < cost) {
      sfx.wrong();
      setStatusMsg(`Need ${cost} Credits to upgrade to Level ${selectedTower.level + 1}.`);
      return;
    }
    sfx.upgrade();
    setCredits((c) => c - cost);
    setTowers((prev) =>
      prev.map((t) =>
        t.id === selectedTower.id
          ? { ...t, level: (t.level + 1) as 2 | 3, totalSpent: t.totalSpent + cost }
          : t
      )
    );
    setStatusMsg(`${def.name} upgraded to Level ${selectedTower.level + 1}!`);
  };

  const sellSelectedTower = () => {
    if (!selectedTower) return;
    const refund = Math.round(selectedTower.totalSpent * 0.7);
    sfx.click();
    setCredits((c) => c + refund);
    setTowers((prev) => prev.filter((t) => t.id !== selectedTower.id));
    setSelectedTowerId(null);
    setStatusMsg(`Turret salvaged for +${refund} Credits.`);
  };

  const repairCore = () => {
    if (coreHp >= 20 || credits < 100) return;
    sfx.shield();
    setCredits((c) => c - 100);
    setCoreHp((h) => Math.min(20, h + 3));
    setStatusMsg('Axiom Core repaired (+3 HP)!');
  };

  const restartGame = () => {
    simRef.current = {
      enemies: [],
      spawnQueue: [],
      spawnTimer: 0,
      nextEnemyId: 1,
      beams: [],
      rings: [],
      texts: [],
      towers: [],
      coreHp: 20,
      credits: 90,
      score: 0,
      enemiesDefeated: 0,
      phase: 'prep_math',
      wave: 1,
    };
    questionResultsRef.current = [];
    setPhase('prep_math');
    setWave(1);
    setCredits(90);
    setCoreHp(20);
    setStreak(0);
    setMaxStreak(0);
    setEmpCharge(0);
    setAnswered(0);
    setCorrect(0);
    setPrepAnswered(0);
    setEnemiesDefeated(0);
    setWavesCleared(0);
    setScore(0);
    setTowers([]);
    setSelectedTowerId(null);
    setRunResult(null);
    setCurrentQ(deck.draw());
    setStatusMsg('New Siege initialized! Charge energy by solving math questions.');
  };

  if (!art) return loading;

  return (
    <div className="container">
      {/* Top Bar */}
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
            <div className="font-display" style={{ fontSize: 18, fontWeight: 800, color: '#00f0ff' }}>
              CITADEL SIEGE
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{statusMsg}</div>
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
          <span className="pill pill-cyan font-mono">WAVE {wave}</span>
          <span className="pill pill-amber font-mono">
            <Coins size={13} /> {credits}c
          </span>
          <span className="pill pill-crimson font-mono">
            <Heart size={13} /> {coreHp}/20
          </span>
          <span className="pill pill-emerald font-mono">SCORE {score.toLocaleString()}</span>
          <span className="pill pill-violet font-mono">
            <Zap size={13} /> EMP {empCharge}/5
          </span>
          {(phase === 'prep_math' || phase === 'build') && answered > 0 && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => triggerGameOver(wavesCleared >= 10)}
              title="Finish early and save your score"
            >
              <Flag size={14} /> Bank Score
            </button>
          )}
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="siege-layout"
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1.55fr) minmax(340px, 1fr)',
          gap: 18,
          alignItems: 'start',
        }}
      >
        {/* Left: Canvas Battlefield */}
        <div className="glass-panel" style={{ padding: 14 }}>
          <div style={{ position: 'relative' }}>
            <canvas
              ref={canvasRef}
              width={Math.round(CANVAS_W * scale)}
              height={Math.round(CANVAS_H * scale)}
              aria-label="Highland path from the shadow portal to Axiom Citadel"
              onClick={handleCanvasClick}
              onMouseMove={(e) => {
                if (phase !== 'build' && phase !== 'wave') return;
                const cell = getCellFromMouse(e);
                hover.current = cell;
              }}
              onMouseLeave={() => { hover.current = null; }}
              style={{
                width: '100%',
                height: 'auto',
                display: 'block',
                borderRadius: 12,
                border: '1px solid rgba(0, 240, 255, 0.28)',
                cursor: phase === 'build' || phase === 'wave' ? 'crosshair' : 'default',
              }}
            />

            {/* Phase Badge on Canvas */}
            <div style={{ marginTop: 8, display: 'flex', gap: 6 }}>
              <span
                className={`pill ${
                  phase === 'prep_math'
                    ? 'pill-amber'
                    : phase === 'build'
                      ? 'pill-cyan'
                      : 'pill-crimson'
                }`}
              >
                {phase === 'prep_math'
                  ? `STEP 1: CHARGE ENERGY (${prepAnswered}/${questionsPerPrep})`
                  : phase === 'build'
                    ? 'STEP 2: DEPLOY & UPGRADE TURRETS'
                    : phase === 'overdrive_math'
                      ? 'TIME FROZEN: OVERDRIVE'
                      : `STEP 3: WAVE ${wave} AUTO-BATTLE`}
              </span>
            </div>
          </div>

          {/* Tower Bar under Canvas */}
          <div className="tower-bar"
            style={{
              marginTop: 12,
              display: 'grid',
              gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
              gap: 8,
            }}
          >
            {(Object.values(TOWER_DEFS) as TowerDef[]).map((def) => {
              const active = selectedTool === def.kind;
              const affordable = credits >= def.cost;
              return (
                <button
                  key={def.kind}
                  type="button"
                  onClick={() => {
                    sfx.click();
                    setSelectedTool(def.kind);
                    setSelectedTowerId(null);
                  }}
                  style={{
                    padding: '10px 10px',
                    borderRadius: 11,
                    textAlign: 'left',
                    cursor: 'pointer',
                    background: active ? `${def.color}20` : 'rgba(15, 23, 42, 0.78)',
                    border: `1.5px solid ${active ? def.color : 'rgba(148, 163, 184, 0.2)'}`,
                    opacity: affordable ? 1 : 0.6,
                    color: '#f8fafc',
                  }}
                >
                  <img src={`/art/${def.kind}.webp`} alt="" />
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong style={{ fontSize: 13, color: def.color }}>{def.name}</strong>
                    <span className="font-mono" style={{ fontSize: 12, color: 'var(--amber)' }}>
                      {def.cost}c
                    </span>
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 4 }}>
                    {def.desc}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Focused Phase Panel (Zero Split-Attention!) */}
        <div>
          {(phase === 'prep_math' || phase === 'overdrive_math') && (
            <div>
              <div style={{ marginBottom: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="font-heading" style={{ fontWeight: 700, fontSize: 15, color: '#00f0ff' }}>
                  {phase === 'overdrive_math'
                    ? 'TACTICAL OVERDRIVE — Solve 1 Question for EMP!'
                    : `PREP CHARGE (${prepAnswered}/${questionsPerPrep}) — Battlefield Paused`}
                </span>
                {phase === 'prep_math' && (prepAnswered >= 1 || towers.length > 0) && (
                  <button
                    type="button"
                    className="btn btn-cyan btn-sm"
                    onClick={() => {
                      sfx.click();
                      setPhase('build');
                      setStatusMsg('Click empty stone pads to deploy turrets, then Launch Wave!');
                    }}
                  >
                    <Wrench size={14} /> Build Now
                  </button>
                )}
              </div>
              <QuestionPanel
                question={currentQ}
                streak={streak}
                accentColor="cyan"
                compact
                headerNote={
                  phase === 'overdrive_math' ? 'Time Frozen' : `Wave ${wave} Prep`
                }
                onResult={handleMathResult}
              />
            </div>
          )}

          {phase === 'build' && (
            <div className="glass-panel anim-pop" style={{ padding: 20 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                <Wrench size={18} color="#00f0ff" />
                <h3 className="font-display" style={{ margin: 0, fontSize: 17 }}>
                  TACTICAL BUILD PHASE
                </h3>
              </div>
              <p style={{ margin: '0 0 16px', fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                Select a turret below the map and click any empty stone pad to build. Click an existing turret to upgrade or sell. No enemies will spawn until you launch!
              </p>

              {/* Selected Tower Inspector */}
              {selectedTower && (
                <div
                  style={{
                    padding: 14,
                    borderRadius: 12,
                    background: 'rgba(6, 10, 22, 0.78)',
                    border: `1px solid ${TOWER_DEFS[selectedTower.kind].color}66`,
                    marginBottom: 16,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                    <strong style={{ color: TOWER_DEFS[selectedTower.kind].color }}>
                      {TOWER_DEFS[selectedTower.kind].name} (Lv.{selectedTower.level})
                    </strong>
                    <span className="pill pill-slate">
                      Range {TOWER_DEFS[selectedTower.kind].range[selectedTower.level - 1]}
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                    {selectedTower.level < 3 ? (
                      <button
                        type="button"
                        className="btn btn-amber btn-sm"
                        style={{ flex: 1 }}
                        disabled={credits < TOWER_DEFS[selectedTower.kind].upgradeCosts[selectedTower.level - 1]}
                        onClick={upgradeSelectedTower}
                      >
                        <ArrowUpCircle size={15} /> Upgrade (
                        {TOWER_DEFS[selectedTower.kind].upgradeCosts[selectedTower.level - 1]}c)
                      </button>
                    ) : (
                      <span className="pill pill-emerald" style={{ flex: 1, justifyContent: 'center' }}>
                        MAX LEVEL
                      </span>
                    )}
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={sellSelectedTower}
                    >
                      <Trash2 size={14} /> Sell (+{Math.round(selectedTower.totalSpent * 0.7)}c)
                    </button>
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <button
                  type="button"
                  className="btn btn-cyan"
                  style={{ width: '100%', padding: '14px 16px', fontSize: 16 }}
                  onClick={launchWave}
                >
                  <Play size={18} fill="currentColor" /> LAUNCH WAVE {wave}
                </button>

                {coreHp < 20 && (
                  <button
                    type="button"
                    className="btn btn-emerald btn-sm"
                    disabled={credits < 100}
                    onClick={repairCore}
                  >
                    <Shield size={15} /> Repair Axiom Core (+3 HP • 100c)
                  </button>
                )}

                {prepAnswered < questionsPerPrep && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setPhase('prep_math')}
                  >
                    Back to Math Charging ({questionsPerPrep - prepAnswered} Qs left)
                  </button>
                )}
              </div>
            </div>
          )}

          {phase === 'wave' && (
            <div className="glass-panel anim-pop" style={{ padding: 20 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                <Flame size={19} color="#ffb020" />
                <h3 className="font-display" style={{ margin: 0, fontSize: 17 }}>
                  WAVE {wave} AUTO-BATTLE
                </h3>
              </div>
              <p style={{ margin: '0 0 16px', fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                Sit back and watch your defense! You can still place/upgrade turrets if you have Credits, or trigger an emergency freeze below.
              </p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <button
                  type="button"
                  className="btn btn-cyan"
                  disabled={empCharge < 5}
                  onClick={() => fireEmpShockwave(false)}
                >
                  <Zap size={16} />{' '}
                  {empCharge >= 5
                    ? 'FIRE EMP SHOCKWAVE! (35% DMG + Freeze)'
                    : `EMP Shockwave (${empCharge}/5 Streak Charge)`}
                </button>

                <button
                  type="button"
                  className="btn btn-violet"
                  disabled={overdriveUsedThisWave}
                  onClick={() => {
                    sfx.click();
                    setOverdriveUsedThisWave(true);
                    setCurrentQ(deck.draw());
                    setPhase('overdrive_math');
                  }}
                >
                  <PauseCircle size={16} />{' '}
                  {overdriveUsedThisWave
                    ? 'Tactical Overdrive Used This Wave'
                    : 'TACTICAL OVERDRIVE (Freeze & Answer for EMP)'}
                </button>
              </div>

              {selectedTower && (
                <div
                  style={{
                    marginTop: 14,
                    padding: 12,
                    borderRadius: 10,
                    background: 'rgba(6, 10, 22, 0.75)',
                    border: '1px solid var(--border-subtle)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <span style={{ fontSize: 13 }}>
                    {TOWER_DEFS[selectedTower.kind].name} Lv.{selectedTower.level}
                  </span>
                  {selectedTower.level < 3 && (
                    <button
                      type="button"
                      className="btn btn-amber btn-sm"
                      disabled={credits < TOWER_DEFS[selectedTower.kind].upgradeCosts[selectedTower.level - 1]}
                      onClick={upgradeSelectedTower}
                    >
                      Upgrade ({TOWER_DEFS[selectedTower.kind].upgradeCosts[selectedTower.level - 1]}c)
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {(phase === 'build' || phase === 'wave') && <WavePreview wave={wave} />}

          {phase === 'victory_prompt' && (
            <div
              className="glass-panel anim-pop"
              style={{ padding: 22, borderColor: 'rgba(16, 185, 129, 0.6)', textAlign: 'center' }}
            >
              <h3 className="font-display" style={{ margin: 0, fontSize: 20, color: '#34d399' }}>
                CITADEL SECURED!
              </h3>
              <p style={{ fontSize: 14, color: 'var(--text-secondary)', margin: '8px 0 18px' }}>
                You survived all 10 waves and defeated the Omega Titan! Bank your Victory Score now or push into Endless Overclock!
              </p>
              <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
                <button
                  type="button"
                  className="btn btn-emerald"
                  onClick={() => triggerGameOver(true)}
                >
                  Claim Victory
                </button>
                <button
                  type="button"
                  className="btn btn-amber"
                  onClick={() => {
                    setWave(11);
                    setPrepAnswered(0);
                    setPhase('prep_math');
                  }}
                >
                  Endless Overclock
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {phase === 'gameover' && (
        <RunSummaryModal
          title={wavesCleared >= 10 ? 'CITADEL VICTORY!' : 'CORE BREACHED'}
          subtitle={
            wavesCleared >= 10
              ? `Outstanding defense! You defended ${wavesCleared} waves.`
              : `Your turrets held through Wave ${wave} and eliminated ${enemiesDefeated} hostiles.`
          }
          victory={wavesCleared >= 10}
          score={score}
          answered={answered}
          correct={correct}
          maxStreak={maxStreak}
          extraStats={[
            { label: 'Waves Cleared', value: String(wavesCleared) },
            { label: 'Enemies Defeated', value: String(enemiesDefeated) },
            { label: 'Turrets Built', value: String(towers.length) },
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

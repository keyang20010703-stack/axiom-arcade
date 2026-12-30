import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Shield,
  Zap,
  Heart,
  Flame,
  ArrowLeft,
  Flag,
} from 'lucide-react';
import type { PublicSettings, Question, QuestionResultLog, RunResponse, Student } from '../types';
import { QuestionDeck } from '../utils/mathGrader';
import { QuestionPanel } from '../components/QuestionPanel';
import { RunSummaryModal } from '../components/RunSummaryModal';
import { api } from '../api';
import { sfx } from '../utils/sfx';

interface DungeonBlitzProps {
  student: Student;
  questions: Question[];
  settings: PublicSettings;
  onExit: () => void;
  onStudentUpdated: (student: Student) => void;
  onOpenLeaderboard: () => void;
}

type HeroClassId = 'knight' | 'mage' | 'hacker';
type Attack = 'hero' | 'foe' | 'block';
type Phase = 'select_hero' | 'combat' | 'perk_draft' | 'gameover';

interface HeroClassDef {
  id: HeroClassId;
  name: string;
  tagline: string;
  maxHp: number;
  startShield: number;
  critMult: number;
  ultHitsNeeded: number;
  color: string;
}

const HERO_CLASSES: HeroClassDef[] = [
  {
    id: 'knight',
    name: 'Cyber Knight',
    tagline: 'High HP & starting Energy Shield for steady climbs.',
    maxHp: 125,
    startShield: 20,
    critMult: 1.6,
    ultHitsNeeded: 4,
    color: '#00f0ff',
  },
  {
    id: 'mage',
    name: 'Quantum Mage',
    tagline: 'Devastating +25% Critical Hit power for fast solvers.',
    maxHp: 95,
    startShield: 10,
    critMult: 1.85,
    ultHitsNeeded: 4,
    color: '#c084fc',
  },
  {
    id: 'hacker',
    name: 'Logic Hacker',
    tagline: 'Charges Ultimate Skills in just 3 hits instead of 4.',
    maxHp: 105,
    startShield: 12,
    critMult: 1.65,
    ultHitsNeeded: 3,
    color: '#10b981',
  },
];

interface Perk {
  id: string;
  name: string;
  rarity: 'COMMON' | 'RARE' | 'EPIC';
  desc: string;
}

const PERK_POOL: Perk[] = [
  { id: 'vamp', name: 'Vampiric Logic', rarity: 'RARE', desc: 'Heal +8 HP every time you answer correctly.' },
  { id: 'crit', name: 'Overclock Crit', rarity: 'RARE', desc: '+35% Crit damage and +3s wider Crit window.' },
  { id: 'aegis', name: 'Aegis Core', rarity: 'COMMON', desc: 'Gain +30 Shield now and +15 Shield every new floor.' },
  { id: 'second_wind', name: 'Second Wind', rarity: 'EPIC', desc: 'Block the next wrong-answer strike & keep your combo.' },
  { id: 'catalyst', name: 'Combo Catalyst', rarity: 'RARE', desc: 'Double your combo streak damage multiplier growth.' },
  { id: 'greed', name: 'Golden Greed', rarity: 'COMMON', desc: '+30% bonus score from all combat and bosses.' },
  { id: 'slayer', name: 'Titan Slayer', rarity: 'EPIC', desc: '+45% bonus damage against Bosses and +12 base ATK.' },
  { id: 'medkit', name: 'Nano Medkit', rarity: 'COMMON', desc: 'Increase Max HP by +20 and restore 45% HP immediately.' },
];

interface EnemyState {
  art: string;
  name: string;
  title: string;
  isBoss: boolean;
  hp: number;
  maxHp: number;
  atk: number;
  color: string;
  turnsUntilCharge: number;
  isCharging: boolean;
}

const BOSS_NAMES = [
  { name: 'FRACTION SENTINEL', title: 'Floor 5 Boss', color: '#ffb020' },
  { name: 'INDEX GOLEM', title: 'Floor 10 Boss', color: '#ec4899' },
  { name: 'LINEAR PHANTOM', title: 'Floor 15 Boss', color: '#a855f7' },
  { name: 'PYTHAGORAS TITAN', title: 'Apex Boss', color: '#ff3366' },
];

const MOBS = [
  { name: 'Algebra Cyclops', art: 'eye' },
  { name: 'Negative Wraith', art: 'wraith' },
  { name: 'Matrix Samurai', art: 'samurai' },
  { name: 'Decimal Viper', art: 'viper' },
];

function createEnemy(floor: number): EnemyState {
  const isBoss = floor % 5 === 0;
  if (isBoss) {
    const bossIdx = Math.min(BOSS_NAMES.length - 1, Math.floor(floor / 5) - 1);
    const info = BOSS_NAMES[bossIdx];
    const maxHp = Math.round(170 + floor * 26);
    return {
      name: info.name,
      art: `boss-${bossIdx + 1}`,
      title: `Floor ${floor} Boss`,
      isBoss: true,
      hp: maxHp,
      maxHp,
      atk: Math.round(18 + floor * 1.4),
      color: info.color,
      turnsUntilCharge: 2,
      isCharging: false,
    };
  }
  const mob = MOBS[(floor - 1) % 5];
  const maxHp = Math.round(68 + floor * 15);
  return {
    ...mob,
    title: `Floor ${floor} Guardian`,
    isBoss: false,
    hp: maxHp,
    maxHp,
    atk: Math.round(11 + floor * 1.15),
    color: floor % 2 === 0 ? '#f472b6' : '#38bdf8',
    turnsUntilCharge: 99,
    isCharging: false,
  };
}

export const DungeonBlitz: React.FC<DungeonBlitzProps> = ({
  student,
  questions,
  settings,
  onExit,
  onStudentUpdated,
  onOpenLeaderboard,
}) => {
  const deck = useMemo(() => new QuestionDeck(questions), [questions]);

  const [phase, setPhase] = useState<Phase>('select_hero');
  const [heroClass, setHeroClass] = useState<HeroClassDef>(HERO_CLASSES[0]);
  const [hp, setHp] = useState(125);
  const [maxHp, setMaxHp] = useState(125);
  const [shield, setShield] = useState(20);
  const [ultCharge, setUltCharge] = useState(0);
  const [novaArmed, setNovaArmed] = useState(false);

  const [floor, setFloor] = useState(1);
  const [enemy, setEnemy] = useState<EnemyState>(() => createEnemy(1));
  const [perks, setPerks] = useState<Record<string, number>>({});
  const [secondWindReady, setSecondWindReady] = useState(false);
  const [draftChoices, setDraftChoices] = useState<Perk[]>([]);

  const [currentQ, setCurrentQ] = useState<Question>(() => deck.draw());
  const [critPercent, setCritPercent] = useState(100);
  const [attack, setAttack] = useState<Attack | null>(null);
  const [frame, setFrame] = useState(0);
  const turnBusy = attack !== null;
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const [streak, setStreak] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);
  const [answered, setAnswered] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [bossesSlain, setBossesSlain] = useState(0);
  const [totalDamage, setTotalDamage] = useState(0);
  const [score, setScore] = useState(0);

  // Visual combat feedback
  const [combatLog, setCombatLog] = useState('Choose your cyber hero to enter the Dungeon!');
  const [dmgPopup, setDmgPopup] = useState<{ text: string; side: 'enemy' | 'hero'; color: string } | null>(null);

  const [runResult, setRunResult] = useState<RunResponse | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const questionResultsRef = useRef<QuestionResultLog[]>([]);

  const ultNeeded = heroClass.ultHitsNeeded;
  const ultReady = ultCharge >= ultNeeded;

  // Crit speed timer (Relaxed pace keeps it at 100% — zero rush!)
  useEffect(() => {
    if (phase !== 'combat' || turnBusy) return;
    if (settings.classroomPace === 'relaxed') {
      setCritPercent(100);
      return;
    }

    const baseSec =
      currentQ.difficulty === 'easy' ? 10 : currentQ.difficulty === 'hard' ? 24 : 16;
    const paceFactor = settings.classroomPace === 'blitz' ? 0.65 : 1.0;
    const perkBonus = (perks.crit || 0) * 3;
    const totalSec = baseSec * paceFactor + perkBonus;

    setCritPercent(100);
    const start = performance.now();
    const timer = window.setInterval(() => {
      const elapsed = (performance.now() - start) / 1000;
      const pct = Math.max(0, 100 - (elapsed / totalSec) * 100);
      setCritPercent(pct);
    }, 80);

    return () => window.clearInterval(timer);
  }, [currentQ.id, phase, turnBusy, settings.classroomPace, perks.crit]);

  const startWithHero = (cls: HeroClassDef) => {
    sfx.upgrade();
    setHeroClass(cls);
    setHp(cls.maxHp);
    setMaxHp(cls.maxHp);
    setShield(cls.startShield);
    setUltCharge(0);
    setNovaArmed(false);
    setFloor(1);
    setEnemy(createEnemy(1));
    setPerks({});
    setSecondWindReady(false);
    setStreak(0);
    setMaxStreak(0);
    setAnswered(0);
    setCorrect(0);
    setBossesSlain(0);
    setTotalDamage(0);
    setScore(0);
    setRunResult(null);
    questionResultsRef.current = [];
    setCurrentQ(deck.draw());
    setCombatLog(`Entered Floor 1 as ${cls.name}. Answer fast for Critical Hits!`);
    setPhase('combat');
  };

  const finishRun = async (finalScore: number, floorsClearedCount: number, bosses: number) => {
    setPhase('gameover');
    if (submitting || runResult) return;
    setSubmitting(true);
    try {
      const res = await api.submitRun({
        studentId: student.id,
        game: 'dungeon',
        score: finalScore,
        answered,
        correct,
        maxStreak,
        questionResults: questionResultsRef.current,
        meta: { floorsCleared: floorsClearedCount, bossesSlain: bosses, hero: heroClass.name },
      });
      setRunResult(res);
      onStudentUpdated(res.student);
    } catch (e) {
      console.error('Dungeon submit failed', e);
    } finally {
      setSubmitting(false);
    }
  };

  const castAegisShield = () => {
    if (!ultReady || turnBusy) return;
    sfx.shield();
    setUltCharge(0);
    setNovaArmed(false);
    setHp((h) => Math.min(maxHp, h + 28));
    setShield((s) => s + 35);
    setDmgPopup({ text: '+28 HP / +35 SHIELD', side: 'hero', color: '#34d399' });
    setCombatLog('AEGIS SHIELD activated! Restored +28 HP and +35 Energy Shield!');
    timers.current = [window.setTimeout(() => setDmgPopup(null), 1000)];
  };

  const armNovaStrike = () => {
    if (!ultReady || turnBusy) return;
    sfx.upgrade();
    setNovaArmed((v) => !v);
    setCombatLog(novaArmed ? 'Nova Strike disarmed. Ultimate charge retained.' :
      'NOVA STRIKE armed! Next correct answer unleashes 2.6× damage + Stun!');
  };

  const openPerkDraft = (nextFloor: number, updatedScore: number, wasBoss: boolean) => {
    const shuffled = [...PERK_POOL].sort(() => Math.random() - 0.5).slice(0, 3);
    setDraftChoices(shuffled);
    setScore(updatedScore);
    setCombatLog(
      wasBoss
        ? `BOSS SLAIN! Claim a Roguelike Upgrade before Floor ${nextFloor}!`
        : `Floor ${nextFloor - 1} cleared! Draft 1 of 3 Roguelike Perks.`
    );
    setPhase('perk_draft');
  };

  const pickPerk = (perk: Perk) => {
    sfx.upgrade();
    const nextPerks = { ...perks, [perk.id]: (perks[perk.id] || 0) + 1 };
    setPerks(nextPerks);

    if (perk.id === 'aegis') {
      setShield((s) => s + 30);
    } else if (perk.id === 'second_wind') {
      setSecondWindReady(true);
    } else if (perk.id === 'medkit') {
      const nextMax = maxHp + 20;
      setMaxHp(nextMax);
      setHp((h) => Math.min(nextMax, h + Math.round(nextMax * 0.45)));
    }

    const nextFloor = floor + 1;
    // Per-floor passive shield from Aegis Core
    if ((nextPerks.aegis || 0) > 0) {
      setShield((s) => s + 15 * nextPerks.aegis);
    }
    if ((nextPerks.second_wind || 0) > 0 && nextFloor % 3 === 0) {
      setSecondWindReady(true);
    }

    const nextEnemy = createEnemy(nextFloor);
    if (nextEnemy.isBoss) sfx.boss();
    setFloor(nextFloor);
    setEnemy(nextEnemy);
    setCurrentQ(deck.draw());
    setCombatLog(
      nextEnemy.isBoss
        ? `WARNING: ${nextEnemy.name} blocks Floor ${nextFloor}!`
        : `Floor ${nextFloor}: ${nextEnemy.name} approaches!`
    );
    setPhase('combat');
  };

  // The six drawings are guard, step, wind-up, contact, follow-through and recoil.
  const playTurn = (side: Attack, hit: () => void, finish: () => void) => {
    timers.current.forEach(clearTimeout);
    setDmgPopup(null);
    setAttack(side);
    setFrame(1);
    timers.current = [
      window.setTimeout(() => setFrame(2), 120),
      window.setTimeout(() => { setFrame(3); hit(); }, 400),
      window.setTimeout(() => setFrame(4), 575),
      window.setTimeout(() => setFrame(1), 790),
      window.setTimeout(() => setFrame(0), 980),
      window.setTimeout(() => {
        setAttack(null);
        setDmgPopup(null);
        finish();
      }, side === 'hero' ? 1120 : 1600),
    ];
  };

  const handleMathResult = (isCorrect: boolean, q: Question) => {
    questionResultsRef.current.push({ questionId: q.id, isCorrect });
    setAnswered((a) => a + 1);

    const greedMult = 1 + (perks.greed || 0) * 0.3;

    if (isCorrect) {
      const nextStreak = streak + 1;
      setCorrect((c) => c + 1);
      setStreak(nextStreak);
      setMaxStreak((m) => Math.max(m, nextStreak));

      const baseDmg =
        (q.difficulty === 'easy' ? 36 : q.difficulty === 'hard' ? 72 : 52) +
        (perks.slayer || 0) * 12;
      const isCrit = critPercent > 0;
      const critMultiplier = isCrit
        ? heroClass.critMult + (perks.crit || 0) * 0.35
        : 1.0;
      const comboStep = 0.12 * (1 + (perks.catalyst || 0));
      const comboMult = 1 + Math.min(nextStreak - 1, 8) * comboStep;
      const bossBonus = enemy.isBoss && (perks.slayer || 0) > 0 ? 1 + 0.45 * perks.slayer : 1;
      const novaMult = novaArmed && ultReady ? 2.6 : 1.0;

      const finalDmg = Math.round(baseDmg * critMultiplier * comboMult * bossBonus * novaMult);

      const nextEnemyHp = Math.max(0, enemy.hp - finalDmg);
      const nextScore = score + Math.round(finalDmg * 0.45 * greedMult);
      playTurn('hero', () => {
        if (novaMult > 1) {
          setUltCharge(0);
          setNovaArmed(false);
          sfx.emp();
        } else {
          setUltCharge((u) => Math.min(ultNeeded, u + 1));
          if (isCrit) sfx.crit();
          else sfx.explosion();
        }
        if (perks.vamp) setHp((h) => Math.min(maxHp, h + 8 * perks.vamp));
        setEnemy({ ...enemy, hp: nextEnemyHp });
        setTotalDamage((d) => d + finalDmg);
        setDmgPopup({
          text: `${novaMult > 1 ? 'NOVA! ' : isCrit ? 'CRIT! ' : ''}-${finalDmg}`,
          side: 'enemy',
          color: novaMult > 1 ? '#00f0ff' : isCrit ? '#ffb020' : '#f8fafc',
        });
        setScore(nextScore);
      }, () => {
        if (nextEnemyHp <= 0) {
          sfx.victory();
          const clearBonus = Math.round((enemy.isBoss ? 550 : 180) * greedMult);
          const totalAfterClear = nextScore + clearBonus;
          const nextBosses = enemy.isBoss ? bossesSlain + 1 : bossesSlain;
          setBossesSlain(nextBosses);
          openPerkDraft(floor + 1, totalAfterClear, enemy.isBoss);
        } else {
          // Boss charging cycle
          let nextCharging = enemy.isCharging;
          let nextTurns = enemy.turnsUntilCharge - 1;
          if (novaMult > 1) {
            nextCharging = false;
            nextTurns = 2;
            setCombatLog(`NOVA STRIKE dealt ${finalDmg} DMG and stunned ${enemy.name}!`);
          } else if (enemy.isBoss && nextTurns <= 0) {
            nextCharging = true;
            nextTurns = 3;
            setCombatLog(`${enemy.name} took ${finalDmg} DMG and is CHARGING A HEAVY STRIKE!`);
          } else {
            setCombatLog(
              `${isCrit ? 'CRITICAL HIT! ' : ''}Dealt ${finalDmg} DMG (${nextStreak}x Combo)!`
            );
          }

          setEnemy({
            ...enemy,
            hp: nextEnemyHp,
            isCharging: nextCharging,
            turnsUntilCharge: nextTurns,
          });
          setCurrentQ(deck.draw());
        }
      });
    } else {
      // Wrong answer -> Enemy counterattack!
      deck.requeueMissed(q);

      if (secondWindReady) {
        playTurn('block', () => {
          setSecondWindReady(false);
          sfx.shield();
          setDmgPopup({ text: 'SECOND WIND BLOCKED!', side: 'hero', color: '#00f0ff' });
          setCombatLog('Second Wind negated the strike and preserved your streak!');
        }, () => setCurrentQ(deck.draw()));
        return;
      }

      setStreak(0);
      const rawAtk = enemy.isCharging ? Math.round(enemy.atk * 1.65) : enemy.atk;
      const absorbed = Math.min(shield, rawAtk);
      const hpLoss = rawAtk - absorbed;
      const nextShield = shield - absorbed;
      const nextHp = Math.max(0, hp - hpLoss);

      playTurn('foe', () => {
        setShield(nextShield);
        setHp(nextHp);
        if (hpLoss) sfx.explosion();
        else sfx.shield();
        setDmgPopup({
          text: absorbed > 0 && hpLoss === 0 ? `SHIELD -${absorbed}` : `-${hpLoss} HP`,
          side: 'hero',
          color: '#ff3366',
        });
        setCombatLog(`${enemy.name} countered for ${rawAtk} DMG!`);
      }, () => {
        setEnemy((prev) => ({ ...prev, isCharging: false }));

        if (nextHp <= 0) {
          const finalTotal = score + maxStreak * 40;
          setScore(finalTotal);
          finishRun(finalTotal, floor - 1, bossesSlain);
        } else {
          setCurrentQ(deck.draw());
        }
      });
    }
  };

  const contact = frame === 3 || frame === 4;
  const heroAttacks = attack === 'hero';
  const fighter = (side: 'hero' | 'foe', art: string, name: string, health: number) => {
    const attacking = attack === side || (side === 'foe' && attack === 'block');
    const hurt = contact && !attacking && attack !== 'block';
    const motion = !health ? 'fallen' : attacking ? 'lunge' : hurt ? 'hit' : '';
    const pose = !health || hurt ? 5 : attacking ? frame : contact ? 1 : 0;
    return (
      <div className={`fighter ${side} ${art} ${motion}`}>
        <img src={`/art/duel/${art}.webp`} alt={name} style={{ objectPosition: `${pose * 20}% center` }} />
      </div>
    );
  };
  const critical = dmgPopup?.text.startsWith('CRIT!');
  const nova = dmgPopup?.text.startsWith('NOVA!');

  return (
    <div className="container">
      {/* Header Bar */}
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
            <div className="font-display" style={{ fontSize: 18, fontWeight: 800, color: '#c084fc' }}>
              DUNGEON BLITZ
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{combatLog}</div>
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <span className="pill pill-violet font-mono">FLOOR {floor}</span>
          <span className="pill pill-amber font-mono">SCORE {score.toLocaleString()}</span>
          <span className="pill pill-magenta font-mono">
            <Flame size={13} /> {streak}x COMBO
          </span>
          {phase === 'combat' && answered > 0 && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              disabled={turnBusy}
              onClick={() => finishRun(score + maxStreak * 40, floor - 1, bossesSlain)}
            >
              <Flag size={14} /> Bank Score
            </button>
          )}
        </div>
      </div>

      {/* Hero Selection */}
      {phase === 'select_hero' && (
        <div className="glass-panel anim-pop" style={{ padding: 28, maxWidth: 960, margin: '20px auto' }}>
          <div style={{ textAlign: 'center', marginBottom: 24 }}>
            <h2 className="font-display" style={{ margin: 0, fontSize: 24 }}>
              CHOOSE YOUR CYBER HERO
            </h2>
            <p style={{ margin: '8px 0 0', color: 'var(--text-secondary)', fontSize: 14 }}>
              Turn-based combat: take your time on tough equations, or answer quickly to unleash Critical Hits!
            </p>
          </div>
          <div className="grid-3">
            {HERO_CLASSES.map((cls) => (
              <div
                key={cls.id}
                className="neon-card hero-choice"
                style={{ '--hero': cls.color } as React.CSSProperties}
              >
                <img src={`/art/${cls.id}.webp`} alt="" />
                <h3 className="font-display" style={{ margin: 0, fontSize: 19, color: cls.color }}>
                  {cls.name}
                </h3>
                <p style={{ fontSize: 13, color: 'var(--text-secondary)', minHeight: 42 }}>
                  {cls.tagline}
                </p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 16 }}>
                  <span className="pill pill-crimson">HP {cls.maxHp}</span>
                  <span className="pill pill-cyan">Shield {cls.startShield}</span>
                  <span className="pill pill-amber">Crit {cls.critMult}×</span>
                </div>
                <button
                  type="button"
                  className="btn btn-violet"
                  style={{ width: '100%' }}
                  onClick={() => startWithHero(cls)}
                >
                  Enter Dungeon
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Active Arena + Question */}
      {phase === 'combat' && (
        <div className="duel-layout">
          <div className="glass-panel battle-panel">
            <div className="duel-stats">
              <div>
                <strong>{student.name} · {heroClass.name}</strong>
                {secondWindReady && <small>Second Wind Active</small>}
                {/* Hero HP & Shield Bars */}
                <div style={{ marginBottom: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
                    <span style={{ color: '#fda4af', display: 'flex', alignItems: 'center', gap: 4 }}>
                      <Heart size={12} /> HP
                    </span>
                    <span className="font-mono">
                      {hp}/{maxHp} {shield > 0 ? `(+${shield} Shield)` : ''}
                    </span>
                  </div>
                  <div
                    style={{
                      height: 11,
                      borderRadius: 99,
                      background: 'rgba(15, 23, 42, 0.9)',
                      overflow: 'hidden',
                      border: '1px solid rgba(148,163,184,0.2)',
                    }}
                  >
                    <div
                      style={{
                        width: `${Math.max(0, (hp / maxHp) * 100)}%`,
                        height: '100%',
                        background: 'linear-gradient(90deg, #ff3366, #10b981)',
                        transition: 'width 0.25s ease',
                      }}
                    />
                  </div>
                </div>

                {/* Ultimate Bar */}
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, marginBottom: 4 }}>
                    <span style={{ color: '#00f0ff' }}>ULTIMATE CHARGE</span>
                    <span className="font-mono">
                      {ultCharge}/{ultNeeded}
                    </span>
                  </div>
                  <div
                    style={{
                      height: 8,
                      borderRadius: 99,
                      background: 'rgba(15, 23, 42, 0.9)',
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        width: `${Math.min(100, (ultCharge / ultNeeded) * 100)}%`,
                        height: '100%',
                        background: 'linear-gradient(90deg, #00f0ff, #a855f7)',
                        transition: 'width 0.25s ease',
                      }}
                    />
                  </div>
                </div>
              </div>
              <div>
                <strong style={{ textAlign: 'right' }}>{enemy.name}</strong>
                <small>{enemy.title} · ATK {enemy.isCharging ? `${Math.round(enemy.atk * 1.65)} · CHARGING HEAVY STRIKE!` : enemy.atk}</small>
                {/* Enemy HP Bar */}
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
                    <span className="font-mono">
                      {enemy.hp}/{enemy.maxHp}
                    </span>
                    <span style={{ color: enemy.color }}>ENEMY HP</span>
                  </div>
                  <div
                    style={{
                      height: 11,
                      borderRadius: 99,
                      background: 'rgba(15, 23, 42, 0.9)',
                      overflow: 'hidden',
                      border: '1px solid rgba(148,163,184,0.2)',
                    }}
                  >
                    <div
                      style={{
                        width: `${Math.max(0, (enemy.hp / enemy.maxHp) * 100)}%`,
                        height: '100%',
                        background: `linear-gradient(90deg, ${enemy.color}, #ff3366)`,
                        transition: 'width 0.25s ease',
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className={`stage ${enemy.isBoss ? 'rift' : ''} ${contact && (critical || attack === 'foe') ? 'impact' : ''}`}>
              {fighter('hero', heroClass.id, heroClass.name, hp)}
              {fighter('foe', enemy.art, enemy.name, enemy.hp)}
              {contact && <div className={`strike ${heroAttacks ? heroClass.id : 'counter'}`} />}
              {contact && attack === 'block' && <div className="guard" />}
              {dmgPopup && (
                <strong className={`damage ${dmgPopup.side}`} style={{ color: dmgPopup.color }}>
                  {dmgPopup.text}
                </strong>
              )}
            </div>
            {nova && <div aria-hidden className="nova-flare" />}

            {/* Active Ultimate Controls & Perks */}
            <div
              style={{
                padding: 14,
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
              }}
            >
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  disabled={!ultReady || turnBusy}
                  onClick={armNovaStrike}
                  className={`btn btn-sm ${novaArmed ? 'btn-amber' : ultReady ? 'btn-cyan' : 'btn-ghost'}`}
                >
                  <Zap size={14} /> {novaArmed ? 'NOVA STRIKE ARMED (2.6×)' : 'Arm Nova Strike (2.6× + Stun)'}
                </button>
                <button
                  type="button"
                  disabled={!ultReady || turnBusy}
                  onClick={castAegisShield}
                  className={`btn btn-sm ${ultReady ? 'btn-emerald' : 'btn-ghost'}`}
                >
                  <Shield size={14} /> Cast Aegis Shield (+28 HP / +35 Shield)
                </button>
              </div>

              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {Object.entries(perks).map(([id, count]) => {
                  const p = PERK_POOL.find((x) => x.id === id);
                  if (!p) return null;
                  return (
                    <span key={id} className="pill pill-violet" style={{ fontSize: 11 }}>
                      {p.name} {count > 1 ? `×${count}` : ''}
                    </span>
                  );
                })}
              </div>
            </div>
          </div>
          <div>
            {/* Crit Bonus Meter (No punishment when empty!) */}
            <div style={{ marginBottom: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, marginBottom: 4 }}>
                <span style={{ color: critPercent > 0 ? '#ffb020' : 'var(--text-muted)', fontWeight: 700 }}>
                  {settings.classroomPace === 'relaxed'
                    ? 'RELAXED MODE — Focused Critical Hit Active!'
                    : critPercent > 0
                      ? 'CRIT SPEED BONUS ACTIVE (No penalty if timer runs out!)'
                      : 'Standard Hit Ready — Take all the time you need'}
                </span>
                <span className="font-mono" style={{ color: '#ffb020' }}>
                  {critPercent > 0 ? 'CRIT READY' : 'NORMAL'}
                </span>
              </div>
              <div style={{ height: 6, borderRadius: 99, background: 'rgba(15, 23, 42, 0.85)', overflow: 'hidden' }}>
                <div
                  style={{
                    width: `${critPercent}%`,
                    height: '100%',
                    background: 'linear-gradient(90deg, #ffb020, #ec4899)',
                    transition: 'width 0.08s linear',
                  }}
                />
              </div>
            </div>

            {/* Question Panel */}
            <QuestionPanel
              question={currentQ}
              streak={streak}
              accentColor="violet"
              disabled={turnBusy}
              immediateResult
              headerNote={`Floor ${floor} • Turn-Based`}
              onResult={handleMathResult}
            />
          </div>
        </div>
      )}

      {/* Roguelike 3-Choose-1 Perk Draft */}
      {phase === 'perk_draft' && (
        <div className="glass-panel anim-pop" style={{ padding: 28, maxWidth: 960, margin: '20px auto' }}>
          <div style={{ textAlign: 'center', marginBottom: 22 }}>
            <span className="pill pill-emerald" style={{ marginBottom: 8 }}>
              FLOOR {floor} CLEARED!
            </span>
            <h2 className="font-display" style={{ margin: 0, fontSize: 24 }}>
              DRAFT A ROGUELIKE UPGRADE
            </h2>
            <p style={{ margin: '6px 0 0', color: 'var(--text-secondary)', fontSize: 14 }}>
              Pick 1 permanent power-up to supercharge your build for Floor {floor + 1}.
            </p>
          </div>
          <div className="grid-3">
            {draftChoices.map((perk) => {
              const rColor =
                perk.rarity === 'EPIC' ? '#e2abff' : perk.rarity === 'RARE' ? '#5bcfff' : '#34d399';
              return (
                <div
                  key={perk.id}
                  className={`neon-card blessing ${perk.rarity}`}
                  style={{
                    padding: 22,
                    borderColor: `${rColor}66`,
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                  }}
                >
                  <div>
                    <img src={`/art/${perk.id}.webp`} alt="" />
                    <span
                      className={`pill ${
                        perk.rarity === 'EPIC'
                          ? 'pill-magenta'
                          : perk.rarity === 'RARE'
                            ? 'pill-cyan'
                            : 'pill-emerald'
                      }`}
                      style={{ marginBottom: 12 }}
                    >
                      {perk.rarity}
                    </span>
                    <h3 className="font-display" style={{ margin: '0 0 8px', fontSize: 18, color: rColor }}>
                      {perk.name}
                    </h3>
                    <p style={{ fontSize: 14, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                      {perk.desc}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="btn btn-violet"
                    style={{ width: '100%', marginTop: 16 }}
                    onClick={() => pickPerk(perk)}
                  >
                    Select Upgrade
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {phase === 'gameover' && (
        <RunSummaryModal
          title="DUNGEON RUN COMPLETE"
          subtitle={`You reached Floor ${floor} and defeated ${bossesSlain} Boss${bossesSlain === 1 ? '' : 'es'}!`}
          victory={bossesSlain >= 1}
          score={score}
          answered={answered}
          correct={correct}
          maxStreak={maxStreak}
          extraStats={[
            { label: 'Floor Reached', value: String(floor) },
            { label: 'Bosses Slain', value: String(bossesSlain) },
            { label: 'Total Damage', value: totalDamage.toLocaleString() },
          ]}
          runResult={runResult}
          submitting={submitting}
          onPlayAgain={() => setPhase('select_hero')}
          onBackToHub={onExit}
          onViewLeaderboard={onOpenLeaderboard}
        />
      )}
    </div>
  );
};

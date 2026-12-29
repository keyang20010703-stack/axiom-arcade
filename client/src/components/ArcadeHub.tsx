import React from 'react';
import {
  Shield,
  Swords,
  Rocket,
  Lock,
  Play,
  Trophy,
  BookOpen,
  Gauge,
  Sparkles,
  Flame,
} from 'lucide-react';
import type { BootstrapData, GameId, Student } from '../types';
import { sfx } from '../utils/sfx';

interface ArcadeHubProps {
  bootstrap: BootstrapData;
  student: Student;
  onLaunchGame: (game: GameId) => void;
  onOpenLeaderboard: () => void;
}

const GAME_CARDS: Array<{
  id: GameId;
  title: string;
  subtitle: string;
  genre: string;
  description: string;
  loopSummary: string;
  color: string;
  glow: string;
  btnClass: string;
  pillClass: string;
  icon: React.ReactNode;
}> = [
  {
    id: 'citadel',
    title: 'CITADEL SIEGE',
    subtitle: 'Tactical Tower Defense',
    genre: 'STRATEGY • BUILD & DEFEND',
    description:
      'Charge energy by solving math problems during calm prep rounds, deploy 4 upgradeable neon turrets, then watch your defense crush waves and Omega Titans.',
    loopSummary: 'Solve Math → Earn Credits → Build & Upgrade Turrets → Auto-Battle Waves',
    color: '#00f0ff',
    glow: 'rgba(0, 240, 255, 0.22)',
    btnClass: 'btn-cyan',
    pillClass: 'pill-cyan',
    icon: <Shield size={28} color="#00f0ff" />,
  },
  {
    id: 'dungeon',
    title: 'DUNGEON BLITZ',
    subtitle: 'Roguelike Boss Arena',
    genre: 'TURN-BASED RPG • PERK BUILDS',
    description:
      'Pick a cyber hero, unleash speed Critical Hits, charge Nova Strike & Aegis Shield ultimates, and draft powerful roguelike perks after every floor to slay Math Bosses.',
    loopSummary: 'Solve Math → Land Crits & Ultimates → Draft 1 of 3 Perks → Slay Bosses',
    color: '#a855f7',
    glow: 'rgba(168, 85, 247, 0.24)',
    btnClass: 'btn-violet',
    pillClass: 'pill-violet',
    icon: <Swords size={28} color="#c084fc" />,
  },
  {
    id: 'hypercalc',
    title: 'HYPERCALC',
    subtitle: 'Manual Space Shooter',
    genre: 'ARCADE ACTION • SHIP UPGRADES',
    description:
      'Complete Warp Reload math drills to earn Tech Credits and upgrade your starfighter cannons, then pilot manually with WASD, mouse, or touch to blast through intense neon waves!',
    loopSummary: 'Warp Reload (3 Math Qs) → Buy Ship Upgrades → 16s Manual Space Combat',
    color: '#ec4899',
    glow: 'rgba(236, 72, 153, 0.24)',
    btnClass: 'btn-magenta',
    pillClass: 'pill-magenta',
    icon: <Rocket size={28} color="#f472b6" />,
  },
];

export const ArcadeHub: React.FC<ArcadeHubProps> = ({
  bootstrap,
  student,
  onLaunchGame,
  onOpenLeaderboard,
}) => {
  const { settings, activeQuestionCount, topScores } = bootstrap;
  const accuracy =
    student.totalAnswered > 0
      ? Math.round((student.totalCorrect / student.totalAnswered) * 100)
      : 0;

  const paceLabel =
    settings.classroomPace === 'relaxed'
      ? 'Relaxed (No Timer Pressure)'
      : settings.classroomPace === 'blitz'
        ? 'Blitz (Fast Arcade Pace)'
        : 'Standard (Balanced)';

  return (
    <div className="container">
      {/* Hero Banner */}
      <div
        className="glass-panel"
        style={{
          padding: '24px 28px',
          marginBottom: 24,
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 18,
          borderColor: 'rgba(0, 240, 255, 0.24)',
        }}
      >
        <div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
            <span className="pill pill-cyan">
              <BookOpen size={13} /> {activeQuestionCount} Active Math Questions
            </span>
            <span className="pill pill-violet">
              Years {settings.activeYears.join(', ')}
            </span>
            <span className="pill pill-amber">
              <Gauge size={13} /> Pace: {paceLabel}
            </span>
            {settings.gameMode === 'locked' && (
              <span className="pill pill-crimson">
                <Lock size={13} /> Classroom Lock Active
              </span>
            )}
          </div>
          <h1
            className="font-display"
            style={{ margin: 0, fontSize: 28, fontWeight: 900, letterSpacing: '0.04em' }}
          >
            WELCOME BACK, <span style={{ color: 'var(--cyan)' }}>{student.name.toUpperCase()}</span>
          </h1>
          <p style={{ margin: '6px 0 0', color: 'var(--text-secondary)', fontSize: 14 }}>
            {settings.gameMode === 'locked'
              ? 'Your teacher has assigned a featured game for today’s session. Jump in and top the class leaderboard!'
              : 'Pick any arcade mode below — all games use your class math bank and build your Overall Score.'}
          </p>
        </div>

        {/* Student Quick Stats */}
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <div
            style={{
              padding: '12px 16px',
              borderRadius: 12,
              background: 'rgba(6, 10, 22, 0.65)',
              border: '1px solid var(--border-subtle)',
              minWidth: 112,
            }}
          >
            <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
              Overall Score
            </div>
            <div className="font-mono" style={{ fontSize: 20, fontWeight: 700, color: 'var(--amber)' }}>
              {student.overallScore.toLocaleString()}
            </div>
          </div>
          <div
            style={{
              padding: '12px 16px',
              borderRadius: 12,
              background: 'rgba(6, 10, 22, 0.65)',
              border: '1px solid var(--border-subtle)',
              minWidth: 96,
            }}
          >
            <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
              Accuracy
            </div>
            <div className="font-mono" style={{ fontSize: 20, fontWeight: 700, color: '#34d399' }}>
              {accuracy}%
            </div>
          </div>
          <div
            style={{
              padding: '12px 16px',
              borderRadius: 12,
              background: 'rgba(6, 10, 22, 0.65)',
              border: '1px solid var(--border-subtle)',
              minWidth: 96,
            }}
          >
            <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
              Best Streak
            </div>
            <div
              className="font-mono"
              style={{
                fontSize: 20,
                fontWeight: 700,
                color: '#f472b6',
                display: 'flex',
                alignItems: 'center',
                gap: 4,
              }}
            >
              <Flame size={17} /> {student.bestStreak}
            </div>
          </div>
        </div>
      </div>

      {/* Three Game Cards */}
      <div className="grid-3">
        {GAME_CARDS.map((card) => {
          const isLocked = settings.gameMode === 'locked' && settings.lockedGame !== card.id;
          const isAssigned = settings.gameMode === 'locked' && settings.lockedGame === card.id;
          const personalBest = student.highScores?.[card.id] || 0;
          const topRecord = topScores[card.id];

          return (
            <div
              key={card.id}
              className="neon-card"
              style={{
                padding: 24,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                opacity: isLocked ? 0.52 : 1,
                borderColor: isAssigned ? card.color : undefined,
                boxShadow: isAssigned ? `0 0 32px ${card.glow}` : undefined,
              }}
            >
              {/* Top Accent Bar */}
              <div
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  right: 0,
                  height: 4,
                  background: card.color,
                }}
              />

              <div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: 16,
                  }}
                >
                  <div
                    style={{
                      width: 54,
                      height: 54,
                      borderRadius: 14,
                      background: card.glow,
                      border: `1px solid ${card.color}55`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {card.icon}
                  </div>
                  {isLocked ? (
                    <span className="pill pill-crimson">
                      <Lock size={12} /> LOCKED BY TEACHER
                    </span>
                  ) : isAssigned ? (
                    <span className="pill pill-emerald">
                      <Sparkles size={12} /> TODAY'S MISSION
                    </span>
                  ) : (
                    <span className={`pill ${card.pillClass}`}>{card.genre}</span>
                  )}
                </div>

                <h2 className="font-display" style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>
                  {card.title}
                </h2>
                <div
                  style={{
                    fontSize: 13,
                    fontWeight: 600,
                    color: card.color,
                    marginTop: 2,
                    marginBottom: 12,
                  }}
                >
                  {card.subtitle}
                </div>

                <p
                  style={{
                    margin: '0 0 14px',
                    color: 'var(--text-secondary)',
                    fontSize: 14,
                    lineHeight: 1.55,
                  }}
                >
                  {card.description}
                </p>

                <div
                  style={{
                    padding: '9px 12px',
                    borderRadius: 10,
                    background: 'rgba(6, 10, 22, 0.72)',
                    border: '1px solid rgba(148, 163, 184, 0.14)',
                    fontSize: 12,
                    color: '#cbd5e1',
                    marginBottom: 18,
                  }}
                >
                  <strong style={{ color: card.color }}>Loop: </strong>
                  {card.loopSummary}
                </div>
              </div>

              <div>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    gap: 10,
                    marginBottom: 16,
                  }}
                >
                  <div
                    style={{
                      padding: '8px 10px',
                      borderRadius: 10,
                      background: 'rgba(15, 23, 42, 0.7)',
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Your Best</div>
                    <div className="font-mono" style={{ fontSize: 15, fontWeight: 700 }}>
                      {personalBest.toLocaleString()}
                    </div>
                  </div>
                  <div
                    style={{
                      padding: '8px 10px',
                      borderRadius: 10,
                      background: 'rgba(15, 23, 42, 0.7)',
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Arena Record</div>
                    <div
                      className="font-mono"
                      style={{ fontSize: 14, fontWeight: 700, color: 'var(--amber)' }}
                    >
                      {topRecord && topRecord.score > 0
                        ? `${topRecord.score.toLocaleString()} (${topRecord.name})`
                        : 'Unclaimed'}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={isLocked}
                  onClick={() => {
                    sfx.click();
                    onLaunchGame(card.id);
                  }}
                  className={`btn ${isLocked ? 'btn-ghost' : card.btnClass}`}
                  style={{ width: '100%', padding: '12px 16px', fontSize: 15 }}
                >
                  {isLocked ? (
                    <>
                      <Lock size={16} /> Locked by Teacher
                    </>
                  ) : (
                    <>
                      <Play size={16} fill="currentColor" /> Play {card.title}
                    </>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Active Topics Strip & Leaderboard Link */}
      <div
        className="glass-panel"
        style={{
          marginTop: 22,
          padding: '16px 20px',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
          <span style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 700, marginRight: 4 }}>
            ACTIVE TOPICS:
          </span>
          {settings.activeTopics.map((topic) => (
            <span key={topic} className="pill pill-slate">
              {topic}
            </span>
          ))}
        </div>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => {
            sfx.click();
            onOpenLeaderboard();
          }}
        >
          <Trophy size={15} color="#ffb020" /> View Full Leaderboards
        </button>
      </div>
    </div>
  );
};

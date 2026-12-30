import React from 'react';
import {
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

const GAME_CARDS = [
  {
    id: 'citadel', title: 'Citadel Siege', genre: 'Tower defence',
    description: 'Solve for credits, build enchanted towers and defend the highland gates.',
  },
  {
    id: 'dungeon', title: 'Dungeon Blitz', genre: 'Turn-based RPG',
    description: 'Choose a hero, strike with each solution and collect blessings between floors.',
  },
  {
    id: 'hypercalc', title: 'HyperCalc', genre: 'Space shooter',
    description: 'Power up your ship with maths, then take the controls in a neon firefight.',
  },
] as const;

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
              : 'Pick any arcade mode below — all games use your class maths bank and build your Overall Score.'}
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
      <div className="grid-3 library">
        {GAME_CARDS.map((card) => {
          const isLocked = settings.gameMode === 'locked' && settings.lockedGame !== card.id;
          const isAssigned = settings.gameMode === 'locked' && settings.lockedGame === card.id;
          const personalBest = student.highScores?.[card.id] || 0;
          const topRecord = topScores[card.id];

          return (
            <article key={card.id} data-world={card.id}
              className={`cover ${isLocked ? 'locked' : isAssigned ? 'assigned' : ''}`}>
              <img className="key-art" src={`/art/cover-${card.id}.webp`} alt="" />
              <span className="genre">
                {isLocked ? <><Lock size={13} /> Locked by teacher</>
                  : isAssigned ? <><Sparkles size={13} /> Today's mission</> : card.genre}
              </span>
              <div className="cover-copy">
                <h2>{card.title}</h2>
                <p>{card.description}</p>
                <div className="records">
                  <div>Your best<strong>{personalBest.toLocaleString()}</strong></div>
                  <div>Arena record<strong>
                    {topRecord && topRecord.score > 0 ? `${topRecord.score.toLocaleString()} · ${topRecord.name}` : 'Unclaimed'}
                  </strong></div>
                </div>
                <button type="button" className="btn" disabled={isLocked}
                  onClick={() => { sfx.click(); onLaunchGame(card.id); }}>
                  {isLocked ? <><Lock size={16}/> Locked by Teacher</>
                    : <><Play size={15} fill="currentColor" /> Play {card.title}</>}
                </button>
              </div>
            </article>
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

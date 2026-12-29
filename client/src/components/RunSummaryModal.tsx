import React from 'react';
import { Trophy, RotateCcw, Gamepad2, Award, Flame, CheckCircle2 } from 'lucide-react';
import type { RunResponse } from '../types';

interface RunSummaryModalProps {
  title: string;
  subtitle: string;
  victory?: boolean;
  score: number;
  answered: number;
  correct: number;
  maxStreak: number;
  extraStats?: Array<{ label: string; value: string }>;
  runResult: RunResponse | null;
  submitting: boolean;
  onPlayAgain: () => void;
  onBackToHub: () => void;
  onViewLeaderboard: () => void;
}

export const RunSummaryModal: React.FC<RunSummaryModalProps> = ({
  title,
  subtitle,
  victory = false,
  score,
  answered,
  correct,
  maxStreak,
  extraStats = [],
  runResult,
  submitting,
  onPlayAgain,
  onBackToHub,
  onViewLeaderboard,
}) => {
  const accuracy = answered > 0 ? Math.round((correct / answered) * 100) : 0;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 200,
        background: 'rgba(3, 7, 18, 0.84)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
      }}
    >
      <div
        className="glass-panel anim-pop"
        style={{
          maxWidth: 520,
          width: '100%',
          padding: 30,
          textAlign: 'center',
          borderColor: victory ? 'rgba(16, 185, 129, 0.6)' : 'rgba(0, 240, 255, 0.45)',
        }}
      >
        <div
          style={{
            width: 64,
            height: 64,
            borderRadius: 18,
            margin: '0 auto 14px',
            background: victory
              ? 'linear-gradient(135deg, #10b981, #00f0ff)'
              : 'linear-gradient(135deg, #ffb020, #ec4899)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 0 28px rgba(0, 240, 255, 0.3)',
          }}
        >
          <Trophy size={32} color="#060913" />
        </div>

        <h2 className="font-display" style={{ margin: 0, fontSize: 26, fontWeight: 900 }}>
          {title}
        </h2>
        <p style={{ margin: '6px 0 18px', color: 'var(--text-secondary)', fontSize: 14 }}>
          {subtitle}
        </p>

        {/* Big Score */}
        <div
          style={{
            padding: '16px 20px',
            borderRadius: 14,
            background: 'rgba(6, 10, 22, 0.8)',
            border: '1px solid rgba(255, 176, 32, 0.35)',
            marginBottom: 16,
          }}
        >
          <div style={{ fontSize: 11, color: 'var(--text-muted)', letterSpacing: '0.1em' }}>
            FINAL SCORE
          </div>
          <div
            className="font-mono"
            style={{ fontSize: 38, fontWeight: 800, color: 'var(--amber)', lineHeight: 1.15 }}
          >
            {score.toLocaleString()}
          </div>
          <div style={{ marginTop: 8, display: 'flex', justifyContent: 'center', gap: 8, flexWrap: 'wrap' }}>
            {submitting && <span className="pill pill-slate">Syncing score...</span>}
            {runResult?.isNewPersonalBest && (
              <span className="pill pill-emerald">
                <Award size={13} /> NEW PERSONAL BEST!
              </span>
            )}
            {runResult && (
              <span className="pill pill-cyan">
                Rank #{runResult.rank} of {runResult.totalPlayers}
              </span>
            )}
          </div>
        </div>

        {/* Stat Grid */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: 10,
            marginBottom: extraStats.length ? 12 : 22,
          }}
        >
          <div
            style={{
              padding: 10,
              borderRadius: 10,
              background: 'rgba(15, 23, 42, 0.7)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Math Solved</div>
            <div className="font-mono" style={{ fontSize: 17, fontWeight: 700 }}>
              {correct}/{answered}
            </div>
          </div>
          <div
            style={{
              padding: 10,
              borderRadius: 10,
              background: 'rgba(15, 23, 42, 0.7)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Accuracy</div>
            <div
              className="font-mono"
              style={{
                fontSize: 17,
                fontWeight: 700,
                color: '#34d399',
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                gap: 4,
              }}
            >
              <CheckCircle2 size={14} /> {accuracy}%
            </div>
          </div>
          <div
            style={{
              padding: 10,
              borderRadius: 10,
              background: 'rgba(15, 23, 42, 0.7)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Best Streak</div>
            <div
              className="font-mono"
              style={{
                fontSize: 17,
                fontWeight: 700,
                color: '#f472b6',
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                gap: 4,
              }}
            >
              <Flame size={14} /> {maxStreak}
            </div>
          </div>
        </div>

        {extraStats.length > 0 && (
          <div
            style={{
              display: 'flex',
              justifyContent: 'center',
              flexWrap: 'wrap',
              gap: 8,
              marginBottom: 22,
            }}
          >
            {extraStats.map((s) => (
              <span key={s.label} className="pill pill-slate">
                {s.label}: <strong style={{ color: '#f8fafc' }}>{s.value}</strong>
              </span>
            ))}
          </div>
        )}

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
          <button type="button" className="btn btn-cyan" onClick={onPlayAgain}>
            <RotateCcw size={16} /> Play Again
          </button>
          <button type="button" className="btn btn-amber" onClick={onViewLeaderboard}>
            <Trophy size={16} /> Leaderboard
          </button>
          <button type="button" className="btn btn-ghost" onClick={onBackToHub}>
            <Gamepad2 size={16} /> Switch Game
          </button>
        </div>
      </div>
    </div>
  );
};

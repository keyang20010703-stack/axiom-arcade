import React, { useEffect, useState } from 'react';
import { Trophy, RefreshCw, Flame, Shield, Swords, Rocket, Crown, Medal } from 'lucide-react';
import { api } from '../api';
import type { LeaderboardEntry, Student } from '../types';
import { sfx } from '../utils/sfx';

interface LeaderboardProps {
  currentStudent: Student | null;
}

const TABS = [
  { id: 'overall', label: 'Overall Arena', icon: <Trophy size={15} />, color: '#ffb020' },
  { id: 'citadel', label: 'Citadel Siege', icon: <Shield size={15} />, color: '#00f0ff' },
  { id: 'dungeon', label: 'Dungeon Blitz', icon: <Swords size={15} />, color: '#c084fc' },
  { id: 'hypercalc', label: 'HyperCalc', icon: <Rocket size={15} />, color: '#f472b6' },
];

export const Leaderboard: React.FC<LeaderboardProps> = ({ currentStudent }) => {
  const [tab, setTab] = useState('overall');
  const [classFilter, setClassFilter] = useState('ALL');
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [classes, setClasses] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const loadBoard = async (g = tab, cls = classFilter) => {
    setLoading(true);
    try {
      const res = await api.getLeaderboard(g, cls);
      setEntries(res.entries);
      setClasses(res.classes);
    } catch (e) {
      console.error('Failed to load leaderboard', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBoard(tab, classFilter);
  }, [tab, classFilter]);

  const top3 = entries.slice(0, 3);
  const podiumOrder = [top3[1], top3[0], top3[2]]; // Silver, Gold, Bronze visual arrangement

  return (
    <div className="container">
      <div
        className="glass-panel"
        style={{
          padding: '22px 26px',
          marginBottom: 20,
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 14,
        }}
      >
        <div>
          <h1 className="font-display" style={{ margin: 0, fontSize: 26, fontWeight: 900 }}>
            LIVE LEADERBOARDS
          </h1>
          <p style={{ margin: '5px 0 0', color: 'var(--text-secondary)', fontSize: 14 }}>
            Overall Score combines your personal best across Citadel Siege, Dungeon Blitz, and HyperCalc.
          </p>
        </div>

        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => {
            sfx.click();
            loadBoard();
          }}
        >
          <RefreshCw size={15} /> Refresh
        </button>
      </div>

      {/* Game Tabs & Class Filters */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 12,
          marginBottom: 22,
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                sfx.click();
                setTab(t.id);
              }}
              className={`btn btn-sm ${tab === t.id ? 'btn-cyan' : 'btn-ghost'}`}
              style={
                tab === t.id && t.id === 'overall'
                  ? { background: 'linear-gradient(135deg, #ffb020, #f97316)', color: '#180d00' }
                  : tab === t.id && t.id === 'dungeon'
                    ? { background: 'linear-gradient(135deg, #a855f7, #6366f1)', color: '#fff' }
                    : tab === t.id && t.id === 'hypercalc'
                      ? { background: 'linear-gradient(135deg, #ec4899, #9333ea)', color: '#fff' }
                      : undefined
              }
            >
              {t.icon} {t.label}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>CLASS:</span>
          <select
            className="select"
            style={{ width: 'auto', padding: '7px 12px', fontSize: 13 }}
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
          >
            <option value="ALL">All Classes</option>
            <option value="Year 7">All Year 7</option>
            <option value="Year 8">All Year 8</option>
            <option value="Year 9">All Year 9</option>
            {classes.map((c) => (
              <option key={c} value={c}>
                Class {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Top 3 Neon Podium */}
      {top3.length > 0 && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
            gap: 16,
            alignItems: 'end',
            marginBottom: 22,
          }}
        >
          {podiumOrder.map((entry, idx) => {
            const rank = idx === 1 ? 1 : idx === 0 ? 2 : 3;
            const color = rank === 1 ? '#ffb020' : rank === 2 ? '#cbd5e1' : '#f97316';
            if (!entry) return <div key={rank} />;
            const isMe = currentStudent?.id === entry.id;
            return (
              <div
                key={entry.id}
                className="glass-panel"
                style={{
                  padding: rank === 1 ? '26px 20px' : '18px 18px',
                  textAlign: 'center',
                  borderColor: `${color}66`,
                  boxShadow: rank === 1 ? `0 0 32px ${color}28` : undefined,
                  position: 'relative',
                }}
              >
                <div style={{ marginBottom: 8, display: 'flex', justifyContent: 'center' }}>
                  {rank === 1 ? (
                    <Crown size={30} color={color} />
                  ) : (
                    <Medal size={24} color={color} />
                  )}
                </div>
                <div className="font-display" style={{ fontSize: 12, color, fontWeight: 800 }}>
                  RANK #{rank}
                </div>
                <div
                  className="font-heading"
                  style={{ fontSize: rank === 1 ? 21 : 17, fontWeight: 800, marginTop: 4 }}
                >
                  {entry.name} {isMe && <span className="pill pill-cyan">YOU</span>}
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 10 }}>
                  Class {entry.className} • {entry.accuracy}% Accuracy
                </div>
                <div
                  className="font-mono"
                  style={{ fontSize: rank === 1 ? 28 : 22, fontWeight: 800, color }}
                >
                  {entry.score.toLocaleString()}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Full Leaderboard Table */}
      <div className="glass-panel" style={{ overflowX: 'auto' }}>
        {loading ? (
          <div style={{ padding: 36, textAlign: 'center', color: 'var(--text-secondary)' }}>
            Loading leaderboard...
          </div>
        ) : entries.length === 0 ? (
          <div style={{ padding: 36, textAlign: 'center', color: 'var(--text-secondary)' }}>
            No player scores recorded yet for this filter. Play a round to claim #1!
          </div>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th style={{ width: 70 }}>Rank</th>
                <th>Player</th>
                <th>Class</th>
                <th>Score</th>
                <th>Accuracy</th>
                <th>Best Streak</th>
                <th>Games Played</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry, idx) => {
                const isMe = currentStudent?.id === entry.id;
                return (
                  <tr
                    key={entry.id}
                    style={
                      isMe
                        ? { background: 'rgba(0, 240, 255, 0.08)' }
                        : undefined
                    }
                  >
                    <td className="font-mono" style={{ fontWeight: 800, color: idx < 3 ? '#ffb020' : '#94a3b8' }}>
                      #{idx + 1}
                    </td>
                    <td>
                      <strong>{entry.name}</strong>{' '}
                      {isMe && <span className="pill pill-cyan" style={{ fontSize: 10 }}>YOU</span>}
                    </td>
                    <td>
                      <span className="pill pill-slate">{entry.className}</span>
                    </td>
                    <td className="font-mono" style={{ fontWeight: 800, color: '#00f0ff', fontSize: 15 }}>
                      {entry.score.toLocaleString()}
                    </td>
                    <td className="font-mono" style={{ color: entry.accuracy >= 80 ? '#34d399' : '#f8fafc' }}>
                      {entry.accuracy}% ({entry.totalCorrect}/{entry.totalAnswered})
                    </td>
                    <td className="font-mono">
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: '#f472b6' }}>
                        <Flame size={13} /> {entry.bestStreak}
                      </span>
                    </td>
                    <td className="font-mono" style={{ color: 'var(--text-secondary)' }}>
                      {entry.gamesPlayed}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

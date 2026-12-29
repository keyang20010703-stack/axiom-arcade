import React, { useState } from 'react';
import {
  Gamepad2,
  Trophy,
  ShieldCheck,
  Volume2,
  VolumeX,
  UserCircle2,
  LogOut,
  Zap,
} from 'lucide-react';
import type { Student } from '../types';
import { sfx } from '../utils/sfx';

export type NavView = 'hub' | 'leaderboard' | 'admin' | 'play';

interface NavbarProps {
  platformName: string;
  activeView: NavView;
  student: Student | null;
  onNavigate: (view: 'hub' | 'leaderboard' | 'admin') => void;
  onSwitchPlayer: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  platformName,
  activeView,
  student,
  onNavigate,
  onSwitchPlayer,
}) => {
  const [muted, setMuted] = useState(sfx.isMuted());

  const handleToggleSfx = () => {
    const next = sfx.toggleMute();
    setMuted(next);
    if (!next) sfx.click();
  };

  return (
    <header
      style={{
        position: 'sticky',
        top: 0,
        zIndex: 80,
        background: 'rgba(6, 9, 19, 0.86)',
        backdropFilter: 'blur(14px)',
        borderBottom: '1px solid rgba(148, 163, 184, 0.14)',
      }}
    >
      <div
        style={{
          maxWidth: 1320,
          margin: '0 auto',
          padding: '12px 24px',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
        }}
      >
        {/* Brand */}
        <button
          type="button"
          onClick={() => {
            sfx.click();
            onNavigate('hub');
          }}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            padding: 0,
            color: 'inherit',
          }}
        >
          <div
            style={{
              width: 38,
              height: 38,
              borderRadius: 11,
              background: 'linear-gradient(135deg, #00f0ff, #a855f7)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 0 18px rgba(0, 240, 255, 0.35)',
            }}
          >
            <Zap size={21} color="#04101f" strokeWidth={2.6} />
          </div>
          <div style={{ textAlign: 'left' }}>
            <div
              className="font-display"
              style={{
                fontSize: 17,
                fontWeight: 800,
                background: 'linear-gradient(90deg, #ffffff, #00f0ff)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
              }}
            >
              {platformName}
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', letterSpacing: '0.08em' }}>
              YEAR 7–9 MATH ESPORTS
            </div>
          </div>
        </button>

        {/* Center Nav */}
        <nav style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            type="button"
            className={`btn btn-sm ${activeView === 'hub' || activeView === 'play' ? 'btn-cyan' : 'btn-ghost'}`}
            onClick={() => {
              sfx.click();
              onNavigate('hub');
            }}
          >
            <Gamepad2 size={16} /> Arcade Hub
          </button>
          <button
            type="button"
            className={`btn btn-sm ${activeView === 'leaderboard' ? 'btn-amber' : 'btn-ghost'}`}
            onClick={() => {
              sfx.click();
              onNavigate('leaderboard');
            }}
          >
            <Trophy size={16} /> Leaderboards
          </button>
          <button
            type="button"
            className={`btn btn-sm ${activeView === 'admin' ? 'btn-violet' : 'btn-ghost'}`}
            onClick={() => {
              sfx.click();
              onNavigate('admin');
            }}
          >
            <ShieldCheck size={16} /> Teacher Admin
          </button>
        </nav>

        {/* Right Controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button
            type="button"
            onClick={handleToggleSfx}
            className="btn btn-ghost btn-sm"
            title={muted ? 'Unmute Sound FX' : 'Mute Sound FX'}
          >
            {muted ? <VolumeX size={16} color="#94a3b8" /> : <Volume2 size={16} color="#00f0ff" />}
            <span style={{ fontSize: 12 }}>{muted ? 'SFX Off' : 'SFX On'}</span>
          </button>

          {student && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '5px 10px',
                borderRadius: 11,
                background: 'rgba(17, 28, 52, 0.9)',
                border: '1px solid rgba(0, 240, 255, 0.24)',
              }}
            >
              <UserCircle2 size={18} color="#00f0ff" />
              <div style={{ lineHeight: 1.15 }}>
                <div style={{ fontSize: 13, fontWeight: 700 }}>{student.name}</div>
                <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                  {student.className} •{' '}
                  <span className="font-mono" style={{ color: 'var(--amber)' }}>
                    {student.overallScore.toLocaleString()} pts
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={onSwitchPlayer}
                className="btn btn-ghost btn-sm"
                style={{ padding: '4px 7px', marginLeft: 2 }}
                title="Switch Player"
              >
                <LogOut size={14} />
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

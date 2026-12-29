import React, { useState } from 'react';
import { Sparkles, ArrowRight, Shuffle, ShieldAlert, Zap } from 'lucide-react';
import { api } from '../api';
import type { PublicSettings, Student } from '../types';
import { CLASS_OPTIONS, randomCallsign } from '../utils/names';
import { sfx } from '../utils/sfx';

interface SignInModalProps {
  settings: PublicSettings;
  onSignedIn: (student: Student) => void;
  onOpenAdmin: () => void;
}

export const SignInModal: React.FC<SignInModalProps> = ({
  settings,
  onSignedIn,
  onOpenAdmin,
}) => {
  const [name, setName] = useState(settings.allowCustomNames ? '' : randomCallsign());
  const [className, setClassName] = useState('8A');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.signIn({
        name: settings.allowCustomNames ? name : '',
        className,
        forceRandom: !settings.allowCustomNames,
      });
      sfx.upgrade();
      onSignedIn(res.student);
    } catch (err) {
      sfx.wrong();
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        minHeight: 'calc(100vh - 76px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
      }}
    >
      <div
        className="glass-panel anim-pop"
        style={{
          maxWidth: 480,
          width: '100%',
          padding: 32,
          borderColor: 'rgba(0, 240, 255, 0.3)',
        }}
      >
        <div style={{ textAlign: 'center', marginBottom: 24 }}>
          <div
            style={{
              width: 58,
              height: 58,
              borderRadius: 16,
              margin: '0 auto 14px',
              background: 'linear-gradient(135deg, #00f0ff, #a855f7)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 0 28px rgba(0, 240, 255, 0.38)',
            }}
          >
            <Zap size={30} color="#04101f" strokeWidth={2.5} />
          </div>
          <h1
            className="font-display"
            style={{ margin: 0, fontSize: 26, fontWeight: 900, letterSpacing: '0.06em' }}
          >
            ENTER THE ARENA
          </h1>
          <p style={{ margin: '8px 0 0', color: 'var(--text-secondary)', fontSize: 14 }}>
            Choose your player callsign and class to save your scores and climb the live leaderboards.
          </p>
        </div>

        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: 16 }}>
            <label
              style={{
                display: 'block',
                fontSize: 12,
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.06em',
                color: 'var(--text-secondary)',
                marginBottom: 7,
              }}
            >
              Display Name
            </label>
            {settings.allowCustomNames ? (
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  type="text"
                  className="input"
                  maxLength={22}
                  placeholder="e.g. AlexM, PrimeHawk99"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoFocus
                />
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => {
                    sfx.click();
                    setName(randomCallsign());
                  }}
                  title="Generate Random Callsign"
                  style={{ whiteSpace: 'nowrap' }}
                >
                  <Shuffle size={16} /> Random
                </button>
              </div>
            ) : (
              <div
                style={{
                  padding: '11px 14px',
                  borderRadius: 10,
                  background: 'rgba(168, 85, 247, 0.14)',
                  border: '1px solid rgba(168, 85, 247, 0.35)',
                  fontSize: 13,
                  color: '#d8b4fe',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <Sparkles size={16} />
                Teacher enabled Safe Callsigns — a cool random codename will be assigned to you!
              </div>
            )}
          </div>

          <div style={{ marginBottom: 20 }}>
            <label
              style={{
                display: 'block',
                fontSize: 12,
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.06em',
                color: 'var(--text-secondary)',
                marginBottom: 7,
              }}
            >
              Class Group
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 8 }}>
              {CLASS_OPTIONS.map((cls) => (
                <button
                  key={cls}
                  type="button"
                  onClick={() => {
                    sfx.click();
                    setClassName(cls);
                  }}
                  className={`btn btn-sm ${className === cls ? 'btn-cyan' : 'btn-ghost'}`}
                  style={{ padding: '8px 4px' }}
                >
                  {cls}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div
              style={{
                marginBottom: 16,
                padding: '10px 12px',
                borderRadius: 10,
                background: 'rgba(255, 51, 102, 0.16)',
                border: '1px solid rgba(255, 51, 102, 0.4)',
                color: '#fda4af',
                fontSize: 13,
                display: 'flex',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <ShieldAlert size={16} /> {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading || (settings.allowCustomNames && name.trim().length < 2)}
            className="btn btn-cyan"
            style={{ width: '100%', padding: '13px 18px', fontSize: 15 }}
          >
            {loading ? 'Connecting...' : 'Launch Arcade Hub'} <ArrowRight size={17} />
          </button>
        </form>

        <div
          style={{
            marginTop: 20,
            paddingTop: 16,
            borderTop: '1px solid var(--border-subtle)',
            textAlign: 'center',
            fontSize: 12,
            color: 'var(--text-muted)',
          }}
        >
          Are you a teacher?{' '}
          <button
            type="button"
            onClick={onOpenAdmin}
            style={{
              background: 'none',
              border: 'none',
              color: '#c084fc',
              cursor: 'pointer',
              fontWeight: 600,
              textDecoration: 'underline',
            }}
          >
            Open Teacher Admin Portal
          </button>
        </div>
      </div>
    </div>
  );
};

import './worlds.css';
import React, { lazy, Suspense, useEffect, useState } from 'react';
import { api } from './api';
import type { BootstrapData, GameId, Question, Student } from './types';
import { Navbar, type NavView } from './components/Navbar';
import { SignInModal } from './components/SignInModal';
import { ArcadeHub } from './components/ArcadeHub';
import { Leaderboard } from './components/Leaderboard';

// Keep KaTeX, game engines and classroom controls out of the lobby bundle.
const AdminPortal = lazy(() => import('./components/AdminPortal').then(m => ({ default: m.AdminPortal })));
const CitadelSiege = lazy(() => import('./games/CitadelSiege').then(m => ({ default: m.CitadelSiege })));
const DungeonBlitz = lazy(() => import('./games/DungeonBlitz').then(m => ({ default: m.DungeonBlitz })));
const HyperCalc = lazy(() => import('./games/HyperCalc').then(m => ({ default: m.HyperCalc })));

export const App: React.FC = () => {
  const [bootstrap, setBootstrap] = useState<BootstrapData | null>(null);
  const [student, setStudent] = useState<Student | null>(null);
  const [view, setView] = useState<NavView>('hub');
  const [activeGame, setActiveGame] = useState<GameId | null>(null);
  const [playQuestions, setPlayQuestions] = useState<Question[]>([]);
  const [loadingError, setLoadingError] = useState('');

  const refreshBootstrap = async () => {
    try {
      const data = await api.bootstrap();
      setBootstrap(data);
      setLoadingError('');
    } catch (err) {
      setLoadingError(err instanceof Error ? err.message : 'Could not connect to AXIOM ARCADE server.');
    }
  };

  useEffect(() => {
    refreshBootstrap();

    const savedId = localStorage.getItem('axiom_student_id');
    if (savedId) {
      api
        .getStudent(savedId)
        .then((res) => setStudent(res.student))
        .catch(() => localStorage.removeItem('axiom_student_id'));
    }
  }, []);

  const handleSignedIn = (stu: Student) => {
    setStudent(stu);
    localStorage.setItem('axiom_student_id', stu.id);
    setView('hub');
    refreshBootstrap();
  };

  const handleSwitchPlayer = () => {
    localStorage.removeItem('axiom_student_id');
    setStudent(null);
    setActiveGame(null);
    setView('hub');
  };

  const handleLaunchGame = async (gameId: GameId) => {
    try {
      const res = await api.getPlayQuestions();
      setPlayQuestions(res.questions);
      if (bootstrap) {
        setBootstrap({ ...bootstrap, settings: res.settings });
      }
      setActiveGame(gameId);
      setView('play');
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Unable to load question bank.');
    }
  };

  const handleNavigate = (next: 'hub' | 'leaderboard' | 'admin') => {
    setActiveGame(null);
    setView(next);
    if (next === 'hub') refreshBootstrap();
  };

  if (loadingError) {
    return (
      <div className="container" style={{ textAlign: 'center', paddingTop: 90 }}>
        <div className="glass-panel" style={{ maxWidth: 460, margin: '0 auto', padding: 30 }}>
          <h2 className="font-display" style={{ marginTop: 0, color: '#fb7185' }}>
            CONNECTION OFFLINE
          </h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: 14 }}>{loadingError}</p>
          <button type="button" className="btn btn-cyan" onClick={refreshBootstrap}>
            Retry Connection
          </button>
        </div>
      </div>
    );
  }

  if (!bootstrap) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#00f0ff',
        }}
        className="font-display"
      >
        LOADING AXIOM ARCADE...
      </div>
    );
  }

  return (
    <div className={view === 'play' ? 'world' : undefined} data-world={view === 'play' ? activeGame : undefined}>
      <Navbar
        platformName={bootstrap.settings.platformName}
        activeView={view}
        student={student}
        onNavigate={handleNavigate}
        onSwitchPlayer={handleSwitchPlayer}
      />

      {view === 'admin' && (
        <Suspense fallback={<div className="container" role="status">Loading classroom…</div>}>
          <AdminPortal onSettingsChanged={refreshBootstrap} />
        </Suspense>
      )}

      {view === 'leaderboard' && (
        <Leaderboard currentStudent={student} />
      )}

      {view === 'hub' && (
        !student ? (
          <SignInModal
            settings={bootstrap.settings}
            onSignedIn={handleSignedIn}
            onOpenAdmin={() => setView('admin')}
          />
        ) : (
          <ArcadeHub
            bootstrap={bootstrap}
            student={student}
            onLaunchGame={handleLaunchGame}
            onOpenLeaderboard={() => setView('leaderboard')}
          />
        )
      )}

      {view === 'play' && student && activeGame && playQuestions.length > 0 && (
        <Suspense fallback={<div className="container" role="status">Loading game…</div>}>
          {activeGame === 'citadel' && (
            <CitadelSiege
              student={student}
              questions={playQuestions}
              settings={bootstrap.settings}
              onExit={() => handleNavigate('hub')}
              onStudentUpdated={(s) => {
                setStudent(s);
                refreshBootstrap();
              }}
              onOpenLeaderboard={() => handleNavigate('leaderboard')}
            />
          )}
          {activeGame === 'dungeon' && (
            <DungeonBlitz
              student={student}
              questions={playQuestions}
              settings={bootstrap.settings}
              onExit={() => handleNavigate('hub')}
              onStudentUpdated={(s) => {
                setStudent(s);
                refreshBootstrap();
              }}
              onOpenLeaderboard={() => handleNavigate('leaderboard')}
            />
          )}
          {activeGame === 'hypercalc' && (
            <HyperCalc
              student={student}
              questions={playQuestions}
              settings={bootstrap.settings}
              onExit={() => handleNavigate('hub')}
              onStudentUpdated={(s) => {
                setStudent(s);
                refreshBootstrap();
              }}
              onOpenLeaderboard={() => handleNavigate('leaderboard')}
            />
          )}
        </Suspense>
      )}
    </div>
  );
};

export default App;

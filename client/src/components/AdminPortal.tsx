import React, { useEffect, useState } from 'react';
import {
  ShieldCheck,
  Sliders,
  BookOpen,
  Users,
  BarChart3,
  Plus,
  Edit3,
  Trash2,
  Upload,
  Download,
  Copy,
  Save,
  Lock,
  Unlock,
  Image as ImageIcon,
  X,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';
import { api } from '../api';
import type { AdminOverview, AdminSettings, Difficulty, GameId, Question, QuestionType } from '../types';
import { MathText } from './MathText';
import { sfx } from '../utils/sfx';

interface AdminPortalProps {
  onSettingsChanged: () => void;
}

type AdminTab = 'control' | 'questions' | 'students' | 'analytics';

const MATH_SNIPPETS = [
  { label: 'Fraction', insert: '$\\dfrac{a}{b}$' },
  { label: 'Power x²', insert: '$x^2$' },
  { label: 'Sqrt √', insert: '$\\sqrt{x}$' },
  { label: 'Multiply ×', insert: '$\\times$' },
  { label: 'Divide ÷', insert: '$\\div$' },
  { label: 'Degree °', insert: '$^\\circ$' },
  { label: 'Pi π', insert: '$\\pi$' },
  { label: 'Angle ∠', insert: '$\\angle$' },
];

const EMPTY_FORM: Partial<Question> = {
  yearLevel: 8,
  topic: 'Linear Equations',
  difficulty: 'medium',
  type: 'mcq',
  prompt: '',
  options: ['', '', '', ''],
  correctOption: 0,
  acceptedAnswers: [],
  explanation: '',
  imageUrl: '',
  active: true,
};

function parseCsvLines(csvText: string): Record<string, string>[] {
  const lines = csvText
    .replace(/\r\n/g, '\n')
    .split('\n')
    .filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];

  const splitRow = (line: string) => {
    const out: string[] = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === ',' && !inQuotes) {
        out.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  };

  const headers = splitRow(lines[0]);
  return lines.slice(1).map((line) => {
    const cols = splitRow(line);
    const obj: Record<string, string> = {};
    headers.forEach((h, idx) => {
      obj[h] = cols[idx] ?? '';
    });
    return obj;
  });
}

export const AdminPortal: React.FC<AdminPortalProps> = ({ onSettingsChanged }) => {
  const [pin, setPin] = useState(() => sessionStorage.getItem('axiom_admin_pin') || '');
  const [pinInput, setPinInput] = useState('');
  const [authed, setAuthed] = useState(false);
  const [authError, setAuthError] = useState('');

  const [tab, setTab] = useState<AdminTab>('control');
  const [data, setData] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState('');

  // Control settings draft
  const [settingsDraft, setSettingsDraft] = useState<AdminSettings | null>(null);

  // Question Bank filters & editor
  const [qSearch, setQSearch] = useState('');
  const [qYearFilter, setQYearFilter] = useState('ALL');
  const [qTopicFilter, setQTopicFilter] = useState('ALL');
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Partial<Question>>(EMPTY_FORM);
  const [acceptedText, setAcceptedText] = useState('');
  const [uploadingImg, setUploadingImg] = useState(false);

  // Student moderation inline state
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameVal, setRenameVal] = useState('');
  const [renameClassVal, setRenameClassVal] = useState('');

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(''), 3200);
  };

  const loadOverview = async (activePin = pin) => {
    setLoading(true);
    try {
      const ov = await api.getAdminOverview(activePin);
      setData(ov);
      setSettingsDraft(ov.settings);
      setAuthed(true);
    } catch (err) {
      setAuthed(false);
      sessionStorage.removeItem('axiom_admin_pin');
      setAuthError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (pin) {
      loadOverview(pin);
    }
  }, []);

  const handlePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    try {
      await api.verifyAdmin(pinInput);
      sessionStorage.setItem('axiom_admin_pin', pinInput);
      setPin(pinInput);
      sfx.upgrade();
      await loadOverview(pinInput);
    } catch {
      sfx.wrong();
      setAuthError('Incorrect Teacher PIN. Default PIN is 2026.');
    }
  };

  // ==================== SETTINGS ACTIONS ====================
  const saveSettings = async () => {
    if (!settingsDraft) return;
    try {
      const res = await api.updateSettings(pin, settingsDraft);
      if (res.settings.teacherPin !== pin) {
        setPin(res.settings.teacherPin);
        sessionStorage.setItem('axiom_admin_pin', res.settings.teacherPin);
      }
      sfx.upgrade();
      showToast('Classroom settings saved & live across all games!');
      onSettingsChanged();
      await loadOverview(res.settings.teacherPin);
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Failed to save settings.');
    }
  };

  const handleResetLeaderboard = async () => {
    if (!window.confirm('Reset ALL student scores and run history? Question bank will stay intact.')) {
      return;
    }
    await api.resetLeaderboard(pin, false);
    sfx.click();
    showToast('Leaderboards cleared for a fresh session!');
    onSettingsChanged();
    await loadOverview();
  };

  // ==================== QUESTION ACTIONS ====================
  const openNewQuestion = () => {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, options: ['', '', '', ''] });
    setAcceptedText('');
    setEditorOpen(true);
  };

  const openEditQuestion = (q: Question) => {
    setEditingId(q.id);
    setForm({
      ...q,
      options: q.type === 'mcq' ? [...(q.options || ['', '', '', ''])].slice(0, 4) : ['', '', '', ''],
    });
    setAcceptedText((q.acceptedAnswers || []).join(', '));
    setEditorOpen(true);
  };

  const saveQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload: Partial<Question> = {
      ...form,
      acceptedAnswers: acceptedText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    };
    try {
      if (editingId) {
        await api.updateQuestion(pin, editingId, payload);
        showToast('Question updated!');
      } else {
        await api.createQuestion(pin, payload);
        showToast('New math question added!');
      }
      sfx.upgrade();
      setEditorOpen(false);
      onSettingsChanged();
      await loadOverview();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save question.');
    }
  };

  const toggleQuestionActive = async (q: Question) => {
    await api.updateQuestion(pin, q.id, { active: !q.active });
    onSettingsChanged();
    await loadOverview();
  };

  const duplicateQuestion = async (q: Question) => {
    await api.createQuestion(pin, {
      yearLevel: q.yearLevel,
      topic: q.topic,
      difficulty: q.difficulty,
      type: q.type,
      prompt: `${q.prompt} (Copy)`,
      options: q.options,
      correctOption: q.correctOption,
      acceptedAnswers: q.acceptedAnswers,
      explanation: q.explanation,
      imageUrl: q.imageUrl,
      active: q.active,
    });
    showToast('Question duplicated!');
    await loadOverview();
  };

  const deleteQuestion = async (id: string) => {
    if (!window.confirm('Delete this question permanently?')) return;
    await api.deleteQuestion(pin, id);
    showToast('Question deleted.');
    onSettingsChanged();
    await loadOverview();
  };

  const handleImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImg(true);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const res = await api.uploadImage(pin, String(reader.result), file.name);
        setForm((prev) => ({ ...prev, imageUrl: res.url }));
        showToast('Diagram uploaded!');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Image upload failed.');
      } finally {
        setUploadingImg(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const downloadCsvTemplate = () => {
    const header = 'yearLevel,topic,difficulty,type,prompt,optionA,optionB,optionC,optionD,correctOption,acceptedAnswers,explanation';
    const sample1 = '8,"Linear Equations",medium,mcq,"Solve for $x$: $2x + 5 = 17$","$6$","$11$","$5$","$7$",0,"6","Subtract 5 then divide by 2."';
    const sample2 = '7,"Fractions & Decimals",easy,typed,"Convert $\\frac{1}{4}$ to a decimal.",,,,,"0","0.25|1/4","1 divided by 4 is 0.25."';
    const blob = new Blob([[header, sample1, sample2].join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'axiom-arcade-questions-template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportQuestionsCsv = () => {
    if (!data) return;
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const header = 'yearLevel,topic,difficulty,type,prompt,optionA,optionB,optionC,optionD,correctOption,acceptedAnswers,explanation';
    const rows = data.questions.map((q) =>
      [
        q.yearLevel,
        esc(q.topic),
        q.difficulty,
        q.type,
        esc(q.prompt),
        esc(q.options?.[0] || ''),
        esc(q.options?.[1] || ''),
        esc(q.options?.[2] || ''),
        esc(q.options?.[3] || ''),
        q.correctOption ?? 0,
        esc((q.acceptedAnswers || []).join('|')),
        esc(q.explanation || ''),
      ].join(',')
    );
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'axiom-arcade-question-bank.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const rows = parseCsvLines(text);
    if (rows.length === 0) {
      showToast('CSV appears empty or invalid.');
      return;
    }
    try {
      const res = await api.importQuestions(pin, rows);
      sfx.upgrade();
      showToast(`Imported ${res.added} math questions successfully!`);
      onSettingsChanged();
      await loadOverview();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Import failed.');
    }
    e.target.value = '';
  };

  // ==================== STUDENT ACTIONS ====================
  const saveStudentRename = async (id: string) => {
    try {
      await api.updateStudent(pin, id, { name: renameVal, className: renameClassVal });
      setRenamingId(null);
      showToast('Student profile updated.');
      await loadOverview();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Rename failed.');
    }
  };

  const resetStudentScores = async (id: string, name: string) => {
    if (!window.confirm(`Reset scores for ${name}?`)) return;
    await api.updateStudent(pin, id, { resetScores: true });
    showToast(`Scores reset for ${name}.`);
    await loadOverview();
  };

  const removeStudent = async (id: string, name: string) => {
    if (!window.confirm(`Remove student "${name}" from roster & leaderboards?`)) return;
    await api.deleteStudent(pin, id);
    showToast(`Removed ${name}.`);
    await loadOverview();
  };

  const exportRosterCsv = () => {
    if (!data) return;
    const header = 'Name,Class,OverallScore,CitadelBest,DungeonBest,HyperCalcBest,GamesPlayed,Answered,Correct,AccuracyPct,BestStreak';
    const rows = data.students.map((s) =>
      [
        `"${s.name.replace(/"/g, '""')}"`,
        s.className,
        s.overallScore,
        s.highScores?.citadel || 0,
        s.highScores?.dungeon || 0,
        s.highScores?.hypercalc || 0,
        s.gamesPlayed,
        s.totalAnswered,
        s.totalCorrect,
        s.accuracy,
        s.bestStreak,
      ].join(',')
    );
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'axiom-arcade-student-report.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  // ==================== PIN GATE ====================
  if (!authed) {
    return (
      <div
        style={{
          minHeight: 'calc(100vh - 80px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 20,
        }}
      >
        <div className="glass-panel anim-pop" style={{ maxWidth: 420, width: '100%', padding: 30 }}>
          <div style={{ textAlign: 'center', marginBottom: 22 }}>
            <div
              style={{
                width: 54,
                height: 54,
                borderRadius: 15,
                margin: '0 auto 12px',
                background: 'linear-gradient(135deg, #a855f7, #6366f1)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <ShieldCheck size={28} color="#fff" />
            </div>
            <h1 className="font-display" style={{ margin: 0, fontSize: 22 }}>
              TEACHER ADMIN PORTAL
            </h1>
            <p style={{ margin: '6px 0 0', fontSize: 13, color: 'var(--text-secondary)' }}>
              Enter your Teacher PIN to edit math questions, lock classroom games, and view student analytics.
            </p>
          </div>
          <form onSubmit={handlePinSubmit}>
            <input
              type="password"
              className="input font-mono"
              style={{ textAlign: 'center', fontSize: 20, letterSpacing: '0.25em', marginBottom: 14 }}
              placeholder="PIN (Default: 2026)"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              autoFocus
            />
            {authError && (
              <div style={{ color: '#fda4af', fontSize: 13, marginBottom: 12, textAlign: 'center' }}>
                {authError}
              </div>
            )}
            <button type="submit" className="btn btn-violet" style={{ width: '100%', padding: 12 }}>
              Unlock Admin Dashboard
            </button>
          </form>
        </div>
      </div>
    );
  }

  if (!data || !settingsDraft) {
    return (
      <div className="container" style={{ textAlign: 'center', padding: 60 }}>
        Loading Teacher Dashboard...
      </div>
    );
  }

  const filteredQuestions = data.questions.filter((q) => {
    if (qYearFilter !== 'ALL' && String(q.yearLevel) !== qYearFilter) return false;
    if (qTopicFilter !== 'ALL' && q.topic !== qTopicFilter) return false;
    if (qSearch.trim()) {
      const s = qSearch.toLowerCase();
      return (
        q.prompt.toLowerCase().includes(s) ||
        q.topic.toLowerCase().includes(s) ||
        q.explanation.toLowerCase().includes(s)
      );
    }
    return true;
  });

  return (
    <div className="container">
      {/* Header */}
      <div
        className="glass-panel"
        style={{
          padding: '20px 24px',
          marginBottom: 18,
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 12,
        }}
      >
        <div>
          <h1 className="font-display" style={{ margin: 0, fontSize: 24, color: '#c084fc' }}>
            TEACHER ADMIN PORTAL
          </h1>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4 }}>
            Manage Year 7–9 questions, control live classroom game access, and track student mastery.
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => loadOverview()}>
            <RefreshCw size={15} /> {loading ? 'Refreshing...' : 'Refresh'}
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => {
              sessionStorage.removeItem('axiom_admin_pin');
              setAuthed(false);
              setPin('');
            }}
          >
            <Lock size={15} /> Lock Admin
          </button>
        </div>
      </div>

      {/* Toast Notification */}
      {toast && (
        <div
          className="glass-panel anim-pop"
          style={{
            padding: '10px 16px',
            marginBottom: 14,
            borderColor: 'rgba(16, 185, 129, 0.6)',
            background: 'rgba(16, 185, 129, 0.16)',
            color: '#6ee7b7',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            fontSize: 14,
            fontWeight: 600,
          }}
        >
          <CheckCircle2 size={17} /> {toast}
        </div>
      )}

      {/* Admin Tabs */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 20 }}>
        <button
          type="button"
          className={`btn btn-sm ${tab === 'control' ? 'btn-violet' : 'btn-ghost'}`}
          onClick={() => setTab('control')}
        >
          <Sliders size={15} /> Classroom Control
        </button>
        <button
          type="button"
          className={`btn btn-sm ${tab === 'questions' ? 'btn-cyan' : 'btn-ghost'}`}
          onClick={() => setTab('questions')}
        >
          <BookOpen size={15} /> Question Bank ({data.questions.length})
        </button>
        <button
          type="button"
          className={`btn btn-sm ${tab === 'students' ? 'btn-amber' : 'btn-ghost'}`}
          onClick={() => setTab('students')}
        >
          <Users size={15} /> Student Roster ({data.students.length})
        </button>
        <button
          type="button"
          className={`btn btn-sm ${tab === 'analytics' ? 'btn-emerald' : 'btn-ghost'}`}
          onClick={() => setTab('analytics')}
        >
          <BarChart3 size={15} /> Class Analytics
        </button>
      </div>

      {/* ==================== TAB 1: CLASSROOM CONTROL ==================== */}
      {tab === 'control' && (
        <div className="grid-2">
          {/* Game Access & Pace */}
          <div className="glass-panel" style={{ padding: 22 }}>
            <h3 className="font-display" style={{ margin: '0 0 16px', fontSize: 16 }}>
              GAME ACCESS & PACE
            </h3>

            <div style={{ marginBottom: 16 }}>
              <label style={{ display: 'block', fontSize: 12, color: 'var(--text-secondary)', marginBottom: 8 }}>
                Student Game Selection Mode
              </label>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className={`btn btn-sm ${settingsDraft.gameMode === 'free' ? 'btn-cyan' : 'btn-ghost'}`}
                  style={{ flex: 1 }}
                  onClick={() => setSettingsDraft({ ...settingsDraft, gameMode: 'free' })}
                >
                  <Unlock size={14} /> Free Arcade (Switch Anytime)
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${settingsDraft.gameMode === 'locked' ? 'btn-crimson' : 'btn-ghost'}`}
                  style={{ flex: 1 }}
                  onClick={() => setSettingsDraft({ ...settingsDraft, gameMode: 'locked' })}
                >
                  <Lock size={14} /> Lock Class to 1 Game
                </button>
              </div>
            </div>

            {settingsDraft.gameMode === 'locked' && (
              <div style={{ marginBottom: 16 }}>
                <label style={{ display: 'block', fontSize: 12, color: 'var(--text-secondary)', marginBottom: 6 }}>
                  Assigned Game for Class
                </label>
                <select
                  className="select"
                  value={settingsDraft.lockedGame}
                  onChange={(e) =>
                    setSettingsDraft({ ...settingsDraft, lockedGame: e.target.value as GameId })
                  }
                >
                  <option value="citadel">Citadel Siege (Tower Defense)</option>
                  <option value="dungeon">Dungeon Blitz (Roguelike RPG Boss Arena)</option>
                  <option value="hypercalc">HyperCalc (Manual Space Shooter)</option>
                </select>
              </div>
            )}

            <div style={{ marginBottom: 16 }}>
              <label style={{ display: 'block', fontSize: 12, color: 'var(--text-secondary)', marginBottom: 8 }}>
                Classroom Pace (Timer & Enemy Speed)
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                {(['relaxed', 'standard', 'blitz'] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    className={`btn btn-sm ${settingsDraft.classroomPace === p ? 'btn-amber' : 'btn-ghost'}`}
                    onClick={() => setSettingsDraft({ ...settingsDraft, classroomPace: p })}
                    style={{ textTransform: 'capitalize' }}
                  >
                    {p}
                  </button>
                ))}
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 6 }}>
                Relaxed removes crit countdowns and slows enemies — ideal when introducing new topics.
              </div>
            </div>

            <div className="grid-2" style={{ marginBottom: 16 }}>
              <div>
                <label style={{ display: 'block', fontSize: 12, color: 'var(--text-secondary)', marginBottom: 6 }}>
                  Citadel Prep Qs per Wave
                </label>
                <input
                  type="number"
                  min={2}
                  max={6}
                  className="input font-mono"
                  value={settingsDraft.citadelQuestionsPerPrep}
                  onChange={(e) =>
                    setSettingsDraft({ ...settingsDraft, citadelQuestionsPerPrep: Number(e.target.value) || 4 })
                  }
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 12, color: 'var(--text-secondary)', marginBottom: 6 }}>
                  HyperCalc Reload Qs per Wave
                </label>
                <input
                  type="number"
                  min={2}
                  max={5}
                  className="input font-mono"
                  value={settingsDraft.hypercalcQuestionsPerWave}
                  onChange={(e) =>
                    setSettingsDraft({ ...settingsDraft, hypercalcQuestionsPerWave: Number(e.target.value) || 3 })
                  }
                />
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 18 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={settingsDraft.allowCustomNames}
                  onChange={(e) =>
                    setSettingsDraft({ ...settingsDraft, allowCustomNames: e.target.checked })
                  }
                />
                Allow students to type custom Display Names (uncheck for Auto Safe Callsigns)
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={settingsDraft.profanityFilter}
                  onChange={(e) =>
                    setSettingsDraft({ ...settingsDraft, profanityFilter: e.target.checked })
                  }
                />
                Enable English profanity filter on nicknames
              </label>
            </div>

            <div className="grid-2" style={{ marginBottom: 18 }}>
              <div>
                <label style={{ display: 'block', fontSize: 12, color: 'var(--text-secondary)', marginBottom: 6 }}>
                  Platform Title
                </label>
                <input
                  type="text"
                  className="input"
                  value={settingsDraft.platformName}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, platformName: e.target.value })}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 12, color: 'var(--text-secondary)', marginBottom: 6 }}>
                  Teacher Admin PIN
                </label>
                <input
                  type="text"
                  className="input font-mono"
                  value={settingsDraft.teacherPin}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, teacherPin: e.target.value })}
                />
              </div>
            </div>

            <button type="button" className="btn btn-emerald" style={{ width: '100%' }} onClick={saveSettings}>
              <Save size={16} /> Save Classroom Settings
            </button>
          </div>

          {/* Active Curriculum Pool & Danger Zone */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="glass-panel" style={{ padding: 22 }}>
              <h3 className="font-display" style={{ margin: '0 0 14px', fontSize: 16 }}>
                ACTIVE QUESTION POOL
              </h3>

              <div style={{ marginBottom: 16 }}>
                <label style={{ display: 'block', fontSize: 12, color: 'var(--text-secondary)', marginBottom: 8 }}>
                  Enabled Year Levels
                </label>
                <div style={{ display: 'flex', gap: 8 }}>
                  {[7, 8, 9].map((yr) => {
                    const active = settingsDraft.activeYears.includes(yr);
                    return (
                      <button
                        key={yr}
                        type="button"
                        className={`btn btn-sm ${active ? 'btn-cyan' : 'btn-ghost'}`}
                        onClick={() => {
                          const next = active
                            ? settingsDraft.activeYears.filter((y) => y !== yr)
                            : [...settingsDraft.activeYears, yr].sort();
                          if (next.length > 0) setSettingsDraft({ ...settingsDraft, activeYears: next });
                        }}
                      >
                        Year {yr}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                  <label style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Enabled Topics</label>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      style={{ padding: '2px 8px', fontSize: 11 }}
                      onClick={() => setSettingsDraft({ ...settingsDraft, activeTopics: [...data.allTopics] })}
                    >
                      Select All
                    </button>
                  </div>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {data.allTopics.map((topic) => {
                    const active = settingsDraft.activeTopics.includes(topic);
                    return (
                      <button
                        key={topic}
                        type="button"
                        className={`btn btn-sm ${active ? 'btn-violet' : 'btn-ghost'}`}
                        onClick={() => {
                          const next = active
                            ? settingsDraft.activeTopics.filter((t) => t !== topic)
                            : [...settingsDraft.activeTopics, topic];
                          if (next.length > 0) setSettingsDraft({ ...settingsDraft, activeTopics: next });
                        }}
                      >
                        {topic}
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                className="btn btn-emerald"
                style={{ width: '100%', marginTop: 18 }}
                onClick={saveSettings}
              >
                <Save size={16} /> Apply Active Pool
              </button>
            </div>

            <div className="glass-panel" style={{ padding: 20, borderColor: 'rgba(255, 51, 102, 0.35)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                <AlertTriangle size={17} color="#fb7185" />
                <strong className="font-display" style={{ fontSize: 14, color: '#fb7185' }}>
                  SESSION RESET
                </strong>
              </div>
              <p style={{ margin: '0 0 12px', fontSize: 13, color: 'var(--text-secondary)' }}>
                Start a clean competition for a new lesson or week. Clears student scores & run logs while keeping all questions.
              </p>
              <button type="button" className="btn btn-crimson btn-sm" onClick={handleResetLeaderboard}>
                Reset All Leaderboard Scores
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 2: QUESTION BANK ==================== */}
      {tab === 'questions' && (
        <div>
          <div
            className="glass-panel"
            style={{
              padding: 16,
              marginBottom: 16,
              display: 'flex',
              flexWrap: 'wrap',
              gap: 10,
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, flex: 1 }}>
              <input
                type="text"
                className="input"
                style={{ maxWidth: 250 }}
                placeholder="Search questions..."
                value={qSearch}
                onChange={(e) => setQSearch(e.target.value)}
              />
              <select
                className="select"
                style={{ width: 'auto' }}
                value={qYearFilter}
                onChange={(e) => setQYearFilter(e.target.value)}
              >
                <option value="ALL">All Years</option>
                <option value="7">Year 7</option>
                <option value="8">Year 8</option>
                <option value="9">Year 9</option>
              </select>
              <select
                className="select"
                style={{ width: 'auto' }}
                value={qTopicFilter}
                onChange={(e) => setQTopicFilter(e.target.value)}
              >
                <option value="ALL">All Topics</option>
                {data.allTopics.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <button type="button" className="btn btn-cyan btn-sm" onClick={openNewQuestion}>
                <Plus size={15} /> Add Question
              </button>
              <label className="btn btn-ghost btn-sm" style={{ cursor: 'pointer' }}>
                <Upload size={14} /> Import CSV
                <input type="file" accept=".csv" hidden onChange={handleImportCsv} />
              </label>
              <button type="button" className="btn btn-ghost btn-sm" onClick={exportQuestionsCsv}>
                <Download size={14} /> Export CSV
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={downloadCsvTemplate}>
                Template
              </button>
            </div>
          </div>

          <div className="glass-panel" style={{ overflowX: 'auto' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Active</th>
                  <th>Year / Topic</th>
                  <th>Question Prompt (Rendered Math)</th>
                  <th>Type</th>
                  <th>Stats</th>
                  <th style={{ width: 140 }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredQuestions.map((q) => {
                  const acc =
                    q.attempts && q.attempts > 0
                      ? Math.round(((q.correctCount || 0) / q.attempts) * 100)
                      : null;
                  return (
                    <tr key={q.id} style={{ opacity: q.active ? 1 : 0.5 }}>
                      <td>
                        <input
                          type="checkbox"
                          checked={q.active}
                          onChange={() => toggleQuestionActive(q)}
                          style={{ width: 17, height: 17, cursor: 'pointer' }}
                        />
                      </td>
                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                          <span className="pill pill-cyan" style={{ width: 'fit-content' }}>
                            Year {q.yearLevel} • {q.difficulty}
                          </span>
                          <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{q.topic}</span>
                        </div>
                      </td>
                      <td style={{ maxWidth: 440 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          {q.imageUrl && (
                            <img
                              src={q.imageUrl}
                              alt="thumb"
                              style={{ width: 52, height: 36, objectFit: 'cover', borderRadius: 6, border: '1px solid var(--border-subtle)' }}
                            />
                          )}
                          <div style={{ fontSize: 14 }}>
                            <MathText text={q.prompt} />
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className={`pill ${q.type === 'mcq' ? 'pill-violet' : 'pill-amber'}`}>
                          {q.type === 'mcq' ? 'MCQ' : 'Typed'}
                        </span>
                      </td>
                      <td className="font-mono" style={{ fontSize: 12 }}>
                        {acc !== null ? `${acc}% (${q.attempts} tries)` : 'No attempts'}
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            style={{ padding: '5px 8px' }}
                            title="Edit"
                            onClick={() => openEditQuestion(q)}
                          >
                            <Edit3 size={14} />
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            style={{ padding: '5px 8px' }}
                            title="Duplicate"
                            onClick={() => duplicateQuestion(q)}
                          >
                            <Copy size={14} />
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            style={{ padding: '5px 8px', color: '#fb7185' }}
                            title="Delete"
                            onClick={() => deleteQuestion(q.id)}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ==================== TAB 3: STUDENT ROSTER ==================== */}
      {tab === 'students' && (
        <div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 12 }}>
            <button type="button" className="btn btn-amber btn-sm" onClick={exportRosterCsv}>
              <Download size={15} /> Export Student Report (CSV)
            </button>
          </div>
          <div className="glass-panel" style={{ overflowX: 'auto' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Student Name</th>
                  <th>Class</th>
                  <th>Overall</th>
                  <th>Citadel / Dungeon / HyperCalc</th>
                  <th>Accuracy</th>
                  <th>Best Streak</th>
                  <th>Moderation</th>
                </tr>
              </thead>
              <tbody>
                {data.students.map((s) => (
                  <tr key={s.id}>
                    <td>
                      {renamingId === s.id ? (
                        <input
                          className="input"
                          style={{ padding: '6px 8px', width: 150 }}
                          value={renameVal}
                          onChange={(e) => setRenameVal(e.target.value)}
                        />
                      ) : (
                        <strong>{s.name}</strong>
                      )}
                    </td>
                    <td>
                      {renamingId === s.id ? (
                        <input
                          className="input"
                          style={{ padding: '6px 8px', width: 70 }}
                          value={renameClassVal}
                          onChange={(e) => setRenameClassVal(e.target.value)}
                        />
                      ) : (
                        <span className="pill pill-slate">{s.className}</span>
                      )}
                    </td>
                    <td className="font-mono" style={{ fontWeight: 700, color: '#ffb020' }}>
                      {s.overallScore.toLocaleString()}
                    </td>
                    <td className="font-mono" style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                      {s.highScores?.citadel || 0} / {s.highScores?.dungeon || 0} / {s.highScores?.hypercalc || 0}
                    </td>
                    <td className="font-mono">
                      {s.accuracy}% ({s.totalCorrect}/{s.totalAnswered})
                    </td>
                    <td className="font-mono">{s.bestStreak}</td>
                    <td>
                      {renamingId === s.id ? (
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button
                            type="button"
                            className="btn btn-emerald btn-sm"
                            onClick={() => saveStudentRename(s.id)}
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => setRenamingId(null)}
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => {
                              setRenamingId(s.id);
                              setRenameVal(s.name);
                              setRenameClassVal(s.className);
                            }}
                          >
                            Rename
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => resetStudentScores(s.id, s.name)}
                          >
                            Reset
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            style={{ color: '#fb7185' }}
                            onClick={() => removeStudent(s.id, s.name)}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ==================== TAB 4: CLASS ANALYTICS ==================== */}
      {tab === 'analytics' && (
        <div>
          {/* KPI Row */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
              gap: 14,
              marginBottom: 20,
            }}
          >
            {[
              { label: 'Registered Students', value: data.analytics.totalStudents, color: '#00f0ff' },
              { label: 'Total Runs Logged', value: data.analytics.totalRuns, color: '#c084fc' },
              { label: 'Math Qs Answered', value: data.analytics.totalAnswered, color: '#ffb020' },
              { label: 'Class Accuracy', value: `${data.analytics.overallAccuracy}%`, color: '#34d399' },
            ].map((kpi) => (
              <div key={kpi.label} className="glass-panel" style={{ padding: 18 }}>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{kpi.label}</div>
                <div className="font-mono" style={{ fontSize: 28, fontWeight: 800, color: kpi.color, marginTop: 4 }}>
                  {kpi.value}
                </div>
              </div>
            ))}
          </div>

          <div className="grid-2">
            {/* Hardest Questions Radar */}
            <div className="glass-panel" style={{ padding: 20 }}>
              <h3 className="font-display" style={{ margin: '0 0 12px', fontSize: 16, color: '#fb7185' }}>
                HARDEST QUESTIONS RADAR
              </h3>
              <p style={{ margin: '0 0 14px', fontSize: 13, color: 'var(--text-secondary)' }}>
                Lowest-accuracy questions across all games — ideal to project and review with the class.
              </p>
              {data.analytics.hardestQuestions.length === 0 ? (
                <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>
                  No completed question attempts recorded yet. Once students play a round, insights appear here!
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {data.analytics.hardestQuestions.map((hq) => (
                    <div
                      key={hq.id}
                      style={{
                        padding: 12,
                        borderRadius: 10,
                        background: 'rgba(6, 10, 22, 0.72)',
                        border: '1px solid var(--border-subtle)',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                        <span className="pill pill-slate">
                          Year {hq.yearLevel} • {hq.topic}
                        </span>
                        <span
                          className={`pill font-mono ${hq.accuracy < 50 ? 'pill-crimson' : hq.accuracy < 75 ? 'pill-amber' : 'pill-emerald'}`}
                        >
                          {hq.accuracy}% ({hq.correctCount}/{hq.attempts})
                        </span>
                      </div>
                      <div style={{ fontSize: 14 }}>
                        <MathText text={hq.prompt} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Game Popularity & Recent Activity */}
            <div className="glass-panel" style={{ padding: 20 }}>
              <h3 className="font-display" style={{ margin: '0 0 14px', fontSize: 16, color: '#00f0ff' }}>
                RECENT CLASS ACTIVITY
              </h3>
              {data.recentRuns.length === 0 ? (
                <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>
                  No games completed yet.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {data.recentRuns.slice(0, 10).map((r) => (
                    <div
                      key={r.id}
                      style={{
                        padding: '10px 12px',
                        borderRadius: 10,
                        background: 'rgba(6, 10, 22, 0.7)',
                        border: '1px solid var(--border-subtle)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        fontSize: 13,
                      }}
                    >
                      <div>
                        <strong>{r.studentName}</strong> ({r.className}) played{' '}
                        <span style={{ color: '#00f0ff', textTransform: 'capitalize' }}>{r.game}</span>
                      </div>
                      <div className="font-mono" style={{ color: '#ffb020', fontWeight: 700 }}>
                        {r.score.toLocaleString()} pts ({r.correct}/{r.answered})
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== QUESTION EDITOR MODAL ==================== */}
      {editorOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 250,
            background: 'rgba(3, 7, 18, 0.85)',
            backdropFilter: 'blur(8px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 18,
            overflowY: 'auto',
          }}
        >
          <div
            className="glass-panel anim-pop"
            style={{
              maxWidth: 820,
              width: '100%',
              maxHeight: '92vh',
              overflowY: 'auto',
              padding: 26,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
              <h2 className="font-display" style={{ margin: 0, fontSize: 20 }}>
                {editingId ? 'EDIT MATH QUESTION' : 'CREATE NEW MATH QUESTION'}
              </h2>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditorOpen(false)}>
                <X size={16} /> Close
              </button>
            </div>

            <form onSubmit={saveQuestion}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10, marginBottom: 14 }}>
                <div>
                  <label style={{ fontSize: 11, color: 'var(--text-secondary)' }}>Year Level</label>
                  <select
                    className="select"
                    value={form.yearLevel}
                    onChange={(e) => setForm({ ...form, yearLevel: Number(e.target.value) })}
                  >
                    <option value={7}>Year 7</option>
                    <option value={8}>Year 8</option>
                    <option value={9}>Year 9</option>
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: 11, color: 'var(--text-secondary)' }}>Topic</label>
                  <select
                    className="select"
                    value={form.topic}
                    onChange={(e) => setForm({ ...form, topic: e.target.value })}
                  >
                    {data.allTopics.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: 11, color: 'var(--text-secondary)' }}>Difficulty</label>
                  <select
                    className="select"
                    value={form.difficulty}
                    onChange={(e) => setForm({ ...form, difficulty: e.target.value as Difficulty })}
                  >
                    <option value="easy">Easy</option>
                    <option value="medium">Medium</option>
                    <option value="hard">Hard</option>
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: 11, color: 'var(--text-secondary)' }}>Answer Type</label>
                  <select
                    className="select"
                    value={form.type}
                    onChange={(e) => setForm({ ...form, type: e.target.value as QuestionType })}
                  >
                    <option value="mcq">Multiple Choice</option>
                    <option value="typed">Typed Short Answer</option>
                  </select>
                </div>
              </div>

              {/* Prompt + Math Toolbar + Live KaTeX Preview */}
              <div style={{ marginBottom: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <label style={{ fontSize: 12, color: 'var(--text-secondary)', fontWeight: 600 }}>
                    Question Prompt (wrap LaTeX formulas in $...$)
                  </label>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                  {MATH_SNIPPETS.map((sn) => (
                    <button
                      key={sn.label}
                      type="button"
                      className="btn btn-ghost btn-sm"
                      style={{ padding: '3px 8px', fontSize: 11 }}
                      onClick={() => setForm((p) => ({ ...p, prompt: `${p.prompt || ''} ${sn.insert}`.trim() }))}
                    >
                      + {sn.label}
                    </button>
                  ))}
                </div>
                <textarea
                  className="textarea"
                  rows={3}
                  required
                  placeholder="e.g. Solve for $x$: $\dfrac{3x - 5}{2} = 7$"
                  value={form.prompt || ''}
                  onChange={(e) => setForm({ ...form, prompt: e.target.value })}
                />
                {form.prompt && (
                  <div
                    style={{
                      marginTop: 8,
                      padding: '10px 12px',
                      borderRadius: 10,
                      background: 'rgba(0, 240, 255, 0.06)',
                      border: '1px solid rgba(0, 240, 255, 0.25)',
                      fontSize: 15,
                    }}
                  >
                    <div style={{ fontSize: 10, color: '#00f0ff', marginBottom: 4, fontWeight: 700 }}>
                      LIVE FORMULA PREVIEW:
                    </div>
                    <MathText text={form.prompt} />
                  </div>
                )}
              </div>

              {/* Options or Typed Answers */}
              {form.type === 'mcq' ? (
                <div style={{ marginBottom: 14 }}>
                  <label style={{ display: 'block', fontSize: 12, color: 'var(--text-secondary)', marginBottom: 8 }}>
                    Multiple Choice Options (select the correct answer radio button)
                  </label>
                  <div className="grid-2">
                    {[0, 1, 2, 3].map((idx) => (
                      <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <input
                          type="radio"
                          name="correctOption"
                          checked={form.correctOption === idx}
                          onChange={() => setForm({ ...form, correctOption: idx })}
                        />
                        <input
                          type="text"
                          className="input"
                          required
                          placeholder={`Option ${String.fromCharCode(65 + idx)}`}
                          value={form.options?.[idx] || ''}
                          onChange={(e) => {
                            const next = [...(form.options || ['', '', '', ''])];
                            next[idx] = e.target.value;
                            setForm({ ...form, options: next });
                          }}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div style={{ marginBottom: 14 }}>
                  <label style={{ display: 'block', fontSize: 12, color: 'var(--text-secondary)', marginBottom: 6 }}>
                    Accepted Answers (comma-separated, e.g. 0.5, 1/2)
                  </label>
                  <input
                    type="text"
                    className="input font-mono"
                    required
                    placeholder="e.g. 5, x=5"
                    value={acceptedText}
                    onChange={(e) => setAcceptedText(e.target.value)}
                  />
                </div>
              )}

              {/* Diagram Image Upload */}
              <div style={{ marginBottom: 14 }}>
                <label style={{ display: 'block', fontSize: 12, color: 'var(--text-secondary)', marginBottom: 6 }}>
                  Optional Diagram / Graph Image (Geometry, Triangles, Coordinate Plane)
                </label>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <input
                    type="text"
                    className="input"
                    placeholder="Paste image URL or upload from your computer..."
                    value={form.imageUrl || ''}
                    onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                  />
                  <label className="btn btn-ghost btn-sm" style={{ cursor: 'pointer', whiteSpace: 'nowrap' }}>
                    <ImageIcon size={15} /> {uploadingImg ? 'Uploading...' : 'Upload Image'}
                    <input type="file" accept="image/*" hidden onChange={handleImageFile} />
                  </label>
                  {form.imageUrl && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => setForm({ ...form, imageUrl: '' })}
                    >
                      Clear
                    </button>
                  )}
                </div>
                {form.imageUrl && (
                  <img
                    src={form.imageUrl}
                    alt="preview"
                    style={{ marginTop: 8, maxHeight: 140, borderRadius: 10, border: '1px solid var(--border-subtle)' }}
                  />
                )}
              </div>

              {/* Explanation */}
              <div style={{ marginBottom: 18 }}>
                <label style={{ display: 'block', fontSize: 12, color: 'var(--text-secondary)', marginBottom: 6 }}>
                  Solution Explanation (shown when a student misses the question)
                </label>
                <input
                  type="text"
                  className="input"
                  placeholder="e.g. Subtract 5 from both sides, then divide by 2."
                  value={form.explanation || ''}
                  onChange={(e) => setForm({ ...form, explanation: e.target.value })}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-ghost" onClick={() => setEditorOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-cyan">
                  <Save size={16} /> {editingId ? 'Save Changes' : 'Add Question'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

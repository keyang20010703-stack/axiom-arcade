import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { loadDb, saveDb, getPublicSettings, UPLOADS_DIR } from './store.js';
import { TOPICS } from './seedQuestions.js';
import {
  containsProfanity,
  sanitizeDisplayName,
  generateSafeCallsign,
} from './grader.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3050;

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use('/uploads', express.static(UPLOADS_DIR));

function requireAdmin(req, res, next) {
  const db = loadDb();
  const pin = String(req.headers['x-teacher-pin'] || '');
  if (pin !== String(db.settings.teacherPin)) {
    return res.status(401).json({ error: 'Invalid Teacher PIN.' });
  }
  next();
}

function getActiveQuestionPool(db) {
  const { activeYears, activeTopics } = db.settings;
  return db.questions.filter(
    (q) =>
      q.active &&
      activeYears.includes(Number(q.yearLevel)) &&
      activeTopics.includes(q.topic)
  );
}

function buildLeaderboard(db, game = 'overall', className = 'ALL') {
  let list = [...db.students];
  if (className && className !== 'ALL') {
    if (className.startsWith('Year ')) {
      const yr = className.replace('Year ', '');
      list = list.filter((s) => String(s.className || '').startsWith(yr));
    } else {
      list = list.filter((s) => s.className === className);
    }
  }

  const scoreOf = (s) => {
    if (game === 'citadel') return s.highScores?.citadel || 0;
    if (game === 'dungeon') return s.highScores?.dungeon || 0;
    if (game === 'hypercalc') return s.highScores?.hypercalc || 0;
    return s.overallScore || 0;
  };

  return list
    .map((s) => ({
      id: s.id,
      name: s.name,
      className: s.className,
      score: scoreOf(s),
      overallScore: s.overallScore || 0,
      highScores: s.highScores || { citadel: 0, dungeon: 0, hypercalc: 0 },
      gamesPlayed: s.gamesPlayed || 0,
      totalAnswered: s.totalAnswered || 0,
      totalCorrect: s.totalCorrect || 0,
      accuracy:
        s.totalAnswered > 0
          ? Math.round((s.totalCorrect / s.totalAnswered) * 100)
          : 0,
      bestStreak: s.bestStreak || 0,
      lastActive: s.lastActive,
    }))
    .sort((a, b) => b.score - a.score || b.accuracy - a.accuracy);
}

// ==================== PUBLIC / STUDENT ENDPOINTS ====================

app.get('/api/bootstrap', (req, res) => {
  const db = loadDb();
  const activePool = getActiveQuestionPool(db);
  const topCitadel = buildLeaderboard(db, 'citadel')[0] || null;
  const topDungeon = buildLeaderboard(db, 'dungeon')[0] || null;
  const topHypercalc = buildLeaderboard(db, 'hypercalc')[0] || null;

  res.json({
    settings: getPublicSettings(db),
    allTopics: TOPICS,
    activeQuestionCount: activePool.length,
    totalQuestionCount: db.questions.length,
    topScores: {
      citadel: topCitadel ? { name: topCitadel.name, score: topCitadel.score } : null,
      dungeon: topDungeon ? { name: topDungeon.name, score: topDungeon.score } : null,
      hypercalc: topHypercalc ? { name: topHypercalc.name, score: topHypercalc.score } : null,
    },
  });
});

app.post('/api/students/signin', (req, res) => {
  const db = loadDb();
  let { name, className, forceRandom } = req.body || {};

  className = String(className || '7A').trim().slice(0, 12) || '7A';

  if (!db.settings.allowCustomNames || forceRandom) {
    name = generateSafeCallsign();
  } else {
    name = sanitizeDisplayName(name);
    if (name.length < 2) {
      return res.status(400).json({ error: 'Display name must be at least 2 characters.' });
    }
    if (db.settings.profanityFilter && containsProfanity(name)) {
      return res.status(400).json({
        error: 'That name is not allowed. Please choose a school-appropriate name or use Random Callsign.',
      });
    }
  }

  let student = db.students.find(
    (s) => s.name.toLowerCase() === name.toLowerCase() && s.className === className
  );

  if (!student) {
    student = {
      id: `stu-${crypto.randomUUID().slice(0, 8)}`,
      name,
      className,
      overallScore: 0,
      highScores: { citadel: 0, dungeon: 0, hypercalc: 0 },
      gamesPlayed: 0,
      totalAnswered: 0,
      totalCorrect: 0,
      bestStreak: 0,
      lastActive: new Date().toISOString(),
    };
    db.students.push(student);
  } else {
    student.lastActive = new Date().toISOString();
  }

  saveDb(db);
  res.json({ student });
});

app.get('/api/students/:id', (req, res) => {
  const db = loadDb();
  const student = db.students.find((s) => s.id === req.params.id);
  if (!student) return res.status(404).json({ error: 'Student not found.' });
  res.json({ student });
});

app.get('/api/questions/play', (req, res) => {
  const db = loadDb();
  let pool = getActiveQuestionPool(db);
  // Fallback: if teacher deselected everything accidentally, use all active questions
  if (pool.length === 0) {
    pool = db.questions.filter((q) => q.active);
  }
  if (pool.length === 0) {
    pool = db.questions;
  }
  res.json({
    questions: pool,
    settings: getPublicSettings(db),
  });
});

app.post('/api/runs/submit', (req, res) => {
  const db = loadDb();
  const {
    studentId,
    game,
    score = 0,
    answered = 0,
    correct = 0,
    maxStreak = 0,
    questionResults = [], // [{ questionId, isCorrect }]
    meta = {},
  } = req.body || {};

  if (!['citadel', 'dungeon', 'hypercalc'].includes(game)) {
    return res.status(400).json({ error: 'Invalid game identifier.' });
  }

  const student = db.students.find((s) => s.id === studentId);
  if (!student) {
    return res.status(404).json({ error: 'Student profile not found.' });
  }

  const cleanScore = Math.max(0, Math.round(Number(score) || 0));
  const cleanAnswered = Math.max(0, Math.round(Number(answered) || 0));
  const cleanCorrect = Math.max(0, Math.min(cleanAnswered, Math.round(Number(correct) || 0)));
  const cleanStreak = Math.max(0, Math.round(Number(maxStreak) || 0));

  if (!student.highScores) {
    student.highScores = { citadel: 0, dungeon: 0, hypercalc: 0 };
  }
  const isNewPersonalBest = cleanScore > (student.highScores[game] || 0);
  if (isNewPersonalBest) {
    student.highScores[game] = cleanScore;
  }
  // Overall score = sum of best scores across all 3 games (encourages playing all games!)
  student.overallScore =
    (student.highScores.citadel || 0) +
    (student.highScores.dungeon || 0) +
    (student.highScores.hypercalc || 0);

  student.gamesPlayed = (student.gamesPlayed || 0) + 1;
  student.totalAnswered = (student.totalAnswered || 0) + cleanAnswered;
  student.totalCorrect = (student.totalCorrect || 0) + cleanCorrect;
  student.bestStreak = Math.max(student.bestStreak || 0, cleanStreak);
  student.lastActive = new Date().toISOString();

  // Update per-question analytics
  if (Array.isArray(questionResults)) {
    for (const r of questionResults) {
      const q = db.questions.find((item) => item.id === r.questionId);
      if (q) {
        q.attempts = (q.attempts || 0) + 1;
        if (r.isCorrect) q.correctCount = (q.correctCount || 0) + 1;
      }
    }
  }

  const runRecord = {
    id: `run-${crypto.randomUUID().slice(0, 8)}`,
    studentId: student.id,
    studentName: student.name,
    className: student.className,
    game,
    score: cleanScore,
    answered: cleanAnswered,
    correct: cleanCorrect,
    maxStreak: cleanStreak,
    meta,
    timestamp: new Date().toISOString(),
  };

  db.runs.unshift(runRecord);
  if (db.runs.length > 500) db.runs = db.runs.slice(0, 500);

  saveDb(db);

  const board = buildLeaderboard(db, game);
  const rank = board.findIndex((s) => s.id === student.id) + 1;

  res.json({
    student,
    isNewPersonalBest,
    rank,
    totalPlayers: board.length,
  });
});

app.get('/api/leaderboard', (req, res) => {
  const db = loadDb();
  const game = String(req.query.game || 'overall');
  const className = String(req.query.className || 'ALL');
  const entries = buildLeaderboard(db, game, className);
  const classes = Array.from(new Set(db.students.map((s) => s.className).filter(Boolean))).sort();
  res.json({ entries, classes });
});

// ==================== TEACHER ADMIN ENDPOINTS ====================

app.post('/api/admin/verify', (req, res) => {
  const db = loadDb();
  const pin = String(req.body?.pin || '');
  if (pin !== String(db.settings.teacherPin)) {
    return res.status(401).json({ error: 'Incorrect Teacher PIN.' });
  }
  res.json({ ok: true });
});

app.get('/api/admin/overview', requireAdmin, (req, res) => {
  const db = loadDb();
  const totalAnswered = db.students.reduce((sum, s) => sum + (s.totalAnswered || 0), 0);
  const totalCorrect = db.students.reduce((sum, s) => sum + (s.totalCorrect || 0), 0);
  const overallAccuracy = totalAnswered > 0 ? Math.round((totalCorrect / totalAnswered) * 100) : 0;

  const gameCounts = { citadel: 0, dungeon: 0, hypercalc: 0 };
  for (const r of db.runs) {
    if (gameCounts[r.game] !== undefined) gameCounts[r.game]++;
  }

  const hardestQuestions = db.questions
    .filter((q) => (q.attempts || 0) > 0)
    .map((q) => ({
      id: q.id,
      prompt: q.prompt,
      yearLevel: q.yearLevel,
      topic: q.topic,
      difficulty: q.difficulty,
      attempts: q.attempts,
      correctCount: q.correctCount,
      accuracy: Math.round((q.correctCount / q.attempts) * 100),
    }))
    .sort((a, b) => a.accuracy - b.accuracy || b.attempts - a.attempts)
    .slice(0, 12);

  res.json({
    settings: db.settings,
    allTopics: TOPICS,
    questions: db.questions,
    students: buildLeaderboard(db, 'overall', 'ALL'),
    recentRuns: db.runs.slice(0, 30),
    analytics: {
      totalStudents: db.students.length,
      totalRuns: db.runs.length,
      totalAnswered,
      overallAccuracy,
      gameCounts,
      hardestQuestions,
    },
  });
});

app.put('/api/admin/settings', requireAdmin, (req, res) => {
  const db = loadDb();
  const patch = req.body || {};
  const allowedKeys = [
    'platformName',
    'teacherPin',
    'gameMode',
    'lockedGame',
    'classroomPace',
    'activeYears',
    'activeTopics',
    'allowCustomNames',
    'profanityFilter',
    'hypercalcQuestionsPerWave',
    'citadelQuestionsPerPrep',
  ];

  for (const key of allowedKeys) {
    if (patch[key] !== undefined) {
      if (key === 'teacherPin') {
        const cleanPin = String(patch[key]).trim();
        if (cleanPin.length >= 3) db.settings.teacherPin = cleanPin;
      } else {
        db.settings[key] = patch[key];
      }
    }
  }
  saveDb(db);
  res.json({ settings: db.settings });
});

app.post('/api/admin/questions', requireAdmin, (req, res) => {
  const db = loadDb();
  const body = req.body || {};
  if (!body.prompt || !String(body.prompt).trim()) {
    return res.status(400).json({ error: 'Question prompt is required.' });
  }

  const type = body.type === 'typed' ? 'typed' : 'mcq';
  const options =
    type === 'mcq'
      ? (Array.isArray(body.options) ? body.options : ['', '', '', '']).map((o) => String(o || '').trim())
      : [];

  const acceptedAnswers = Array.isArray(body.acceptedAnswers)
    ? body.acceptedAnswers.map((a) => String(a || '').trim()).filter(Boolean)
    : String(body.acceptedAnswers || '')
        .split(',')
        .map((a) => a.trim())
        .filter(Boolean);

  const newQuestion = {
    id: `q-${crypto.randomUUID().slice(0, 8)}`,
    yearLevel: Number(body.yearLevel) || 7,
    topic: String(body.topic || TOPICS[0]),
    difficulty: ['easy', 'medium', 'hard'].includes(body.difficulty) ? body.difficulty : 'medium',
    type,
    prompt: String(body.prompt).trim(),
    options,
    correctOption: type === 'mcq' ? Math.max(0, Math.min(3, Number(body.correctOption) || 0)) : 0,
    acceptedAnswers:
      acceptedAnswers.length > 0
        ? acceptedAnswers
        : type === 'mcq' && options[Number(body.correctOption) || 0]
          ? [options[Number(body.correctOption) || 0]]
          : [],
    explanation: String(body.explanation || '').trim(),
    imageUrl: String(body.imageUrl || '').trim(),
    active: body.active !== false,
    attempts: 0,
    correctCount: 0,
    createdAt: new Date().toISOString(),
  };

  db.questions.unshift(newQuestion);
  saveDb(db);
  res.status(201).json({ question: newQuestion });
});

app.put('/api/admin/questions/:id', requireAdmin, (req, res) => {
  const db = loadDb();
  const idx = db.questions.findIndex((q) => q.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Question not found.' });

  const existing = db.questions[idx];
  const body = req.body || {};

  const updated = {
    ...existing,
    yearLevel: body.yearLevel !== undefined ? Number(body.yearLevel) : existing.yearLevel,
    topic: body.topic !== undefined ? String(body.topic) : existing.topic,
    difficulty: body.difficulty !== undefined ? body.difficulty : existing.difficulty,
    type: body.type !== undefined ? (body.type === 'typed' ? 'typed' : 'mcq') : existing.type,
    prompt: body.prompt !== undefined ? String(body.prompt).trim() : existing.prompt,
    options: body.options !== undefined ? body.options : existing.options,
    correctOption:
      body.correctOption !== undefined ? Number(body.correctOption) : existing.correctOption,
    acceptedAnswers:
      body.acceptedAnswers !== undefined
        ? Array.isArray(body.acceptedAnswers)
          ? body.acceptedAnswers.filter(Boolean)
          : String(body.acceptedAnswers)
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
        : existing.acceptedAnswers,
    explanation: body.explanation !== undefined ? String(body.explanation).trim() : existing.explanation,
    imageUrl: body.imageUrl !== undefined ? String(body.imageUrl).trim() : existing.imageUrl,
    active: body.active !== undefined ? Boolean(body.active) : existing.active,
  };

  db.questions[idx] = updated;
  saveDb(db);
  res.json({ question: updated });
});

app.delete('/api/admin/questions/:id', requireAdmin, (req, res) => {
  const db = loadDb();
  const before = db.questions.length;
  db.questions = db.questions.filter((q) => q.id !== req.params.id);
  if (db.questions.length === before) {
    return res.status(404).json({ error: 'Question not found.' });
  }
  saveDb(db);
  res.json({ ok: true });
});

app.post('/api/admin/questions/import', requireAdmin, (req, res) => {
  const db = loadDb();
  const { items } = req.body || {};
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'No valid questions provided for import.' });
  }

  let added = 0;
  for (const item of items) {
    if (!item.prompt || !String(item.prompt).trim()) continue;
    const type = String(item.type || 'mcq').toLowerCase() === 'typed' ? 'typed' : 'mcq';
    const options =
      type === 'mcq'
        ? [item.optionA, item.optionB, item.optionC, item.optionD].map((o) => String(o || '').trim())
        : [];
    const correctIndex = Math.max(0, Math.min(3, Number(item.correctOption) || 0));
    const accepted = String(item.acceptedAnswers || '')
      .split('|')
      .map((s) => s.trim())
      .filter(Boolean);

    db.questions.unshift({
      id: `q-${crypto.randomUUID().slice(0, 8)}`,
      yearLevel: [7, 8, 9].includes(Number(item.yearLevel)) ? Number(item.yearLevel) : 8,
      topic: TOPICS.includes(item.topic) ? item.topic : TOPICS[0],
      difficulty: ['easy', 'medium', 'hard'].includes(String(item.difficulty || '').toLowerCase())
        ? String(item.difficulty).toLowerCase()
        : 'medium',
      type,
      prompt: String(item.prompt).trim(),
      options,
      correctOption: correctIndex,
      acceptedAnswers: accepted.length > 0 ? accepted : type === 'mcq' ? [options[correctIndex]] : [],
      explanation: String(item.explanation || '').trim(),
      imageUrl: String(item.imageUrl || '').trim(),
      active: true,
      attempts: 0,
      correctCount: 0,
      createdAt: new Date().toISOString(),
    });
    added++;
  }

  saveDb(db);
  res.json({ added });
});

app.post('/api/admin/uploads', requireAdmin, (req, res) => {
  const { dataUrl, filename = 'diagram.png' } = req.body || {};
  if (!dataUrl || typeof dataUrl !== 'string') {
    return res.status(400).json({ error: 'Image data is required.' });
  }
  const match = dataUrl.match(/^data:(image\/(?:png|jpeg|jpg|webp|gif|svg\+xml));base64,(.+)$/);
  if (!match) {
    return res.status(400).json({ error: 'Unsupported image format. Please use PNG, JPG, WebP, or SVG.' });
  }
  const mime = match[1];
  const extMap = {
    'image/png': '.png',
    'image/jpeg': '.jpg',
    'image/jpg': '.jpg',
    'image/webp': '.webp',
    'image/gif': '.gif',
    'image/svg+xml': '.svg',
  };
  const ext = extMap[mime] || path.extname(filename) || '.png';
  const safeName = `img-${Date.now()}-${crypto.randomUUID().slice(0, 6)}${ext}`;
  const filePath = path.join(UPLOADS_DIR, safeName);

  fs.writeFileSync(filePath, Buffer.from(match[2], 'base64'));
  res.json({ url: `/uploads/${safeName}` });
});

app.put('/api/admin/students/:id', requireAdmin, (req, res) => {
  const db = loadDb();
  const student = db.students.find((s) => s.id === req.params.id);
  if (!student) return res.status(404).json({ error: 'Student not found.' });

  const { name, className, resetScores } = req.body || {};
  if (name !== undefined) {
    const clean = sanitizeDisplayName(name);
    if (clean.length < 2) return res.status(400).json({ error: 'Name too short.' });
    student.name = clean;
  }
  if (className !== undefined) {
    student.className = String(className).trim().slice(0, 12) || student.className;
  }
  if (resetScores) {
    student.overallScore = 0;
    student.highScores = { citadel: 0, dungeon: 0, hypercalc: 0 };
    student.gamesPlayed = 0;
    student.totalAnswered = 0;
    student.totalCorrect = 0;
    student.bestStreak = 0;
  }

  saveDb(db);
  res.json({ student });
});

app.delete('/api/admin/students/:id', requireAdmin, (req, res) => {
  const db = loadDb();
  db.students = db.students.filter((s) => s.id !== req.params.id);
  saveDb(db);
  res.json({ ok: true });
});

app.post('/api/admin/leaderboard/reset', requireAdmin, (req, res) => {
  const db = loadDb();
  const { resetQuestionStats = false } = req.body || {};
  for (const s of db.students) {
    s.overallScore = 0;
    s.highScores = { citadel: 0, dungeon: 0, hypercalc: 0 };
    s.gamesPlayed = 0;
    s.totalAnswered = 0;
    s.totalCorrect = 0;
    s.bestStreak = 0;
  }
  db.runs = [];
  if (resetQuestionStats) {
    for (const q of db.questions) {
      q.attempts = 0;
      q.correctCount = 0;
    }
  }
  saveDb(db);
  res.json({ ok: true });
});

// Serve built production frontend if available
const clientDist = path.join(__dirname, '..', 'client', 'dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.use((req, res, next) => {
    if (req.method === 'GET' && !req.path.startsWith('/api') && !req.path.startsWith('/uploads')) {
      return res.sendFile(path.join(clientDist, 'index.html'));
    }
    next();
  });
}

// Initialize DB at startup
loadDb();

app.listen(PORT, '0.0.0.0', () => {
  console.log(`AXIOM ARCADE API running at http://localhost:${PORT}`);
});

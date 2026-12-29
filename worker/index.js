// AXIOM ARCADE Cloudflare Worker (Production Full-Stack API + Static Assets + D1 SQLite)
// Shares seedQuestions.js and grader.js with the local Express server so there is one source of truth.

import { createSeedQuestions, TOPICS } from '../server/seedQuestions.js';
import {
  containsProfanity,
  sanitizeDisplayName,
  generateSafeCallsign,
} from '../server/grader.js';

const DEFAULT_SETTINGS = {
  platformName: 'AXIOM ARCADE',
  teacherPin: '2026',
  gameMode: 'free',
  lockedGame: 'citadel',
  classroomPace: 'standard',
  activeYears: [7, 8, 9],
  activeTopics: [...TOPICS],
  allowCustomNames: true,
  profanityFilter: true,
  hypercalcQuestionsPerWave: 3,
  citadelQuestionsPerPrep: 4,
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, x-teacher-pin',
    },
  });
}

function rowToQuestion(r) {
  return {
    id: r.id,
    yearLevel: Number(r.year_level),
    topic: r.topic,
    difficulty: r.difficulty,
    type: r.type,
    prompt: r.prompt,
    options: JSON.parse(r.options_json || '[]'),
    correctOption: Number(r.correct_option || 0),
    acceptedAnswers: JSON.parse(r.accepted_answers_json || '[]'),
    explanation: r.explanation || '',
    imageUrl: r.image_url || '',
    active: Boolean(r.active),
    attempts: Number(r.attempts || 0),
    correctCount: Number(r.correct_count || 0),
    createdAt: r.created_at,
  };
}

function rowToStudent(r) {
  return {
    id: r.id,
    name: r.name,
    className: r.class_name,
    overallScore: Number(r.overall_score || 0),
    highScores: {
      citadel: Number(r.citadel_score || 0),
      dungeon: Number(r.dungeon_score || 0),
      hypercalc: Number(r.hypercalc_score || 0),
    },
    gamesPlayed: Number(r.games_played || 0),
    totalAnswered: Number(r.total_answered || 0),
    totalCorrect: Number(r.total_correct || 0),
    bestStreak: Number(r.best_streak || 0),
    lastActive: r.last_active,
  };
}

let seededInIsolate = false;

async function ensureSeeded(db) {
  if (seededInIsolate) return;

  const existingSettings = await db
    .prepare('SELECT value FROM kv_state WHERE key = ?')
    .bind('settings')
    .first();

  if (!existingSettings) {
    const now = new Date().toISOString();
    await db
      .prepare('INSERT OR IGNORE INTO kv_state (key, value, updated_at) VALUES (?, ?, ?)')
      .bind('settings', JSON.stringify(DEFAULT_SETTINGS), now)
      .run();
  }

  const qCountRow = await db.prepare('SELECT COUNT(*) as cnt FROM questions').first();
  if (!qCountRow || Number(qCountRow.cnt) === 0) {
    const seeds = createSeedQuestions();
    const stmts = seeds.map((q) =>
      db
        .prepare(
          `INSERT OR IGNORE INTO questions
           (id, year_level, topic, difficulty, type, prompt, options_json, correct_option, accepted_answers_json, explanation, image_url, active, attempts, correct_count, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(
          q.id,
          q.yearLevel,
          q.topic,
          q.difficulty,
          q.type,
          q.prompt,
          JSON.stringify(q.options || []),
          q.correctOption || 0,
          JSON.stringify(q.acceptedAnswers || []),
          q.explanation || '',
          q.imageUrl || '',
          q.active ? 1 : 0,
          0,
          0,
          q.createdAt
        )
    );
    await db.batch(stmts);
  }

  const sCountRow = await db.prepare('SELECT COUNT(*) as cnt FROM students').first();
  if (!sCountRow || Number(sCountRow.cnt) === 0) {
    const now = Date.now();
    const demos = [
      ['stu-demo-1', 'VectorNova', '8A', 4280, 1620, 1410, 1250, 6, 48, 43, 11, new Date(now - 3600_000).toISOString()],
      ['stu-demo-2', 'PrimeEuler', '9B', 3890, 1350, 1580, 960, 5, 41, 36, 9, new Date(now - 7200_000).toISOString()],
      ['stu-demo-3', 'CyberGauss', '7A', 3140, 1190, 980, 970, 4, 34, 28, 7, new Date(now - 10800_000).toISOString()],
    ];
    await db.batch(
      demos.map((d) =>
        db
          .prepare(
            `INSERT OR IGNORE INTO students
             (id, name, class_name, overall_score, citadel_score, dungeon_score, hypercalc_score, games_played, total_answered, total_correct, best_streak, last_active)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .bind(...d)
      )
    );
  }

  seededInIsolate = true;
}

async function getSettings(db) {
  const row = await db.prepare('SELECT value FROM kv_state WHERE key = ?').bind('settings').first();
  if (!row) return { ...DEFAULT_SETTINGS };
  try {
    return { ...DEFAULT_SETTINGS, ...JSON.parse(row.value) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

async function saveSettings(db, settings) {
  await db
    .prepare('INSERT OR REPLACE INTO kv_state (key, value, updated_at) VALUES (?, ?, ?)')
    .bind('settings', JSON.stringify(settings), new Date().toISOString())
    .run();
}

function toPublicSettings(settings) {
  const { teacherPin, ...pub } = settings;
  return pub;
}

function filterActivePool(questions, settings) {
  return questions.filter(
    (q) =>
      q.active &&
      settings.activeYears.includes(Number(q.yearLevel)) &&
      settings.activeTopics.includes(q.topic)
  );
}

function buildLeaderboard(students, game = 'overall', className = 'ALL') {
  let list = [...students];
  if (className && className !== 'ALL') {
    if (className.startsWith('Year ')) {
      const yr = className.replace('Year ', '');
      list = list.filter((s) => String(s.className || '').startsWith(yr));
    } else {
      list = list.filter((s) => s.className === className);
    }
  }

  const scoreOf = (s) => {
    if (game === 'citadel') return s.highScores.citadel;
    if (game === 'dungeon') return s.highScores.dungeon;
    if (game === 'hypercalc') return s.highScores.hypercalc;
    return s.overallScore;
  };

  return list
    .map((s) => ({
      ...s,
      score: scoreOf(s),
      accuracy: s.totalAnswered > 0 ? Math.round((s.totalCorrect / s.totalAnswered) * 100) : 0,
    }))
    .sort((a, b) => b.score - a.score || b.accuracy - a.accuracy);
}

async function checkAdmin(req, db) {
  const settings = await getSettings(db);
  const pin = String(req.headers.get('x-teacher-pin') || '');
  return pin === String(settings.teacherPin);
}

function base64ToUint8Array(base64) {
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const pathname = url.pathname;
    const method = request.method;

    if (method === 'OPTIONS') {
      return json({ ok: true });
    }

    const db = env.DB;

    // Serve uploaded images from D1
    if (method === 'GET' && pathname.startsWith('/uploads/')) {
      const id = pathname.replace('/uploads/', '');
      const row = await db.prepare('SELECT mime, data_base64 FROM uploads WHERE id = ?').bind(id).first();
      if (!row) return new Response('Image not found', { status: 404 });
      return new Response(base64ToUint8Array(row.data_base64), {
        headers: {
          'Content-Type': row.mime,
          'Cache-Control': 'public, max-age=31536000, immutable',
        },
      });
    }

    // API Routes
    if (pathname.startsWith('/api/')) {
      try {
        await ensureSeeded(db);

        // GET /api/bootstrap
        if (method === 'GET' && pathname === '/api/bootstrap') {
          const settings = await getSettings(db);
          const { results: qRows } = await db.prepare('SELECT * FROM questions').all();
          const { results: sRows } = await db.prepare('SELECT * FROM students').all();
          const questions = qRows.map(rowToQuestion);
          const students = sRows.map(rowToStudent);
          const activePool = filterActivePool(questions, settings);

          const topCitadel = buildLeaderboard(students, 'citadel')[0] || null;
          const topDungeon = buildLeaderboard(students, 'dungeon')[0] || null;
          const topHypercalc = buildLeaderboard(students, 'hypercalc')[0] || null;

          return json({
            settings: toPublicSettings(settings),
            allTopics: TOPICS,
            activeQuestionCount: activePool.length,
            totalQuestionCount: questions.length,
            topScores: {
              citadel: topCitadel ? { name: topCitadel.name, score: topCitadel.score } : null,
              dungeon: topDungeon ? { name: topDungeon.name, score: topDungeon.score } : null,
              hypercalc: topHypercalc ? { name: topHypercalc.name, score: topHypercalc.score } : null,
            },
          });
        }

        // POST /api/students/signin
        if (method === 'POST' && pathname === '/api/students/signin') {
          const settings = await getSettings(db);
          const body = await request.json().catch(() => ({}));
          let { name, className, forceRandom } = body;
          className = String(className || '7A').trim().slice(0, 12) || '7A';

          if (!settings.allowCustomNames || forceRandom) {
            name = generateSafeCallsign();
          } else {
            name = sanitizeDisplayName(name);
            if (name.length < 2) {
              return json({ error: 'Display name must be at least 2 characters.' }, 400);
            }
            if (settings.profanityFilter && containsProfanity(name)) {
              return json(
                {
                  error:
                    'That name is not allowed. Please choose a school-appropriate name or use Random Callsign.',
                },
                400
              );
            }
          }

          const existing = await db
            .prepare('SELECT * FROM students WHERE lower(name) = lower(?) AND class_name = ?')
            .bind(name, className)
            .first();

          const now = new Date().toISOString();
          if (existing) {
            await db.prepare('UPDATE students SET last_active = ? WHERE id = ?').bind(now, existing.id).run();
            const student = rowToStudent({ ...existing, last_active: now });
            return json({ student });
          }

          const newId = `stu-${crypto.randomUUID().slice(0, 8)}`;
          await db
            .prepare(
              `INSERT INTO students
               (id, name, class_name, overall_score, citadel_score, dungeon_score, hypercalc_score, games_played, total_answered, total_correct, best_streak, last_active)
               VALUES (?, ?, ?, 0, 0, 0, 0, 0, 0, 0, 0, ?)`
            )
            .bind(newId, name, className, now)
            .run();

          const created = await db.prepare('SELECT * FROM students WHERE id = ?').bind(newId).first();
          return json({ student: rowToStudent(created) });
        }

        // GET /api/students/:id
        if (method === 'GET' && pathname.startsWith('/api/students/')) {
          const id = pathname.replace('/api/students/', '');
          const row = await db.prepare('SELECT * FROM students WHERE id = ?').bind(id).first();
          if (!row) return json({ error: 'Student not found.' }, 404);
          return json({ student: rowToStudent(row) });
        }

        // GET /api/questions/play
        if (method === 'GET' && pathname === '/api/questions/play') {
          const settings = await getSettings(db);
          const { results: qRows } = await db.prepare('SELECT * FROM questions').all();
          const allQ = qRows.map(rowToQuestion);
          let pool = filterActivePool(allQ, settings);
          if (pool.length === 0) pool = allQ.filter((q) => q.active);
          if (pool.length === 0) pool = allQ;
          return json({ questions: pool, settings: toPublicSettings(settings) });
        }

        // POST /api/runs/submit
        if (method === 'POST' && pathname === '/api/runs/submit') {
          const body = await request.json().catch(() => ({}));
          const {
            studentId,
            game,
            score = 0,
            answered = 0,
            correct = 0,
            maxStreak = 0,
            questionResults = [],
            meta = {},
          } = body;

          if (!['citadel', 'dungeon', 'hypercalc'].includes(game)) {
            return json({ error: 'Invalid game identifier.' }, 400);
          }

          const sRow = await db.prepare('SELECT * FROM students WHERE id = ?').bind(studentId).first();
          if (!sRow) return json({ error: 'Student profile not found.' }, 404);

          const stu = rowToStudent(sRow);
          const cleanScore = Math.max(0, Math.round(Number(score) || 0));
          const cleanAnswered = Math.max(0, Math.round(Number(answered) || 0));
          const cleanCorrect = Math.max(0, Math.min(cleanAnswered, Math.round(Number(correct) || 0)));
          const cleanStreak = Math.max(0, Math.round(Number(maxStreak) || 0));

          const prevBest = stu.highScores[game] || 0;
          const isNewPersonalBest = cleanScore > prevBest;
          if (isNewPersonalBest) stu.highScores[game] = cleanScore;

          const overallScore =
            stu.highScores.citadel + stu.highScores.dungeon + stu.highScores.hypercalc;
          const now = new Date().toISOString();

          const stmts = [
            db
              .prepare(
                `UPDATE students
                 SET overall_score = ?, citadel_score = ?, dungeon_score = ?, hypercalc_score = ?,
                     games_played = games_played + 1, total_answered = total_answered + ?,
                     total_correct = total_correct + ?, best_streak = MAX(best_streak, ?), last_active = ?
                 WHERE id = ?`
              )
              .bind(
                overallScore,
                stu.highScores.citadel,
                stu.highScores.dungeon,
                stu.highScores.hypercalc,
                cleanAnswered,
                cleanCorrect,
                cleanStreak,
                now,
                studentId
              ),
            db
              .prepare(
                `INSERT INTO runs (id, student_id, student_name, class_name, game, score, answered, correct, max_streak, meta_json, timestamp)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
              )
              .bind(
                `run-${crypto.randomUUID().slice(0, 8)}`,
                stu.id,
                stu.name,
                stu.className,
                game,
                cleanScore,
                cleanAnswered,
                cleanCorrect,
                cleanStreak,
                JSON.stringify(meta || {}),
                now
              ),
          ];

          if (Array.isArray(questionResults)) {
            for (const qr of questionResults) {
              if (!qr?.questionId) continue;
              stmts.push(
                db
                  .prepare(
                    `UPDATE questions
                     SET attempts = attempts + 1, correct_count = correct_count + ?
                     WHERE id = ?`
                  )
                  .bind(qr.isCorrect ? 1 : 0, qr.questionId)
              );
            }
          }

          await db.batch(stmts);

          const updatedRow = await db.prepare('SELECT * FROM students WHERE id = ?').bind(studentId).first();
          const { results: allSRows } = await db.prepare('SELECT * FROM students').all();
          const board = buildLeaderboard(allSRows.map(rowToStudent), game);
          const rank = board.findIndex((x) => x.id === studentId) + 1;

          return json({
            student: rowToStudent(updatedRow),
            isNewPersonalBest,
            rank,
            totalPlayers: board.length,
          });
        }

        // GET /api/leaderboard
        if (method === 'GET' && pathname === '/api/leaderboard') {
          const game = url.searchParams.get('game') || 'overall';
          const className = url.searchParams.get('className') || 'ALL';
          const { results: sRows } = await db.prepare('SELECT * FROM students').all();
          const students = sRows.map(rowToStudent);
          const entries = buildLeaderboard(students, game, className);
          const classes = Array.from(new Set(students.map((s) => s.className).filter(Boolean))).sort();
          return json({ entries, classes });
        }

        // ==================== TEACHER ADMIN ROUTES ====================

        if (method === 'POST' && pathname === '/api/admin/verify') {
          const settings = await getSettings(db);
          const body = await request.json().catch(() => ({}));
          if (String(body.pin || '') !== String(settings.teacherPin)) {
            return json({ error: 'Incorrect Teacher PIN.' }, 401);
          }
          return json({ ok: true });
        }

        if (pathname.startsWith('/api/admin/')) {
          const authed = await checkAdmin(request, db);
          if (!authed) return json({ error: 'Invalid Teacher PIN.' }, 401);

          // GET /api/admin/overview
          if (method === 'GET' && pathname === '/api/admin/overview') {
            const settings = await getSettings(db);
            const { results: qRows } = await db
              .prepare('SELECT * FROM questions ORDER BY created_at DESC')
              .all();
            const { results: sRows } = await db.prepare('SELECT * FROM students').all();
            const { results: rRows } = await db
              .prepare('SELECT * FROM runs ORDER BY timestamp DESC LIMIT 30')
              .all();

            const questions = qRows.map(rowToQuestion);
            const students = sRows.map(rowToStudent);

            const totalAnswered = students.reduce((sum, s) => sum + s.totalAnswered, 0);
            const totalCorrect = students.reduce((sum, s) => sum + s.totalCorrect, 0);
            const overallAccuracy =
              totalAnswered > 0 ? Math.round((totalCorrect / totalAnswered) * 100) : 0;

            const countRow = await db.prepare('SELECT COUNT(*) as cnt FROM runs').first();
            const totalRuns = Number(countRow?.cnt || 0);

            const gameCounts = { citadel: 0, dungeon: 0, hypercalc: 0 };
            const recentRuns = rRows.map((r) => {
              if (gameCounts[r.game] !== undefined) gameCounts[r.game]++;
              return {
                id: r.id,
                studentName: r.student_name,
                className: r.class_name,
                game: r.game,
                score: Number(r.score),
                answered: Number(r.answered),
                correct: Number(r.correct),
                maxStreak: Number(r.max_streak),
                timestamp: r.timestamp,
              };
            });

            const hardestQuestions = questions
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

            return json({
              settings,
              allTopics: TOPICS,
              questions,
              students: buildLeaderboard(students, 'overall', 'ALL'),
              recentRuns,
              analytics: {
                totalStudents: students.length,
                totalRuns,
                totalAnswered,
                overallAccuracy,
                gameCounts,
                hardestQuestions,
              },
            });
          }

          // PUT /api/admin/settings
          if (method === 'PUT' && pathname === '/api/admin/settings') {
            const settings = await getSettings(db);
            const patch = await request.json().catch(() => ({}));
            const allowedKeys = Object.keys(DEFAULT_SETTINGS);
            for (const key of allowedKeys) {
              if (patch[key] !== undefined) {
                if (key === 'teacherPin') {
                  const cleanPin = String(patch[key]).trim();
                  if (cleanPin.length >= 3) settings.teacherPin = cleanPin;
                } else {
                  settings[key] = patch[key];
                }
              }
            }
            await saveSettings(db, settings);
            return json({ settings });
          }

          // POST /api/admin/questions
          if (method === 'POST' && pathname === '/api/admin/questions') {
            const body = await request.json().catch(() => ({}));
            if (!body.prompt || !String(body.prompt).trim()) {
              return json({ error: 'Question prompt is required.' }, 400);
            }
            const type = body.type === 'typed' ? 'typed' : 'mcq';
            const options =
              type === 'mcq'
                ? (Array.isArray(body.options) ? body.options : ['', '', '', '']).map((o) =>
                    String(o || '').trim()
                  )
                : [];
            const correctOption =
              type === 'mcq' ? Math.max(0, Math.min(3, Number(body.correctOption) || 0)) : 0;
            const accepted = Array.isArray(body.acceptedAnswers)
              ? body.acceptedAnswers.map((a) => String(a || '').trim()).filter(Boolean)
              : String(body.acceptedAnswers || '')
                  .split(',')
                  .map((a) => a.trim())
                  .filter(Boolean);
            const finalAccepted =
              accepted.length > 0 ? accepted : type === 'mcq' && options[correctOption] ? [options[correctOption]] : [];

            const q = {
              id: `q-${crypto.randomUUID().slice(0, 8)}`,
              yearLevel: Number(body.yearLevel) || 7,
              topic: String(body.topic || TOPICS[0]),
              difficulty: ['easy', 'medium', 'hard'].includes(body.difficulty)
                ? body.difficulty
                : 'medium',
              type,
              prompt: String(body.prompt).trim(),
              options,
              correctOption,
              acceptedAnswers: finalAccepted,
              explanation: String(body.explanation || '').trim(),
              imageUrl: String(body.imageUrl || '').trim(),
              active: body.active !== false,
              attempts: 0,
              correctCount: 0,
              createdAt: new Date().toISOString(),
            };

            await db
              .prepare(
                `INSERT INTO questions
                 (id, year_level, topic, difficulty, type, prompt, options_json, correct_option, accepted_answers_json, explanation, image_url, active, attempts, correct_count, created_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?)`
              )
              .bind(
                q.id,
                q.yearLevel,
                q.topic,
                q.difficulty,
                q.type,
                q.prompt,
                JSON.stringify(q.options),
                q.correctOption,
                JSON.stringify(q.acceptedAnswers),
                q.explanation,
                q.imageUrl,
                q.active ? 1 : 0,
                q.createdAt
              )
              .run();

            return json({ question: q }, 201);
          }

          // POST /api/admin/questions/import
          if (method === 'POST' && pathname === '/api/admin/questions/import') {
            const body = await request.json().catch(() => ({}));
            const items = body.items;
            if (!Array.isArray(items) || items.length === 0) {
              return json({ error: 'No valid questions provided for import.' }, 400);
            }

            const stmts = [];
            const now = new Date().toISOString();
            for (const item of items) {
              if (!item.prompt || !String(item.prompt).trim()) continue;
              const type = String(item.type || 'mcq').toLowerCase() === 'typed' ? 'typed' : 'mcq';
              const options =
                type === 'mcq'
                  ? [item.optionA, item.optionB, item.optionC, item.optionD].map((o) =>
                      String(o || '').trim()
                    )
                  : [];
              const correctIndex = Math.max(0, Math.min(3, Number(item.correctOption) || 0));
              const accepted = String(item.acceptedAnswers || '')
                .split('|')
                .map((s) => s.trim())
                .filter(Boolean);
              const finalAccepted = accepted.length > 0 ? accepted : type === 'mcq' ? [options[correctIndex]] : [];

              stmts.push(
                db
                  .prepare(
                    `INSERT INTO questions
                     (id, year_level, topic, difficulty, type, prompt, options_json, correct_option, accepted_answers_json, explanation, image_url, active, attempts, correct_count, created_at)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 0, 0, ?)`
                  )
                  .bind(
                    `q-${crypto.randomUUID().slice(0, 8)}`,
                    [7, 8, 9].includes(Number(item.yearLevel)) ? Number(item.yearLevel) : 8,
                    TOPICS.includes(item.topic) ? item.topic : TOPICS[0],
                    ['easy', 'medium', 'hard'].includes(String(item.difficulty || '').toLowerCase())
                      ? String(item.difficulty).toLowerCase()
                      : 'medium',
                    type,
                    String(item.prompt).trim(),
                    JSON.stringify(options),
                    correctIndex,
                    JSON.stringify(finalAccepted),
                    String(item.explanation || '').trim(),
                    String(item.imageUrl || '').trim(),
                    now
                  )
              );
            }
            if (stmts.length > 0) await db.batch(stmts);
            return json({ added: stmts.length });
          }

          // PUT / DELETE /api/admin/questions/:id
          if (pathname.startsWith('/api/admin/questions/')) {
            const id = pathname.replace('/api/admin/questions/', '');
            if (method === 'DELETE') {
              await db.prepare('DELETE FROM questions WHERE id = ?').bind(id).run();
              return json({ ok: true });
            }
            if (method === 'PUT') {
              const existingRow = await db.prepare('SELECT * FROM questions WHERE id = ?').bind(id).first();
              if (!existingRow) return json({ error: 'Question not found.' }, 404);
              const existing = rowToQuestion(existingRow);
              const body = await request.json().catch(() => ({}));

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
                explanation:
                  body.explanation !== undefined ? String(body.explanation).trim() : existing.explanation,
                imageUrl: body.imageUrl !== undefined ? String(body.imageUrl).trim() : existing.imageUrl,
                active: body.active !== undefined ? Boolean(body.active) : existing.active,
              };

              await db
                .prepare(
                  `UPDATE questions
                   SET year_level = ?, topic = ?, difficulty = ?, type = ?, prompt = ?,
                       options_json = ?, correct_option = ?, accepted_answers_json = ?,
                       explanation = ?, image_url = ?, active = ?
                   WHERE id = ?`
                )
                .bind(
                  updated.yearLevel,
                  updated.topic,
                  updated.difficulty,
                  updated.type,
                  updated.prompt,
                  JSON.stringify(updated.options),
                  updated.correctOption,
                  JSON.stringify(updated.acceptedAnswers),
                  updated.explanation,
                  updated.imageUrl,
                  updated.active ? 1 : 0,
                  id
                )
                .run();

              return json({ question: updated });
            }
          }

          // POST /api/admin/uploads (stores uploaded diagram in D1)
          if (method === 'POST' && pathname === '/api/admin/uploads') {
            const body = await request.json().catch(() => ({}));
            const dataUrl = body.dataUrl;
            if (!dataUrl || typeof dataUrl !== 'string') {
              return json({ error: 'Image data is required.' }, 400);
            }
            const match = dataUrl.match(/^data:(image\/(?:png|jpeg|jpg|webp|gif|svg\+xml));base64,(.+)$/);
            if (!match) {
              return json({ error: 'Unsupported image format. Use PNG, JPG, WebP, or SVG.' }, 400);
            }
            const mime = match[1];
            const base64 = match[2];
            if (base64.length > 2_000_000) {
              return json({ error: 'Image too large (max ~1.5 MB).' }, 400);
            }
            const id = `img-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`;
            await db
              .prepare('INSERT INTO uploads (id, mime, data_base64, created_at) VALUES (?, ?, ?, ?)')
              .bind(id, mime, base64, new Date().toISOString())
              .run();
            return json({ url: `/uploads/${id}` });
          }

          // PUT / DELETE /api/admin/students/:id
          if (pathname.startsWith('/api/admin/students/')) {
            const id = pathname.replace('/api/admin/students/', '');
            if (method === 'DELETE') {
              await db.prepare('DELETE FROM students WHERE id = ?').bind(id).run();
              return json({ ok: true });
            }
            if (method === 'PUT') {
              const sRow = await db.prepare('SELECT * FROM students WHERE id = ?').bind(id).first();
              if (!sRow) return json({ error: 'Student not found.' }, 404);
              const body = await request.json().catch(() => ({}));
              let name = sRow.name;
              let className = sRow.class_name;

              if (body.name !== undefined) {
                const clean = sanitizeDisplayName(body.name);
                if (clean.length < 2) return json({ error: 'Name too short.' }, 400);
                name = clean;
              }
              if (body.className !== undefined) {
                className = String(body.className).trim().slice(0, 12) || className;
              }

              if (body.resetScores) {
                await db
                  .prepare(
                    `UPDATE students
                     SET name = ?, class_name = ?, overall_score = 0, citadel_score = 0,
                         dungeon_score = 0, hypercalc_score = 0, games_played = 0,
                         total_answered = 0, total_correct = 0, best_streak = 0
                     WHERE id = ?`
                  )
                  .bind(name, className, id)
                  .run();
              } else {
                await db
                  .prepare('UPDATE students SET name = ?, class_name = ? WHERE id = ?')
                  .bind(name, className, id)
                  .run();
              }
              const updated = await db.prepare('SELECT * FROM students WHERE id = ?').bind(id).first();
              return json({ student: rowToStudent(updated) });
            }
          }

          // POST /api/admin/leaderboard/reset
          if (method === 'POST' && pathname === '/api/admin/leaderboard/reset') {
            const body = await request.json().catch(() => ({}));
            const stmts = [
              db.prepare(
                `UPDATE students
                 SET overall_score = 0, citadel_score = 0, dungeon_score = 0, hypercalc_score = 0,
                     games_played = 0, total_answered = 0, total_correct = 0, best_streak = 0`
              ),
              db.prepare('DELETE FROM runs'),
            ];
            if (body.resetQuestionStats) {
              stmts.push(db.prepare('UPDATE questions SET attempts = 0, correct_count = 0'));
            }
            await db.batch(stmts);
            return json({ ok: true });
          }
        }

        return json({ error: 'Not found' }, 404);
      } catch (err) {
        return json({ error: err instanceof Error ? err.message : 'Internal server error' }, 500);
      }
    }

    // Serve static frontend assets (React SPA)
    return env.ASSETS.fetch(request);
  },
};

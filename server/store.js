import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createSeedQuestions, TOPICS } from './seedQuestions.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const DATA_DIR = path.join(__dirname, 'data');
export const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const DB_PATH = path.join(DATA_DIR, 'db.json');

function ensureDirs() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

function createInitialDb() {
  return {
    settings: {
      platformName: 'AXIOM ARCADE',
      teacherPin: '2026',
      gameMode: 'free', // 'free' | 'locked'
      lockedGame: 'citadel', // 'citadel' | 'dungeon' | 'hypercalc'
      classroomPace: 'standard', // 'relaxed' | 'standard' | 'blitz'
      activeYears: [7, 8, 9],
      activeTopics: [...TOPICS],
      allowCustomNames: true,
      profanityFilter: true,
      hypercalcQuestionsPerWave: 3,
      citadelQuestionsPerPrep: 4,
    },
    questions: createSeedQuestions(),
    students: [
      {
        id: 'stu-demo-1',
        name: 'VectorNova',
        className: '8A',
        overallScore: 4280,
        highScores: { citadel: 1620, dungeon: 1410, hypercalc: 1250 },
        gamesPlayed: 6,
        totalAnswered: 48,
        totalCorrect: 43,
        bestStreak: 11,
        lastActive: new Date(Date.now() - 3600_000).toISOString(),
      },
      {
        id: 'stu-demo-2',
        name: 'PrimeEuler',
        className: '9B',
        overallScore: 3890,
        highScores: { citadel: 1350, dungeon: 1580, hypercalc: 960 },
        gamesPlayed: 5,
        totalAnswered: 41,
        totalCorrect: 36,
        bestStreak: 9,
        lastActive: new Date(Date.now() - 7200_000).toISOString(),
      },
      {
        id: 'stu-demo-3',
        name: 'CyberGauss',
        className: '7A',
        overallScore: 3140,
        highScores: { citadel: 1190, dungeon: 980, hypercalc: 970 },
        gamesPlayed: 4,
        totalAnswered: 34,
        totalCorrect: 28,
        bestStreak: 7,
        lastActive: new Date(Date.now() - 10800_000).toISOString(),
      },
    ],
    runs: [],
  };
}

let dbCache = null;

export function loadDb() {
  ensureDirs();
  if (dbCache) return dbCache;
  if (!fs.existsSync(DB_PATH)) {
    dbCache = createInitialDb();
    saveDb(dbCache);
    return dbCache;
  }
  try {
    const raw = fs.readFileSync(DB_PATH, 'utf-8');
    dbCache = JSON.parse(raw);
    if (!dbCache.settings || !Array.isArray(dbCache.questions)) {
      dbCache = createInitialDb();
      saveDb(dbCache);
    }
    return dbCache;
  } catch (err) {
    console.error('Failed to read db.json, recreating initial database:', err);
    dbCache = createInitialDb();
    saveDb(dbCache);
    return dbCache;
  }
}

export function saveDb(db = dbCache) {
  ensureDirs();
  dbCache = db;
  const tmpPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf-8');
  fs.renameSync(tmpPath, DB_PATH);
}

export function getPublicSettings(db) {
  const { teacherPin, ...publicSettings } = db.settings;
  return publicSettings;
}

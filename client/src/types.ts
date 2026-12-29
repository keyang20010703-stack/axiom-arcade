export type GameId = 'citadel' | 'dungeon' | 'hypercalc';
export type Difficulty = 'easy' | 'medium' | 'hard';
export type QuestionType = 'mcq' | 'typed';
export type ClassroomPace = 'relaxed' | 'standard' | 'blitz';

export interface Question {
  id: string;
  yearLevel: number;
  topic: string;
  difficulty: Difficulty;
  type: QuestionType;
  prompt: string;
  options: string[];
  correctOption: number;
  acceptedAnswers: string[];
  explanation: string;
  imageUrl: string;
  active: boolean;
  attempts?: number;
  correctCount?: number;
  createdAt?: string;
}

export interface Student {
  id: string;
  name: string;
  className: string;
  overallScore: number;
  highScores: {
    citadel: number;
    dungeon: number;
    hypercalc: number;
  };
  gamesPlayed: number;
  totalAnswered: number;
  totalCorrect: number;
  bestStreak: number;
  lastActive: string;
}

export interface LeaderboardEntry extends Student {
  score: number;
  accuracy: number;
}

export interface PublicSettings {
  platformName: string;
  gameMode: 'free' | 'locked';
  lockedGame: GameId;
  classroomPace: ClassroomPace;
  activeYears: number[];
  activeTopics: string[];
  allowCustomNames: boolean;
  profanityFilter: boolean;
  hypercalcQuestionsPerWave: number;
  citadelQuestionsPerPrep: number;
}

export interface AdminSettings extends PublicSettings {
  teacherPin: string;
}

export interface BootstrapData {
  settings: PublicSettings;
  allTopics: string[];
  activeQuestionCount: number;
  totalQuestionCount: number;
  topScores: {
    citadel: { name: string; score: number } | null;
    dungeon: { name: string; score: number } | null;
    hypercalc: { name: string; score: number } | null;
  };
}

export interface QuestionResultLog {
  questionId: string;
  isCorrect: boolean;
}

export interface RunSubmission {
  studentId: string;
  game: GameId;
  score: number;
  answered: number;
  correct: number;
  maxStreak: number;
  questionResults: QuestionResultLog[];
  meta?: Record<string, string | number | boolean>;
}

export interface RunResponse {
  student: Student;
  isNewPersonalBest: boolean;
  rank: number;
  totalPlayers: number;
}

export interface HardestQuestionStat {
  id: string;
  prompt: string;
  yearLevel: number;
  topic: string;
  difficulty: Difficulty;
  attempts: number;
  correctCount: number;
  accuracy: number;
}

export interface AdminOverview {
  settings: AdminSettings;
  allTopics: string[];
  questions: Question[];
  students: LeaderboardEntry[];
  recentRuns: Array<{
    id: string;
    studentName: string;
    className: string;
    game: GameId;
    score: number;
    answered: number;
    correct: number;
    maxStreak: number;
    timestamp: string;
  }>;
  analytics: {
    totalStudents: number;
    totalRuns: number;
    totalAnswered: number;
    overallAccuracy: number;
    gameCounts: Record<GameId, number>;
    hardestQuestions: HardestQuestionStat[];
  };
}

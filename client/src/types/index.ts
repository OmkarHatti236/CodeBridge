// ─── User & Auth ────────────────────────────────────────────────────────────

export interface User {
  _id: string;
  name: string;
  email: string;
  role: 'STUDENT' | 'ADMIN';
  avatar: string;
  bio: string;
  institution: string;
  isActive: boolean;
  xp: number;
  streak: number;
  lastLogin?: string;
  skills: SkillSet;
  createdAt: string;
  updatedAt: string;
}

export interface SkillSet {
  problemSolving: number;
  programmingFundamentals: number;
  dataStructures: number;
  algorithms: number;
  debugging: number;
  codeQuality: number;
  projectDevelopment: number;
  apiDevelopment: number;
  databaseFundamentals: number;
  collaboration: number;
}

export interface AuthResponse {
  user: User;
  accessToken: string;
}

// ─── Problems ────────────────────────────────────────────────────────────────

export type Difficulty = 'EASY' | 'MEDIUM' | 'HARD';
export type Language = 'python' | 'javascript' | 'java' | 'cpp';

export interface CodingProblem {
  _id: string;
  title: string;
  slug: string;
  description: string;
  difficulty: Difficulty;
  category: string;
  tags: string[];
  constraints: string;
  inputFormat: string;
  outputFormat: string;
  examples: { input: string; output: string; explanation?: string }[];
  testCases?: TestCase[];
  starterCode: Record<Language, string>;
  supportedLanguages: Language[];
  timeLimit: number;
  memoryLimit: number;
  successCount: number;
  attemptCount: number;
  isPublished: boolean;
  xpReward: number;
  createdAt: string;
}

export interface TestCase {
  input: string;
  expectedOutput: string;
  isHidden?: boolean;
}

export interface Submission {
  _id: string;
  student: string;
  problem: Pick<CodingProblem, '_id' | 'title' | 'difficulty' | 'category'>;
  language: Language;
  code?: string;
  status: SubmissionStatus;
  testResults: TestResult[];
  passedCount: number;
  totalCount: number;
  executionTime?: number;
  memoryUsed?: number;
  xpAwarded: number;
  createdAt: string;
}

export type SubmissionStatus =
  | 'PENDING'
  | 'RUNNING'
  | 'ACCEPTED'
  | 'WRONG_ANSWER'
  | 'RUNTIME_ERROR'
  | 'TIME_LIMIT_EXCEEDED'
  | 'COMPILATION_ERROR'
  | 'MEMORY_LIMIT_EXCEEDED'
  | 'FAILED'
  | 'NOT_CONFIGURED';

export interface TestResult {
  testCaseIndex: number;
  input: string;
  expectedOutput: string;
  actualOutput: string;
  passed: boolean;
  executionTime?: number;
  memoryUsed?: number;
  errorMessage?: string;
}

// ─── Debugging ───────────────────────────────────────────────────────────────

export interface DebuggingExercise {
  _id: string;
  title: string;
  scenario: string;
  language: Language;
  brokenCode: string;
  expectedBehavior: string;
  difficulty: Difficulty;
  category: string;
  hints: { level: number; content: string }[];
  tags: string[];
  isPublished: boolean;
  xpReward: number;
  completionCount: number;
  completed?: boolean;
  alreadySolved?: boolean;
  createdAt: string;
}

// ─── Projects ─────────────────────────────────────────────────────────────────

export type ProjectDifficulty = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED';
export type TaskStatus =
  | 'NOT_STARTED'
  | 'IN_PROGRESS'
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'COMPLETED'
  | 'REVISION_REQUESTED';

export interface ProjectTask {
  _id: string;
  title: string;
  description: string;
  acceptanceCriteria: string[];
  difficulty: Difficulty;
  estimatedHours: number;
  order: number;
  xpReward: number;
}

export interface IndustryProject {
  _id: string;
  title: string;
  overview: string;
  category: string;
  businessRequirements: string;
  technologyRequirements: string[];
  tasks: ProjectTask[];
  difficulty: ProjectDifficulty;
  estimatedHours: number;
  isPublished: boolean;
  enrolledCount: number;
  tags: string[];
  thumbnail: string;
  createdAt: string;
}

export interface ProjectSubmission {
  _id: string;
  student: string;
  project: Pick<IndustryProject, '_id' | 'title' | 'category'>;
  taskId: string;
  notes: string;
  codeSnippet: string;
  repositoryUrl: string;
  status: TaskStatus;
  reviewFeedback: string;
  xpAwarded: number;
  createdAt: string;
}

// ─── Analytics ────────────────────────────────────────────────────────────────

export interface DashboardStats {
  totalSubmissions: number;
  acceptedSubmissions: number;
  successRate: number;
  streak: number;
  xp: number;
  debugAttempts: number;
  debugSolved: number;
  projectsSubmitted: number;
  achievementsCount: number;
}

export interface WeeklyDataPoint {
  date: string;
  day: string;
  problems: number;
  debugs: number;
  total: number;
}

export interface SkillDataPoint {
  key: string;
  label: string;
  value: number;
}

// ─── Achievement ──────────────────────────────────────────────────────────────

export interface Achievement {
  _id: string;
  key: string;
  title: string;
  description: string;
  icon: string;
  category: string;
  xpReward: number;
  rarity: 'COMMON' | 'RARE' | 'EPIC' | 'LEGENDARY';
}

export interface StudentAchievement {
  _id: string;
  achievement: Achievement;
  awardedAt: string;
}

// ─── API Responses ────────────────────────────────────────────────────────────

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data?: T;
  errors?: string[];
}

export interface PaginatedResponse<T> {
  items: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    pages: number;
  };
}

export interface RunCodeResult {
  status: string;
  output: string | null;
  stdout: string;
  stderr: string;
  executionTime: number | null;
  memoryUsed: number | null;
  compileOutput: string | null;
  configured: boolean;
  message?: string;
}

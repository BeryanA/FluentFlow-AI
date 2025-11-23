
export interface WordAnalysis {
  word: string;
  originalIndex: number; // To handle duplicate words correctly
  status: 'correct' | 'error' | 'omitted' | 'inserted';
  userPronunciation?: string; // What they said (e.g., "Verrin")
  mistakeType?: string; // e.g., "Phoneme substitution", "Vowel insertion"
  specificFeedback?: string; // Prescriptive feedback
}

export interface CategoryBreakdown {
  category: string;
  issues: string[];
}

export interface AnalysisResult {
  overallScore: number;
  phonemeAccuracy: number;
  linkingScore: number;
  problemSounds: string[]; // e.g., "ZH replaced with R"
  wordDetails: WordAnalysis[];
  categories: CategoryBreakdown[];
  practiceList: string[]; // Words to practice
  timestamp?: string; // For history
}

export interface ShadowingConfig {
  playbackRate: number;
  isPlaying: boolean;
  volume: number;
}

// Feature 1: Smart Drills
export interface MinimalPair {
  contrast: string; // e.g., "V vs W"
  wordA: string;
  wordB: string;
  instruction: string; // Physical cue
}

export interface DrillSession {
  pairs: MinimalPair[];
}

// Feature 2: Intonation
export interface IntonationPoint {
  word: string;
  pitch: number; // 0-100 relative pitch
  stress: boolean;
}

// Feature 4: Roleplay
export interface RoleplayMessage {
  id: string;
  role: 'user' | 'ai';
  text: string;
  audioBase64?: string;
  correction?: string; // Feedback for user message
}

export interface GrammarError {
  original: string;
  correction: string;
  explanation: string;
  errorType: string; // e.g. "Tense", "Preposition"
}

export interface RoleplaySummary {
  feedback: string;
  score: number;
  grammarAnalysis: GrammarError[];
  tips: string[];
}

// Feature 5: Progress
export interface HistoryEntry {
  date: string;
  overallScore: number;
  phonemeAccuracy: number;
  linkingScore: number;
  source?: 'coach' | 'roleplay';
}

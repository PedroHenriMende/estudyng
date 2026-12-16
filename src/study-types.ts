export type StudyMode = 'chat' | 'explain' | 'quiz' | 'plan' | 'worksheet';
export type StudyStage = 'general' | 'fundamental' | 'medio' | 'superior';
export type StudyQuestion = { prompt: string; options: string[]; correct: number; feedback: string };
export type StudyResearch = {
  results: { title:string; url:string; provider:string; excerpt:string }[];
  incomplete: boolean;
};
export type StudyMessage = {
  role: 'user' | 'assistant';
  text: string;
  questions?: StudyQuestion[];
  answers?: Record<number, number>;
  presentation?: 'worksheet';
  research?: StudyResearch;
};
export type StudyReply = { text: string; questions: StudyQuestion[]; source: 'ai' | 'groq' | 'cloudflare' | 'local-ai' | 'library'; research?: StudyResearch };

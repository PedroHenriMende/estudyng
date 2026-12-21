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
  answerTimes?: Record<number, number>;
  presentation?: 'worksheet' | 'quiz' | 'lesson';
  research?: StudyResearch;
  researchQuery?: string;
};
export type StudySession = { id: string; title: string; mode: StudyMode; stage?: StudyStage; reference?: string; projectId?: string; messages: StudyMessage[] };
export type StudyProject = { id: string; title: string; goal: string; steps: { id:string; title:string; done:boolean; activity?:string }[] };
export type StudyReply = { text: string; questions: StudyQuestion[]; source: 'ai' | 'groq' | 'cloudflare' | 'local-ai' | 'library'; research?: StudyResearch };

import { Component } from '@angular/core';
import { CHAPTERS, Chapter, QUESTION_BANK, Question, QuizSet } from './data/questions.data';

type View = 'menu' | 'quiz' | 'results' | 'custom';
type QuizMode = 'full' | 'wrong' | 'custom';
type CustomFilter = 'all' | 'wrong' | 'unanswered';

interface AnswerResult {
  selected: number[];
  correct: boolean;
}

interface AnswerAttempt extends AnswerResult {
  answeredAt: string;
  mode: QuizMode;
}

interface QuizSession {
  setId: string;
  questionIds: number[];
  index: number;
  mode: QuizMode;
  responses: Record<number, AnswerResult>;
}

interface SetProgress {
  answers: Record<number, AnswerResult>;
  history: Record<number, AnswerAttempt[]>;
  bestScore: number;
  session: QuizSession | null;
}

const STORAGE_KEY = 'anatomy-physiology-quiz-progress';

@Component({
  imports: [],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  readonly chapter: Chapter = CHAPTERS[0];
  view: View = 'menu';
  answerError = '';
  storageError = '';
  customFilter: CustomFilter = 'all';
  customSetId = this.chapter.sets[0].id;
  selectedCustomIds = new Set<number>();
  selectedOptions = new Set<number>();
  private activeSetId = this.chapter.sets[0].id;
  private progress: Record<string, SetProgress> = {};

  constructor() {
    this.loadProgress();
  }

  get currentSession(): QuizSession | null {
    return this.progress[this.activeSetId]?.session ?? null;
  }

  get activeSet(): QuizSet | null {
    const setId = this.currentSession?.setId;
    return this.chapter.sets.find((set) => set.id === setId) ?? null;
  }

  get currentQuestion(): Question | null {
    const session = this.currentSession;
    const questionId = session?.questionIds[session.index];
    return questionId === undefined ? null : QUESTION_BANK[questionId] ?? null;
  }

  get currentResponse(): AnswerResult | null {
    const session = this.currentSession;
    const question = this.currentQuestion;
    return session && question ? session.responses[question.id] ?? null : null;
  }

  get visibleCustomQuestions(): Question[] {
    const set = this.chapter.sets.find((item) => item.id === this.customSetId);
    if (!set) {
      return [];
    }

    return set.questionIds
      .map((id) => QUESTION_BANK[id])
      .filter((question) => this.matchesCustomFilter(question.id));
  }

  get customSet(): QuizSet {
    return this.chapter.sets.find((set) => set.id === this.customSetId) ?? this.chapter.sets[0];
  }

  get sessionScore(): number {
    const responses = Object.values(this.currentSession?.responses ?? {});
    return responses.filter((response) => response.correct).length;
  }

  get sessionAnsweredCount(): number {
    return Object.keys(this.currentSession?.responses ?? {}).length;
  }

  get sessionProgressPercent(): number {
    const total = this.currentSession?.questionIds.length ?? 0;
    return total === 0 ? 0 : (this.sessionAnsweredCount / total) * 100;
  }

  get resultTitle(): string {
    return this.currentSession && this.currentSession.index >= this.currentSession.questionIds.length
      ? 'Rezultat final'
      : 'Rezultat până aici';
  }

  get isSessionComplete(): boolean {
    const session = this.currentSession;
    return !!session && session.index >= session.questionIds.length;
  }

  startSet(set: QuizSet): void {
    this.beginSession(set, set.questionIds, 'full');
  }

  continueSet(set: QuizSet): void {
    const saved = this.getProgress(set).session;
    if (!saved || saved.index >= saved.questionIds.length) {
      this.startSet(set);
      return;
    }

    this.activateSession(saved);
  }

  startWrongQuestions(set: QuizSet): void {
    const wrongIds = set.questionIds.filter((id) => this.getProgress(set).answers[id]?.correct === false);
    if (wrongIds.length === 0) {
      return;
    }

    this.beginSession(set, wrongIds, 'wrong');
  }

  openCustomSelection(set: QuizSet): void {
    this.customSetId = set.id;
    this.customFilter = 'all';
    this.selectedCustomIds.clear();
    this.answerError = '';
    this.view = 'custom';
  }

  setCustomFilter(filter: CustomFilter): void {
    this.customFilter = filter;
  }

  toggleCustomQuestion(questionId: number, event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    if (checked) {
      this.selectedCustomIds.add(questionId);
    } else {
      this.selectedCustomIds.delete(questionId);
    }
  }

  selectVisibleQuestions(select: boolean): void {
    for (const question of this.visibleCustomQuestions) {
      if (select) {
        this.selectedCustomIds.add(question.id);
      } else {
        this.selectedCustomIds.delete(question.id);
      }
    }
  }

  startCustomSession(): void {
    if (this.selectedCustomIds.size === 0) {
      this.answerError = 'Selectează cel puțin o grilă pentru sesiunea personalizată.';
      return;
    }

    this.beginSession(this.customSet, [...this.selectedCustomIds].sort((a, b) => a - b), 'custom');
  }

  onOptionChange(optionIndex: number, event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    if (checked) {
      this.selectedOptions.add(optionIndex);
    } else {
      this.selectedOptions.delete(optionIndex);
    }
    this.answerError = '';
  }

  checkAnswer(): void {
    const session = this.currentSession;
    const question = this.currentQuestion;
    if (!session || !question || this.currentResponse) {
      return;
    }

    if (this.selectedOptions.size === 0) {
      this.answerError = 'Te rog selectează cel puțin un răspuns.';
      return;
    }

    const selected = [...this.selectedOptions].sort((a, b) => a - b);
    const correct =
      selected.length === question.correct.length &&
      question.correct.every((option) => this.selectedOptions.has(option));
    const result: AnswerResult = { selected, correct };
    const setProgress = this.getProgress(this.activeSet!);

    session.responses[question.id] = result;
    setProgress.answers[question.id] = result;
    setProgress.history[question.id] ??= [];
    setProgress.history[question.id].push({
      ...result,
      answeredAt: new Date().toISOString(),
      mode: session.mode,
    });
    this.answerError = '';
    this.saveProgress();
  }

  nextQuestion(): void {
    const session = this.currentSession;
    if (!session || !this.currentResponse) {
      return;
    }

    if (session.index + 1 >= session.questionIds.length) {
      this.finishSession();
      return;
    }

    session.index += 1;
    this.selectedOptions = new Set(session.responses[session.questionIds[session.index]]?.selected ?? []);
    this.saveProgress();
  }

  showPartialResults(): void {
    if (!this.currentSession) {
      return;
    }
    this.view = 'results';
  }

  continueSession(): void {
    const session = this.currentSession;
    if (!session) {
      this.view = 'menu';
      return;
    }

    const currentQuestionId = session.questionIds[session.index];
    if (currentQuestionId !== undefined && session.responses[currentQuestionId]) {
      session.index += 1;
    }

    if (session.index >= session.questionIds.length) {
      this.finishSession();
      return;
    }

    this.selectedOptions = new Set(session.responses[session.questionIds[session.index]]?.selected ?? []);
    this.view = 'quiz';
    this.saveProgress();
  }

  finishSession(): void {
    const session = this.currentSession;
    const set = this.activeSet;
    if (!session || !set) {
      return;
    }

    session.index = session.questionIds.length;
    if (session.mode === 'full') {
      const score = Object.values(session.responses).filter((response) => response.correct).length;
      this.getProgress(set).bestScore = Math.max(this.getProgress(set).bestScore, score);
    }
    this.view = 'results';
    this.saveProgress();
  }

  backToMenu(): void {
    this.answerError = '';
    this.view = 'menu';
  }

  hasActiveSession(set: QuizSet): boolean {
    const session = this.getProgress(set).session;
    return !!session && session.index < session.questionIds.length;
  }

  resolvedCount(set: QuizSet): number {
    return Object.keys(this.getProgress(set).answers).length;
  }

  correctCount(set: QuizSet): number {
    return Object.values(this.getProgress(set).answers).filter((answer) => answer.correct).length;
  }

  wrongCount(set: QuizSet): number {
    return Object.values(this.getProgress(set).answers).filter((answer) => !answer.correct).length;
  }

  bestScore(set: QuizSet): number {
    return this.getProgress(set).bestScore;
  }

  questionAnsweredInSession(questionId: number): boolean {
    return !!this.currentSession?.responses[questionId];
  }

  questionAnsweredInSet(questionId: number): boolean {
    return !!this.getProgress(this.customSet).answers[questionId];
  }

  isQuestionWrong(questionId: number): boolean {
    return this.getProgress(this.customSet).answers[questionId]?.correct === false;
  }

  resetSet(set: QuizSet): void {
    if (!window.confirm(`Resetezi tot progresul și istoricul pentru setul ${set.title}?`)) {
      return;
    }
    delete this.progress[set.id];
    this.saveProgress();
  }

  private beginSession(set: QuizSet, questionIds: number[], mode: QuizMode): void {
    const session: QuizSession = {
      setId: set.id,
      questionIds: [...questionIds],
      index: 0,
      mode,
      responses: {},
    };
    this.getProgress(set).session = session;
    this.activateSession(session);
    this.saveProgress();
  }

  private activateSession(session: QuizSession): void {
    this.activeSetId = session.setId;
    this.answerError = '';
    this.selectedOptions = new Set(session.responses[session.questionIds[session.index]]?.selected ?? []);
    this.view = session.index >= session.questionIds.length ? 'results' : 'quiz';
  }

  private getProgress(set: QuizSet): SetProgress {
    this.progress[set.id] ??= { answers: {}, history: {}, bestScore: 0, session: null };
    return this.progress[set.id];
  }

  private matchesCustomFilter(questionId: number): boolean {
    const answer = this.getProgress(this.customSet).answers[questionId];
    if (this.customFilter === 'wrong') {
      return answer?.correct === false;
    }
    if (this.customFilter === 'unanswered') {
      return !answer;
    }
    return true;
  }

  private loadProgress(): void {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      this.progress = saved ? (JSON.parse(saved) as Record<string, SetProgress>) : {};
    } catch {
      this.progress = {};
      this.storageError = 'Progresul salvat nu a putut fi citit. Poți continua, dar verifică setările de stocare ale browserului.';
    }
  }

  private saveProgress(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.progress));
      this.storageError = '';
    } catch {
      this.storageError = 'Progresul nu a putut fi salvat în browser. Verifică spațiul disponibil și setările de stocare.';
    }
  }
}

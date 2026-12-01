import { TestBed } from '@angular/core/testing';
import { App } from './app';
import { CHAPTERS, QUESTION_BANK } from './data/questions.data';

const STORAGE_KEY = 'anatomy-physiology-quiz-progress';

function changeOption(app: App, index: number): void {
  const input = document.createElement('input');
  input.checked = true;
  const event = new Event('change');
  Object.defineProperty(event, 'target', { value: input });
  app.onOptionChange(index, event);
}

describe('App', () => {
  beforeEach(async () => {
    localStorage.removeItem(STORAGE_KEY);
    await TestBed.configureTestingModule({
      imports: [App],
    }).compileComponents();
  });

  it('renders the chapter and exactly three quiz sets', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;

    expect(compiled.querySelector('h1')?.textContent).toContain('Capitolul 1: Introducere');
    expect(compiled.querySelectorAll('.set-card')).toHaveLength(3);
    expect(compiled.textContent).not.toContain('166-220');
    expect(Object.keys(QUESTION_BANK)).toHaveLength(165);
    expect(CHAPTERS[0].sets.map((set) => set.questionIds.length)).toEqual([55, 55, 55]);
  });

  it('requires an option and scores multi-select answers strictly', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    const set = CHAPTERS[0].sets[0];
    app.startSet(set);

    app.checkAnswer();
    expect(app.currentResponse).toBeNull();
    expect(app.answerError).toContain('cel puțin un răspuns');

    changeOption(app, 1);
    app.checkAnswer();
    expect(app.currentResponse?.correct).toBe(false);

    app.startSet(set);
    changeOption(app, 1);
    changeOption(app, 3);
    app.checkAnswer();
    expect(app.currentResponse?.correct).toBe(true);

    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
    expect(saved['set-1'].history['1']).toHaveLength(2);
  });
});

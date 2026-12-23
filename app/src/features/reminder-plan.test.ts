import { planReminders } from './reminder-plan';

const at = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m);
const times = (plan: { at: Date }[]) => plan.map((r) => `${r.at.getDate()} ${r.at.getHours()}:${String(r.at.getMinutes()).padStart(2, '0')}`);

describe('planReminders', () => {
  it('sets three evenings, then nothing', () => {
    const plan = planReminders('21:00', new Set(), at(23, 15));
    expect(times(plan)).toEqual(['23 21:00', '24 21:00', '25 21:00']);
    expect(plan[2].body).toContain('Uygulamayı açınca');
  });

  it('leaves out a day that already has an earning', () => {
    expect(times(planReminders('21:00', new Set(['2026-12-23']), at(23, 15)))).toEqual(['24 21:00', '25 21:00', '26 21:00']);
  });

  it('starts tomorrow when the hour has passed', () => {
    expect(times(planReminders('21:00', new Set(), at(23, 21, 0)))).toEqual(['24 21:00', '25 21:00', '26 21:00']);
  });

  it('asks about the day before after midnight and in the morning', () => {
    const recorded = new Set(['2026-12-23']);
    expect(times(planReminders('00:30', recorded, at(23, 22)))).toEqual(['25 0:30', '26 0:30', '27 0:30']);
    expect(times(planReminders('10:30', recorded, at(23, 22)))).toEqual(['25 10:30', '26 10:30', '27 10:30']);
    expect(planReminders('10:30', new Set(), at(23, 22))[0].title).toMatch(/Dün/);
  });

  it('does not repeat its words from one evening to the next', () => {
    const titles = [23, 24, 25, 26, 27].map((d) => planReminders('21:00', new Set(), at(d, 15))[0].title);
    titles.slice(1).forEach((t, i) => expect(t).not.toBe(titles[i]));
    expect(new Set(planReminders('21:00', new Set(), at(23, 15)).map((r) => r.title)).size).toBe(3);
  });

  it('is empty when turned off', () => {
    expect(planReminders('kapali', new Set(), at(23, 15))).toEqual([]);
  });
});

import { readAmount, readExpense, readWork, type WorkInput } from './validate';

const blank: WorkInput = { gross: '', tips: '', packages: '', hours: '', start: '', km: '' };
const work = (f: Partial<WorkInput>) => readWork({ ...blank, gross: '1000', ...f });
const problem = (r: { ok: boolean; problem?: { title: string } }) => (r.ok ? null : r.problem!.title);

describe('readWork', () => {
  it('reads a full entry', () => {
    expect(work({ gross: '1.250,50', tips: '60', packages: '27', hours: '8:30', start: '8:30', km: '1.250' })).toEqual({
      ok: true,
      value: { gross: 125050, tips: 6000, packages: 27, minutes: 510, startMinute: 510, km: 1250 },
    });
  });

  it('leaves optional fields empty or zero', () => {
    expect(work({})).toEqual({ ok: true, value: { gross: 100000, tips: 0, packages: 0, minutes: 0, startMinute: null, km: null } });
  });

  it.each([
    [{ gross: '' }, 'Kazanç eksik'],
    [{ gross: '0' }, 'Kazanç sıfır'],
    [{ gross: '-500' }, 'Kazanç eksi olamaz'],
    [{ gross: '99999999999' }, 'Kazanç çok büyük'],
    [{ gross: 'bin' }, 'Kazanç okunamadı'],
    [{ tips: '-5' }, 'Bahşiş eksi olamaz'],
    [{ packages: '-3' }, 'Paket sayısı okunamadı'],
    [{ packages: '2,5' }, 'Paket sayısı okunamadı'],
    [{ packages: '5000' }, 'Paket sayısı okunamadı'],
    [{ hours: 'sekiz' }, 'Çalışılan saat okunamadı'],
    [{ hours: '30' }, 'Çalışılan saat çok fazla'],
    [{ start: '25:00' }, 'Başlangıç saati okunamadı'],
    [{ km: '12km' }, 'Kilometre okunamadı'],
    [{ km: '85.500' }, 'Kilometre çok fazla'],
  ])('refuses %p', (f, title) => {
    expect(problem(work(f))).toBe(title);
  });

  it('allows a week of hours on a bank payout', () => {
    expect(readWork({ ...blank, gross: '12.450', hours: '50' }, { multiDay: true })).toMatchObject({ ok: true, value: { minutes: 3000 } });
  });

  it('accepts a day of tips only', () => {
    expect(work({ gross: '0', tips: '50' })).toMatchObject({ ok: true, value: { gross: 0, tips: 5000 } });
  });
});

describe('readExpense', () => {
  it('reads litres off a pump receipt with a dot as decimals', () => {
    expect(readExpense({ amount: '399,97', liters: '7.812' }, true)).toEqual({ ok: true, value: { amount: 39997, liters: 7.812 } });
  });

  it('ignores litres on other expenses', () => {
    expect(readExpense({ amount: '1500', liters: 'x' }, false)).toEqual({ ok: true, value: { amount: 150000, liters: null } });
  });

  it.each([
    [{ amount: '', liters: '' }, 'Tutar eksik'],
    [{ amount: '-100', liters: '' }, 'Tutar eksi olamaz'],
    [{ amount: '0', liters: '' }, 'Tutar sıfır'],
    [{ amount: '100', liters: '7 litre' }, 'Litre okunamadı'],
    [{ amount: '100', liters: '500' }, 'Litre okunamadı'],
  ])('refuses %p', (f, title) => {
    expect(problem(readExpense(f, true))).toBe(title);
  });
});

describe('readAmount', () => {
  it('refuses a negative monthly cost', () => {
    expect(problem(readAmount('-1000', 'Tutar', 'Ödediğin tutarı yaz.'))).toBe('Tutar eksi olamaz');
    expect(readAmount('4.500', 'Tutar', 'Ödediğin tutarı yaz.')).toEqual({ ok: true, value: 450000 });
  });
});

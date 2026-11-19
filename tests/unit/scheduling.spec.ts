import { describe, expect, it } from 'vitest';

import { available, slots, todayInQuito, type Appointment } from '../../src/domain/scheduling';

const now = new Date('2026-11-12T12:00:00-05:00');
const booking: Appointment = {
  id: 'one',
  userId: 'client',
  name: 'Prueba',
  studioId: 'marcel',
  serviceId: 'mp-1',
  serviceName: 'Ondulaciones',
  date: '2026-11-13',
  start: 600,
  minutes: 90,
  notes: '',
  status: 'confirmed',
  createdAt: now.toISOString(),
};
describe('Disponibilidad de una responsable por estudio', () => {
  it('bloquea todo el intervalo y citas que lo envuelven', () => {
    for (const [start, duration] of [
      [600, 30],
      [630, 30],
      [660, 60],
      [570, 120],
    ])
      expect(available(booking.date, start, duration, 'marcel', [booking], 1080, now)).toBe(false);
  });
  it('permite citas contiguas sin solaparse', () => {
    expect(available(booking.date, 570, 30, 'marcel', [booking], 1080, now)).toBe(true);
    expect(available(booking.date, 690, 30, 'marcel', [booking], 1080, now)).toBe(true);
  });
  it('no bloquea los otros estudios ni otras fechas', () => {
    expect(available(booking.date, 600, 90, 'gini', [booking], 1080, now)).toBe(true);
    expect(available('2026-11-14', 600, 90, 'marcel', [booking], 1080, now)).toBe(true);
  });
  it('libera el horario al cancelar', () =>
    expect(available(booking.date, 600, 90, 'marcel', [{ ...booking, status: 'cancelled' }], 1080, now)).toBe(true));
  it('rechaza horas pasadas, domingos y fechas inexistentes', () => {
    expect(available('2026-11-12', 600, 30, 'marcel', [], 1080, now)).toBe(false);
    expect(available('2026-11-15', 600, 30, 'marcel', [], 1080, now)).toBe(false);
    expect(available('2026-02-31', 600, 30, 'marcel', [], 1080, now)).toBe(false);
  });
  it('no permite exceder el cierre ni duraciones inválidas', () => {
    expect(available(booking.date, 1050, 60, 'marcel', [], 1080, now)).toBe(false);
    expect(available(booking.date, 600, 0, 'marcel', [], 1080, now)).toBe(false);
    expect(available(booking.date, 500, 30, 'marcel', [], 1080, now)).toBe(false);
  });
  it('marca en la lista los horarios incompatibles', () => {
    const result = slots(booking.date, 60, 'marcel', [booking], 1080, now);
    expect(result.find((s) => s.start === 570)?.available).toBe(false);
    expect(result.find((s) => s.start === 690)?.available).toBe(true);
  });
  it('calcula la fecha usando Ecuador', () =>
    expect(todayInQuito(new Date('2026-11-13T02:00:00Z'))).toBe('2026-11-12'));
});

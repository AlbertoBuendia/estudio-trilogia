import { describe, expect, it } from 'vitest';

import type { Studio } from '../../src/data/studios';
import { hoursFor, studioAvailable, studioSlots, validateStudio } from '../../src/domain/management';
import type { Appointment } from '../../src/domain/scheduling';

const studio: Studio = {
  id: 'marcel',
  name: 'Marcel',
  owner: 'Owner',
  subtitle: '',
  description: 'Hair',
  quote: '',
  logo: '/figma/logo.png',
  cover: [],
  gallery: [],
  preview: [],
  services: [{ id: 'cut', name: 'Cut', minutes: 60, price: 10 }],
  close: 1080,
  hours: {
    '5': [
      { open: 540, close: 720 },
      { open: 840, close: 1080 },
    ],
  },
};
const now = new Date('2026-11-12T12:00:00-05:00');
const booking: Appointment = {
  id: 'one',
  userId: 'one',
  name: 'Test',
  studioId: 'marcel',
  serviceId: 'cut',
  serviceName: 'Cut',
  date: '2026-11-13',
  start: 840,
  minutes: 60,
  notes: '',
  status: 'pending',
  createdAt: now.toISOString(),
};
describe('horarios administrables', () => {
  it('respeta almuerzo y duración completa', () => {
    expect(studioAvailable(studio, '2026-11-13', 690, 60, [], undefined, now)).toBe(false);
    expect(studioAvailable(studio, '2026-11-13', 660, 60, [], undefined, now)).toBe(true);
  });
  it('feriado cerrado prevalece sobre horario semanal', () => {
    const s = { ...studio, exceptions: { '2026-11-13': [] } };
    expect(hoursFor(s, '2026-11-13')).toEqual([]);
    expect(studioSlots(s, '2026-11-13', 30, [], now)).toEqual([]);
  });
  it('permite apertura excepcional un domingo', () => {
    const s = { ...studio, exceptions: { '2026-11-15': [{ open: 600, close: 720 }] } };
    expect(studioAvailable(s, '2026-11-15', 600, 60, [], undefined, now)).toBe(true);
  });
  it('pendiente bloquea; rechazo libera', () => {
    expect(studioAvailable(studio, booking.date, 870, 30, [booking], undefined, now)).toBe(false);
    expect(studioAvailable(studio, booking.date, 870, 30, [{ ...booking, status: 'rejected' }], undefined, now)).toBe(
      true,
    );
  });
  it('mover excluye solo su propia cita', () => {
    expect(studioAvailable(studio, booking.date, 840, 60, [booking], booking.id, now)).toBe(true);
    expect(studioAvailable(studio, booking.date, 840, 60, [booking, { ...booking, id: 'two' }], booking.id, now)).toBe(
      false,
    );
  });
  it('rechaza horarios superpuestos y duración inválida', () => {
    expect(() =>
      validateStudio({
        ...studio,
        hours: {
          '1': [
            { open: 540, close: 780 },
            { open: 720, close: 840 },
          ],
        },
      }),
    ).toThrow();
    expect(() => validateStudio({ ...studio, services: [{ id: 'x', name: 'X', minutes: 0 }] })).toThrow();
  });
  it('rechaza imágenes ejecutables y números inválidos', () => {
    expect(() => validateStudio({ ...studio, gallery: ['javascript:alert(1)'] })).toThrow();
    expect(() => validateStudio({ ...studio, whatsapp: 'texto' })).toThrow();
  });
});

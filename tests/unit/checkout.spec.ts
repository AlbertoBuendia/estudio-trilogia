
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';

// Aislar Supabase durante las pruebas unitarias locales.
vi.mock('../../src/lib/backend', () => ({
  backend: null,
  cloudEnabled: false,
  command: vi.fn(),
}));

const key = 'trilogia.demo.v1.';

beforeEach(() => {
  vi.restoreAllMocks();
  vi.resetModules();
  localStorage.clear();

  localStorage.setItem(
    key + 'profile',
    JSON.stringify({
      id: 'admin-marcel',
      name: 'Verónica',
      email: '',
      phone: '',
      studioId: 'marcel',
    }),
  );

  localStorage.setItem(
    key + 'appointments',
    JSON.stringify([
      {
        id: 'visit',
        userId: 'client',
        name: 'Visitante',
        studioId: 'marcel',
        serviceId: 'mp-1',
        serviceName: 'Ondulaciones',
        date: '2020-01-01',
        start: 600,
        minutes: 90,
        notes: '',
        status: 'confirmed',
        createdAt: '2020-01-01T00:00:00Z',
      },
    ]),
  );
});

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('atención y cobro local', () => {
  it('guarda ambos en una operación y conserva los datos antiguos', async () => {
    const state = await import('../../src/state/demo');

    expect(state.cloudEnabled).toBe(false);

    await state.completeAndCharge('visit', 25.5, 'Tarjeta');

    const saved = JSON.parse(
      localStorage.getItem(key + 'operations')!,
    );

    expect(saved.appointments[0].status).toBe('completed');
    expect(saved.payments[0].amount).toBe(25.5);
    expect(saved.appointments[0].serviceName).toBe('Ondulaciones');
    expect(state.demo.payments).toHaveLength(1);

    await expect(
      state.completeAndCharge('visit', 25.5, 'Tarjeta'),
    ).rejects.toThrow();

    expect(state.demo.payments).toHaveLength(1);
  });

  it('un fallo de almacenamiento no cambia el estado ni el ingreso', async () => {
    const state = await import('../../src/state/demo');

    expect(state.demo.appointments[0]?.status).toBe('confirmed');

    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw Error('quota');
    });

    await expect(
      state.completeAndCharge('visit', 25, 'Efectivo'),
    ).rejects.toThrow(/No queda espacio/);

    expect(state.demo.appointments[0]?.status).toBe('confirmed');
    expect(state.demo.payments).toHaveLength(0);

    expect(
      JSON.parse(localStorage.getItem(key + 'appointments')!)[0].status,
    ).toBe('confirmed');

    expect(localStorage.getItem(key + 'operations')).toBeNull();
  });

  it('rechaza valores inválidos sin marcar atendida', async () => {
    const state = await import('../../src/state/demo');

    for (const amount of [0, -1, NaN, 12.345, 10001]) {
      await expect(
        state.completeAndCharge('visit', amount, 'Efectivo'),
      ).rejects.toThrow(/Indica el valor cobrado/);
    }

    expect(state.demo.appointments[0]?.status).toBe('confirmed');
    expect(state.demo.payments).toHaveLength(0);
  });

  it('otra área no puede cobrar la cita', async () => {
    const state = await import('../../src/state/demo');

    state.enterAdminDemo('gini');

    await expect(
      state.completeAndCharge('visit', 25, 'Efectivo'),
    ).rejects.toThrow(/responsable/);

    expect(state.demo.appointments[0]?.status).toBe('confirmed');
    expect(state.demo.payments).toHaveLength(0);
  });
});

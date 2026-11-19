export interface Appointment {
  id: string;
  userId: string;
  name: string;
  studioId: string;
  serviceId: string;
  serviceName: string;
  date: string;
  start: number;
  minutes: number;
  notes: string;
  status: 'pending' | 'confirmed' | 'cancelled' | 'rejected' | 'completed';
  createdBy?: string;
  requestedByStudio?: string;
  phone?: string;
  price?: number;
  createdAt: string;
}
export function todayInQuito(now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Guayaquil',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  return ['year', 'month', 'day'].map((type) => parts.find((p) => p.type === type)!.value).join('-');
}
export function timeLabel(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}
export function isValidDate(date: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const parsed = new Date(`${date}T12:00:00-05:00`);
  return !Number.isNaN(parsed.getTime()) && todayInQuito(parsed) === date;
}
export function available(
  date: string,
  start: number,
  minutes: number,
  studioId: string,
  appointments: Appointment[],
  close = 1080,
  now = new Date(),
  exceptId?: string,
  windows?: { open: number; close: number }[],
): boolean {
  if (
    !isValidDate(date) ||
    !Number.isInteger(start) ||
    !Number.isInteger(minutes) ||
    minutes < 15 ||
    start < 0 ||
    start + minutes > 1440 ||
    start % 30 !== 0
  )
    return false;
  if (new Date(`${date}T${timeLabel(start)}:00-05:00`).getTime() <= now.getTime()) return false;
  const periods = windows ?? (new Date(`${date}T12:00:00-05:00`).getUTCDay() === 0 ? [] : [{ open: 540, close }]);
  if (!periods.some((w) => start >= w.open && start + minutes <= w.close)) return false;
  return !appointments.some(
    (a) =>
      a.id !== exceptId &&
      a.studioId === studioId &&
      a.date === date &&
      !['cancelled', 'rejected'].includes(a.status) &&
      start < a.start + a.minutes &&
      start + minutes > a.start,
  );
}
export function slots(
  date: string,
  minutes: number,
  studioId: string,
  appointments: Appointment[],
  close: number,
  now = new Date(),
): { start: number; label: string; available: boolean }[] {
  return Array.from({ length: Math.floor((close - 540) / 30) }, (_, i) => {
    const start = 540 + i * 30;
    return {
      start,
      label: timeLabel(start),
      available: available(date, start, minutes, studioId, appointments, close, now),
    };
  });
}

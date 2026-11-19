import type { Studio } from '../data/studios';

import { available, isValidDate, timeLabel, type Appointment } from './scheduling';

export interface Period {
  open: number;
  close: number;
}
export interface Notice {
  id: string;
  recipient: string;
  message: string;
  createdAt: string;
  read: boolean;
}
export interface Payment {
  id: string;
  studioId: string;
  appointmentId: string;
  amount: number;
  method: string;
  createdAt: string;
}
export function hoursFor(studio: Studio, date: string): Period[] {
  if (!isValidDate(date)) return [];
  if (studio.exceptions && Object.hasOwn(studio.exceptions, date)) return studio.exceptions[date]!;
  const day = new Date(`${date}T12:00:00-05:00`).getUTCDay();
  return studio.hours?.[String(day)] ?? (day === 0 ? [] : [{ open: 540, close: studio.close }]);
}
export function studioAvailable(
  studio: Studio,
  date: string,
  start: number,
  minutes: number,
  appointments: Appointment[],
  exceptId?: string,
  now = new Date(),
): boolean {
  return available(date, start, minutes, studio.id, appointments, studio.close, now, exceptId, hoursFor(studio, date));
}
export function studioSlots(
  studio: Studio,
  date: string,
  minutes: number,
  appointments: Appointment[],
  now = new Date(),
): { start: number; label: string; available: boolean }[] {
  const hours = hoursFor(studio, date);
  if (!hours.length) return [];
  const first = Math.ceil(Math.min(...hours.map((h) => h.open)) / 30) * 30;
  const last = Math.max(...hours.map((h) => h.close));
  return Array.from({ length: Math.max(0, Math.ceil((last - first) / 30)) }, (_, i) => {
    const start = first + i * 30;
    return {
      start,
      label: timeLabel(start),
      available: studioAvailable(studio, date, start, minutes, appointments, undefined, now),
    };
  });
}
export function validateStudio(studio: Studio): void {
  if (!studio.description.trim() || studio.description.length > 2000)
    throw Error('Escribe una descripción de hasta 2000 caracteres.');
  if (studio.whatsapp && !/^\d{8,15}$/.test(studio.whatsapp))
    throw Error('WhatsApp: usa código de país y número, solo dígitos.');
  const ids = new Set<string>();
  for (const s of studio.services) {
    if (
      ids.has(s.id) ||
      !s.name.trim() ||
      s.name.length > 120 ||
      !Number.isInteger(s.minutes) ||
      s.minutes < 15 ||
      s.minutes > 600 ||
      !Number.isFinite(s.price ?? 0) ||
      (s.price ?? 0) < 0 ||
      (s.price ?? 0) > 10000
    )
      throw Error('Revisa los servicios: nombre, duración de 15 a 600 minutos y precio válido.');
    ids.add(s.id);
  }
  const validImage = (url: string): boolean =>
    /^\/figma\/[a-zA-Z0-9._-]+$/.test(url) ||
    /^data:image\/(jpeg|png|webp);base64,[a-zA-Z0-9+/=]+$/.test(url) ||
    /^https:\/\//.test(url);
  if (
    [
      ...studio.gallery,
      ...studio.cover,
      ...studio.preview,
      studio.logo,
      ...studio.services.map((s) => s.image).filter((x): x is string => !!x),
    ].some((url) => !validImage(url))
  )
    throw Error('Imagen no válida.');
  for (const [key, periods] of Object.entries(studio.hours ?? {})) {
    if (!/^[0-6]$/.test(key)) throw Error('Día de la semana no válido.');
    validatePeriods(periods);
  }
  for (const [date, periods] of Object.entries(studio.exceptions ?? {})) {
    if (!isValidDate(date)) throw Error('Fecha especial no válida.');
    validatePeriods(periods);
  }
}
export function validatePeriods(periods: Period[]): void {
  if (periods.length > 4) throw Error('Máximo cuatro intervalos por día.');
  const sorted = [...periods].sort((a, b) => a.open - b.open);
  sorted.forEach((p, i) => {
    if (
      !Number.isInteger(p.open) ||
      !Number.isInteger(p.close) ||
      p.open < 0 ||
      p.close > 1440 ||
      p.open >= p.close ||
      (i > 0 && sorted[i - 1]!.close > p.open)
    )
      throw Error('Los horarios deben estar ordenados, sin superposición y terminar después de iniciar.');
  });
}
export const statusLabels: Record<Appointment['status'], string> = {
  pending: 'Pendiente de aceptación',
  confirmed: 'Confirmada',
  cancelled: 'Cancelada',
  rejected: 'Rechazada',
  completed: 'Atendida',
};

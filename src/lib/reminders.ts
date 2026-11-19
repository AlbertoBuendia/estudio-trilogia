import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { ref, watch } from 'vue';

import { timeLabel } from '../domain/scheduling';
import { demo, myAppointments, refreshCloud, cloudEnabled } from '../state/demo';

export const nativeReminders = Capacitor.isNativePlatform();
export const remindersEnabled = ref(localStorage.getItem('trilogia.reminders') === 'yes');
export const reminderError = ref('');
let queue = Promise.resolve();
async function synchronize(): Promise<void> {
  if (!nativeReminders) return;
  const pending = await LocalNotifications.getPending();
  const ours = pending.notifications.filter((n) => n.extra?.source === 'trilogia');
  if (ours.length) await LocalNotifications.cancel({ notifications: ours.map((n) => ({ id: n.id })) });
  if (!demo.profile || !remindersEnabled.value || (await LocalNotifications.checkPermissions()).display !== 'granted')
    return;
  const appointments = myAppointments.value
    .filter((a) => a.status === 'confirmed')
    .map((a) => ({ a, at: new Date(new Date(`${a.date}T${timeLabel(a.start)}:00-05:00`).getTime() - 3600000) }))
    .filter((x) => x.at.getTime() > Date.now())
    .sort((a, b) => a.at.getTime() - b.at.getTime())
    .slice(0, 60);
  if (appointments.length)
    await LocalNotifications.schedule({
      notifications: appointments.map(({ a, at }, i) => ({
        id: 700000 + i,
        title: 'Estudio Trilogía',
        body: `Tu cita empieza en una hora, a las ${timeLabel(a.start)}.`,
        schedule: { at },
        extra: { source: 'trilogia', appointmentId: a.id },
      })),
    });
}
function enqueue(): Promise<void> {
  queue = queue.catch(() => undefined).then(synchronize);
  return queue;
}
export async function enableReminders(): Promise<void> {
  if (!nativeReminders) throw Error('En la versión web, utiliza Añadir recordatorio al calendario.');
  const permission = await LocalNotifications.requestPermissions();
  if (permission.display !== 'granted')
    throw Error('No se concedió permiso para notificaciones. Puedes activarlo en los ajustes del teléfono.');
  remindersEnabled.value = true;
  localStorage.setItem('trilogia.reminders', 'yes');
  await enqueue();
}
export async function disableReminders(): Promise<void> {
  remindersEnabled.value = false;
  localStorage.removeItem('trilogia.reminders');
  await enqueue();
}
export function bindReminders(): void {
  if (!nativeReminders) return;
  watch(
    () => [demo.profile?.id, myAppointments.value],
    () => {
      void enqueue().catch(() => {
        reminderError.value = 'No se pudieron actualizar los recordatorios del dispositivo.';
      });
    },
    { deep: true, immediate: true },
  );
  void App.addListener('appStateChange', ({ isActive }) => {
    if (isActive) {
      if (cloudEnabled && demo.profile) void refreshCloud().catch(() => undefined);
      void enqueue().catch(() => undefined);
    }
  });
}

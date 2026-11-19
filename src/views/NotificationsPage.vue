<template>
  <ion-page
    ><AppHeader back="/estudios" /><ion-content
      ><main class="page-content">
        <h1>Avisos y recordatorios</h1>
        <section v-if="nativeReminders" class="panel admin-section">
          <h2>Recordatorios en este teléfono</h2>
          <p class="small">
            Aviso una hora antes de tus próximas citas. Abre la app para sincronizar cambios; la puntualidad depende de
            los ajustes del teléfono.
          </p>
          <button class="action-button" @click="toggleReminders">
            {{ remindersEnabled ? 'Desactivar recordatorios' : 'Activar recordatorios' }}
          </button>
          <p v-if="reminderError" role="alert">{{ reminderError }}</p>
          <p v-if="reminderMessage" role="status">{{ reminderMessage }}</p>
        </section>
        <p v-if="!cloudEnabled" class="demo-note">Avisos locales de demostración. No se envían mensajes al teléfono.</p>
        <p v-if="demo.connectionError" role="alert" class="error">{{ demo.connectionError }}</p>
        <section v-if="upcoming.length" class="panel admin-section">
          <h2>Tus próximas citas</h2>
          <p v-for="a in upcoming" :key="a.id">
            {{ a.date }} · {{ timeLabel(a.start) }} · {{ a.serviceName
            }}<button class="text-button" @click="calendar(a)">Añadir recordatorio al calendario</button>
          </p>
          <p class="small">
            El archivo incluye un aviso una hora antes. Revisa su importación y permisos en tu calendario.
          </p>
        </section>
        <p v-if="!myNotices.length">No tienes notificaciones nuevas.</p>
        <article v-for="n in myNotices" :key="n.id" class="panel admin-section">
          <span class="status">{{ n.read ? 'Leída' : 'Nueva' }}</span>
          <p>{{ n.message }}</p>
          <button v-if="!n.read" class="text-button" @click="mark(n.id)">Marcar como leída</button>
        </article>
        <p v-if="error" class="error" role="alert">{{ error }}</p>
      </main></ion-content
    ><AppFooter
  /></ion-page>
</template>
<script setup lang="ts">
import { computed, ref } from 'vue';
import { IonPage, IonContent } from '@ionic/vue';
import AppHeader from '../components/AppHeader.vue';
import AppFooter from '../components/AppFooter.vue';
import { myNotices, myAppointments, markNotice, cloudEnabled, demo } from '../state/demo';
import { timeLabel, type Appointment } from '../domain/scheduling';
import { nativeReminders, remindersEnabled, reminderError, enableReminders, disableReminders } from '../lib/reminders';
const reminderMessage = ref('');
async function toggleReminders() {
  try {
    if (remindersEnabled.value) await disableReminders();
    else await enableReminders();
    reminderMessage.value = remindersEnabled.value
      ? 'Recordatorios activados para las citas que faltan más de una hora.'
      : 'Recordatorios desactivados.';
  } catch (e) {
    reminderMessage.value = e instanceof Error ? e.message : 'No se pudo cambiar el permiso.';
  }
}
const error = ref('');
const upcoming = computed(() =>
  myAppointments.value.filter(
    (a) => a.status === 'confirmed' && new Date(`${a.date}T${timeLabel(a.start)}:00-05:00`).getTime() > Date.now(),
  ),
);
async function mark(id: string) {
  try {
    await markNotice(id);
  } catch {
    error.value = 'No se pudo actualizar. Intenta nuevamente.';
  }
}
function calendar(a: Appointment) {
  const escape = (value: string) =>
    value.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/;/g, '\\;').replace(/,/g, '\\,');
  const stamp = (d: Date) =>
    d
      .toISOString()
      .replace(/[-:]/g, '')
      .replace(/\.\d{3}/, '');
  const start = new Date(`${a.date}T${timeLabel(a.start)}:00-05:00`);
  const content = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Estudio Trilogia//Citas//ES',
    'BEGIN:VEVENT',
    `UID:${a.id}@estudio-trilogia`,
    `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(new Date(start.getTime() + a.minutes * 60000))}`,
    `SUMMARY:${escape(a.serviceName)}`,
    'BEGIN:VALARM',
    'TRIGGER:-PT1H',
    'ACTION:DISPLAY',
    'DESCRIPTION:Tu cita comienza en una hora',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
  const url = URL.createObjectURL(new Blob([content], { type: 'text/calendar' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'cita-trilogia.ics';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
</script>

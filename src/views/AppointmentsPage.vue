<template>
  <ion-page
    ><AppHeader back="/estudios" /><ion-content
      ><main class="page-content appointments-page">
        <h1>Mis citas</h1>
        <p class="muted">Un momento para ti, un espacio reservado.</p>
        <div class="filter-tabs" role="group" aria-label="Filtrar citas">
          <button :class="{ selected: filter === 'upcoming' }" @click="filter = 'upcoming'">Próximas</button
          ><button :class="{ selected: filter === 'history' }" @click="filter = 'history'">Historial</button>
        </div>
        <section v-if="!filtered.length" class="panel empty-state">
          <ion-icon :icon="calendarOutline" />
          <h2>{{ filter === 'upcoming' ? 'Tu próximo momento te espera' : 'Todavía no hay historial' }}</h2>
          <p>
            {{
              filter === 'upcoming'
                ? 'Elige un estudio y encuentra un horario para ti.'
                : 'Aquí encontrarás tus citas anteriores y canceladas.'
            }}
          </p>
          <ion-button class="pink-button" router-link="/estudios">Explorar estudios</ion-button>
        </section>
        <article v-for="appointment in filtered" :key="appointment.id" class="panel appointment-card">
          <div class="appointment-heading">
            <img :src="studioById(appointment.studioId)?.logo" alt="" />
            <div>
              <span class="eyebrow">{{ studioById(appointment.studioId)?.name }}</span>
              <h2>{{ appointment.serviceName }}</h2>
            </div>
          </div>
          <p><ion-icon :icon="calendarOutline" />{{ formatDate(appointment.date) }}</p>
          <p>
            <ion-icon :icon="timeOutline" />{{ timeLabel(appointment.start) }} –
            {{ timeLabel(appointment.start + appointment.minutes) }}
          </p>
          <p v-if="appointment.notes" class="muted">{{ appointment.notes }}</p>
          <span class="status" :class="{ cancelled: appointment.status === 'cancelled' }">{{
            statusLabels[appointment.status]
          }}</span><button
            v-if="['confirmed', 'pending'].includes(appointment.status) && !isPast(appointment)"
            class="text-button cancel-button"
            @click="cancel(appointment)"
          >
            Cancelar cita
          </button>
        </article>
        <p v-if="!cloudEnabled" class="demo-note">
          Estas citas se guardan solo en este dispositivo y no son reservas reales.
        </p>
      </main></ion-content
    ><AppFooter
  /></ion-page>
</template>
<script setup lang="ts">
import { computed, ref } from 'vue';
import { IonPage, IonContent, IonButton, IonIcon, alertController, onIonViewWillEnter } from '@ionic/vue';
import { calendarOutline, timeOutline } from 'ionicons/icons';
import AppHeader from '../components/AppHeader.vue';
import AppFooter from '../components/AppFooter.vue';
import { studioById } from '../data/studios';
import { myAppointments, cancelAppointment, cloudEnabled } from '../state/demo';
import { timeLabel, type Appointment } from '../domain/scheduling';
import { statusLabels } from '../domain/management';
const filter = ref('upcoming');
const now = ref(Date.now());
onIonViewWillEnter(() => (now.value = Date.now()));
const isPast = (a: Appointment) =>
  new Date(`${a.date}T${timeLabel(a.start + a.minutes)}:00-05:00`).getTime() < now.value;
const filtered = computed(() =>
  myAppointments.value.filter((a) =>
    filter.value === 'upcoming'
      ? ['confirmed', 'pending'].includes(a.status) && !isPast(a)
      : ['cancelled', 'rejected', 'completed'].includes(a.status) || isPast(a),
  ),
);
const formatDate = (date: string) =>
  new Intl.DateTimeFormat('es-EC', { timeZone: 'America/Guayaquil', dateStyle: 'long' }).format(
    new Date(`${date}T12:00:00-05:00`),
  );
async function cancel(a: Appointment) {
  const alert = await alertController.create({
    header: '¿Cancelar esta cita?',
    message: 'El horario volverá a estar disponible.',
    buttons: [
      { text: 'Conservar', role: 'cancel' },
      {
        text: 'Cancelar cita',
        role: 'confirm',
        handler: () => {
          cancelAppointment(a.id).catch(async () => {
            const error = await alertController.create({
              header: 'No se pudo cancelar',
              message: 'Inténtalo de nuevo.',
              buttons: ['Aceptar'],
            });
            await error.present();
          });
        },
      },
    ],
  });
  await alert.present();
}
</script>

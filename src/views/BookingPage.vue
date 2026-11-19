<template>
  <ion-page
    ><AppHeader :back="`/estudios/${studio?.id}`" /><ion-content
      ><main v-if="studio" class="page-content booking-page">
        <template v-if="success"
          ><section class="panel success-panel">
            <ion-icon :icon="checkmarkCircleOutline" />
            <h1>{{ cloudEnabled ? '¡Tu cita está lista!' : '¡Tu cita de prueba está lista!' }}</h1>
            <p>{{ success.serviceName }}</p>
            <p>{{ studio.name }} · {{ dateLabel(success.date) }}</p>
            <strong>{{ timeLabel(success.start) }} – {{ timeLabel(success.start + success.minutes) }}</strong>
            <p v-if="!cloudEnabled" class="demo-note">
              Esta reserva es una simulación local. No se ha enviado al estudio.
            </p>
            <ion-button class="pink-button" expand="block" router-link="/mis-citas">Ver mis citas</ion-button
            ><ion-button fill="clear" router-link="/estudios">Explorar estudios</ion-button>
          </section></template
        >
        <form v-else class="panel booking-form" @submit.prevent="submit">
          <img class="booking-logo" :src="studio.logo" :alt="studio.name" />
          <h1>Reserva tu momento</h1>
          <p class="muted">{{ studio.name }} · {{ studio.owner }}</p>
          <label>Tu nombre<input :value="demo.profile?.name" readonly /></label
          ><label
            >¿Qué servicio quieres?<select v-model="serviceId" required>
              <option value="" disabled>Selecciona un servicio</option>
              <option v-for="service in studio.services" :key="service.id" :value="service.id">
                {{ service.name }}
              </option>
            </select></label
          >
          <p v-if="service" class="duration"><ion-icon :icon="timeOutline" />Duración: {{ service.minutes }} minutos</p>
          <fieldset class="date-field">
            <legend>Elige una fecha</legend>
            <ion-datetime
              presentation="date"
              locale="es-EC"
              :first-day-of-week="1"
              :value="date"
              :min="today"
              :max="maxDate"
              :show-default-title="false"
              :is-date-enabled="dateEnabled"
              @ion-change="changeDate"
            />
          </fieldset>
          <fieldset v-if="service" class="slots-field">
            <legend>Horarios para {{ dateLabel(date) }}</legend>
            <p class="muted small">Hora de Ecuador · Gris: no disponible</p>
            <div class="slots">
              <button
                v-for="slot in availableSlots"
                :key="slot.start"
                type="button"
                :disabled="!slot.available"
                :class="{ selected: selectedTime === slot.start }"
                :aria-pressed="selectedTime === slot.start"
                @click="selectedTime = slot.start"
              >
                {{ slot.label }}
              </button>
            </div>
            <p v-if="!availableSlots.some((s) => s.available)" class="empty-inline">
              No hay horarios disponibles para este servicio. Elige otra fecha.
            </p>
          </fieldset>
          <p v-else class="muted">Selecciona un servicio para consultar sus horarios.</p>
          <label
            >Detalles extra (opcional)<textarea
              v-model="notes"
              placeholder="¿Hay algo que debamos saber?"
              maxlength="500"
              rows="3"
            />
          </label>
          <p v-if="selectedTime !== null && service" class="reservation-summary">
            Tu cita: {{ timeLabel(selectedTime) }} – {{ timeLabel(selectedTime + service.minutes) }}
          </p>
          <p v-if="!cloudEnabled" class="demo-note">
            Reserva de demostración. Los horarios y las duraciones están pendientes de confirmación con el estudio.
          </p>
          <p v-if="error" role="alert" class="error">{{ error }}</p>
          <ion-button
            class="pink-button"
            type="submit"
            expand="block"
            :disabled="busy || !service || selectedTime === null"
            >{{ busy ? 'Guardando…' : cloudEnabled ? 'Reservar cita' : 'Reservar cita de prueba' }}</ion-button
          >
        </form>
      </main></ion-content
    ><AppFooter
  /></ion-page>
</template>
<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { IonPage, IonContent, IonButton, IonIcon, IonDatetime, onIonViewWillEnter } from '@ionic/vue';
import { checkmarkCircleOutline, timeOutline } from 'ionicons/icons';
import AppHeader from '../components/AppHeader.vue';
import AppFooter from '../components/AppFooter.vue';
import { studioById } from '../data/studios';
import { demo, reserve, cloudEnabled } from '../state/demo';
import { todayInQuito, timeLabel, type Appointment } from '../domain/scheduling';
import { studioSlots, hoursFor } from '../domain/management';
const route = useRoute();
const studioId = ref(String(route.params.id));
const studio = computed(() => studioById(studioId.value));
const serviceId = ref('');
const service = computed(() => studio.value?.services.find((s) => s.id === serviceId.value));
const today = ref(todayInQuito());
const date = ref(today.value);
const maxDate = computed(() => `${Number(today.value.slice(0, 4)) + 1}-12-31`);
const selectedTime = ref<number | null>(null);
const notes = ref('');
const error = ref('');
const busy = ref(false);
const success = ref<Appointment | null>(null);
const now = ref(new Date());
const availableSlots = computed(() =>
  studio.value && service.value
    ? studioSlots(studio.value, date.value, service.value.minutes, demo.appointments, now.value)
    : [],
);
onIonViewWillEnter(() => {
  studioId.value = String(route.params.id);
  today.value = todayInQuito();
  date.value = today.value;
  serviceId.value = String(route.query.servicio || '');
  selectedTime.value = null;
  success.value = null;
  error.value = '';
  notes.value = '';
  now.value = new Date();
});
watch([date, serviceId], () => {
  selectedTime.value = null;
  error.value = '';
  now.value = new Date();
});
function dateLabel(value: string) {
  return new Intl.DateTimeFormat('es-EC', { timeZone: 'America/Guayaquil', day: 'numeric', month: 'long' }).format(
    new Date(`${value}T12:00:00-05:00`),
  );
}
function dateEnabled(value: string) {
  return !!studio.value && hoursFor(studio.value, value.slice(0, 10)).length > 0;
}
function changeDate(event: CustomEvent) {
  if (typeof event.detail.value === 'string') date.value = event.detail.value.slice(0, 10);
}
async function submit() {
  if (!studio.value || selectedTime.value === null) return;
  busy.value = true;
  error.value = '';
  try {
    success.value = await reserve(studio.value.id, serviceId.value, date.value, selectedTime.value, notes.value);
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'No se pudo guardar la reserva.';
    now.value = new Date();
    selectedTime.value = null;
  } finally {
    busy.value = false;
  }
}
</script>


<template>
  <ion-page>
    <AppHeader back="/estudios" />

    <ion-content>
      <main ref="adminMain" class="page-content admin-page">
        <p class="eyebrow">ESTUDIO TRILOGÍA · ADMINISTRACIÓN</p>

        <h1>{{ isGeneralAdmin ? 'Administrador general' : own?.name }}</h1>

        <section v-if="isGeneralAdmin" class="panel admin-section">
          <label>
            Emprendimiento a administrar
            <select
              :value="managedStudio"
              :disabled="busy"
              @change="selectManagedStudio"
            >
              <option v-for="s in studios" :key="s.id" :value="s.id">
                {{ s.name }}
              </option>
            </select>
          </label>

          <p class="small">
            Aplica a servicios, fotos, horarios e ingresos.
            La agenda y los avisos son compartidos.
          </p>
        </section>

        <p class="muted">{{ demo.profile?.name }}</p>

        <p v-if="!cloudEnabled" class="demo-note">
          Simulación local de administradora.
          Los cambios no se comparten con otros dispositivos.
        </p>

        <p v-if="demo.connectionError" role="alert" class="error">
          {{ demo.connectionError }}
        </p>

        <div
          class="admin-tabs"
          role="group"
          aria-label="Panel administrativo"
        >
          <button
            v-for="item in tabs"
            :key="item.id"
            :class="{ selected: tab === item.id }"
            @click="tab = item.id"
          >
            {{ item.label }}
          </button>
        </div>

        <p
          v-if="message"
          role="status"
          :class="failed ? 'error' : 'success-message'"
        >
          {{ message }}
        </p>

        <!-- AGENDA ADMINISTRATIVA -->

        <template v-if="tab === 'agenda'">
          <section class="panel admin-section">
            <h2>Agenda compartida</h2>

            <p class="small">
              {{
                isGeneralAdmin
                  ? 'Consulta y administra las citas de los tres estudios.'
                  : 'Consulta los tres estudios. Solo puedes modificar las citas de tu área.'
              }}
            </p>

            <label>
              Fecha de agenda
              <input
                v-model="agendaDate"
                type="date"
                required
              />
            </label>

            <label>
              Estudio de agenda
              <select v-model="agendaStudio">
                <option value="">Todos los estudios</option>

                <option
                  v-for="s in studios"
                  :key="s.id"
                  :value="s.id"
                >
                  {{ s.name }}
                </option>
              </select>
            </label>

            <button
              class="action-button"
              @click="showBooking = !showBooking"
            >
              {{
                showBooking
                  ? 'Cerrar formulario'
                  : 'Agendar para un cliente'
              }}
            </button>
          </section>

          <!-- FORMULARIO NUEVA CITA -->

          <form
            v-if="showBooking"
            class="panel admin-section"
            @submit.prevent="createBooking"
          >
            <h2>Nueva cita</h2>

            <label>
              Estudio destinatario

              <select
                v-model="bookingStudio"
                @change="
                  bookingService = '';
                  bookingStart = '';
                "
              >
                <option
                  v-for="s in studios"
                  :key="s.id"
                  :value="s.id"
                >
                  {{ s.name }}
                </option>
              </select>
            </label>

            <label>
              Servicio solicitado

              <select
                v-model="bookingService"
                required
                @change="bookingStart = ''"
              >
                <option value="" disabled>Selecciona</option>

                <option
                  v-for="s in target?.services"
                  :key="s.id"
                  :value="s.id"
                >
                  {{ s.name }} · {{ s.minutes }} min
                </option>
              </select>
            </label>

            <label>
              Fecha de nueva cita

              <input
                v-model="bookingDate"
                type="date"
                :min="todayInQuito()"
                required
                @change="bookingStart = ''"
              />
            </label>

            <label>
              Hora disponible

              <select v-model="bookingStart" required>
                <option value="" disabled>
                  Selecciona un horario
                </option>

                <option
                  v-for="slot in bookingSlots"
                  :key="slot.start"
                  :value="String(slot.start)"
                  :disabled="!slot.available"
                >
                  {{ slot.label }}
                  {{ slot.available ? '' : ' · Ocupado' }}
                </option>
              </select>
            </label>

            <label>
              Nombre del cliente

              <input
                v-model="clientName"
                required
                maxlength="80"
              />
            </label>

            <label>
              Teléfono del cliente

              <input
                v-model="clientPhone"
                type="tel"
                required
                maxlength="20"
              />
            </label>

            <label>
              Nota de la cita

              <textarea
                v-model="bookingNotes"
                maxlength="500"
              />
            </label>

            <p
              v-if="!isGeneralAdmin && bookingStudio !== own?.id"
              class="demo-note"
            >
              La responsable recibirá una solicitud.
              El horario quedará bloqueado mientras decide aceptar o rechazar.
            </p>

            <button class="action-button" :disabled="busy">
              {{
                isGeneralAdmin || bookingStudio === own?.id
                  ? 'Guardar cita'
                  : 'Enviar solicitud'
              }}
            </button>
          </form>

          <p v-if="!agenda.length" class="empty-inline">
            No hay citas para los filtros seleccionados.
          </p>

          <!-- TARJETAS DE CITAS -->

          <article
            v-for="a in agenda"
            :key="a.id"
            :id="`agenda-cita-${a.id}`"
            class="panel admin-section agenda-card"
            :class="{
              'notice-selected': selectedAppointmentId === a.id
            }"
          >
            <p
              v-if="selectedAppointmentId === a.id"
              class="notice-selected-label"
            >
              Cita seleccionada desde Avisos
            </p>

            <span class="eyebrow">
              {{ studioById(a.studioId)?.name }}
            </span>

            <h2>
              {{ timeLabel(a.start) }} –
              {{ timeLabel(a.start + a.minutes) }}
            </h2>

            <div class="agenda-identity">
              <strong>{{ a.name }}</strong>
              <p>{{ a.serviceName }}</p>
            </div>

            <p class="status">
              {{ statusLabels[a.status] }}
            </p>

            <p v-if="a.requestedByStudio" class="small">
              Registrada por
              {{ studioById(a.requestedByStudio)?.name }}
            </p>

            <p v-if="a.phone">{{ a.phone }}</p>

            <p v-if="a.notes">{{ a.notes }}</p>

            <div
              v-if="canManage(a.studioId)"
              class="action-row"
            >
              <template v-if="a.status === 'pending'">
                <button
                  :disabled="busy"
                  @click="act(a.id, 'accept')"
                >
                  Aceptar solicitud
                </button>

                <button
                  :disabled="busy"
                  @click="confirmChange(a, 'reject')"
                >
                  Rechazar solicitud
                </button>
              </template>

              <template
                v-if="
                  a.status === 'confirmed' ||
                  a.status === 'pending'
                "
              >
                <button
                  @click="
                    moveId = a.id;
                    moveDate = a.date;
                    moveTime = timeLabel(a.start);
                  "
                >
                  Reprogramar
                </button>

                <button
                  :disabled="busy"
                  @click="confirmChange(a, 'cancel')"
                >
                  Cancelar
                </button>
              </template>

              <button
                v-if="a.status === 'confirmed'"
                :disabled="busy"
                @click="openCheckout(a)"
              >
                Marcar atendida
              </button>
            </div>

            <p
              v-if="paymentFor(a.id)"
              class="payment-summary"
            >
              Cobrado:
              {{ money(paymentFor(a.id)!.amount) }} ·
              {{ paymentFor(a.id)!.method }}
            </p>

            <!-- REGISTRO DE ATENCION Y COBRO -->

            <form
              v-if="
                canManage(a.studioId) &&
                checkoutId === a.id &&
                a.status === 'confirmed'
              "
              class="checkout-form"
              aria-label="Cobro de la cita"
              @submit.prevent="checkout(a.id)"
            >
              <h3>¿Cuánto cobraste por esta cita?</h3>

              <p class="small">
                {{ a.serviceName }}.
                El valor real puede ser diferente al precio del servicio.
              </p>

              <label>
                Valor cobrado (USD)

                <input
                  v-model="checkoutAmount"
                  type="number"
                  inputmode="decimal"
                  min="0.01"
                  max="10000"
                  step="0.01"
                  required
                />
              </label>

              <label>
                Medio de pago de la cita

                <select v-model="checkoutMethod">
                  <option>Efectivo</option>
                  <option>Transferencia</option>
                  <option>Tarjeta</option>
                </select>
              </label>

              <p
                v-if="checkoutError"
                role="alert"
                class="error"
              >
                {{ checkoutError }}
              </p>

              <button
                class="action-button"
                :disabled="busy"
              >
                {{
                  busy
                    ? 'Guardando…'
                    : 'Confirmar atención y cobro'
                }}
              </button>

              <button
                type="button"
                class="text-button"
                :disabled="busy"
                @click="checkoutId = ''"
              >
                Volver sin guardar
              </button>
            </form>

            <!-- REPROGRAMAR CITA -->

            <form
              v-if="
                canManage(a.studioId) &&
                moveId === a.id
              "
              class="inline-form"
              @submit.prevent="move(a.id)"
            >
              <label>
                Nueva fecha

                <input
                  v-model="moveDate"
                  type="date"
                  required
                  :min="todayInQuito()"
                />
              </label>

              <label>
                Nueva hora

                <input
                  v-model="moveTime"
                  type="time"
                  step="1800"
                  required
                />
              </label>

              <button
                class="action-button"
                :disabled="busy"
              >
                Guardar nuevo horario
              </button>

              <button
                type="button"
                class="text-button"
                @click="moveId = ''"
              >
                Cerrar
              </button>
            </form>
          </article>
        </template>

        <!-- CATALOGO DE SERVICIOS -->

        <template v-if="tab === 'catalogo' && draft">
          <form
            class="panel admin-section"
            @submit.prevent="save"
          >
            <h2>Información del estudio</h2>

            <label>
              Descripción

              <textarea
                v-model="draft.description"
                rows="5"
                maxlength="2000"
                required
              />
            </label>

            <label>
              Frase del estudio

              <input
                v-model="draft.quote"
                maxlength="200"
              />
            </label>

            <label>
              WhatsApp del estudio

              <input
                v-model="draft.whatsapp"
                placeholder="593… (código de país, solo números)"
                maxlength="15"
              />
            </label>

            <button
              class="action-button"
              :disabled="busy"
            >
              Guardar cambios
            </button>
          </form>

          <section class="panel admin-section">
            <h2>Servicios</h2>

            <p class="small">
              Los cambios se publican al pulsar Guardar cambios.
              Quitar un servicio no borra sus citas anteriores.
            </p>

            <article
              v-for="(s, i) in draft.services"
              :key="s.id"
              class="service-editor"
            >
              <label>
                Nombre del servicio

                <input
                  v-model="s.name"
                  required
                  maxlength="120"
                />
              </label>

              <div class="two-fields">
                <label>
                  Duración (min)

                  <input
                    v-model.number="s.minutes"
                    type="number"
                    min="15"
                    max="600"
                    step="5"
                  />
                </label>

                <label>
                  Precio (USD)

                  <input
                    v-model.number="s.price"
                    type="number"
                    min="0"
                    max="10000"
                    step="0.01"
                  />
                </label>
              </div>

              <img
                v-if="s.image"
                :src="s.image"
                class="editor-photo"
                alt="Foto del servicio"
              />

              <label>
                Foto del servicio

                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  @change="photo($event, 'service', i)"
                />
              </label>

              <button
                v-if="s.image"
                class="text-button"
                @click="s.image = ''"
              >
                Quitar foto del servicio
              </button>

              <button
                class="danger-button"
                @click="removeService(i)"
              >
                Quitar servicio
              </button>
            </article>

            <button
              class="action-button secondary"
              @click="
                draft.services.push({
                  id: cryptoId(),
                  name: '',
                  minutes: 30,
                  price: 0
                })
              "
            >
              Agregar servicio
            </button>

            <button
              class="action-button"
              :disabled="busy"
              @click="save"
            >
              Guardar cambios
            </button>
          </section>
        </template>

        <!-- FOTOGRAFIAS -->

        <template v-if="tab === 'fotos' && draft">
          <section class="panel admin-section">
            <h2>Portada del estudio</h2>

            <div
              v-for="(src, i) in draft.cover"
              :key="i"
              class="photo-editor"
            >
              <img :src="src" alt="Portada actual" />

              <label>
                Cambiar portada {{ i + 1 }}

                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  @change="photo($event, 'cover', i)"
                />
              </label>
            </div>

            <h2>Galería</h2>

            <p class="small">
              Las fotos se comprimen antes de guardarse.
              Sube únicamente imágenes que tengas permiso de publicar.
            </p>

            <label>
              Agregar fotos

              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                @change="photo($event, 'gallery')"
              />
            </label>

            <div class="admin-gallery">
              <div
                v-for="(src, i) in draft.gallery"
                :key="`${i}-${src.slice(-20)}`"
              >
                <img
                  :src="src"
                  :alt="`Foto ${i + 1}`"
                />

                <button
                  :aria-label="`Quitar foto ${i + 1}`"
                  @click="draft.gallery.splice(i, 1)"
                >
                  Quitar
                </button>
              </div>
            </div>

            <button
              class="action-button"
              :disabled="busy"
              @click="save"
            >
              Guardar cambios
            </button>
          </section>
        </template>

        <!-- HORARIOS -->

        <template v-if="tab === 'horarios' && draft">
          <section class="panel admin-section">
            <h2>Horario semanal</h2>

            <p class="small">
              Puedes tener varios intervalos al día, por ejemplo
              antes y después del almuerzo.
              Un día sin intervalos permanece cerrado.
            </p>

            <div
              v-for="(day, i) in days"
              :key="day"
              class="day-editor"
            >
              <h3>{{ day }}</h3>

              <div
                v-for="(period, index) in draft.hours![String(i)]"
                :key="index"
                class="period-editor"
              >
                <input
                  :aria-label="`Apertura ${day} ${index + 1}`"
                  type="time"
                  step="1800"
                  :value="timeLabel(period.open)"
                  @input="
                    period.open = fromTime(
                      ($event.target as HTMLInputElement).value
                    )
                  "
                />

                <span>–</span>

                <input
                  :aria-label="`Cierre ${day} ${index + 1}`"
                  type="time"
                  step="1800"
                  :value="timeLabel(period.close)"
                  @input="
                    period.close = fromTime(
                      ($event.target as HTMLInputElement).value
                    )
                  "
                />

                <button
                  :aria-label="`Quitar intervalo ${day} ${index + 1}`"
                  @click="
                    draft.hours![String(i)]!.splice(index, 1)
                  "
                >
                  ×
                </button>
              </div>

              <button
                class="text-button"
                @click="
                  draft.hours![String(i)]!.push({
                    open: 540,
                    close: 1080
                  })
                "
              >
                Agregar intervalo
              </button>

              <span
                v-if="!draft.hours![String(i)]!.length"
                class="small"
              >
                · Cerrado
              </span>
            </div>

            <h2>Feriados y fechas especiales</h2>

            <label>
              Fecha especial

              <input
                v-model="specialDate"
                type="date"
                :min="todayInQuito()"
              />
            </label>

            <button
              class="action-button secondary"
              @click="addException"
            >
              Agregar fecha especial
            </button>

            <div
              v-for="(periods, date) in draft.exceptions"
              :key="date"
              class="day-editor"
            >
              <h3>{{ date }}</h3>

              <p v-if="!periods.length" class="small">
                Cerrado todo el día
              </p>

              <div
                v-for="(period, index) in periods"
                :key="index"
                class="period-editor"
              >
                <input
                  aria-label="Apertura especial"
                  type="time"
                  :value="timeLabel(period.open)"
                  @input="
                    period.open = fromTime(
                      ($event.target as HTMLInputElement).value
                    )
                  "
                />

                <span>–</span>

                <input
                  aria-label="Cierre especial"
                  type="time"
                  :value="timeLabel(period.close)"
                  @input="
                    period.close = fromTime(
                      ($event.target as HTMLInputElement).value
                    )
                  "
                />

                <button @click="periods.splice(index, 1)">
                  ×
                </button>
              </div>

              <div class="action-row">
                <button
                  @click="
                    periods.push({
                      open: 540,
                      close: 780
                    })
                  "
                >
                  Agregar intervalo especial
                </button>

                <button
                  @click="delete draft.exceptions![date]"
                >
                  Volver al horario semanal
                </button>
              </div>
            </div>

            <button
              class="action-button"
              :disabled="busy"
              @click="save"
            >
              Guardar horarios
            </button>
          </section>
        </template>

        <!-- INGRESOS -->

        <template v-if="tab === 'ingresos'">
          <section class="panel admin-section">
            <h2>Ingresos de {{ own?.name }}</h2>

            <label>
              Mes del informe

              <input
                v-model="incomeMonth"
                type="month"
              />
            </label>

            <div class="income-total">
              {{ money(incomeTotal) }}
            </div>

            <p class="small">
              Cobros registrados · {{ payments.length }} transacciones.

              {{
                isGeneralAdmin
                  ? 'Selecciona un estudio para consultar sus ingresos.'
                  : 'Cada estudio ve únicamente sus ingresos.'
              }}
            </p>

            <button
              class="action-button secondary"
              @click="exportCsv"
            >
              Exportar CSV
            </button>
          </section>

          <form
            class="panel admin-section"
            @submit.prevent="pay"
          >
            <h2>Registrar cobro</h2>

            <label>
              Cita atendida

              <select
                v-model="paymentAppointment"
                required
              >
                <option value="" disabled>
                  Selecciona una cita sin cobro
                </option>

                <option
                  v-for="a in unpaid"
                  :key="a.id"
                  :value="a.id"
                >
                  {{ a.date }} ·
                  {{ a.name }} ·
                  {{ a.serviceName }}
                </option>
              </select>
            </label>

            <label>
              Importe recibido (USD)

              <input
                v-model.number="amount"
                type="number"
                min="0.01"
                max="10000"
                step="0.01"
                required
              />
            </label>

            <label>
              Medio de pago

              <select v-model="method">
                <option>Efectivo</option>
                <option>Transferencia</option>
                <option>Tarjeta</option>
              </select>
            </label>

            <button
              class="action-button"
              :disabled="busy"
            >
              Registrar ingreso
            </button>
          </form>

          <article
            v-for="p in payments"
            :key="p.id"
            class="panel admin-section"
          >
            <strong>
              {{ money(p.amount) }} · {{ p.method }}
            </strong>

            <p>
              {{
                new Date(p.createdAt).toLocaleString(
                  'es-EC',
                  { timeZone: 'America/Guayaquil' }
                )
              }}
            </p>

            <p>
              {{
                demo.appointments.find(
                  (a) => a.id === p.appointmentId
                )?.name
              }}
            </p>
          </article>
        </template>

        <!-- AVISOS INTERNOS -->

        <template v-if="tab === 'avisos'">
          <h2>Notificaciones internas</h2>

          <p v-if="!myNotices.length">
            Todavía no hay notificaciones.
          </p>

          <article
            v-for="n in myNotices"
            :key="n.id"
            class="panel admin-section"
          >
            <span class="status">
              {{ n.read ? 'Leída' : 'Nueva' }}
            </span>

            <p>{{ n.message }}</p>

            <button
              v-if="!n.read"
              class="text-button"
              @click="run(() => markNotice(n.id))"
            >
              Marcar como leída
            </button>
          </article>
        </template>
      </main>
    </ion-content>

    <AppFooter />
  </ion-page>
</template>

<script setup lang="ts">
import {
  computed,
  nextTick,
  ref,
  watch
} from 'vue';

import { useRoute } from 'vue-router';

import {
  IonPage,
  IonContent,
  onIonViewWillEnter,
  onIonViewDidEnter,
  onIonViewWillLeave,
  alertController
} from '@ionic/vue';

import AppHeader from '../components/AppHeader.vue';
import AppFooter from '../components/AppFooter.vue';

import {
  studios,
  studioById,
  type Studio
} from '../data/studios';

import {
  todayInQuito,
  timeLabel,
  type Appointment
} from '../domain/scheduling';

import {
  studioSlots,
  statusLabels
} from '../domain/management';

import {
  demo,
  cloudEnabled,
  isGeneralAdmin,
  saveStudio,
  staffReserve,
  changeAppointment,
  recordPayment,
  completeAndCharge,
  uploadPhoto,
  myNotices,
  markNotice
} from '../state/demo';

// NAVEGACION DESDE AVISOS

const route = useRoute();

const adminMain = ref<HTMLElement | null>(null);

const selectedAppointmentId = ref('');

let adminViewActive = false;

// ADMINISTRADOR GENERAL Y PERMISOS

const managedStudio = ref('marcel');

const own = computed(() =>
  studioById(
    isGeneralAdmin.value
      ? managedStudio.value
      : (demo.profile?.studioId ?? '')
  )
);

const canManage = (studioId: string) =>
  isGeneralAdmin.value ||
  demo.profile?.studioId === studioId;

const tabs = [
  { id: 'agenda', label: 'Agenda' },
  { id: 'catalogo', label: 'Servicios' },
  { id: 'fotos', label: 'Fotos' },
  { id: 'horarios', label: 'Horarios' },
  { id: 'ingresos', label: 'Ingresos' },
  { id: 'avisos', label: 'Avisos' }
];

const tab = ref('agenda');

const draft = ref<Studio>();

const message = ref('');

const failed = ref(false);

const busy = ref(false);

const days = [
  'Domingo',
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado'
];

function loadDraft() {
  if (!own.value) {
    draft.value = undefined;
    return;
  }

  draft.value = JSON.parse(
    JSON.stringify(own.value)
  );

  draft.value!.hours ??= Object.fromEntries(
    days.map((_, i) => [
      String(i),
      i === 0
        ? []
        : [{ open: 540, close: own.value!.close }]
    ])
  );

  draft.value!.exceptions ??= {};
}

onIonViewWillEnter(loadDraft);

watch(
  () => own.value?.id,
  loadDraft,
  { immediate: true }
);

// AGENDA

const agendaDate = ref(todayInQuito());

const agendaStudio = ref('');

const agenda = computed(() =>
  demo.appointments
    .filter(
      (a) =>
        a.date === agendaDate.value &&
        (
          !agendaStudio.value ||
          a.studioId === agendaStudio.value
        )
    )
    .sort((a, b) => a.start - b.start)
);

// NUEVA RESERVA

const showBooking = ref(false);

const bookingStudio = ref('marcel');

const bookingService = ref('');

const bookingDate = ref(todayInQuito());

const bookingStart = ref('');

const clientName = ref('');

const clientPhone = ref('');

const bookingNotes = ref('');

const target = computed(() =>
  studioById(bookingStudio.value)
);

const bookingSlots = computed(() =>
  target.value
    ? studioSlots(
        target.value,
        bookingDate.value,
        target.value.services.find(
          (s) => s.id === bookingService.value
        )?.minutes ?? 30,
        demo.appointments
      )
    : []
);

async function run(action: () => Promise<void>) {
  if (busy.value) return;

  busy.value = true;
  message.value = '';
  failed.value = false;

  try {
    await action();

    message.value = 'Cambios guardados.';
  } catch (e) {
    failed.value = true;

    message.value =
      e instanceof Error
        ? e.message
        : 'No se pudo guardar.';
  } finally {
    busy.value = false;
  }
}

async function createBooking() {
  await run(async () => {
    await staffReserve(
      bookingStudio.value,
      bookingService.value,
      bookingDate.value,
      Number(bookingStart.value),
      clientName.value,
      clientPhone.value,
      bookingNotes.value
    );

    agendaDate.value = bookingDate.value;

    showBooking.value = false;

    bookingStart.value = '';

    clientName.value = '';

    clientPhone.value = '';
  });
}

// GUARDAR INFORMACION

async function save() {
  await run(async () => {
    if (!draft.value) return;

    draft.value.preview =
      draft.value.gallery.slice(0, 3);

    await saveStudio(draft.value);

    loadDraft();
  });
}

const cryptoId = () => crypto.randomUUID();

const fromTime = (value: string) => {
  const [h, m] = value.split(':').map(Number);

  return h! * 60 + m!;
};

// ELIMINAR SERVICIOS

async function removeService(index: number) {
  const editedDraft = draft.value;

  const alert = await alertController.create({
    header: '¿Quitar este servicio?',

    message:
      'Dejará de estar disponible para nuevas reservas cuando guardes los cambios. Sus citas anteriores se conservan.',

    buttons: [
      {
        text: 'Conservar',
        role: 'cancel'
      },
      {
        text: 'Quitar',
        handler: () => {
          if (draft.value === editedDraft) {
            draft.value?.services.splice(index, 1);
          }
        }
      }
    ]
  });

  await alert.present();
}

// SUBIR FOTOGRAFIAS

async function photo(
  event: Event,
  kind: string,
  index = 0
) {
  const input =
    event.target as HTMLInputElement;

  const files =
    Array.from(input.files ?? []);

  await run(async () => {
    for (const file of files) {
      const url = await uploadPhoto(
        file,
        own.value!.id
      );

      if (kind === 'gallery') {
        draft.value!.gallery.push(url);
      } else if (kind === 'cover') {
        draft.value!.cover[index] = url;
      } else {
        draft.value!.services[index]!.image = url;
      }
    }
  });

  if (!failed.value) {
    message.value =
      'Foto preparada. Pulsa Guardar cambios para publicarla.';
  }

  input.value = '';
}

// FECHAS ESPECIALES

const specialDate = ref('');

function addException() {
  if (specialDate.value && draft.value) {
    draft.value.exceptions![specialDate.value] = [];
  }
}

// ATENCION Y COBRO

const checkoutId = ref('');

const checkoutAmount = ref('');

const checkoutMethod = ref('Efectivo');

const checkoutError = ref('');

const paymentFor = (id: string) =>
  demo.payments.find(
    (p) =>
      p.appointmentId === id &&
      canManage(p.studioId)
  );

function openCheckout(a: Appointment) {
  checkoutId.value = a.id;

  checkoutAmount.value = '';

  checkoutMethod.value = 'Efectivo';

  checkoutError.value = '';

  moveId.value = '';
}

async function checkout(id: string) {
  if (busy.value) return;

  busy.value = true;

  checkoutError.value = '';

  message.value = '';

  try {
    await completeAndCharge(
      id,
      Number(checkoutAmount.value),
      checkoutMethod.value
    );

    checkoutId.value = '';

    failed.value = false;

    message.value =
      'Cita atendida e ingreso registrado.';
  } catch (e) {
    checkoutError.value =
      e instanceof Error
        ? e.message
        : 'No se pudo guardar el cobro.';
  } finally {
    busy.value = false;
  }
}

// REPROGRAMAR

const moveId = ref('');

const moveDate = ref('');

const moveTime = ref('');

async function move(id: string) {
  await run(async () => {
    await changeAppointment(
      id,
      'move',
      moveDate.value,
      fromTime(moveTime.value)
    );

    agendaDate.value = moveDate.value;

    moveId.value = '';
  });
}

// GESTIONAR CITAS

async function act(
  id: string,
  operation: 'accept' | 'reject' | 'cancel' | 'complete'
) {
  await run(() =>
    changeAppointment(id, operation)
  );
}

async function confirmChange(
  a: Appointment,
  operation: 'cancel' | 'reject'
) {
  const alert = await alertController.create({
    header:
      operation === 'cancel'
        ? '¿Cancelar cita?'
        : '¿Rechazar solicitud?',

    message:
      'Se liberará el horario y se registrará una notificación.',

    buttons: [
      {
        text: 'Volver',
        role: 'cancel'
      },
      {
        text: 'Confirmar',
        handler: () => {
          void act(a.id, operation);
        }
      }
    ]
  });

  await alert.present();
}

// INGRESOS

const incomeMonth = ref(
  todayInQuito().slice(0, 7)
);

const paymentAppointment = ref('');

const amount = ref(0);

const method = ref('Efectivo');

const payments = computed(() =>
  demo.payments.filter(
    (p) =>
      p.studioId === own.value?.id &&
      todayInQuito(
        new Date(p.createdAt)
      ).startsWith(incomeMonth.value)
  )
);

const incomeTotal = computed(() =>
  payments.value.reduce(
    (sum, p) => sum + p.amount,
    0
  )
);

const unpaid = computed(() =>
  demo.appointments.filter(
    (a) =>
      a.studioId === own.value?.id &&
      a.status === 'completed' &&
      !demo.payments.some(
        (p) => p.appointmentId === a.id
      )
  )
);

// CAMBIAR ESTUDIO ADMINISTRADO

function selectManagedStudio(event: Event) {
  const select =
    event.target as HTMLSelectElement;

  const next = select.value;

  if (
    busy.value ||
    !isGeneralAdmin.value ||
    !studioById(next)
  ) {
    select.value = managedStudio.value;

    return;
  }

  if (
    next !== managedStudio.value &&
    draft.value &&
    own.value
  ) {
    const original = JSON.parse(
      JSON.stringify(own.value)
    );

    original.hours ??= Object.fromEntries(
      days.map((_, i) => [
        String(i),
        i === 0
          ? []
          : [{ open: 540, close: own.value!.close }]
      ])
    );

    original.exceptions ??= {};

    if (
      JSON.stringify(draft.value) !==
        JSON.stringify(original) &&
      !window.confirm(
        'Hay cambios sin guardar. ¿Cambiar de estudio y descartarlos?'
      )
    ) {
      select.value = managedStudio.value;

      return;
    }
  }

  managedStudio.value = next;

  paymentAppointment.value = '';

  amount.value = 0;

  specialDate.value = '';

  message.value = '';

  failed.value = false;
}

watch(paymentAppointment, (id) => {
  amount.value =
    demo.appointments.find(
      (a) => a.id === id
    )?.price ?? 0;
});

const money = (value: number) =>
  new Intl.NumberFormat('es-EC', {
    style: 'currency',
    currency: 'USD'
  }).format(value);

async function pay() {
  await run(async () => {
    await recordPayment(
      paymentAppointment.value,
      amount.value,
      method.value
    );

    paymentAppointment.value = '';

    amount.value = 0;
  });
}

// EXPORTAR INGRESOS

function exportCsv() {
  const lines = [
    ['Fecha', 'Importe USD', 'Medio'],

    ...payments.value.map((p) => [
      p.createdAt,
      String(p.amount),
      p.method
    ])
  ];

  const url = URL.createObjectURL(
    new Blob(
      [
        '\uFEFF' +
        lines
          .map((row) =>
            row
              .map(
                (v) =>
                  '"' +
                  v.replaceAll('"', '""') +
                  '"'
              )
              .join(',')
          )
          .join('\r\n')
      ],
      {
        type: 'text/csv;charset=utf-8'
      }
    )
  );

  const link = document.createElement('a');

  link.href = url;

  link.download =
    `ingresos-${own.value?.id}-${incomeMonth.value}.csv`;

  link.click();

  setTimeout(
    () => URL.revokeObjectURL(url),
    1000
  );
}

// ==========================================
// NUEVA FUNCION: ABRIR CITA DESDE AVISOS
// ==========================================

async function openAppointmentFromNotice() {
  if (
    !adminViewActive ||
    route.path !== '/administracion'
  ) {
    return;
  }

  const id = route.query.cita;

  selectedAppointmentId.value = '';

  if (typeof id !== 'string' || !id) {
    return;
  }

  // Buscar la cita mediante su identificador.

  const appointment = demo.appointments.find(
    (a) => a.id === id
  );

  // Comprobar que el trabajador tenga permisos.

  if (
    !appointment ||
    !canManage(appointment.studioId)
  ) {
    failed.value = true;

    message.value =
      'No se encontró la cita o no tienes permiso para gestionarla.';

    return;
  }

  message.value = '';

  failed.value = false;

  // Abrir automáticamente la pestaña Agenda.

  tab.value = 'agenda';

  // Seleccionar la fecha correspondiente.

  agendaDate.value = appointment.date;

  // Seleccionar el estudio correspondiente.

  agendaStudio.value = appointment.studioId;

  // Cerrar el formulario de nueva cita.

  showBooking.value = false;

  // Resaltar la cita seleccionada.

  selectedAppointmentId.value = appointment.id;

  // Esperar a que Vue actualice la pantalla.

  await nextTick();

  if (
    !adminViewActive ||
    route.path !== '/administracion' ||
    selectedAppointmentId.value !== id ||
    route.query.cita !== id
  ) {
    return;
  }

  // Buscar la tarjeta y desplazarse hasta ella.

  const card =
    adminMain.value?.querySelector<HTMLElement>(
      `#${CSS.escape(`agenda-cita-${id}`)}`
    );

  card?.scrollIntoView({
    behavior: 'smooth',
    block: 'center'
  });
}

// Ejecutar al ingresar al panel administrativo.

onIonViewDidEnter(() => {
  adminViewActive = true;

  void openAppointmentFromNotice();
});

// Detectar cuando se abandona la pantalla.

onIonViewWillLeave(() => {
  adminViewActive = false;
});

// Detectar cambios de la cita en la ruta.

watch(
  () => [
    route.path,
    route.query.cita
  ],
  () => {
    if (
      adminViewActive &&
      route.path === '/administracion'
    ) {
      void openAppointmentFromNotice();
    }
  },
  {
    flush: 'post'
  }
);
</script>

<style scoped>
/* Resaltar la cita abierta desde Avisos */

.agenda-card.notice-selected {
  outline: 2px solid #a32160;
  outline-offset: -2px;
  scroll-margin: 16px;
}

.notice-selected-label {
  color: #8b2355;
  font-size: 12px;
  font-weight: 600;
  margin: 0 0 8px;
}
</style>

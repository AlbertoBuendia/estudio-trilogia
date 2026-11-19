<template>
  <ion-page
    ><AppHeader :back="section === 'detalle' ? '/estudios' : `/estudios/${studio?.id}`" /><ion-content
      ><main v-if="studio" class="page-content studio-page">
        <article class="panel studio-panel">
          <StudioHeading :studio="studio" />
          <p v-if="section === 'detalle'" class="studio-description">{{ studio.description }}</p>
          <template v-if="section === 'servicios'"
            ><h2 class="section-heading"><ion-icon :icon="heartOutline" />Servicios</h2>
            <ul class="service-list">
              <li v-for="service in studio.services" :key="service.id">
                <router-link :to="`/estudios/${studio.id}/reservar?servicio=${service.id}`"
                  ><img v-if="service.image" :src="service.image" alt="" class="service-image" />{{ service.name
                  }}<span v-if="service.price"> ${{ service.price.toFixed(2) }}</span
                  ><ion-icon :icon="chevronForwardOutline"
                /></router-link>
              </li></ul></template
          ><template v-if="section === 'galeria'"
            ><h2 class="section-heading"><ion-icon :icon="imageOutline" />Galería</h2>
            <div class="gallery-grid" :class="studio.id">
              <button
                v-for="(src, i) in studio.gallery"
                :key="src"
                :aria-label="`Ampliar imagen ${i + 1} de ${studio.name}`"
                @click="selectedPhoto = src"
              >
                <img :src="src" :alt="`${studio.name}, trabajo ${i + 1}`" loading="lazy" />
              </button></div
          ></template>
        </article>
        <template v-if="section === 'detalle'"
          ><blockquote>“{{ studio.quote }}”</blockquote>
          <div class="feature-grid">
            <router-link :to="`/estudios/${studio.id}/servicios`" class="panel feature"
              ><h2><ion-icon :icon="heartOutline" />Servicios</h2>
              <ul>
                <li v-for="service in studio.services.slice(0, 3)" :key="service.id">{{ service.name }}</li>
              </ul>
              <span>Ver más…</span></router-link
            ><button class="panel feature" @click="showHours">
              <h2><ion-icon :icon="alarmOutline" />Horarios</h2>
              <p>Consultar horario semanal y fechas especiales</p></button
            ><router-link :to="`/estudios/${studio.id}/galeria`" class="panel feature"
              ><h2><ion-icon :icon="imageOutline" />Galería</h2>
              <div class="preview-photos">
                <img v-for="src in studio.preview.filter(Boolean)" :key="src" :src="src" alt="Trabajo del estudio" />
              </div>
              <span class="more">Ver fotos →</span></router-link
            ><button class="panel feature" @click="showContact">
              <h2><ion-icon :icon="mailOutline" />Contacto</h2>
              <div class="contact-icons">
                <img
                  v-for="name in ['imgImage2', 'imgImage3', 'imgImage4', 'imgImage5']"
                  :key="name"
                  :src="asset('33:738', name)"
                  alt=""
                />
              </div>
              <span>Consultar contacto</span>
            </button>
          </div>
          <p class="owner">Te atiende {{ studio.owner }}</p></template
        >
      </main>
      <ion-modal :is-open="!!selectedPhoto" @did-dismiss="selectedPhoto = ''"
        ><ion-header
          ><ion-toolbar
            ><ion-title>Galería</ion-title
            ><ion-buttons slot="end"
              ><ion-button @click="selectedPhoto = ''">Cerrar</ion-button></ion-buttons
            ></ion-toolbar
          ></ion-header
        ><ion-content class="photo-modal"
          ><img :src="selectedPhoto" alt="Trabajo del estudio ampliado" /></ion-content></ion-modal></ion-content
    ><AppFooter
  /></ion-page>
</template>
<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRoute } from 'vue-router';
import {
  IonPage,
  IonContent,
  IonIcon,
  IonModal,
  IonHeader,
  IonToolbar,
  IonTitle,
  IonButtons,
  IonButton,
  alertController,
  onIonViewWillEnter,
} from '@ionic/vue';
import { heartOutline, imageOutline, alarmOutline, mailOutline, chevronForwardOutline } from 'ionicons/icons';
import AppHeader from '../components/AppHeader.vue';
import AppFooter from '../components/AppFooter.vue';
import StudioHeading from '../components/StudioHeading.vue';
import { studioById, asset } from '../data/studios';
import { timeLabel } from '../domain/scheduling';
const route = useRoute();
const studioId = ref(String(route.params.id));
const studio = computed(() => studioById(studioId.value));
const section = ref(String(route.params.section || 'detalle'));
const selectedPhoto = ref('');
onIonViewWillEnter(() => {
  studioId.value = String(route.params.id);
  section.value = String(route.params.section || 'detalle');
  selectedPhoto.value = '';
});
async function showHours() {
  const alert = await alertController.create({
    header: 'Horario semanal',
    message:
      ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado']
        .map(
          (day, i) =>
            day +
            ': ' +
            (studio.value?.hours?.[String(i)] ?? (i === 0 ? [] : [{ open: 540, close: studio.value!.close }]))
              .map((p) => timeLabel(p.open) + '–' + timeLabel(p.close))
              .join(', '),
        )
        .join('; ') + '. Las excepciones por fecha se aplican en el calendario de reservas.',
    buttons: ['Entendido'],
  });
  await alert.present();
}
async function showContact() {
  if (studio.value?.whatsapp) {
    window.open(
      `https://wa.me/${studio.value.whatsapp}?text=${encodeURIComponent('Hola, quisiera información sobre ' + studio.value.name)}`,
      '_blank',
      'noopener,noreferrer',
    );
    return;
  }

  const alert = await alertController.create({
    header: 'Contacto del estudio',
    message:
      'Estamos preparando los datos de contacto. Los enlaces de WhatsApp y redes se habilitarán cuando confirmemos los números y perfiles oficiales.',
    buttons: ['Entendido'],
  });
  await alert.present();
}
</script>

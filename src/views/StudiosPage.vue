<template>
  <ion-page
    ><AppHeader /><ion-content
      ><main class="page-content studios-page">
        <h1 class="sr-only">Elige tu estudio</h1>
        <router-link v-for="studio in studios" :key="studio.id" :to="`/estudios/${studio.id}`" class="studio-card panel"
          ><div class="cover-pair" :class="studio.id">
            <img
              v-for="(src, index) in studio.cover"
              :key="src"
              :src="src"
              :alt="`${studio.name}: trabajo ${index + 1}`"
            /><img class="cover-badge" :src="studio.logo" alt="" />
          </div>
          <div class="card-copy">
            <h2>{{ studio.name }}</h2>
            <p>{{ descriptions[studio.id] }}</p>
          </div></router-link
        >
        <p class="local-caption">Explora nuestros tres espacios de belleza.</p>
      </main></ion-content
    ><AppFooter
  /></ion-page>
</template>
<script setup lang="ts">
import { IonPage, IonContent } from '@ionic/vue';
import AppHeader from '../components/AppHeader.vue';
import AppFooter from '../components/AppFooter.vue';
import { studios } from '../data/studios';
const descriptions = {
  marcel: 'Cortes, color, tratamientos y peinados para que tu cabello se vea sano y con estilo.',
  gini: 'Uñas con diseños, maquillaje y cejas para resaltar tu estilo con detalles finos.',
  azura: 'Cuidado facial, tratamientos de piel y masajes para verte bien y sentirte aún mejor.',
};
</script>

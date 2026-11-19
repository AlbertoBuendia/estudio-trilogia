<template>
  <ion-footer class="ion-no-border"
    ><nav class="bottom-nav" aria-label="Navegación principal">
      <router-link to="/estudios" :class="{ active: route.path.startsWith('/estudio') }"
        ><ion-icon :icon="flowerOutline" /><span>Estudios</span></router-link
      ><router-link to="/mis-citas"><ion-icon :icon="calendarOutline" /><span>Mis citas</span></router-link
      ><router-link v-if="isAdmin" to="/administracion"
        ><ion-icon :icon="settingsOutline" /><span>Administrar</span></router-link
      ><router-link to="/avisos"
        ><ion-icon :icon="notificationsOutline" /><span>Avisos{{ unread ? ` (${unread})` : '' }}</span></router-link
      ><router-link to="/perfil"><ion-icon :icon="personOutline" /><span>Mi perfil</span></router-link>
    </nav></ion-footer
  >
</template>
<script setup lang="ts">
import { IonFooter, IonIcon } from '@ionic/vue';
import { flowerOutline, calendarOutline, personOutline, settingsOutline, notificationsOutline } from 'ionicons/icons';
import { useRoute } from 'vue-router';
import { computed } from 'vue';
import { isAdmin, myNotices } from '../state/demo';
const unread = computed(() => myNotices.value.filter((n) => !n.read).length);
const route = useRoute();
</script>

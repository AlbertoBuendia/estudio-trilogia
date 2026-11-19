<template>
  <ion-header class="ion-no-border"
    ><ion-toolbar
      ><div class="app-header">
        <router-link v-if="back" :to="back" class="round-button" aria-label="Volver"
          ><ion-icon :icon="arrowBackOutline" /></router-link
        ><span v-else class="header-spacer" /><router-link to="/estudios" aria-label="Ir a estudios"
          ><BrandLogos /></router-link
        ><router-link to="/perfil" class="avatar" aria-label="Mi perfil">{{
          demo.profile?.name.charAt(0).toUpperCase() || 'T'
        }}</router-link>
      </div></ion-toolbar
    ></ion-header
  >
</template>
<script setup lang="ts">
import { IonHeader, IonToolbar, IonIcon } from '@ionic/vue';
import { arrowBackOutline } from 'ionicons/icons';
import BrandLogos from './BrandLogos.vue';
import { demo } from '../state/demo';
defineProps<{ back?: string }>();
</script>

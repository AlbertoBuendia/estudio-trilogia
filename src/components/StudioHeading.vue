<template>
  <div
    class="studio-heading"
    :class="{ photographic: studio.background }"
    :style="
      studio.background ? { backgroundImage: `linear-gradient(#31122255,#31122255),url(${studio.background})` } : {}
    "
  >
    <img class="studio-logo" :src="studio.logo" :alt="studio.name" />
    <div>
      <h1>{{ studio.name }}</h1>
      <p>{{ studio.subtitle }}</p>
      <ion-button v-if="reserveButton" class="pink-button" :router-link="`/estudios/${studio.id}/reservar`"
        >Reservar</ion-button
      ><small v-else>{{ studio.owner }}</small>
    </div>
  </div>
</template>
<script setup lang="ts">
import { IonButton } from '@ionic/vue';
import type { Studio } from '../data/studios';
withDefaults(defineProps<{ studio: Studio; reserveButton?: boolean }>(), { reserveButton: true });
</script>

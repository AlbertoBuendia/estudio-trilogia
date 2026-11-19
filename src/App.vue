<template>
  <ion-app>
    <div v-if="demo.connectionError" role="alert" class="connection-banner">{{ demo.connectionError }}</div>
    <ion-router-outlet />
  </ion-app>
</template>

<script setup lang="ts">
import { IonApp, IonRouterOutlet } from '@ionic/vue';
import { demo } from './state/demo';
</script>

<template>
  <ion-page
    ><ion-content :fullscreen="true"
      ><main class="welcome">
        <img
          v-for="(photo, i) in photos"
          :key="photo"
          class="welcome-photo"
          :class="`photo-${i}`"
          :src="asset('33:77', photo)"
          alt=""
        />
        <div class="welcome-copy">
          <h1>Estudio Trilogía</h1>
          <p>Tu belleza ya está ahí…<br />nosotros la realzamos</p>
          <ion-button class="pink-button begin-button" router-link="/acceso">COMENZAR</ion-button>
        </div>
      </main></ion-content
    ></ion-page
  >
</template>
<script setup lang="ts">
import { IonPage, IonContent, IonButton } from '@ionic/vue';
import { asset } from '../data/studios';
const photos = [
  'imgEllipse8',
  'imgEllipse4',
  'imgEllipse7',
  'imgEllipse9',
  'imgEllipse13',
  'imgEllipse11',
  'imgEllipse12',
  'imgEllipse2',
  'imgEllipse10',
  'imgEllipse5',
];
</script>

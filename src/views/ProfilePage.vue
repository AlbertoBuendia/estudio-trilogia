<template>
  <ion-page
    ><AppHeader back="/estudios" /><ion-content
      ><main class="page-content profile-page">
        <div class="profile-avatar" aria-hidden="true">{{ demo.profile?.name.charAt(0).toUpperCase() }}</div>
        <h1>Mi perfil</h1>
        <form class="panel profile-form" @submit.prevent="save">
          <label>Nombre de usuario<input v-model="name" required maxlength="80" autocomplete="name" /></label
          ><label>Correo electrónico<input :value="demo.profile?.email || 'Acceso de visitante'" readonly /></label
          ><label
            >Número de teléfono<input
              v-model="phone"
              type="tel"
              maxlength="20"
              autocomplete="tel"
              placeholder="Añade un teléfono de prueba"
          /></label>
          <p v-if="message" role="status" :class="{ error: failed }">{{ message }}</p>
          <ion-button class="pink-button" type="submit" expand="block">Guardar</ion-button>
        </form>
        <p v-if="!cloudEnabled" class="demo-note">
          Perfil de prueba almacenado en este dispositivo. No uses información sensible.
        </p>
        <button class="text-button logout" @click="signOut"><ion-icon :icon="logOutOutline" />Cerrar sesión</button>
      </main></ion-content
    ><AppFooter
  /></ion-page>
</template>
<script setup lang="ts">
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { IonPage, IonContent, IonButton, IonIcon, onIonViewWillEnter } from '@ionic/vue';
import { logOutOutline } from 'ionicons/icons';
import AppHeader from '../components/AppHeader.vue';
import AppFooter from '../components/AppFooter.vue';
import { demo, updateProfile, logout, cloudEnabled } from '../state/demo';
const router = useRouter();
const name = ref('');
const phone = ref('');
const message = ref('');
const failed = ref(false);
onIonViewWillEnter(() => {
  name.value = demo.profile?.name || '';
  phone.value = demo.profile?.phone || '';
  message.value = '';
});
async function save() {
  try {
    await updateProfile(name.value, phone.value);
    message.value = 'Perfil guardado.';
    failed.value = false;
  } catch (e) {
    message.value = e instanceof Error ? e.message : 'No se pudo guardar.';
    failed.value = true;
  }
}
async function signOut() {
  try {
    await logout();
    await router.replace('/acceso');
  } catch {
    failed.value = true;
    message.value = 'No se pudo cerrar la sesión. Inténtalo de nuevo.';
  }
}
</script>

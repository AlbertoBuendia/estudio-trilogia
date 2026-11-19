<template>
  <ion-page
    ><AppHeader back="/acceso" /><ion-content
      ><main class="page-content">
        <h1>Restablecer contraseña</h1>
        <form class="panel admin-section" @submit.prevent="save">
          <label
            >Nueva contraseña<input
              v-model="password"
              type="password"
              required
              minlength="8"
              maxlength="128"
              autocomplete="new-password" /></label
          ><label
            >Repite la contraseña<input
              v-model="confirm"
              type="password"
              required
              minlength="8"
              maxlength="128"
              autocomplete="new-password"
          /></label>
          <p v-if="message" role="status">{{ message }}</p>
          <button class="action-button" :disabled="busy">Guardar contraseña</button>
        </form>
      </main></ion-content
    ></ion-page
  >
</template>
<script setup lang="ts">
import { ref } from 'vue';
import { IonPage, IonContent } from '@ionic/vue';
import AppHeader from '../components/AppHeader.vue';
import { setNewPassword } from '../state/demo';
const password = ref('');
const confirm = ref('');
const message = ref('');
const busy = ref(false);
async function save() {
  if (password.value !== confirm.value) {
    message.value = 'Las contraseñas no coinciden.';
    return;
  }
  busy.value = true;
  try {
    await setNewPassword(password.value);
    password.value = '';
    confirm.value = '';
    message.value = 'Contraseña actualizada. Ya puedes iniciar sesión.';
  } catch (e) {
    message.value = e instanceof Error ? e.message : 'No se pudo actualizar.';
  } finally {
    busy.value = false;
  }
}
</script>

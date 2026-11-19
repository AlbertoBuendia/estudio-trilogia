<template>
  <ion-page
    ><ion-content
      ><main class="auth-page" :class="{ registration: isRegister }">
        <router-link class="round-button auth-back" to="/bienvenida" aria-label="Volver"
          ><ion-icon :icon="arrowBackOutline" /></router-link
        ><BrandLogos :large="!isRegister" />
        <h1 v-if="isRegister">Crear nueva cuenta</h1>
        <p v-else class="intro">
          Te invitamos a un espacio donde resaltarás tu belleza natural, tu estilo y tu esencia. Elige lo que necesitas
          y siéntete más linda, segura y renovada.
        </p>
        <form class="auth-form panel" @submit.prevent="submit">
          <label v-if="isRegister" class="sr-only" for="name">Nombre de usuario</label
          ><input
            v-if="isRegister"
            id="name"
            v-model="name"
            placeholder="Nombre de usuario"
            autocomplete="name"
            required
            maxlength="80"
          /><label class="sr-only" for="email">Correo electrónico</label
          ><input
            id="email"
            v-model="email"
            placeholder="Correo electrónico"
            type="email"
            autocomplete="email"
            required
            maxlength="120"
          /><label v-if="isRegister" class="sr-only" for="phone">Número de teléfono</label
          ><input
            v-if="isRegister"
            id="phone"
            v-model="phone"
            placeholder="Número de teléfono"
            type="tel"
            autocomplete="tel"
            required
            maxlength="20"
          /><label class="sr-only" for="password">Contraseña</label>
          <div class="password-field">
            <input
              id="password"
              v-model="password"
              placeholder="Contraseña"
              :type="showPassword ? 'text' : 'password'"
              :autocomplete="isRegister ? 'new-password' : 'current-password'"
              :minlength="isRegister ? 8 : 1"
              required
              maxlength="128"
            /><button
              type="button"
              :aria-label="showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'"
              :aria-pressed="showPassword"
              @click="showPassword = !showPassword"
            >
              <ion-icon :icon="showPassword ? eyeOffOutline : eyeOutline" />
            </button>
          </div>
          <p v-if="error" class="error" role="alert">{{ error }}</p>
          <ion-button type="submit" class="pink-button" expand="block" :disabled="busy">{{
            busy ? 'Un momento…' : isRegister ? 'Registrarse' : 'INICIAR'
          }}</ion-button><button v-if="!isRegister" type="button" class="text-button small" @click="resetPassword">
            ¿Olvidaste tu contraseña?
          </button>
        </form>
        <div class="social-divider"><span>O inicia con</span></div>
        <div class="social-buttons">
          <button
            v-for="social in socials"
            :key="social.name"
            :aria-label="`Continuar con ${social.name}`"
            @click="
              unavailable(
                `El acceso con ${social.name} todavía no está conectado. Usa una cuenta de prueba o entra a la demostración.`,
              )
            "
          >
            <img :src="asset('33:630', social.asset)" :alt="social.name" />
          </button>
        </div>
        <aside v-if="!cloudEnabled" class="demo-note">
          <strong>Versión de demostración</strong>
          <p>Las cuentas y citas se guardan solo en este dispositivo. Usa datos y contraseñas de prueba.</p>
          <button class="text-button" @click="guest">Explorar sin registrarme →</button>
        </aside>
        <details v-if="!cloudEnabled" class="demo-admin">
          <summary>Probar como administradora (demostración)</summary>
          <p class="small">Acceso simulado, sin datos reales.</p>
          <button v-for="studio in studios" :key="studio.id" @click="adminGuest(studio.id)">
            {{ studio.owner }} · {{ studio.name }}
          </button>
        </details>
        <p class="auth-switch">
          {{ isRegister ? '¿Ya tienes una cuenta?' : '¿No tienes una cuenta?' }}
          <router-link :to="isRegister ? '/acceso' : '/registro'">{{
            isRegister ? 'Inicia sesión' : 'Regístrate'
          }}</router-link>
        </p>
      </main></ion-content
    ></ion-page
  >
</template>
<script setup lang="ts">
import { ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { IonPage, IonContent, IonButton, IonIcon, alertController, onIonViewWillEnter } from '@ionic/vue';
import { arrowBackOutline, eyeOutline, eyeOffOutline } from 'ionicons/icons';
import BrandLogos from '../components/BrandLogos.vue';
import { asset, studios } from '../data/studios';
import { register, login, enterDemo, enterAdminDemo, cloudEnabled, requestPasswordReset, isAdmin } from '../state/demo';
const route = useRoute();
const router = useRouter();
const isRegister = ref(route.path === '/registro');
const name = ref('');
const email = ref('');
const phone = ref('');
const password = ref('');
const showPassword = ref(false);
const busy = ref(false);
const error = ref('');
const socials = [
  { name: 'Google', asset: 'imgLogoGoogle' },
  { name: 'Facebook', asset: 'imgLogoFacebook' },
  { name: 'Apple', asset: 'imgLogoApple' },
];
onIonViewWillEnter(() => {
  isRegister.value = route.path === '/registro';
  error.value = '';
  password.value = '';
});
async function unavailable(message: string) {
  const alert = await alertController.create({ header: 'Acceso de prueba', message, buttons: ['Entendido'] });
  await alert.present();
}
async function submit() {
  busy.value = true;
  error.value = '';
  try {
    if (isRegister.value) await register(name.value, email.value, phone.value, password.value);
    else await login(email.value, password.value);
    password.value = '';
    await router.replace(isAdmin.value ? '/administracion' : '/estudios');
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'No se pudo acceder. Inténtalo de nuevo.';
  } finally {
    busy.value = false;
  }
}
function adminGuest(id: string) {
  enterAdminDemo(id);
  router.replace('/administracion');
}
async function resetPassword() {
  try {
    await requestPasswordReset(email.value);
    await unavailable('Si existe una cuenta con ese correo, recibirás instrucciones para recuperar el acceso.');
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'No se pudo enviar el correo.';
  }
}
function guest() {
  try {
    enterDemo();
    router.replace('/estudios');
  } catch {
    error.value =
      'No se pudo guardar la sesión de prueba. Comprueba que el almacenamiento del navegador esté habilitado.';
  }
}
</script>

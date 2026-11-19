import { IonicVue } from '@ionic/vue';
import { createApp } from 'vue';

import App from './App.vue';
import { bindReminders } from './lib/reminders';
import router from './router';
import { initializeSession } from './state/demo';

/* Core CSS required for Ionic components to work properly */
import '@ionic/vue/css/core.css';

/* Basic CSS for apps built with Ionic */
import '@ionic/vue/css/normalize.css';
import '@ionic/vue/css/structure.css';
import '@ionic/vue/css/typography.css';

/* Optional CSS utils that can be commented out */
import '@ionic/vue/css/padding.css';
import '@ionic/vue/css/float-elements.css';
import '@ionic/vue/css/text-alignment.css';
import '@ionic/vue/css/text-transformation.css';
import '@ionic/vue/css/flex-utils.css';
import '@ionic/vue/css/display.css';

/**
 * Ionic Dark Mode
 * -----------------------------------------------------
 * For more info, please see:
 * https://ionicframework.com/docs/theming/dark-mode
 */

/* @import '@ionic/vue/css/palettes/dark.always.css'; */
/* @import '@ionic/vue/css/palettes/dark.class.css'; */
import '@fontsource/poppins/400.css';
import '@fontsource/poppins/600.css';
import '@fontsource/poppins/700.css';
import '@fontsource/ponomar/400.css';

/* Theme variables */
import './theme/variables.css';

async function start(): Promise<void> {
  await initializeSession();
  const app = createApp(App).use(IonicVue).use(router);
  await router.isReady();
  app.mount('#app');
  bindReminders();
}
void start();

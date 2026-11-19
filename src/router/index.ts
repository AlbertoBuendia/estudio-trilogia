import { createRouter, createWebHistory } from '@ionic/vue-router';
import type { RouteRecordRaw } from 'vue-router';

import { studioById } from '../data/studios';
import { demo, isAdmin } from '../state/demo';
import HomePage from '../views/HomePage.vue';

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    redirect: '/bienvenida',
  },
  {
    path: '/bienvenida',
    name: 'Home',
    component: HomePage,
  },
  { path: '/home', redirect: '/bienvenida' },
  {
    path: '/administracion',
    component: () => import('../views/AdminPage.vue'),
    meta: { requiresProfile: true, admin: true },
  },
  { path: '/avisos', component: () => import('../views/NotificationsPage.vue'), meta: { requiresProfile: true } },
  { path: '/recuperar', component: () => import('../views/RecoveryPage.vue') },
  { path: '/acceso', component: () => import('../views/AuthPage.vue') },
  { path: '/registro', component: () => import('../views/AuthPage.vue') },
  { path: '/estudios', component: () => import('../views/StudiosPage.vue'), meta: { requiresProfile: true } },
  {
    path: '/estudios/:id/reservar',
    component: () => import('../views/BookingPage.vue'),
    meta: { requiresProfile: true },
  },
  {
    path: '/estudios/:id/:section(servicios|galeria)?',
    component: () => import('../views/StudioPage.vue'),
    meta: { requiresProfile: true },
  },
  { path: '/mis-citas', component: () => import('../views/AppointmentsPage.vue'), meta: { requiresProfile: true } },
  { path: '/perfil', component: () => import('../views/ProfilePage.vue'), meta: { requiresProfile: true } },
  { path: '/:pathMatch(.*)*', redirect: '/bienvenida' },
];

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
});

router.beforeEach((to) => {
  if (to.meta.requiresProfile && !demo.profile) return '/acceso';
  if (to.meta.admin && !isAdmin.value) return '/estudios';
  if (to.params.id && !studioById(String(to.params.id))) return '/estudios';
});
export default router;

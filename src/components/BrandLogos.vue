<template>
  <div class="brand-logos" :class="{ large }" aria-label="Estudio Trilogía">
    <img :src="asset('33:630', 'imgEllipse5')" alt="Marcel Peluquería" /><img
      :src="asset('33:630', 'imgEllipse6')"
      alt="Azura Estética"
    /><img :src="asset('33:630', 'imgEllipse7')" alt="Gini Studio" />
  </div>
</template>
<script setup lang="ts">
import { asset } from '../data/studios';
defineProps<{ large?: boolean }>();
</script>

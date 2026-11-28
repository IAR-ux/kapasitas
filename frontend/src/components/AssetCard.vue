<script setup>
import Icon from "./Icon.vue";
import Scene from "./Scene.vue";
import { rupiah, satuan } from "../lib/format.js";
defineProps({ asset: { type: Object, required: true } });
</script>
<template>
  <RouterLink :to="`/aset/${asset.id}`" class="asset-card">
    <div class="asset-media">
      <img v-if="asset.coverUrl" :src="asset.coverUrl" :alt="asset.title" loading="lazy" />
      <Scene v-else :kategori="asset.category.slug" />
      <span v-if="asset.priceUnit === 'hour'" class="badge">Per jam</span>
    </div>
    <div class="asset-body">
      <div class="cat-label">{{ asset.category.name }}</div>
      <div class="asset-title">{{ asset.title }}</div>
      <div class="muted small row" style="gap: .3rem"><Icon name="pin" :size="14" /> {{ asset.location }}</div>
      <div class="row between" style="margin-top: auto; padding-top: .5rem">
        <div class="price">{{ rupiah(asset.price) }} <small>/ {{ satuan(asset.priceUnit) }}</small></div>
        <span v-if="asset.rating.count" class="stars">★ {{ asset.rating.average }} <span class="muted">({{ asset.rating.count }})</span></span>
      </div>
    </div>
  </RouterLink>
</template>

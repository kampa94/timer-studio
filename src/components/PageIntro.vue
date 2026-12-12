<script setup lang="ts">
defineProps<{
  kicker?: string
  title: string
  lead?: string
}>()
</script>

<template>
  <header class="mb-8">
    <p v-if="kicker" class="kicker">{{ kicker }}</p>
    <h1 class="page-title">{{ title }}</h1>
    <p v-if="lead" class="page-lead">{{ lead }}</p>
  </header>
</template>

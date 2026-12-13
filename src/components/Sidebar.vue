<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { APP_VERSION } from '../version'
import LogoMark from './LogoMark.vue'
import NavIcon from './NavIcon.vue'

defineProps<{ closable?: boolean }>()
const emit = defineEmits<{ navigate: []; close: [] }>()
const route = useRoute()
const closeButton = ref<HTMLButtonElement | null>(null)

const items = [
  { to: '/', label: 'Timer', icon: 'timer' },
  { to: '/storico', label: 'Storico', icon: 'history' },
  { to: '/dashboard', label: 'Dashboard', icon: 'dashboard' },
  { to: '/impostazioni', label: 'Impostazioni', icon: 'settings' },
] as const

const activePath = computed(() => route.path)

function isActive(path: string): boolean {
  if (path === '/') return activePath.value === '/'
  return activePath.value === path || activePath.value.startsWith(`${path}/`)
}

function focusClose(): void {
  closeButton.value?.focus()
}

defineExpose({ focusClose })
</script>

<template>
  <div class="sidebar">
    <div class="flex items-start justify-between gap-2 px-2">
      <RouterLink
        to="/"
        class="brand-link"
        aria-label="Vai alla schermata Timer"
        @click="emit('navigate')"
      >
        <LogoMark />
        <span class="min-w-0">
          <span class="block font-display text-[1.35rem] leading-none tracking-tight">Timer Studio</span>
          <span class="mt-1 block text-sm text-muted">a due contatori</span>
        </span>
      </RouterLink>
      <button
        v-if="closable"
        ref="closeButton"
        type="button"
        class="icon-button"
        aria-label="Chiudi il menu"
        @click="emit('close')"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </div>

    <nav class="mt-8 flex flex-col gap-1" aria-label="Sezioni">
      <RouterLink
        v-for="item in items"
        :key="item.to"
        :to="item.to"
        class="nav-link"
        :class="{ 'nav-link-active': isActive(item.to) }"
        :aria-current="isActive(item.to) ? 'page' : undefined"
        @click="emit('navigate')"
      >
        <NavIcon :name="item.icon" />
        {{ item.label }}
      </RouterLink>
    </nav>

    <p class="mt-auto px-3 pt-8 text-sm text-muted">v{{ APP_VERSION }}</p>
  </div>
</template>

<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { appError, clearError } from '../composables/appError'
import { usePwaInstall } from '../composables/usePwaInstall'
import InstallGuide from './InstallGuide.vue'
import Sidebar from './Sidebar.vue'

const route = useRoute()
const { visible: installGuideVisible, closeGuide } = usePwaInstall()
const open = ref(false)
const drawerNav = ref<{ focusClose: () => void } | null>(null)

watch(() => route.fullPath, () => {
  open.value = false
  closeGuide()
})

watch(open, async (isOpen) => {
  document.body.style.overflow = isOpen ? 'hidden' : ''
  if (!isOpen) return
  await nextTick()
  drawerNav.value?.focusClose()
})

function onKey(event: KeyboardEvent): void {
  if (event.key === 'Escape') open.value = false
}

onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey)
  document.body.style.overflow = ''
})
</script>

<template>
  <div class="app-frame bg-bg text-fg" :class="{ 'has-install-guide': installGuideVisible }">
    <a class="skip-link" href="#contenuto">Vai al contenuto</a>

    <aside class="sidebar-desktop">
      <Sidebar />
    </aside>

    <div class="min-w-0">
      <header class="mobile-bar">
        <button type="button" class="icon-button" aria-label="Apri il menu" @click="open = true">
          <svg viewBox="0 0 24 24" aria-hidden="true" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
            <path d="M4 7h16M4 12h16M4 17h16" />
          </svg>
        </button>
        <p class="font-display text-xl tracking-tight">Timer Studio</p>
        <span class="h-11 w-11" aria-hidden="true" />
      </header>

      <main id="contenuto" tabindex="-1" class="app-content">
        <div v-if="appError" class="error-banner" role="alert">
          <p class="m-0">{{ appError }}</p>
          <button type="button" class="icon-button shrink-0" aria-label="Chiudi l'avviso" @click="clearError">
            <svg viewBox="0 0 24 24" aria-hidden="true" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
        <InstallGuide />
        <router-view v-slot="{ Component }">
          <transition name="page" mode="out-in">
            <component :is="Component" />
          </transition>
        </router-view>
      </main>
    </div>

    <Transition name="drawer">
      <div v-if="open" class="drawer lg:hidden">
        <button type="button" class="drawer-backdrop" aria-label="Chiudi il menu" @click="open = false" />
        <aside class="drawer-panel">
          <Sidebar ref="drawerNav" closable @navigate="open = false" @close="open = false" />
        </aside>
      </div>
    </Transition>
  </div>
</template>

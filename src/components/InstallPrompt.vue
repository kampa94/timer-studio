<script setup lang="ts">
import { computed } from 'vue'
import { useInstallPrompt } from '../composables/useInstallPrompt'

const {
  platform,
  visible,
  nativeInstallAvailable,
  iosOtherBrowser,
  dismiss,
  install,
} = useInstallPrompt()

const showNativeButton = computed(() => nativeInstallAvailable.value && platform.value !== 'ios')
const showAndroidSteps = computed(() => {
  if (platform.value === 'android') return !nativeInstallAvailable.value
  return platform.value === 'other'
})
const showIosSteps = computed(() => platform.value === 'ios' || platform.value === 'other')
</script>

<template>
  <section
    v-if="visible"
    id="install-app"
    class="install-card panel"
    aria-labelledby="install-title"
  >
    <div class="install-top">
      <h2 id="install-title" class="install-title">Installa l'app</h2>
      <button type="button" class="install-dismiss" @click="dismiss">
        Non mostrare più
      </button>
    </div>
    <p class="install-lead">A tutto schermo, anche offline.</p>

    <button
      v-if="showNativeButton"
      type="button"
      class="btn btn-primary install-action"
      @click="install"
    >
      Installa app
    </button>

    <div v-if="showAndroidSteps">
      <p v-if="platform === 'other'" class="kicker mt-4">Android</p>
      <ol class="install-steps">
        <li>
          <span class="install-index" aria-hidden="true">1</span>
          <span>Apri il menu del browser</span>
        </li>
        <li>
          <span class="install-index" aria-hidden="true">2</span>
          <span>Tocca <strong>Installa app</strong> o <strong>Aggiungi a schermata Home</strong></span>
        </li>
      </ol>
    </div>

    <div v-if="showIosSteps">
      <p v-if="platform === 'other'" class="kicker mt-4">iPhone e iPad</p>
      <ol class="install-steps">
        <li>
          <span class="install-index" aria-hidden="true">1</span>
          <span class="install-step-copy">
            Tocca
            <strong>Condividi</strong>
            <svg viewBox="0 0 24 24" aria-hidden="true" class="install-share" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <path d="M12 15V4" />
              <path d="M8 7.5 12 3.5l4 4" />
              <path d="M6 11v8a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-8" />
            </svg>
          </span>
        </li>
        <li>
          <span class="install-index" aria-hidden="true">2</span>
          <span>Tocca <strong>Aggiungi alla schermata Home</strong></span>
        </li>
      </ol>
      <p v-if="iosOtherBrowser" class="install-note">
        Se non sei in Safari, apri questa pagina in Safari e ripeti i passaggi.
      </p>
    </div>
  </section>
</template>

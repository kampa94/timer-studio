<script setup lang="ts">
import { computed } from 'vue'
import { usePwaInstall } from '../composables/usePwaInstall'

const {
  os,
  iosSafari,
  canNativeInstall,
  prompting,
  visible,
  autoVisible,
  closeGuide,
  dismissForever,
  promptInstall,
} = usePwaInstall()

const showBoth = computed(() => os.value === 'other')
const showIos = computed(() => os.value === 'ios' || showBoth.value)
const showAndroid = computed(() => os.value === 'android' || showBoth.value)
</script>

<template>
  <section
    v-if="visible"
    id="guida-installazione"
    class="install-card panel mb-4"
    aria-labelledby="guida-installazione-titolo"
    tabindex="-1"
  >
    <p class="kicker">Schermata Home</p>
    <h2 id="guida-installazione-titolo" class="install-title">Installa Timer Studio</h2>
    <p class="install-lead">A schermo intero, anche senza rete.</p>

    <div v-if="showIos" class="install-block">
      <h3 v-if="showBoth">iPhone e iPad</h3>
      <ol class="install-steps">
        <li>
          <span class="install-index">1</span>
          <span>
            Tocca
            <strong>Condividi</strong>
            <svg class="install-share-icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <path d="M12 16V4" />
              <path d="M7.5 8.5 12 4l4.5 4.5" />
              <path d="M6 12.5V18a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-5.5" />
            </svg>
            in Safari.
          </span>
        </li>
        <li>
          <span class="install-index">2</span>
          <span>Tocca <strong>Aggiungi alla schermata Home</strong>, poi <strong>Aggiungi</strong>.</span>
        </li>
      </ol>
      <p v-if="os === 'ios' && !iosSafari" class="install-note">
        Su iPhone e iPad questi passaggi funzionano in Safari. Apri questa pagina in Safari e ripeti i due tocchi.
      </p>
    </div>

    <div v-if="showAndroid" class="install-block">
      <h3 v-if="showBoth">Android</h3>
      <template v-if="canNativeInstall">
        <button
          type="button"
          class="btn btn-primary"
          :class="showBoth ? 'mt-3' : ''"
          :disabled="prompting"
          @click="promptInstall"
        >
          Installa app
        </button>
        <p class="install-note">Il browser chiede conferma e aggiunge l'icona alla schermata Home.</p>
      </template>
      <ol v-else class="install-steps">
        <li>
          <span class="install-index">1</span>
          <span>Apri il menu del browser, quello con i tre puntini.</span>
        </li>
        <li>
          <span class="install-index">2</span>
          <span>Tocca <strong>Installa app</strong> o <strong>Aggiungi a schermata Home</strong>.</span>
        </li>
      </ol>
    </div>

    <div class="install-actions">
      <button v-if="autoVisible" type="button" class="install-text-button" @click="dismissForever">
        Non mostrare più
      </button>
      <button v-else type="button" class="install-text-button" @click="closeGuide">
        Chiudi
      </button>
    </div>
  </section>
</template>

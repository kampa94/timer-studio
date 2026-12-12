<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import DurationField from '../components/DurationField.vue'
import PageIntro from '../components/PageIntro.vue'
import { usePwaInstall } from '../composables/usePwaInstall'
import { useSettings } from '../composables/useSettings'
import { MIN_DURATION_MINUTES, joinMinutes, splitMinutes } from '../domain/duration'

const { settings, status, setTheme, setDefaultDurationMinutes } = useSettings()
const { openGuide } = usePwaInstall()
const hours = ref(3)
const minutes = ref(0)
let syncing = false

watch(
  () => settings.value.defaultDurationMinutes,
  (value) => {
    syncing = true
    const parts = splitMinutes(value)
    hours.value = parts.hours
    minutes.value = parts.minutes
    syncing = false
  },
  { immediate: true },
)

watch([hours, minutes], () => {
  if (syncing) return
  const total = joinMinutes(hours.value, minutes.value)
  if (total < MIN_DURATION_MINUTES || total === settings.value.defaultDurationMinutes) return
  void setDefaultDurationMinutes(total)
})

async function onShowInstall(): Promise<void> {
  openGuide()
  await nextTick()
  const guide = document.getElementById('guida-installazione')
  if (!guide) return
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  guide.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
  guide.focus()
}
</script>

<template>
  <section>
    <PageIntro
      kicker="Dispositivo"
      title="Impostazioni"
      lead="La durata predefinita e il tema restano salvati solo su questo dispositivo."
    />

    <div>
      <p class="kicker">Durata predefinita</p>
      <p class="mt-2 text-sm text-muted">Usata come punto di partenza ogni volta che prepari una sessione.</p>
      <div class="mt-3">
        <DurationField
          v-model:hours="hours"
          v-model:minutes="minutes"
          :min-minutes="MIN_DURATION_MINUTES"
        />
      </div>
    </div>

    <div class="mt-8">
      <p id="tema-label" class="kicker">Tema</p>
      <div class="segment mt-3 max-w-md" role="radiogroup" aria-labelledby="tema-label">
        <button
          type="button"
          role="radio"
          :aria-checked="settings.theme === 'light'"
          :class="{ 'segment-active': settings.theme === 'light' }"
          @click="setTheme('light')"
        >
          Chiaro
        </button>
        <button
          type="button"
          role="radio"
          :aria-checked="settings.theme === 'dark'"
          :class="{ 'segment-active': settings.theme === 'dark' }"
          @click="setTheme('dark')"
        >
          Scuro
        </button>
      </div>
    </div>

    <div class="mt-8">
      <p class="kicker">Installazione</p>
      <p class="mt-2 max-w-xl text-sm text-muted">
        Aggiungi Timer Studio alla schermata Home. Le istruzioni restano qui anche dopo aver chiuso l'avviso.
      </p>
      <button type="button" class="btn btn-secondary mt-4 max-w-md" @click="onShowInstall">
        Mostra istruzioni di installazione
      </button>
    </div>

    <p class="mt-4 min-h-6 text-sm text-muted" role="status">{{ status }}</p>
  </section>
</template>

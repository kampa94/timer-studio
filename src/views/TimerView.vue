<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import CloseFab from '../components/CloseFab.vue'
import CounterCard from '../components/CounterCard.vue'
import DurationField from '../components/DurationField.vue'
import PageIntro from '../components/PageIntro.vue'
import SplitBar from '../components/SplitBar.vue'
import SubjectField from '../components/SubjectField.vue'
import TotalClock from '../components/TotalClock.vue'
import { useSessions } from '../composables/useSessions'
import { useSettings } from '../composables/useSettings'
import { useTimer } from '../composables/useTimer'
import { durationToMs, joinMinutes, splitMinutes } from '../domain/duration'
import { countdownCaption, displaySubject, formatClock, formatDateTime, formatSignedClock, scartoPhrase } from '../domain/format'
import { buildRingSlices } from '../domain/ring'

const { settings } = useSettings()
const { active, summary, snapshot, busy, nowMs, startNew, pause, resume, close, dismissSummary } = useTimer()
const { subjects, refresh } = useSessions()

const subject = ref('')
const hours = ref(3)
const minutes = ref(0)
const durationTouched = ref(false)

watch(
  () => settings.value.defaultDurationMinutes,
  (value) => {
    if (durationTouched.value) return
    const parts = splitMinutes(value)
    hours.value = parts.hours
    minutes.value = parts.minutes
  },
  { immediate: true },
)

onMounted(() => {
  void refresh()
})

const plannedMinutes = computed(() => joinMinutes(hours.value, minutes.value))
const tooShort = computed(() => plannedMinutes.value < 1)
const ringSlices = computed(() => {
  const session = active.value
  if (!session) return []
  return buildRingSlices(session.segments, session.startedAt, session.plannedDurationMs, nowMs.value)
})
const toggleLabel = computed(() => {
  const phase = snapshot.value?.phase
  if (phase === 'pause') return 'Riprendi'
  if (phase === 'study') return 'Pausa'
  return 'Start'
})

function resetDraft(): void {
  const parts = splitMinutes(settings.value.defaultDurationMinutes)
  hours.value = parts.hours
  minutes.value = parts.minutes
  subject.value = ''
  durationTouched.value = false
}

async function onStart(): Promise<void> {
  if (tooShort.value || busy.value) return
  await startNew({
    subject: subject.value,
    plannedDurationMs: durationToMs(plannedMinutes.value),
  })
  resetDraft()
}

async function onClose(): Promise<void> {
  await close()
  await refresh()
}

async function onToggle(): Promise<void> {
  const phase = snapshot.value?.phase
  if (phase === 'study') await pause()
  else if (phase === 'pause') await resume()
}
</script>

<template>
  <section v-if="active && snapshot" aria-labelledby="timer-heading">
    <p class="kicker">{{ displaySubject(active.subject) }}</p>
    <h1 id="timer-heading" class="sr-only">Timer della sessione</h1>

    <div v-if="snapshot.targetReached" class="bell-banner mt-5" role="status">
      <svg viewBox="0 0 24 24" aria-hidden="true" class="bell-icon h-5 w-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
        <path d="M6 16h12" />
        <path d="M8 16a4 4 0 0 1 8 0" />
        <path d="M12 4v1" />
        <path d="M7.5 9a4.5 4.5 0 0 1 9 0c0 3-1.2 4.2-1.2 6H8.7c0-1.8-1.2-3-1.2-6Z" />
      </svg>
      Obiettivo raggiunto
    </div>

    <div :class="snapshot.targetReached ? 'mt-2' : 'mt-6'">
      <TotalClock
        :time="formatClock(snapshot.totalMs)"
        :target="formatClock(active.plannedDurationMs)"
        :caption="countdownCaption(snapshot.deltaMs)"
        :slices="ringSlices"
      />
    </div>

    <div class="mt-4 grid grid-cols-2 gap-3">
      <CounterCard
        label="Studio effettivo"
        :time="formatClock(snapshot.studyMs)"
        tone="study"
        :active="snapshot.phase === 'study'"
      />
      <CounterCard
        label="Pause"
        :time="formatClock(snapshot.pauseMs)"
        tone="pause"
        :active="snapshot.phase === 'pause'"
      />
    </div>

    <p class="mt-4 text-center text-sm text-muted">Il totale continua anche in pausa, fino alla chiusura.</p>
    <button type="button" class="btn btn-primary mt-4" :disabled="busy" @click="onToggle">
      <svg v-if="snapshot.phase === 'study'" viewBox="0 0 24 24" aria-hidden="true" class="h-5 w-5" fill="currentColor">
        <rect x="6" y="5" width="4" height="14" rx="1.2" />
        <rect x="14" y="5" width="4" height="14" rx="1.2" />
      </svg>
      <svg v-else viewBox="0 0 24 24" aria-hidden="true" class="h-5 w-5" fill="currentColor">
        <path d="M8 5.2v13.6l11-6.8L8 5.2Z" />
      </svg>
      {{ toggleLabel }}
    </button>
    <CloseFab :disabled="busy" @click="onClose" />
  </section>

  <section v-else-if="summary">
    <PageIntro kicker="Sessione chiusa" :title="displaySubject(summary.subject)" :lead="formatDateTime(summary.endedAt)" />
    <SplitBar :study-ms="summary.studyMs" :pause-ms="summary.pauseMs" />
    <dl class="mt-5 grid grid-cols-2 gap-3">
      <div class="stat panel p-4">
        <dt>Tempo previsto</dt>
        <dd>{{ formatClock(summary.plannedDurationMs) }}</dd>
      </div>
      <div class="stat panel p-4">
        <dt>Studio effettivo</dt>
        <dd>{{ formatClock(summary.studyMs) }}</dd>
      </div>
      <div class="stat panel p-4">
        <dt>Pause</dt>
        <dd>{{ formatClock(summary.pauseMs) }}</dd>
      </div>
      <div class="stat panel p-4">
        <dt>Scarto</dt>
        <dd :class="summary.deltaMs > 0 ? 'text-study' : summary.deltaMs < 0 ? 'text-pause' : ''">
          {{ formatSignedClock(summary.deltaMs) }}
        </dd>
      </div>
    </dl>
    <p class="mt-5 text-center text-lg font-semibold">{{ scartoPhrase(summary.deltaMs) }}</p>
    <p v-if="summary.bellRang" class="mt-2 text-center text-sm text-muted">La campanella ha suonato al raggiungimento dell'obiettivo.</p>
    <div class="mt-6 grid gap-3">
      <button type="button" class="btn btn-primary" @click="dismissSummary">Nuova sessione</button>
      <RouterLink :to="`/storico/${summary.id}`" class="btn btn-secondary">Aggiungi una nota</RouterLink>
    </div>
  </section>

  <section v-else>
    <PageIntro
      kicker="Nuova sessione"
      title="Due contatori, un solo totale."
      lead="Lo studio e le pause si alternano, come in un orologio da scacchi. Il tempo totale parte al primo Start e non si ferma più, fino a quando chiudi la sessione."
    />
    <form class="grid gap-6" @submit.prevent="onStart">
      <SubjectField v-model="subject" :suggestions="subjects" />
      <div>
        <p class="kicker">Durata prevista</p>
        <div class="mt-2">
          <DurationField v-model:hours="hours" v-model:minutes="minutes" @edited="durationTouched = true" />
        </div>
        <p class="mt-2 text-sm text-muted">Il totale parte da zero e punta a questa durata.</p>
        <p v-if="tooShort" class="mt-2 text-sm text-danger">Indica almeno un minuto.</p>
      </div>
      <button type="submit" class="btn btn-primary" :disabled="tooShort || busy">Start</button>
    </form>
  </section>
</template>

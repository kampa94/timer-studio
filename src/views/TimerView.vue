<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import CloseConfirm from '../components/CloseConfirm.vue'
import CloseFab from '../components/CloseFab.vue'
import CounterCard from '../components/CounterCard.vue'
import DurationField from '../components/DurationField.vue'
import PageIntro from '../components/PageIntro.vue'
import SplitBar from '../components/SplitBar.vue'
import SubjectField from '../components/SubjectField.vue'
import TotalClock from '../components/TotalClock.vue'
import { cancelPresenceCheck, resetPresenceCheck, setPresenceCheckHeld } from '../composables/useCheckIn'
import { useSessions } from '../composables/useSessions'
import { useSettings } from '../composables/useSettings'
import { useTimer } from '../composables/useTimer'
import { reduceClosePrompt, type ClosePromptAction } from '../domain/closeConfirm'
import { counterCardState, type CounterTarget } from '../domain/counters'
import { durationToMs, joinMinutes, splitMinutes } from '../domain/duration'
import { countdownCaption, displaySubject, formatClock, formatDateTime, formatSignedClock, scartoPhrase } from '../domain/format'
import { buildRing } from '../domain/ring'
import type { SessionPhase } from '../domain/types'

const { settings } = useSettings()
const { active, summary, snapshot, busy, nowMs, startNew, pause, resume, close, discard, dismissSummary } = useTimer()
const { subjects, refresh } = useSessions()

const subject = ref('')
const hours = ref(1)
const minutes = ref(30)
const durationTouched = ref(false)
const confirming = ref(false)
const closeFab = ref<{ focus: () => void } | null>(null)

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
const phase = computed<SessionPhase>(() => snapshot.value?.phase ?? 'idle')
const studyCard = computed(() => counterCardState(phase.value, 'study'))
const pauseCard = computed(() => counterCardState(phase.value, 'pause'))
const ring = computed(() => {
  if (!active.value) return { progress: 0, arcs: [] }
  return buildRing({
    startedAt: active.value.startedAt,
    plannedDurationMs: active.value.plannedDurationMs,
    nowMs: nowMs.value,
    segments: active.value.segments,
  })
})
watch(confirming, (value) => setPresenceCheckHeld(value))
onBeforeUnmount(() => setPresenceCheckHeld(false))

function counterDisabled(target: CounterTarget): boolean {
  const card = target === 'study' ? studyCard.value : pauseCard.value
  if (card.action === 'ignore') return phase.value === 'idle'
  if (busy.value) return true
  if (card.action === 'start' && tooShort.value) return true
  return false
}

async function onCounter(target: CounterTarget): Promise<void> {
  const card = target === 'study' ? studyCard.value : pauseCard.value
  if (card.action === 'ignore' || busy.value) return
  if (card.action === 'start') {
    await onStart()
    return
  }
  if (card.action === 'pause') {
    cancelPresenceCheck()
    await pause()
    return
  }
  await resume()
}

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
  const saved = await close()
  if (!saved) return
  await refresh()
}

function requestClose(): void {
  if (busy.value) return
  cancelPresenceCheck()
  const next = reduceClosePrompt(confirming.value ? 'open' : 'closed', 'request')
  confirming.value = next.prompt === 'open'
}

function dismissConfirm(action: Extract<ClosePromptAction, 'cancel' | 'escape' | 'backdrop'>): void {
  const next = reduceClosePrompt('open', action)
  confirming.value = next.prompt === 'open'
  if (!next.save) void nextTick(() => closeFab.value?.focus())
}

async function confirmClose(): Promise<void> {
  const next = reduceClosePrompt('open', 'confirm')
  confirming.value = next.prompt === 'open'
  if (!next.save) return
  await onClose()
}

async function discardClose(): Promise<void> {
  const next = reduceClosePrompt('open', 'discard')
  if (!next.discard) return
  resetPresenceCheck()
  const discarded = await discard()
  if (discarded) confirming.value = false
}
</script>

<template>
  <section v-if="active && snapshot" aria-labelledby="timer-heading" :class="{ 'timer-reached': snapshot.targetReached }">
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
        :arcs="ring.arcs"
      />
    </div>

    <div class="mt-4 grid grid-cols-2 gap-3">
      <CounterCard
        label="Tempo sul pezzo"
        :time="formatClock(snapshot.studyMs)"
        tone="study"
        :active="studyCard.pressed"
        :interactive="studyCard.interactive"
        :disabled="counterDisabled('study')"
        :cue="studyCard.cue"
        :ariaLabel="studyCard.ariaLabel"
        @click="onCounter('study')"
      />
      <CounterCard
        label="Tempo cazzeggio"
        :time="formatClock(snapshot.pauseMs)"
        tone="pause"
        :active="pauseCard.pressed"
        :interactive="pauseCard.interactive"
        :disabled="counterDisabled('pause')"
        :cue="pauseCard.cue"
        :ariaLabel="pauseCard.ariaLabel"
        @click="onCounter('pause')"
      />
    </div>

    <p class="mt-4 text-center text-sm text-muted">Il totale continua anche in pausa, fino alla chiusura.</p>
    <CloseFab ref="closeFab" :disabled="busy" @click="requestClose" />
    <CloseConfirm
      v-if="confirming"
      :busy="busy"
      @cancel="dismissConfirm('cancel')"
      @escape="dismissConfirm('escape')"
      @backdrop="dismissConfirm('backdrop')"
      @confirm="confirmClose"
      @discard="discardClose"
    />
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
        <dt>Sul pezzo</dt>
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
      title="Pausetta?"
      lead="Il tempo totale parte quando tocchi Tempo sul pezzo e non si ferma più, perché le pause sono la parte più importante dello studio. Tocca l'altro contatore per la pausetta e, quando torni sul pezzo, tocca di nuovo Tempo sul pezzo."
    />
    <form class="grid gap-6" @submit.prevent="onStart">
      <SubjectField v-model="subject" :suggestions="subjects" />
      <div>
        <p class="kicker">Durata prevista</p>
        <div class="mt-2">
          <DurationField v-model:hours="hours" v-model:minutes="minutes" @edited="durationTouched = true" />
        </div>
        <p v-if="tooShort" class="mt-2 text-sm text-danger">Indica almeno un minuto.</p>
      </div>
      <div class="grid grid-cols-2 gap-3">
        <CounterCard
          label="Tempo sul pezzo"
          :time="formatClock(0)"
          tone="study"
          :active="studyCard.pressed"
          :interactive="studyCard.interactive"
          :disabled="counterDisabled('study')"
          :cue="studyCard.cue"
          :ariaLabel="studyCard.ariaLabel"
          @click="onCounter('study')"
        />
        <CounterCard
          label="Tempo cazzeggio"
          :time="formatClock(0)"
          tone="pause"
          :active="pauseCard.pressed"
          :interactive="pauseCard.interactive"
          :disabled="counterDisabled('pause')"
          :cue="pauseCard.cue"
          :ariaLabel="pauseCard.ariaLabel"
          @click="onCounter('pause')"
        />
      </div>
    </form>
  </section>
</template>

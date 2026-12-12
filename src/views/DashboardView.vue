<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import PageIntro from '../components/PageIntro.vue'
import { useSessions } from '../composables/useSessions'
import { aggregateSessions, filterSessions, listSubjects, subjectKey } from '../domain/dashboard'
import { formatClock, formatSignedClock, sessionCountLabel } from '../domain/format'
import type { PeriodFilter } from '../domain/types'

const periods: { id: PeriodFilter; label: string; hint: string }[] = [
  { id: 'all', label: 'Tutte le sessioni', hint: 'Tutto lo storico' },
  { id: 'week', label: 'Ultima settimana', hint: 'Ultimi 7 giorni' },
  { id: 'month', label: 'Ultimo mese', hint: 'Ultimi 30 giorni' },
]

const { sessions, loaded, refresh } = useSessions()
const period = ref<PeriodFilter>('all')
const subject = ref('')
const nowMs = Date.now()

onMounted(() => {
  void refresh()
})

const subjectOptions = computed(() => {
  const inPeriod = filterSessions(sessions.value, { period: period.value, subject: null, nowMs })
  return [...listSubjects(inPeriod)].sort((a, b) => a.localeCompare(b, 'it'))
})

watch(subjectOptions, (options) => {
  if (!subject.value) return
  const selected = subjectKey(subject.value)
  if (!options.some((option) => subjectKey(option) === selected)) subject.value = ''
})

const filtered = computed(() => filterSessions(sessions.value, {
  period: period.value,
  subject: subject.value || null,
  nowMs,
}))
const stats = computed(() => aggregateSessions(filtered.value))

function clock(ms: number, signed = false): string {
  if (stats.value.sessionCount === 0) return '—'
  return signed ? formatSignedClock(ms) : formatClock(ms)
}
</script>

<template>
  <section>
    <PageIntro
      kicker="Medie"
      title="Dashboard"
      lead="Studio effettivo, pause e scarto rispetto alla durata prevista. Il filtro parte da tutte le sessioni."
    />

    <div class="segment" role="radiogroup" aria-label="Periodo">
      <button
        v-for="item in periods"
        :key="item.id"
        type="button"
        role="radio"
        :aria-checked="period === item.id"
        :class="{ 'segment-active': period === item.id }"
        :title="item.hint"
        @click="period = item.id"
      >
        {{ item.label }}
      </button>
    </div>

    <label class="mt-4 block">
      <span class="kicker">Materia</span>
      <select v-model="subject" class="field mt-2">
        <option value="">Tutte le materie</option>
        <option v-for="option in subjectOptions" :key="option" :value="option">{{ option }}</option>
      </select>
    </label>

    <p v-if="!loaded" class="mt-8 text-muted">Caricamento…</p>
    <template v-else>
      <p class="mt-8 text-sm font-semibold text-muted">{{ sessionCountLabel(stats.sessionCount) }}</p>
      <div v-if="stats.sessionCount === 0" class="panel mt-3 p-6">
        <p class="m-0">Nessuna sessione in questo periodo.</p>
      </div>
      <template v-else>
        <dl class="mt-3 grid grid-cols-1 gap-3 min-[480px]:grid-cols-3">
          <div class="stat panel p-4">
            <dt>Media focus mode</dt>
            <dd>{{ clock(stats.avgStudyMs) }}</dd>
          </div>
          <div class="stat panel p-4">
            <dt>Media pausette</dt>
            <dd>{{ clock(stats.avgPauseMs) }}</dd>
          </div>
          <div class="stat panel p-4">
            <dt>Media scarto</dt>
            <dd :class="stats.avgDeltaMs > 0 ? 'text-study' : stats.avgDeltaMs < 0 ? 'text-pause' : ''">
              {{ clock(stats.avgDeltaMs, true) }}
            </dd>
          </div>
        </dl>

        <h2 class="mt-10 font-display text-3xl tracking-tight">Per materia</h2>
        <div class="mt-4 grid gap-3">
          <article v-for="row in stats.bySubject" :key="row.subject" class="subject-card">
            <div class="flex items-baseline justify-between gap-3">
              <h3 class="m-0 font-display text-2xl tracking-tight">{{ row.subject }}</h3>
              <p class="m-0 text-sm text-muted">{{ sessionCountLabel(row.sessionCount) }}</p>
            </div>
            <dl class="mt-3 grid grid-cols-3 gap-2 text-sm">
              <div>
                <dt class="text-muted">Focus mode</dt>
                <dd class="m-0 mt-1 font-mono tabular-nums">{{ formatClock(row.avgStudyMs) }}</dd>
              </div>
              <div>
                <dt class="text-muted">Pausette</dt>
                <dd class="m-0 mt-1 font-mono tabular-nums">{{ formatClock(row.avgPauseMs) }}</dd>
              </div>
              <div>
                <dt class="text-muted">Scarto</dt>
                <dd
                  class="m-0 mt-1 font-mono tabular-nums"
                  :class="row.avgDeltaMs > 0 ? 'text-study' : row.avgDeltaMs < 0 ? 'text-pause' : ''"
                >
                  {{ formatSignedClock(row.avgDeltaMs) }}
                </dd>
              </div>
            </dl>
          </article>
        </div>
      </template>
    </template>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted } from 'vue'
import PageIntro from '../components/PageIntro.vue'
import { useSessions } from '../composables/useSessions'
import { displaySubject, formatClock, formatTime, groupSessionsByDay } from '../domain/format'

const { sessions, loaded, refresh } = useSessions()
const nowMs = Date.now()
const groups = computed(() => groupSessionsByDay(sessions.value, nowMs))

onMounted(() => {
  void refresh()
})
</script>

<template>
  <section>
    <PageIntro
      kicker="Archivio"
      title="Storico"
      lead="Ogni sessione chiusa resta su questo dispositivo, con materia, durata prevista, studio effettivo e pause."
    />

    <p v-if="!loaded" class="text-muted">Caricamento…</p>
    <div v-else-if="sessions.length === 0" class="panel p-6">
      <p class="m-0 text-lg">Nessuna sessione ancora.</p>
      <p class="mb-0 mt-2 text-muted">Quando chiudi un timer, la trovi qui.</p>
    </div>
    <div v-else>
      <section v-for="group in groups" :key="group.label">
        <h2 class="day-label">{{ group.label }}</h2>
        <div class="grid gap-3">
          <RouterLink
            v-for="session in group.items"
            :key="session.id"
            :to="`/storico/${session.id}`"
            class="session-link"
          >
            <div class="flex items-baseline justify-between gap-3">
              <p class="m-0 font-display text-2xl tracking-tight break-words">{{ displaySubject(session.subject) }}</p>
              <time class="shrink-0 text-sm text-muted" :datetime="new Date(session.endedAt).toISOString()">
                {{ formatTime(session.endedAt) }}
              </time>
            </div>
            <dl class="mt-3 grid grid-cols-3 gap-2 text-sm">
              <div>
                <dt class="text-muted">Previsto</dt>
                <dd class="m-0 mt-1 font-mono tabular-nums">{{ formatClock(session.plannedDurationMs) }}</dd>
              </div>
              <div>
                <dt class="text-muted">Studio</dt>
                <dd class="m-0 mt-1 font-mono tabular-nums">{{ formatClock(session.studyMs) }}</dd>
              </div>
              <div>
                <dt class="text-muted">Pause</dt>
                <dd class="m-0 mt-1 font-mono tabular-nums">{{ formatClock(session.pauseMs) }}</dd>
              </div>
            </dl>
          </RouterLink>
        </div>
      </section>
    </div>
  </section>
</template>

<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PageIntro from '../components/PageIntro.vue'
import SplitBar from '../components/SplitBar.vue'
import { reportError } from '../composables/appError'
import { STORAGE_ERROR } from '../composables/messages'
import { useSessions } from '../composables/useSessions'
import { displaySubject, formatClock, formatDateTime, formatSignedClock, formatTime, scartoPhrase } from '../domain/format'
import { normalizeNotes } from '../domain/notes'
import { NOTE_MAX_LENGTH, type SavedSession } from '../domain/types'
import { sessionRepository } from '../storage'

const route = useRoute()
const router = useRouter()
const { remove } = useSessions()

const session = ref<SavedSession | null>(null)
const missing = ref(false)
const draft = ref('')
const status = ref('')
const confirming = ref(false)
const deleting = ref(false)
let loadedNotes = ''
let timer = 0

async function load(id: string): Promise<void> {
  window.clearTimeout(timer)
  confirming.value = false
  status.value = ''
  try {
    const found = await sessionRepository.getSession(id)
    if (!found) {
      session.value = null
      missing.value = true
      return
    }
    missing.value = false
    session.value = found
    loadedNotes = found.notes
    draft.value = found.notes
  } catch {
    reportError(STORAGE_ERROR)
  }
}

watch(
  () => route.params.id,
  (id) => {
    if (typeof id === 'string') void load(id)
  },
  { immediate: true },
)

async function persist(notes: string): Promise<void> {
  const current = session.value
  if (!current) return
  const normalized = normalizeNotes(notes)
  if (normalized === loadedNotes) return
  status.value = 'Salvataggio…'
  try {
    await sessionRepository.updateNotes(current.id, normalized)
    loadedNotes = normalized
    session.value = { ...current, notes: normalized }
    status.value = 'Note salvate'
  } catch {
    status.value = 'Note non salvate'
    reportError(STORAGE_ERROR)
  }
}

watch(draft, (value) => {
  window.clearTimeout(timer)
  timer = window.setTimeout(() => {
    void persist(value)
  }, 400)
})

function onBlur(): void {
  window.clearTimeout(timer)
  void persist(draft.value)
}

onBeforeUnmount(() => {
  window.clearTimeout(timer)
  if (session.value && normalizeNotes(draft.value) !== loadedNotes) void persist(draft.value)
})

async function onDelete(): Promise<void> {
  const current = session.value
  if (!current || deleting.value) return
  deleting.value = true
  try {
    await remove(current.id)
    await router.push('/storico')
  } catch {
    deleting.value = false
    reportError(STORAGE_ERROR)
  }
}
</script>

<template>
  <section>
    <RouterLink to="/storico" class="text-sm font-semibold text-muted no-underline">← Torna allo storico</RouterLink>

    <div v-if="missing" class="panel mt-6 p-6">
      <PageIntro title="Sessione non trovata" lead="Potrebbe essere stata eliminata da questo dispositivo." />
    </div>

    <template v-else-if="session">
      <PageIntro
        class="mt-4"
        kicker="Dettaglio"
        :title="displaySubject(session.subject)"
        :lead="`${formatDateTime(session.startedAt)} – ${formatTime(session.endedAt)}`"
      />
      <SplitBar :study-ms="session.studyMs" :pause-ms="session.pauseMs" />
      <dl class="mt-5 grid grid-cols-2 gap-3">
        <div class="stat panel p-4">
          <dt>Tempo previsto</dt>
          <dd>{{ formatClock(session.plannedDurationMs) }}</dd>
        </div>
        <div class="stat panel p-4">
          <dt>Studio effettivo</dt>
          <dd>{{ formatClock(session.studyMs) }}</dd>
        </div>
        <div class="stat panel p-4">
          <dt>Pause</dt>
          <dd>{{ formatClock(session.pauseMs) }}</dd>
        </div>
        <div class="stat panel p-4">
          <dt>Scarto</dt>
          <dd :class="session.deltaMs > 0 ? 'text-study' : session.deltaMs < 0 ? 'text-pause' : ''">
            {{ formatSignedClock(session.deltaMs) }}
          </dd>
        </div>
      </dl>
      <p class="mt-4 text-muted">{{ scartoPhrase(session.deltaMs) }}</p>

      <div class="mt-8">
        <label class="kicker" for="note">Note brevi</label>
        <textarea
          id="note"
          v-model="draft"
          class="field mt-2"
          rows="4"
          :maxlength="NOTE_MAX_LENGTH"
          placeholder="Un appunto breve, facoltativo."
          @blur="onBlur"
        />
        <div class="mt-2 flex items-center justify-between gap-3 text-sm text-muted">
          <p class="m-0" role="status">{{ status }}</p>
          <p class="m-0 tabular-nums">{{ draft.length }}/{{ NOTE_MAX_LENGTH }}</p>
        </div>
      </div>

      <div class="mt-10 border-t border-line pt-6">
        <template v-if="!confirming">
          <button type="button" class="btn btn-danger" @click="confirming = true">Elimina sessione</button>
        </template>
        <template v-else>
          <p class="mt-0">Eliminare questa sessione? L'operazione non si può annullare.</p>
          <div class="grid grid-cols-2 gap-3">
            <button type="button" class="btn btn-secondary" :disabled="deleting" @click="confirming = false">Annulla</button>
            <button type="button" class="btn btn-danger" :disabled="deleting" @click="onDelete">Elimina</button>
          </div>
        </template>
      </div>
    </template>
    <p v-else class="mt-6 text-muted">Caricamento…</p>
  </section>
</template>

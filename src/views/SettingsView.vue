<script setup lang="ts">
import { nextTick, onMounted, ref, watch } from 'vue'
import DurationField from '../components/DurationField.vue'
import PageIntro from '../components/PageIntro.vue'
import { reportError } from '../composables/appError'
import { useInstallPrompt } from '../composables/useInstallPrompt'
import { STORAGE_ERROR } from '../composables/messages'
import { useSessions } from '../composables/useSessions'
import { useSettings } from '../composables/useSettings'
import {
  INVALID_BACKUP_MESSAGE,
  csvBackupFilename,
  describeImportResult,
  jsonBackupFilename,
  parseBackup,
  planSessionImport,
  serializeBackup,
  serializeSessionsCsv,
} from '../domain/backup'
import { MIN_DURATION_MINUTES, joinMinutes, splitMinutes } from '../domain/duration'
import { downloadTextFile } from '../download'
import { sessionRepository } from '../storage'
import { isWakeLockSupported } from '../wakeLock'

const {
  settings,
  status,
  setTheme,
  setDefaultDurationMinutes,
  setKeepScreenAwake,
  setPresenceCheckEnabled,
  setPresenceCheckIntervalMinutes,
} = useSettings()
const { sessions, loaded, refresh } = useSessions()
const { reopen } = useInstallPrompt()
const wakeLockSupported = isWakeLockSupported()
const hours = ref(1)
const minutes = ref(30)
const backupStatus = ref('')
const backupIsError = ref(false)
const importing = ref(false)
const fileInput = ref<HTMLInputElement | null>(null)
const presenceNote = ref('')
let syncing = false

function onPresenceToggle(): void {
  const next = !settings.value.presenceCheckEnabled
  presenceNote.value = next ? offerPresenceNotification() : ''
  void setPresenceCheckEnabled(next)
}

function offerPresenceNotification(): string {
  if (typeof Notification === 'undefined') {
    return 'Questo browser non mostra notifiche. Il controllo resta nell\'app.'
  }
  if (Notification.permission === 'granted') {
    return 'Se la scheda non è in primo piano, arriva anche una notifica.'
  }
  if (Notification.permission === 'denied') {
    return 'Le notifiche sono bloccate. Il controllo resta comunque nell\'app.'
  }
  void Notification.requestPermission().then((result) => {
    presenceNote.value = result === 'granted'
      ? 'Se la scheda non è in primo piano, arriva anche una notifica.'
      : 'Nessun problema: il controllo resta nell\'app anche senza notifiche.'
  }).catch(() => {
    presenceNote.value = 'Questo browser non mostra notifiche. Il controllo resta nell\'app.'
  })
  return ''
}

function onPresenceInterval(event: Event): void {
  const input = event.target
  if (!(input instanceof HTMLInputElement)) return
  const value = Number(input.value)
  if (!Number.isFinite(value)) return
  void setPresenceCheckIntervalMinutes(value)
}

onMounted(() => {
  void refresh()
})

async function showInstallGuide(): Promise<void> {
  reopen()
  await nextTick()
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  document.getElementById('install-app')?.scrollIntoView({
    behavior: reduce ? 'auto' : 'smooth',
    block: 'start',
  })
}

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

function setBackupMessage(message: string, isError = false): void {
  backupStatus.value = message
  backupIsError.value = isError
}

function exportJson(): void {
  const now = new Date()
  downloadTextFile(jsonBackupFilename(now), serializeBackup(sessions.value, now), 'application/json')
  setBackupMessage('Backup JSON scaricato.')
}

function exportCsv(): void {
  const now = new Date()
  downloadTextFile(csvBackupFilename(now), serializeSessionsCsv(sessions.value), 'text/csv;charset=utf-8')
  setBackupMessage('File CSV scaricato.')
}

function pickImport(): void {
  fileInput.value?.click()
}

async function onImport(event: Event): Promise<void> {
  const input = event.target
  if (!(input instanceof HTMLInputElement)) return
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  importing.value = true
  try {
    let text: string
    try {
      text = await file.text()
    } catch {
      setBackupMessage(INVALID_BACKUP_MESSAGE, true)
      return
    }
    const parsed = parseBackup(text)
    if (!parsed.ok) {
      setBackupMessage(parsed.message, true)
      return
    }
    const existing = await sessionRepository.listSessions()
    const plan = planSessionImport(existing, parsed.sessions)
    await sessionRepository.putSessions(plan.toInsert)
    await refresh()
    setBackupMessage(describeImportResult(plan.imported, plan.skipped))
  } catch {
    setBackupMessage('Importazione non riuscita. Riprova.', true)
    reportError(STORAGE_ERROR)
  } finally {
    importing.value = false
  }
}
</script>

<template>
  <section>
    <PageIntro
      kicker="Dispositivo"
      title="Impostazioni"
      lead="La durata, il tema, lo schermo e il controllo presenza restano salvati solo su questo dispositivo."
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
      <p class="kicker">Schermo</p>
      <div class="mt-3 flex max-w-md items-center justify-between gap-4">
        <div class="min-w-0">
          <p id="schermo-label" class="m-0 font-semibold">Mantieni schermo acceso</p>
          <p class="mt-1 mb-0 text-sm text-muted">Lo schermo resta acceso mentre una sessione di studio è in corso, anche in pausa.</p>
          <p v-if="!wakeLockSupported" class="mt-2 mb-0 text-sm text-muted">Questo browser non supporta il blocco dello schermo.</p>
        </div>
        <button
          type="button"
          class="switch"
          role="switch"
          aria-labelledby="schermo-label"
          :aria-checked="settings.keepScreenAwake"
          :disabled="!wakeLockSupported"
          @click="setKeepScreenAwake(!settings.keepScreenAwake)"
        >
          <span class="switch-thumb" aria-hidden="true" />
        </button>
      </div>
    </div>

    <div class="mt-8">
      <p class="kicker">Presenza</p>
      <div class="mt-3 flex max-w-md items-center justify-between gap-4">
        <div class="min-w-0">
          <p id="presenza-label" class="m-0 font-semibold">Controllo presenza ("Stai ancora studiando?")</p>
          <p class="mt-1 mb-0 text-sm text-muted">Durante lo studio chiede, a intervalli, se sei ancora sul pezzo.</p>
        </div>
        <button
          type="button"
          class="switch"
          role="switch"
          aria-labelledby="presenza-label"
          :aria-checked="settings.presenceCheckEnabled"
          @click="onPresenceToggle"
        >
          <span class="switch-thumb" aria-hidden="true" />
        </button>
      </div>
      <div v-if="settings.presenceCheckEnabled" class="mt-4 max-w-md">
        <label class="kicker" for="presenza-intervallo">Minuti di studio effettivo</label>
        <input
          id="presenza-intervallo"
          class="field mt-2"
          type="number"
          inputmode="numeric"
          min="1"
          max="240"
          step="1"
          :value="settings.presenceCheckIntervalMinutes"
          aria-describedby="presenza-nota"
          @change="onPresenceInterval"
        />
        <p id="presenza-nota" class="mt-2 mb-0 text-sm text-muted">Se non rispondi entro 30 secondi, il timer passa automaticamente in pausa.</p>
        <p v-if="presenceNote" class="mt-2 mb-0 text-sm text-muted" role="status">{{ presenceNote }}</p>
      </div>
    </div>

    <div class="mt-8">
      <p class="kicker">Dati e backup</p>
      <p class="mt-2 max-w-md text-sm text-muted">Scarica le sessioni salvate o unisci un backup JSON. Le sessioni già presenti non vengono duplicate.</p>
      <div class="mt-4 grid max-w-md gap-3">
        <button type="button" class="btn btn-secondary" :disabled="!loaded" @click="exportJson">Esporta JSON</button>
        <button type="button" class="btn btn-secondary" :disabled="!loaded" @click="exportCsv">Esporta CSV</button>
        <button type="button" class="btn btn-secondary" :disabled="importing" @click="pickImport">Importa JSON</button>
      </div>
      <input
        ref="fileInput"
        class="file-input"
        type="file"
        accept=".json,application/json"
        tabindex="-1"
        aria-hidden="true"
        @change="onImport"
      />
      <p class="mt-3 min-h-6 text-sm" :class="backupIsError ? 'text-danger' : 'text-muted'" role="status">{{ backupStatus }}</p>
    </div>

    <div class="mt-8">
      <p class="kicker">Installazione</p>
      <p class="mt-2 text-sm text-muted">Le istruzioni per aggiungere l'app alla schermata Home del telefono.</p>
      <button type="button" class="btn btn-secondary mt-3 max-w-md" @click="showInstallGuide">
        Mostra istruzioni di installazione
      </button>
    </div>

    <p class="mt-4 min-h-6 text-sm text-muted" role="status">{{ status }}</p>
  </section>
</template>

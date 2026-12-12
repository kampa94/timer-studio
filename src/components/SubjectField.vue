<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import { suggestSubjects } from '../domain/dashboard'
import { SUBJECT_MAX_LENGTH } from '../domain/types'

const props = defineProps<{ suggestions: string[] }>()
const model = defineModel<string>({ required: true })

const listId = useId()
const inputId = useId()
const open = ref(false)
const highlighted = ref(-1)

const matches = computed(() => suggestSubjects(props.suggestions, model.value))
const activeDescendant = computed(() => (
  highlighted.value >= 0 ? `${listId}-opt-${highlighted.value}` : undefined
))

watch(matches, () => {
  highlighted.value = -1
})

function pick(subject: string): void {
  model.value = subject
  open.value = false
  highlighted.value = -1
}

function onFocusOut(event: FocusEvent): void {
  const next = event.relatedTarget
  const current = event.currentTarget
  if (next instanceof Node && current instanceof Node && current.contains(next)) return
  // Close after the click that moved focus, so the form below does not jump under the pointer.
  window.setTimeout(() => {
    open.value = false
  }, 0)
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'ArrowDown') {
    event.preventDefault()
    open.value = true
    if (matches.value.length === 0) return
    highlighted.value = Math.min(highlighted.value + 1, matches.value.length - 1)
  } else if (event.key === 'ArrowUp') {
    event.preventDefault()
    highlighted.value = Math.max(highlighted.value - 1, -1)
  } else if (event.key === 'Escape') {
    open.value = false
  } else if (event.key === 'Enter' && open.value && highlighted.value >= 0) {
    const choice = matches.value[highlighted.value]
    if (!choice) return
    event.preventDefault()
    pick(choice)
  }
}
</script>

<template>
  <div class="relative" @focusout="onFocusOut">
    <label class="kicker" :for="inputId">Materia</label>
    <input
      :id="inputId"
      v-model="model"
      class="field mt-2"
      type="text"
      role="combobox"
      autocomplete="off"
      spellcheck="false"
      :maxlength="SUBJECT_MAX_LENGTH"
      placeholder="es. Analisi, Diritto, Pianoforte"
      :aria-expanded="open && matches.length > 0"
      :aria-controls="listId"
      :aria-activedescendant="activeDescendant"
      aria-autocomplete="list"
      @focus="open = true"
      @input="open = true"
      @keydown="onKeydown"
    />
    <ul v-if="open && matches.length > 0" :id="listId" class="suggestion-list" role="listbox">
      <li v-for="(subject, index) in matches" :key="subject" role="presentation">
        <button
          :id="`${listId}-opt-${index}`"
          type="button"
          role="option"
          :aria-selected="index === highlighted"
          :class="{ 'suggestion-active': index === highlighted }"
          @mousedown.prevent="pick(subject)"
        >
          {{ subject }}
        </button>
      </li>
    </ul>
    <p
      v-if="suggestions.length > 0"
      class="mt-2 min-h-10 text-sm leading-5 text-muted"
      aria-live="polite"
    >
      <template v-if="open && matches.length === 0 && model.trim()">
        Nessun suggerimento. Puoi salvarla comunque.
      </template>
    </p>
  </div>
</template>

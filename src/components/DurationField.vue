<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import { MAX_DURATION_MINUTES } from '../domain/duration'

const props = withDefaults(defineProps<{
  minMinutes?: number
  maxMinutes?: number
}>(), {
  minMinutes: 0,
  maxMinutes: MAX_DURATION_MINUTES,
})

const hours = defineModel<number>('hours', { required: true })
const minutes = defineModel<number>('minutes', { required: true })
const emit = defineEmits<{ edited: [] }>()

const hoursId = useId()
const minutesId = useId()
const hoursText = ref(pad(hours.value))
const minutesText = ref(pad(minutes.value))
const hoursFocused = ref(false)
const minutesFocused = ref(false)

const total = computed(() => hours.value * 60 + minutes.value)
const atMin = computed(() => total.value <= props.minMinutes)
const atMax = computed(() => total.value >= props.maxMinutes)

watch([hours, minutes], () => {
  if (!hoursFocused.value) hoursText.value = pad(hours.value)
  if (!minutesFocused.value) minutesText.value = pad(minutes.value)
})

function apply(nextHours: number, nextMinutes: number, fromUser: boolean): void {
  let next = nextHours * 60 + nextMinutes
  if (!Number.isFinite(next)) next = props.minMinutes
  next = Math.min(props.maxMinutes, Math.max(props.minMinutes, next))
  const nextHour = Math.floor(next / 60)
  const nextMinute = next % 60
  const changed = nextHour !== hours.value || nextMinute !== minutes.value
  hours.value = nextHour
  minutes.value = nextMinute
  if (fromUser && changed) emit('edited')
}

function parsed(text: string, fallback: number): number {
  const value = Number.parseInt(text, 10)
  return Number.isFinite(value) ? value : fallback
}

function step(delta: number): void {
  apply(parsed(hoursText.value, hours.value), parsed(minutesText.value, minutes.value) + delta, true)
}

function onHoursInput(): void {
  const nextHours = Number.parseInt(hoursText.value, 10)
  if (!Number.isFinite(nextHours)) return
  apply(nextHours, parsed(minutesText.value, minutes.value), true)
}

function onMinutesInput(): void {
  const parsedMinutes = Number.parseInt(minutesText.value, 10)
  if (!Number.isFinite(parsedMinutes)) return
  apply(parsed(hoursText.value, hours.value), parsedMinutes, true)
}

function commitHours(): void {
  const nextHours = Number.parseInt(hoursText.value, 10)
  apply(Number.isFinite(nextHours) ? nextHours : 0, minutes.value, true)
  hoursFocused.value = false
}

function commitMinutes(): void {
  const nextMinutes = Number.parseInt(minutesText.value, 10)
  apply(hours.value, Number.isFinite(nextMinutes) ? nextMinutes : 0, true)
  minutesFocused.value = false
}

function selectInput(event: Event): void {
  const target = event.target
  if (target instanceof HTMLInputElement) target.select()
}

function pad(value: number): string {
  return String(value).padStart(2, '0')
}
</script>

<template>
  <div class="grid grid-cols-2 gap-3">
    <div>
      <label class="kicker" :for="hoursId">Ore</label>
      <div class="stepper mt-2">
        <button type="button" aria-label="Diminuisci le ore" :disabled="atMin" @click="step(-60)">−</button>
        <input
          :id="hoursId"
          v-model="hoursText"
          inputmode="numeric"
          autocomplete="off"
          @focus="hoursFocused = true; selectInput($event)"
          @input="onHoursInput"
          @blur="commitHours"
        />
        <button type="button" aria-label="Aumenta le ore" :disabled="atMax" @click="step(60)">+</button>
      </div>
    </div>
    <div>
      <label class="kicker" :for="minutesId">Minuti</label>
      <div class="stepper mt-2">
        <button type="button" aria-label="Diminuisci i minuti" :disabled="atMin" @click="step(-1)">−</button>
        <input
          :id="minutesId"
          v-model="minutesText"
          inputmode="numeric"
          autocomplete="off"
          @focus="minutesFocused = true; selectInput($event)"
          @input="onMinutesInput"
          @blur="commitMinutes"
        />
        <button type="button" aria-label="Aumenta i minuti" :disabled="atMax" @click="step(1)">+</button>
      </div>
    </div>
  </div>
</template>

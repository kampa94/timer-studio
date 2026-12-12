import { ref } from 'vue'

export const appError = ref<string | null>(null)

export function reportError(message: string): void {
  appError.value = message
}

export function clearError(): void {
  appError.value = null
}

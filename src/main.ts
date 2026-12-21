import { createApp } from 'vue'
import '@fontsource-variable/outfit'
import '@fontsource-variable/fraunces/wght.css'
import '@fontsource/ibm-plex-mono/latin-500.css'
import { inject } from '@vercel/analytics'
import App from './App.vue'
import { listenForInstallPrompt } from './composables/useInstallPrompt'
import { loadSettings } from './composables/useSettings'
import { observedPhase, recoverActiveSession, startClock } from './composables/useTimer'
import { router } from './router'
import './style.css'
import { applySurface } from './theme'

listenForInstallPrompt()

const settings = await loadSettings()
await recoverActiveSession()
applySurface(settings.theme, observedPhase())
startClock()

inject()

createApp(App).use(router).mount('#app')

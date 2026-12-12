import { createApp } from 'vue'
import '@fontsource-variable/outfit'
import '@fontsource-variable/fraunces/wght.css'
import '@fontsource/ibm-plex-mono/latin-500.css'
import App from './App.vue'
import { loadSettings } from './composables/useSettings'
import { recoverActiveSession, startClock } from './composables/useTimer'
import { router } from './router'
import './style.css'
import { applyTheme } from './theme'

const settings = await loadSettings()
applyTheme(settings.theme)
await recoverActiveSession()
startClock()

createApp(App).use(router).mount('#app')

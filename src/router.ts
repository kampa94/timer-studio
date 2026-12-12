import { createRouter, createWebHistory } from 'vue-router'
import DashboardView from './views/DashboardView.vue'
import HistoryView from './views/HistoryView.vue'
import SessionDetailView from './views/SessionDetailView.vue'
import SettingsView from './views/SettingsView.vue'
import TimerView from './views/TimerView.vue'

const titles: Record<string, string> = {
  timer: 'Timer',
  storico: 'Storico',
  sessione: 'Sessione',
  dashboard: 'Dashboard',
  impostazioni: 'Impostazioni',
}

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'timer', component: TimerView },
    { path: '/storico', name: 'storico', component: HistoryView },
    { path: '/storico/:id', name: 'sessione', component: SessionDetailView },
    { path: '/dashboard', name: 'dashboard', component: DashboardView },
    { path: '/impostazioni', name: 'impostazioni', component: SettingsView },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
  scrollBehavior() {
    return { top: 0 }
  },
})

router.afterEach((to) => {
  const name = typeof to.name === 'string' ? titles[to.name] : undefined
  document.title = name ? `${name} · Timer Studio` : 'Timer Studio a due contatori'
})

// @vitest-environment happy-dom
import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import Sidebar from './Sidebar.vue'

async function render(path: string) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { template: '<div>Timer</div>' } },
      { path: '/impostazioni', component: { template: '<div>Impostazioni</div>' } },
    ],
  })
  const wrapper = mount(Sidebar, {
    props: { closable: true },
    global: { plugins: [router] },
    attachTo: document.body,
  })
  await router.push(path)
  await router.isReady()
  return { router, wrapper }
}

describe('Sidebar title', () => {
  it('links the logo and title to the Timer screen', async () => {
    const { wrapper } = await render('/impostazioni')
    const link = wrapper.get('a[aria-label="Vai alla schermata Timer"]')

    expect(link.attributes('href')).toBe('/')
    expect(link.classes()).toContain('brand-link')
    expect(link.text()).toContain('Timer Studio')
    expect(link.text()).toContain('a due contatori')
    expect(wrapper.text()).toContain('v1.2.0')
    expect(link.find('.logo-mark').exists()).toBe(true)
    expect(link.element.tagName).toBe('A')
    wrapper.unmount()
  })

  it('goes home and emits navigate so the mobile drawer closes', async () => {
    const { router, wrapper } = await render('/impostazioni')
    const link = wrapper.get('a[aria-label="Vai alla schermata Timer"]')
    await link.trigger('click')
    await flushPromises()

    expect(router.currentRoute.value.path).toBe('/')
    expect(wrapper.emitted('navigate')).toEqual([[]])
    wrapper.unmount()
  })

  it('still emits navigate when Timer is already open', async () => {
    const { wrapper } = await render('/')
    await wrapper.get('a[aria-label="Vai alla schermata Timer"]').trigger('click')

    expect(wrapper.emitted('navigate')).toEqual([[]])
    wrapper.unmount()
  })
})

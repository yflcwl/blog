import { mount } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import { nextTick } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import BackToTop from './BackToTop.vue'

let wrapper: ReturnType<typeof mount> | null = null

afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  document.body.innerHTML = ''
})

describe('回到顶部按钮', () => {
  it('挂载到 body 下，不受页面容器定位影响', async () => {
    Object.defineProperty(document.documentElement, 'scrollTop', { value: 300, configurable: true })
    wrapper = mount(BackToTop, {
      attachTo: document.createElement('div'),
      global: { plugins: [ElementPlus] },
    })
    await nextTick()

    const button = document.body.querySelector('.el-backtop')
    expect(button).not.toBeNull()
    expect(wrapper.element.contains(button)).toBe(false)
  })
})

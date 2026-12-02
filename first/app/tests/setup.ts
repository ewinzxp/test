import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'
import { clearToasts } from '@/lib/notify'

afterEach(() => {
  cleanup()
  clearToasts()
  localStorage.clear()
})

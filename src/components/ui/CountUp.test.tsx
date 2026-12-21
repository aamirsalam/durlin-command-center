import { render, screen, act } from '@testing-library/react'
import { CountUp } from './CountUp'

test('shows the first value at once and gives screen readers only the final value', () => {
  const { rerender, container } = render(<CountUp value={3} />)
  expect(container.querySelector('[aria-hidden]')!.textContent).toBe('3')
  rerender(<CountUp value={9} />)
  expect(screen.getByText('9', { selector: '.sr-only' })).toBeInTheDocument()
})

test('lands on the new value', async () => {
  const { rerender, container } = render(<CountUp value={0} ms={10} />)
  rerender(<CountUp value={5} ms={10} />)
  await act(() => new Promise((r) => setTimeout(r, 80)))
  expect(container.querySelector('[aria-hidden]')!.textContent).toBe('5')
})

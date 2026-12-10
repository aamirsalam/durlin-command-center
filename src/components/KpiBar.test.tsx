import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { KpiBar } from './KpiBar'

test('shows the four KPIs and jumps to the matching filtered tab', async () => {
  const onSelect = vi.fn()
  render(<KpiBar kpis={{ activeTenders: 14, pitchesSent: 5, deadlinesUnder7d: 3, scheduledMeetings: 2 }} onSelect={onSelect} />)
  for (const [label, value] of [['Active Tenders', '14'], ['Subcontracting Pitches Sent', '5'], ['Upcoming Deadlines', '3'], ['Scheduled Meetings', '2']]) {
    const card = screen.getByRole('button', { name: new RegExp(label) })
    expect(card).toHaveTextContent(value)
  }
  await userEvent.click(screen.getByRole('button', { name: /Upcoming Deadlines/ }))
  expect(onSelect).toHaveBeenCalledWith({ tab: 'tenders', preset: 'deadlinesUnder7d' })
  await userEvent.click(screen.getByRole('button', { name: /Scheduled Meetings/ }))
  expect(onSelect).toHaveBeenLastCalledWith({ tab: 'leads', preset: 'meetings' })
})

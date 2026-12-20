import type { ReactNode } from 'react'

interface BookingTimelineProps {
  steps: string[]
  currentStep: number
  status?: string
  terminal?: 'cancelled' | 'rejected'
  note?: ReactNode
  label?: string
}

export default function BookingTimeline({ steps, currentStep, status, terminal, note, label = 'Booking progress' }: BookingTimelineProps) {
  const safeStep = Math.max(0, Math.min(currentStep, steps.length - 1))
  return <div className={`sy-progress-wrap ${terminal ? `is-${terminal}` : ''}`}>
    <ol className="sy-progress-timeline" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }} aria-label={label}>
      {steps.map((step, index) => {
        const done = !terminal && index < safeStep
        const active = !terminal && index === safeStep
        return <li key={step} className={done ? 'is-done' : active ? 'is-current' : ''} aria-current={active ? 'step' : undefined}>
          <span className="sy-progress-node" aria-hidden="true">{done ? '✓' : index + 1}</span>
          <span className="sy-progress-label">{step}</span>
        </li>
      })}
    </ol>
    {terminal && <p className="sy-progress-terminal">{status || (terminal === 'cancelled' ? 'Booking cancelled' : 'Booking not approved')}</p>}
    {note && <p className="sy-progress-note">{note}</p>}
  </div>
}

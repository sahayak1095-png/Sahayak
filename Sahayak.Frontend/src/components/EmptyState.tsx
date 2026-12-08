interface EmptyStateProps { title: string; description?: string; actionLabel?: string; onAction?: () => void }
export default function EmptyState({ title, description, actionLabel, onAction }: EmptyStateProps) {
  return <div className="shared-empty-state" role="status"><span aria-hidden="true">⌕</span><h3>{title}</h3>{description && <p>{description}</p>}{actionLabel && onAction && <button type="button" onClick={onAction}>{actionLabel}</button>}</div>
}

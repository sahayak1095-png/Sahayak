import { useCallback, useEffect, useMemo, useState, type KeyboardEvent } from 'react'
import { visitorCheckInsAPI, type VisitorCheckIn } from '../services/api'

type VisitorFilter = 'all' | 'named' | 'located' | 'no-location'

export default function VisitorInsightsPage() {
  const [rows, setRows] = useState<VisitorCheckIn[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [deletingId, setDeletingId] = useState<number | null>(null)
  const [activeFilter, setActiveFilter] = useState<VisitorFilter>('all')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try { setRows(await visitorCheckInsAPI.getAdmin()) }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to load visitor check-ins.') }
    finally { setLoading(false) }
  }, [])

  useEffect(() => {
    void load()
    // Keep the admin list current when new visitors check in from another device.
    const refreshTimer = window.setInterval(() => { void load() }, 30000)
    return () => window.clearInterval(refreshTimer)
  }, [load])

  const deleteVisitor = async (row: VisitorCheckIn) => {
    const visitorName = row.name?.trim() || 'this visitor'
    if (!window.confirm(`Delete the visitor check-in for ${visitorName}? This cannot be undone.`)) return
    setDeletingId(row.id)
    setError('')
    try {
      await visitorCheckInsAPI.removeAdmin(row.id)
      setRows(current => current.filter(item => item.id !== row.id))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to delete visitor check-in.')
    } finally {
      setDeletingId(null)
    }
  }

  const withLocation = rows.filter(row => row.latitude != null && row.longitude != null).length
  const namedVisitors = rows.filter(row => Boolean(row.name?.trim())).length
  const withoutLocation = rows.length - withLocation
  const filteredRows = useMemo(() => rows.filter(row => {
    const hasLocation = row.latitude != null && row.longitude != null
    if (activeFilter === 'named') return Boolean(row.name?.trim())
    if (activeFilter === 'located') return hasLocation
    if (activeFilter === 'no-location') return !hasLocation
    return true
  }), [rows, activeFilter])

  const filterLabel = activeFilter === 'named' ? 'Visitors who shared a name'
    : activeFilter === 'located' ? 'Visitors who shared location'
    : activeFilter === 'no-location' ? 'Visitors without location'
    : 'All visitors'

  const handleCardKeyDown = (event: KeyboardEvent<HTMLButtonElement>, filter: VisitorFilter) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      setActiveFilter(filter)
    }
  }

  return <div className="visitor-insights">
    <div className="admin-overview-intro">
      <div className="visitor-insights-heading" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <img
          src="/sahayak-icon.svg"
          alt="Saha-yak"
          className="visitor-insights-brand-mark"
          width={44}
          height={44}
          style={{ width: 44, height: 44, borderRadius: 12, objectFit: 'cover', flexShrink: 0, boxShadow: '0 4px 12px rgba(15, 61, 57, 0.16)' }}
        />
        <div><h2>Visitor Insights</h2><p>People who checked in while visiting the Saha-yak website.</p></div>
      </div>
      <button className="new-btn new-btn-secondary" type="button" onClick={() => void load()} disabled={loading}>{loading ? 'Refreshing…' : '↻ Refresh'}</button>
    </div>
    <div className="dashboard-card-grid admin-overview-grid visitor-insights-stats">
      <button type="button" className={`dashboard-card visitor-stat-card ${activeFilter === 'all' ? 'is-selected' : ''}`} onClick={() => setActiveFilter('all')} onKeyDown={event => handleCardKeyDown(event, 'all')} aria-pressed={activeFilter === 'all'}>
        <small>Total check-ins</small><strong>{rows.length}</strong><p>Show all recorded visits</p>
      </button>
      <button type="button" className={`dashboard-card visitor-stat-card ${activeFilter === 'named' ? 'is-selected' : ''}`} onClick={() => setActiveFilter('named')} onKeyDown={event => handleCardKeyDown(event, 'named')} aria-pressed={activeFilter === 'named'}>
        <small>Visitors who shared a name</small><strong>{namedVisitors}</strong><p>Name provided, location optional</p>
      </button>
      <button type="button" className={`dashboard-card visitor-stat-card ${activeFilter === 'located' ? 'is-selected' : ''}`} onClick={() => setActiveFilter('located')} onKeyDown={event => handleCardKeyDown(event, 'located')} aria-pressed={activeFilter === 'located'}>
        <small>Location shared</small><strong>{withLocation}</strong><p>Show visitors with coordinates</p>
      </button>
      <button type="button" className={`dashboard-card visitor-stat-card ${activeFilter === 'no-location' ? 'is-selected' : ''}`} onClick={() => setActiveFilter('no-location')} onKeyDown={event => handleCardKeyDown(event, 'no-location')} aria-pressed={activeFilter === 'no-location'}>
        <small>Without location</small><strong>{withoutLocation}</strong><p>Show visitors who skipped or denied</p>
      </button>
    </div>
    {error && <div className="dashboard-alert" role="alert">{error}</div>}
    <div className="dashboard-panel admin-accounts-panel">
      <div className="dashboard-panel-heading">
        <div><h3>{filterLabel}</h3><p>Showing {filteredRows.length} of {rows.length} check-in(s), newest first.</p></div>
        {activeFilter !== 'all' && <button className="new-btn new-btn-secondary" type="button" onClick={() => setActiveFilter('all')}>Clear filter</button>}
      </div>
      {loading ? <p className="dashboard-empty">Loading visitor insights…</p> : filteredRows.length ? <div className="dashboard-list">{filteredRows.map(row => {
        const hasLocation = row.latitude != null && row.longitude != null
        const mapUrl = hasLocation ? `https://www.google.com/maps?q=${row.latitude},${row.longitude}` : ''
        return <article className="dashboard-list-item admin-account-row visitor-insight-row" key={row.id}>
          <div className="admin-account-main"><span className="admin-account-avatar">♙</span><div className="admin-account-info">
            <b>{row.name?.trim() || 'Name not provided'}</b>
            <small>Visited {new Date(row.createdAt).toLocaleString('en-IN')}</small>
            <small>Location: {hasLocation ? `${row.latitude?.toFixed(5)}, ${row.longitude?.toFixed(5)}` : row.locationPermissionStatus === 'Denied' ? 'Permission denied' : 'Not shared'}</small>
            {hasLocation && <small><a href={mapUrl} target="_blank" rel="noreferrer">Open location in Google Maps ↗</a>{row.accuracyMeters != null ? ` · Accuracy ±${Math.round(row.accuracyMeters)} m` : ''}</small>}
          </div></div>
          <div className="admin-account-controls">
            <span className={`dashboard-status ${hasLocation ? 'active' : 'pending'}`}>{hasLocation ? 'Location shared' : row.locationPermissionStatus === 'Denied' ? 'Denied' : row.locationPermissionStatus === 'GrantedUnavailable' ? 'Unavailable' : 'No location'}</span>
            <button className="new-btn new-btn-secondary" type="button" onClick={() => void deleteVisitor(row)} disabled={deletingId === row.id} aria-label={`Delete check-in for ${row.name?.trim() || 'visitor'}`}>{deletingId === row.id ? 'Deleting…' : 'Delete'}</button>
          </div>
        </article>
      })}</div> : <div className="dashboard-empty"><b>No matching visitor check-ins</b><p>{activeFilter === 'all' ? 'New visitor entries will appear here when people submit the welcome popup.' : 'There are no records in this category yet.'}</p>{activeFilter !== 'all' && <button className="new-btn new-btn-secondary" type="button" onClick={() => setActiveFilter('all')}>Show all visitors</button>}</div>}
    </div>
    <p className="dashboard-note">A visitor can submit their name and continue without sharing location. Location is recorded only when the visitor explicitly chooses to share it.</p>
  </div>
}

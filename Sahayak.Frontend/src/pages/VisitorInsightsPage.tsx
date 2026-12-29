import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { visitorCheckInsAPI, type VisitorCheckIn } from '../services/api'
import './visitor-insights.css'

type VisitorFilter = 'all' | 'named' | 'located' | 'no-location'

function formatVisitDate(value: string): string {
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? 'Date unavailable'
    : date.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })
}

export default function VisitorInsightsPage() {
  const [rows, setRows] = useState<VisitorCheckIn[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [deletingId, setDeletingId] = useState<number | null>(null)
  const [activeFilter, setActiveFilter] = useState<VisitorFilter>('all')
  const [search, setSearch] = useState('')
  const requestInFlight = useRef(false)
  const hasLoaded = useRef(false)
  const mounted = useRef(true)

  const load = useCallback(async (background = false) => {
    if (requestInFlight.current) return
    requestInFlight.current = true
    if (background) setRefreshing(true)
    else if (!hasLoaded.current) setLoading(true)
    setError('')
    try {
      const result = await visitorCheckInsAPI.getAdmin()
      if (mounted.current) {
        setRows(Array.isArray(result) ? result : [])
        setError('')
      }
    } catch (cause) {
      if (mounted.current) setError(cause instanceof Error ? cause.message : 'Unable to load visitor check-ins.')
    } finally {
      requestInFlight.current = false
      hasLoaded.current = true
      if (mounted.current) {
        setLoading(false)
        setRefreshing(false)
      }
    }
  }, [])

  useEffect(() => {
    mounted.current = true
    void load()
    const refreshTimer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void load(true)
    }, 30000)
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') void load(true)
    }
    document.addEventListener('visibilitychange', handleVisibility)
    return () => {
      mounted.current = false
      window.clearInterval(refreshTimer)
      document.removeEventListener('visibilitychange', handleVisibility)
    }
  }, [load])

  const deleteVisitor = async (row: VisitorCheckIn) => {
    const visitorName = row.name?.trim() || 'this visitor'
    if (!window.confirm('Delete the visitor check-in for ' + visitorName + '? This cannot be undone.')) return
    setDeletingId(row.id)
    setError('')
    setNotice('')
    try {
      await visitorCheckInsAPI.removeAdmin(row.id)
      setRows(current => current.filter(item => item.id !== row.id))
      setNotice('Visitor check-in deleted.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to delete visitor check-in.')
    } finally {
      setDeletingId(null)
    }
  }

  const withLocation = rows.filter(row => Boolean(row.location?.trim()) || (row.latitude != null && row.longitude != null)).length
  const namedVisitors = rows.filter(row => Boolean(row.name?.trim())).length
  const withoutLocation = rows.length - withLocation
  const filteredRows = useMemo(() => {
    const query = search.trim().toLocaleLowerCase()
    return rows
      .filter(row => {
        const hasLocation = Boolean(row.location?.trim()) || (row.latitude != null && row.longitude != null)
        if (activeFilter === 'named' && !row.name?.trim()) return false
        if (activeFilter === 'located' && !hasLocation) return false
        if (activeFilter === 'no-location' && hasLocation) return false
        if (!query) return true
        return [row.name, row.location, row.id.toString()].some(value => String(value ?? '').toLocaleLowerCase().includes(query))
      })
      .sort((a, b) => {
        const aTime = new Date(a.createdAt).getTime()
        const bTime = new Date(b.createdAt).getTime()
        return (Number.isNaN(bTime) ? 0 : bTime) - (Number.isNaN(aTime) ? 0 : aTime)
      })
  }, [rows, activeFilter, search])

  const filterLabel = activeFilter === 'named' ? 'Visitors who shared a name'
    : activeFilter === 'located' ? 'Visitors who shared location'
    : activeFilter === 'no-location' ? 'Visitors without location'
    : 'All visitors'

  return <div className="visitor-insights">
    <div className="visitor-insights-heading">
      <div className="visitor-insights-brand">
        <img src="/sahayak-icon.svg" alt="" width={44} height={44} />
        <div><h2>Visitor Insights</h2><p>People who checked in while visiting the Saha-yak website.</p></div>
      </div>
      <button className="new-btn new-btn-secondary" type="button" onClick={() => void load(true)} disabled={loading || refreshing}>
        {refreshing ? 'Refreshing…' : '↻ Refresh'}
      </button>
    </div>

    <div className="visitor-insights-stats" aria-label="Visitor check-in summary">
      <button type="button" className={'visitor-stat-card' + (activeFilter === 'all' ? ' is-selected' : '')} onClick={() => setActiveFilter('all')} aria-pressed={activeFilter === 'all'}>
        <small>Total check-ins</small><strong>{rows.length}</strong><span>Show all recorded visits</span>
      </button>
      <button type="button" className={'visitor-stat-card' + (activeFilter === 'named' ? ' is-selected' : '')} onClick={() => setActiveFilter('named')} aria-pressed={activeFilter === 'named'}>
        <small>Visitors who shared a name</small><strong>{namedVisitors}</strong><span>Name provided</span>
      </button>
      <button type="button" className={'visitor-stat-card' + (activeFilter === 'located' ? ' is-selected' : '')} onClick={() => setActiveFilter('located')} aria-pressed={activeFilter === 'located'}>
        <small>Visitors who shared location</small><strong>{withLocation}</strong><span>Location entered or recorded</span>
      </button>
      <button type="button" className={'visitor-stat-card' + (activeFilter === 'no-location' ? ' is-selected' : '')} onClick={() => setActiveFilter('no-location')} aria-pressed={activeFilter === 'no-location'}>
        <small>Without location</small><strong>{withoutLocation}</strong><span>No location recorded</span>
      </button>
    </div>

    {error && <div className="dashboard-alert" role="alert">{error}<button type="button" onClick={() => void load()}>Try again</button></div>}
    {notice && <div className="dashboard-success" role="status">{notice}</div>}

    <section className="dashboard-panel visitor-insights-panel">
      <div className="dashboard-panel-heading visitor-insights-toolbar">
        <div><h3>{filterLabel}</h3><p>Showing {filteredRows.length} of {rows.length} check-in(s), newest first.</p></div>
        <label className="visitor-insights-search">
          <span>Search visitors</span>
          <input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Name, location or ID" aria-label="Search visitors by name, location or ID" />
        </label>
      </div>

      {loading ? <div className="visitor-insights-state" role="status">Loading visitor insights…</div>
        : filteredRows.length ? <div className="visitor-insights-list">{filteredRows.map(row => {
          const hasManualLocation = Boolean(row.location?.trim())
          const hasCoordinates = row.latitude != null && row.longitude != null
          const hasLocation = hasManualLocation || hasCoordinates
          const mapUrl = hasCoordinates
            ? 'https://www.google.com/maps?q=' + encodeURIComponent(String(row.latitude) + ',' + String(row.longitude))
            : ''
          return <article className="visitor-insight-row" key={row.id}>
            <div className="visitor-insight-main">
              <span className="visitor-insight-avatar" aria-hidden="true">♙</span>
              <div className="visitor-insight-details">
                <b>{row.name?.trim() || 'Name not provided'}</b>
                <small>Visited {formatVisitDate(row.createdAt)}</small>
                <small>Location: {hasManualLocation ? row.location.trim() : hasCoordinates ? String(row.latitude) + ', ' + String(row.longitude) + ' (legacy GPS)' : 'Not provided'}</small>
                {mapUrl && <small><a href={mapUrl} target="_blank" rel="noreferrer">Open saved GPS location in Google Maps ↗</a>{row.accuracyMeters != null ? ' · Accuracy ±' + Math.round(row.accuracyMeters) + ' m' : ''}</small>}
                <small>Check-in ID: {row.id}</small>
              </div>
            </div>
            <div className="visitor-insight-actions">
              <span className={'visitor-insight-status' + (hasLocation ? ' has-location' : '')}>{hasManualLocation ? 'Location entered' : hasCoordinates ? 'Legacy GPS' : 'No location'}</span>
              <button className="new-btn new-btn-secondary" type="button" onClick={() => void deleteVisitor(row)} disabled={deletingId === row.id} aria-label={'Delete check-in for ' + (row.name?.trim() || 'visitor')}>
                {deletingId === row.id ? 'Deleting…' : 'Delete'}
              </button>
            </div>
          </article>
        })}</div>
        : <div className="visitor-insights-state">
          <b>{search.trim() ? 'No visitors match your search' : 'No matching visitor check-ins'}</b>
          <p>{search.trim() ? 'Try a different name, location or check-in ID.' : activeFilter === 'all' ? 'New visitor entries will appear here when people submit the welcome popup.' : 'There are no records in this category yet.'}</p>
          {(activeFilter !== 'all' || search) && <button className="new-btn new-btn-secondary" type="button" onClick={() => { setActiveFilter('all'); setSearch('') }}>Clear filters</button>}
        </div>}
    </section>
    <p className="dashboard-note visitor-insights-note">Visitor Insights shows manually entered village, town, area or city details. Older GPS-only records remain visible with their saved coordinates.</p>
  </div>
}

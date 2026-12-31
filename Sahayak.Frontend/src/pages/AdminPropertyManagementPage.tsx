import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { dashboardAPI, landBuyerRequirementsAPI, marketplaceAPI, resortsAPI, formatPropertyArea, createPropertyVideoThumbnail, type AdminLandBuyerRequirement, type AdminPropertyEnquiry, type AdminPropertyListing, type AdminPropertyVisit, type AdminPropertyAgent, type AdminPropertyPayment, type CreatePropertyListingDTO, type PropertyVideoMedia } from '../services/api'

type PropertyFilter = 'All' | 'Pending' | 'Published' | 'Rejected' | 'NeedsChanges'
type PropertyTab = 'listings' | 'enquiries' | 'visits' | 'payments' | 'buyerRequirements'

function formatAdminPropertyDate(value?: string, includeTime = true): string {
  if (!value) return 'Date unavailable'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Date unavailable'
  return date.toLocaleString('en-IN', includeTime ? { dateStyle: 'medium', timeStyle: 'short' } : { dateStyle: 'medium' })
}

function propertyPhotoUrls(imagesJson: string): string[] {
  try {
    const parsed: unknown = JSON.parse(imagesJson || '[]')
    return Array.isArray(parsed) ? parsed.filter((value): value is string => typeof value === 'string' && /^https?:\/\//i.test(value)).slice(0, 8) : []
  } catch { return [] }
}

function propertyVideos(value?: string): Array<{ url: string; thumbnailUrl: string }> {
  try {
    const parsed: unknown = JSON.parse(value || '[]')
    return Array.isArray(parsed) ? parsed.filter((item): item is { url: string; thumbnailUrl: string } => !!item && typeof item === 'object' && typeof (item as { url?: unknown }).url === 'string' && typeof (item as { thumbnailUrl?: unknown }).thumbnailUrl === 'string' && /^https:\/\//i.test((item as { url: string }).url) && /^https:\/\//i.test((item as { thumbnailUrl: string }).thumbnailUrl)).slice(0, 4) : []
  } catch { return [] }
}



function trapAdminDialogFocus(dialog: HTMLElement | null): () => void {
  if (!dialog) return () => {}
  const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
  const selector = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
  if (!dialog.hasAttribute('tabindex')) dialog.setAttribute('tabindex', '-1')
  const focusables = () => Array.from(dialog.querySelectorAll<HTMLElement>(selector)).filter(element => element.offsetParent !== null)
  ;(focusables()[0] || dialog).focus()
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Tab') return
    const items = focusables()
    if (!items.length) { event.preventDefault(); dialog.focus(); return }
    const first = items[0], last = items[items.length - 1]
    if (event.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) { event.preventDefault(); last.focus() }
    else if (!event.shiftKey && (document.activeElement === last || !dialog.contains(document.activeElement))) { event.preventDefault(); first.focus() }
  }
  dialog.addEventListener('keydown', onKeyDown)
  return () => { dialog.removeEventListener('keydown', onKeyDown); previous?.focus() }
}

function parseCsvRows(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const char = text[i]
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') { field += '"'; i++ }
      else if (char === '"') quoted = false
      else field += char
    } else if (char === '"') quoted = true
    else if (char === ',') { row.push(field); field = '' }
    else if (char === '\n' || char === '\r') {
      if (char === '\r' && text[i + 1] === '\n') i++
      row.push(field); field = ''
      if (row.some(value => value.trim())) rows.push(row)
      row = []
    } else field += char
  }
  if (quoted) throw new Error('The CSV contains an unclosed quoted field.')
  row.push(field)
  if (row.some(value => value.trim())) rows.push(row)
  return rows
}

type AdminPropertyFormState = CreatePropertyListingDTO & { areaAcres?: number; areaGuntas?: number; areaLength?: number; areaWidth?: number; latitude?: number; longitude?: number };

export default function AdminPropertyManagementPage() {
  const [items, setItems] = useState<AdminPropertyListing[]>([])
  const [propertyPage, setPropertyPage] = useState(1)
  const [propertyTotalCount, setPropertyTotalCount] = useState(0)
  const [propertyTotalPages, setPropertyTotalPages] = useState(1)
  const [propertyStatusCounts, setPropertyStatusCounts] = useState<Record<string, number>>({})
  const [enquiries, setEnquiries] = useState<AdminPropertyEnquiry[]>([])
  const [visits, setVisits] = useState<AdminPropertyVisit[]>([])
  const [agents, setAgents] = useState<AdminPropertyAgent[]>([])
  const [payments, setPayments] = useState<AdminPropertyPayment[]>([])
  const [buyerRequirements, setBuyerRequirements] = useState<AdminLandBuyerRequirement[]>([])
  const [tab, setTab] = useState<PropertyTab>('listings')
  const [filter, setFilter] = useState<PropertyFilter>('Pending')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [loadErrors, setLoadErrors] = useState<Partial<Record<PropertyTab, string>>>({})
  const [busyId, setBusyId] = useState<number | null>(null)
  const [visitDrafts, setVisitDrafts] = useState<Record<number, { meetupLocation: string; meetupMapUrl: string; pickupInstructions: string; meetupDate: string; meetupTime: string }>>({})
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [showAddProperty, setShowAddProperty] = useState(false)
  const adminModalHistoryKey = useRef('')
  const loadRequestId = useRef(0)
  const hasLoadedOnce = useRef(false)
  const [savingNewProperty, setSavingNewProperty] = useState(false)
  const [importingCsv, setImportingCsv] = useState(false)
  const [editingPropertyId, setEditingPropertyId] = useState<number | null>(null)
  const [uploadingMedia, setUploadingMedia] = useState(false)
  const [mediaProgress, setMediaProgress] = useState(0)
  const [newProperty, setNewProperty] = useState<AdminPropertyFormState>({
    title: '', propertyType: 'Agricultural land', listingType: 'Sale', rentPeriod: 'Monthly', price: 0,
    landAreaUnit: 'acre-gunta', areaAcres: 0, areaGuntas: 0, city: 'Kumta', locality: '', contactPhone: '', description: '', status: 'Published'
  })

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 300)
    return () => window.clearTimeout(timer)
  }, [search])

  const load = useCallback(async () => {
    const requestId = ++loadRequestId.current
    if (hasLoadedOnce.current) setRefreshing(true)
    else setLoading(true)
    setError('')
    try {
      const [propertyRows, enquiryRows, visitRows, paymentRows, requirementRows, agentRows] = await Promise.allSettled([
        dashboardAPI.getAdminPropertiesPage({ page: propertyPage, pageSize: 25, status: filter, search: debouncedSearch }),
        dashboardAPI.getAdminPropertyEnquiries(),
        dashboardAPI.getAdminPropertyVisits(),
        marketplaceAPI.getAdminPropertyPayments(),
        dashboardAPI.getAdminLandBuyerRequirements(),
        dashboardAPI.getAdminPropertyAgents()
      ])
      if (requestId !== loadRequestId.current) return
      const failures: Partial<Record<PropertyTab, string>> = {}
      const describe = (cause: unknown) => cause instanceof Error ? cause.message : 'Request failed. Please retry.'
      if (propertyRows.status === 'fulfilled' && propertyRows.value && Array.isArray(propertyRows.value.items)) {
        setItems(propertyRows.value.items)
        setPropertyTotalCount(Number.isFinite(propertyRows.value.totalCount) ? propertyRows.value.totalCount : propertyRows.value.items.length)
        setPropertyTotalPages(Math.max(1, Number(propertyRows.value.totalPages) || 1))
        setPropertyStatusCounts(propertyRows.value.statusCounts || {})
      } else {
        failures.listings = propertyRows.status === 'rejected' ? describe(propertyRows.reason) : 'The property listing response was invalid. Please retry.'
      }
      if (enquiryRows.status === 'fulfilled' && Array.isArray(enquiryRows.value)) setEnquiries(enquiryRows.value)
      else failures.enquiries = enquiryRows.status === 'rejected' ? describe(enquiryRows.reason) : 'The enquiry response was invalid. Please retry.'
      if (visitRows.status === 'fulfilled' && Array.isArray(visitRows.value)) setVisits(visitRows.value)
      else failures.visits = visitRows.status === 'rejected' ? describe(visitRows.reason) : 'The visit response was invalid. Please retry.'
      if (paymentRows.status === 'fulfilled' && Array.isArray(paymentRows.value)) setPayments(paymentRows.value)
      else failures.payments = paymentRows.status === 'rejected' ? describe(paymentRows.reason) : 'The payment response was invalid. Please retry.'
      if (requirementRows.status === 'fulfilled' && Array.isArray(requirementRows.value)) setBuyerRequirements(requirementRows.value)
      else failures.buyerRequirements = requirementRows.status === 'rejected' ? describe(requirementRows.reason) : 'The buyer enquiry response was invalid. Please retry.'
      if (agentRows.status === 'fulfilled' && Array.isArray(agentRows.value)) setAgents(agentRows.value)
      else failures.visits = [failures.visits, 'Agent assignments: ' + (agentRows.status === 'rejected' ? describe(agentRows.reason) : 'The agent response was invalid.')].filter(Boolean).join(' ')
      setLoadErrors(failures)
      if (failures.listings && !hasLoadedOnce.current) setError(failures.listings)
      hasLoadedOnce.current = true
    } finally {
      if (requestId === loadRequestId.current) {
        hasLoadedOnce.current = true
        setLoading(false)
        setRefreshing(false)
      }
    }
  }, [propertyPage, filter, debouncedSearch])

  useEffect(() => {
    void load()
    return () => { loadRequestId.current += 1 }
  }, [load])

  useEffect(() => {
    if (!showAddProperty) return
    const key = crypto.randomUUID()
    adminModalHistoryKey.current = key
    window.history.pushState({ ...(window.history.state || {}), adminPropertyModal: key }, '', window.location.href)
    const closeOnBack = () => {
      adminModalHistoryKey.current = ''
      setShowAddProperty(false)
      setEditingPropertyId(null)
    }
    window.addEventListener('popstate', closeOnBack)
    return () => {
      window.removeEventListener('popstate', closeOnBack)
      if (adminModalHistoryKey.current === key && window.history.state?.adminPropertyModal === key) {
        adminModalHistoryKey.current = ''
        window.history.back()
      }
    }
  }, [showAddProperty])

  useEffect(() => {
    if (!showAddProperty) return
    return trapAdminDialogFocus(document.querySelector('.admin-property-edit-dialog'))
  }, [showAddProperty])

  useEffect(() => {
    if (!showAddProperty) return
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented && !savingNewProperty && !uploadingMedia) {
        event.preventDefault()
        setShowAddProperty(false)
        setEditingPropertyId(null)
      }
    }
    document.addEventListener('keydown', closeOnEscape)
    return () => document.removeEventListener('keydown', closeOnEscape)
  }, [showAddProperty, savingNewProperty, uploadingMedia])

  const counts = useMemo(() => ({
    all: Object.values(propertyStatusCounts).reduce((sum, count) => sum + count, 0),
    pending: propertyStatusCounts.Pending || 0,
    published: propertyStatusCounts.Published || 0,
    rejected: propertyStatusCounts.Rejected || 0
  }), [propertyStatusCounts])

  const visible = items

  const moderate = async (item: AdminPropertyListing, status: 'Published' | 'Rejected' | 'NeedsChanges') => {
    setBusyId(item.id); setError(''); setNotice('')
    try {
      await dashboardAPI.moderateProperty(item.id, status)
      setItems(current => current.map(x => x.id === item.id ? { ...x, status } : x))
      setPropertyStatusCounts(current => ({ ...current, [item.status]: Math.max(0, (current[item.status] || 0) - 1), [status]: (current[status] || 0) + 1 }))
      setNotice(`${item.referenceId} updated to ${status}.`)
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to update this listing.') }
    finally { setBusyId(null) }
  }

  const createProperty = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSavingNewProperty(true); setError(''); setNotice('')
    try {
      const { areaAcres: _areaAcres, areaGuntas: _areaGuntas, areaLength: _areaLength, areaWidth: _areaWidth, ...propertyFields } = newProperty
      const payload: CreatePropertyListingDTO = { ...propertyFields, imageUrls: newProperty.imageUrls || [], videos: newProperty.videos || [] }
      const result = editingPropertyId
        ? await marketplaceAPI.updateAdminProperty(editingPropertyId, payload)
        : await marketplaceAPI.createAdminProperty(payload)
      setNotice(editingPropertyId ? `Property ${result.referenceId} updated successfully.` : `Property ${result.referenceId} created successfully.`)
      setNewProperty({ title: '', propertyType: 'Agricultural land', listingType: 'Sale', rentPeriod: 'Monthly', price: 0, landAreaUnit: 'acre-gunta', areaAcres: 0, areaGuntas: 0, city: 'Kumta', locality: '', contactPhone: '', description: '', status: 'Published', imageUrls: [], videos: [] })
      setEditingPropertyId(null)
      setShowAddProperty(false)
      await load()
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to save property.') }
    finally { setSavingNewProperty(false) }
  }

  const editProperty = (item: AdminPropertyListing) => {
    setEditingPropertyId(item.id)
    setNewProperty({
      title: item.title, propertyType: item.propertyType, listingType: item.listingType, rentPeriod: item.rentPeriod || 'Monthly', price: Number(item.price),
      landArea: item.landArea ?? undefined, landAreaUnit: item.landAreaUnit || 'acre-gunta', areaAcres: item.landAreaUnit === 'acre-gunta' ? Math.floor(Number(item.landArea || 0) / 40) : 0, areaGuntas: item.landAreaUnit === 'acre-gunta' ? Number(item.landArea || 0) % 40 : 0,
      city: item.city, locality: item.locality, address: item.address || '', pinCode: item.pinCode || '',
      contactPhone: item.contactPhone || item.ownerPhone || '', description: item.description || '', status: item.status, latitude: item.latitude ?? undefined, longitude: item.longitude ?? undefined,
      imageUrls: propertyPhotoUrls(item.imagesJson), aiVisualizationImageUrls: propertyPhotoUrls(item.aiVisualizationImagesJson || "[]"), videos: propertyVideos(item.videosJson)
    })
    setShowAddProperty(true)
    setError(''); setNotice('')
  }

  const uploadPropertyPhotos = async (files: FileList | null) => {
    if (!files?.length) return
    const selected = Array.from(files)
    if (selected.some(file => !['image/jpeg', 'image/png', 'image/webp'].includes(file.type))) { setError('Use JPG, PNG or WebP property photos only.'); return }
    if (selected.some(file => file.size > 8 * 1024 * 1024)) { setError('Each property photo must be 8 MB or smaller.'); return }
    if ((newProperty.imageUrls || []).length + selected.length > 8) { setError('A property can have up to 8 photos. Remove a photo before adding more.'); return }
    setUploadingMedia(true); setMediaProgress(0); setError('')
    try {
      const uploaded: string[] = []
      for (const file of selected) uploaded.push(await resortsAPI.uploadAdminMedia(file, setMediaProgress))
      setNewProperty(value => ({ ...value, imageUrls: [...(value.imageUrls || []), ...uploaded] }))
      setNotice(`${uploaded.length} property photo(s) uploaded.`)
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to upload property photos.') }
    finally { setUploadingMedia(false); setMediaProgress(0) }
  }


  const importPropertyCsv = async (file: File | null) => {
    if (!file) return
    setImportingCsv(true); setError(''); setNotice('')
    try {
      const rows = parseCsvRows(await file.text())
      if (rows.length < 2) throw new Error('The CSV has no property rows.')
      const headers = rows[0].map(value => value.trim().replace(/^\uFEFF/, '').toLowerCase())
      if (new Set(headers).size !== headers.length) throw new Error('The CSV contains duplicate column names.')
      const column = (name: string) => headers.indexOf(name.toLowerCase())
      const required = ['title', 'propertytype', 'listingtype', 'description', 'priceinr', 'landarea', 'landareaunit', 'city', 'locality', 'address', 'contactphone', 'status']
      const missing = required.filter(name => column(name) < 0)
      if (missing.length) throw new Error('Missing CSV columns: ' + missing.join(', '))
      const get = (row: string[], name: string) => (row[column(name)] || '').trim()
      let imported = 0
      const failures: string[] = []
      for (let index = 1; index < rows.length; index++) {
        const row = rows[index]
        try {
          if (row.length !== headers.length) throw new Error('The number of columns does not match the header row.')
          const title = get(row, 'Title')
          const price = Number(get(row, 'PriceINR').replace(/[₹,\s]/g, ''))
          const area = Number(get(row, 'LandArea'))
          const sourceUnit = get(row, 'LandAreaUnit').toLowerCase()
          const status = get(row, 'Status')
          if (!['acre', 'acre-gunta', 'gunta', 'sqft', 'cent', 'dimensions', 'sqyd'].includes(sourceUnit)) throw new Error('LandAreaUnit must be acre, acre-gunta, gunta, sqft, cent, dimensions or sqyd.')
          if (!title || !Number.isFinite(price) || price <= 0 || !get(row, 'City') || !get(row, 'Locality') || get(row, 'Address').length < 8 || !get(row, 'ContactPhone')) {
            throw new Error('title, positive price, city, locality and contact phone are required')
          }
          if (status.toLowerCase() !== 'pending') throw new Error('CSV status must be Pending for safe review')
          const landAreaUnit = sourceUnit === 'acre' ? 'acre-gunta' : sourceUnit
          const landArea = Number.isFinite(area) && area > 0
            ? sourceUnit === 'acre' ? area * 40 : area
            : undefined
          const notes = [get(row, 'PriceBasis') ? 'Price basis: ' + get(row, 'PriceBasis') : '', get(row, 'VerificationNotes')].filter(Boolean).join('\n')
          const description = [get(row, 'Description'), notes ? 'Admin verification notes (not verified): ' + notes : ''].filter(Boolean).join('\n\n')
          await marketplaceAPI.createAdminProperty({
            title,
            propertyType: /agricultural/i.test(get(row, 'PropertyType')) ? 'Agricultural land' : 'Residential plots',
            listingType: get(row, 'ListingType') || 'Sale',
            rentPeriod: get(row, 'RentPeriod') || 'Monthly',
            description,
            price,
            landArea,
            landAreaUnit,
            city: get(row, 'City'),
            locality: get(row, 'Locality'),
            address: get(row, 'Address'),
            contactPhone: get(row, 'ContactPhone'),
            status: 'Pending',
            imageUrls: [],
            videos: []
          })
          imported++
        } catch (cause) {
          failures.push('Row ' + (index + 1) + ': ' + (cause instanceof Error ? cause.message : 'Import failed'))
        }
      }
      await load()
      setFilter('Pending')
      setTab('listings')
      setNotice(imported + ' pending listing(s) imported.' + (failures.length ? ' ' + failures.length + ' row(s) failed: ' + failures.slice(0, 3).join(' | ') : ' All imported listings are awaiting admin review.'))
      if (failures.length) setError(failures.join('\n'))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to import this CSV file.')
    } finally { setImportingCsv(false) }
  }

  const uploadAiVisualizationPhotos = async (files: FileList | null) => {
    if (!files?.length) return
    const selected = Array.from(files)
    if (selected.some(file => !['image/jpeg', 'image/png', 'image/webp'].includes(file.type))) { setError('Use JPG, PNG or WebP AI visualization images only.'); return }
    if (selected.some(file => file.size > 8 * 1024 * 1024)) { setError('Each AI visualization image must be 8 MB or smaller.'); return }
    if ((newProperty.aiVisualizationImageUrls || []).length + selected.length > 4) { setError('A property can have up to 4 AI visualization images.'); return }
    setUploadingMedia(true); setMediaProgress(0); setError('')
    try {
      const uploaded: string[] = []
      for (const file of selected) uploaded.push(await resortsAPI.uploadAdminMedia(file, setMediaProgress))
      setNewProperty(value => ({ ...value, aiVisualizationImageUrls: [...(value.aiVisualizationImageUrls || []), ...uploaded] }))
      setNotice(`${uploaded.length} AI visualization image(s) uploaded.`)
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to upload AI visualization images.') }
    finally { setUploadingMedia(false); setMediaProgress(0) }
  }

  const uploadPropertyVideos = async (files: FileList | null) => {
    if (!files?.length) return
    const selected = Array.from(files)
    if (selected.some(file => file.type !== 'video/mp4' && !file.name.toLowerCase().endsWith('.mp4'))) { setError('Please select MP4 videos only.'); return }
    if (selected.some(file => file.size > 100 * 1024 * 1024)) { setError('Each property video must be 100 MB or smaller.'); return }
    if ((newProperty.videos || []).length + selected.length > 4) { setError('A property can have up to 4 videos. Remove a video before adding more.'); return }
    setUploadingMedia(true); setMediaProgress(0); setError('')
    try {
      const uploaded: PropertyVideoMedia[] = []
      for (const file of selected) {
        const videoUrl = await resortsAPI.uploadAdminMedia(file, setMediaProgress)
        const thumbnailFile = await createPropertyVideoThumbnail(file)
        const thumbnailUrl = await resortsAPI.uploadAdminMedia(thumbnailFile)
        uploaded.push({ url: videoUrl, thumbnailUrl })
      }
      setNewProperty(value => ({ ...value, videos: [...(value.videos || []), ...uploaded] }))
      setNotice(`${uploaded.length} property video(s) uploaded.`)
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to upload property videos.') }
    finally { setUploadingMedia(false); setMediaProgress(0) }
  }

  const removePropertyPhoto = (url: string) => setNewProperty(value => ({ ...value, imageUrls: (value.imageUrls || []).filter(item => item !== url) }))
  const removePropertyVideo = (url: string) => setNewProperty(value => ({ ...value, videos: (value.videos || []).filter(item => item.url !== url) }))

  const updateEnquiry = async (item: AdminPropertyEnquiry, status: 'New' | 'Contacted' | 'Closed') => {
    setBusyId(item.id); setError(''); setNotice('')
    try {
      await dashboardAPI.updateAdminPropertyEnquiryStatus(item.id, status)
      setEnquiries(current => current.map(x => x.id === item.id ? { ...x, status } : x))
      setNotice(`Enquiry for ${item.propertyReference} updated to ${status}.`)
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to update enquiry.') }
    finally { setBusyId(null) }
  }

  const updateBuyerRequirement = async (item: AdminLandBuyerRequirement, status: 'New' | 'Contacted' | 'Interested' | 'Closed') => {
    setBusyId(item.id); setError(''); setNotice('')
    try {
      await dashboardAPI.updateAdminLandBuyerRequirementStatus(item.id, status)
      setBuyerRequirements(current => current.map(x => x.id === item.id ? { ...x, status } : x))
      setNotice(`${item.referenceId} updated to ${status}.`)
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to update buyer requirement.') }
    finally { setBusyId(null) }
  }

  const removeListing = async (item: AdminPropertyListing) => {
    if (!window.confirm('Delete property ' + item.referenceId + '? Related enquiries and visit records will also be removed.')) return
    setBusyId(item.id); setError(''); setNotice('')
    try {
      await dashboardAPI.removeAdminProperty(item.id)
      setItems(rows => rows.filter(row => row.id !== item.id))
      setPropertyTotalCount(count => Math.max(0, count - 1))
      setPropertyStatusCounts(current => ({ ...current, [item.status]: Math.max(0, (current[item.status] || 0) - 1) }))
      setNotice('Property listing deleted.')
    }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to delete property listing.') }
    finally { setBusyId(null) }
  }

  const removeEnquiry = async (item: AdminPropertyEnquiry) => {
    if (!window.confirm('Delete customer enquiry for ' + item.propertyReference + '?')) return
    setBusyId(item.id); setError(''); setNotice('')
    try { await dashboardAPI.removeAdminPropertyEnquiry(item.id); setEnquiries(rows => rows.filter(row => row.id !== item.id)); setNotice('Property enquiry deleted.') }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to delete property enquiry.') }
    finally { setBusyId(null) }
  }

  const removeVisit = async (item: AdminPropertyVisit) => {
    if (item.status === 'Confirmed' || item.status === 'Completed') { setError('Confirmed or completed visits cannot be deleted. Cancel the visit first if appropriate.'); return }
    if (!window.confirm('Delete property visit request for ' + item.propertyReference + '?')) return
    setBusyId(item.id); setError(''); setNotice('')
    try { await dashboardAPI.removeAdminPropertyVisit(item.id); setVisits(rows => rows.filter(row => row.id !== item.id)); setNotice('Property visit request deleted.') }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to delete property visit.') }
    finally { setBusyId(null) }
  }

  const removeBuyerRequirement = async (item: AdminLandBuyerRequirement) => {
    if (!window.confirm('Delete buyer enquiry ' + item.referenceId + '?')) return
    setBusyId(item.id); setError(''); setNotice('')
    try { await landBuyerRequirementsAPI.removeAdmin(item.id); setBuyerRequirements(rows => rows.filter(row => row.id !== item.id)); setNotice('Buyer enquiry deleted.') }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to delete buyer enquiry.') }
    finally { setBusyId(null) }
  }


  const reviewPayment = async (item: AdminPropertyPayment, status: 'Approved' | 'Rejected') => {
    setBusyId(item.id); setError(''); setNotice('')
    try {
      await marketplaceAPI.reviewAdminPropertyPayment(item.id, status)
      setPayments(current => current.map(x => x.id === item.id ? { ...x, status } : x))
      if (item.purpose === 'Visit' && item.propertyVisitId) {
        setVisits(current => current.map(x => x.id === item.propertyVisitId ? { ...x, paymentStatus: status === 'Approved' ? 'Payment Approved' : 'Payment Rejected' } : x))
      }
      setNotice(`${item.purpose} payment for ${item.propertyReference} marked ${status}.`)
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to review property payment.') }
    finally { setBusyId(null) }
  }

  const saveVisitCoordination = async (item: AdminPropertyVisit) => {
    const draft = visitDrafts[item.id] || {
      meetupLocation: item.meetupLocation || '', meetupMapUrl: item.meetupMapUrl || '',
      pickupInstructions: item.pickupInstructions || '',
      meetupDate: item.meetupDate ? item.meetupDate.slice(0, 10) : item.preferredDate?.slice(0, 10) || '',
      meetupTime: item.meetupTime || item.preferredTime || ''
    }
    setBusyId(item.id); setError(''); setNotice('')
    try {
      const saved = await dashboardAPI.updateAdminPropertyVisitCoordination(item.id, draft)
      setVisits(current => current.map(x => x.id === item.id ? { ...x, ...saved } : x))
      setVisitDrafts(current => { const next = { ...current }; delete next[item.id]; return next })
      setNotice(`Meetup and pickup details saved for ${item.propertyReference}.`)
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to save meetup details.') }
    finally { setBusyId(null) }
  }

  const assignVisit = async (item: AdminPropertyVisit, agentFirebaseUid: string) => {
    setBusyId(item.id); setError(''); setNotice('')
    try {
      const result = await dashboardAPI.assignAdminPropertyVisit(item.id, agentFirebaseUid || null)
      setVisits(current => current.map(x => x.id === item.id ? { ...x, assignedAgentFirebaseUid: result.assignedAgentFirebaseUid || null, assignedAgentName: result.assignedAgentName || null } : x))
      setNotice(agentFirebaseUid ? `Visit for ${item.propertyReference} assigned to ${result.assignedAgentName || 'agent'}.` : `Visit for ${item.propertyReference} retained by Admin.`)
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to assign visiting responsibility.') }
    finally { setBusyId(null) }
  }

  const updateVisit = async (item: AdminPropertyVisit, status: 'Requested' | 'Confirmed' | 'Completed' | 'Cancelled') => {
    setBusyId(item.id); setError(''); setNotice('')
    try {
      await dashboardAPI.updateAdminPropertyVisitStatus(item.id, status)
      setVisits(current => current.map(x => x.id === item.id ? { ...x, status } : x))
      setNotice(`Visit for ${item.propertyReference} updated to ${status}.`)
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to update visit.') }
    finally { setBusyId(null) }
  }

  return <div className="dashboard-panel admin-accounts-panel admin-property-management-panel">
    <div className="dashboard-panel-heading"><div><h3>Property management</h3><p>Review listings, customer enquiries and property visit requests.</p></div><div className="admin-account-actions"><label className="new-btn new-btn-secondary" style={{ cursor: importingCsv ? "wait" : "pointer" }}>{importingCsv ? "Importing CSV…" : "Import CSV"}<input type="file" accept=".csv,text/csv" disabled={importingCsv} style={{ display: "none" }} onChange={e => { void importPropertyCsv(e.target.files?.[0] || null); e.currentTarget.value = "" }} /></label><button className="new-btn new-btn-primary" onClick={() => { if (showAddProperty) { setShowAddProperty(false); setEditingPropertyId(null) } else { setEditingPropertyId(null); setNewProperty({ title: '', propertyType: 'Agricultural land', listingType: 'Sale', rentPeriod: 'Monthly', price: 0, landAreaUnit: 'acre-gunta', city: 'Kumta', locality: '', contactPhone: '', description: '', status: 'Published', imageUrls: [], videos: [] }); setShowAddProperty(true) } }}>{showAddProperty ? 'Close form' : '+ Add property'}</button><button type="button" className="new-btn new-btn-secondary" onClick={() => void load()} disabled={refreshing || busyId !== null} aria-busy={refreshing}>{refreshing ? 'Refreshing…' : '↻ Refresh'}</button></div></div>
    {showAddProperty && (editingPropertyId ? <div className="admin-property-edit-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget && !savingNewProperty && !uploadingMedia) { setShowAddProperty(false); setEditingPropertyId(null) } }}>
      <section className="admin-property-edit-dialog" role="dialog" aria-modal="true" aria-labelledby="admin-property-edit-title">
        <div className="admin-property-edit-heading"><div><span>PROPERTY LISTING</span><h3 id="admin-property-edit-title">Edit property details</h3><p>Update listing information, photos and videos.</p></div><button type="button" aria-label="Close edit property" disabled={savingNewProperty || uploadingMedia} onClick={() => { setShowAddProperty(false); setEditingPropertyId(null) }}>×</button></div>
        <form className="property-listing-form admin-property-edit-form" onSubmit={createProperty}>
      <h3>{editingPropertyId ? 'Edit property details' : 'Add property directly'}</h3><p>{editingPropertyId ? 'Update listing information, photos and videos. Changes are saved immediately.' : 'Add complete property details, photos and videos before publishing.'}</p>
      <div className="property-area-inputs">
        <label className="property-wizard-field"><span>Listing title *</span><input required minLength={3} maxLength={160} value={newProperty.title} onChange={e => setNewProperty(v => ({ ...v, title: e.target.value }))} /></label>
        <label className="property-wizard-field"><span>Property type *</span><select value={newProperty.propertyType} onChange={e => setNewProperty(v => ({ ...v, propertyType: e.target.value }))}><option>Agricultural land</option><option>Residential plots</option><option>Houses</option><option>Commercial</option></select></label>
        <label className="property-wizard-field"><span>Listing purpose</span><select value={newProperty.listingType} onChange={e => setNewProperty(v => ({ ...v, listingType: e.target.value }))}><option value="Sale">Sale</option><option value="Rent">Rent</option></select></label>
        {newProperty.listingType === 'Rent' && <label className="property-wizard-field"><span>Rent period *</span><select required value={newProperty.rentPeriod || 'Monthly'} onChange={e => setNewProperty(v => ({ ...v, rentPeriod: e.target.value }))}><option value="Monthly">Monthly</option><option value="Yearly">Yearly</option></select></label>}
        <label className="property-wizard-field"><span>Price (₹) *</span><input required type="number" min="1" value={newProperty.price || ''} onChange={e => setNewProperty(v => ({ ...v, price: Number(e.target.value) }))} /></label>
      </div>
      <div className="property-area-inputs">
        <label className="property-wizard-field"><span>Area measurement</span><select value={newProperty.landAreaUnit || 'acre-gunta'} onChange={e => setNewProperty(v => ({ ...v, landAreaUnit: e.target.value, landArea: undefined, areaAcres: 0, areaGuntas: 0 }))}><option value="acre-gunta">Acres + guntas</option><option value="acre">Acres</option><option value="gunta">Guntas</option><option value="sqft">Square feet</option><option value="cent">Cents</option><option value="dimensions">Length × width (feet)</option><option value="sqyd">Square yards</option></select></label>
        {newProperty.landAreaUnit === 'acre-gunta' ? <><label className="property-wizard-field"><span>Acres</span><input type="number" min="0" step="1" value={(newProperty as any).areaAcres ?? ''} onChange={e => setNewProperty(v => { const acres = Math.max(0, Number(e.target.value) || 0); const guntas = Number((v as any).areaGuntas) || 0; return { ...v, areaAcres: acres, landArea: acres * 40 + guntas } as any })} /></label><label className="property-wizard-field"><span>Guntas</span><input type="number" min="0" max="39.999" step="0.001" value={(newProperty as any).areaGuntas ?? ''} onChange={e => setNewProperty(v => { const guntas = Math.max(0, Number(e.target.value) || 0); const acres = Number((v as any).areaAcres) || 0; return { ...v, areaGuntas: guntas, landArea: acres * 40 + guntas } as any })} /></label></> : newProperty.landAreaUnit !== 'dimensions' && <label className="property-wizard-field"><span>Area</span><input type="number" min="0" step="0.001" value={newProperty.landArea ?? ''} onChange={e => setNewProperty(v => ({ ...v, landArea: e.target.value ? Number(e.target.value) : undefined }))} /></label>}
        {newProperty.landAreaUnit === 'dimensions' && <><label className="property-wizard-field"><span>Length (ft)</span><input type="number" min="0" step="0.01" value={(newProperty as any).areaLength ?? ''} onChange={e => setNewProperty(v => { const length = Number(e.target.value) || 0; return { ...v, areaLength: length, landArea: length * (Number((v as any).areaWidth) || 0), landAreaUnit: 'dimensions' } })} /></label><label className="property-wizard-field"><span>Width (ft)</span><input type="number" min="0" step="0.01" value={(newProperty as any).areaWidth ?? ''} onChange={e => setNewProperty(v => { const width = Number(e.target.value) || 0; return { ...v, areaWidth: width, landArea: width * (Number((v as any).areaLength) || 0), landAreaUnit: 'dimensions' } })} /></label></>}
        <small>1 acre = 40 guntas · 1 cent = 435.6 sq. ft.</small>
      </div>
      <div className="property-area-inputs">
        <label className="property-wizard-field"><span>City / town *</span><input required value={newProperty.city} onChange={e => setNewProperty(v => ({ ...v, city: e.target.value }))} /></label>
        <label className="property-wizard-field"><span>Locality / village *</span><input required value={newProperty.locality} onChange={e => setNewProperty(v => ({ ...v, locality: e.target.value }))} /></label>
        <label className="property-wizard-field"><span>Contact mobile *</span><input required type="tel" maxLength={20} value={newProperty.contactPhone} onChange={e => setNewProperty(v => ({ ...v, contactPhone: e.target.value }))} /></label>
        <label className="property-wizard-field"><span>Full address *</span><input required minLength={8} maxLength={500} value={newProperty.address || ''} onChange={e => setNewProperty(v => ({ ...v, address: e.target.value }))} /></label>
        <label className="property-wizard-field"><span>PIN code</span><input inputMode="numeric" maxLength={10} value={newProperty.pinCode || ''} onChange={e => setNewProperty(v => ({ ...v, pinCode: e.target.value }))} /></label>
        <label className="property-wizard-field"><span>Map latitude (optional)</span><input type="number" step="any" value={newProperty.latitude ?? ''} onChange={e => setNewProperty(v => ({ ...v, latitude: e.target.value ? Number(e.target.value) : undefined }))} /></label>
        <label className="property-wizard-field"><span>Map longitude (optional)</span><input type="number" step="any" value={newProperty.longitude ?? ''} onChange={e => setNewProperty(v => ({ ...v, longitude: e.target.value ? Number(e.target.value) : undefined }))} /></label>
      </div>
      <label className="property-wizard-field"><span>Description</span><textarea rows={3} maxLength={3000} value={newProperty.description || ''} onChange={e => setNewProperty(v => ({ ...v, description: e.target.value }))} /></label>
      <label className="property-wizard-field"><span>AI visualization images (shown before unlock; clearly labelled)</span><input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={uploadingMedia || (newProperty.aiVisualizationImageUrls || []).length >= 4} onChange={e => { void uploadAiVisualizationPhotos(e.target.files); e.currentTarget.value = "" }} /></label>
      {(newProperty.aiVisualizationImageUrls || []).map(url => <span key={url}><img src={url} alt="AI visualization" /><button type="button" onClick={() => setNewProperty(v => ({ ...v, aiVisualizationImageUrls: (v.aiVisualizationImageUrls || []).filter(x => x !== url) }))}>Remove AI image</button></span>)}
      <label className="property-wizard-field"><span>Property photos (JPG, PNG, WebP · max 8 MB each)</span><input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={uploadingMedia} onChange={e => { void uploadPropertyPhotos(e.target.files); e.currentTarget.value = '' }} /></label>
      {(newProperty.imageUrls || []).length > 0 && <div className="admin-property-review-photos">{(newProperty.imageUrls || []).map(url => <span key={url}><img src={url} alt="Property" /><button type="button" onClick={() => removePropertyPhoto(url)}>Remove</button></span>)}</div>}
      <label className="property-wizard-field"><span>Property videos (MP4 · max 100 MB each · up to 4)</span><input type="file" accept="video/mp4,.mp4" multiple disabled={uploadingMedia || (newProperty.videos || []).length >= 4} onChange={e => { void uploadPropertyVideos(e.target.files); e.currentTarget.value = '' }} /></label>
      {(newProperty.videos || []).length > 0 && <div className="admin-property-review-videos">{(newProperty.videos || []).map(video => <span key={video.url}><video src={video.url} poster={video.thumbnailUrl} controls preload="metadata" /><button type="button" onClick={() => removePropertyVideo(video.url)}>Remove</button></span>)}</div>}
      {uploadingMedia && <small role="status">Uploading media… {mediaProgress}%</small>}
      <label className="property-wizard-field"><span>Publish status</span><select value={newProperty.status || 'Published'} onChange={e => setNewProperty(v => ({ ...v, status: e.target.value }))}><option value="Published">Publish now</option><option value="Pending">Save as pending</option>{editingPropertyId && newProperty.status === 'Rejected' && <option value="Rejected">Rejected</option>}{editingPropertyId && newProperty.status === 'NeedsChanges' && <option value="NeedsChanges">Needs changes</option>}</select></label>
      <div className="admin-account-actions"><button type="submit" className="new-btn new-btn-primary" disabled={savingNewProperty || uploadingMedia}>{savingNewProperty ? 'Saving…' : editingPropertyId ? 'Save changes' : 'Create property'}</button><button type="button" className="new-btn new-btn-secondary" onClick={() => { setShowAddProperty(false); setEditingPropertyId(null) }}>Cancel</button></div>
        </form>
      </section>
    </div> : <div className="admin-property-edit-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget && !savingNewProperty && !uploadingMedia) { setShowAddProperty(false); setEditingPropertyId(null) } }}>
      <section className="admin-property-edit-dialog" role="dialog" aria-modal="true" aria-labelledby="admin-property-edit-title">
        <div className="admin-property-edit-heading"><div><span>PROPERTY LISTING</span><h3 id="admin-property-edit-title">Add property directly</h3><p>Add complete property details, photos and videos before publishing.</p></div><button type="button" aria-label="Close add property" disabled={savingNewProperty || uploadingMedia} onClick={() => { setShowAddProperty(false); setEditingPropertyId(null) }}>×</button></div>
      <form className="property-listing-form admin-property-edit-form" onSubmit={createProperty}>
      <div className="property-area-inputs">
        <label className="property-wizard-field"><span>Listing title *</span><input required minLength={3} maxLength={160} value={newProperty.title} onChange={e => setNewProperty(v => ({ ...v, title: e.target.value }))} /></label>
        <label className="property-wizard-field"><span>Property type *</span><select value={newProperty.propertyType} onChange={e => setNewProperty(v => ({ ...v, propertyType: e.target.value }))}><option>Agricultural land</option><option>Residential plots</option><option>Houses</option><option>Commercial</option></select></label>
        <label className="property-wizard-field"><span>Listing purpose</span><select value={newProperty.listingType} onChange={e => setNewProperty(v => ({ ...v, listingType: e.target.value }))}><option value="Sale">Sale</option><option value="Rent">Rent</option></select></label>
        {newProperty.listingType === 'Rent' && <label className="property-wizard-field"><span>Rent period *</span><select required value={newProperty.rentPeriod || 'Monthly'} onChange={e => setNewProperty(v => ({ ...v, rentPeriod: e.target.value }))}><option value="Monthly">Monthly</option><option value="Yearly">Yearly</option></select></label>}
        <label className="property-wizard-field"><span>Price (₹) *</span><input required type="number" min="1" value={newProperty.price || ''} onChange={e => setNewProperty(v => ({ ...v, price: Number(e.target.value) }))} /></label>
      </div>
      <div className="property-area-inputs">
        <label className="property-wizard-field"><span>Area measurement</span><select value={newProperty.landAreaUnit || 'acre-gunta'} onChange={e => setNewProperty(v => ({ ...v, landAreaUnit: e.target.value, landArea: undefined, areaAcres: 0, areaGuntas: 0 }))}><option value="acre-gunta">Acres + guntas</option><option value="acre">Acres</option><option value="gunta">Guntas</option><option value="sqft">Square feet</option><option value="cent">Cents</option><option value="dimensions">Length × width (feet)</option><option value="sqyd">Square yards</option></select></label>
        {newProperty.landAreaUnit === 'acre-gunta' ? <><label className="property-wizard-field"><span>Acres</span><input type="number" min="0" step="1" value={(newProperty as any).areaAcres ?? ''} onChange={e => setNewProperty(v => { const acres = Math.max(0, Number(e.target.value) || 0); const guntas = Number((v as any).areaGuntas) || 0; return { ...v, areaAcres: acres, landArea: acres * 40 + guntas } as any })} /></label><label className="property-wizard-field"><span>Guntas</span><input type="number" min="0" max="39.999" step="0.001" value={(newProperty as any).areaGuntas ?? ''} onChange={e => setNewProperty(v => { const guntas = Math.max(0, Number(e.target.value) || 0); const acres = Number((v as any).areaAcres) || 0; return { ...v, areaGuntas: guntas, landArea: acres * 40 + guntas } as any })} /></label></> : newProperty.landAreaUnit !== 'dimensions' && <label className="property-wizard-field"><span>Area</span><input type="number" min="0" step="0.001" value={newProperty.landArea ?? ''} onChange={e => setNewProperty(v => ({ ...v, landArea: e.target.value ? Number(e.target.value) : undefined }))} /></label>}
        {newProperty.landAreaUnit === 'dimensions' && <><label className="property-wizard-field"><span>Length (ft)</span><input type="number" min="0" step="0.01" value={(newProperty as any).areaLength ?? ''} onChange={e => setNewProperty(v => { const length = Number(e.target.value) || 0; return { ...v, areaLength: length, landArea: length * (Number((v as any).areaWidth) || 0), landAreaUnit: 'dimensions' } })} /></label><label className="property-wizard-field"><span>Width (ft)</span><input type="number" min="0" step="0.01" value={(newProperty as any).areaWidth ?? ''} onChange={e => setNewProperty(v => { const width = Number(e.target.value) || 0; return { ...v, areaWidth: width, landArea: width * (Number((v as any).areaLength) || 0), landAreaUnit: 'dimensions' } })} /></label></>}
        <small>1 acre = 40 guntas · 1 cent = 435.6 sq. ft.</small>
      </div>
      <div className="property-area-inputs">
        <label className="property-wizard-field"><span>City / town *</span><input required value={newProperty.city} onChange={e => setNewProperty(v => ({ ...v, city: e.target.value }))} /></label>
        <label className="property-wizard-field"><span>Locality / village *</span><input required value={newProperty.locality} onChange={e => setNewProperty(v => ({ ...v, locality: e.target.value }))} /></label>
        <label className="property-wizard-field"><span>Contact mobile *</span><input required type="tel" maxLength={20} value={newProperty.contactPhone} onChange={e => setNewProperty(v => ({ ...v, contactPhone: e.target.value }))} /></label>
        <label className="property-wizard-field"><span>Full address *</span><input required minLength={8} maxLength={500} value={newProperty.address || ''} onChange={e => setNewProperty(v => ({ ...v, address: e.target.value }))} /></label>
        <label className="property-wizard-field"><span>PIN code</span><input inputMode="numeric" maxLength={10} value={newProperty.pinCode || ''} onChange={e => setNewProperty(v => ({ ...v, pinCode: e.target.value }))} /></label>
        <label className="property-wizard-field"><span>Map latitude (optional)</span><input type="number" step="any" value={newProperty.latitude ?? ''} onChange={e => setNewProperty(v => ({ ...v, latitude: e.target.value ? Number(e.target.value) : undefined }))} /></label>
        <label className="property-wizard-field"><span>Map longitude (optional)</span><input type="number" step="any" value={newProperty.longitude ?? ''} onChange={e => setNewProperty(v => ({ ...v, longitude: e.target.value ? Number(e.target.value) : undefined }))} /></label>
      </div>
      <label className="property-wizard-field"><span>Description</span><textarea rows={3} maxLength={3000} value={newProperty.description || ''} onChange={e => setNewProperty(v => ({ ...v, description: e.target.value }))} /></label>
      <label className="property-wizard-field"><span>AI visualization images (shown before unlock; clearly labelled)</span><input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={uploadingMedia || (newProperty.aiVisualizationImageUrls || []).length >= 4} onChange={e => { void uploadAiVisualizationPhotos(e.target.files); e.currentTarget.value = "" }} /></label>
      {(newProperty.aiVisualizationImageUrls || []).map(url => <span key={url}><img src={url} alt="AI visualization" /><button type="button" onClick={() => setNewProperty(v => ({ ...v, aiVisualizationImageUrls: (v.aiVisualizationImageUrls || []).filter(x => x !== url) }))}>Remove AI image</button></span>)}
      <label className="property-wizard-field"><span>Property photos (JPG, PNG, WebP · max 8 MB each)</span><input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={uploadingMedia} onChange={e => { void uploadPropertyPhotos(e.target.files); e.currentTarget.value = '' }} /></label>
      {(newProperty.imageUrls || []).length > 0 && <div className="admin-property-review-photos">{(newProperty.imageUrls || []).map(url => <span key={url}><img src={url} alt="Property" /><button type="button" onClick={() => removePropertyPhoto(url)}>Remove</button></span>)}</div>}
      <label className="property-wizard-field"><span>Property videos (MP4 · max 100 MB each · up to 4)</span><input type="file" accept="video/mp4,.mp4" multiple disabled={uploadingMedia || (newProperty.videos || []).length >= 4} onChange={e => { void uploadPropertyVideos(e.target.files); e.currentTarget.value = '' }} /></label>
      {(newProperty.videos || []).length > 0 && <div className="admin-property-review-videos">{(newProperty.videos || []).map(video => <span key={video.url}><video src={video.url} poster={video.thumbnailUrl} controls preload="metadata" /><button type="button" onClick={() => removePropertyVideo(video.url)}>Remove</button></span>)}</div>}
      {uploadingMedia && <small role="status">Uploading media… {mediaProgress}%</small>}
      <label className="property-wizard-field"><span>Publish status</span><select value={newProperty.status || 'Published'} onChange={e => setNewProperty(v => ({ ...v, status: e.target.value }))}><option value="Published">Publish now</option><option value="Pending">Save as pending</option>{editingPropertyId && newProperty.status === 'Rejected' && <option value="Rejected">Rejected</option>}{editingPropertyId && newProperty.status === 'NeedsChanges' && <option value="NeedsChanges">Needs changes</option>}</select></label>
      <div className="admin-account-actions"><button type="submit" className="new-btn new-btn-primary" disabled={savingNewProperty || uploadingMedia}>{savingNewProperty ? 'Saving…' : 'Create property'}</button><button type="button" className="new-btn new-btn-secondary" disabled={savingNewProperty || uploadingMedia} onClick={() => { setShowAddProperty(false); setEditingPropertyId(null) }}>Cancel</button></div>
      </form>
      </section>
    </div>)}
    <div className="admin-property-tabs" role="tablist" aria-label="Property management sections">
      <button type="button" id="admin-property-tab-listings" aria-controls="admin-property-panel" role="tab" tabIndex={tab === 'listings' ? 0 : -1} aria-selected={tab === 'listings'} className={tab === 'listings' ? 'active' : ''} onClick={() => setTab('listings')}>Listings <span>{items.length}</span></button>
      <button type="button" id="admin-property-tab-enquiries" aria-controls="admin-property-panel" role="tab" tabIndex={tab === 'enquiries' ? 0 : -1} aria-selected={tab === 'enquiries'} className={tab === 'enquiries' ? 'active' : ''} onClick={() => setTab('enquiries')}>Enquiries <span>{enquiries.length}</span></button>
      <button type="button" id="admin-property-tab-visits" aria-controls="admin-property-panel" role="tab" tabIndex={tab === 'visits' ? 0 : -1} aria-selected={tab === 'visits'} className={tab === 'visits' ? 'active' : ''} onClick={() => setTab('visits')}>Visit requests <span>{visits.length}</span></button>
      <button type="button" id="admin-property-tab-payments" aria-controls="admin-property-panel" role="tab" tabIndex={tab === 'payments' ? 0 : -1} aria-selected={tab === 'payments'} className={tab === 'payments' ? 'active' : ''} onClick={() => setTab('payments')}>Payments <span>{payments.filter(x => x.status === 'Pending').length}</span></button>
      <button type="button" id="admin-property-tab-buyerRequirements" aria-controls="admin-property-panel" role="tab" tabIndex={tab === 'buyerRequirements' ? 0 : -1} aria-selected={tab === 'buyerRequirements'} className={tab === 'buyerRequirements' ? 'active' : ''} onClick={() => setTab('buyerRequirements')}>Land buyer leads <span>{buyerRequirements.length}</span></button>
    </div>
    {error && <div className="dashboard-alert" role="alert">{error}<button type="button" className="new-text-link" onClick={() => void load()}>Retry</button></div>}
    {notice && <div className="dashboard-success" role="status">{notice}</div>}
    {loadErrors[tab] && <div className="dashboard-alert" role="alert">Unable to load this section: {loadErrors[tab]} <button type="button" className="new-text-link" onClick={() => void load()}>Retry</button></div>}
    <section id="admin-property-panel" role="tabpanel" aria-labelledby={`admin-property-tab-${tab}`} tabIndex={0}>
    {tab === 'listings' ? <>
      <div className="dashboard-card-grid admin-count-grid">
        <article className="dashboard-card"><small>All listings</small><strong>{counts.all}</strong></article>
        <article className="dashboard-card"><small>Pending review</small><strong>{counts.pending}</strong></article>
        <article className="dashboard-card"><small>Published</small><strong>{counts.published}</strong></article>
        <article className="dashboard-card"><small>Rejected</small><strong>{counts.rejected}</strong></article>
      </div>
      <div className="admin-management-filters">
        <input type="search" aria-label="Search property listings" value={search} onChange={e => { setPropertyPage(1); setSearch(e.target.value) }} placeholder="Search title, reference, owner or location…" />
        <select aria-label="Filter property status" value={filter} onChange={e => { setPropertyPage(1); setFilter(e.target.value as PropertyFilter) }}>
          {(['Pending', 'All', 'Published', 'Rejected', 'NeedsChanges'] as PropertyFilter[]).map(x => <option key={x} value={x}>{x === 'NeedsChanges' ? 'Needs changes' : x}</option>)}
        </select>
      </div>
      {loading ? <p className="dashboard-empty" role="status">Loading property listings…</p> : loadErrors.listings ? <div className="dashboard-empty" role="alert"><b>Property listings could not be loaded</b><p>{loadErrors.listings}</p><button type="button" className="new-btn new-btn-secondary" onClick={() => void load()} disabled={refreshing}>Retry listings</button></div> : visible.length === 0 ? <div className="dashboard-empty"><b>No matching property listings</b><p>Try another status or search.</p></div> :
        <div className="dashboard-list">{visible.map(item => <article className="dashboard-list-item admin-account-row" key={item.id}>
          <div className="admin-account-main"><span className="admin-account-avatar">⌂</span><div className="admin-account-info">
            <b>{item.title}</b><small>{item.propertyType} · {item.listingType}{item.listingType === 'Rent' && item.rentPeriod ? ` · ${item.rentPeriod}` : ''} · {item.locality}, {item.city}</small>
            {propertyPhotoUrls(item.imagesJson).length > 0 && <div className="admin-property-review-photos" aria-label="Submitted property photos">{propertyPhotoUrls(item.imagesJson).map((url, index) => <a key={`${item.id}-${index}`} href={url} target="_blank" rel="noreferrer"><img src={url} alt={`${item.title} photo ${index + 1}`} loading="lazy" decoding="async" /></a>)}</div>}
            {propertyVideos(item.videosJson).length > 0 && <div className="admin-property-review-videos" aria-label="Submitted property videos">{propertyVideos(item.videosJson).map((video, index) => <video key={video.url} src={video.url} poster={video.thumbnailUrl} controls preload="metadata" playsInline aria-label={`${item.title} video ${index + 1}`} />)}</div>}
            {item.description?.trim() && <small className="admin-property-review-description">{item.description}</small>}
            <small>{item.referenceId} · Listed by: {item.listedByType || "Owner"} · Account: {item.ownerName} {item.ownerPhone ? `· ${item.ownerPhone}` : ''}</small>
            <small>₹{Number(item.price).toLocaleString('en-IN')}{item.landArea ? ` · ${formatPropertyArea(Number(item.landArea), item.landAreaUnit)}` : ''}</small>
          </div></div>
          <div className="admin-account-controls"><span className={`dashboard-status ${item.status.toLowerCase()}`}>{item.status === 'NeedsChanges' ? 'Needs changes' : item.status}</span>
            <div className="admin-account-actions">
              {item.status !== 'Published' && <button className="new-btn new-btn-primary" disabled={busyId !== null} onClick={() => void moderate(item, 'Published')}>{busyId === item.id ? 'Saving…' : 'Publish'}</button>}
              {item.status !== 'Rejected' && <button className="new-btn new-btn-secondary" disabled={busyId !== null} onClick={() => void moderate(item, 'Rejected')}>Reject</button>}
              {item.status === 'Pending' && <button className="new-btn new-btn-secondary" disabled={busyId !== null} onClick={() => void moderate(item, 'NeedsChanges')}>Needs changes</button>}
              <button className="new-btn new-btn-secondary" disabled={busyId !== null} onClick={() => editProperty(item)}>Edit details</button>
              <button className="new-btn new-btn-secondary" disabled={busyId !== null} onClick={() => void removeListing(item)}>Delete</button>
            </div>
          </div>
        </article>)}</div>}
      {!loading && !loadErrors.listings && propertyTotalCount > 0 && <div className="admin-property-pagination" aria-label="Property listing pages"><span>Showing {(propertyPage - 1) * 25 + 1}–{Math.min(propertyPage * 25, propertyTotalCount)} of {propertyTotalCount} properties</span><div className="admin-account-controls"><button type="button" className="new-btn new-btn-secondary" disabled={propertyPage <= 1} onClick={() => setPropertyPage(page => Math.max(1, page - 1))}>Previous</button><span>Page {propertyPage} of {propertyTotalPages}</span><button type="button" className="new-btn new-btn-secondary" disabled={propertyPage >= propertyTotalPages} onClick={() => setPropertyPage(page => Math.min(propertyTotalPages, page + 1))}>Next</button></div></div>}
    </> : tab === 'enquiries' ? <>
      <div className="dashboard-panel-heading"><div><h3>Property enquiries</h3><p>Customer messages and contact details for listed properties.</p></div></div>
      {loading ? <p className="dashboard-empty">Loading enquiries…</p> : enquiries.length ? <div className="dashboard-list">{enquiries.map(item => <article className="dashboard-list-item admin-account-row" key={item.id}>
        <div className="admin-account-info"><b>{item.propertyTitle}</b><small>{item.propertyReference} · {item.name} · {item.phone}</small><small>{item.message || 'No message provided'}</small><small>Received {formatAdminPropertyDate(item.createdAt)}</small></div>
        <div className="admin-account-controls"><select aria-label={`Enquiry status ${item.id}`} value={item.status} disabled={busyId === item.id} onChange={e => void updateEnquiry(item, e.target.value as 'New' | 'Contacted' | 'Closed')}>{['New', 'Contacted', 'Closed'].map(x => <option key={x}>{x}</option>)}</select><button type="button" className="new-btn new-btn-secondary" disabled={busyId === item.id} onClick={() => void removeEnquiry(item)}>Delete</button></div>
      </article>)}</div> : loadErrors.enquiries ? null : <div className="dashboard-empty"><b>No property enquiries yet</b><p>Customer enquiries will appear here.</p></div>}
    </> : tab === 'visits' ? <>
      <div className="dashboard-panel-heading"><div><h3>Property visit requests</h3><p>Coordinate requested visits with property owners and customers.</p></div></div>
      {loading ? <p className="dashboard-empty">Loading visit requests…</p> : visits.length ? <div className="dashboard-list">{visits.map(item => <article className="dashboard-list-item admin-account-row" key={item.id}>
        <div className="admin-account-info"><b>{item.propertyTitle}</b><small>{item.propertyReference} · {item.name} · {item.phone}</small><small>Preferred: {formatAdminPropertyDate(item.preferredDate, false)} · {item.preferredTime}</small><small>Requested {formatAdminPropertyDate(item.createdAt)}</small><small>Payment: <b>{item.paymentStatus || 'Payment Pending'}</b></small>
          {item.paymentStatus === 'Payment Approved' && <div className="admin-visit-coordination"><b>Visiting responsibility</b><label>Assign to<select value={item.assignedAgentFirebaseUid || ''} disabled={busyId === item.id} onChange={e => void assignVisit(item, e.target.value)}><option value="">Keep with Admin</option>{agents.map(agent => <option key={agent.firebaseUid} value={agent.firebaseUid}>{agent.name} · {agent.phone}</option>)}</select></label><small>{item.assignedAgentFirebaseUid ? `Assigned to ${item.assignedAgentName || agents.find(a => a.firebaseUid === item.assignedAgentFirebaseUid)?.name || 'agent'} — customer mobile visible to this agent only.` : 'Handled by Admin — customer mobile remains hidden from agents.'}</small></div>}
          {item.paymentStatus === 'Payment Approved' && (() => {
            const draft = visitDrafts[item.id] || { meetupLocation: item.meetupLocation || '', meetupMapUrl: item.meetupMapUrl || '', pickupInstructions: item.pickupInstructions || '', meetupDate: item.meetupDate ? item.meetupDate.slice(0, 10) : item.preferredDate?.slice(0, 10) || '', meetupTime: item.meetupTime || item.preferredTime || '' }
            const change = (key: keyof typeof draft, value: string) => setVisitDrafts(current => ({ ...current, [item.id]: { ...draft, [key]: value } }))
            return <div className="admin-visit-coordination">
              <b>Customer meetup & pickup details</b>
              <label>Nearby meetup location<input value={draft.meetupLocation} onChange={e => change('meetupLocation', e.target.value)} placeholder="e.g. Main road bus stop, near…" /></label>
              <label>Google Maps link (optional)<input type="url" value={draft.meetupMapUrl} onChange={e => change('meetupMapUrl', e.target.value)} placeholder="https://maps.google.com/…" /></label>
              <label>Pickup instructions<input value={draft.pickupInstructions} onChange={e => change('pickupInstructions', e.target.value)} placeholder="Who will meet them and how to identify the pickup point" /></label>
              <div className="property-area-inputs"><label>Confirmed date<input type="date" value={draft.meetupDate} onChange={e => change('meetupDate', e.target.value)} /></label><label>Confirmed time<input value={draft.meetupTime} onChange={e => change('meetupTime', e.target.value)} placeholder="e.g. 10:30 AM" /></label></div>
              <button type="button" className="new-btn new-btn-primary" disabled={busyId === item.id || !draft.meetupLocation.trim() || !draft.pickupInstructions.trim() || !draft.meetupDate || !draft.meetupTime.trim()} onClick={() => void saveVisitCoordination(item)}>{busyId === item.id ? 'Saving…' : 'Save meetup details'}</button>
              {item.meetupLocation && <small>Saved: {item.meetupLocation} · {item.meetupDate ? formatAdminPropertyDate(item.meetupDate, false) : 'Date unavailable'} · {item.meetupTime}</small>}
            </div>
          })()}
        </div>
        <div className="admin-account-controls"><select aria-label={`Visit status ${item.id}`} value={item.status} disabled={busyId === item.id} onChange={e => void updateVisit(item, e.target.value as 'Requested' | 'Confirmed' | 'Completed' | 'Cancelled')}>{['Requested', 'Confirmed', 'Completed', 'Cancelled'].map(x => <option key={x} disabled={(x === 'Confirmed' || x === 'Completed') && (item.paymentStatus !== 'Payment Approved' || !item.meetupLocation || !item.pickupInstructions || !item.meetupDate || !item.meetupTime)}>{x}</option>)}</select><button type="button" className="new-btn new-btn-secondary" disabled={busyId === item.id || item.status === 'Confirmed' || item.status === 'Completed'} onClick={() => void removeVisit(item)}>Delete</button></div>
      </article>)}</div> : loadErrors.visits ? null : <div className="dashboard-empty"><b>No property visits requested yet</b><p>Visit requests will appear here.</p></div>}
    </> : tab === 'payments' ? <>
      <div className="dashboard-panel-heading"><div><h3>Property payments</h3><p>Verify ₹49 property unlocks and separate ₹499 property visit payments. Access is granted only after approval.</p></div></div>
      {loading ? <p className="dashboard-empty">Loading property payments…</p> : payments.length ? <div className="dashboard-list">{payments.map(item => <article className="dashboard-list-item admin-account-row" key={item.id}>
        <div className="admin-account-info">
          <b>{item.propertyTitle} <small>· {item.propertyReference}</small></b>
          <small>{item.purpose === 'Unlock' ? 'Property detail unlock' : 'Property visit fee'} · ₹{Number(item.amount).toLocaleString('en-IN')} · {item.customerName} · {item.phone}</small>
          <small>UPI reference: <b>{item.upiTransactionReference}</b> · Submitted {formatAdminPropertyDate(item.createdAt)}</small>
          <small>Status: <b>{item.status}</b>{item.adminNote ? ` · Note: ${item.adminNote}` : ''}</small>
          <a href={item.paymentScreenshotUrl} target="_blank" rel="noreferrer" className="new-btn new-btn-secondary">View payment screenshot</a>
        </div>
        <div className="admin-account-controls">
          {item.status === 'Approved' ? <span className="admin-property-payment-approved" role="status">✓ Approved</span> : <>
            <button type="button" className="new-btn new-btn-primary" disabled={busyId === item.id} onClick={() => void reviewPayment(item, 'Approved')}>Approve</button>
            <button type="button" className="new-btn new-btn-secondary" disabled={busyId === item.id || item.status === 'Rejected'} onClick={() => void reviewPayment(item, 'Rejected')}>Reject</button>
          </>}
        </div>
      </article>)}</div> : loadErrors.payments ? null : <div className="dashboard-empty"><b>No property payments submitted yet</b><p>Customer unlock and visit payment proofs will appear here.</p></div>}
    </> : <>
      <div className="dashboard-panel-heading"><div><h3>Property buyer enquiries</h3><p>Public land, house and apartment enquiries submitted from the home page. No OTP or login required.</p></div></div>
      {loading ? <p className="dashboard-empty">Loading buyer requirements…</p> : buyerRequirements.length ? <div className="dashboard-list">{buyerRequirements.map(item => <article className="dashboard-list-item admin-account-row" key={item.id}>
        <div className="admin-account-info"><b>{item.name} <small>· {item.referenceId}</small></b><small>Mobile: {item.phone}{item.whatsApp ? ` · WhatsApp: ${item.whatsApp}` : ''}</small><small>Location: {item.preferredLocation} · Property: {item.landType}</small><small>Area / built-up: {item.landArea ? `${formatPropertyArea(Number(item.landArea), item.landAreaUnit)}` : 'Not specified'} · Budget: {item.budget || 'Not specified'}</small><small>Purpose: {item.purpose || 'Not specified'} · Submitted {formatAdminPropertyDate(item.createdAt)}</small>{item.notes && <small>Notes: {item.notes}</small>}</div>
        <div className="admin-account-controls"><select aria-label={`Land buyer lead status ${item.id}`} value={item.status} disabled={busyId === item.id} onChange={e => void updateBuyerRequirement(item, e.target.value as 'New' | 'Contacted' | 'Interested' | 'Closed')}>{['New', 'Contacted', 'Interested', 'Closed'].map(x => <option key={x}>{x}</option>)}</select><a href={`https://wa.me/${item.whatsApp || item.phone}`} target="_blank" rel="noreferrer" className="new-btn new-btn-secondary">WhatsApp</a><button type="button" className="new-btn new-btn-secondary" disabled={busyId === item.id} onClick={() => void removeBuyerRequirement(item)}>Delete</button></div>
      </article>)}</div> : loadErrors.buyerRequirements ? null : <div className="dashboard-empty"><b>No property buyer enquiries yet</b><p>New submissions from the home page will appear here.</p></div>}
    </>}
    </section>
  </div>
}

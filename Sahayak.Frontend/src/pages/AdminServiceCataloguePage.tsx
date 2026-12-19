import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { adminServiceCatalogueAPI, type AdminServiceCategory } from '../services/api'

export default function AdminServiceCataloguePage() {
  const [categories, setCategories] = useState<AdminServiceCategory[]>([])
  const [categoryName, setCategoryName] = useState('')
  const [categoryIcon, setCategoryIcon] = useState('🛠️')
  const [itemName, setItemName] = useState('')
  const [itemCategoryId, setItemCategoryId] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const rows = await adminServiceCatalogueAPI.getAll()
      setCategories(rows)
      setItemCategoryId(current => current || (rows[0] ? String(rows[0].id) : ''))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load service catalogue.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void load() }, [load])

  const addCategory = async (event: FormEvent) => {
    event.preventDefault()
    if (categoryName.trim().length < 2) { setError('Category name must contain at least 2 characters.'); return }
    if (categoryName.trim().length > 100) { setError('Category name must be 100 characters or fewer.'); return }
    setSaving(true); setError(''); setNotice('')
    try {
      await adminServiceCatalogueAPI.createCategory(categoryName.trim(), categoryIcon.trim())
      setCategoryName('')
      setNotice('Service category created.')
      await load()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to create category.')
    } finally { setSaving(false) }
  }

  const addItem = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!itemCategoryId || !categories.some(category => String(category.id) === itemCategoryId)) { setError('Choose a valid service category.'); return }
    if (itemName.trim().length < 2) { setError('Service name must contain at least 2 characters.'); return }
    if (itemName.trim().length > 200) { setError('Service name must be 200 characters or fewer.'); return }
    setSaving(true); setError(''); setNotice('')
    try {
      await adminServiceCatalogueAPI.createItem(itemName.trim(), Number(itemCategoryId))
      setItemName('')
      setNotice('Service added to the catalogue.')
      await load()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to add service.')
    } finally { setSaving(false) }
  }

  const renameCategory = async (category: AdminServiceCategory) => {
    const nextName = window.prompt('Category name', category.name)
    if (nextName === null || !nextName.trim() || nextName.trim() === category.name) return
    setSaving(true); setError(''); setNotice('')
    try {
      await adminServiceCatalogueAPI.updateCategory(category.id, nextName.trim(), category.icon)
      setNotice('Category updated.')
      await load()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to update category.')
    } finally { setSaving(false) }
  }

  const removeCategory = async (category: AdminServiceCategory) => {
    if (!window.confirm(`Delete "${category.name}" and all ${category.items.length} service item(s)?`)) return
    setSaving(true); setError(''); setNotice('')
    try {
      await adminServiceCatalogueAPI.deleteCategory(category.id)
      setNotice('Category deleted.')
      if (itemCategoryId === String(category.id)) setItemCategoryId('')
      await load()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to delete category.')
    } finally { setSaving(false) }
  }

  const removeItem = async (category: AdminServiceCategory, item: { id: number; name: string }) => {
    if (!window.confirm(`Remove "${item.name}" from ${category.name}?`)) return
    setSaving(true); setError(''); setNotice('')
    try {
      await adminServiceCatalogueAPI.deleteItem(item.id)
      setNotice('Service removed.')
      await load()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to remove service.')
    } finally { setSaving(false) }
  }

  return <div className="dashboard-panel admin-accounts-panel">
    <div className="dashboard-panel-heading"><div><h3>Service catalogue</h3><p>Manage the categories and service options customers can select when booking.</p></div><button className="new-btn new-btn-secondary" onClick={() => void load()} disabled={loading || saving}>{loading ? 'Refreshing…' : '↻ Refresh'}</button></div>
    {error && <div className="dashboard-alert" role="alert">{error}</div>}
    {notice && <div className="dashboard-success" role="status">{notice}</div>}
    <div className="admin-catalogue-forms">
      <form className="admin-catalogue-form" onSubmit={addCategory}>
        <b>Add service category</b>
        <input aria-label="New category name" value={categoryName} onChange={e => setCategoryName(e.target.value)} placeholder="e.g. Home maintenance" minLength={2} maxLength={100} required />
        <input aria-label="Category icon or emoji" value={categoryIcon} onChange={e => setCategoryIcon(e.target.value)} placeholder="Icon or emoji" maxLength={20} />
        <button className="new-btn new-btn-primary" disabled={saving || !categoryName.trim()}>{saving ? 'Saving…' : 'Add category'}</button>
      </form>
      <form className="admin-catalogue-form" onSubmit={addItem}>
        <b>Add service option</b>
        <select aria-label="Service category" value={itemCategoryId} onChange={e => setItemCategoryId(e.target.value)} required>
          <option value="">Choose category…</option>
          {categories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}
        </select>
        <input aria-label="New service name" value={itemName} onChange={e => setItemName(e.target.value)} placeholder="e.g. Tap repair" minLength={2} maxLength={200} required />
        <button className="new-btn new-btn-primary" disabled={saving || !itemName.trim() || !itemCategoryId}>Add service</button>
      </form>
    </div>
    {loading ? <p className="dashboard-empty">Loading service categories…</p> : categories.length ? <div className="admin-catalogue-list">
      {categories.map(category => <article className="admin-catalogue-category" key={category.id}>
        <div className="admin-catalogue-category-heading"><div><span>{category.icon || '🛠️'}</span><div><b>{category.name}</b><small>{category.items.length} service option(s)</small></div></div>
          <div><button className="new-btn new-btn-secondary" disabled={saving} onClick={() => void renameCategory(category)}>Rename</button><button className="new-btn new-btn-secondary" disabled={saving} onClick={() => void removeCategory(category)}>Delete</button></div>
        </div>
        {category.items.length ? <div className="admin-catalogue-items">{category.items.map(item => <div key={item.id}><span>{item.name}</span><button aria-label={`Remove ${item.name}`} disabled={saving} onClick={() => void removeItem(category, item)}>Remove</button></div>)}</div> : <p className="dashboard-empty">No services in this category yet.</p>}
      </article>)}
    </div> : <div className="dashboard-empty"><b>No service categories found</b><p>Create a category to start building the service catalogue.</p></div>}
  </div>
}

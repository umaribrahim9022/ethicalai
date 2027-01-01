import { useState, useEffect } from "react"
import { Search, Plus, Pencil, Trash2, Shield, GraduationCap, BookOpen, X, Loader2 } from "lucide-react"
import toast from "react-hot-toast"
import api from "../utils/api"
import { API_ROUTES } from "../utils/constants"
import useAuthStore from "../store/authStore"

const ROLE_ICON = {
  student:  { icon: GraduationCap, className: "bg-foam text-forest"     },
  educator: { icon: BookOpen,      className: "bg-amber-50 text-copper"  },
  admin:    { icon: Shield,        className: "bg-orange-50 text-terra"  },
}

const EMPTY = { name: "", email: "", password: "", role: "student" }

export default function UserManagement() {
  const me = useAuthStore((s) => s.user)
  const updateUser = useAuthStore((s) => s.updateUser)
  const [users, setUsers]   = useState([])
  const [search, setSearch] = useState("")
  const [filter, setFilter] = useState("all")
  const [modal, setModal]   = useState(false)
  const [form, setForm]     = useState(EMPTY)
  const [saving, setSaving] = useState(false)
  const [editTarget, setEditTarget] = useState(null)
  const [editForm, setEditForm]     = useState({ name: "", email: "", role: "student", active: true, password: "" })
  const [updating, setUpdating]     = useState(false)
  const isEditingMe = editTarget && (me?.id ? me.id === editTarget.id : me?.email === editTarget.email)

  function load() {
    api.get(API_ROUTES.USERS)
      .then((r) => setUsers(r.data))
      .catch((err) => toast.error(err.response?.data?.detail || "Could not load users"))
  }
  useEffect(load, [])

  const filtered = users.filter((u) => {
    const matchSearch = u.name.toLowerCase().includes(search.toLowerCase()) ||
                        u.email.toLowerCase().includes(search.toLowerCase())
    const matchFilter = filter === "all" || u.role === filter
    return matchSearch && matchFilter
  })

  async function deleteUser(user) {
    if (!window.confirm(`Remove ${user.name}? Their chat sessions will be deleted.`)) return
    try {
      await api.delete(`${API_ROUTES.USERS}/${user.id}`)
      setUsers((prev) => prev.filter((u) => u.id !== user.id))
      toast.success("User removed")
    } catch (err) {
      toast.error(err.response?.data?.detail || "Could not remove user")
    }
  }

  function openEdit(user) {
    setEditTarget(user)
    setEditForm({
      name: user.name,
      email: user.email,
      role: user.role,
      active: user.active !== false,
      password: "",
    })
  }

  async function saveEdit(e) {
    e.preventDefault()
    const name = editForm.name.trim()
    const email = editForm.email.toLowerCase().trim()
    const password = editForm.password.trim()
    if (!name) { toast.error("Name cannot be empty"); return }
    if (!email.includes("@")) { toast.error("Enter a valid email"); return }
    if (password && password.length < 8) { toast.error("Password must be at least 8 characters"); return }
    const payload = { name, email }
    if (!isEditingMe) {
      payload.role = editForm.role
      payload.active = editForm.active
    }
    if (password) payload.password = password
    setUpdating(true)
    try {
      const { data } = await api.patch(`${API_ROUTES.USERS}/${editTarget.id}`, payload)
      const updated = data?.user || { ...payload, active: editForm.active, role: editForm.role }
      setUsers((prev) => prev.map((u) => (
        u.id === editTarget.id
          ? { ...u, name: updated.name, email: updated.email, role: updated.role ?? u.role, active: updated.active ?? u.active }
          : u
      )))
      if (isEditingMe) {
        updateUser({ name: updated.name, email: updated.email })
      }
      toast.success("User updated")
      setEditTarget(null)
    } catch (err) {
      toast.error(err.response?.data?.detail || "Could not update user")
    } finally {
      setUpdating(false)
    }
  }

  async function addUser(e) {
    e.preventDefault()
    const pw = form.password.trim()
    if (pw && pw.length < 8) { toast.error("Password must be at least 8 characters"); return }
    setSaving(true)
    try {
      await api.post(API_ROUTES.USERS, { ...form, password: pw || undefined })
      toast.success("User created")
      setModal(false); setForm(EMPTY); load()
    } catch (err) {
      toast.error(err.response?.data?.detail || "Could not create user")
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="max-w-5xl mx-auto">

      <div className="flex items-start justify-between mb-6">
        <div>
          <h2 className="text-ink mb-1" style={{ fontFamily: "Georgia, serif" }}>User Management</h2>
          <p className="text-stone text-sm">{users.length} total users</p>
        </div>
        <button onClick={() => setModal(true)} className="btn-primary flex items-center gap-2">
          <Plus size={15} />
          Add user
        </button>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-6">
        <div className="relative flex-1">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone" />
          <input
            type="text"
            placeholder="Search users..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input-field pl-10"
          />
        </div>
        <div className="flex rounded-xl border border-stone/40 overflow-hidden bg-white w-fit">
          {["all", "student", "educator", "admin"].map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-4 py-2 text-xs font-medium capitalize transition-colors
                ${filter === f ? "bg-forest text-foam" : "text-stone hover:text-ink"}`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-3">
        {filtered.length === 0 && <div className="text-center py-16 text-stone text-sm">No users found</div>}
        {filtered.map((user) => {
          const { icon: Icon, className } = ROLE_ICON[user.role] || ROLE_ICON.student
          const isMe = me?.id ? me.id === user.id : me?.email === user.email
          const isDisabled = user.active === false
          return (
            <div
              key={user.id}
              className={`bg-white border border-stone/40 rounded-xl px-5 py-4 flex items-center gap-4
                         hover:border-sage/60 transition-colors ${isDisabled ? "opacity-65" : ""}`}
            >
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${className}`}>
                <Icon size={18} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-medium text-ink truncate">{user.name}</p>
                  {user.verified === false && (
                    <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-amber-50 text-copper">
                      Unverified
                    </span>
                  )}
                  {isDisabled && (
                    <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-orange-50 text-terra">
                      Disabled
                    </span>
                  )}
                </div>
                <p className="text-xs text-stone mt-0.5 truncate">{user.email}</p>
              </div>
              <div className="text-xs text-stone text-center">
                <p className="font-medium text-ink capitalize">{user.role}</p>
                <p>Joined {user.joined}</p>
              </div>
              {user.role === "student" && (
                <div className="text-xs text-stone text-center w-16">
                  <p className="font-medium text-ink">{user.queries}</p>
                  <p>queries</p>
                </div>
              )}
              <div className="flex items-center gap-1">
                <button
                  onClick={() => openEdit(user)}
                  title="Edit user"
                  className="text-stone hover:text-forest transition-colors p-1.5 rounded-lg hover:bg-foam"
                >
                  <Pencil size={15} />
                </button>
                <button
                  onClick={() => deleteUser(user)}
                  disabled={isMe}
                  title={isMe ? "You cannot remove your own account" : "Remove user"}
                  className="text-stone hover:text-terra transition-colors p-1.5 rounded-lg hover:bg-orange-50 disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          )
        })}
      </div>

      {modal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <form onSubmit={addUser} className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6 relative flex flex-col gap-4">
            <button type="button" onClick={() => setModal(false)} className="absolute top-4 right-4 text-stone hover:text-ink">
              <X size={20} />
            </button>
            <h3 className="text-ink text-xl" style={{ fontFamily: "Georgia, serif" }}>Add user</h3>
            <input className="input-field" placeholder="Full name" value={form.name}
                   onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            <input className="input-field" type="email" placeholder="Email" value={form.email}
                   onChange={(e) => setForm({ ...form, email: e.target.value })} required />
            <input className="input-field" type="password" placeholder="Password (optional — defaults to admin password)" value={form.password}
                   onChange={(e) => setForm({ ...form, password: e.target.value })} />
            <select className="input-field capitalize" value={form.role}
                    onChange={(e) => setForm({ ...form, role: e.target.value })}>
              <option value="student">student</option>
              <option value="educator">educator</option>
              <option value="admin">admin</option>
            </select>
            <button type="submit" disabled={saving} className="btn-primary flex items-center justify-center gap-2 py-2.5">
              {saving ? <><Loader2 size={16} className="animate-spin" /> Creating...</> : "Create user"}
            </button>
          </form>
        </div>
      )}

      {editTarget && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <form onSubmit={saveEdit} className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6 relative flex flex-col gap-4">
            <button type="button" onClick={() => setEditTarget(null)} className="absolute top-4 right-4 text-stone hover:text-ink">
              <X size={20} />
            </button>
            <h3 className="text-ink text-xl" style={{ fontFamily: "Georgia, serif" }}>Edit user</h3>
            <div>
              <label className="block text-xs font-medium text-ink mb-1.5 uppercase tracking-wide">Full name</label>
              <input className="input-field" placeholder="Full name" value={editForm.name}
                     onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} required />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink mb-1.5 uppercase tracking-wide">Email</label>
              <input className="input-field" type="email" placeholder="Email" value={editForm.email}
                     onChange={(e) => setEditForm({ ...editForm, email: e.target.value })} required />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink mb-1.5 uppercase tracking-wide">Role</label>
              <select className="input-field capitalize disabled:opacity-60 disabled:cursor-not-allowed"
                      value={editForm.role} disabled={isEditingMe}
                      onChange={(e) => setEditForm({ ...editForm, role: e.target.value })}>
                <option value="student">student</option>
                <option value="educator">educator</option>
                <option value="admin">admin</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-ink mb-1.5 uppercase tracking-wide">New password (optional)</label>
              <input className="input-field" type="password" placeholder="Leave blank to keep current password"
                     value={editForm.password}
                     onChange={(e) => setEditForm({ ...editForm, password: e.target.value })} />
            </div>
            <label className={`flex items-center gap-2 text-sm text-ink ${isEditingMe ? "opacity-60 cursor-not-allowed" : "cursor-pointer"}`}>
              <input type="checkbox" checked={editForm.active} disabled={isEditingMe}
                     onChange={(e) => setEditForm({ ...editForm, active: e.target.checked })} />
              Active account
            </label>
            {isEditingMe && (
              <p className="text-xs text-stone -mt-2">You cannot change your own role or active status.</p>
            )}
            <div className="flex items-center justify-end gap-2 pt-1">
              <button type="button" onClick={() => setEditTarget(null)} className="btn-secondary py-2 px-4">
                Cancel
              </button>
              <button type="submit" disabled={updating} className="btn-primary flex items-center justify-center gap-2 py-2 px-5">
                {updating ? <><Loader2 size={16} className="animate-spin" /> Saving...</> : "Save changes"}
              </button>
            </div>
          </form>
        </div>
      )}

    </div>
  )
}

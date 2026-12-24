import { useEffect, useState } from "react";
import {
  Users as UsersIcon,
  UserPlus,
  Search,
  ShieldCheck,
  User,
  Pencil,
  X,
  Check,
} from "lucide-react";
import api from "../services/api";

function normalizeUser(user) {
  return {
    id: user._id || user.id,
    name: user.name || "",
    email: user.email || "",
    role: user.role || "USER",
    active: Boolean(user.active),
  };
}

function Users() {
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
  });

  const loadUsers = async () => {
    setLoading(true);
    setError("");

    try {
      const response = await api.get("/users");
      const data = Array.isArray(response.data) ? response.data : [];
      setUsers(data.map(normalizeUser));
    } catch (err) {
      setError(
        err.response?.data?.error ||
        "Impossible de charger les utilisateurs. Vérifiez votre connexion."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;

    const initialLoad = async () => {
      try {
        const response = await api.get("/users");
        if (!cancelled) {
          const data = Array.isArray(response.data) ? response.data : [];
          setUsers(data.map(normalizeUser));
          setError("");
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err.response?.data?.error ||
            "Impossible de charger les utilisateurs. Vérifiez votre connexion."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    initialLoad();
    return () => {
      cancelled = true;
    };
  }, []);

  const filteredUsers = users.filter((user) =>
    `${user.name} ${user.email} ${user.role}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  const openAddForm = () => {
    setEditingId(null);
    setForm({ name: "", email: "", password: "" });
    setError("");
    setNotice("");
    setShowForm(true);
  };

  const openEditForm = (user) => {
    setEditingId(user.id);
    setForm({
      name: user.name,
      email: user.email,
      password: "",
    });
    setError("");
    setNotice("");
    setShowForm(true);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    setNotice("");

    try {
      if (editingId) {
        const response = await api.patch(`/users/${editingId}/email`, {
          email: form.email.trim(),
        });

        const updatedUser = normalizeUser(response.data.user);
        setUsers((previous) =>
          previous.map((user) =>
            user.id === editingId ? updatedUser : user
          )
        );
        setNotice("Adresse e-mail mise à jour avec succès.");
      } else {
        const response = await api.post("/users", {
          name: form.name.trim(),
          email: form.email.trim(),
          password: form.password,
        });

        const createdUser = normalizeUser(response.data.user);
        setUsers((previous) => [createdUser, ...previous]);
        setNotice("Utilisateur créé avec succès.");
      }

      setShowForm(false);
      setForm({ name: "", email: "", password: "" });
      await loadUsers();
    } catch (err) {
      setError(
        err.response?.data?.error ||
        "L'opération a échoué. Vérifiez les informations saisies."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const toggleStatus = async (user) => {
    if (user.role !== "USER") return;

    setBusyId(user.id);
    setError("");
    setNotice("");

    try {
      const response = await api.patch(`/users/${user.id}/status`, {
        active: !user.active,
      });

      const updatedUser = normalizeUser(response.data.user);
      setUsers((previous) =>
        previous.map((item) =>
          item.id === user.id ? updatedUser : item
        )
      );

      setNotice(
        updatedUser.active
          ? "Compte utilisateur activé."
          : "Compte utilisateur désactivé."
      );
    } catch (err) {
      setError(
        err.response?.data?.error ||
        "Impossible de modifier le statut de cet utilisateur."
      );
    } finally {
      setBusyId(null);
    }
  };

  const activeCount = users.filter((user) => user.active).length;
  const adminCount = users.filter((user) => user.role === "ADMIN").length;

  return (
    <main className="users-page">
      <section className="page-heading">
        <div>
          <h1>
            User <span>Management</span>
          </h1>
          <p>
            Manage accounts, permissions and access to SmartLight.
          </p>
        </div>

        <button className="add-user-button" onClick={openAddForm}>
          <UserPlus size={17} />
          Add user
        </button>
      </section>

      {error && <p className="error-message" role="alert">{error}</p>}
      {notice && <p className="success-message" role="status">{notice}</p>}

      <section className="alert-summary">
        <div className="stat-card">
          <div className="stat-top">
            <span>Total users</span>
            <div className="stat-icon"><UsersIcon size={20} /></div>
          </div>
          <div className="stat-value">{users.length}</div>
          <p className="stat-description">Registered accounts</p>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <span>Active users</span>
            <div className="stat-icon green-icon"><Check size={20} /></div>
          </div>
          <div className="stat-value">{activeCount}</div>
          <p className="stat-description">Enabled accounts</p>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <span>Administrators</span>
            <div className="stat-icon"><ShieldCheck size={20} /></div>
          </div>
          <div className="stat-value">{adminCount}</div>
          <p className="stat-description">Admin permissions</p>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <span>Standard users</span>
            <div className="stat-icon"><User size={20} /></div>
          </div>
          <div className="stat-value">{users.length - adminCount}</div>
          <p className="stat-description">User permissions</p>
        </div>
      </section>

      <section className="content-card users-list-card">
        <div className="devices-toolbar">
          <div>
            <h2>All accounts</h2>
            <p className="muted">Manage your platform members</p>
          </div>

          <div className="search-box">
            <Search size={17} />
            <input
              type="text"
              placeholder="Search users..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
        </div>

        <div className="devices-table-wrapper">
          <table className="devices-table">
            <thead>
              <tr>
                <th>User</th>
                <th>Email</th>
                <th>Role</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="5">Loading users...</td>
                </tr>
              ) : filteredUsers.map((user) => (
                <tr key={user.id}>
                  <td>
                    <div className="device-name">
                      <div className="user-avatar">
                        {user.name.charAt(0).toUpperCase()}
                      </div>
                      <strong>{user.name}</strong>
                    </div>
                  </td>

                  <td>{user.email}</td>

                  <td>
                    <span className={`user-role ${user.role.toLowerCase()}`}>
                      {user.role === "ADMIN" ? (
                        <ShieldCheck size={13} />
                      ) : (
                        <User size={13} />
                      )}
                      {user.role}
                    </span>
                  </td>

                  <td>
                    <button
                      type="button"
                      className={`user-status ${user.active ? "active" : "inactive"}`}
                      onClick={() => toggleStatus(user)}
                      disabled={user.role !== "USER" || busyId === user.id}
                      title={
                        user.role === "ADMIN"
                          ? "Administrator status cannot be changed here"
                          : "Change account status"
                      }
                    >
                      {busyId === user.id
                        ? "..."
                        : user.active ? "Active" : "Inactive"}
                    </button>
                  </td>

                  <td>
                    <div className="user-actions">
                      <button
                        type="button"
                        className="action-icon edit"
                        title="Edit email address"
                        onClick={() => openEditForm(user)}
                      >
                        <Pencil size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {!loading && filteredUsers.length === 0 && (
            <p className="empty-devices">No users found.</p>
          )}
        </div>

        <p className="table-footer">
          Showing {filteredUsers.length} of {users.length} users
        </p>
      </section>

      {showForm && (
        <div className="user-modal-overlay">
          <form className="user-modal" onSubmit={handleSubmit}>
            <div className="user-modal-heading">
              <div>
                <h2>{editingId ? "Edit user email" : "Add new user"}</h2>
                <p className="muted">
                  {editingId
                    ? "Only the email address will be changed."
                    : "Create a standard user account."}
                </p>
              </div>

              <button
                type="button"
                className="action-icon"
                onClick={() => setShowForm(false)}
                disabled={submitting}
                aria-label="Close"
              >
                <X size={19} />
              </button>
            </div>

            {!editingId && (
              <label>
                Full name
                <input
                  required
                  type="text"
                  minLength="2"
                  maxLength="80"
                  placeholder="Enter full name"
                  value={form.name}
                  onChange={(event) =>
                    setForm({ ...form, name: event.target.value })
                  }
                />
              </label>
            )}

            {editingId && (
              <label>
                Full name
                <input type="text" value={form.name} disabled readOnly />
              </label>
            )}

            <label>
              Email address
              <input
                required
                type="email"
                maxLength="254"
                placeholder="name@example.com"
                value={form.email}
                onChange={(event) =>
                  setForm({ ...form, email: event.target.value })
                }
              />
            </label>

            {!editingId && (
              <label>
                Password (minimum 12 characters)
                <input
                  required
                  type="password"
                  minLength="12"
                  autoComplete="new-password"
                  placeholder="Enter a temporary password"
                  value={form.password}
                  onChange={(event) =>
                    setForm({ ...form, password: event.target.value })
                  }
                />
              </label>
            )}

            {editingId && (
              <p className="muted">
                The account password and role will remain unchanged.
              </p>
            )}

            <div className="user-modal-actions">
              <button
                type="button"
                className="cancel-button"
                onClick={() => setShowForm(false)}
                disabled={submitting}
              >
                Cancel
              </button>

              <button
                type="submit"
                className="add-user-button"
                disabled={submitting}
              >
                <Check size={16} />
                {submitting
                  ? "Saving..."
                  : editingId ? "Save email" : "Create user"}
              </button>
            </div>
          </form>
        </div>
      )}

      <p className="dashboard-footer">
        SmartLight Administration · Subject 15
      </p>
    </main>
  );
}

export default Users;

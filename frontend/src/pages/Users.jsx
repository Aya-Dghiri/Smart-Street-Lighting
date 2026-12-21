
import { useState } from "react";
import {
  Users as UsersIcon,
  UserPlus,
  Search,
  ShieldCheck,
  User,
  Pencil,
  Trash2,
  X,
  Check,
} from "lucide-react";

const initialUsers = [
  {
    id: 1,
    name: "Admin Principal",
    email: "admin@smartlight.com",
    role: "ADMIN",
    active: true,
  },
  {
    id: 2,
    name: "Ahmed Benali",
    email: "ahmed@example.com",
    role: "USER",
    active: true,
  },
  {
    id: 3,
    name: "Sara Amrani",
    email: "sara@example.com",
    role: "USER",
    active: true,
  },
  {
    id: 4,
    name: "Youssef Karim",
    email: "youssef@example.com",
    role: "USER",
    active: false,
  },
];

function Users() {
  const [users, setUsers] = useState(initialUsers);
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);

  const [form, setForm] = useState({
    name: "",
    email: "",
    role: "USER",
  });

  const filteredUsers = users.filter((user) =>
    `${user.name} ${user.email} ${user.role}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  const openAddForm = () => {
    setEditingId(null);
    setForm({ name: "", email: "", role: "USER" });
    setShowForm(true);
  };

  const openEditForm = (user) => {
    setEditingId(user.id);
    setForm({
      name: user.name,
      email: user.email,
      role: user.role,
    });
    setShowForm(true);
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    if (editingId !== null) {
      setUsers((previous) =>
        previous.map((user) =>
          user.id === editingId ? { ...user, ...form } : user
        )
      );
    } else {
      setUsers((previous) => [
        ...previous,
        {
          id: Date.now(),
          ...form,
          active: true,
        },
      ]);
    }

    setShowForm(false);
  };

  const deleteUser = (id) => {
    const confirmed = window.confirm(
      "Voulez-vous vraiment supprimer cet utilisateur ?"
    );

    if (confirmed) {
      setUsers((previous) =>
        previous.filter((user) => user.id !== id)
      );
    }
  };

  const toggleStatus = (id) => {
    setUsers((previous) =>
      previous.map((user) =>
        user.id === id
          ? { ...user, active: !user.active }
          : user
      )
    );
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

      {/* Statistics */}
      <section className="alert-summary">
        <div className="stat-card">
          <div className="stat-top">
            <span>Total users</span>
            <div className="stat-icon">
              <UsersIcon size={20} />
            </div>
          </div>
          <div className="stat-value">{users.length}</div>
          <p className="stat-description">Registered accounts</p>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <span>Active users</span>
            <div className="stat-icon green-icon">
              <Check size={20} />
            </div>
          </div>
          <div className="stat-value">{activeCount}</div>
          <p className="stat-description">Enabled accounts</p>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <span>Administrators</span>
            <div className="stat-icon">
              <ShieldCheck size={20} />
            </div>
          </div>
          <div className="stat-value">{adminCount}</div>
          <p className="stat-description">Admin permissions</p>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <span>Standard users</span>
            <div className="stat-icon">
              <User size={20} />
            </div>
          </div>
          <div className="stat-value">{users.length - adminCount}</div>
          <p className="stat-description">User permissions</p>
        </div>
      </section>

      {/* Users table */}
      <section className="content-card users-list-card">

        <div className="devices-toolbar">
          <div>
            <h2>All accounts</h2>
            <p className="muted">
              Manage your platform members
            </p>
          </div>

          <div className="search-box">
            <Search size={17} />
            <input
              type="text"
              placeholder="Search users..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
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
              {filteredUsers.map((user) => (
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
                      className={`user-status ${user.active ? "active" : "inactive"}`}
                      onClick={() => toggleStatus(user.id)}
                    >
                      {user.active ? "Active" : "Inactive"}
                    </button>
                  </td>

                  <td>
                    <div className="user-actions">
                      <button
                        className="action-icon edit"
                        title="Edit user"
                        onClick={() => openEditForm(user)}
                      >
                        <Pencil size={15} />
                      </button>

                      <button
                        className="action-icon delete"
                        title="Delete user"
                        onClick={() => deleteUser(user.id)}
                        disabled={user.email === "admin@smartlight.com"}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {filteredUsers.length === 0 && (
            <p className="empty-devices">No users found.</p>
          )}
        </div>

        <p className="table-footer">
          Showing {filteredUsers.length} of {users.length} users
        </p>
      </section>

      {/* Add / Edit modal */}
      {showForm && (
        <div className="user-modal-overlay">
          <form className="user-modal" onSubmit={handleSubmit}>
            <div className="user-modal-heading">
              <div>
                <h2>{editingId ? "Edit user" : "Add new user"}</h2>
                <p className="muted">
                  Enter the account information below.
                </p>
              </div>

              <button
                type="button"
                className="action-icon"
                onClick={() => setShowForm(false)}
              >
                <X size={19} />
              </button>
            </div>

            <label>
              Full name
              <input
                required
                type="text"
                placeholder="Enter full name"
                value={form.name}
                onChange={(e) =>
                  setForm({ ...form, name: e.target.value })
                }
              />
            </label>

            <label>
              Email address
              <input
                required
                type="email"
                placeholder="name@example.com"
                value={form.email}
                onChange={(e) =>
                  setForm({ ...form, email: e.target.value })
                }
              />
            </label>

            <label>
              User role
              <select
                value={form.role}
                onChange={(e) =>
                  setForm({ ...form, role: e.target.value })
                }
              >
                <option value="USER">USER</option>
                <option value="ADMIN">ADMIN</option>
              </select>
            </label>

            <div className="user-modal-actions">
              <button
                type="button"
                className="cancel-button"
                onClick={() => setShowForm(false)}
              >
                Cancel
              </button>

              <button type="submit" className="add-user-button">
                <Check size={16} />
                {editingId ? "Save changes" : "Create user"}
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

import { useEffect, useState } from "react";
import "./App.css";
import Login from "./components/auth/Login";
import Register from "./components/auth/Register";
import api from "./services/api";

const statuses = [
  ["applied", "Applied"],
  ["under_review", "Under review"],
  ["interview", "Interview"],
  ["selected", "Selected"],
  ["rejected", "Rejected"],
  ["offer_received", "Offer received"],
  ["withdrawn", "Withdrawn"],
];

function App() {
  const [token, setToken] = useState(() =>
    localStorage.getItem("access_token"),
  );
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("current_user") ?? "null");
    } catch {
      return null;
    }
  });
  const [showRegistration, setShowRegistration] = useState(false);
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [actionError, setActionError] = useState("");
  const [busyApplicationId, setBusyApplicationId] = useState(null);
  const [company, setCompany] = useState("");
  const [role, setRole] = useState("");
  const [status, setStatus] = useState("applied");
  const [appliedDate, setAppliedDate] = useState("");
  const [notes, setNotes] = useState("");
  const [editingApplicationId, setEditingApplicationId] = useState(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sortOrder, setSortOrder] = useState("newest");
  const [emailConnection, setEmailConnection] = useState({
    connected: false,
    email: null,
  });
  const [emailBusy, setEmailBusy] = useState(false);
  const [emailNotice, setEmailNotice] = useState(null);

  useEffect(() => {
    if (!token) return;

    async function loadApplications() {
      setLoading(true);
      setError("");

      try {
        const response = await api.get("/applications");
        setApplications(response.data.applications);
      } catch (err) {
        setError(
          err.response?.data?.detail ?? "Could not load your applications.",
        );

        if (err.response?.status === 401) {
          localStorage.removeItem("access_token");
          setToken(null);
        }
      } finally {
        setLoading(false);
      }
    }

    loadApplications();
  }, [token]);

  useEffect(() => {
    if (!token || currentUser) return;

    async function loadCurrentUser() {
      try {
        const response = await api.get("/auth/me");
        setCurrentUser(response.data.user);
        localStorage.setItem("current_user", JSON.stringify(response.data.user));
      } catch (err) {
        if (err.response?.status === 401) {
          localStorage.removeItem("access_token");
          localStorage.removeItem("current_user");
          setCurrentUser(null);
          setToken(null);
        } else {
          setError("Could not load your account name.");
        }
      }
    }

    loadCurrentUser();
  }, [token, currentUser]);

  useEffect(() => {
    if (!token) return;

    async function loadEmailConnection() {
      try {
        const response = await api.get("/email/status");
        setEmailConnection(response.data);
      } catch (err) {
        if (err.response?.status === 401) {
          localStorage.removeItem("access_token");
          localStorage.removeItem("current_user");
          setCurrentUser(null);
          setToken(null);
        }
      }
    }

    loadEmailConnection();
  }, [token]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const connected = params.get("gmail");
    const connectionError = params.get("gmail_error");

    if (connected === "connected") {
      setEmailNotice({ type: "success", text: "Gmail connected successfully." });
    } else if (connectionError) {
      setEmailNotice({
        type: "error",
        text:
          connectionError === "consent_denied"
            ? "Gmail was not connected because permission was declined."
            : "Could not connect Gmail. Check the Google OAuth setup and try again.",
      });
    } else {
      return;
    }

    params.delete("gmail");
    params.delete("gmail_error");
    const remainingQuery = params.toString();
    window.history.replaceState(
      {},
      "",
      `${window.location.pathname}${remainingQuery ? `?${remainingQuery}` : ""}${window.location.hash}`,
    );
  }, []);

  function handleLogin(user) {
    setCurrentUser(user);
    localStorage.setItem("current_user", JSON.stringify(user));
    setToken(localStorage.getItem("access_token"));
  }

  function handleLogout() {
    localStorage.removeItem("access_token");
    localStorage.removeItem("current_user");
    setToken(null);
    setCurrentUser(null);
    setApplications([]);
    setError("");
    setSuccess("");
  }

  async function handleConnectEmail() {
    setEmailBusy(true);
    setEmailNotice(null);

    try {
      const response = await api.get("/email/connect");
      window.location.assign(response.data.authorization_url);
    } catch (err) {
      setEmailNotice({
        type: "error",
        text: err.response?.data?.detail ?? "Could not start Gmail connection.",
      });
      setEmailBusy(false);
    }
  }

  async function handleDisconnectEmail() {
    const confirmed = window.confirm(
      `Disconnect ${emailConnection.email} from Job Tracker?`,
    );
    if (!confirmed) return;

    setEmailBusy(true);
    setEmailNotice(null);
    try {
      await api.delete("/email/disconnect");
      setEmailConnection({ connected: false, email: null });
      setEmailNotice({ type: "success", text: "Gmail disconnected." });
    } catch (err) {
      setEmailNotice({
        type: "error",
        text: err.response?.data?.detail ?? "Could not disconnect Gmail.",
      });
    } finally {
      setEmailBusy(false);
    }
  }

  function resetApplicationForm() {
    setCompany("");
    setRole("");
    setStatus("applied");
    setAppliedDate("");
    setNotes("");
    setEditingApplicationId(null);
  }

  function startEditing(application) {
    setEditingApplicationId(application.id);
    setCompany(application.company);
    setRole(application.role);
    setStatus(application.status);
    setAppliedDate(application.applied_date ?? "");
    setNotes(application.notes ?? "");
    setError("");
    setSuccess("");
  }

  async function handleSaveApplication(event) {
    event.preventDefault();
    setError("");
    setSuccess("");
    setSaving(true);

    try {
      const applicationData = {
        company: company.trim(),
        role: role.trim(),
        status,
        applied_date: appliedDate || null,
        notes: notes.trim() || null,
      };

      if (editingApplicationId !== null) {
        const response = await api.patch(
          `/applications/${editingApplicationId}`,
          applicationData,
        );
        setApplications((current) =>
          current.map((application) =>
            application.id === editingApplicationId
              ? { ...application, ...response.data.application }
              : application,
          ),
        );
        setSuccess("Application updated.");
      } else {
        const response = await api.post("/applications", applicationData);
        setApplications((current) => [response.data.application, ...current]);
        setSuccess("Application added.");
      }
      resetApplicationForm();
    } catch (err) {
      setError(
        err.response?.data?.detail ?? "Could not add the application.",
      );

      if (err.response?.status === 401) {
        localStorage.removeItem("access_token");
        setToken(null);
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleStatusChange(applicationId, nextStatus) {
    setActionError("");
    setBusyApplicationId(applicationId);

    try {
      const response = await api.patch(`/applications/${applicationId}`, {
        status: nextStatus,
      });
      setApplications((current) =>
        current.map((application) =>
          application.id === applicationId
            ? { ...application, status: response.data.application.status }
            : application,
        ),
      );
    } catch (err) {
      setActionError(
        err.response?.data?.detail ?? "Could not update the application.",
      );

      if (err.response?.status === 401) {
        localStorage.removeItem("access_token");
        setToken(null);
      }
    } finally {
      setBusyApplicationId(null);
    }
  }

  async function handleDeleteApplication(application) {
    const confirmed = window.confirm(
      `Delete the ${application.role} application at ${application.company}?`,
    );
    if (!confirmed) return;

    setActionError("");
    setBusyApplicationId(application.id);

    try {
      await api.delete(`/applications/${application.id}`);
      setApplications((current) =>
        current.filter((item) => item.id !== application.id),
      );
    } catch (err) {
      setActionError(
        err.response?.data?.detail ?? "Could not delete the application.",
      );

      if (err.response?.status === 401) {
        localStorage.removeItem("access_token");
        setToken(null);
      }
    } finally {
      setBusyApplicationId(null);
    }
  }

  const dashboardCounts = [
    ["Total applications", applications.length],
    [
      "Applied",
      applications.filter((application) => application.status === "applied")
        .length,
    ],
    [
      "Interviews",
      applications.filter((application) => application.status === "interview")
        .length,
    ],
    [
      "Offers",
      applications.filter(
        (application) => application.status === "offer_received",
      ).length,
    ],
  ];

  const statusBreakdown = statuses.map(([value, label]) => ({
    value,
    label,
    count: applications.filter((application) => application.status === value)
      .length,
  }));
  const largestStatusCount = Math.max(
    1,
    ...statusBreakdown.map((item) => item.count),
  );

  const today = new Date();
  const monthlyApplications = Array.from({ length: 6 }, (_, index) => {
    const month = new Date(
      today.getFullYear(),
      today.getMonth() - (5 - index),
      1,
    );
    const key = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, "0")}`;

    return {
      key,
      label: month.toLocaleString(undefined, { month: "short" }),
      count: applications.filter(
        (application) => application.applied_date?.slice(0, 7) === key,
      ).length,
    };
  });
  const largestMonthCount = Math.max(
    1,
    ...monthlyApplications.map((item) => item.count),
  );

  const filteredApplications = applications.filter((application) => {
    const query = search.trim().toLowerCase();
    const matchesSearch =
      application.company.toLowerCase().includes(query) ||
      application.role.toLowerCase().includes(query);
    const matchesStatus =
      statusFilter === "all" || application.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  const visibleApplications = [...filteredApplications].sort((first, second) => {
    if (sortOrder === "company") {
      return first.company.localeCompare(second.company);
    }

    const firstDate = first.applied_date ?? "";
    const secondDate = second.applied_date ?? "";
    if (!firstDate && secondDate) return 1;
    if (firstDate && !secondDate) return -1;

    return sortOrder === "oldest"
      ? firstDate.localeCompare(secondDate)
      : secondDate.localeCompare(firstDate);
  });

  if (!token) {
    if (showRegistration) {
      return <Register onShowLogin={() => setShowRegistration(false)} />;
    }

    return (
      <Login
        onLogin={handleLogin}
        onShowRegister={() => setShowRegistration(true)}
      />
    );
  }

  return (
    <main className="app-shell">
      <header className="app-header">
        <div className="brand-lockup">
          <span className="brand-mark" aria-hidden="true">JT</span>
          <div>
            <p className="eyebrow">Your career workspace</p>
            <h1>Job Tracker</h1>
          </div>
        </div>
        <div className="header-greeting" aria-live="polite">
          <p className="greeting-name">
            Welcome back{currentUser?.name ? `, ${currentUser.name}` : ""}.
          </p>
          <p className="greeting-thought">
            Every application is progress toward the right role.
          </p>
        </div>
        <div className="header-actions">
          {emailConnection.connected ? (
            <div className="email-connected">
              <span className="connection-dot" aria-hidden="true" />
              <span>{emailConnection.email}</span>
              <button
                className="button-secondary"
                type="button"
                disabled={emailBusy}
                onClick={handleDisconnectEmail}
              >
                Disconnect
              </button>
            </div>
          ) : (
            <button
              className="gmail-connect-button"
              type="button"
              disabled={emailBusy}
              onClick={handleConnectEmail}
            >
              {emailBusy ? "Connecting..." : "Connect Gmail"}
            </button>
          )}
          <button type="button" onClick={handleLogout}>
            Log out
          </button>
        </div>
      </header>

      {emailNotice && (
        <p
          className={`email-notice ${emailNotice.type}`}
          role={emailNotice.type === "error" ? "alert" : "status"}
        >
          {emailNotice.text}
        </p>
      )}
      {!emailConnection.connected && (
        <p className="email-access-note">
          Gmail access is read-only. Automatic application email detection is
          the next step.
        </p>
      )}

      <section className="stats-grid" aria-label="Application dashboard">
        {dashboardCounts.map(([label, count]) => (
          <article className="stat-card" key={label}>
            <h2>{label}</h2>
            <p className="stat-value">{count}</p>
          </article>
        ))}
      </section>

      <section className="insights-grid" aria-label="Application insights">
        <article className="panel insight-panel">
          <div className="panel-heading">
            <p className="eyebrow">Pipeline overview</p>
            <h2>Applications by status</h2>
          </div>
          <div className="status-breakdown">
            {statusBreakdown.map((item) => (
              <div className="status-breakdown-row" key={item.value}>
                <span>{item.label}</span>
                <div
                  className="status-track"
                  role="meter"
                  aria-label={`${item.label} applications`}
                  aria-valuemin={0}
                  aria-valuemax={largestStatusCount}
                  aria-valuenow={item.count}
                >
                  <span
                    className="status-fill"
                    style={{
                      width: `${(item.count / largestStatusCount) * 100}%`,
                    }}
                  />
                </div>
                <strong>{item.count}</strong>
              </div>
            ))}
          </div>
        </article>

        <article className="panel insight-panel">
          <div className="panel-heading">
            <p className="eyebrow">Recent activity</p>
            <h2>Applications by month</h2>
          </div>
          <p className="chart-caption">Based on the applied date you entered</p>
          <div
            className="monthly-chart"
            role="img"
            aria-label={`Applications by month for the last six months: ${monthlyApplications
              .map((item) => `${item.label} ${item.count}`)
              .join(", ")}`}
          >
            {monthlyApplications.map((item) => (
              <div className="month-column" key={item.key}>
                <span className="month-count">{item.count}</span>
                <div className="month-bar-track" aria-hidden="true">
                  <span
                    className="month-bar"
                    style={{
                      height: `${(item.count / largestMonthCount) * 100}%`,
                    }}
                  />
                </div>
                <span className="month-label">{item.label}</span>
              </div>
            ))}
          </div>
        </article>
      </section>

      <div className="dashboard-layout">
      <section className="panel form-panel" aria-labelledby="add-application-heading">
        <div className="panel-heading">
          <p className="eyebrow">Keep your search organized</p>
          <h2 id="add-application-heading">
            {editingApplicationId === null ? "Add an application" : "Edit application"}
          </h2>
        </div>
        <form className="application-form" onSubmit={handleSaveApplication}>
          <label htmlFor="company">Company</label>
          <input
            id="company"
            name="company"
            value={company}
            onChange={(event) => setCompany(event.target.value)}
            maxLength={100}
            required
          />

          <label htmlFor="role">Role</label>
          <input
            id="role"
            name="role"
            value={role}
            onChange={(event) => setRole(event.target.value)}
            maxLength={100}
            required
          />

          <label htmlFor="status">Status</label>
          <select
            id="status"
            name="status"
            value={status}
            onChange={(event) => setStatus(event.target.value)}
          >
            {statuses.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>

          <label htmlFor="applied-date">Applied date</label>
          <input
            id="applied-date"
            name="applied_date"
            type="date"
            value={appliedDate}
            onChange={(event) => setAppliedDate(event.target.value)}
          />

          <label htmlFor="application-notes">Notes</label>
          <textarea
            id="application-notes"
            name="notes"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            rows={3}
          />

          <button type="submit" disabled={saving}>
            {saving
              ? "Saving..."
              : editingApplicationId === null
                ? "Add application"
                : "Save changes"}
          </button>
          {editingApplicationId !== null && (
            <button type="button" onClick={resetApplicationForm}>
              Cancel edit
            </button>
          )}
        </form>
        {error && <p role="alert">{error}</p>}
        {success && <p role="status">{success}</p>}
      </section>

      <section className="panel applications-panel" aria-labelledby="applications-heading">
        <div className="applications-heading-row">
          <div className="panel-heading">
            <p className="eyebrow">Your pipeline</p>
            <h2 id="applications-heading">Applications</h2>
          </div>
          <span className="result-count">{visibleApplications.length} shown</span>
        </div>

        <div className="list-toolbar">
          <div className="search-field">
            <label htmlFor="application-search">Search</label>
            <input
              id="application-search"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Company or role"
            />
          </div>

          <div className="filter-field">
            <label htmlFor="application-filter">Status</label>
            <select
              id="application-filter"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              <option value="all">All statuses</option>
              {statuses.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div className="sort-field">
            <label htmlFor="application-sort">Sort by</label>
            <select
              id="application-sort"
              value={sortOrder}
              onChange={(event) => setSortOrder(event.target.value)}
            >
              <option value="newest">Newest applied</option>
              <option value="oldest">Oldest applied</option>
              <option value="company">Company name</option>
            </select>
          </div>
        </div>

        {loading && <p>Loading applications...</p>}
        {actionError && <p role="alert">{actionError}</p>}

        {!loading && applications.length === 0 && (
          <p>No applications yet. Add your first one above.</p>
        )}

        {!loading && applications.length > 0 && visibleApplications.length === 0 && (
          <p>No applications match your search and status filter.</p>
        )}

        <ul className="application-list">
          {visibleApplications.map((application) => (
            <li className="application-card" key={application.id}>
              <div className="application-info">
                <div className="application-title">
                  <strong>{application.company}</strong>
                  <span>{application.role}</span>
                </div>
                <div className="application-meta">
                  {application.applied_date && (
                    <span>Applied {application.applied_date}</span>
                  )}
                  {application.notes && <p>{application.notes}</p>}
                </div>
              </div>

              <div className="application-actions">
                <label
                  className="visually-hidden"
                  htmlFor={`application-status-${application.id}`}
                >
                  Status for {application.company}
                </label>
                <select
                  id={`application-status-${application.id}`}
                  value={application.status}
                  disabled={busyApplicationId === application.id}
                  onChange={(event) =>
                    handleStatusChange(application.id, event.target.value)
                  }
                >
                  {statuses.map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
                <button
                  className="button-secondary"
                  type="button"
                  disabled={busyApplicationId === application.id}
                  onClick={() => startEditing(application)}
                >
                  Edit
                </button>
                <button
                  className="button-danger"
                  type="button"
                  disabled={busyApplicationId === application.id}
                  onClick={() => handleDeleteApplication(application)}
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      </section>
      </div>
    </main>
  );
}

export default App;

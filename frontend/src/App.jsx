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
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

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

  function handleLogin() {
    setToken(localStorage.getItem("access_token"));
  }

  function handleLogout() {
    localStorage.removeItem("access_token");
    setToken(null);
    setApplications([]);
    setError("");
    setSuccess("");
  }

  async function handleAddApplication(event) {
    event.preventDefault();
    setError("");
    setSuccess("");
    setSaving(true);

    try {
      const response = await api.post("/applications", {
        company: company.trim(),
        role: role.trim(),
        status,
      });

      setApplications((current) => [
        response.data.application,
        ...current,
      ]);
      setCompany("");
      setRole("");
      setStatus("applied");
      setSuccess("Application added.");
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
    [
      "Rejected",
      applications.filter((application) => application.status === "rejected")
        .length,
    ],
  ];

  const visibleApplications = applications.filter((application) => {
    const query = search.trim().toLowerCase();
    const matchesSearch =
      application.company.toLowerCase().includes(query) ||
      application.role.toLowerCase().includes(query);
    const matchesStatus =
      statusFilter === "all" || application.status === statusFilter;

    return matchesSearch && matchesStatus;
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
    <main>
      <header>
        <h1>Job Tracker</h1>
        <button type="button" onClick={handleLogout}>
          Log out
        </button>
      </header>

      <section aria-label="Application dashboard">
        {dashboardCounts.map(([label, count]) => (
          <article key={label}>
            <h2>{label}</h2>
            <p>{count}</p>
          </article>
        ))}
      </section>

      <section aria-labelledby="add-application-heading">
        <h2 id="add-application-heading">Add an application</h2>
        <form onSubmit={handleAddApplication}>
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

          <button type="submit" disabled={saving}>
            {saving ? "Adding..." : "Add application"}
          </button>
        </form>
        {error && <p role="alert">{error}</p>}
        {success && <p role="status">{success}</p>}
      </section>

      <section aria-labelledby="applications-heading">
        <h2 id="applications-heading">Your applications</h2>

        <label htmlFor="application-search">Search company or role</label>
        <input
          id="application-search"
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="For example, Acme or Designer"
        />

        <label htmlFor="application-filter">Filter by status</label>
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

        {loading && <p>Loading applications...</p>}
        {actionError && <p role="alert">{actionError}</p>}

        {!loading && applications.length === 0 && (
          <p>No applications yet. Add your first one above.</p>
        )}

        {!loading && applications.length > 0 && visibleApplications.length === 0 && (
          <p>No applications match your search and status filter.</p>
        )}

        <ul>
          {visibleApplications.map((application) => (
            <li key={application.id}>
              <strong>{application.company}</strong>
              {" - "}
              {application.role}
            {" | "}
            <label htmlFor={`application-status-${application.id}`}>
              Status
            </label>{" "}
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
            </select>{" "}
            <button
              type="button"
              disabled={busyApplicationId === application.id}
              onClick={() => handleDeleteApplication(application)}
            >
              Delete
            </button>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}

export default App;

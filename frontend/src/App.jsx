import { useEffect, useState } from "react";
import "./App.css";
import Login from "./components/auth/Login";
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
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [company, setCompany] = useState("");
  const [role, setRole] = useState("");
  const [status, setStatus] = useState("applied");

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

  if (!token) {
    return <Login onLogin={handleLogin} />;
  }

  return (
    <main>
      <header>
        <h1>Job Tracker</h1>
        <button type="button" onClick={handleLogout}>
          Log out
        </button>
      </header>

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

        {loading && <p>Loading applications...</p>}

        {!loading && applications.length === 0 && (
          <p>No applications yet. Add your first one above.</p>
        )}

        <ul>
          {applications.map((application) => (
            <li key={application.id}>
              <strong>{application.company}</strong>
              {" - "}
              {application.role}
              {" | "}
              {statuses.find(([value]) => value === application.status)?.[1] ??
                application.status}
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}

export default App;

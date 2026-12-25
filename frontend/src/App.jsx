import { useEffect, useState } from "react";
import "./App.css";
import Login from "./components/auth/Login";
import api from "./services/api";

function App() {
  const [token, setToken] = useState(() =>
    localStorage.getItem("access_token"),
  );
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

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
    // loginUser stores the token before Login calls onLogin.
    setToken(localStorage.getItem("access_token"));
  }

  function handleLogout() {
    localStorage.removeItem("access_token");
    setToken(null);
    setApplications([]);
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

      <h2>Your applications</h2>

      {loading && <p>Loading applications…</p>}
      {error && <p role="alert">{error}</p>}

      {!loading && !error && applications.length === 0 && (
        <p>No applications yet. Add your first one next.</p>
      )}

      <ul>
        {applications.map((application) => (
          <li key={application.id}>
            <strong>{application.company}</strong>
            {" — "}
            {application.role}
            {" · "}
            {application.status.replaceAll("_", " ")}
          </li>
        ))}
      </ul>
    </main>
  );
}

export default App;
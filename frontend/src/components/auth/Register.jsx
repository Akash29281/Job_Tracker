import { useState } from "react";
import { registerUser } from "../../services/authService";

function Register({ onShowLogin }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      await registerUser(name.trim(), email.trim(), password);
      setSuccess(true);
      setPassword("");
      setConfirmPassword("");
    } catch (err) {
      const detail = err.response?.data?.detail;
      setError(
        Array.isArray(detail)
          ? detail.map((item) => item.msg).join(" ")
          : detail ?? "Could not create your account. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  if (success) {
    return (
      <section className="auth-card">
        <h1>Account created</h1>
        <p>Your account is ready. Sign in with your email and password.</p>
        <button type="button" onClick={onShowLogin}>
          Go to sign in
        </button>
      </section>
    );
  }

  return (
    <form className="auth-card" onSubmit={handleSubmit}>
      <h1>Create account</h1>

      <label htmlFor="register-name">Name</label>
      <input
        id="register-name"
        type="text"
        value={name}
        onChange={(event) => setName(event.target.value)}
        autoComplete="name"
        minLength={2}
        maxLength={100}
        required
      />

      <label htmlFor="register-email">Email</label>
      <input
        id="register-email"
        type="email"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        autoComplete="email"
        required
      />

      <label htmlFor="register-password">Password</label>
      <input
        id="register-password"
        type="password"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        autoComplete="new-password"
        minLength={8}
        required
      />

      <label htmlFor="register-confirm-password">Confirm password</label>
      <input
        id="register-confirm-password"
        type="password"
        value={confirmPassword}
        onChange={(event) => setConfirmPassword(event.target.value)}
        autoComplete="new-password"
        minLength={8}
        required
      />

      {error && <p role="alert">{error}</p>}

      <button type="submit" disabled={loading}>
        {loading ? "Creating account..." : "Create account"}
      </button>

      <p>
        Already have an account?{" "}
        <button type="button" onClick={onShowLogin}>
          Sign in
        </button>
      </p>
    </form>
  );
}

export default Register;

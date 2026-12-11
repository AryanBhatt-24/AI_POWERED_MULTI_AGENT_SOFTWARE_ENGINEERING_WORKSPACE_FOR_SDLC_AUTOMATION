import { useState } from "react";
import { login, register } from "./api.js";

export default function Login({ onLogin }) {
  const [isNew, setIsNew] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (isNew) await register(name, email, password);
      onLogin(await login(email, password));
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  }

  return (
    <div className="login-page">
      <form className="login-card" onSubmit={handleSubmit}>
        <div className="brand"><span className="logo">S</span> SDLC Workspace</div>
        <h1>{isNew ? "Create account" : "Welcome back"}</h1>
        <p>{isNew ? "Already have an account? Log in" : "Log in to your account"}</p>
        {isNew && (
          <label>
            Name
            <input value={name} onChange={(e) => setName(e.target.value)} required />
          </label>
        )}
        <label>
          Email
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        <label>
          Password
          <input type="password" minLength={isNew ? 6 : undefined} value={password} onChange={(e) => setPassword(e.target.value)} required />
        </label>
        {error && <div className="error">{error}</div>}
        <button className="primary" disabled={loading}>
          {loading ? "Please wait..." : isNew ? "Register" : "Login"}
        </button>
        <button type="button" onClick={() => { setIsNew(!isNew); setError(""); }} disabled={loading}>
          {isNew ? "Already have an account? Log in" : "Create a new account"}
        </button>
      </form>
    </div>
  );
}

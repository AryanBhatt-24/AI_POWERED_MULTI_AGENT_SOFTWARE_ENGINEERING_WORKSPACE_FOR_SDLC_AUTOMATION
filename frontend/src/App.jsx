import { useState } from "react";
import Login from "./Login.jsx";
import Workspace from "./Workspace.jsx";
import "./styles.css";

export default function App() {
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("user"));
    } catch {
      return null;
    }
  });

  function handleLogin(data) {
    localStorage.setItem("user", JSON.stringify(data));
    setUser(data);
  }

  function handleLogout() {
    localStorage.removeItem("user");
    setUser(null);
  }

  if (!user) return <Login onLogin={handleLogin} />;
  return <Workspace user={user} onLogout={handleLogout} />;
}

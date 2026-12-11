// Backend (Spring Boot) se judne wali saari calls sirf is file me hain.
const BASE_URL = "http://localhost:8080/api/v1.0";

export const STAGES = [
  { key: "requirements", label: "Requirements" },
  { key: "architecture", label: "Architecture" },
  { key: "test_plan", label: "Testing" },
  { key: "documentation", label: "Documentation" },
];

async function request(path, { json, form, token }) {
  const headers = {};
  if (json) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${BASE_URL}${path}`, {
    method: "POST",
    headers,
    body: json ? JSON.stringify(json) : form,
  }).catch(() => {
    throw new Error("Could not connect to the backend (port 8080)");
  });

  if (res.status === 401 && token) {
    // token expire ho gaya
    localStorage.removeItem("user");
    window.location.reload();
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || data.detail || `Server error (${res.status})`);
  return data;
}

export async function register(name, email, password) {
  await request("/register", { json: { name, email, password } });
}

export async function login(email, password) {
  const data = await request("/login", { json: { email, password } });
  return { email, token: data.token };
}

export function startProject({ text, files, token }) {
  const form = new FormData();
  form.append("user_input", text);
  files.forEach((file) => form.append("files", file));
  return request("/projects", { form, token });
}

export function reviewStage({ projectId, stage, decision, feedback, token }) {
  return request(`/projects/${projectId}/review`, { json: { stage, decision, feedback }, token });
}

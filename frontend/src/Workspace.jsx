import { useEffect, useRef, useState } from "react";
import { STAGES, startProject, reviewStage } from "./api.js";
import Output from "./Output.jsx";

const newProject = () => ({ id: String(Date.now()), title: "New project", projectId: null, stage: null, done: false, messages: [] });
const labelOf = (key) => STAGES.find((s) => s.key === key)?.label ?? key;

export default function Workspace({ user, onLogout }) {
  const storageKey = `sdlc:${user.email}`;
  const [projects, setProjects] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey));
      if (saved?.length) return saved;
    } catch {
      // kharab data ho to naye project se shuru karo
    }
    return [newProject()];
  });
  const [activeId, setActiveId] = useState(() => projects[0].id);
  const [text, setText] = useState("");
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const fileInput = useRef(null);
  const bottom = useRef(null);

  const active = projects.find((p) => p.id === activeId);
  const started = !!active.projectId;
  const current = STAGES.findIndex((s) => s.key === active.stage);

  useEffect(() => {
    localStorage.setItem(storageKey, JSON.stringify(projects));
  }, [projects, storageKey]);

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [active.messages.length, activeId, busy]);

  function open(id) {
    setActiveId(id);
    setText("");
    setFiles([]);
    setError("");
  }

  function addProject() {
    const project = newProject();
    setProjects((prev) => [project, ...prev]);
    open(project.id);
  }

  function update(id, result, userMessage, extra = {}) {
    const reply = result.done
      ? { role: "agent", text: "All 4 stages approved. Workflow complete!" }
      : { role: "agent", stage: result.stage, output: result.output };
    setProjects((prev) =>
      prev.map((p) =>
        p.id !== id
          ? p
          : { ...p, ...extra, projectId: result.project_id, stage: result.stage, done: result.done, messages: [...p.messages, userMessage, reply] }
      )
    );
  }

  async function run(task) {
    setBusy(true);
    setError("");
    try {
      await task();
      setText("");
      setFiles([]);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function start() {
    const message = text.trim();
    run(async () => {
      const result = await startProject({ text: message, files, token: user.token });
      update(activeId, result, { role: "user", text: message, files: files.map((f) => f.name) }, { title: message.slice(0, 32) });
    });
  }

  function review(decision) {
    const feedback = decision === "revise" ? text.trim() : "";
    run(async () => {
      const result = await reviewStage({ projectId: active.projectId, stage: active.stage, decision, feedback, token: user.token });
      update(activeId, result, {
        role: "user",
        text: decision === "approve" ? `${labelOf(active.stage)} approved` : `Changes: ${feedback}`,
      });
    });
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (busy || !text.trim()) return;
    if (started) review("revise");
    else start();
  }

  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="brand"><span className="logo">S</span> SDLC Workspace</div>
        <button className="new-project" onClick={addProject} disabled={busy}>+ New project</button>
        <div className="history-label">Previous chats</div>
        <nav className="history">
          {projects.map((p) => (
            <button key={p.id} className={p.id === activeId ? "active" : ""} onClick={() => open(p.id)} disabled={busy}>
              {p.title}
            </button>
          ))}
        </nav>
        <div className="account">
          <span title={user.email}>{user.email}</span>
          <button onClick={onLogout}>Logout</button>
        </div>
      </aside>

      <main className="main">
        <ol className="stepper">
          {STAGES.map((s, i) => {
            const state = active.done || i < current ? "done" : i === current ? "current" : "";
            return (
              <li key={s.key} className={state}>
                <span>{state === "done" ? "✓" : i + 1}</span> {s.label}
              </li>
            );
          })}
        </ol>

        <div className="messages">
          {!active.messages.length && (
            <div className="empty">
              <h2>What do you want to build?</h2>
              <p>Describe your project idea. 4 agents will work one by one and ask for your approval at each step.</p>
            </div>
          )}
          {active.messages.map((m, i) =>
            m.output ? (
              <Output key={i} label={labelOf(m.stage)} output={m.output} />
            ) : (
              <div key={i} className={`message ${m.role}`}>
                {m.text}
                {m.files?.length > 0 && <div>{m.files.map((name, j) => <span key={j} className="chip">{name}</span>)}</div>}
              </div>
            )
          )}
          {busy && <div className="message agent thinking">Agent is working...</div>}
          <div ref={bottom} />
        </div>

        {!active.done && (
          <form className="composer" onSubmit={handleSubmit}>
            {error && <div className="error">{error}</div>}
            {files.map((f, i) => (
              <button type="button" key={i} className="chip" onClick={() => setFiles(files.filter((_, j) => j !== i))}>
                {f.name} ×
              </button>
            ))}
            <div className="box">
              <textarea
                rows={2}
                value={text}
                disabled={busy}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    e.currentTarget.form.requestSubmit();
                  }
                }}
                placeholder={started ? "What should change? Write your feedback..." : "Describe your project..."}
              />
              <div className="actions">
                {!started ? (
                  <>
                    <input
                      type="file"
                      multiple
                      hidden
                      accept=".pdf,.docx,.txt"
                      ref={fileInput}
                      onChange={(e) => {
                        const picked = Array.from(e.target.files);
                        setFiles((prev) => [...prev, ...picked]);
                        e.target.value = "";
                      }}
                    />
                    <button type="button" onClick={() => fileInput.current.click()} disabled={busy}>Upload file</button>
                    <small>PDF, DOCX, TXT</small>
                    <button className="primary push" disabled={busy || !text.trim()}>Start</button>
                  </>
                ) : (
                  <>
                    <button disabled={busy || !text.trim()}>Request changes</button>
                    <button type="button" className="success push" onClick={() => review("approve")} disabled={busy}>
                      Approve {labelOf(active.stage)}
                    </button>
                  </>
                )}
              </div>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}

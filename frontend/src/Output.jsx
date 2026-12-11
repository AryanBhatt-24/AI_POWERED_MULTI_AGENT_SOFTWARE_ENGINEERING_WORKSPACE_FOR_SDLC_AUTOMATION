import { useState } from "react";

// Har agent ka output: JSON (default) ya readable view
const title = (key) => key.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());

function Value({ value }) {
  if (Array.isArray(value))
    return <ul>{value.map((item, i) => <li key={i}><Value value={item} /></li>)}</ul>;
  if (value && typeof value === "object")
    return Object.entries(value).map(([key, v]) => (
      <section key={key}>
        <h4>{title(key)}</h4>
        <Value value={v} />
      </section>
    ));
  return <p>{String(value ?? "—")}</p>;
}

export default function Output({ label, output }) {
  const [view, setView] = useState("json");
  const json = JSON.stringify(output, null, 2);

  function download() {
    const url = URL.createObjectURL(new Blob([json], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${label.toLowerCase()}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <article className="card">
      <header>
        <span>{label} Agent</span>
        <div className="tabs">
          <button type="button" className={view === "json" ? "active" : ""} onClick={() => setView("json")}>JSON</button>
          <button type="button" className={view === "readable" ? "active" : ""} onClick={() => setView("readable")}>Readable</button>
          <button type="button" onClick={download}>Download .json</button>
        </div>
      </header>
      {view === "json" ? <pre>{json}</pre> : <div className="card-body"><Value value={output} /></div>}
    </article>
  );
}

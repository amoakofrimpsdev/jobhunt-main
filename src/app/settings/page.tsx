"use client";

import { Check, CircleAlert } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import type { ConnectorStatus } from "@/lib/connector";
import type { AiProvider, AiSettings } from "@/lib/types";
import { KEY_STORE, useOs } from "@/lib/os";

type State = {
  settings: AiSettings;
  anthropicModels: string[];
  localModels: string[];
  localError: string | null;
  keys: { anthropic: boolean; openai: boolean };
  connector: ConnectorStatus;
};

const PROVIDERS: Array<{ id: AiProvider; name: string; line: string; className: string }> = [
  { id: "none", name: "Off", line: "No AI. Search, scores, resume picks and the tracker never need it.", className: "bg-surface-card" },
  { id: "local", name: "A model on this computer", line: "Ollama, LM Studio or any OpenAI-compatible server. Nothing leaves this computer.", className: "bg-mint" },
  { id: "claude-desktop", name: "Claude Desktop", line: "Claude does the writing in its own window, on your Claude plan, and saves it back here. No key.", className: "bg-lavender" },
  { id: "anthropic", name: "Anthropic API key", line: "Claude, inside Jobhunt. Pay per use on your own key.", className: "bg-peach" },
  { id: "openai", name: "OpenAI API key", line: "GPT, inside Jobhunt. Pay per use on your own key.", className: "bg-ochre" },
];

export default function SettingsPage() {
  const os = useOs();
  const [state, setState] = useState<State | null>(null);
  const [form, setForm] = useState<AiSettings | null>(null);
  const [keys, setKeys] = useState({ anthropic: "", openai: "" });
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState<"save" | "test" | "connector" | null>(null);

  useEffect(() => {
    const t = setTimeout(() => void api<State>("/api/ai").then((s) => { setState(s); setForm(s.settings); }), 0);
    return () => clearTimeout(t);
  }, []);

  if (!state || !form) return <main className="mx-auto max-w-[1280px] px-4 pt-12 sm:px-6"><div className="h-64 animate-pulse rounded-xl bg-surface-card" /></main>;

  const patch = (p: Partial<AiSettings>) => { setForm({ ...form, ...p }); setNote(null); };

  async function save(extra: Record<string, unknown> = {}): Promise<State | null> {
    setBusy("save");
    try {
      const s = await api<State>("/api/ai", { method: "PUT", body: JSON.stringify({ ...form, ...extra }) });
      setState(s);
      setForm(s.settings);
      setKeys({ anthropic: "", openai: "" });
      setNote({ ok: true, text: "Saved." });
      return s;
    } catch (e) {
      setNote({ ok: false, text: e instanceof Error ? e.message : String(e) });
      return null;
    } finally {
      setBusy(null);
    }
  }

  async function test() {
    const body: Record<string, unknown> = {};
    if (keys.anthropic) body.anthropicKey = keys.anthropic;
    if (keys.openai) body.openaiKey = keys.openai;
    if (!(await save(body))) return;
    setBusy("test");
    try {
      const r = await api<{ text: string }>("/api/ai", { method: "POST", body: JSON.stringify({ test: true }) });
      setNote({ ok: true, text: `It works. The model said: “${r.text.slice(0, 120)}”` });
    } catch (e) {
      setNote({ ok: false, text: e instanceof Error ? e.message : String(e) });
    } finally {
      setBusy(null);
    }
  }

  async function addConnector() {
    setBusy("connector");
    try {
      const connector = await api<ConnectorStatus>("/api/claude", { method: "POST", body: JSON.stringify({ install: true }) });
      setState({ ...state!, connector });
      setNote({ ok: true, text: "Added. Quit Claude Desktop completely and open it again; Jobhunt then appears among its connectors." });
    } catch (e) {
      setNote({ ok: false, text: e instanceof Error ? e.message : String(e) });
    } finally {
      setBusy(null);
    }
  }

  const keyField = (name: "anthropic" | "openai", placeholder: string) => (
    <div className="mt-4">
      <label className="eyebrow text-ink/70" htmlFor={`${name}-key`}>API key</label>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <input id={`${name}-key`} type="password" autoComplete="off" className="field max-w-md" placeholder={state.keys[name] ? "A key is saved. Paste a new one to replace it." : placeholder}
          value={keys[name]} onChange={(e) => setKeys({ ...keys, [name]: e.target.value })} />
        {state.keys[name] && <button className="btn btn-quiet btn-sm" onClick={() => save({ [`${name}Key`]: "" })}>Remove key</button>}
      </div>
      <p className="mt-2 text-[12px] text-ink/70">{KEY_STORE[os]}, never in the database, never shown again, and sent only to {name === "anthropic" ? "Anthropic" : "OpenAI"}.</p>
    </div>
  );

  return (
    <main className="mx-auto max-w-[1280px] px-4 pb-24 sm:px-6">
      <section className="pt-12">
        <p className="eyebrow text-muted">Settings</p>
        <h1 className="display mt-3 text-[38px] sm:text-[56px]">AI, on your terms.</h1>
        <p className="mt-3 max-w-2xl text-[16px]">AI is optional and only runs when you click. It explains your fit, tailors a resume, and drafts cover letters and messages, always from what your own resume says. Pick where it runs.</p>
      </section>

      <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-5" role="radiogroup" aria-label="AI provider">
        {PROVIDERS.map((p) => (
          <button key={p.id} role="radio" aria-checked={form.provider === p.id} onClick={() => patch({ provider: p.id })}
            className={`rounded-xl p-5 text-left text-ink transition-shadow ${p.className} ${form.provider === p.id ? "ring-2 ring-ink ring-offset-2 ring-offset-canvas" : "opacity-80 hover:opacity-100"}`}>
            <span className="flex items-center justify-between text-[15px] font-semibold">{p.name}{form.provider === p.id && <Check size={16} />}</span>
            <span className="mt-1 block text-[13px] text-ink/75">{p.line}</span>
          </button>
        ))}
      </div>

      <section className="mt-6 max-w-3xl rounded-xl bg-surface-soft p-6 text-ink sm:p-8">
        {form.provider === "none" && <p className="text-[14px]">AI is off. Nothing is sent to any model.</p>}

        {form.provider === "local" && (
          <>
            <h2 className="display text-[24px]">A model on this computer</h2>
            <label className="eyebrow mt-4 block text-ink/70" htmlFor="local-url">Server address</label>
            <input id="local-url" className="field mt-2 max-w-md" value={form.localUrl} onChange={(e) => patch({ localUrl: e.target.value })} placeholder="http://localhost:11434" />
            <p className="mt-2 text-[12px] text-ink/70">Ollama answers at http://localhost:11434 and LM Studio at http://localhost:1234. Save after changing the address to load its models.</p>
            <label className="eyebrow mt-4 block text-ink/70" htmlFor="local-model">Model</label>
            {state.localModels.length > 0 ? (
              <select id="local-model" className="field mt-2 max-w-md" value={form.localModel} onChange={(e) => patch({ localModel: e.target.value })}>
                <option value="">Choose a model</option>
                {state.localModels.map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
            ) : (
              <p className="mt-2 flex items-start gap-2 text-[13px] text-[#8a1f14]"><CircleAlert size={15} className="mt-0.5 shrink-0" />No model server answered at that address{state.localError ? ` (${state.localError})` : ""}. Start Ollama or LM Studio, then save again.</p>
            )}
          </>
        )}

        {form.provider === "anthropic" && (
          <>
            <h2 className="display text-[24px]">Anthropic API key</h2>
            {keyField("anthropic", "sk-ant-…")}
            <label className="eyebrow mt-4 block text-ink/70" htmlFor="anthropic-model">Model</label>
            <select id="anthropic-model" className="field mt-2 max-w-md" value={form.anthropicModel} onChange={(e) => patch({ anthropicModel: e.target.value })}>
              {state.anthropicModels.map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
            <p className="mt-2 text-[12px] text-ink/70">Opus writes best and costs most; Haiku is the cheapest. A tailored resume is a few cents on Opus.</p>
          </>
        )}

        {form.provider === "openai" && (
          <>
            <h2 className="display text-[24px]">OpenAI API key</h2>
            {keyField("openai", "sk-…")}
            <label className="eyebrow mt-4 block text-ink/70" htmlFor="openai-model">Model</label>
            <input id="openai-model" className="field mt-2 max-w-md" value={form.openaiModel} onChange={(e) => patch({ openaiModel: e.target.value })} />
          </>
        )}

        {form.provider === "claude-desktop" && (
          <>
            <h2 className="display text-[24px]">Claude Desktop</h2>
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-[14px]">
              <li>Add the Jobhunt connector to Claude Desktop with the button below, then quit Claude Desktop and open it again.</li>
              <li>On any job here, press a button under “Write with AI”. Claude Desktop opens with the request.</li>
              <li>Claude reads the job and your resume through the connector, writes, and saves the result back onto the job.</li>
            </ol>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button className="btn btn-primary" onClick={addConnector} disabled={busy !== null || state.connector.installed}>
                {state.connector.installed ? <><Check size={15} /> Added to Claude Desktop</> : busy === "connector" ? "Adding…" : "Add to Claude Desktop"}
              </button>
              {!state.connector.claudeFound && <span className="text-[13px] text-[#8a1f14]">Claude Desktop does not seem to be installed on this computer.</span>}
            </div>
            <p className="mt-3 text-[12px] text-ink/70">This adds one entry named “jobhunt” to {state.connector.configFile}. Your other connectors are kept and the old file is copied beside it first. Jobhunt has to be open for Claude to reach it.</p>
          </>
        )}

        <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-hairline pt-5">
          <button className="btn btn-primary" onClick={() => save({ ...(keys.anthropic ? { anthropicKey: keys.anthropic } : {}), ...(keys.openai ? { openaiKey: keys.openai } : {}) })} disabled={busy !== null}>
            {busy === "save" ? "Saving…" : "Save"}
          </button>
          {(form.provider === "local" || form.provider === "anthropic" || form.provider === "openai") && (
            <button className="btn btn-secondary" onClick={test} disabled={busy !== null}>{busy === "test" ? "Asking the model…" : "Save and test"}</button>
          )}
          {note && <p className={`text-[14px] ${note.ok ? "text-ink" : "text-[#8a1f14]"}`} role="status">{note.text}</p>}
        </div>
      </section>
      <Phone />
      <ReedKey />
      <Backups />
      <Details />
    </main>
  );
}

type PhoneState = {
  enabled: boolean; running: boolean; url: string | null; pairUrl: string | null; pairCode: string | null; qr: string | null; error: string | null;
  phones: Array<{ id: string; name: string; pairedAt: string; lastSeenAt: string }>;
};

/** Phone access over Wi-Fi (src/lib/phone.ts): the switch, the pairing QR code and the paired phones. */
function Phone() {
  const os = useOs();
  const [state, setState] = useState<PhoneState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    const t = setTimeout(() => void api<PhoneState>("/api/phone").then(setState).catch(() => undefined), 0);
    return () => clearTimeout(t);
  }, []);
  async function call(method: "PUT" | "POST", body: unknown) {
    setBusy(true);
    setError(null);
    try { setState(await api<PhoneState>("/api/phone", { method, body: JSON.stringify(body) })); } catch (e) { setError(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  }
  if (!state) return null;
  const firewall = os === "windows" ? "If Windows Defender Firewall asks about Jobhunt, allow it on private networks." : os === "mac" ? "If macOS asks whether Jobhunt may accept incoming network connections, click Allow." : "If a firewall asks about Jobhunt, allow it on your home network.";
  return (
    <section className="mt-12 max-w-3xl">
      <h2 className="display text-[28px]">Phone</h2>
      <p className="mt-2 text-[14px] text-body">
        Use Jobhunt on your phone while it is on the same Wi-Fi as this computer: browse and open jobs, apply, keep the tracker and alerts up to date.
        This computer does the work, so it has to be on with Jobhunt open. Settings, API keys and the extension stay on this computer.
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button className={state.enabled ? "btn btn-secondary" : "btn btn-primary"} disabled={busy} onClick={() => void call("PUT", { enabled: !state.enabled })}>
          {busy ? "One moment…" : state.enabled ? "Switch off phone access" : "Switch on phone access"}
        </button>
        {state.enabled && state.running && <span className="text-[13px] text-muted">{firewall}</span>}
      </div>
      {(error ?? state.error) && <p className="mt-3 text-[13px] text-[#8a1f14]" role="alert">{error ?? state.error}</p>}
      {state.enabled && state.running && state.qr && (
        <div className="mt-5 grid gap-6 rounded-xl bg-surface-soft p-6 sm:grid-cols-[200px_1fr]">
          {/* The code is drawn on this computer from the pairing address; it is the only way a phone is let in. */}
          <div className="w-[200px] rounded-lg bg-paper p-2" dangerouslySetInnerHTML={{ __html: state.qr }} aria-label="Phone pairing code" role="img" />
          <ol className="list-decimal space-y-2 pl-5 text-[14px]">
            <li>
              Point your phone’s camera at the code and open the link it shows. Or open <b className="select-all">{state.url}</b> in the phone’s browser and type
              the code <b className="select-all font-mono text-[16px] tracking-[0.15em]">{state.pairCode}</b>.
            </li>
            <li>Keep it like an app: on iPhone, Share then <b>Add to Home Screen</b>; on Android, the ⋮ menu then <b>Add to Home screen</b>.</li>
            <li>Anyone with this code can use your Jobhunt from the same Wi-Fi, so do not share it. <button className="font-semibold underline" disabled={busy} onClick={() => void call("POST", { forget: "all" })}>Make a new code</button> to shut out every phone.</li>
          </ol>
        </div>
      )}
      {state.enabled && state.url && <p className="mt-3 text-[12px] text-muted">A paired phone opens Jobhunt at {state.url}. The address can change when this computer joins another network; scan the code again if it does.</p>}
      {state.enabled && state.running && (
        <details className="mt-3 text-[13px] text-body">
          <summary className="cursor-pointer font-semibold text-ink">The phone cannot open it?</summary>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>The phone has to be on the same Wi-Fi as this computer. Android phones can quietly use mobile data instead: turn mobile data off while you pair and try again.</li>
            <li>On Android, open the link in Chrome. The camera or Google Lens may show the page in a preview of its own, which does not keep the pairing: choose “Open in Chrome”, or type the address and code above in Chrome.</li>
            <li>Some workplace, school and hotel Wi-Fi networks keep devices from reaching each other. A phone’s hotspot, with this computer joined to it, always works.</li>
          </ul>
        </details>
      )}
      {state.phones.length > 0 && (
        <ul className="mt-4 divide-y divide-hairline rounded-lg border border-hairline">
          {state.phones.map((p) => (
            <li key={p.id} className="flex items-center gap-3 px-4 py-3 text-[14px]">
              <span className="font-semibold text-ink">{p.name}</span>
              <span className="text-muted">paired {new Date(p.pairedAt).toLocaleDateString()} · last used {new Date(p.lastSeenAt).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</span>
              <button className="btn btn-quiet btn-sm ml-auto" disabled={busy} onClick={() => void call("POST", { forget: p.id })}>Forget</button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

type BackupList = { backups: Array<{ name: string; bytes: number }> };

/** The daily copies of the person's own things (src/lib/backup.ts), and putting one back. */
function Backups() {
  const [list, setList] = useState<BackupList["backups"] | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  useEffect(() => {
    const t = setTimeout(() => void api<BackupList>("/api/backup").then((r) => setList(r.backups)).catch(() => setList([])), 0);
    return () => clearTimeout(t);
  }, []);
  async function post(body: { restore?: string }, done: string) {
    setBusy(true);
    setMessage(null);
    try { setList((await api<BackupList>("/api/backup", { method: "POST", body: JSON.stringify(body) })).backups); setMessage(done); setChosen(null); } catch (e) { setMessage(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  }
  const label = (name: string) => (name === "before-restore" ? "Just before the last restore" : new Date(`${name}T12:00:00`).toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" }));
  if (!list) return null;
  return (
    <section className="mt-12 max-w-3xl">
      <h2 className="display text-[28px]">Backups</h2>
      <p className="mt-2 text-[14px] text-body">
        Once a day Jobhunt copies your profile, tracker, notes, writing, saved answers, alerts and uploaded resumes, and keeps the last seven days.
        The copies are on this computer, in the app&apos;s data folder: they undo a mistake or a damaged database, not a lost computer.
      </p>
      <button className="btn btn-secondary mt-4" disabled={busy} onClick={() => void post({}, "Backed up.")}>Back up now</button>
      {list.length > 0 && (
        <ul className="mt-4 divide-y divide-hairline rounded-lg border border-hairline">
          {list.map((b) => (
            <li key={b.name} className="flex flex-wrap items-center gap-3 px-4 py-3 text-[14px]">
              <span className="font-semibold text-ink">{label(b.name)}</span>
              {chosen === b.name ? (
                <span className="ml-auto flex flex-wrap items-center gap-2">
                  <span className="text-[13px]">What it holds replaces what you have now. Anything newer stays.</span>
                  <button className="btn btn-primary btn-sm" disabled={busy} onClick={() => void post({ restore: b.name }, `Restored ${label(b.name)}.`)}>{busy ? "Restoring…" : "Restore"}</button>
                  <button className="btn btn-quiet btn-sm" disabled={busy} onClick={() => setChosen(null)}>Cancel</button>
                </span>
              ) : <button className="btn btn-quiet btn-sm ml-auto" disabled={busy} onClick={() => setChosen(b.name)}>Restore…</button>}
            </li>
          ))}
        </ul>
      )}
      {message && <p className="mt-2 text-[13px] text-ink" role="status">{message}</p>}
    </section>
  );
}

/** Reed's API key: Reed is used only to find UK employers' own job boards. */
function ReedKey() {
  const os = useOs();
  const [saved, setSaved] = useState<boolean | null>(null);
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  useEffect(() => {
    const t = setTimeout(() => void api<{ key: boolean }>("/api/reed").then((r) => setSaved(r.key)).catch(() => setSaved(false)), 0);
    return () => clearTimeout(t);
  }, []);
  async function put(value: string) {
    setBusy(true);
    setMessage(null);
    try {
      const r = await api<{ key: boolean }>("/api/reed", { method: "PUT", body: JSON.stringify({ key: value }) });
      setSaved(r.key);
      setKey("");
      setMessage(r.key ? "Saved. Jobhunt is looking for UK employers' boards on Reed now; Sources shows the progress." : "Removed.");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="mt-12 max-w-3xl">
      <h2 className="display text-[28px]">Reed (UK)</h2>
      <p className="mt-2 text-[14px] text-body">
        Optional. With a free key from <a className="underline" href="https://www.reed.co.uk/developers/jobseeker" target="_blank" rel="noreferrer">reed.co.uk/developers</a>,
        Jobhunt searches Reed once a week for UK employers, opens one job from each to see where applications go, and follows the employer’s own board when it is on a provider Jobhunt reads.
        Reed’s own listings and agency jobs are never added.
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <input type="password" autoComplete="off" className="field max-w-md" aria-label="Reed API key" value={key} onChange={(e) => setKey(e.target.value)}
          placeholder={saved ? "A key is saved. Paste a new one to replace it." : "Reed API key"} />
        <button className="btn btn-primary btn-sm" disabled={busy || !key.trim()} onClick={() => void put(key)}>{busy ? "Checking…" : "Save key"}</button>
        {saved && <button className="btn btn-quiet btn-sm" disabled={busy} onClick={() => void put("")}>Remove key</button>}
      </div>
      <p className="mt-2 text-[12px] text-muted">{KEY_STORE[os]}, never in the database, and sent only to Reed.</p>
      {message && <p className="mt-2 text-[13px] text-ink" role="status">{message}</p>}
    </section>
  );
}

type Answer = { key: string; label: string; value: string; site: string; uses: number };
type AnswersState = { answers: Answer[]; standard: Array<{ key: string; label: string; hint?: string }>; pairingCode: string };

/** The browser extension's pairing code, the details every application asks for, and the answers it has recorded. */
function Details() {
  const [state, setState] = useState<AnswersState | null>(null);
  const [copied, setCopied] = useState(false);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => void api<AnswersState>("/api/answers").then(setState), 0);
    return () => clearTimeout(t);
  }, []);
  if (!state) return null;

  const valueOf = (key: string) => state.answers.find((a) => a.key === key)?.value ?? "";
  const put = async (key: string, label: string, value: string) => {
    if (value === valueOf(key)) return;
    setState(await api<AnswersState>("/api/answers", { method: "PUT", body: JSON.stringify({ key, label, value }) }));
  };
  const recorded = state.answers.filter((a) => a.key.startsWith("q:"));

  return (
    <>
      <section className="mt-16">
        <p className="eyebrow text-muted">Browser extension</p>
        <h2 className="display mt-3 text-[32px] sm:text-[40px]">Fill applications in one click.</h2>
        <p className="mt-3 max-w-2xl text-[15px]">The Jobhunt extension for Chrome fills application forms from the details below, attaches the resume that fits the job best, and remembers what you type so the next form needs less of you. It never presses Submit.</p>
        <div className="mt-6 grid gap-4 lg:grid-cols-2">
          <div className="rounded-xl bg-teal p-6 text-white sm:p-8">
            <h3 className="display text-[24px] !text-white">Set it up</h3>
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-[14px] text-white/85">
              <li>Unzip <span className="font-semibold text-white">Jobhunt-extension.zip</span> (next to the app&apos;s disk image, or the <span className="font-semibold text-white">extension</span> folder in the project).</li>
              <li>In Chrome open <span className="font-semibold text-white">chrome://extensions</span>, switch on Developer mode, press Load unpacked and choose that folder.</li>
              <li>Click the Jobhunt icon in Chrome and paste the pairing code.</li>
            </ol>
          </div>
          <div className="rounded-xl bg-surface-card p-6 text-ink sm:p-8">
            <h3 className="display text-[24px]">Pairing code</h3>
            <p className="mt-2 text-[13px] text-ink/75">Only an extension that holds this code is given your answers and resumes, and only on this computer. Make a new code and every extension holding the old one is cut off.</p>
            <code className="mt-4 block break-all rounded-md bg-paper px-3 py-2.5 text-[13px] text-ink">{shown ? state.pairingCode : "•".repeat(32)}</code>
            <div className="mt-3 flex flex-wrap gap-2">
              <button className="btn btn-primary btn-sm" onClick={async () => { await navigator.clipboard.writeText(state.pairingCode).catch(() => undefined); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>{copied ? "Copied" : "Copy code"}</button>
              <button className="btn btn-secondary btn-sm" onClick={() => setShown(!shown)}>{shown ? "Hide" : "Show"}</button>
              <button className="btn btn-quiet btn-sm" onClick={async () => { if (window.confirm("Make a new pairing code? The extension will need the new one.")) setState(await api<AnswersState>("/api/answers", { method: "PUT", body: JSON.stringify({ newCode: true }) })); }}>Make a new code</button>
            </div>
          </div>
        </div>
      </section>

      <section className="mt-12">
        <h2 className="display text-[28px]">Application details</h2>
        <p className="mt-1 max-w-2xl text-[14px] text-muted">What nearly every form asks. Each box saves when you leave it. Empty boxes are simply left for you on the form.</p>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {state.standard.map((f) => (
            <div key={f.key}>
              <label className="text-[13px] font-semibold text-ink" htmlFor={`a-${f.key}`}>{f.label}</label>
              <input id={`a-${f.key}`} className="field mt-1.5" defaultValue={valueOf(f.key)} placeholder={f.hint ?? ""} onBlur={(e) => put(f.key, f.label, e.target.value.trim())} />
            </div>
          ))}
        </div>
      </section>

      <section className="mt-12">
        <h2 className="display text-[28px]">Answers the extension recorded</h2>
        <p className="mt-1 max-w-2xl text-[14px] text-muted">Questions you answered by hand while the extension was on. They are filled in when another form asks the same thing. Passwords, ID numbers and card details are never recorded.</p>
        <div className="card mt-4 divide-y divide-hairline overflow-hidden">
          {recorded.map((a) => (
            <div key={a.key} className="flex items-start gap-3 px-5 py-3">
              <div className="min-w-0 flex-1">
                <p className="text-[14px] font-semibold text-ink">{a.label}</p>
                <p className="mt-0.5 line-clamp-2 text-[13px] text-body">{a.value}</p>
                <p className="mt-0.5 text-[12px] text-muted-soft">{a.site}{a.uses ? ` · filled in ${a.uses} ${a.uses === 1 ? "time" : "times"}` : ""}</p>
              </div>
              <button className="btn btn-quiet btn-sm" onClick={async () => setState(await api<AnswersState>(`/api/answers?key=${encodeURIComponent(a.key)}`, { method: "DELETE" }))}>Forget</button>
            </div>
          ))}
          {recorded.length === 0 && <p className="px-5 py-6 text-[14px] text-muted">Nothing yet. Fill one application with the extension on and its answers appear here.</p>}
        </div>
      </section>
    </>
  );
}

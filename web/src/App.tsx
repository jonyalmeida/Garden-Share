import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { garden, type Kind, type Message, type NewOffer, type Offer, type Person } from "./data";
import { OffersMap, PickLocation } from "./Map";

const KINDS: { id: Kind; label: string }[] = [{ id: "vegetable", label: "Vegetables and herbs" }, { id: "fruit", label: "Fruit" }, { id: "animal", label: "Eggs, honey and dairy" }];
type View = "browse" | "offer" | "messages";
const field = (form: FormData, name: string) => String(form.get(name) ?? "").trim();
const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });

export default function App() {
  const [me, setMe] = useState<Person | null | undefined>(undefined);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [view, setView] = useState<View>("browse");
  const [open, setOpen] = useState<Offer | null>(null);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    const [o, m] = await Promise.all([garden.offers(), garden.messages()]);
    setOffers(o); setMessages(m);
  }, []);
  const run = useCallback(async (work: () => Promise<unknown>) => {
    setError("");
    try { await work(); await refresh(); return true; } catch (e) { setError((e as Error).message); return false; }
  }, [refresh]);

  useEffect(() => { garden.me().then(setMe).catch((e: Error) => { setError(e.message); setMe(null); }); }, []);
  useEffect(() => { if (me) refresh().catch((e: Error) => setError(e.message)); }, [me, refresh]);

  const go = (next: View) => { setView(next); setError(""); scrollTo(0, 0); };
  return (
    <>
      <header><div className="wrap bar">
        <span className="logo">Garden Share</span>
        {me && <nav aria-label="Main">
          <button aria-current={view === "browse" || undefined} onClick={() => go("browse")}>Browse</button>
          <button aria-current={view === "offer" || undefined} onClick={() => go("offer")}>Offer something</button>
          <button aria-current={view === "messages" || undefined} onClick={() => go("messages")}>Messages</button>
          {!garden.demo && <button onClick={() => garden.logout().then(() => { setMe(null); setOffers([]); setMessages([]); setView("browse"); })}>Sign out</button>}
        </nav>}
      </div></header>
      {garden.demo && <p className="demo"><span className="wrap">This is a demo with made-up neighbors. You’re signed in as Jon, and your changes stay in this browser.</span></p>}
      {error && <p className="error" role="alert"><span className="wrap">{error}</span></p>}
      <main>
        {me === undefined ? <p className="wrap pad" role="status">Loading…</p>
          : me === null ? <Welcome onEnter={(p) => { setMe(p); setError(""); }} />
          : view === "browse" ? <Browse me={me} offers={offers} onOpen={setOpen} />
          : view === "offer" ? <OfferForm onSave={async (o) => { if (await run(() => garden.addOffer(o))) go("browse"); }} />
          : <Messages messages={messages} onSend={(offerId, body, to) => run(() => garden.send(offerId, body, to))} />}
      </main>
      <footer><div className="wrap">Built by <a href="https://jonyalmeida.github.io">Jony Almeida</a>. <a href="https://github.com/jonyalmeida/Garden-Share">Source code</a></div></footer>
      {open && me && <Dialog title={open.title} onClose={() => setOpen(null)}>
        <p className="meta">{open.owner.id === me.id ? "Your offer" : `${open.owner.name}, ${open.miles} miles away`}, {day(open.createdAt)}</p>
        <p>{open.description}</p>
        <dl><div><dt>Available</dt><dd>{open.quantity}</dd></div><div><dt>Would like</dt><dd>{open.wants}</dd></div></dl>
        {open.owner.id === me.id
          ? <button className="danger" onClick={async () => { if (await run(() => garden.removeOffer(open.id))) setOpen(null); }}>Remove this offer</button>
          : <Compose label={`Message ${open.owner.name}`} onSend={async (body) => { const ok = await run(() => garden.send(open.id, body, open.owner.id)); if (ok) { setOpen(null); go("messages"); } return ok; }} />}
      </Dialog>}
    </>
  );
}

function Browse({ me, offers, onOpen }: { me: Person; offers: Offer[]; onOpen: (o: Offer) => void }) {
  const [kind, setKind] = useState<Kind | "all">("all");
  const [q, setQ] = useState("");
  const shown = useMemo(() => offers.filter((o) => (kind === "all" || o.kind === kind) && `${o.title} ${o.description}`.toLowerCase().includes(q.trim().toLowerCase())), [offers, kind, q]);
  return (
    <div className="wrap pad">
      <h1>What’s growing near you</h1>
      <div className="filters">
        <label className="search">Search <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Lemons, eggs, chard" /></label>
        <div role="group" aria-label="Filter by type">{[{ id: "all" as const, label: "Everything" }, ...KINDS].map((k) => <button key={k.id} className="chip" aria-pressed={kind === k.id} onClick={() => setKind(k.id)}>{k.label}</button>)}</div>
      </div>
      <div className="split">
        <ul className="offers">
          {shown.map((o) => <li key={o.id}><button className={`offer ${o.kind}`} onClick={() => onOpen(o)}>
            <Picture kind={o.kind} />
            <span><strong>{o.title}</strong><span>{o.quantity}</span><span>Wants: {o.wants}</span><small>{o.owner.id === me.id ? "Your offer" : `${o.owner.name}, ${o.miles} mi`}</small></span>
          </button></li>)}
          {shown.length === 0 && <li className="empty">Nothing matches yet. Try another search, or offer something yourself.</li>}
        </ul>
        <OffersMap me={me} offers={shown} onPick={onOpen} />
      </div>
    </div>
  );
}

function OfferForm({ onSave }: { onSave: (o: NewOffer) => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    await onSave({ title: field(f, "title"), quantity: field(f, "quantity"), description: field(f, "description"), wants: field(f, "wants"), kind: field(f, "kind") as Kind });
    setBusy(false);
  };
  return (
    <form className="wrap pad narrow" onSubmit={submit}>
      <h1>Offer something</h1>
      <label>What is it? <input name="title" required maxLength={90} placeholder="Cherry tomatoes" /></label>
      <fieldset><legend>Type</legend>{KINDS.map((k, i) => <label key={k.id} className="radio"><input type="radio" name="kind" value={k.id} defaultChecked={i === 0} /> {k.label}</label>)}</fieldset>
      <label>How much do you have? <input name="quantity" required maxLength={60} placeholder="2 baskets" /></label>
      <label>Tell people about it <textarea name="description" required maxLength={1000} rows={4} placeholder="When you picked it, how it tastes, how to store it" /></label>
      <label>What would you like in return? <input name="wants" required maxLength={200} placeholder="Eggs, herbs, or nothing at all" /></label>
      <button disabled={busy}>Post offer</button>
    </form>
  );
}

function Messages({ messages, onSend }: { messages: Message[]; onSend: (offerId: string, body: string, to: string) => Promise<boolean> }) {
  const threads = [...Map.groupBy(messages, (m) => `${m.offer.id}:${m.person.id}`).values()].reverse();
  return (
    <div className="wrap pad narrow">
      <h1>Messages</h1>
      {threads.length === 0 && <p>No messages yet. Open an offer and write to its owner.</p>}
      {threads.map((thread) => { const { offer, person } = thread[0]!; return (
        <section key={`${offer.id}:${person.id}`} className="thread"><h2>{person.name}<span>{offer.title}</span></h2>
          <ol>{thread.map((m) => <li key={m.id} className={m.mine ? "mine" : ""}><span className="sr">{m.mine ? "You" : person.name}: </span>{m.body}</li>)}</ol>
          <Compose label={`Reply to ${person.name}`} onSend={(body) => onSend(offer.id, body, person.id)} />
        </section>); })}
    </div>
  );
}

function Compose({ label, onSend }: { label: string; onSend: (body: string) => Promise<boolean> }) {
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  return <form className="compose" onSubmit={async (e) => { e.preventDefault(); if (!body.trim()) return; setBusy(true); if (await onSend(body.trim())) setBody(""); setBusy(false); }}>
    <label>{label}<textarea value={body} onChange={(e) => setBody(e.target.value)} required maxLength={1000} rows={2} /></label><button disabled={busy}>Send</button></form>;
}

function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); }, []);
  return <dialog ref={ref} aria-labelledby="dialog-title" onClose={onClose} onClick={(e) => { if (e.target === ref.current) ref.current.close(); }}><div><h2 id="dialog-title">{title}</h2>{children}<button className="quiet close" onClick={() => ref.current!.close()}>Close</button></div></dialog>;
}

function Welcome({ onEnter }: { onEnter: (p: Person) => void }) {
  const [mode, setMode] = useState<"login" | "signup">("signup");
  const [place, setPlace] = useState<{ lat: number; lng: number } | null>(null);
  const [error, setError] = useState("");
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget), email = field(f, "email"), password = String(f.get("password"));
    if (mode === "signup" && !place) { setError("Choose your area on the map."); return; }
    (mode === "login" ? garden.login(email, password) : garden.signup({ email, password, name: field(f, "name"), ...place! })).then(onEnter).catch((err: Error) => setError(err.message));
  };
  return (
    <div className="wrap pad narrow"><h1>Grew too much? Trade it with a neighbor.</h1>
      <div role="group" aria-label="Account" className="filters"><button className="chip" aria-pressed={mode === "signup"} onClick={() => setMode("signup")}>Create account</button><button className="chip" aria-pressed={mode === "login"} onClick={() => setMode("login")}>Sign in</button></div>
      <form onSubmit={submit}>
        {mode === "signup" && <label>First name <input name="name" autoComplete="given-name" required maxLength={60} /></label>}
        <label>Email <input name="email" type="email" autoComplete="email" required /></label>
        <label>Password <input name="password" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} minLength={mode === "signup" ? 10 : undefined} required /></label>
        {mode === "signup" && <PickLocation value={place} onChange={setPlace} />}
        {error && <p role="alert" className="inline-error">{error}</p>}
        <button>{mode === "login" ? "Sign in" : "Create account"}</button>
      </form></div>
  );
}

function Picture({ kind }: { kind: Kind }) {
  return <svg viewBox="0 0 64 64" aria-hidden="true">{
    kind === "vegetable" ? <><path d="M32 60C20 44 20 28 24 24c4-3 12-3 16 0 4 4 4 20-8 36Z" fill="#f08a24" /><path d="M32 60c6-10 8-22 6-37 1 0 2 1 2 1 4 4 4 20-8 36Z" fill="#c9650d" /><path d="M31 25C24 20 20 12 22 5c6 3 10 9 9 20Zm2 0c-1-9 2-17 9-21 2 8-2 16-9 21Z" fill="#2f7d3b" /></>
    : kind === "fruit" ? <><circle cx="32" cy="38" r="20" fill="#f4c62b" /><path d="M32 58a20 20 0 0 0 12-36 24 24 0 0 1-12 36Z" fill="#d99c0c" /><path d="M32 20c0-7 5-12 15-12-1 8-6 12-15 12Z" fill="#2f7d3b" /></>
    : <><path d="M24 12c9 0 16 16 16 28a16 16 0 0 1-32 0c0-12 7-28 16-28Z" fill="#c98a5b" /><path d="M42 22c7 0 13 13 13 22a13 13 0 0 1-26 0c0-9 6-22 13-22Z" fill="#f3e3cf" /><path d="M42 57a13 13 0 0 0 13-13c0-6-3-14-7-19 2 12 0 24-6 32Z" fill="#d9c0a2" /></>
  }</svg>;
}

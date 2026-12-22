import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { garden, type Kind, type Message, type NewOffer, type Offer, type Person } from "./data";
import { OffersMap, PickLocation } from "./Map";
import { Artwork, groundFor, isDark, Produce } from "./Produce";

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
      <Artwork />
      <Awning />
      <header className="wrap">
        <span className="logo">Garden Share</span>
        {me && <nav aria-label="Main">
          <button aria-current={view === "browse" || undefined} onClick={() => go("browse")}>Market</button>
          <button aria-current={view === "messages" || undefined} onClick={() => go("messages")}>Messages</button>
          <button className="cta" aria-current={view === "offer" || undefined} onClick={() => go("offer")}>Offer something</button>
          {!garden.demo && <button onClick={() => garden.logout().then(() => { setMe(null); setOffers([]); setMessages([]); setView("browse"); })}>Sign out</button>}
        </nav>}
      </header>
      {error && <p className="error" role="alert"><span className="wrap">{error}</span></p>}
      <main>
        {me === undefined ? <p className="wrap pad" role="status">Loading…</p>
          : me === null ? <Welcome onEnter={(p) => { setMe(p); setError(""); }} />
          : view === "browse" ? <Browse me={me} offers={offers} onOpen={setOpen} onOffer={() => go("offer")} />
          : view === "offer" ? <OfferForm onSave={async (o) => { if (await run(() => garden.addOffer(o))) go("browse"); }} />
          : <Messages messages={messages} onSend={(offerId, body, to) => run(() => garden.send(offerId, body, to))} />}
      </main>
      <footer><div className="wrap">{garden.demo && <p>This is a demo with made-up neighbors. You’re signed in as Jon, and your changes stay in this browser.</p>}<p>Built by <a href="https://jonyalmeida.github.io">Jony Almeida</a>. <a href="https://github.com/jonyalmeida/Garden-Share">Source code</a></p></div></footer>
      {open && me && <Dialog offer={open} onClose={() => setOpen(null)}>
        <p className="meta">{open.owner.id === me.id ? "Your offer" : `${open.owner.name}, ${open.miles} miles away`}, posted {day(open.createdAt)}</p>
        <p>{open.description}</p>
        <p><strong>{open.quantity}</strong> available</p>
        <Tag wants={open.wants} />
        {open.owner.id === me.id
          ? <button className="danger" onClick={async () => { if (await run(() => garden.removeOffer(open.id))) setOpen(null); }}>Remove this offer</button>
          : <Compose label={`Message ${open.owner.name}`} placeholder={`Hi ${open.owner.name}, I have…`} onSend={async (body) => { const ok = await run(() => garden.send(open.id, body, open.owner.id)); if (ok) { setOpen(null); go("messages"); } return ok; }} />}
      </Dialog>}
    </>
  );
}

const Awning = () => <svg className="awning" height="58" width="100%" aria-hidden="true"><defs><pattern id="stripes" width="112" height="58" patternUnits="userSpaceOnUse"><path d="M0 0h56v34a28 20 0 0 1-56 0Z" fill="#d42f17" /><path d="M56 0h56v34a28 20 0 0 1-56 0Z" fill="#fff" /><path d="M0 26h56v8a28 20 0 0 1-56 0Z" fill="#a81f0c" /><path d="M56 26h56v8a28 20 0 0 1-56 0Z" fill="#e9dfe6" /></pattern></defs><rect width="100%" height="58" fill="url(#stripes)" /></svg>;

/** The price tag. Nothing here costs money, so it says what the neighbor would like instead. */
const Tag = ({ wants }: { wants: string }) => <span className="tag"><small>Trade for</small>{wants}</span>;

type Preview = Pick<Offer, "title" | "quantity" | "wants" | "kind">;
const Tile = ({ offer, who }: { offer: Preview; who: string }) => <><Produce title={offer.title} kind={offer.kind} /><span className="info"><strong>{offer.title}</strong><span>{offer.quantity}</span><span>{who}</span></span><Tag wants={offer.wants} /></>;
const tileProps = (o: Preview) => ({ className: isDark(o.title, o.kind) ? "tile dark" : "tile", style: { background: groundFor(o.title, o.kind) } });

function Browse({ me, offers, onOpen, onOffer }: { me: Person; offers: Offer[]; onOpen: (o: Offer) => void; onOffer: () => void }) {
  const [kind, setKind] = useState<Kind | "all">("all");
  const [q, setQ] = useState("");
  const shown = useMemo(() => offers
    .filter((o) => (kind === "all" || o.kind === kind) && `${o.title} ${o.description} ${o.wants}`.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => Number(a.owner.id === me.id) - Number(b.owner.id === me.id)), [offers, kind, q, me]);
  return <>
    <div className="wrap intro">
      <h1>Swap your extra harvest with neighbors</h1>
      <div className="filters">
        <label className="search"><span className="sr">Search the market</span><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search for lemons, eggs, chard" /></label>
        <div role="group" aria-label="Filter by type">{[{ id: "all" as const, label: "Everything" }, ...KINDS].map((k) => <button key={k.id} className="chip" aria-pressed={kind === k.id} onClick={() => setKind(k.id)}>{k.label}</button>)}</div>
      </div>
    </div>
    <ul className={shown.length > 3 ? "stall featured" : "stall"}>
      {shown.map((o) => <li key={o.id}><button {...tileProps(o)} onClick={() => onOpen(o)}><Tile offer={o} who={o.owner.id === me.id ? "Your offer" : `${o.owner.name}, ${o.miles} mi away`} /></button></li>)}
      <li><button className="tile yours" onClick={onOffer}><strong>{shown.length ? "Too much of something?" : "Nothing matches that yet."}</strong><span>Put it on the stall and say what you’d like for it.</span><b>Offer something</b></button></li>
    </ul>
    <section className="near"><div className="wrap"><h2>Who’s growing near you</h2><p>Pins show a rough area, never an address.</p></div><OffersMap me={me} offers={shown} onPick={onOpen} /></section>
  </>;
}

function OfferForm({ onSave }: { onSave: (o: NewOffer) => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState<NewOffer>({ title: "", quantity: "", description: "", wants: "", kind: "vegetable" });
  const set = (key: keyof NewOffer) => (e: { target: { value: string } }) => setDraft((d) => ({ ...d, [key]: e.target.value }));
  const preview = { ...draft, title: draft.title || "Your harvest", quantity: draft.quantity || "How much you have", wants: draft.wants || "Whatever you’d like" };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    await onSave({ title: draft.title.trim(), quantity: draft.quantity.trim(), description: draft.description.trim(), wants: draft.wants.trim(), kind: draft.kind });
    setBusy(false);
  };
  return (
    <div className="wrap pad sell">
      <form onSubmit={submit}>
        <h1>What did you grow too much of?</h1>
        <label>Name it <input name="title" value={draft.title} onChange={set("title")} required maxLength={90} placeholder="Cherry tomatoes" /></label>
        <fieldset><legend>Type</legend>{KINDS.map((k) => <label key={k.id} className="radio"><input type="radio" name="kind" value={k.id} checked={draft.kind === k.id} onChange={set("kind")} /> {k.label}</label>)}</fieldset>
        <label>How much do you have? <input name="quantity" value={draft.quantity} onChange={set("quantity")} required maxLength={60} placeholder="2 baskets" /></label>
        <label>Tell people about it <textarea name="description" value={draft.description} onChange={set("description")} required maxLength={1000} rows={3} placeholder="When you picked it, how it tastes, how to store it" /></label>
        <label>What would you like for it? <input name="wants" value={draft.wants} onChange={set("wants")} required maxLength={200} placeholder="Eggs, herbs, or nothing at all" /></label>
        <button disabled={busy}>Post offer</button>
      </form>
      <aside aria-label="Preview of your offer"><div {...tileProps(preview)}><Tile offer={preview} who="Your offer" /></div></aside>
    </div>
  );
}

function Messages({ messages, onSend }: { messages: Message[]; onSend: (offerId: string, body: string, to: string) => Promise<boolean> }) {
  const threads = [...Map.groupBy(messages, (m) => `${m.offer.id}:${m.person.id}`).values()].reverse();
  return (
    <div className="wrap pad narrow">
      <h1>Messages</h1>
      {threads.length === 0 && <p>No messages yet. Open an offer and write to its owner.</p>}
      {threads.map((thread) => { const { offer, person } = thread[0]!; return (
        <section key={`${offer.id}:${person.id}`} className="thread"><h2><i style={{ background: groundFor(offer.title, "vegetable") }}><Produce title={offer.title} kind="vegetable" /></i><span>{person.name}<small>{offer.title}</small></span></h2>
          <ol>{thread.map((m) => <li key={m.id} className={m.mine ? "mine" : ""}><span className="sr">{m.mine ? "You" : person.name}: </span>{m.body}</li>)}</ol>
          <Compose label={`Reply to ${person.name}`} onSend={(body) => onSend(offer.id, body, person.id)} />
        </section>); })}
    </div>
  );
}

function Compose({ label, placeholder, onSend }: { label: string; placeholder?: string; onSend: (body: string) => Promise<boolean> }) {
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  return <form className="compose" onSubmit={async (e) => { e.preventDefault(); if (!body.trim()) return; setBusy(true); if (await onSend(body.trim())) setBody(""); setBusy(false); }}>
    <label>{label}<textarea value={body} onChange={(e) => setBody(e.target.value)} required maxLength={1000} rows={2} placeholder={placeholder} /></label><button disabled={busy}>Send</button></form>;
}

function Dialog({ offer, onClose, children }: { offer: Offer; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); }, []);
  return <dialog ref={ref} aria-labelledby="dialog-title" onClose={onClose} onClick={(e) => { if (e.target === ref.current) ref.current.close(); }}>
    <div className="sheet"><div className="art" style={{ background: groundFor(offer.title, offer.kind) }}><Produce title={offer.title} kind={offer.kind} /></div><div className="body"><h2 id="dialog-title">{offer.title}</h2>{children}</div><button className="close" aria-label="Close" onClick={() => ref.current!.close()}>×</button></div></dialog>;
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
    <div className="wrap pad narrow"><h1>Swap your extra harvest with neighbors</h1>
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

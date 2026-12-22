import sample from "./sample.json";

export type Kind = "vegetable" | "fruit" | "animal";
export interface Person { id: string; name: string; lat: number; lng: number }
export interface NewOffer { title: string; quantity: string; description: string; wants: string; kind: Kind }
export interface Offer extends NewOffer { id: string; createdAt: string; owner: Person; miles: number }
export interface Message { id: string; body: string; createdAt: string; mine: boolean; offer: { id: string; title: string }; person: { id: string; name: string } }
export interface Signup { email: string; name: string; password: string; lat: number; lng: number }

export interface Garden {
  demo: boolean;
  me(): Promise<Person | null>;
  signup(input: Signup): Promise<Person>;
  login(email: string, password: string): Promise<Person>;
  logout(): Promise<void>;
  offers(): Promise<Offer[]>;
  addOffer(offer: NewOffer): Promise<void>;
  removeOffer(id: string): Promise<void>;
  messages(): Promise<Message[]>;
  send(offerId: string, body: string, to: string): Promise<void>;
}

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`/api${path}`, method === "GET" ? {} : { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body ?? {}) });
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error ?? "Something went wrong. Try again.");
  return data as T;
}

const server: Garden = {
  demo: false,
  me: () => call("GET", "/me"),
  signup: (input) => call("POST", "/signup", input),
  login: (email, password) => call("POST", "/login", { email, password }),
  logout: () => call("POST", "/logout"),
  offers: () => call("GET", "/offers"),
  addOffer: (offer) => call("POST", "/offers", offer),
  removeOffer: (id) => call("DELETE", `/offers/${id}`),
  messages: () => call("GET", "/messages"),
  send: (offerId, body, to) => call("POST", `/offers/${offerId}/messages`, { body, to }),
};

/** The public demo: sample neighbors, with your changes kept in this browser only. */
function demo(): Garden {
  const KEY = "garden-share-demo";
  const people = new Map(sample.people.map((p) => [p.id, p]));
  const me = people.get("1")!;
  type Saved = { offers: (NewOffer & { id: string; ownerId: string; createdAt: string })[]; messages: Message[] };
  const fresh = (): Saved => ({
    offers: sample.offers.map((o, i) => ({ ...o, kind: o.kind as Kind, id: String(i + 1), createdAt: new Date(Date.now() - (i + 1) * 9 * 3_600_000).toISOString() })),
    messages: [{ id: "m1", body: "Hi Jon! Would you trade a few persimmons for a bunch of chard?", createdAt: new Date(Date.now() - 3_600_000).toISOString(), mine: false, offer: { id: "8", title: "Fuyu persimmons" }, person: { id: "2", name: "Mila" } }],
  });
  let saved: Saved;
  try { saved = JSON.parse(localStorage.getItem(KEY) ?? "null") ?? fresh(); if (!Array.isArray(saved.offers) || !Array.isArray(saved.messages)) saved = fresh(); } catch { saved = fresh(); }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch { /* private browsing */ } };
  const rad = (d: number) => (d * Math.PI) / 180;
  const miles = (a: Person, b: Person) => Math.round(39590 * 2 * Math.asin(Math.sqrt(Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2))) / 10;
  return {
    demo: true,
    me: async () => me, signup: async () => me, login: async () => me, logout: async () => {},
    offers: async () => saved.offers.map(({ ownerId, ...o }) => ({ ...o, owner: people.get(ownerId)!, miles: miles(me, people.get(ownerId)!) })).sort((a, b) => a.miles - b.miles),
    addOffer: async (offer) => { saved.offers.unshift({ ...offer, id: crypto.randomUUID(), ownerId: me.id, createdAt: new Date().toISOString() }); save(); },
    removeOffer: async (id) => { saved.offers = saved.offers.filter((o) => o.id !== id); saved.messages = saved.messages.filter((m) => m.offer.id !== id); save(); },
    messages: async () => [...saved.messages],
    send: async (offerId, body, to) => {
      const offer = saved.offers.find((o) => o.id === offerId), person = people.get(to);
      if (!offer || !person) throw new Error("That offer is gone.");
      saved.messages.push({ id: crypto.randomUUID(), body, createdAt: new Date().toISOString(), mine: true, offer: { id: offer.id, title: offer.title }, person: { id: person.id, name: person.name } }); save();
    },
  };
}

/** Set VITE_USE_API=1 to use the real server. */
export const garden = import.meta.env.VITE_USE_API === "1" ? server : demo();

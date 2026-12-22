import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";
import type { Offer, Person } from "./data";

const tiles = () => L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 15, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' });

/** One marker per neighbor. Locations are rounded, so a circle shows the area and never a house. */
export function OffersMap({ me, offers, onPick }: { me: Person; offers: Offer[]; onPick: (offer: Offer) => void }) {
  const box = useRef<HTMLDivElement>(null), layer = useRef<L.LayerGroup>(null), pick = useRef(onPick);
  pick.current = onPick;
  useEffect(() => {
    const map = L.map(box.current!, { scrollWheelZoom: false }).setView([me.lat, me.lng], 10);
    tiles().addTo(map);
    layer.current = L.layerGroup().addTo(map);
    return () => { map.remove(); };
  }, [me]);
  useEffect(() => {
    layer.current!.clearLayers();
    for (const group of Map.groupBy(offers, (o) => o.owner.id).values()) {
      const { owner } = group[0]!, mine = owner.id === me.id;
      const list = document.createElement("div");
      const name = document.createElement("strong");
      name.textContent = mine ? "You" : owner.name;
      list.append(name, ...group.map((offer) => { const b = document.createElement("button"); b.textContent = offer.title; b.onclick = () => pick.current(offer); return b; }));
      L.circleMarker([owner.lat, owner.lng], { radius: 13, color: "#fff", weight: 3, fillColor: mine ? "#23302a" : "#c8321f", fillOpacity: 1 }).bindPopup(list).addTo(layer.current!);
    }
  }, [offers, me]);
  return <div ref={box} className="map" role="region" aria-label="Map of offers near you" />;
}

export function PickLocation({ value, onChange }: { value: { lat: number; lng: number } | null; onChange: (v: { lat: number; lng: number }) => void }) {
  const box = useRef<HTMLDivElement>(null), map = useRef<L.Map>(null), mark = useRef<L.CircleMarker>(null), change = useRef(onChange);
  change.current = onChange;
  useEffect(() => {
    const m = L.map(box.current!).setView([39, -98], 3);
    tiles().addTo(m);
    m.on("click", (e) => { const p = e.latlng.wrap(); change.current({ lat: Math.round(p.lat * 100) / 100, lng: Math.round(p.lng * 100) / 100 }); });
    map.current = m;
    return () => { m.remove(); mark.current = null; };
  }, []);
  useEffect(() => {
    if (!value) return;
    mark.current ??= L.circleMarker([value.lat, value.lng], { radius: 13, color: "#fff", weight: 3, fillColor: "#c8321f", fillOpacity: 1 }).addTo(map.current!);
    mark.current.setLatLng([value.lat, value.lng]);
  }, [value]);
  const locate = () => navigator.geolocation?.getCurrentPosition(({ coords }) => {
    const p = { lat: Math.round(coords.latitude * 100) / 100, lng: Math.round(coords.longitude * 100) / 100 };
    change.current(p); map.current?.setView([p.lat, p.lng], 11);
  }, () => {});
  return <><p>Choose your rough area. It’s rounded to about 1 km, so nobody sees your address.</p><button type="button" className="quiet" onClick={locate}>Use my location</button><div ref={box} className="map small" role="region" aria-label="Choose your area on the map" /></>;
}

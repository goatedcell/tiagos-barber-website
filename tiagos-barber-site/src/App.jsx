import React, { useEffect, useMemo, useState } from "react";
import { supabase, isSupabaseConfigured } from "./lib/supabase";
import { Scissors, CalendarDays, Clock3, MapPin, Instagram, Menu, X, LockKeyhole, LogOut, Plus, Trash2, ArrowUpRight, CheckCircle2 } from "lucide-react";
import emailjs from "@emailjs/browser";

const SERVICES = ["Coupe homme", "Dégradé / Fade", "Taper", "Coupe divers"];
const DURATION_MINUTES = 60;
const SERVICE_PRICE = 15;
const dateLabel = (value) => new Date(`${value}T12:00:00`).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
};

function App() {
  const [slots, setSlots] = useState([]);
  const [session, setSession] = useState(null);
  const [passwordRecovery, setPasswordRecovery] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [service, setService] = useState(SERVICES[0]);
  const [customer, setCustomer] = useState({ name: "", email: "" });
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const [adminMessage, setAdminMessage] = useState("");
  const [bookings, setBookings] = useState([]);
  const [adminSlots, setAdminSlots] = useState([]);
  const [newDate, setNewDate] = useState(todayISO());
  const [fromTime, setFromTime] = useState("09:00");
  const [toTime, setToTime] = useState("12:00");
  const [mobileMenu, setMobileMenu] = useState(false);

  async function loadSlots() {
    if (!supabase) return;
    const { data, error } = await supabase.from("availability_slots")
      .select("id, slot_date, start_time, end_time")
      .eq("is_booked", false).gte("slot_date", todayISO())
      .order("slot_date").order("start_time");
    if (!error) setSlots(data || []);
  }

  async function loadAdminData() {
    if (!supabase || !session) return;
    const [s, b] = await Promise.all([
     supabase.from("availability_slots").select("*").order("slot_date").order("start_time"),
   supabase.from("bookings").select("id, slot_id, customer_name, customer_email, service, created_at, availability_slots(slot_date,start_time)").order("created_at", { ascending: false })
    ]);
    if (!s.error) setAdminSlots(s.data || []);
    if (!b.error) setBookings(b.data || []);
  }

  useEffect(() => {
    loadSlots();
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((event, current) => { setSession(current); if (event === "PASSWORD_RECOVERY") { setPasswordRecovery(true); setAdminOpen(true); } });
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => { if (session) loadAdminData(); }, [session]);

  const groupedSlots = useMemo(() => {
    const groups = {};
    slots.forEach((slot) => (groups[slot.slot_date] ||= []).push(slot));
    return groups;
  }, [slots]);

async function reserve(event) {
  event.preventDefault();
  if (!selectedSlot) return;

  if (!supabase) {
    setMessage("Le site est en mode aperçu.");
    return;
  }

  setBusy(true);
  setMessage("");

  const { error } = await supabase.rpc("book_slot", {
    p_slot_id: selectedSlot.id,
    p_customer_name: customer.name.trim(),
    p_customer_email: customer.email.trim(),
    p_service: service
  });

  if (error) {
    setBusy(false);
    setMessage(error.message.includes("already")
      ? "Ce créneau vient d'être réservé. Choisis-en un autre."
      : "Impossible de réserver pour le moment. Réessaie.");
    await loadSlots();
    return;
  }

  const emailData = {
    customer_name: customer.name.trim(),
    customer_email: customer.email.trim(),
    service: service,
    date: selectedSlot.slot_date,
    time: selectedSlot.start_time.slice(0, 5)
  };

  let tiagoSent = false;
  let clientSent = false;

  try {
    await emailjs.send(
      "service_tiago_gmail",
      "template_nbt8pes",
      {
        ...emailData,
        to_email: "tiagobarberamkeller@gmail.com",
        to_name: "Tiago"
      },
      "NqAlhJaTAozTsL3UO"
    );
    tiagoSent = true;
  } catch (error) {
    console.error("Erreur e-mail Tiago :", error);
  }
console.log("ENVOI CLIENT : début");
  try {
    await emailjs.send(
      "service_tiago_gmail",
      "template_64r6heq",
      {
        ...emailData,
        to_email: customer.email.trim(),
        to_name: customer.name.trim()
      },
      "NqAlhJaTAozTsL3UO"
    );
    clientSent = true;
 } catch (error) {
  console.error("Erreur e-mail client :", error);
  setMessage("Erreur e-mail client : " + (error.text || error.message));
}

  if (tiagoSent && clientSent) {
    setMessage("Réservation confirmée ! Tiago et toi avez reçu un e-mail.");
  } else if (tiagoSent) {
    setMessage("Réservation confirmée ! Tiago a reçu un e-mail, mais pas le client.");
  } else if (clientSent) {
    setMessage("Réservation confirmée ! Le client a reçu un e-mail, mais pas Tiago.");
  } else {
    setMessage("Réservation confirmée, mais les e-mails n'ont pas pu être envoyés.");
  }

  setBusy(false);
  setSelectedSlot(null);
  setCustomer({ name: "", email: "" });
  await loadSlots();
}

  async function login(event) {
    event.preventDefault(); setAdminMessage("");
    if (!supabase) { setAdminMessage("Connecte d'abord Supabase en suivant le guide README."); return; }
    const { error } = await supabase.auth.signInWithPassword({ email: adminEmail, password: adminPassword });
    if (error) setAdminMessage("Connexion impossible : vérifie l'adresse et le mot de passe.");
  }
  
async function sendPasswordRecovery() {
  setAdminMessage("");
  if (!supabase) return;
  if (!adminEmail) {
    setAdminMessage("Entre d'abord ton adresse e-mail.");
    return;
  }
  
  const { error } = await supabase.auth.resetPasswordForEmail(adminEmail, {
    redirectTo: window.location.origin
  });
  if (error) setAdminMessage("Erreur : " + error.message);
  else setAdminMessage("E-mail de récupération envoyé ! Vérifie ta boîte mail.");
}
  
  async function updatePassword(event) {
  event.preventDefault();
  setAdminMessage("");
  if (newPassword.length < 8) { setAdminMessage("Le mot de passe doit contenir au moins 8 caractères."); return; }
  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) { setAdminMessage("Impossible de modifier le mot de passe : " + error.message); return; }
  setPasswordRecovery(false);
  setNewPassword("");
  setAdminMessage("Mot de passe modifié avec succès ! Tu peux maintenant te connecter.");
  await supabase.auth.signOut();
  setSession(null);
}
  async function logout() {
    await supabase?.auth.signOut();
    setSession(null); setBookings([]); setAdminSlots([]);
  }

  async function addAvailability(event) {
    event.preventDefault(); setAdminMessage("");
    if (!supabase || !session) return;
    const start = fromTime.split(":").map(Number);
    const end = toTime.split(":").map(Number);
    let cursor = start[0] * 60 + start[1];
    const finish = end[0] * 60 + end[1];
    if (finish <= cursor) { setAdminMessage("L'heure de fin doit être après l'heure de début."); return; }
    const rows = [];
    while (cursor + DURATION_MINUTES <= finish) {
      const h = String(Math.floor(cursor / 60)).padStart(2, "0");
      const m = String(cursor % 60).padStart(2, "0");
      const endMins = cursor + DURATION_MINUTES;
      rows.push({ slot_date: newDate, start_time: `${h}:${m}:00`, end_time: `${String(Math.floor(endMins/60)).padStart(2,"0")}:${String(endMins%60).padStart(2,"0")}:00` });
      cursor += DURATION_MINUTES;
    }
if (!rows.length) { setAdminMessage("Cette plage est trop courte : il faut au moins 60 minutes."); return; }
    const { error } = await supabase.from("availability_slots").insert(rows);
if (error) {
  setAdminMessage("Erreur Supabase : " + error.message);
  return;
}
    else { setAdminMessage(`${rows.length} créneau(x) ajouté(s).`); await loadAdminData(); await loadSlots(); }
  }

async function deleteSlot(id) {
  if (!window.confirm("Supprimer ce créneau et sa réservation associée ?")) return;

  const { error } = await supabase.rpc("delete_slot", {
    p_slot_id: id
  });

  if (error) {
    setAdminMessage("Erreur lors de la suppression : " + error.message);
  } else {
    setAdminMessage("Créneau supprimé avec succès.");
    await loadAdminData();
    await loadSlots();
  }
}
  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="#home"><span className="brand-mark"><Scissors size={21}/></span><span>TIAGO'S <small>AM KELLER HAIRCUTS</small></span></a>
        <button className="mobile-toggle" onClick={() => setMobileMenu(!mobileMenu)} aria-label="Menu">{mobileMenu ? <X/> : <Menu/>}</button>
        <nav className={mobileMenu ? "nav nav-open" : "nav"}>
          <a href="#services" onClick={() => setMobileMenu(false)}>Prestations</a>
          <a href="#booking" onClick={() => setMobileMenu(false)}>Réservation</a>
          <a href="#location" onClick={() => setMobileMenu(false)}>Localisation</a>
          <button className="nav-book" onClick={() => { document.querySelector("#booking")?.scrollIntoView({ behavior: "smooth" }); setMobileMenu(false); }}>Réserver <ArrowUpRight size={15}/></button>
        </nav>
      </header>

      <main>
        <section className="hero" id="home">
  <div className="hero-content">
    <div className="eyebrow"><span/> BARBIER · BOUS, LUXEMBOURG</div>
    <h1>TON STYLE.<br/><em>TA SIGNATURE.</em></h1>
    <p>Des coupes soignées, des dégradés précis et un style qui te ressemble.</p>
    <div className="hero-actions">
      <button className="button button-red" onClick={() => document.querySelector("#booking")?.scrollIntoView({ behavior: "smooth" })}>
        Prendre rendez-vous <ArrowUpRight size={17}/>
      </button>
      <a className="text-link" href="https://www.tiktok.com/@tiago.6.07_" target="_blank" rel="noreferrer">
        Découvrir mon travail <ArrowUpRight size={15}/>
      </a>
    </div>
    <div className="hero-meta">
      <span><Clock3 size={15}/> Rendez-vous de 60 min</span>
      <span><MapPin size={15}/> Bous, près de Remich</span>
    </div>
  </div>
  <div className="hero-photo" aria-label="Ambiance du salon de coiffure">
    <div className="photo-caption">
      <span>TIAGO'S AM KELLER</span>
      <strong>L'ART DE LA COUPE.</strong>
    </div>
  </div>
        </section>

        <section className="ticker"><span>COUPES SOIGNÉES</span><b>✳</b><span>DÉGRADÉS PRÉCIS</span><b>✳</b><span>BONNE AMBIANCE</span><b>✳</b><span>TON STYLE</span></section>

       <section className="section services-section" id="services"><div className="section-heading"><div><div className="eyebrow">NOS PRESTATIONS</div><h2>CHOISIS TON <em>STYLE.</em></h2></div><p>Chaque rendez-vous dure 60 minutes.<br/>Choisis ta prestation lors de la réservation.</p></div>{SERVICES.map((item, i) => <button key={item} className={`service-card ${service === item ? "service-selected" : ""}`} onClick={() => { setService(item); document.querySelector("#booking")?.scrollIntoView({ behavior: "smooth" }); }}><span className="service-number">0{i+1}</span><Scissors size={25}/><h3>{item}</h3><span className="service-duration">15 € · 60 MIN <ArrowUpRight size={14}/></span></button>)}</section>

        <section className="booking-section" id="booking">
  <div className="section-heading"><div><div className="eyebrow">RÉSERVATION EN LIGNE</div><h2>RÉSERVE TA <em>COUPE.</em></h2></div><p>Les créneaux affichés sont ceux ouverts par Tiago.<br/>Un créneau réservé disparaît automatiquement.</p></div>
          {!isSupabaseConfigured && <div className="setup-notice">APERÇU DU SITE — Les réservations seront activées après la configuration de Supabase.</div>}
          <div className="booking-layout">
            <div className="availability-panel">
              <div className="panel-title"><CalendarDays/><div><h3>Disponibilités</h3><p>Choisis un créneau libre</p></div></div>
              {Object.keys(groupedSlots).length === 0 ? <div className="empty-state"><CalendarDays size={30}/><strong>Aucun créneau publié pour le moment</strong><span>Reviens bientôt : Tiago ajoutera ses prochaines disponibilités.</span></div> :
                Object.entries(groupedSlots).map(([date, daySlots]) => <div className="day-group" key={date}><h4>{dateLabel(date)}</h4><div className="slot-list">{daySlots.map(slot => <button key={slot.id} onClick={() => setSelectedSlot(slot)} className={`slot-button ${selectedSlot?.id === slot.id ? "slot-active" : ""}`}>{slot.start_time.slice(0,5)}</button>)}</div></div>)}
            </div>
            <form className="booking-form" onSubmit={reserve}>
              <div className="panel-title"><Scissors/><div><h3>Tes informations</h3><p>Quelques détails et c'est réservé</p></div></div>
              <label>Prestation<select value={service} onChange={e => setService(e.target.value)}>{SERVICES.map(s => <option key={s}>{s}</option>)}</select></label>
              <label>Nom et prénom<input required minLength="2" value={customer.name} onChange={e => setCustomer({...customer, name:e.target.value})} placeholder="Ex. Alex Martin"/></label>
              <label>Adresse e-mail<input required type="email" value={customer.email} onChange={e => setCustomer({...customer, email:e.target.value})} placeholder="alex@email.com"/></label>
             <div className="selected-summary">
  <span>TON CRÉNEAU</span>
  <strong>{selectedSlot ? `${dateLabel(selectedSlot.slot_date)} · ${selectedSlot.start_time.slice(0,5)}` : "Sélectionne une heure à gauche"}</strong>
  <small>Durée : 60 minutes</small>
  <small>Prix : {SERVICE_PRICE} €</small>
</div>
              <button className="button button-red submit-button" disabled={!selectedSlot || busy}>{busy ? "Réservation..." : "Confirmer le rendez-vous"} <ArrowUpRight size={17}/></button>
              {message && <div className="form-message"><CheckCircle2 size={17}/>{message}</div>}
              <small className="privacy-note">Tes coordonnées servent uniquement à gérer ton rendez-vous et à te contacter en cas de changement.</small>
            </form>
          </div>
        </section>
<section className="location-section" id="location"><div><div className="eyebrow">NOUS TROUVER</div><h2>À TRÈS <em>BIENTÔT.</em></h2><p>Tiago's am Keller Haircuts<br/>Bous, près de Remich · Luxembourg</p></div><a className="button button-outline" href="https://www.google.com/maps/search/?api=1&query=Bous+Luxembourg" target="_blank" rel="noreferrer"><MapPin size={17}/> Voir l'itinéraire <ArrowUpRight size={15}/></a></section>

      <footer className="footer"><a className="brand" href="#home"><span className="brand-mark"><Scissors size={18}/></span><span>TIAGO'S <small>AM KELLER HAIRCUTS</small></span></a><span>© {new Date().getFullYear()} Tiago's am Keller Haircuts</span><a href="https://www.tiktok.com/@tiago.6.07_" target="_blank" rel="noreferrer">@tiago.6.07_ ↗</a></footer>

      <button className="admin-trigger" onClick={() => { setAdminOpen(true); setAdminMessage(""); }} aria-label="Espace administrateur"><LockKeyhole size={15}/></button>
      {adminOpen && <div className="modal-backdrop" onClick={() => setAdminOpen(false)}><div className="admin-modal" onClick={e => e.stopPropagation()}>
        <button className="modal-close" onClick={() => setAdminOpen(false)}><X/></button>
   {passwordRecovery ? <><div className="eyebrow">RÉINITIALISATION</div><h2>NOUVEAU <em>MOT DE PASSE.</em></h2><p className="muted">Choisis ton nouveau mot de passe pour accéder à ton espace administrateur.</p><form onSubmit={updatePassword} className="admin-login"><label>Nouveau mot de passe<input type="password" required minLength={8} value={newPassword} onChange={e=>setNewPassword(e.target.value)} placeholder="8 caractères minimum"/></label><button className="button button-red">Enregistrer le mot de passe</button></form>{adminMessage && <p className="admin-message">{adminMessage}</p>}</> : !session ? <><div className="eyebrow">ACCÈS PRIVÉ</div><h2>ESPACE <em>TIAGO.</em></h2><p className="muted">Connecte-toi pour gérer tes disponibilités et tes rendez-vous.</p>
          <form onSubmit={login} className="admin-login"><label>E-mail administrateur<input type="email" required value={adminEmail} onChange={e=>setAdminEmail(e.target.value)}/></label><label>Mot de passe<input type="password" required value={adminPassword} onChange={e=>setAdminPassword(e.target.value)}/></label><button className="button button-red">Se connecter <LockKeyhole size={16}/></button>
     </form>
     <button type="button" className="text-link" onClick={sendPasswordRecovery}>Mot de passe oublié ?</button>
{adminMessage && <p className="admin-message">{adminMessage}</p>}
        </> : <><div className="admin-heading"><div><div className="eyebrow">TABLEAU DE BORD</div><h2>BIENVENUE, <em>TIAGO.</em></h2></div><button className="logout-button" onClick={logout}><LogOut size={15}/> Déconnexion</button></div>
          <div className="admin-columns"><form className="admin-box" onSubmit={addAvailability}><h3><Plus size={18}/> Ajouter des disponibilités</h3><p className="muted">Les créneaux sont automatiquement découpés en périodes de 60 minutes.</p><label>Date<input type="date" min={todayISO()} required value={newDate} onChange={e=>setNewDate(e.target.value)}/></label><div className="time-row"><label>De<input type="time" required value={fromTime} onChange={e=>setFromTime(e.target.value)}/></label><label>À<input type="time" required value={toTime} onChange={e=>setToTime(e.target.value)}/></label></div><button className="button button-red">Publier les créneaux <Plus size={16}/></button></form>
          <div className="admin-box"><h3><CalendarDays size={18}/> Prochains créneaux</h3>{adminSlots.length===0 ? <p className="muted">Aucun créneau à afficher.</p> : adminSlots.map(slot=><div className="admin-list-row" key={slot.id}><span>{dateLabel(slot.slot_date)} · {slot.start_time.slice(0,5)}</span><span className={slot.is_booked?"booked-label":"free-label"}>{slot.is_booked?"Réservé":"Libre"}</span><button onClick={()=>deleteSlot(slot.id)} title="Supprimer"><Trash2 size={15}/></button></div>)}</div></div>
<div className="admin-box bookings-box">
  <h3><CalendarDays size={18}/> Réservations reçues ({bookings.length})</h3>

  {bookings.length === 0 ? (
    <p className="muted">Aucune réservation pour le moment.</p>
  ) : (
    bookings.map(b => (
      <div className="booking-row" key={b.id}>
        <div>
          <strong>{b.customer_name}</strong>
          <span>{b.customer_email}</span>
        </div>
        <div>
          <strong>{b.service}</strong>
          <span>{b.availability_slots?.slot_date} · {b.availability_slots?.start_time?.slice(0,5)}</span>
        </div>
        <button onClick={() => deleteSlot(b.slot_id)} title="Supprimer le rendez-vous">
          <Trash2 size={15}/>
        </button>
      </div>
    ))
  )}
  </div>
</>}
</div></div>}
</main>
</div>
);
}

export default App;

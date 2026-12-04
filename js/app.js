/* PetHouse – app logic: gallery, filters, match quiz, profile dialog, adoption form validation. */
{
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const pad = n => String(n).padStart(2, "0");
  const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parseYmd = s => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

  /* ---------- safe localStorage ---------- */
  const store = {
    get(k, fallback) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : fallback; } catch { return fallback; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage unavailable – ignore */ } }
  };

  /* ---------- pet helpers ---------- */
  const AGE_GROUPS = { baby: "Puppy", young: "Young", adult: "Adult", senior: "Senior" };
  const ageGroup = m => m < 12 ? "baby" : m < 36 ? "young" : m < 84 ? "adult" : "senior";
  const ageLabel = p => ageGroup(p.ageM) === "baby" ? (p.type === "cat" ? "Kitten" : "Puppy") : AGE_GROUPS[ageGroup(p.ageM)];
  const ageText = m => {
    if (m < 12) return `${m} month${m === 1 ? "" : "s"}`;
    const y = Math.floor(m / 12), r = m % 12;
    return r ? `${y} yr ${r} mo` : `${y} year${y === 1 ? "" : "s"}`;
  };
  const daysSince = s => Math.max(0, Math.round((new Date() - parseYmd(s)) / 864e5));
  const SEX = {
    female: '<svg class="sex" viewBox="0 0 24 24" role="img" aria-label="Female"><circle cx="12" cy="9" r="5.5" fill="none" stroke="#e5484d" stroke-width="2.4"/><path d="M12 14.5V22M8.5 18.5h7" stroke="#e5484d" stroke-width="2.4" stroke-linecap="round"/></svg>',
    male: '<svg class="sex" viewBox="0 0 24 24" role="img" aria-label="Male"><circle cx="10" cy="14" r="5.5" fill="none" stroke="#2f7fd8" stroke-width="2.4"/><path d="M14 10l6-6M15 4h5v5" fill="none" stroke="#2f7fd8" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  };
  const HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5 3.6 12.3A5 5 0 0 1 12 5.6a5 5 0 0 1 8.4 6.7z"/></svg>';
  const byId = id => PETS.find(p => p.id === id);

  /* ---------- state ---------- */
  const defaults = { q: "", type: "all", age: "all", gender: "all", size: "all", sort: "new", favOnly: false };
  const state = { ...defaults, ...store.get("ph_filters", {}) };
  if (state.sort === "match") state.sort = "new";
  const favs = new Set(store.get("ph_favs", []));
  let apps = store.get("ph_apps", []);
  let scores = null;

  const grid = $("#grid"), filters = $("#filters");
  const canHover = matchMedia("(hover: hover)").matches && !matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- toast ---------- */
  let toastT;
  const toast = msg => { const t = $("#toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("show"), 2600); };

  /* ---------- stats ---------- */
  const dogs = PETS.filter(p => p.type === "dog").length;
  $("#stats").innerHTML = [
    [dogs, "dogs"], [PETS.length - dogs, "cats"],
    [PETS.filter(p => ageGroup(p.ageM) === "senior").length, "gentle seniors"],
    [PETS.filter(p => ageGroup(p.ageM) === "baby").length, "babies"]
  ].map(([n, l]) => `<li><b>${n}</b>${l}</li>`).join("");
  $("#heroTag").firstChild.textContent = PETS.length;

  /* ---------- filtering + sorting ---------- */
  const matches = p => {
    const q = state.q.trim().toLowerCase();
    return (!q || (p.name + " " + p.breed).toLowerCase().includes(q))
      && (state.type === "all" || p.type === state.type)
      && (state.age === "all" || ageGroup(p.ageM) === state.age)
      && (state.gender === "all" || p.gender === state.gender)
      && (state.size === "all" || p.size === state.size)
      && (!state.favOnly || favs.has(p.id));
  };
  const sorters = {
    new: (a, b) => b.arrived.localeCompare(a.arrived),
    wait: (a, b) => a.arrived.localeCompare(b.arrived),
    young: (a, b) => a.ageM - b.ageM,
    old: (a, b) => b.ageM - a.ageM,
    name: (a, b) => a.name.localeCompare(b.name),
    match: (a, b) => (scores[b.id] - scores[a.id]) || a.name.localeCompare(b.name)
  };

  const cardHTML = (p, i) => `
    <article class="card" data-id="${esc(p.id)}" style="animation-delay:${Math.min(i, 12) * 40}ms">
      <div class="media">
        <img src="assets/img/${esc(p.id)}.jpg" alt="${esc(p.name)}, a ${esc(p.breed)} ${p.type}" width="480" height="600" loading="lazy">
        <span class="tag">${ageLabel(p)}</span>
        <button type="button" class="fav" aria-pressed="${favs.has(p.id)}" aria-label="Save ${esc(p.name)}">${HEART}</button>
        ${scores ? `<span class="score"><b>${scores[p.id]}%</b> match</span>` : ""}
        ${apps.some(a => a.pet === p.id) ? '<span class="pending">Application sent</span>' : (canHover ? '<span class="play-hint"></span>' : "")}
      </div>
      <div class="card-body">
        <h3>${esc(p.name)} ${SEX[p.gender]}</h3>
        <p class="meta">${esc(p.breed)} · ${ageText(p.ageM)} · ${cap(p.size)}</p>
        <ul class="traits">${p.traits.map(t => `<li>${esc(t)}</li>`).join("")}</ul>
        <div class="card-actions">
          <button type="button" class="btn ghost" data-open>Watch &amp; meet</button>
          <button type="button" class="btn" data-adopt>Adopt</button>
        </div>
      </div>
    </article>`;

  function render() {
    const list = PETS.filter(matches).sort(sorters[state.sort]);
    grid.innerHTML = list.map(cardHTML).join("");
    $("#empty").hidden = list.length > 0;
    const filtered = Object.keys(defaults).some(k => k !== "sort" && state[k] !== defaults[k]);
    $("#count").textContent = filtered
      ? `Showing ${list.length} of ${PETS.length} pets`
      : `Showing all ${PETS.length} pets${state.sort === "match" ? ", best matches first" : ""}`;
    $("#reset").hidden = !filtered;
    $("#favCount").textContent = favs.size;
    store.set("ph_filters", state);
  }

  /* sync controls with state (for remembered filters) */
  function syncControls() {
    $("#q").value = state.q;
    $$(`input[name=type]`, filters).forEach(r => r.checked = r.value === state.type);
    $$(`input[name=age]`, filters).forEach(r => r.checked = r.value === state.age);
    $("#gender").value = state.gender; $("#size").value = state.size; $("#sort").value = state.sort;
    $("#favOnly").checked = state.favOnly;
  }

  filters.addEventListener("input", e => {
    const t = e.target;
    if (t.id === "q") state.q = t.value;
    else if (t.name === "type" || t.name === "age") state[t.name] = t.value;
    else if (t.id === "favOnly") state.favOnly = t.checked;
    else if (t.id) state[t.id] = t.value;
    render();
  });
  filters.addEventListener("submit", e => e.preventDefault());
  const resetAll = () => { Object.assign(state, defaults, { sort: scores ? "match" : "new" }); syncControls(); render(); };
  $("#reset").addEventListener("click", resetAll);
  $("#reset2").addEventListener("click", resetAll);

  /* ---------- card interactions ---------- */
  grid.addEventListener("click", e => {
    const card = e.target.closest(".card"); if (!card) return;
    const p = byId(card.dataset.id);
    if (e.target.closest(".fav")) {
      const btn = e.target.closest(".fav");
      favs.has(p.id) ? favs.delete(p.id) : favs.add(p.id);
      btn.setAttribute("aria-pressed", favs.has(p.id));
      store.set("ph_favs", [...favs]);
      $("#favCount").textContent = favs.size;
      toast(favs.has(p.id) ? `${p.name} saved to your favourites` : `${p.name} removed from favourites`);
      if (state.favOnly) render();
    } else if (e.target.closest("[data-adopt]")) choosePet(p.id, true);
    else if (e.target.closest("[data-open]") || e.target.closest("img")) openModal(p);
  });

  /* hover preview: load the clip only when the pointer arrives */
  if (canHover) {
    grid.addEventListener("pointerover", e => {
      const media = e.target.closest(".media"); if (!media || media.contains(e.relatedTarget)) return;
      let v = $("video", media);
      if (!v) {
        const id = media.closest(".card").dataset.id;
        v = Object.assign(document.createElement("video"), { src: `assets/video/${id}.mp4`, muted: true, loop: true, playsInline: true, preload: "auto" });
        v.setAttribute("aria-hidden", "true");
        media.insertBefore(v, media.children[1]);
      }
      media.classList.add("playing");
      v.play().catch(() => {});
    });
    grid.addEventListener("pointerout", e => {
      const media = e.target.closest(".media"); if (!media || media.contains(e.relatedTarget)) return;
      media.classList.remove("playing");
      const v = $("video", media); if (v) v.pause();
    });
  }

  /* ---------- profile dialog ---------- */
  const modal = $("#modal");
  function openModal(p) {
    const yes = (ok, txt) => `<li class="${ok ? "" : "no"}">${ok ? "" : "Not "}${txt}</li>`;
    $("#modalBody").innerHTML = `
      <button type="button" class="m-close" aria-label="Close profile">×</button>
      <div class="m-media">
        <video src="assets/video/${esc(p.id)}.mp4" poster="assets/img/${esc(p.id)}.jpg" controls autoplay muted loop playsinline aria-label="Meet-me clip of ${esc(p.name)}"></video>
      </div>
      <div class="m-info">
        <h2 id="m-name">${esc(p.name)} ${SEX[p.gender]}</h2>
        <p class="meta">${esc(p.breed)} · ${cap(p.type)} · at PetHouse for ${daysSince(p.arrived)} days</p>
        <dl class="facts">
          <div><dt>Age</dt><dd>${ageText(p.ageM)}</dd></div>
          <div><dt>Size</dt><dd>${cap(p.size)}</dd></div>
          <div><dt>Energy</dt><dd>${["Calm", "Moderate", "High"][p.energy - 1]}</dd></div>
        </dl>
        <p>${esc(p.story)}</p>
        <ul class="good">
          ${yes(p.kids, "good with children")}
          ${yes(p.otherPets, "good with other pets")}
          ${yes(p.apartment, "suited to apartments")}
          ${yes(p.vaccinated, "vaccinated")}
          ${yes(p.neutered, p.gender === "female" ? "spayed" : "neutered")}
        </ul>
        <div class="m-actions">
          <button type="button" class="btn big red" data-adopt-m>Adopt ${esc(p.name)}</button>
          <button type="button" class="btn big ghost" data-fav-m aria-pressed="${favs.has(p.id)}">${favs.has(p.id) ? "Saved" : "Save"}</button>
        </div>
      </div>`;
    modal.dataset.id = p.id;
    modal.showModal();
  }
  modal.addEventListener("click", e => {
    if (e.target === modal || e.target.closest(".m-close")) return modal.close();
    const p = byId(modal.dataset.id);
    if (e.target.closest("[data-adopt-m]")) { modal.close(); choosePet(p.id, true); }
    const f = e.target.closest("[data-fav-m]");
    if (f) {
      favs.has(p.id) ? favs.delete(p.id) : favs.add(p.id);
      store.set("ph_favs", [...favs]);
      f.textContent = favs.has(p.id) ? "Saved" : "Save"; f.setAttribute("aria-pressed", favs.has(p.id));
      render();
    }
  });
  modal.addEventListener("close", () => { const v = $("video", modal); if (v) v.pause(); $("#modalBody").innerHTML = ""; });

  /* ---------- match quiz ---------- */
  $("#quiz").addEventListener("submit", e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const need = ["home", "active", "kids", "others"].filter(k => !fd.get(k));
    if (need.length) { $("#quizMsg").textContent = `Answer all four questions (${need.length} left).`; return; }
    const home = fd.get("home"), active = +fd.get("active"), kids = fd.get("kids") === "yes", others = fd.get("others") === "yes";
    scores = {};
    PETS.forEach(p => {
      let s = 100 - Math.abs(p.energy - active) * 18;
      if (home === "flat" && !p.apartment) s -= 35;
      if (home === "flat" && p.size === "large") s -= 8;
      if (kids && !p.kids) s -= 40;
      if (others && !p.otherPets) s -= 30;
      scores[p.id] = Math.max(5, s);
    });
    const opt = $('#sort option[value=match]'); opt.disabled = false;
    Object.assign(state, defaults, { sort: "match" });
    syncControls(); render();
    const top = PETS.filter(p => scores[p.id] >= 90).map(p => p.name);
    $("#quizMsg").textContent = top.length ? `${top.length} great matches: ${top.slice(0, 3).join(", ")}${top.length > 3 ? "…" : ""}` : "Gallery sorted by match.";
    setTimeout(() => $("#pets").scrollIntoView({ behavior: "smooth" }), 500);
  });

  /* ---------- adoption form ---------- */
  const form = $("#adoptForm"), petSel = $("#pet");
  petSel.innerHTML += PETS.map(p => `<option value="${esc(p.id)}">${esc(p.name)} – ${esc(p.breed)}</option>`).join("");

  function showChosen(id) {
    const p = byId(id);
    $("#chosen").innerHTML = p
      ? `<div class="chosen-card"><img src="assets/img/${esc(p.id)}.jpg" alt=""><div><h3>${esc(p.name)}</h3><p>${esc(p.breed)} · ${ageText(p.ageM)}</p><p>${esc(p.traits[0])}</p></div></div>`
      : `<div class="chosen-empty">Pick a pet in the form, or press <b>Adopt</b> on any profile.</div>`;
  }
  function choosePet(id, jump) {
    petSel.value = id; showChosen(id);
    if (touched.has("pet")) validate("pet");
    if (jump) {
      $("#adopt").scrollIntoView({ behavior: "smooth" });
      setTimeout(() => $("#fullName").focus({ preventScroll: true }), 600);
      toast(`Applying for ${byId(id).name}`);
    }
  }
  petSel.addEventListener("change", () => showChosen(petSel.value));

  /* visit date window: tomorrow → +60 days */
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const minD = new Date(today); minD.setDate(minD.getDate() + 1);
  const maxD = new Date(today); maxD.setDate(maxD.getDate() + 60);
  $("#visit").min = ymd(minD); $("#visit").max = ymd(maxD);

  const val = id => (form.elements[id].value || "").trim();
  const rules = {
    pet: () => val("pet") ? "" : "Choose the pet you would like to adopt.",
    fullName: () => {
      const v = val("fullName");
      if (!v) return "Enter your full name.";
      if (v.length < 3) return "Name must be at least 3 characters.";
      if (!/^[\p{L} .'-]+$/u.test(v)) return "Use letters, spaces, dots or hyphens only.";
      return "";
    },
    age: () => {
      const v = val("age");
      if (!v) return "Enter your age.";
      if (!/^\d+$/.test(v)) return "Age must be a whole number.";
      if (+v < 18) return "You must be at least 18 to adopt.";
      if (+v > 100) return "Please enter a valid age.";
      return "";
    },
    email: () => {
      const v = val("email");
      if (!v) return "Enter your email address.";
      return /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(v) ? "" : "Enter a valid email, like name@example.com.";
    },
    phone: () => {
      const v = val("phone").replace(/[\s-]/g, "");
      if (!v) return "Enter your mobile number.";
      return /^(\+91|0)?[6-9]\d{9}$/.test(v) ? "" : "Enter a valid 10-digit mobile number starting with 6–9.";
    },
    city: () => {
      const v = val("city");
      if (!v) return "Enter your city.";
      return /^[\p{L} .-]{2,}$/u.test(v) ? "" : "Enter a valid city name.";
    },
    visit: () => {
      const v = val("visit");
      if (!v) return "Choose a date to visit the shelter.";
      const d = parseYmd(v);
      if (isNaN(d)) return "Enter a valid date.";
      if (d < minD) return "Pick a date from tomorrow onwards.";
      if (d > maxD) return "Pick a date within the next 60 days.";
      if (d.getDay() === 1) return "We are closed on Mondays. Pick another day.";
      return "";
    },
    home: () => form.querySelector("input[name=home]:checked") ? "" : "Select your type of home.",
    reason: () => {
      const n = val("reason").length;
      if (!n) return "Tell us why you want to adopt.";
      return n < 30 ? `Write at least 30 characters (${30 - n} more).` : "";
    },
    agree: () => form.elements.agree.checked ? "" : "Please agree to the home visit and lifelong care."
  };
  const labels = { pet: "Pet", fullName: "Full name", age: "Age", email: "Email", phone: "Mobile number", city: "City", visit: "Visit date", home: "Type of home", reason: "Reason", agree: "Agreement" };
  const touched = new Set();

  function validate(key) {
    const msg = rules[key]();
    $(`#${key}-e`).textContent = msg;
    if (key === "home") {
      $("#homeSet").classList.toggle("invalid", !!msg);
    } else {
      const el = form.elements[key];
      el.setAttribute("aria-invalid", msg ? "true" : "false");
      el.classList.toggle("valid", !msg && el.type !== "checkbox" && el.tagName !== "SELECT");
    }
    return msg;
  }

  form.addEventListener("focusout", e => {
    const k = e.target.name; if (!rules[k] || k === "home" || e.target.type === "checkbox") return;
    if (val(k) || touched.has(k)) { touched.add(k); validate(k); }
  });
  form.addEventListener("input", e => {
    const k = e.target.name;
    if (k === "reason") $("#reasonCount").textContent = e.target.value.length;
    if (k === "home") { touched.add("home"); validate("home"); }
    else if (touched.has(k)) validate(k);
    if (!$("#errSummary").hidden) updateSummary();
  });
  form.addEventListener("change", e => { if (e.target.type === "checkbox" || e.target.tagName === "SELECT") { touched.add(e.target.name); validate(e.target.name); } });

  function updateSummary() {
    const bad = Object.keys(rules).filter(k => rules[k]());
    if (!bad.length) { $("#errSummary").hidden = true; return bad; }
    $("#errN").textContent = `${bad.length} ${bad.length === 1 ? "field" : "fields"}`;
    $("#errList").innerHTML = bad.map(k => `<li><a href="#${k === "home" ? "homeSet" : k}" data-k="${k}">${labels[k]}: ${esc(rules[k]())}</a></li>`).join("");
    return bad;
  }
  $("#errList").addEventListener("click", e => {
    const a = e.target.closest("a"); if (!a) return;
    e.preventDefault();
    const k = a.dataset.k, el = k === "home" ? form.querySelector("input[name=home]") : form.elements[k];
    el.scrollIntoView({ behavior: "smooth", block: "center" }); el.focus({ preventScroll: true });
  });

  form.addEventListener("submit", e => {
    e.preventDefault();
    Object.keys(rules).forEach(k => { touched.add(k); validate(k); });
    const bad = updateSummary();
    if (bad.length) {
      $("#errSummary").hidden = false;
      $("#errSummary").focus();
      return;
    }
    const p = byId(val("pet"));
    const ref = `PH-${String(today.getFullYear()).slice(2)}${pad(today.getMonth() + 1)}-${Math.floor(1000 + Math.random() * 9000)}`;
    const app = { ref, pet: p.id, name: val("fullName"), email: val("email"), phone: val("phone"), city: val("city"), visit: val("visit"), home: form.querySelector("input[name=home]:checked").value, at: new Date().toISOString() };
    apps = [...apps.filter(a => a.pet !== p.id), app];
    store.set("ph_apps", apps);
    const nice = parseYmd(app.visit).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    const s = $("#success");
    s.innerHTML = `
      <div class="big-check"><svg viewBox="0 0 24 24"><path d="m5 12 5 5 9-10"/></svg></div>
      <h3>Thank you, ${esc(app.name.split(" ")[0])}!</h3>
      <p>Your application to adopt <b>${esc(p.name)}</b> is complete. Keep this reference number:</p>
      <div class="ref">${esc(ref)}</div>
      <dl class="summary">
        <dt>Pet</dt><dd>${esc(p.name)} (${esc(p.breed)})</dd>
        <dt>Visit</dt><dd>${esc(nice)}, 10 am – 6 pm</dd>
        <dt>Email</dt><dd>${esc(app.email)}</dd>
        <dt>Mobile</dt><dd>${esc(app.phone)}</dd>
        <dt>Home</dt><dd>${esc(app.home)}, ${esc(app.city)}</dd>
      </dl>
      <p class="note">Demo: saved in this browser only, no email or SMS is sent.</p>
      <button type="button" class="btn big" id="another">Apply for another pet</button>`;
    form.hidden = true; s.hidden = false; s.focus();
    s.scrollIntoView({ behavior: "smooth", block: "center" });
    render();
    $("#another").addEventListener("click", () => {
      form.reset(); touched.clear(); $("#reasonCount").textContent = "0";
      $$("[aria-invalid]", form).forEach(el => el.removeAttribute("aria-invalid"));
      $$(".valid", form).forEach(el => el.classList.remove("valid"));
      $$(".err", form).forEach(el => el.textContent = "");
      $("#homeSet").classList.remove("invalid");
      showChosen(""); s.hidden = true; form.hidden = false; $("#pet").focus();
    });
  });

  /* ---------- go ---------- */
  syncControls();
  render();
}

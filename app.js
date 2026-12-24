/* =========================================================
   AndreaBox® — logica della pagina
   ========================================================= */

// Numero WhatsApp di Andrea (destinatario delle prenotazioni), offuscato in Base64
// per non lasciarlo in chiaro nel sorgente.
// Per rigenerarlo: nella console del browser esegui btoa('39XXXXXXXXXX')
// (prefisso 39 + numero, SENZA "+", spazi o trattini) e incolla qui il risultato.
const WHATSAPP_NUMBER = atob("MzkzNDg4MTgwMjQ3");

// Codice buono valido (unico, condiviso) → intestatari
const VOUCHERS = {
  "ADL-MDLMCG-26": "Marco De Luca e Mariella Calogiuri",
};

// Parole che attivano la nota ironica sui ristoranti stellati
const FANCY_KEYWORDS = [
  "michelin",
  "stellat",
  "stella",
  "cannavacciuolo",
  "bottura",
  "cracco",
  "osteria francescana",
  "villa crespi",
];

// Orari predefiniti per tipo di esperienza
const DEFAULT_TIMES = { Pranzo: "13:00", Cena: "20:30" };

// Messaggio di errore per la prenotazione senza Andrea al tavolo
const GUESTS_MESSAGE =
  "La prenotazione deve essere di almeno 3 persone: Andrea va incluso al tavolo, altrimenti chi paga il conto? (Max 4 persone)";

// Messaggio precompilato per il Servizio Clienti.
// Solo simboli Unicode "sicuri" (niente emoji a 4 byte): su WhatsApp Web/Windows
// alcune emoji passate via URL diventano rombi con il punto interrogativo.
const SUPPORT_MESSAGE = "Ciao Andrea! Ho una domanda sul mio AndreaBox ★";

// Link WhatsApp precompilato (api.whatsapp.com gestisce meglio i caratteri speciali di wa.me)
const whatsappUrl = (text) =>
  `https://api.whatsapp.com/send?phone=${WHATSAPP_NUMBER}&text=${encodeURIComponent(text)}`;

document.addEventListener("DOMContentLoaded", () => {
  /* ---------- Menu mobile: chiusura automatica ---------- */

  const mobileMenu = document.getElementById("mobile-menu");
  if (mobileMenu) {
    mobileMenu.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => mobileMenu.removeAttribute("open"));
    });
    // Chiudi anche cliccando fuori o premendo Esc
    document.addEventListener("click", (e) => {
      if (mobileMenu.open && !mobileMenu.contains(e.target)) {
        mobileMenu.removeAttribute("open");
      }
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && mobileMenu.open) {
        mobileMenu.removeAttribute("open");
        mobileMenu.querySelector("summary")?.focus();
      }
    });
  }

  /* ---------- Link "Scrivi ad Andrea" (sezione Contatti) ---------- */

  const supportLink = document.getElementById("support-whatsapp");
  if (supportLink) supportLink.href = whatsappUrl(SUPPORT_MESSAGE);

  /* ---------- Modulo di riscatto ---------- */

  const form = document.getElementById("redeem-form");
  if (!form) return;

  const els = {
    voucher: document.getElementById("voucher-code"),
    verifyBtn: document.getElementById("voucher-verify"),
    voucherStatus: document.getElementById("voucher-status"),
    name: document.getElementById("guest-name"),
    restaurant: document.getElementById("restaurant"),
    restaurantNote: document.getElementById("restaurant-note"),
    guests: document.getElementById("guests"),
    guestsNote: document.getElementById("guests-note"),
    date: document.getElementById("date"),
    time: document.getElementById("time"),
    notes: document.getElementById("notes"),
    noSneakPay: document.getElementById("no-sneak-pay"),
    confirm: document.getElementById("booking-confirm"),
    fallback: document.getElementById("whatsapp-fallback"),
  };

  let verifiedHolder = null; // intestatari del buono verificato | null
  let autoFilledName = null; // nome inserito automaticamente dal codice
  let timeTouched = false; // l'utente ha modificato l'orario a mano?
  let guestsTouched = false; // l'utente ha cambiato il numero di persone?

  /* ---------- Utilità ---------- */

  const normalizeCode = (value) => value.toUpperCase().replace(/\s+/g, "");

  const normalizeText = (value) =>
    value
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");

  // Data di oggi in formato YYYY-MM-DD, nel fuso orario locale
  const todayISO = () => {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  };

  // "2026-12-27" → "domenica 27 dicembre 2026"
  const formatDateIT = (iso) => {
    const [y, m, d] = iso.split("-").map(Number);
    return new Date(y, m - 1, d).toLocaleDateString("it-IT", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  };

  const selectedMeal = () =>
    form.querySelector('input[name="meal"]:checked')?.value || "Cena";

  const selectedGuestsLabel = () =>
    els.guests.selectedOptions[0]?.textContent.trim() || els.guests.value;

  /* ---------- Codice buono ---------- */

  const renderVoucherStatus = (type, html) => {
    const styles = {
      ok: "border-emerald-200 bg-emerald-50 text-emerald-900",
      warn: "border-amber-200 bg-amber-50 text-amber-900",
    };
    els.voucherStatus.innerHTML = `
      <div class="flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-sm ${styles[type]}">
        ${html}
      </div>`;
  };

  const verifyVoucher = () => {
    const code = normalizeCode(els.voucher.value);
    els.voucher.value = code;

    if (!code) {
      verifiedHolder = null;
      els.voucherStatus.innerHTML = "";
      return;
    }

    const holder = VOUCHERS[code];
    if (holder) {
      verifiedHolder = holder;
      renderVoucherStatus(
        "ok",
        `<span aria-hidden="true" class="font-bold">✓</span>
         <span><strong>Buono ufficiale verificato</strong> — Cointestato a: <strong>${holder}</strong></span>`,
      );
      // Precompila il nome se vuoto o se era stato inserito automaticamente
      const currentName = els.name.value.trim();
      if (!currentName || currentName === autoFilledName) {
        els.name.value = holder;
        autoFilledName = holder;
        clearError(els.name);
      }
    } else {
      verifiedHolder = null;
      renderVoucherStatus(
        "warn",
        `<span aria-hidden="true">ℹ︎</span>
         <span>Codice non riconosciuto, ma nessun problema: puoi procedere comunque inserendo il tuo nome qui sotto.</span>`,
      );
    }
  };

  els.verifyBtn.addEventListener("click", verifyVoucher);
  els.voucher.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault(); // non inviare il form
      verifyVoucher();
    }
  });
  els.voucher.addEventListener("input", () => {
    // Se il codice cambia dopo una verifica, azzera lo stato
    if (verifiedHolder || els.voucherStatus.innerHTML) {
      verifiedHolder = null;
      els.voucherStatus.innerHTML = "";
    }
  });

  /* ---------- Easter egg ristoranti stellati ---------- */

  els.restaurant.addEventListener("input", () => {
    const text = normalizeText(els.restaurant.value);
    const isFancy = FANCY_KEYWORDS.some((k) => text.includes(k));
    if (isFancy) {
      els.restaurantNote.textContent =
        "⭐ Abbiamo notato una certa ambizione stellare. Ricordiamo con affetto che i ristoranti stellati Michelin sono esclusi dal cofanetto… ma Andrea leggerà comunque la richiesta (e deglutirà rumorosamente).";
      els.restaurantNote.classList.remove("hidden");
    } else {
      els.restaurantNote.classList.add("hidden");
      els.restaurantNote.textContent = "";
    }
    clearError(els.restaurant);
  });

  /* ---------- Numero di persone (gag: Andrea va incluso) ---------- */

  const guestsTooFew = () => Number(els.guests.value) < 3;

  els.guests.addEventListener("change", () => {
    clearError(els.guests);
    const showNote = guestsTouched && guestsTooFew();
    guestsTouched = true;
    els.guestsNote.textContent = showNote ? GUESTS_MESSAGE : "";
    els.guestsNote.classList.toggle("hidden", !showNote);
  });

  /* ---------- Data e orario ---------- */

  els.date.min = todayISO();

  els.time.addEventListener("input", () => {
    timeTouched = true;
    clearError(els.time);
  });

  form.querySelectorAll('input[name="meal"]').forEach((radio) => {
    radio.addEventListener("change", () => {
      if (!timeTouched) els.time.value = DEFAULT_TIMES[selectedMeal()];
    });
  });

  /* ---------- Validazione ---------- */

  function setError(input, message) {
    const errorEl = document.getElementById(`${input.id}-error`);
    input.setAttribute("aria-invalid", "true");
    if (errorEl) {
      errorEl.textContent = message;
      errorEl.classList.remove("hidden");
    }
  }

  function clearError(input) {
    const errorEl = document.getElementById(`${input.id}-error`);
    input.removeAttribute("aria-invalid");
    if (errorEl) {
      errorEl.textContent = "";
      errorEl.classList.add("hidden");
    }
  }

  els.name.addEventListener("input", () => clearError(els.name));
  els.date.addEventListener("input", () => clearError(els.date));
  els.noSneakPay.addEventListener("change", () => clearError(els.noSneakPay));

  const validate = () => {
    const errors = [];

    if (!els.name.value.trim()) {
      errors.push([els.name, "Ci serve sapere a chi intestare il tavolo."]);
    }
    if (!els.restaurant.value.trim()) {
      errors.push([
        els.restaurant,
        "Indicate il ristorante scelto (anche solo il nome).",
      ]);
    }
    if (!els.guests.value || guestsTooFew()) {
      errors.push([els.guests, GUESTS_MESSAGE]);
    }
    if (!els.date.value) {
      errors.push([els.date, "Scegliete una data."]);
    } else if (els.date.value < els.date.min) {
      errors.push([
        els.date,
        "La macchina del tempo non è inclusa: scegliete una data da oggi in poi.",
      ]);
    }
    if (!els.time.value) {
      errors.push([els.time, "Indicate un orario indicativo."]);
    }
    if (!els.noSneakPay.checked) {
      errors.push([
        els.noSneakPay,
        "La clausola anti-pagamento è obbligatoria. Non si tratta.",
      ]);
    }

    [
      els.name,
      els.restaurant,
      els.guests,
      els.date,
      els.time,
      els.noSneakPay,
    ].forEach(clearError);
    // Evita di mostrare due volte lo stesso avviso sul numero di persone
    els.guestsNote.classList.add("hidden");
    errors.forEach(([input, msg]) => setError(input, msg));

    if (errors.length) errors[0][0].focus();
    return errors.length === 0;
  };

  /* ---------- Messaggio WhatsApp ---------- */

  // Solo simboli Unicode sicuri (★ • ✓ —): niente emoji a 4 byte.
  const buildMessage = () => {
    const meal = selectedMeal();
    const code = normalizeCode(els.voucher.value);
    const notes = els.notes.value.trim();

    let voucherLine;
    if (verifiedHolder)
      voucherLine = `${code} ✓ verificato (cointestato a ${verifiedHolder})`;
    else if (code) voucherLine = `${code} (non verificato)`;
    else voucherLine = "nessun codice inserito";

    const lines = [
      "★ *Nuova prenotazione AndreaBox®* ★",
      "_Edizione Limitata — Natale 2026_",
      "",
      `• *Nome:* ${els.name.value.trim()}`,
      `• *Buono:* ${voucherLine}`,
      "",
      `• *Ristorante:* ${els.restaurant.value.trim()}`,
      `• *Persone:* ${selectedGuestsLabel()}`,
      `• *Esperienza:* ${meal}`,
      `• *Data:* ${formatDateIT(els.date.value)}`,
      `• *Orario:* ${els.time.value}`,
    ];
    if (notes) lines.push("", `• *Note:* ${notes}`);
    lines.push(
      "",
      "✓ Dichiaro solennemente di NON tentare di pagare alla cassa di nascosto.",
      "",
      "Grazie Andrea! ★",
    );
    return lines.join("\n");
  };

  /* ---------- Invio ---------- */

  form.addEventListener("submit", (e) => {
    e.preventDefault();

    // Auto-verifica: se il codice è stato digitato ma non verificato, verificalo ora
    if (normalizeCode(els.voucher.value) && !verifiedHolder) verifyVoucher();

    if (!validate()) return;

    const url = whatsappUrl(buildMessage());

    els.fallback.href = url;
    els.confirm.classList.remove("hidden");

    window.open(url, "_blank", "noopener");
    els.confirm.focus({ preventScroll: true });
    els.confirm.scrollIntoView({ behavior: "smooth", block: "center" });
  });

  /* ---------- Parametro URL ?code=... ---------- */

  const codeFromUrl = new URLSearchParams(window.location.search).get("code");
  if (codeFromUrl) {
    els.voucher.value = codeFromUrl;
    verifyVoucher();
  }
});

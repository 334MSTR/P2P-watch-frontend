// UI helpers — called by backend integration layer

const liveDot = document.getElementById("liveDot");
const buyPriceEl = document.getElementById("buyPrice");
const sellPriceEl = document.getElementById("sellPrice");
const buyMetaEl = document.getElementById("buyMeta");
const sellMetaEl = document.getElementById("sellMeta");
const statusBar = document.getElementById("statusBar");
const logList = document.getElementById("logList");
const logEmpty = document.getElementById("logEmpty");
const alertBanner = document.getElementById("alertBanner");
const buyAlertInput = document.getElementById("buyAlertInput");
const sellAlertInput = document.getElementById("sellAlertInput");
const buyAlertToggle = document.getElementById("buyAlertToggle");
const sellAlertToggle = document.getElementById("sellAlertToggle");

let buyAlertEnabled = false;
let sellAlertEnabled = false;

// Set connection status dot
function setLive(isLive) {
  if (!liveDot) {
    console.warn("liveDot element missing");
    return;
  }

  liveDot.classList.toggle("live", isLive);
}

// Update status bar
function setStatus(html) {
  statusBar.innerHTML = html;
}

// Update a price card
// side: 'buy' | 'sell', price: number, lastPrice: number|null
function updatePrice(side, price, lastPrice) {
  const el = side === "buy" ? buyPriceEl : sellPriceEl;
  const metaEl = side === "buy" ? buyMetaEl : sellMetaEl;

  // rebuild inner content preserving .currency span
  el.innerHTML = "";
  el.appendChild(document.createTextNode(fmt(price)));
  const cur = document.createElement("span");
  cur.className = "currency";
  cur.textContent = " KES";
  el.appendChild(cur);

  // flash + delta
  if (lastPrice !== null && lastPrice !== undefined) {
    if (price < lastPrice) {
      flash(el, "down");
      metaEl.textContent = `▼ ${fmt(lastPrice - price)} from last`;
    } else if (price > lastPrice) {
      flash(el, "up");
      metaEl.textContent = `▲ ${fmt(price - lastPrice)} from last`;
    } else {
      metaEl.textContent = side === "buy" ? "lowest ask" : "highest bid";
    }
  } else {
    metaEl.textContent = side === "buy" ? "lowest ask" : "highest bid";
  }
}

// Show an alert banner + play beep sound
function triggerAlert(message) {
  // Banner
  alertBanner.textContent = message;
  alertBanner.classList.add("show");
  setTimeout(() => alertBanner.classList.remove("show"), 5000);

  // Beep (triple)
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    [0, 150, 300].forEach((delay) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.frequency.value = 880;
      osc.type = "sine";
      gain.gain.setValueAtTime(0.3, ctx.currentTime + delay / 1000);
      gain.gain.exponentialRampToValueAtTime(
        0.001,
        ctx.currentTime + delay / 1000 + 0.25,
      );
      osc.start(ctx.currentTime + delay / 1000);
      osc.stop(ctx.currentTime + delay / 1000 + 0.3);
    });
  } catch (e) {}

  log(message, true);
}

// Append a line to the activity log
function log(msg, isAlert = false) {
  logEmpty.style.display = "none";
  const item = document.createElement("div");
  item.className = "log-item";
  const time = document.createElement("span");
  time.className = "log-time";
  time.textContent = new Date().toLocaleTimeString();
  const text = document.createElement("span");
  text.className = isAlert ? "log-msg alert-msg" : "log-msg";
  text.textContent = msg;
  item.appendChild(time);
  item.appendChild(text);
  logList.insertBefore(item, logList.firstChild);
  while (logList.children.length > 51) logList.removeChild(logList.lastChild);
}

// Alert toggle buttons

async function updateAlert(type, enabled, value) {
  await fetch(`${API_URL}/alerts`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      type,
      enabled,
      threshold: Number(value),
    }),
  });
}

//buy button
buyAlertToggle.addEventListener("click", async () => {
  buyAlertEnabled = !buyAlertEnabled;

  buyAlertToggle.classList.toggle("active-buy", buyAlertEnabled);

  buyAlertToggle.textContent = buyAlertEnabled ? "🔕" : "🔔";

  log(
    buyAlertEnabled
      ? `Buy alert armed — below KES ${buyAlertInput.value || "?"}`
      : "Buy alert disarmed",
  );

  await updateAlert("buy", buyAlertEnabled, buyAlertInput.value);
});

async function updateAlert(type, enabled, threshold) {
  try {
    const response = await fetch(`${API_URL}/alerts`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        type,
        enabled,
        threshold,
      }),
    });

    const data = await response.json();

    console.log("Alert saved:", data);
  } catch (error) {
    console.error("Alert update failed:", error);

    log("Failed to save alert");
  }
}

//sell button

sellAlertToggle.addEventListener("click", async () => {
  sellAlertEnabled = !sellAlertEnabled;

  sellAlertToggle.classList.toggle("active-sell", sellAlertEnabled);

  sellAlertToggle.textContent = sellAlertEnabled ? "🔕" : "🔔";

  log(
    sellAlertEnabled
      ? `Sell alert armed — below KES ${sellAlertInput.value || "?"}`
      : "Sell alert disarmed",
  );

  await updateAlert("sell", sellAlertEnabled, sellAlertInput.value);
});

async function updateAlert(type, enabled, threshold) {
  try {
    const response = await fetch(`${API_URL}/alerts`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        type,
        enabled,
        threshold,
      }),
    });

    const data = await response.json();

    console.log("Alert saved:", data);
  } catch (error) {
    console.error("Alert update failed:", error);

    log("Failed to save alert");
  }
}

// Log clear

document.getElementById("clearLog").addEventListener("click", () => {
  logList.innerHTML = "";
  logList.appendChild(logEmpty);
  logEmpty.style.display = "";
});

// Helpers

function fmt(n) {
  if (n === null || n === undefined || isNaN(n)) return "—";
  return parseFloat(n).toLocaleString("en-KE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function flash(el, dir) {
  el.classList.remove("up", "down");
  requestAnimationFrame(() => {
    el.classList.add(dir);
    setTimeout(() => el.classList.remove(dir), 1200);
  });
}

//BYBIT API CONNECTION

// Worker connection

const API_URL = "https://worker.richyodongo82.workers.dev";

async function fetchPrices() {
  try {
    const response = await fetch(API_URL);

    const data = await response.json();

    setLive(true);

    if (data.buy !== null) {
      updatePrice("buy", data.buy, null);
    }

    if (data.sell !== null) {
      updatePrice("sell", data.sell, null);
    }

    setStatus(
      `<span class="ok">✓</span> Connected · Updated ${new Date().toLocaleTimeString()}`,
    );

    log("Worker connection successful");
  } catch (error) {
    setLive(false);

    setStatus(`<span class="err">✕</span> Backend unavailable`);

    log("Connection failed: " + error.message);
  }
}

// first load
fetchPrices();

// refresh every 30 seconds
setInterval(fetchPrices, 30000);

// Load saved settings from Worker

async function loadAlertSettings() {
  try {
    const response = await fetch(`${API_URL}/settings`);

    const settings = await response.json();

    if (settings.buy) {
      buyAlertInput.value = settings.buy;
    }

    if (settings.sell) {
      sellAlertInput.value = settings.sell;
    }
  } catch (error) {
    console.error("Could not load settings:", error);
  }
}

// Save settings to Worker

async function saveAlertSettings() {
  try {
    await fetch(`${API_URL}/settings`, {
      method: "POST",

      headers: {
        "Content-Type": "application/json",
      },

      body: JSON.stringify({
        buy: buyAlertInput.value,
        sell: sellAlertInput.value,
      }),
    });

    console.log("Alert settings saved");
  } catch (error) {
    console.error("Could not save settings:", error);
  }
}

// Save when bell buttons are clicked

buyAlertToggle.addEventListener("click", saveAlertSettings);

sellAlertToggle.addEventListener("click", saveAlertSettings);

// Load on page start

loadAlertSettings();

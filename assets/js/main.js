const $ = (selector, context = document) => context.querySelector(selector);
const $$ = (selector, context = document) =>
  [...context.querySelectorAll(selector)];

const page = document.body.dataset.page;
const finePointer = window.matchMedia("(pointer: fine)");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const EFFECTS_KEY = "jdii-effects";

$("#year").textContent = new Date().getFullYear();

$$("[data-nav]").forEach((link) => {
  if (link.dataset.nav === page) {
    link.classList.add("active");
    link.setAttribute("aria-current", "page");
  }
});

/* Effects preference and performance-limited visual effects */

let savedEffectPreference = null;

try {
  savedEffectPreference = localStorage.getItem(EFFECTS_KEY);
} catch {
  // Storage may be unavailable.
}

let effectsOn =
  savedEffectPreference === null
    ? !reducedMotion.matches
    : savedEffectPreference === "on";

const effectsToggle = $(".effects-toggle");
const bubbleLayer = $("#bubble-layer");
const canvas = $("#fx-canvas");
const context = canvas.getContext("2d", {
  alpha: true,
  desynchronized: true
});

const cursor = document.createElement("div");
cursor.id = "cursor";
cursor.setAttribute("aria-hidden", "true");
document.body.append(cursor);

const state = {
  raf: 0,
  timer: 0,
  lastFrame: 0,
  lastTrail: 0,
  lastHover: 0,
  x: innerWidth / 2,
  y: innerHeight / 2,
  hue: 0,
  trail: [],
  sparkles: [],
  ripples: []
};

const MAX_TRAIL = 12;
const MAX_SPARKLES = 42;
const MAX_RIPPLES = 3;
const FRAME_INTERVAL = 1000 / 30;

cursor.style.transform =
  `translate3d(${state.x}px, ${state.y}px, 0)`;

function resizeCanvas() {
  // Limiting resolution substantially reduces canvas fill cost.
  const ratio = Math.min(devicePixelRatio || 1, 1.25);
  const width = Math.round(innerWidth * ratio);
  const height = Math.round(innerHeight * ratio);

  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
  }
}

function scheduleEffects() {
  if (
    state.raf ||
    state.timer ||
    !effectsOn ||
    !finePointer.matches ||
    document.hidden
  ) {
    return;
  }

  state.raf = requestAnimationFrame(drawEffects);
}

function stopEffects() {
  cancelAnimationFrame(state.raf);
  clearTimeout(state.timer);

  state.raf = 0;
  state.timer = 0;
  state.lastFrame = 0;
  state.trail.length = 0;
  state.sparkles.length = 0;
  state.ripples.length = 0;

  context.clearRect(0, 0, innerWidth, innerHeight);
}

function addSparkles(x, y, count = 1, strength = 1) {
  if (!effectsOn) return;

  const available = Math.max(
    0,
    MAX_SPARKLES - state.sparkles.length
  );

  const amount = Math.min(count, available);

  for (let index = 0; index < amount; index += 1) {
    state.sparkles.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 2.5 * strength,
      vy: (Math.random() - 0.5) * 2.5 * strength,
      size: 1 + Math.random() * 2.5,
      life: 1,
      hue: Math.random() * 360
    });
  }

  scheduleEffects();
}

function drawEffects(now) {
  state.raf = 0;

  if (!effectsOn || document.hidden) {
    stopEffects();
    return;
  }

  // Cap canvas work at approximately 30 FPS.
  const remaining = FRAME_INTERVAL - (now - state.lastFrame);

  if (remaining > 2) {
    state.timer = setTimeout(() => {
      state.timer = 0;
      scheduleEffects();
    }, remaining);
    return;
  }

  const elapsed = state.lastFrame
    ? now - state.lastFrame
    : 1000 / 60;

  const step = Math.min(elapsed / (1000 / 60), 2);
  state.lastFrame = now;
  state.hue = (state.hue + 4 * step) % 360;

  context.clearRect(0, 0, innerWidth, innerHeight);
  context.globalCompositeOperation = "lighter";

  for (let index = state.trail.length - 1; index >= 0; index -= 1) {
    const point = state.trail[index];
    point.life -= 0.075 * step;

    if (point.life <= 0) {
      state.trail.splice(index, 1);
      continue;
    }

    context.beginPath();
    context.fillStyle =
      `hsla(${point.hue}, 100%, 70%, ${point.life * 0.3})`;
    context.arc(
      point.x,
      point.y,
      Math.max(0.1, index * 0.45 * point.life),
      0,
      Math.PI * 2
    );
    context.fill();
  }

  for (let index = state.sparkles.length - 1; index >= 0; index -= 1) {
    const particle = state.sparkles[index];

    particle.x += particle.vx * step;
    particle.y += particle.vy * step;
    particle.vx *= 0.96;
    particle.vy *= 0.96;
    particle.life -= 0.045 * step;

    if (particle.life <= 0) {
      state.sparkles.splice(index, 1);
      continue;
    }

    context.beginPath();
    context.fillStyle =
      `hsla(${particle.hue}, 100%, 75%, ${particle.life})`;
    context.arc(
      particle.x,
      particle.y,
      Math.max(0.1, particle.size * particle.life),
      0,
      Math.PI * 2
    );
    context.fill();
  }

  for (let index = state.ripples.length - 1; index >= 0; index -= 1) {
    const ripple = state.ripples[index];

    ripple.radius += 3.5 * step;
    ripple.life -= 0.045 * step;

    if (ripple.life <= 0) {
      state.ripples.splice(index, 1);
      continue;
    }

    context.beginPath();
    context.strokeStyle =
      `hsla(${ripple.hue}, 100%, 72%, ${ripple.life})`;
    context.lineWidth = 2.5 * ripple.life;
    context.arc(
      ripple.x,
      ripple.y,
      ripple.radius,
      0,
      Math.PI * 2
    );
    context.stroke();
  }

  context.globalCompositeOperation = "source-over";

  // Once everything has faded, stop requesting frames entirely.
  if (
    state.trail.length ||
    state.sparkles.length ||
    state.ripples.length
  ) {
    scheduleEffects();
  } else {
    state.lastFrame = 0;
    context.clearRect(0, 0, innerWidth, innerHeight);
  }
}

document.addEventListener("pointermove", (event) => {
  if (event.pointerType === "touch" || !finePointer.matches) return;

  state.x = event.clientX;
  state.y = event.clientY;

  cursor.style.opacity = "1";
  cursor.style.transform =
    `translate3d(${state.x}px, ${state.y}px, 0)`;

  const hovered = event.target.closest?.(
    "a, button, select, summary"
  );

  document.body.classList.toggle(
    "cursor-hover",
    Boolean(hovered)
  );

  if (!effectsOn) return;

  const now = performance.now();
  const previous = state.trail.at(-1);
  const distance = previous
    ? Math.hypot(state.x - previous.x, state.y - previous.y)
    : Infinity;

  if (distance > 12 && now - state.lastTrail > 28) {
    state.trail.push({
      x: state.x,
      y: state.y,
      life: 1,
      hue: state.hue
    });

    if (state.trail.length > MAX_TRAIL) {
      state.trail.shift();
    }

    if (Math.random() > 0.65) {
      addSparkles(state.x, state.y, 1, 0.35);
    }

    state.lastTrail = now;
    scheduleEffects();
  }
}, { passive: true });

document.addEventListener("pointerover", (event) => {
  if (!effectsOn || !finePointer.matches) return;

  const target = event.target.closest?.(
    "a, button, select, summary"
  );

  const now = performance.now();

  if (
    target &&
    !target.contains(event.relatedTarget) &&
    now - state.lastHover > 120
  ) {
    addSparkles(state.x, state.y, 3, 0.6);
    state.lastHover = now;
  }
}, { passive: true });

document.addEventListener("pointerdown", (event) => {
  if (!effectsOn || !finePointer.matches) return;

  state.ripples.push({
    x: event.clientX,
    y: event.clientY,
    radius: 4,
    life: 1,
    hue: state.hue
  });

  if (state.ripples.length > MAX_RIPPLES) {
    state.ripples.shift();
  }

  addSparkles(event.clientX, event.clientY, 8, 1.1);
  scheduleEffects();
}, { passive: true });

document.documentElement.addEventListener("mouseleave", () => {
  cursor.style.opacity = "0";
});

let resizeTimer;

window.addEventListener("resize", () => {
  clearTimeout(resizeTimer);

  resizeTimer = setTimeout(() => {
    if (effectsOn) resizeCanvas();
  }, 150);
}, { passive: true });

document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    stopEffects();
  } else if (effectsOn) {
    resizeCanvas();
  }
});

/* Bubbles */

function bubbleTarget() {
  return innerWidth < 600 ? 4 : 7;
}

function createBubble(initial = false) {
  const bubble = document.createElement("button");
  const size = 22 + Math.random() * 54;
  const duration = 18 + Math.random() * 16;

  bubble.type = "button";
  bubble.tabIndex = -1;
  bubble.className = "bubble";
  bubble.setAttribute("aria-hidden", "true");

  bubble.style.setProperty("--size", `${size}px`);
  bubble.style.setProperty("--x", `${2 + Math.random() * 94}%`);
  bubble.style.setProperty(
    "--hue",
    Math.floor(Math.random() * 360)
  );
  bubble.style.setProperty("--duration", `${duration}s`);
  bubble.style.setProperty(
    "--delay",
    `${initial ? -Math.random() * duration : 0}s`
  );
  bubble.style.setProperty(
    "--drift",
    `${-70 + Math.random() * 140}px`
  );

  bubble.addEventListener(
    "click",
    () => popBubble(bubble),
    { once: true }
  );

  bubbleLayer.append(bubble);
}

function fillBubbles() {
  if (!effectsOn || reducedMotion.matches) {
    bubbleLayer.replaceChildren();
    return;
  }

  while (bubbleLayer.children.length < bubbleTarget()) {
    createBubble(true);
  }
}

function playPopSound() {
  const AudioContext =
    window.AudioContext || window.webkitAudioContext;

  if (!AudioContext) return;

  audioContext ||= new AudioContext();

  if (audioContext.state === "suspended") {
    audioContext.resume();
  }

  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  const now = audioContext.currentTime;

  oscillator.type = "sine";
  oscillator.frequency.setValueAtTime(
    450 + Math.random() * 220,
    now
  );
  oscillator.frequency.exponentialRampToValueAtTime(80, now + 0.12);

  gain.gain.setValueAtTime(0.07, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);

  oscillator.connect(gain);
  gain.connect(audioContext.destination);

  oscillator.start(now);
  oscillator.stop(now + 0.14);
}

function popBubble(bubble) {
  if (!effectsOn) return;

  const bounds = bubble.getBoundingClientRect();
  const visual = document.createElement("span");

  visual.className = "pop-visual";
  visual.style.left = `${bounds.left + bounds.width / 2}px`;
  visual.style.top = `${bounds.top + bounds.height / 2}px`;
  visual.style.setProperty(
    "--hue",
    bubble.style.getPropertyValue("--hue")
  );

  for (let index = 0; index < 5; index += 1) {
    const particle = document.createElement("i");
    const angle = (Math.PI * 2 * index) / 5;
    const distance = 25 + Math.random() * 20;

    particle.style.setProperty(
      "--dx",
      `${Math.cos(angle) * distance}px`
    );
    particle.style.setProperty(
      "--dy",
      `${Math.sin(angle) * distance}px`
    );

    visual.append(particle);
  }

  document.body.append(visual);
  playPopSound();
  bubble.remove();

  setTimeout(() => visual.remove(), 600);
  setTimeout(() => {
    if (
      effectsOn &&
      !reducedMotion.matches &&
      bubbleLayer.children.length < bubbleTarget()
    ) {
      createBubble();
    }
  }, 650);
}

let audioContext;

function updateEffects() {
  document.body.classList.toggle("effects-off", !effectsOn);
  document.body.classList.toggle(
    "custom-cursor",
    effectsOn && finePointer.matches
  );

  if (effectsToggle) {
    effectsToggle.textContent =
      `Effects: ${effectsOn ? "On" : "Off"}`;
    effectsToggle.setAttribute("aria-pressed", String(effectsOn));
  }

  if (effectsOn && finePointer.matches) {
    resizeCanvas();
  } else {
    stopEffects();
    cursor.style.opacity = "0";
    document.body.classList.remove("cursor-hover");
  }

  if (effectsOn) {
    fillBubbles();
  } else {
    bubbleLayer.replaceChildren();
  }
}

effectsToggle?.addEventListener("click", () => {
  effectsOn = !effectsOn;

  try {
    localStorage.setItem(EFFECTS_KEY, effectsOn ? "on" : "off");
  } catch {
    // Ignore storage errors.
  }

  updateEffects();
});

reducedMotion.addEventListener?.("change", (event) => {
  if (event.matches) {
    effectsOn = false;
    updateEffects();
  }
});

finePointer.addEventListener?.("change", updateEffects);

/* JSON directories */

function formatDate(date) {
  const parsed = new Date(`${date}T00:00:00Z`);

  if (Number.isNaN(parsed.getTime())) return date;

  return new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeZone: "UTC"
  }).format(parsed);
}

async function initDirectory(type) {
  const grid = $("#directory-grid");
  const filter = $("#tag-filter");
  const count = $("#result-count");

  try {
    const response = await fetch(`data/${type}.json`);

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const items = await response.json();

    if (!Array.isArray(items)) {
      throw new Error("Directory data must be an array.");
    }

    items.sort(
      (a, b) => new Date(b.releaseDate) - new Date(a.releaseDate)
    );

    const tags = [...new Set(items.flatMap((item) => item.tags || []))].sort();

    tags.forEach((tag) => {
      const option = document.createElement("option");
      option.value = tag;
      option.textContent = tag;
      filter.append(option);
    });

    filter.disabled = false;

    function render() {
      const selected = filter.value;
      const visible =
        selected === "all"
          ? items
          : items.filter((item) => item.tags?.includes(selected));

      grid.replaceChildren();
      count.textContent = `${visible.length} ${
        visible.length === 1 ? "entry" : "entries"
      }`;

      if (!visible.length) {
        const empty = document.createElement("p");
        empty.className = "empty-state rainbow-panel";
        empty.textContent = "No entries match this tag.";
        grid.append(empty);
        return;
      }

      visible.forEach((item) => {
        const card = document.createElement("article");
        const image = document.createElement("img");
        const body = document.createElement("div");
        const title = document.createElement("h2");
        const date = document.createElement("time");
        const tagList = document.createElement("div");

        card.className = "directory-card rainbow-panel";
        image.className = "card-media";
        image.src = item.image || "assets/images/placeholder.svg";
        image.alt = "";
        image.loading = "lazy";
        image.addEventListener(
          "error",
          () => {
            image.src = "assets/images/placeholder.svg";
          },
          { once: true }
        );

        body.className = "card-body";
        title.textContent = item.title;
        date.className = "card-date";
        date.dateTime = item.releaseDate;
        date.textContent = formatDate(item.releaseDate);
        tagList.className = "tag-list";

        (item.tags || []).forEach((tag) => {
          const tagElement = document.createElement("span");
          tagElement.className = "tag";
          tagElement.textContent = tag;
          tagList.append(tagElement);
        });

        body.append(title, date, tagList);

        if (item.externalLink) {
          const link = document.createElement("a");
          link.className = "button";
          link.href = item.externalLink;
          link.target = "_blank";
          link.rel = "noopener noreferrer";
          link.textContent = "Visit external link ↗";
          body.append(link);
        } else {
          const pending = document.createElement("span");
          pending.className = "muted";
          pending.textContent = "External link coming soon";
          body.append(pending);
        }

        card.append(image, body);
        grid.append(card);
      });
    }

    filter.addEventListener("change", render);
    render();
  } catch (error) {
    grid.innerHTML = `
      <div class="empty-state rainbow-panel">
        <h2>Directory could not be loaded</h2>
        <p>Serve this site through GitHub Pages or a local web server rather than opening the HTML file directly.</p>
      </div>
    `;
    count.textContent = "Unavailable";
    console.error(error);
  }
}

async function initAccounts() {
  const grid = $("#accounts-grid");

  try {
    const response = await fetch("data/accounts.json");

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const accounts = await response.json();

accounts.forEach((account) => {
  const link = document.createElement("a");
  const icon = document.createElement(
    account.icon ? "img" : "span"
  );
  const text = document.createElement("span");
  const platform = document.createElement("strong");
  const prompt = document.createElement("small");

  link.className = "account-card rainbow-panel";
  link.href = account.link;
  link.target = "_blank";
  link.rel = "noopener noreferrer";

  icon.className = "account-icon";

  if (account.icon) {
    icon.src = account.icon;
    icon.alt = "";
    icon.width = 54;
    icon.height = 54;
    icon.loading = "lazy";
    icon.decoding = "async";

    // Fall back to the platform initial if an icon is missing.
    icon.addEventListener("error", () => {
      const fallback = document.createElement("span");
      fallback.className = "account-icon";
      fallback.setAttribute("aria-hidden", "true");
      fallback.textContent = account.platform.charAt(0);
      icon.replaceWith(fallback);
    }, { once: true });
  } else {
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = account.platform.charAt(0);
  }

  platform.textContent = account.platform;
  prompt.textContent = "Visit profile ↗";

  text.append(platform, prompt);
  link.append(icon, text);
  grid.append(link);
});

if (page === "artworks" || page === "projects") {
  initDirectory(page);
}

if (page === "accounts") {
  initAccounts();
}

fillBubbles();
updateEffects();
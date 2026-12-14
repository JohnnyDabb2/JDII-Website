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

/* Effects preference */

let savedEffectPreference = null;

try {
  savedEffectPreference = localStorage.getItem(EFFECTS_KEY);
} catch {
  // The site still works when storage is unavailable.
}

let effectsOn =
  savedEffectPreference === null
    ? !reducedMotion.matches
    : savedEffectPreference === "on";

const effectsToggle = $(".effects-toggle");

function updateEffects() {
  document.body.classList.toggle("effects-off", !effectsOn);
  document.body.classList.toggle(
    "custom-cursor",
    effectsOn && finePointer.matches
  );

  if (effectsToggle) {
    effectsToggle.textContent = `Effects: ${effectsOn ? "On" : "Off"}`;
    effectsToggle.setAttribute("aria-pressed", String(effectsOn));
  }

  if (effectsOn && finePointer.matches) {
    startCursor();
  } else {
    stopCursor();
  }

  if (effectsOn) {
    fillBubbles();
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

/* Rainbow cursor, trail, sparkles, hover effects, and click ripples */

const canvas = $("#fx-canvas");
const context = canvas.getContext("2d");
const pointer = {
  x: innerWidth / 2,
  y: innerHeight / 2,
  ringX: innerWidth / 2,
  ringY: innerHeight / 2,
  active: false,
  hovering: false
};

let animationFrame = 0;
let hue = 0;
let trail = [];
let sparkles = [];
let ripples = [];

function resizeCanvas() {
  const ratio = Math.min(devicePixelRatio || 1, 2);
  canvas.width = innerWidth * ratio;
  canvas.height = innerHeight * ratio;
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
}

function addSparkles(x, y, count = 1, strength = 1) {
  for (let index = 0; index < count; index += 1) {
    sparkles.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 3.5 * strength,
      vy: (Math.random() - 0.5) * 3.5 * strength,
      size: 1 + Math.random() * 3,
      life: 1,
      hue: Math.random() * 360
    });
  }

  if (sparkles.length > 220) {
    sparkles = sparkles.slice(-220);
  }
}

document.addEventListener("pointermove", (event) => {
  if (event.pointerType === "touch") return;

  pointer.x = event.clientX;
  pointer.y = event.clientY;
  pointer.active = true;
  pointer.hovering = Boolean(
    event.target.closest?.("a, button, select, summary")
  );

  if (!effectsOn || !finePointer.matches) return;

  trail.push({
    x: pointer.x,
    y: pointer.y,
    life: 1,
    hue
  });

  if (trail.length > 28) trail.shift();
  if (Math.random() > 0.45) {
    addSparkles(pointer.x, pointer.y, 1, 0.45);
  }
});

document.addEventListener("pointerover", (event) => {
  if (
    effectsOn &&
    event.target.closest?.("a, button, select, summary")
  ) {
    addSparkles(pointer.x, pointer.y, 6, 0.8);
  }
});

document.addEventListener("pointerdown", (event) => {
  if (!effectsOn || !finePointer.matches) return;

  ripples.push({
    x: event.clientX,
    y: event.clientY,
    radius: 4,
    life: 1,
    hue
  });

  addSparkles(event.clientX, event.clientY, 16, 1.4);
});

document.documentElement.addEventListener("mouseleave", () => {
  pointer.active = false;
});

window.addEventListener("resize", resizeCanvas);

function drawEffects() {
  context.clearRect(0, 0, innerWidth, innerHeight);
  context.globalCompositeOperation = "lighter";
  hue = (hue + 2) % 360;

  trail = trail.filter((point) => point.life > 0);
  trail.forEach((point, index) => {
    point.life -= 0.035;
    const radius = Math.max(0, index * 0.34 * point.life);

    context.beginPath();
    context.fillStyle = `hsla(${point.hue}, 100%, 70%, ${point.life * 0.35})`;
    context.arc(point.x, point.y, radius, 0, Math.PI * 2);
    context.fill();
  });

  sparkles = sparkles.filter((particle) => particle.life > 0);
  sparkles.forEach((particle) => {
    particle.x += particle.vx;
    particle.y += particle.vy;
    particle.vx *= 0.97;
    particle.vy *= 0.97;
    particle.life -= 0.025;

    context.beginPath();
    context.fillStyle = `hsla(${particle.hue}, 100%, 75%, ${particle.life})`;
    context.arc(
      particle.x,
      particle.y,
      Math.max(0, particle.size * particle.life),
      0,
      Math.PI * 2
    );
    context.fill();
  });

  ripples = ripples.filter((ripple) => ripple.life > 0);
  ripples.forEach((ripple) => {
    ripple.radius += 4;
    ripple.life -= 0.035;

    context.beginPath();
    context.strokeStyle = `hsla(${ripple.hue}, 100%, 72%, ${ripple.life})`;
    context.lineWidth = 3 * ripple.life;
    context.arc(
      ripple.x,
      ripple.y,
      ripple.radius,
      0,
      Math.PI * 2
    );
    context.stroke();
  });

  if (pointer.active) {
    pointer.ringX += (pointer.x - pointer.ringX) * 0.2;
    pointer.ringY += (pointer.y - pointer.ringY) * 0.2;

    context.beginPath();
    context.strokeStyle = `hsl(${hue}, 100%, 72%)`;
    context.lineWidth = 2;
    context.arc(
      pointer.ringX,
      pointer.ringY,
      pointer.hovering ? 23 : 15,
      0,
      Math.PI * 2
    );
    context.stroke();

    context.beginPath();
    context.fillStyle = `hsl(${(hue + 100) % 360}, 100%, 78%)`;
    context.arc(pointer.x, pointer.y, 4, 0, Math.PI * 2);
    context.fill();
  }

  context.globalCompositeOperation = "source-over";
  animationFrame = requestAnimationFrame(drawEffects);
}

function startCursor() {
  resizeCanvas();
  cancelAnimationFrame(animationFrame);
  animationFrame = requestAnimationFrame(drawEffects);
}

function stopCursor() {
  cancelAnimationFrame(animationFrame);
  animationFrame = 0;
  context.clearRect(0, 0, innerWidth, innerHeight);
  trail = [];
  sparkles = [];
  ripples = [];
}

/* Background bubbles and synthesized pop sound */

const bubbleLayer = $("#bubble-layer");
let audioContext;

function bubbleTarget() {
  return innerWidth < 600 ? 9 : 16;
}

function createBubble(initial = false) {
  const bubble = document.createElement("button");
  const size = 24 + Math.random() * 70;
  const duration = 15 + Math.random() * 18;

  bubble.type = "button";
  bubble.tabIndex = -1;
  bubble.className = "bubble";
  bubble.setAttribute("aria-hidden", "true");
  bubble.style.setProperty("--size", `${size}px`);
  bubble.style.setProperty("--x", `${2 + Math.random() * 94}%`);
  bubble.style.setProperty("--hue", Math.floor(Math.random() * 360));
  bubble.style.setProperty("--duration", `${duration}s`);
  bubble.style.setProperty(
    "--delay",
    `${initial ? -Math.random() * duration : 0}s`
  );
  bubble.style.setProperty(
    "--drift",
    `${-100 + Math.random() * 200}px`
  );

  bubble.addEventListener("click", () => popBubble(bubble));
  bubbleLayer.append(bubble);
}

function fillBubbles() {
  while (bubbleLayer.children.length < bubbleTarget()) {
    createBubble(true);
  }
}

function playPopSound() {
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return;

  audioContext ||= new AudioContext();

  if (audioContext.state === "suspended") {
    audioContext.resume();
  }

  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  const now = audioContext.currentTime;

  oscillator.type = "sine";
  oscillator.frequency.setValueAtTime(450 + Math.random() * 220, now);
  oscillator.frequency.exponentialRampToValueAtTime(80, now + 0.12);

  gain.gain.setValueAtTime(0.09, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);

  oscillator.connect(gain);
  gain.connect(audioContext.destination);
  oscillator.start(now);
  oscillator.stop(now + 0.14);
}

function popBubble(bubble) {
  if (!effectsOn) return;

  const bounds = bubble.getBoundingClientRect();
  const x = bounds.left + bounds.width / 2;
  const y = bounds.top + bounds.height / 2;
  const popHue = bubble.style.getPropertyValue("--hue");
  const visual = document.createElement("span");

  visual.className = "pop-visual";
  visual.style.left = `${x}px`;
  visual.style.top = `${y}px`;
  visual.style.setProperty("--hue", popHue);

  for (let index = 0; index < 7; index += 1) {
    const particle = document.createElement("i");
    const angle = (Math.PI * 2 * index) / 7;
    const distance = 28 + Math.random() * 25;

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

  setTimeout(() => visual.remove(), 650);
  setTimeout(() => {
    if (effectsOn) createBubble();
  }, 600);
}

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
      const icon = document.createElement("span");
      const text = document.createElement("span");
      const platform = document.createElement("strong");
      const prompt = document.createElement("small");

      link.className = "account-card rainbow-panel";
      link.href = account.link;
      link.target = "_blank";
      link.rel = "noopener noreferrer";

      icon.className = "account-icon";
      icon.setAttribute("aria-hidden", "true");
      icon.textContent = account.platform.charAt(0);

      platform.textContent = account.platform;
      prompt.textContent = "Visit profile ↗";
      text.append(platform, prompt);
      link.append(icon, text);
      grid.append(link);
    });
  } catch (error) {
    grid.innerHTML = `
      <p class="empty-state rainbow-panel">
        The accounts directory could not be loaded. Please use a web server.
      </p>
    `;
    console.error(error);
  }
}

if (page === "artworks" || page === "projects") {
  initDirectory(page);
}

if (page === "accounts") {
  initAccounts();
}

if (page === "resume") {
  $("#print-resume")?.addEventListener("click", () => window.print());
}

fillBubbles();
updateEffects();
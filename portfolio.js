const pages = new Map([...document.querySelectorAll(".page")].map(page => [page.id, page]));
const navigation = document.querySelector(".navigation");
const navLinks = new Map([...navigation.querySelectorAll("a")].map(link => [link.dataset.route, link]));
const backdrop = [...document.querySelectorAll(".backdrop")];
const mascot = document.querySelector(".mascot");
const impact = document.querySelector(".impact");
const motion = matchMedia("(prefers-reduced-motion: reduce)");
const motionButton = document.querySelector(".motion-toggle");
let manualPause = false;
try { manualPause = localStorage.getItem("agency-motion") === "off"; } catch {}
const reduceMotion = () => motion.matches || manualPause;
const layerImages = [...pages.keys()].map(world => {
  const image = new Image();
  image.src = 'assets/' + world + '.webp';
  return image;
});

let current = null;
let visibleLayer = 0;
let activeFlight;
let sequence = 0;
let idleTimer;
let idleFinish;
let nextMove = 0;
const idleMoves = [
  { name: "moonwalk", duration: 1550 },
  { name: "headphones", duration: 2600 },
  { name: "polishing", duration: 2400 }
];
let impactTimeout;

function readRoute() {
  const hash = location.hash.slice(1);
  return pages.has(hash) ? hash : "home";
}

function placeTabInView(link) {
  const tab = link.getBoundingClientRect();
  const bounds = navigation.getBoundingClientRect();
  if (tab.left < bounds.left + 5 || tab.right > bounds.right - 5) {
    if (navigation.scrollWidth > navigation.clientWidth) {
      navigation.scrollLeft += (tab.left + tab.right - bounds.left - bounds.right) / 2;
    }
  }
}

function seatMascot() {
  if (activeFlight) return;
  if (current === "home") {
    delete mascot.dataset.pose;
    return;
  }
  mascot.dataset.pose = "sit";
  const tab = navLinks.get(current).getBoundingClientRect();
  const bounds = navigation.getBoundingClientRect();
  const x = Math.min(bounds.right - mascot.offsetWidth / 2, Math.max(bounds.left + mascot.offsetWidth / 2, tab.left + tab.width / 2));
  if (tab.right <= bounds.left || tab.left >= bounds.right) {
    delete mascot.dataset.pose;
    return;
  }
  const width = mascot.offsetWidth;
  const y = Math.max(0, tab.top - mascot.offsetHeight + 11);
  const direction = innerWidth - x > width / 2 + 42 ? 1 : -1;
  mascot.style.setProperty("--moon-direction", direction);
  mascot.style.transform = 'translate(' + (x - width / 2) + 'px,' + y + 'px)';
}

function cancelIdle() {
  clearTimeout(idleTimer);
  clearTimeout(idleFinish);
  delete mascot.dataset.polishing;
  delete mascot.dataset.move;
}

function scheduleIdle() {
  cancelIdle();
  if (current === "home" || activeFlight || document.hidden || reduceMotion() || !document.querySelector("#dante-arcade").hidden) return;
  idleTimer = setTimeout(() => {
    if (mascot.dataset.pose !== "sit") {
      scheduleIdle();
      return;
    }
    const move = idleMoves[nextMove];
    nextMove = (nextMove + 1) % idleMoves.length;
    mascot.dataset.move = move.name;
    if (move.name === "polishing") mascot.dataset.polishing = "";
    idleFinish = setTimeout(scheduleIdle, move.duration);
  }, 3900);
}

function updateMotion() {
  const paused = reduceMotion();
  document.documentElement.dataset.motion = paused ? "off" : "on";
  motionButton.disabled = motion.matches;
  motionButton.setAttribute("aria-pressed", String(paused));
  const label = motion.matches ? "Animations paused by device settings" : "Pause animations";
  motionButton.setAttribute("aria-label", label);
  motionButton.title = motion.matches ? label : paused ? "Resume animations" : label;
  motionButton.firstElementChild.textContent = paused ? "▶" : "Ⅱ";
  if (activeFlight && paused) flyTo(readRoute());
  else scheduleIdle();
}

function showWorld(world, focus) {
  const page = pages.get(world);
  for (const section of pages.values()) {
    section.hidden = section !== page;
    section.classList.remove("enter");
  }
  for (const [key, link] of navLinks) {
    if (key === world) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  if (current !== null) {
    backdrop[visibleLayer].classList.remove("show");
    visibleLayer = 1 - visibleLayer;
    page.classList.add("enter");
  }
  backdrop[visibleLayer].dataset.world = world;
  backdrop[visibleLayer].classList.add("show");
  document.body.dataset.world = world;
  document.title = page.dataset.title;
  current = world;
  window.scrollTo(0, 0);
  placeTabInView(navLinks.get(world));
  if (focus) page.querySelector("h1").focus({ preventScroll: true });
  seatMascot();
  scheduleIdle();
}

async function flyTo(world, clicked) {
  const token = ++sequence;
  cancelIdle();
  const inFlightOrigin = activeFlight ? mascot.getBoundingClientRect() : null;
  activeFlight?.cancel();
  activeFlight = null;
  clearTimeout(impactTimeout);
  delete impact.dataset.hit;
  if (reduceMotion()) {
    delete document.body.dataset.flight;
    showWorld(world, true);
    return;
  }

  const source = current === "home" ? document.querySelector(".hero-dante") : mascot;
  const origin = inFlightOrigin || source.getBoundingClientRect();
  const navTarget = navLinks.get(world);
  placeTabInView(navTarget);
  const candidate = clicked?.getBoundingClientRect();
  const navRect = navTarget.getBoundingClientRect();
  const usesNav = !clicked || navigation.contains(clicked) || clicked.classList.contains("brand");
  const target = !usesNav && candidate.top >= navRect.bottom && candidate.bottom <= innerHeight ? candidate : navRect;
  mascot.dataset.pose = "trigger";
  document.body.dataset.flight = "";
  const width = mascot.offsetWidth;
  const startX = origin.width ? origin.left + origin.width / 2 : innerWidth / 2;
  const startY = origin.width ? Math.max(44, Math.min(innerHeight - 36, origin.top + origin.height / 2)) : 120;
  const targetX = target.left + target.width / 2;
  const targetY = target.top + target.height / 2;
  const direction = targetX > startX ? 1 : -1;
  const transform = (x, y, rotation, scale) =>
    'translate(' + (x - width / 2) + 'px,' + (y - width / 2) + 'px) rotate(' + rotation + 'deg) scale(' + scale + ')';
  activeFlight = mascot.animate([
    { transform: transform(startX, startY, 0, current === "home" ? 1.65 : 1), opacity: 1 },
    { transform: transform(startX + direction * 36, Math.max(48,startY - 62), -18, 1.95), opacity: 1, offset: .29 },
    { transform: transform((startX + targetX) / 2, Math.max(32,Math.min(startY,targetY) - 48), 12, 1.7), opacity: 1, offset: .63 },
    { transform: transform(targetX, targetY, -30, 1.16), opacity: .95 }
  ], { duration: 600, easing: "cubic-bezier(.42,.02,.36,1)", fill: "both" });

  try {
    await activeFlight.finished;
  } catch {
    return;
  }
  if (token !== sequence) return;
  activeFlight.cancel();
  activeFlight = null;
  impact.style.transform = 'translate(' + targetX + 'px,' + targetY + 'px)';
  impact.dataset.world = world;
  impact.dataset.hit = "";
  impactTimeout = setTimeout(() => delete impact.dataset.hit, 550);
  delete document.body.dataset.flight;
  showWorld(world, true);
  if (world !== "home" && !reduceMotion()) {
    mascot.querySelector(".sit").animate([
      { transform: "translateY(-7px)" },
      { transform: "translateY(1px)", offset: .65 },
      { transform: "translateY(0)" }
    ], { duration: 220, easing: "ease-out" });
  }
}

function syncRoute() {
  const world = readRoute();
  if (world !== current || activeFlight) flyTo(world);
}

document.addEventListener("click", event => {
  const link = event.target.closest("a[data-route]");
  if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
  event.preventDefault();
  const world = link.dataset.route;
  if (world === current && !activeFlight) {
    window.scrollTo(0, 0);
    return;
  }
  if (location.hash !== '#' + world) history.pushState(null, "", '#' + world);
  flyTo(world, link);
});

window.addEventListener("popstate", syncRoute);
window.addEventListener("hashchange", syncRoute);
window.addEventListener("resize", seatMascot);
navigation.addEventListener("scroll", seatMascot, { passive: true });
motion.addEventListener("change", updateMotion);
document.addEventListener("visibilitychange", scheduleIdle);
document.addEventListener("arcade-state", scheduleIdle);
motionButton.addEventListener("click", () => {
  manualPause = !manualPause;
  try { localStorage.setItem("agency-motion", manualPause ? "off" : "on"); } catch {}
  updateMotion();
});
showWorld(readRoute(), false);
updateMotion();

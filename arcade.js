const arcade = document.querySelector("#dante-arcade");
const arcadeStage = arcade.querySelector(".arcade-stage");
const statusLine = arcade.querySelector(".arcade-status");
const musicToggle = arcade.querySelector('[data-arcade-move="headphones"]');
const danteControls = [...document.querySelectorAll(".dante-control")];
const closeArcadeButton = arcade.querySelector("#arcade-close");
let activeControl;
let encoreTimeout;
let audioContext;
let musicTimer;
let musicSession = 0;
let musicGain;

function stopMusic() {
  musicSession++;
  clearInterval(musicTimer);
  musicTimer = undefined;
  if (musicGain) {
    const fadingGain = musicGain;
    fadingGain.gain.setTargetAtTime(0, audioContext.currentTime, 0.035);
    setTimeout(() => fadingGain.disconnect(), 180);
    musicGain = undefined;
  }
  musicToggle.setAttribute("aria-pressed", "false");
}

async function startMusic() {
  const session = ++musicSession;
  try {
    audioContext ||= new AudioContext();
    await audioContext.resume();
    if (session !== musicSession || arcade.hidden) return;
    musicGain = audioContext.createGain();
    musicGain.gain.value = 0.22;
    musicGain.connect(audioContext.destination);
    const riff = [45,45,48,45,52,50,48,43,45,45,48,45,55,52,50,48];
    const beat = .19;
    function tone(note, time, duration, volume, shape) {
      const oscillator = audioContext.createOscillator();
      const envelope = audioContext.createGain();
      oscillator.type = shape;
      oscillator.frequency.value = 440 * 2 ** ((note - 69) / 12);
      envelope.gain.setValueAtTime(.001,time);
      envelope.gain.exponentialRampToValueAtTime(volume,time+.025);
      envelope.gain.exponentialRampToValueAtTime(.001,time+duration);
      oscillator.connect(envelope).connect(musicGain);
      oscillator.start(time);
      oscillator.stop(time+duration+.015);
    }
    let nextTime = audioContext.currentTime + .05;
    let step = 0;
    function playAhead() {
      nextTime = Math.max(nextTime, audioContext.currentTime + .015);
      while (nextTime < audioContext.currentTime + .23) {
        tone(riff[step], nextTime, .16, .4, "triangle");
        if (step % 4 === 0) tone(riff[step] - 12, nextTime, .31, .28, "sine");
        if (step % 2 === 1) tone(riff[step] + 24, nextTime, .075, .065, "square");
        nextTime += beat;
        step = (step + 1) % riff.length;
      }
    }
    playAhead();
    musicTimer = setInterval(playAhead, 70);
    musicToggle.setAttribute("aria-pressed", "true");
    statusLine.textContent = "Dante’s riff is playing.";
  } catch {
    if (session === musicSession) statusLine.textContent = "Audio is unavailable in this browser.";
  }
}

function queueMove(move) {
  clearTimeout(encoreTimeout);
  const musicWasPlaying = musicToggle.getAttribute("aria-pressed") === "true";
  stopMusic();
  arcadeStage.dataset.move = "rest";
  void arcadeStage.offsetWidth;
  if (move === "headphones" && musicWasPlaying) {
    statusLine.textContent = "Music stopped.";
    return;
  }
  arcadeStage.dataset.move = move;
  if (move === "headphones") {
    statusLine.textContent = "Dante puts on his headphones.";
    startMusic();
    return;
  }
  statusLine.textContent = move === "moonwalk" ? "Dante is moonwalking." : "Dante fires an arcade blast.";
  encoreTimeout = setTimeout(() => {
    arcadeStage.dataset.move = "rest";
    statusLine.textContent = "";
  }, move === "moonwalk" ? 1750 : 740);
}

function closeArcade(restoreFocus) {
  if (arcade.hidden) return;
  clearTimeout(encoreTimeout);
  stopMusic();
  arcade.hidden = true;
  arcadeStage.dataset.move = "rest";
  statusLine.textContent = "";
  for (const control of danteControls) control.setAttribute("aria-expanded", "false");
  document.dispatchEvent(new Event("arcade-state"));
  if (restoreFocus && activeControl?.isConnected) activeControl.focus();
}

for (const control of danteControls) {
  control.addEventListener("click", () => {
    if (!arcade.hidden) {
      closeArcade(true);
      return;
    }
    activeControl = control;
    arcade.hidden = false;
    control.setAttribute("aria-expanded", "true");
    document.dispatchEvent(new Event("arcade-state"));
    queueMove("moonwalk");
    arcade.querySelector('[data-arcade-move="moonwalk"]').focus({preventScroll:true});
  });
}
closeArcadeButton.addEventListener("click", () => closeArcade(true));
arcade.addEventListener("click", event => {
  const control = event.target.closest("[data-arcade-move]");
  if (control) queueMove(control.dataset.arcadeMove);
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape") closeArcade(true);
});
document.addEventListener("click", event => {
  if (event.target.closest("[data-route]")) closeArcade(false);
});
window.addEventListener("popstate", () => closeArcade(false));
window.addEventListener("hashchange", () => closeArcade(false));
document.addEventListener("visibilitychange", () => {
  if (document.hidden) closeArcade(false);
});

const copyEmail = document.querySelector(".copy-email");
copyEmail.addEventListener("click", async () => {
  const link = copyEmail.parentElement.querySelector('[href^="mailto:"]');
  const feedback = copyEmail.parentElement.querySelector(".copy-feedback");
  try {
    await navigator.clipboard.writeText(link.textContent.trim());
    feedback.textContent = "Email copied";
  } catch {
    const selection = window.getSelection();
    const range = document.createRange();
    range.selectNodeContents(link);
    selection.removeAllRanges();
    selection.addRange(range);
    feedback.textContent = "Email selected for copying";
  }
});

const skillTrack = document.querySelector("#skill-track");
const skillCards = [...skillTrack.querySelectorAll(".skill-card")];
const skillControls = document.querySelector(".loadout-controls");
const previousSkill = skillControls.querySelector('[data-skill-step="-1"]');
const nextSkill = skillControls.querySelector('[data-skill-step="1"]');
const skillCount = skillControls.querySelector("output");
let activeSkill = 0;
let requestedSkill = null;
let scrollSettled;

function markSkill(index) {
  activeSkill = index;
  skillCards.forEach((card, cardIndex) => card.setAttribute("aria-current", String(cardIndex === index)));
  const label = number => String(number).padStart(2, "0");
  skillCount.value = label(index + 1) + " / " + label(skillCards.length);
  previousSkill.disabled = index === 0;
  nextSkill.disabled = index === skillCards.length - 1;
}

function cardCenter(card) {
  return card.offsetLeft + card.offsetWidth / 2;
}

function goToSkill(index) {
  const target = Math.max(0, Math.min(skillCards.length - 1, index));
  if (target === (requestedSkill ?? activeSkill)) return;
  requestedSkill = target;
  const left = cardCenter(skillCards[target]) - skillTrack.clientWidth / 2;
  const reduced = document.documentElement.dataset.motion === "off";
  skillTrack.scrollTo({left, behavior: reduced ? "instant" : "smooth"});
}

function adjustToSwipe() {
  clearTimeout(scrollSettled);
  scrollSettled = setTimeout(() => {
    const center = skillTrack.scrollLeft + skillTrack.clientWidth / 2;
    const nearest = skillCards.reduce((best, card, index) =>
      Math.abs(cardCenter(card) - center) < Math.abs(cardCenter(skillCards[best]) - center) ? index : best, 0);
    requestedSkill = null;
    if (nearest !== activeSkill) markSkill(nearest);
  }, 125);
}

skillTrack.addEventListener("scroll", adjustToSwipe, {passive: true});
skillTrack.addEventListener("pointerdown", () => { requestedSkill = null; }, {passive: true});
for (const button of [previousSkill, nextSkill]) {
  button.addEventListener("click", () => goToSkill((requestedSkill ?? activeSkill) + Number(button.dataset.skillStep)));
}
skillTrack.addEventListener("keydown", event => {
  if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
  event.preventDefault();
  const index = requestedSkill ?? activeSkill;
  goToSkill({ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: skillCards.length - 1}[event.key]);
});
markSkill(0);
skillControls.hidden = false;

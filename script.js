// Song length (target): 7:46 (in seconds)
const SONG_DURATION_SECONDS = 7 * 60 + 46;

// Verses loaded from JSON
let verses = [];

// State
let currentVerseIndex = 0;
let isPlaying = false;
let showingFront = true; // which side currently shows the active verse

// Elements
const refFront = document.getElementById("referenceTextFront");
const verseFront = document.getElementById("verseTextFront");
const refBack = document.getElementById("referenceTextBack");
const verseBack = document.getElementById("verseTextBack");

const flipCardEl = document.getElementById("flipCard");
const flipCardInner = document.querySelector(".flip-card-inner");
const flipCardFront = document.querySelector(".flip-card-front");
const flipCardBack = document.querySelector(".flip-card-back");

const playPauseBtn = document.getElementById("playPauseBtn");
const statusText = document.getElementById("statusText");
const audio = document.getElementById("bgSong");
const progressSlider = document.getElementById("progressSlider");

// -------------------------
// Helpers to set content
// -------------------------

function setFrontContent(v) {
  refFront.textContent = v.ref;
  verseFront.textContent = v.text;
}

function setBackContent(v) {
  refBack.textContent = v.ref;
  verseBack.textContent = v.text;
}

// Dynamically adjust card height to fit tallest side
function updateCardHeight() {
  requestAnimationFrame(() => {
    const frontHeight = flipCardFront.scrollHeight;
    const backHeight  = flipCardBack.scrollHeight;
    const targetHeight = Math.max(frontHeight, backHeight, 200);

    flipCardInner.style.height = targetHeight + "px";
    flipCardEl.style.height = targetHeight + "px";
    flipCardFront.style.height = "100%";
    flipCardBack.style.height = "100%";
  });
}

// Show a given verse on both sides (initially)
function showInitialVerse(index) {
  if (!verses.length || index < 0 || index >= verses.length) return;
  const v = verses[index];
  setFrontContent(v);
  setBackContent(v);     // keep both same initially
  flipCardEl.classList.remove("flipped");
  showingFront = true;
  currentVerseIndex = index;
  updateCardHeight();
}

// Manual flip (user tap) - cosmetic only
function toggleFlipManual() {
  flipCardEl.classList.toggle("flipped");
  showingFront = !showingFront;
}

// Compute verse index based on time
function getVerseIndexForTime(timeSec) {
  if (!verses.length) return 0;
  const perVerse = SONG_DURATION_SECONDS / verses.length;
  let idx = Math.floor(timeSec / perVerse);
  if (idx < 0) idx = 0;
  if (idx >= verses.length) idx = verses.length - 1;
  return idx;
}

// Update verse display based on audio time
function updateVerseForTime(timeSec, doFlip) {
  if (!verses.length) return;

  const idx = getVerseIndexForTime(timeSec);
  if (idx === currentVerseIndex && doFlip) {
    return; // no change
  }

  const nextVerse = verses[idx];

  if (!doFlip) {
    // Jump without flip: put the verse on both sides, card facing front
    setFrontContent(nextVerse);
    setBackContent(nextVerse);
    flipCardEl.classList.remove("flipped");
    showingFront = true;
    currentVerseIndex = idx;
    updateCardHeight();
    return;
  }

  // Flip-based change (for natural slideshow while playing)
  if (showingFront) {
    // Front currently visible: load next verse on back, flip to back
    setBackContent(nextVerse);
    updateCardHeight();
    flipCardEl.classList.add("flipped");
    showingFront = false;
  } else {
    // Back currently visible: load next verse on front, flip to front
    setFrontContent(nextVerse);
    updateCardHeight();
    flipCardEl.classList.remove("flipped");
    showingFront = true;
  }

  currentVerseIndex = idx;
}

// -------------------------
// Audio event handlers
// -------------------------

// Keep slider and verses in sync with audio playback
function handleTimeUpdate() {
  const t = audio.currentTime || 0;

  // Update slider
  if (!isNaN(t)) {
    progressSlider.value = Math.floor(t);
  }

  // Update verse according to time (with flip)
  updateVerseForTime(t, true);
}

function handleEnded() {
  isPlaying = false;
  playPauseBtn.textContent = "▶ Play";
  playPauseBtn.classList.remove("w3-amber");
  playPauseBtn.classList.add("w3-green");
  statusText.textContent = "Song ended";
}

// -------------------------
// Play / Pause Button
// -------------------------

function togglePlayPause() {
  if (!isPlaying) {
    // If we're at or past the end, restart from beginning
    const duration = audio.duration || SONG_DURATION_SECONDS;
    if (!isNaN(duration) && audio.currentTime >= duration - 0.3) {
      audio.currentTime = 0;
      updateVerseForTime(0, false);
    }

    audio.play().then(() => {
      isPlaying = true;
      playPauseBtn.textContent = "⏸ Pause";
      playPauseBtn.classList.remove("w3-green");
      playPauseBtn.classList.add("w3-amber");
      statusText.textContent = "Playing";
    }).catch(err => {
      console.log("Autoplay blocked:", err);
      statusText.textContent = "Tap Play";
    });
  } else {
    // Pause (do NOT reset)
    audio.pause();
    isPlaying = false;
    playPauseBtn.textContent = "▶ Play";
    playPauseBtn.classList.remove("w3-amber");
    playPauseBtn.classList.add("w3-green");
    statusText.textContent = "Paused";
  }
}

// -------------------------
// Slider seeking
// -------------------------

progressSlider.addEventListener("input", () => {
  const newTime = parseFloat(progressSlider.value);
  if (isNaN(newTime)) return;

  audio.currentTime = newTime;

  // If paused, update verse immediately without flip.
  // If playing, timeupdate will handle the flip naturally.
  if (!isPlaying) {
    updateVerseForTime(newTime, false);
  }
});

// -------------------------
// Initial load: fetch JSON, show first verse
// -------------------------

window.addEventListener("load", () => {
  fetch("identity-who-god-says-we-are.json")
    .then(r => r.json())
    .then(data => {
      verses = data || [];
      if (!verses.length) {
        statusText.textContent = "No verses found";
        return;
      }

      // Set initial verse (no flip, just show)
      showInitialVerse(0);
      statusText.textContent = "Ready";

      // Audio events
      audio.addEventListener("timeupdate", handleTimeUpdate);
      audio.addEventListener("ended", handleEnded);

      // If the real song duration is known, update slider max
      audio.addEventListener("loadedmetadata", () => {
        if (!isNaN(audio.duration)) {
          progressSlider.max = Math.floor(audio.duration);
        }
      });
    })
    .catch(err => {
      console.error("Error loading JSON:", err);
      statusText.textContent = "Error loading verses JSON";
    });
});

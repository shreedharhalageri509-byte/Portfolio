const preloader = document.getElementById("preloader");
window.addEventListener("load", () => {
  window.setTimeout(() => preloader.classList.add("done"), 850);
});

const menuToggle = document.getElementById("menuToggle");
const navLinks = document.getElementById("navLinks");

menuToggle.addEventListener("click", () => {
  const open = navLinks.classList.toggle("open");
  menuToggle.setAttribute("aria-expanded", String(open));
  menuToggle.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
  menuToggle.textContent = open ? "×" : "☰";
});

navLinks.querySelectorAll("a").forEach(link => {
  link.addEventListener("click", () => {
    navLinks.classList.remove("open");
    menuToggle.setAttribute("aria-expanded", "false");
    menuToggle.textContent = "☰";
  });
});

const revealObserver = new IntersectionObserver((entries, observer) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.classList.add("visible");
      observer.unobserve(entry.target);
    }
  });
}, { threshold: 0.12 });

document.querySelectorAll(".reveal").forEach(element => revealObserver.observe(element));
document.getElementById("year").textContent = new Date().getFullYear();


// Start the supplied reference-video soundtrack only after a visitor chooses it.
const soundtrack = document.getElementById("soundtrack");
const soundGate = document.getElementById("soundGate");
const enterExperience = document.getElementById("enterExperience");
const enterSilent = document.getElementById("enterSilent");
const soundToggle = document.getElementById("soundToggle");
const soundProgress = document.getElementById("soundProgress");
const progressFill = soundProgress.querySelector("span");

function closeSoundGate(withSound) {
  soundGate.classList.add("dismissed");
  document.body.classList.add("experience-entered");
  if (withSound) {
    soundtrack.volume = 0.72;
    soundtrack.play().then(() => {
      document.body.classList.add("soundtrack-on");
      soundToggle.hidden = false;
      soundProgress.hidden = false;
      soundToggle.innerHTML = 'Ⅱ <span>SOUND ON</span>';
      soundToggle.setAttribute("aria-label", "Pause soundtrack");
    }).catch(() => {
      soundToggle.hidden = false;
      soundToggle.innerHTML = '▶ <span>PLAY SOUND</span>';
      soundToggle.setAttribute("aria-label", "Play soundtrack");
    });
  }
}

enterExperience.addEventListener("click", () => closeSoundGate(true));
enterSilent.addEventListener("click", () => closeSoundGate(false));

soundToggle.addEventListener("click", () => {
  if (soundtrack.paused) {
    soundtrack.play().then(() => {
      document.body.classList.add("soundtrack-on");
      soundToggle.innerHTML = 'Ⅱ <span>SOUND ON</span>';
      soundToggle.setAttribute("aria-label", "Pause soundtrack");
    }).catch(() => {});
  } else {
    soundtrack.pause();
    soundToggle.innerHTML = '▶ <span>SOUND OFF</span>';
    soundToggle.setAttribute("aria-label", "Play soundtrack");
  }
});

soundtrack.addEventListener("timeupdate", () => {
  if (soundtrack.duration) {
    progressFill.style.width = `${(soundtrack.currentTime / soundtrack.duration) * 100}%`;
  }
});
soundtrack.addEventListener("ended", () => {
  soundToggle.innerHTML = '▶ <span>PLAY AGAIN</span>';
  soundToggle.setAttribute("aria-label", "Play soundtrack again");
});

/* Song-synchronised portfolio slideshow: six main sections share the track duration. */
(() => {
  const audio = document.getElementById("soundtrack");
  const status = document.getElementById("slideStatus");
  const number = document.getElementById("slideNumber");
  const mode = document.getElementById("slideMode");
  const transition = document.getElementById("sceneTransition");
  const transitionLabel = transition ? transition.querySelector("span") : null;
  const chapterNames = ["THE OPENING", "THE PERSON", "THE TOOLKIT", "THE WORK", "THE JOURNEY", "THE NEXT CHAPTER"];
  const slides = ["home", "about", "skills", "work", "journey", "contact"]
    .map(id => document.getElementById(id)).filter(Boolean);
  if (!audio || slides.length !== 6) return;

  let autoEnabled = true;
  let activeSlide = 0;
  let scrollLockUntil = 0;

  function updateStatus() {
    number.textContent = `${String(activeSlide + 1).padStart(2, "0")} / 06`;
    mode.textContent = autoEnabled ? "AUTO SLIDES ON" : "MANUAL MODE";
  }

  function showSlide(index) {
    const next = Math.max(0, Math.min(slides.length - 1, index));
    if (next === activeSlide && Math.abs(slides[next].getBoundingClientRect().top) < 12) return;
    activeSlide = next;
    updateStatus();
    scrollLockUntil = performance.now() + 1850;
    if (transition && document.body.classList.contains("experience-entered")) {
      if (transitionLabel) transitionLabel.textContent = chapterNames[next];
      transition.classList.remove("wipe");
      void transition.offsetWidth;
      transition.classList.add("wipe");
      window.setTimeout(() => transition.classList.remove("wipe"), 1650);
    }
    slides[next].scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function syncToSong() {
    if (!autoEnabled || audio.paused || !Number.isFinite(audio.duration) || audio.duration <= 0) return;
    const index = Math.min(slides.length - 1, Math.floor(audio.currentTime / (audio.duration / slides.length)));
    if (index !== activeSlide) showSlide(index);
  }

  function stopAutoForManualBrowsing() {
    if (audio.paused || !autoEnabled || performance.now() < scrollLockUntil) return;
    autoEnabled = false;
    updateStatus();
  }

  ["wheel", "touchstart"].forEach(type => window.addEventListener(type, stopAutoForManualBrowsing, { passive: true }));
  window.addEventListener("keydown", event => {
    if (["ArrowDown", "ArrowUp", "PageDown", "PageUp", "Home", "End", " "].includes(event.key)) stopAutoForManualBrowsing();
  });
  document.querySelectorAll('.nav-links a, .header-cta, .hero a[href^="#"], .site-footer a[href^="#"]').forEach(link => {
    link.addEventListener("click", () => {
      if (!audio.paused && autoEnabled) { autoEnabled = false; updateStatus(); }
    });
  });

  audio.addEventListener("play", () => {
    status.hidden = false;
    if (audio.currentTime < 0.5) {
      autoEnabled = true;
      activeSlide = 0;
      updateStatus();
      showSlide(0);
    }
  });
  audio.addEventListener("timeupdate", syncToSong);
  audio.addEventListener("seeked", syncToSong);
  audio.addEventListener("loadedmetadata", syncToSong);
  updateStatus();
})();


// Cinematic transitions and soundtrack-reactive effects.
(() => {
  const audio = document.getElementById("soundtrack");
  const transition = document.getElementById("sceneTransition");
  if (!audio) return;
  let ctx, analyser, bins, raf = 0, lastPulse = 0, lastCue = -1;

  async function startAnalysis() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!ctx) {
        ctx = new AudioCtx();
        analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.78;
        bins = new Uint8Array(analyser.frequencyBinCount);
        const source = ctx.createMediaElementSource(audio);
        source.connect(analyser);
        analyser.connect(ctx.destination);
      }
      if (ctx.state === "suspended") await ctx.resume();
      if (!raf) sampleAudio();
    } catch (_) { /* Audio playback remains available without visual analysis. */ }
  }

  function sampleAudio() {
    if (!analyser || audio.paused) {
      raf = 0;
      document.body.style.setProperty("--music-energy", "0");
      return;
    }
    analyser.getByteFrequencyData(bins);
    let sum = 0;
    for (let i = 1; i < 9; i++) sum += bins[i];
    const bass = sum / 8;
    document.body.style.setProperty("--music-energy", Math.min(1, bass / 150).toFixed(3));
    const now = performance.now();
    if (bass > 105 && now - lastPulse > 360) {
      document.body.classList.remove("music-beat");
      void document.body.offsetWidth;
      document.body.classList.add("music-beat");
      lastPulse = now;
    }
    raf = requestAnimationFrame(sampleAudio);
  }

  audio.addEventListener("play", startAnalysis);
  audio.addEventListener("pause", () => {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    document.body.style.setProperty("--music-energy", "0");
  });

  const cues = [
    [0.15, "music-opening"],
    [4, "music-name-reveal"],
    [10, "music-portrait-reveal"],
    [18, "music-chapter-two"],
    [30, "music-chapter-three"],
    [40, "music-finale"]
  ];
  audio.addEventListener("play", () => {
    if (audio.currentTime < 0.5) {
      document.body.classList.remove("music-opening","music-name-reveal","music-portrait-reveal","music-chapter-two","music-chapter-three","music-finale");
      lastCue = -1;
    }
  });
  audio.addEventListener("timeupdate", () => {
    let cueIndex = -1;
    cues.forEach(([time], index) => { if (audio.currentTime >= time) cueIndex = index; });
    if (cueIndex !== lastCue && cueIndex >= 0) {
      if (lastCue >= 0) document.body.classList.remove(cues[lastCue][1]);
      document.body.classList.add(cues[cueIndex][1]);
      lastCue = cueIndex;
    }
  });

  document.querySelectorAll('a[href^="#"]').forEach(link => {
    link.addEventListener("click", () => {
      const target = document.querySelector(link.getAttribute("href"));
      if (!target || !transition || !document.body.classList.contains("experience-entered")) return;
      transition.classList.remove("wipe");
      void transition.offsetWidth;
      transition.classList.add("wipe");
      window.setTimeout(() => transition.classList.remove("wipe"), 1650);
    });
  });
})();


// Keep both portrait placements in sync and expose a useful fallback if an image is moved.
document.querySelectorAll('img[src="images/shreedhar.jpg"]').forEach(img => {
  img.addEventListener("error", () => { img.alt = "Portrait image missing — keep images/shreedhar.jpg beside index.html"; img.style.minHeight = "220px"; img.style.background = "linear-gradient(135deg,#171108,#080807)"; });
});

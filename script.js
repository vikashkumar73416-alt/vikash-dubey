(() => {
  const FRAME_COUNT = 358;
  const FRAME_DIR = "frames";
  const SMOOTHING_SPEED = 12;
  const CONCURRENT_LOADS = 10;

  const canvas = document.getElementById("frame-canvas");
  const ctx = canvas.getContext("2d", { alpha: false });

  const frames = new Array(FRAME_COUNT);
  const loaded = new Uint8Array(FRAME_COUNT); // 0 = pending, 1 = loading, 2 = ready, 3 = error

  let canvasWidth = 0;
  let canvasHeight = 0;
  let dpr = 1;

  let targetProgress = 0;
  let currentProgress = 0;
  let lastDrawnIndex = -1;
  let lastTimestamp = performance.now();

  function framePath(index) {
    const num = String(index + 1).padStart(4, "0");
    return `${FRAME_DIR}/frame_${num}.jpg`;
  }

  function resizeCanvas() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvasWidth = window.innerWidth;
    canvasHeight = window.innerHeight;

    canvas.width = Math.round(canvasWidth * dpr);
    canvas.height = Math.round(canvasHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    lastDrawnIndex = -1;
    updateTargetProgress();
    renderCurrentFrame(true);
  }

  function drawCover(img) {
    const imgWidth = img.naturalWidth || img.width;
    const imgHeight = img.naturalHeight || img.height;
    if (!imgWidth || !imgHeight) return;

    const scale = Math.max(canvasWidth / imgWidth, canvasHeight / imgHeight);
    const drawWidth = imgWidth * scale;
    const drawHeight = imgHeight * scale;
    const offsetX = (canvasWidth - drawWidth) * 0.5;
    const offsetY = (canvasHeight - drawHeight) * 0.5;

    ctx.drawImage(img, offsetX, offsetY, drawWidth, drawHeight);
  }

  function findNearestLoadedFrame(targetIndex) {
    if (loaded[targetIndex] === 2) return targetIndex;

    for (let offset = 1; offset < FRAME_COUNT; offset++) {
      const prev = targetIndex - offset;
      if (prev >= 0 && loaded[prev] === 2) return prev;
      const next = targetIndex + offset;
      if (next < FRAME_COUNT && loaded[next] === 2) return next;
    }

    return -1;
  }

  function renderCurrentFrame(force = false) {
    const exactIndex = currentProgress * (FRAME_COUNT - 1);
    const targetIndex = Math.max(0, Math.min(FRAME_COUNT - 1, Math.round(exactIndex)));
    const drawableIndex = findNearestLoadedFrame(targetIndex);

    if (drawableIndex === -1) return;
    if (!force && drawableIndex === lastDrawnIndex) return;

    const img = frames[drawableIndex];
    if (!img) return;

    drawCover(img);
    lastDrawnIndex = drawableIndex;
  }

  function updateTargetProgress() {
    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    if (maxScroll <= 0) {
      targetProgress = 0;
      return;
    }
    targetProgress = Math.max(0, Math.min(1, window.scrollY / maxScroll));
  }

  function tick(now) {
    const dt = Math.min((now - lastTimestamp) / 1000, 0.1);
    lastTimestamp = now;

    const diff = targetProgress - currentProgress;
    if (Math.abs(diff) > 0.00005) {
      const factor = 1 - Math.exp(-SMOOTHING_SPEED * dt);
      currentProgress += diff * factor;
    } else {
      currentProgress = targetProgress;
    }

    renderCurrentFrame(false);
    requestAnimationFrame(tick);
  }

  function buildLoadQueue() {
    const queue = [];
    const seen = new Uint8Array(FRAME_COUNT);

    const push = (idx) => {
      if (idx >= 0 && idx < FRAME_COUNT && !seen[idx]) {
        seen[idx] = 1;
        queue.push(idx);
      }
    };

    push(0);
    for (let step = 16; step >= 1; step = Math.floor(step / 2)) {
      for (let i = 0; i < FRAME_COUNT; i += step) {
        push(i);
      }
    }

    return queue;
  }

  function startPreloading() {
    const queue = buildLoadQueue();
    let cursor = 0;

    const loadNext = () => {
      while (cursor < queue.length && loaded[queue[cursor]] !== 0) {
        cursor++;
      }
      if (cursor >= queue.length) return;

      const index = queue[cursor++];
      loaded[index] = 1;

      const img = new Image();
      img.decoding = "async";
      img.src = framePath(index);

      const finish = (ok) => {
        if (ok) {
          frames[index] = img;
          loaded[index] = 2;
          if (index === 0 || lastDrawnIndex === -1) {
            renderCurrentFrame(true);
          }
        } else {
          loaded[index] = 3;
        }
        loadNext();
      };

      img.onload = () => {
        if (typeof img.decode === "function") {
          img.decode().then(() => finish(true)).catch(() => finish(true));
        } else {
          finish(true);
        }
      };

      img.onerror = () => finish(false);
    };

    for (let i = 0; i < CONCURRENT_LOADS; i++) {
      loadNext();
    }
  }

  // Scroll Reveal Observer
  function setupRevealAnimations() {
    const revealEls = document.querySelectorAll(".reveal");
    if (!("IntersectionObserver" in window)) {
      revealEls.forEach((el) => el.classList.add("is-visible"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -32px 0px" }
    );

    revealEls.forEach((el) => observer.observe(el));
  }

  // Project Case Study Modal
  function setupProjectModal() {
    const PROJECTS = [
      {
        tag: "01 / VIDEO EDITING AND MOTION GRAPHIC DESIGN",
        title: "SAFEGATE",
        subtitle: "Society Management App",
        desc: "End-to-end residential community security and visitor management experience designed to simplify gate approvals, delivery tracking, and emergency alerts.",
        points: [
          "Streamlined 2-tap visitor approval flow for residents",
          "High-contrast dark and lime visual hierarchy for quick scanning",
          "Unified dashboard for society notices, staff logs, and SOS alerts"
        ]
      },
      {
        tag: "02 / VIDEO EDITING AND MOTION GRAPHIC DESIGN",
        title: "Event Ticket Booking",
        subtitle: "Event Ticket Booking App",
        desc: "Mobile-first event discovery and instant ticket checkout experience built to eliminate friction between finding live experiences and accessing QR passes.",
        points: [
          "Personalized category discovery with real-time seat availability",
          "Interactive seat selection and streamlined 3-step checkout flow",
          "Offline-ready digital ticket wallet with instant entry pass view"
        ]
      },
      {
        tag: "03 / VIDEO EDITING AND MOTION GRAPHIC DESIGN",
        title: "LOOPIN",
        subtitle: "Music Streaming App",
        desc: "Atmospheric audio streaming interface crafted from user research insights, balancing effortless playlist curation with immersive playback controls.",
        points: [
          "Mood-driven home grid tailored for rapid track and mix discovery",
          "Gesture-friendly mini-player and synchronized lyrics drawer",
          "Accessible dark purple palette with vibrant focus indicators"
        ]
      },
      {
        tag: "04 / VIDEO EDITING AND MOTION GRAPHIC DESIGN",
        title: "Website Landing Page",
        subtitle: "Website Landing Page",
        desc: "Conversion-focused responsive web landing page concepts spanning architectural interiors and AI-powered clinical diagnostics platforms.",
        points: [
          "Clear above-the-fold value proposition and primary CTA hierarchy",
          "Modular responsive grid engineered for seamless desktop-to-mobile flow",
          "Trust-building social proof strips and clean editorial typography"
        ]
      }
    ];

    const modal = document.getElementById("project-modal");
    const backdrop = document.getElementById("modal-backdrop");
    const closeBtn = document.getElementById("modal-close");
    const modalTag = document.getElementById("modal-tag");
    const modalTitle = document.getElementById("modal-title");
    const modalSubtitle = document.getElementById("modal-subtitle");
    const modalDesc = document.getElementById("modal-desc");
    const modalPoints = document.getElementById("modal-points");

    if (!modal) return;

    const openModal = (index) => {
      const data = PROJECTS[index];
      if (!data) return;

      modalTag.textContent = data.tag;
      modalTitle.textContent = data.title;
      modalSubtitle.textContent = data.subtitle;
      modalDesc.textContent = data.desc;
      modalPoints.innerHTML = data.points.map((pt) => `<li>${pt}</li>`).join("");

      modal.classList.add("is-open");
      modal.setAttribute("aria-hidden", "false");
      closeBtn.focus();
    };

    const closeModal = () => {
      modal.classList.remove("is-open");
      modal.setAttribute("aria-hidden", "true");
    };

    document.querySelectorAll(".project-card").forEach((card) => {
      const idx = Number(card.dataset.project);
      card.addEventListener("click", () => openModal(idx));
      card.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openModal(idx);
        }
      });
    });

    backdrop.addEventListener("click", closeModal);
    closeBtn.addEventListener("click", closeModal);
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && modal.classList.contains("is-open")) {
        closeModal();
      }
    });
  }

  window.addEventListener("scroll", updateTargetProgress, { passive: true });
  window.addEventListener("resize", resizeCanvas, { passive: true });
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(updateTargetProgress);
  }

  resizeCanvas();
  updateTargetProgress();
  currentProgress = targetProgress;
  startPreloading();
  setupRevealAnimations();
  setupProjectModal();
  requestAnimationFrame(tick);
})();

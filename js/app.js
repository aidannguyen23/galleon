(() => {
  "use strict";

  /* ===== SCROLL TO TOP ON REFRESH ===== */
  window.history.scrollRestoration = "manual";
  window.scrollTo(0, 0);

  /* ===== CONFIG ===== */
  const FRAME_DIR_1 = "frames/assembly/";
  const FRAME_DIR_2 = "frames/lcd_zoom/";
  const FRAME_COUNT = 121;
  const FRAME_SPEED = 1.5;
  const IMAGE_SCALE = 0.80;
  const ANIM_SWITCH_POINT = 0.50;

  /* ===== DOM REFS ===== */
  const loader = document.getElementById("loader");
  const loaderBar = document.getElementById("loader-bar");
  const loaderPercent = document.getElementById("loader-percent");
  const canvas = document.getElementById("canvas");
  const ctx = canvas.getContext("2d");
  const canvasWrap = document.getElementById("canvas-wrap");
  const scrollContainer = document.getElementById("scroll-container");
  const heroSection = document.querySelector(".hero-standalone");
  const darkOverlay = document.getElementById("dark-overlay");
  const sections = document.querySelectorAll(".scroll-section");

  /* ===== STATE ===== */
  const frames1 = [];
  const frames2 = [];
  let activeFrames = null;
  let prevActiveFrames = null;
  let currentFrame = -1;
  let bgColor = "#000000";
  let lenis;

  /* ===== UTILITIES ===== */
  function framePath(dir, i) {
    return dir + "frame_" + String(i + 1).padStart(4, "0") + ".webp";
  }

  function sampleBgColor(img) {
    const sampleCanvas = document.createElement("canvas");
    sampleCanvas.width = img.naturalWidth;
    sampleCanvas.height = img.naturalHeight;
    const sCtx = sampleCanvas.getContext("2d");
    sCtx.drawImage(img, 0, 0);
    // Sample corner pixels
    const corners = [
      sCtx.getImageData(2, 2, 1, 1).data,
      sCtx.getImageData(img.naturalWidth - 3, 2, 1, 1).data,
      sCtx.getImageData(2, img.naturalHeight - 3, 1, 1).data,
      sCtx.getImageData(img.naturalWidth - 3, img.naturalHeight - 3, 1, 1).data,
    ];
    let r = 0, g = 0, b = 0;
    corners.forEach((c) => { r += c[0]; g += c[1]; b += c[2]; });
    r = Math.round(r / 4);
    g = Math.round(g / 4);
    b = Math.round(b / 4);
    return `rgb(${r},${g},${b})`;
  }

  /* ===== CANVAS SIZING ===== */
  function sizeCanvas() {
    const dpr = window.devicePixelRatio || 1;
    const rect = canvasWrap.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    canvas.style.width = rect.width + "px";
    canvas.style.height = rect.height + "px";
    ctx.scale(dpr, dpr);
    if (currentFrame >= 0) drawFrame(currentFrame);
  }

  /* ===== DRAW FRAME (Padded Cover Mode) ===== */
  function drawFrame(index) {
    const img = activeFrames[index];
    if (!img || !img.complete) return;

    const cw = canvas.width;
    const ch = canvas.height;
    const dpr = window.devicePixelRatio || 1;
    const vw = cw / dpr;
    const vh = ch / dpr;
    const iw = img.naturalWidth;
    const ih = img.naturalHeight;

    const scale = Math.max(vw / iw, vh / ih) * IMAGE_SCALE;
    const dw = iw * scale;
    const dh = ih * scale;
    const dx = (vw - dw) / 2;
    const dy = (vh - dh) / 2;

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, cw, ch);
    ctx.restore();

    ctx.drawImage(img, dx, dy, dw, dh);
  }

  /* ===== FRAME PRELOADER ===== */
  function loadFrames() {
    return new Promise((resolve) => {
      let loaded = 0;
      const TOTAL = FRAME_COUNT * 2;
      const FIRST_BATCH = 10;

      function loadImage(dir, arr, i) {
        return new Promise((res) => {
          const img = new Image();
          img.onload = () => {
            arr[i] = img;
            loaded++;
            const pct = Math.round((loaded / TOTAL) * 100);
            loaderBar.style.width = pct + "%";
            loaderPercent.textContent = pct + "%";
            if (dir === FRAME_DIR_1 && i % 20 === 0) {
              try { bgColor = sampleBgColor(img); } catch (e) { /* cross-origin fallback */ }
            }
            res();
          };
          img.onerror = () => { loaded++; res(); };
          img.src = framePath(dir, i);
        });
      }

      // Phase 1: Load first 10 assembly frames quickly
      const firstBatch = [];
      for (let i = 0; i < Math.min(FIRST_BATCH, FRAME_COUNT); i++) {
        firstBatch.push(loadImage(FRAME_DIR_1, frames1, i));
      }

      Promise.all(firstBatch).then(() => {
        // Phase 2: Remaining assembly + all lcd_zoom
        const remaining = [];
        for (let i = FIRST_BATCH; i < FRAME_COUNT; i++) {
          remaining.push(loadImage(FRAME_DIR_1, frames1, i));
        }
        for (let i = 0; i < FRAME_COUNT; i++) {
          remaining.push(loadImage(FRAME_DIR_2, frames2, i));
        }
        return Promise.all(remaining);
      }).then(resolve);
    });
  }

  /* ===== SECTION POSITIONING ===== */
  // Sections are now fixed-position overlays — no absolute positioning needed.
  // positionSections() is kept as a no-op for resize handler compatibility.
  function positionSections() {}

  /* ===== SECTION ANIMATIONS ===== */
  function setupSectionAnimations() {
    sections.forEach((section) => {
      const type = section.dataset.animation;
      const persist = section.dataset.persist === "true";
      const enter = parseFloat(section.dataset.enter) / 100;
      const leave = parseFloat(section.dataset.leave) / 100;

      const children = section.querySelectorAll(
        ".section-label, .section-heading, .section-body, .cta-button, .cta-price, .stat, .specs-grid, .spec-item"
      );

      // Set initial hidden state
      gsap.set(section, { opacity: 0 });
      gsap.set(children, { opacity: 0, y: 0, x: 0, scale: 1, rotation: 0, clearProps: "clipPath" });

      const tl = gsap.timeline({ paused: true });

      switch (type) {
        case "fade-up":
          tl.fromTo(children, { y: 50, opacity: 0 }, { y: 0, opacity: 1, stagger: 0.12, duration: 0.9, ease: "back.out(1.2)" });
          break;
        case "slide-left":
          tl.fromTo(children, { x: -80, opacity: 0 }, { x: 0, opacity: 1, stagger: 0.14, duration: 0.9, ease: "back.out(1.2)" });
          break;
        case "slide-right":
          tl.fromTo(children, { x: 80, opacity: 0 }, { x: 0, opacity: 1, stagger: 0.14, duration: 0.9, ease: "back.out(1.2)" });
          break;
        case "scale-up":
          tl.fromTo(children, { scale: 0.85, opacity: 0 }, { scale: 1, opacity: 1, stagger: 0.12, duration: 1.0, ease: "back.out(1.2)" });
          break;
        case "rotate-in":
          tl.fromTo(children, { y: 40, rotation: 3, opacity: 0 }, { y: 0, rotation: 0, opacity: 1, stagger: 0.1, duration: 0.9, ease: "back.out(1.2)" });
          break;
        case "stagger-up":
          tl.fromTo(children, { y: 60, opacity: 0 }, { y: 0, opacity: 1, stagger: 0.15, duration: 0.8, ease: "back.out(1.2)" });
          break;
        case "clip-reveal":
          tl.fromTo(children, {
            clipPath: "inset(100% 0 0 0)",
            opacity: 0,
          }, {
            clipPath: "inset(0% 0 0 0)",
            opacity: 1,
            stagger: 0.15,
            duration: 1.2,
            ease: "power4.inOut",
          });
          break;
      }

      // Fade-out threshold: start fading 4% before leave
      const fadeOutStart = Math.max(enter, leave - 0.04);

      // Track animation state
      let isVisible = false;

      ScrollTrigger.create({
        trigger: scrollContainer,
        start: "top top",
        end: "bottom bottom",
        scrub: false,
        onUpdate: (self) => {
          const p = self.progress;
          const inRange = p >= enter && p <= leave;
          const pastLeave = p > leave;

          if (inRange && !isVisible) {
            isVisible = true;
            gsap.set(section, { opacity: 1 });
            section.classList.add("visible");
            tl.progress(0).play();
          } else if (inRange && isVisible && !persist) {
            // Fade out smoothly near the end of the range
            if (p >= fadeOutStart) {
              const fadeProgress = 1 - ((p - fadeOutStart) / (leave - fadeOutStart));
              gsap.set(section, { opacity: fadeProgress });
            }
          } else if (!inRange && isVisible && !persist) {
            isVisible = false;
            section.classList.remove("visible");
            tl.pause(0);
            gsap.set(section, { opacity: 0 });
            gsap.set(children, { opacity: 0, y: 0, x: 0, scale: 1, rotation: 0, clearProps: "clipPath" });
          } else if (pastLeave && persist && isVisible) {
            // Keep visible
          } else if (!inRange && !pastLeave && isVisible && persist) {
            isVisible = false;
            section.classList.remove("visible");
            tl.pause(0);
            gsap.set(section, { opacity: 0 });
            gsap.set(children, { opacity: 0, y: 0, x: 0, scale: 1, rotation: 0, clearProps: "clipPath" });
          }
        },
      });
    });
  }

  /* ===== COUNTER ANIMATIONS (one-time count-up) ===== */
  function setupCounters() {
    const animated = new Set();

    document.querySelectorAll(".stat-number").forEach((el) => {
      const target = parseFloat(el.dataset.value);
      const decimals = parseInt(el.dataset.decimals || "0");
      const section = el.closest(".scroll-section");
      const enter = parseFloat(section.dataset.enter) / 100;
      const leave = parseFloat(section.dataset.leave) / 100;

      ScrollTrigger.create({
        trigger: scrollContainer,
        start: "top top",
        end: "bottom bottom",
        onUpdate: (self) => {
          const p = self.progress;
          if (p >= enter && p <= leave && !animated.has(el)) {
            animated.add(el);
            const obj = { val: 0 };
            gsap.to(obj, {
              val: target,
              duration: 1.5,
              ease: "power2.out",
              onUpdate: () => {
                el.textContent = decimals > 0
                  ? obj.val.toFixed(decimals).replace(/\B(?=(\d{3})+(?!\d))/g, ",")
                  : Math.round(obj.val).toLocaleString();
              },
            });
          }
        },
      });
    });
  }

  /* ===== DARK OVERLAY ===== */
  function setupDarkOverlay() {
    const fadeRange = 0.04;
    const zones = [
      { enter: 0.34, leave: 0.48, opacity: 0.9 },   // stats
      { enter: 0.88, leave: 1.0,  opacity: 0.85 },   // CTA
    ];

    ScrollTrigger.create({
      trigger: scrollContainer,
      start: "top top",
      end: "bottom bottom",
      scrub: false,
      onUpdate: (self) => {
        const p = self.progress;
        let maxOpacity = 0;

        for (const zone of zones) {
          let o = 0;
          if (p >= zone.enter - fadeRange && p <= zone.enter) {
            o = ((p - (zone.enter - fadeRange)) / fadeRange) * zone.opacity;
          } else if (p > zone.enter && p < zone.leave) {
            o = zone.opacity;
          } else if (p >= zone.leave && p <= zone.leave + fadeRange) {
            o = zone.opacity * (1 - (p - zone.leave) / fadeRange);
          }
          maxOpacity = Math.max(maxOpacity, o);
        }

        darkOverlay.style.opacity = maxOpacity;
      },
    });
  }

  /* ===== HERO → CANVAS TRANSITION (Crossfade) ===== */
  function setupHeroTransition() {
    ScrollTrigger.create({
      trigger: scrollContainer,
      start: "top top",
      end: "bottom bottom",
      scrub: false,
      onUpdate: (self) => {
        const p = self.progress;

        // Hero fades out
        const heroOpacity = Math.max(0, 1 - p * 15);
        heroSection.style.opacity = heroOpacity;
        if (heroOpacity <= 0) {
          heroSection.style.pointerEvents = "none";
        } else {
          heroSection.style.pointerEvents = "auto";
        }

        // Canvas crossfade reveal
        const fadeStart = 0.005;
        const fadeEnd = 0.07;
        const fadeProgress = Math.min(1, Math.max(0, (p - fadeStart) / (fadeEnd - fadeStart)));
        canvasWrap.style.opacity = fadeProgress;
      },
    });
  }

  /* ===== FRAME-TO-SCROLL BINDING ===== */
  function setupScrollFrames() {
    ScrollTrigger.create({
      trigger: scrollContainer,
      start: "top top",
      end: "bottom bottom",
      scrub: true,
      onUpdate: (self) => {
        const p = self.progress;
        let index;

        if (p <= ANIM_SWITCH_POINT) {
          activeFrames = frames1;
          const localProgress = Math.min((p / ANIM_SWITCH_POINT) * FRAME_SPEED, 1);
          index = Math.min(Math.floor(localProgress * FRAME_COUNT), FRAME_COUNT - 1);
        } else {
          activeFrames = frames2;
          const localProgress = Math.min(((p - ANIM_SWITCH_POINT) / (1 - ANIM_SWITCH_POINT)) * FRAME_SPEED, 1);
          index = Math.min(Math.floor(localProgress * FRAME_COUNT), FRAME_COUNT - 1);
        }

        // Re-sample bg color on animation switch
        if (activeFrames !== prevActiveFrames) {
          prevActiveFrames = activeFrames;
          const firstFrame = activeFrames[0];
          if (firstFrame) {
            try { bgColor = sampleBgColor(firstFrame); } catch (e) {}
          }
        }

        if (index !== currentFrame) {
          currentFrame = index;
          requestAnimationFrame(() => drawFrame(currentFrame));
        }
      },
    });
  }

  /* ===== LENIS SMOOTH SCROLL ===== */
  function setupLenis() {
    lenis = new Lenis({
      duration: 1.2,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
    });

    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add((time) => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
    lenis.scrollTo(0, { immediate: true });
  }

  /* ===== HIDE FIXED ELEMENTS WHEN BELOW-FOLD IS REACHED ===== */
  function setupBelowFoldTransition() {
    ScrollTrigger.create({
      trigger: ".below-fold",
      start: "top bottom",
      end: "top top",
      scrub: true,
      onUpdate: (self) => {
        const p = self.progress;
        // Fade out canvas and overlays as below-fold scrolls into view
        canvasWrap.style.opacity = 1 - p;
        darkOverlay.style.opacity = darkOverlay.style.opacity * (1 - p);
      },
      onEnter: () => {
        canvasWrap.style.visibility = "hidden";
      },
      onLeaveBack: () => {
        canvasWrap.style.visibility = "visible";
      },
    });
  }

  /* ===== BELOW-FOLD ENTRANCE ANIMATIONS ===== */
  function setupBelowFoldAnimations() {
    const bfSections = document.querySelectorAll(".bf-section");
    bfSections.forEach((section) => {
      const children = section.querySelectorAll(
        ".section-label, .bf-heading, .bf-subtext, .gameplay-card, .feature-card, .gallery-item, .spec-row, .bf-price, .cta-button, .bf-heading-large"
      );

      gsap.fromTo(children,
        { y: 40, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          stagger: 0.08,
          duration: 0.7,
          ease: "power2.out",
          scrollTrigger: {
            trigger: section,
            start: "top 80%",
            once: true,
          },
        }
      );
    });
  }

  /* ===== INIT ===== */
  async function init() {
    sizeCanvas();
    window.addEventListener("resize", () => {
      sizeCanvas();
      positionSections();
    });

    // Load frames
    await loadFrames();

    // Draw first frame
    activeFrames = frames1;
    prevActiveFrames = frames1;
    if (frames1[0]) {
      currentFrame = 0;
      bgColor = sampleBgColor(frames1[0]);
      drawFrame(0);
    }

    // Hide loader
    loader.classList.add("hidden");

    // Setup everything
    setupLenis();
    gsap.registerPlugin(ScrollTrigger);

    positionSections();
    setupHeroTransition();
    setupScrollFrames();
    setupSectionAnimations();
    setupCounters();
    setupDarkOverlay();
    setupBelowFoldTransition();
    setupBelowFoldAnimations();
  }

  // Go
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();

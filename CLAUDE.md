# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

---

## Development Commands

```bash
# Serve locally (required — frames won't load over file://)
npx serve .
# or
python -m http.server 8000

# Deploy to Netlify (site: corsairaidan.netlify.app)
npx netlify deploy --prod --dir .

# Extract frames from a video (ffmpeg must be on PATH)
# Note: output path must avoid spaces or use /tmp/ as intermediate — ffmpeg webp output fails on Windows paths with spaces
ffmpeg -i animation.mp4 -c:v libwebp -quality 85 /tmp/frames/frame_%04d.webp
# Then copy to project: cp /tmp/frames/* frames/assembly/

# Count extracted frames
ls frames/assembly/ | wc -l
```

## Skill

Use the **`/video-to-website`** skill when building the scroll animation. The skill file is at `.claude/skills/video-to-website/SKILL.md` and contains the complete implementation pattern (Lenis, GSAP, canvas renderer, section animations).

---

## Project Overview

Corsair product landing page demo for the **Galleon 100 SD** mechanical gaming keyboard. Scroll-driven frame-by-frame animation (Apple-style product reveal) with dual animation sequences, followed by below-fold content sections.

**Tagline**: "A New Era of Input."

---

## Architecture

Single-page vanilla site. No bundler, no framework.

```
index.html          — All sections: hero, canvas, scroll sections, below-fold content
css/style.css       — Dark theme, Corsair branding, side-aligned text zones, responsive
js/app.js           — Lenis smooth scroll, GSAP/ScrollTrigger, canvas frame renderer
```

**CDN dependencies** (loaded in index.html, this order):
1. Lenis (smooth scroll)
2. GSAP
3. ScrollTrigger

### Two-Part Page Structure

The page has two distinct parts:

1. **Scroll-driven animation** (`#scroll-container`, `2000vh` desktop / `1400vh` mobile) — fixed-position canvas + fixed text overlays controlled by scroll progress percentage. Canvas occupies right 2/3, text overlays in left 1/3.
2. **Below-fold content** (`.below-fold`, `z-index: 10`) — normal document flow sections that appear after the animation. Canvas fades out and hides (`visibility: hidden`) as below-fold enters viewport via `setupBelowFoldTransition()`.

### Scroll Animation Pipeline

Frames preloaded as Image objects → canvas renders current frame using "padded cover mode" (`IMAGE_SCALE 0.80`) → frame index mapped to scroll position via `FRAME_SPEED` multiplier (1.5) → sections are `position: fixed` overlays that fade in/out based on `data-enter`/`data-leave` attributes (0-100 percentage values). Text stays fixed in the viewport while frames advance — the text does NOT scroll with the page.

### Dual Animation System

- **0–50% scroll**: Assembly animation (`frames/assembly/`, 121 frames) — exploded keyboard assembles with RGB lighting
- **50–100% scroll**: LCD zoom animation (`frames/lcd_zoom/`, 121 frames) — front view zooms into Stream Deck LCD/knobs
- Hard cut at `ANIM_SWITCH_POINT = 0.50`, background color re-sampled on switch

### Layout

- **Canvas**: Fixed, right-aligned, 66.666vw width (right 2/3 of viewport)
- **Text sections**: Fixed position, left-aligned in left 1/3 (~4vw to 30vw), with yellow left-border accent
- **Hero → Canvas transition**: Simple crossfade (opacity 0→1)
- **Dark overlay**: Two zones for stats and CTA sections
- **Below-fold**: Gameplay videos (2×2 grid), use-case images (2×2 grid), final CTA with dim background product image
- **Mobile**: Canvas goes full-width, text gets backdrop blur overlay, grids collapse to single column
- **No loader bar** — frames load silently in the background; hero shows immediately

### Section Timing (data-enter / data-leave)

Sections must NOT overlap. Maintain gaps between adjacent sections to prevent ghosting.

| Section | Enter | Leave | Animation |
|---------|-------|-------|-----------|
| Sound Dampening (001) | 4 | 18 | fade-up |
| MLX Pulse Switches (002) | 20 | 30 | slide-left |
| Stats | 34 | 48 | stagger-up |
| Competitive-Grade Speed (003) | 50 | 62 | scale-up |
| Built-In Stream Deck (004) | 64 | 86 | slide-left |
| CTA | 88 | 100 | fade-up (persist) |

### Key JS Patterns

- **`gsap.fromTo()`** — Must use `fromTo`, not `from`, because children are pre-set to `opacity: 0`. Using `from` would animate from 0 to 0.
- **Section animations**: Use `back.out(1.2)` easing for spring-like feel (except `clip-reveal` which uses `power4.inOut`)
- **Counter animations**: One-time count-up triggered when stats section becomes visible; numbers stay at final value permanently
- **Scroll container**: `2000vh` desktop, `1400vh` mobile
- **Scroll to top on refresh**: `scrollRestoration = "manual"` + `scrollTo(0, 0)` at script start, plus `lenis.scrollTo(0, { immediate: true })` after Lenis init
- **Fade-out**: Sections fade out over the last 4% of their range before `data-leave`
- **Below-fold animations**: `gsap.fromTo()` with `scrollTrigger` using `once: true` — elements fade-up on first scroll into view

## Assets

### Product Images — `Galleon Photos/`

All 3840×3840 RGBA PNGs. **These have transparent backgrounds** — must be flattened onto black before using as AI video generation input. Flattened versions (1920×1080, RGB, no alpha) go in `Galleon Photos/flattened/`. Gallery-optimized JPGs in `Galleon Photos/gallery/`.

| File | Description |
|------|-------------|
| `Galleon_EXPLODED_4K.png` | Exploded view — assembly animation start frame |
| `Galleon_Front_4k.png` | Front view, RGB lit — assembly animation end frame |
| `Galleon_LCD_4k.png` | LCD close-up — LCD zoom animation end frame |
| `Galleon_LEFT_4k.png` | Left side angle |
| `Galleon_Right_4k.png` | Right side angle |
| `Galleon_TOP_4K.png` | Top-down view |
| `Galleon_TOP_palmrest_4K.png` | Top-down with palm rest |
| `Gelleon_FrontRight_4k.png` | Front-right angle (note typo: "Gelleon") — used as final CTA background |

### Animation Frames — `frames/`

- `frames/assembly/` — 121 frames (1280×720 webp). Exploded → assembled with RGB lighting up.
- `frames/lcd_zoom/` — 121 frames (1280×720 webp). Front view → cinematic zoom into Stream Deck LCD/knobs.

Source videos: `Animation_One.mp4` and `Animation_Two.mp4` in project root.

### Gameplay Videos — `videos/`

Webm clips showing Stream Deck profiles in action, used in the below-fold "Streamline Your Play" section:
- `cyberpunk2077_video.webm` (Action RPG)
- `helldivers_video.webm` (Shooters)
- `mmorpg_wow_video.webm` (MMORPG)
- `starcitizen_video.webm` (Simulation)

### Use-Case Images — `images/`

Used in the below-fold "Go Beyond the Game" section:
- `media.avif`, `voice-comm.webp`, `system-stats.webp`, `streaming.webp`

### Other Assets

- `CORSAIR_Brand_Book_LITEv15c.pdf` — Official Corsair brand guidelines
- `Saira.zip` — Saira font family (Corsair's brand font)
- `favicon.png` — Site favicon
- `Firecrawl/` — Scraped Corsair website content (general site nav, not Galleon-specific)

---

## Product Information

### Corsair Galleon 100 SD

- **Full Name**: CORSAIR GALLEON 100 SD Stream Deck-Integrated Mechanical Keyboard
- **Price**: $349.99
- **Tagline**: "A New Era of Input."

### Key Features

1. **Competitive-Grade Speed** — 8,000 Hz hyperpolling, FlashTap SOCD support
2. **Sound Dampening** — Aluminum top case, gasket mount, 6 layers sound-dampening foam
3. **MLX Pulse Switches** — Pre-lubed linear, 45g, 2.0mm actuation, hot-swappable (3/5-pin)
4. **Built-In Stream Deck** — 12 LCD keys (3×4), 5" display (720×1280), 2 programmable rotary knobs
5. **PBT Double-Shot Keycaps** — Cherry profile, matte textured

---

## Brand Guidelines (as implemented)

- **Accent Color**: Corsair Yellow `#ECE81A`
- **Background**: Pure black `#000000` — renders have black backgrounds, site must blend seamlessly
- **Text Primary**: White `#FFFFFF`
- **Text Secondary**: `#C1C6C8`
- **Text Muted**: `#666666`
- **Font**: Saira (variable font, `wdth` 125 for display headings, weight 700; normal width weight 300 for body)
- **Tone**: Premium, confident, technically precise. Direct feature-first language, not flowery.
- **Full brand guidelines**: See `CORSAIR_Brand_Book_LITEv15c.pdf`

---

## Video Generation

Videos generated via **Kie.ai** using **Kling 2.1 Pro**. Input images must be:
- Flattened onto solid black (no transparency)
- 1920×1080 (16:9)
- PNG format, under 10MB

Both animations are 5 seconds, 1280×720, 24fps, 121 frames each.

---

## Deployment

- **Live URL**: https://corsairaidan.netlify.app
- **Deploy**: `npx netlify deploy --prod --dir .` (deploys directly from local files)
- Frames folder and video/image assets MUST be included — #1 deployment gotcha

---

## Quality Checklist

- [ ] Pure black background blends seamlessly with product renders
- [ ] Scroll animation is smooth (no jank, no frame skipping)
- [ ] Text is highly legible against dark background
- [ ] Feature sections don't clip or appear off-screen
- [ ] All frames load correctly (242 total across both animations)
- [ ] Frames are included in any deployment push
- [ ] CTA buttons link to Corsair product page
- [ ] Below-fold videos play (autoplay, loop, muted)
- [ ] Canvas hides properly when scrolling into below-fold content
- [ ] Site feels premium — not generic AI slop
- [ ] Mobile responsive (at minimum, content is accessible)

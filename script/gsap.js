/* ═══════════════════════════════════════════════════════════════
   IBDIC — Scroll-driven hero with cross-dissolve transition
   Production build — all known bugs fixed, strict-mode safe
═══════════════════════════════════════════════════════════════ */
'use strict';

if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
window.scrollTo(0, 0);
gsap.registerPlugin(ScrollTrigger, ScrollToPlugin);

/* ─────────────────────────────────────────────────────────────
   CONFIG
───────────────────────────────────────────────────────────── */
const SCROLL_DISTANCE    = 4000;
const CONTENT_MILESTONES = [0, 0.25, 0.52, 0.78];
const DISSOLVE_START     = 0.92;
const SCRUB_SPEED        = 0.4;

/* ─────────────────────────────────────────────────────────────
   DOM REFS — all declared explicitly, no implicit globals
───────────────────────────────────────────────────────────── */
const stageWrap   = document.getElementById('stageWrap');
const hero        = document.getElementById('hero');
const video       = document.getElementById('heroVideo');
const nextSec     = document.getElementById('nextSection');
const mainNav     = document.getElementById('mainNav');           // FIX: explicit ref
const heroContent = nextSec.querySelector('.hero-content');
const slides      = document.querySelectorAll('.content-slide');
const dotWraps    = document.querySelectorAll('.dot-wrap');
const dotFills    = [0, 1, 2, 3].map(i => document.getElementById(`dotFill${i}`));
const muteBtn     = document.getElementById('muteBtn');
const skipBtn     = document.getElementById('skipBtn');
const scrollHint  = document.getElementById('scrollHint');

/* ─────────────────────────────────────────────────────────────
   STATE
───────────────────────────────────────────────────────────── */
let currentSlide  = 0;
let scrollTrig    = null;
let onNextSection = false;
let transitioning = false;
let lastTouchY    = 0;
let stInitialised = false; // guard against double-init on slow video load

/* ─────────────────────────────────────────────────────────────
   INITIAL STATES
   — heroContent hidden (opacity + y), pointerEvents via set()
   — nextSec hidden
   — mainNav fully visible
───────────────────────────────────────────────────────────── */
gsap.set(heroContent, { opacity: 0, y: 28 });
heroContent.style.pointerEvents = 'none';       // FIX: never via gsap.to()

nextSec.style.opacity    = '0';
nextSec.style.pointerEvents = 'none';

video.muted = true;
video.pause();

/* ─────────────────────────────────────────────────────────────
   HELPERS
───────────────────────────────────────────────────────────── */
function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

function getSlideIdx(p) {
    let idx = 0;
    CONTENT_MILESTONES.forEach((m, i) => { if (p >= m) idx = i; });
    return idx;
}

/* ─────────────────────────────────────────────────────────────
   CROSS-DISSOLVE
   Drives hero + nextSec + nav opacity from a single t (0→1)
───────────────────────────────────────────────────────────── */
function applyDissolve(t) {
    const c = clamp(t, 0, 1);
    hero.style.opacity    = String(1 - c);
    nextSec.style.opacity = String(c);
    mainNav.style.opacity = String(1 - c);      // fades with hero, returns with it
}

/* ─────────────────────────────────────────────────────────────
   REVEAL HERO-CONTENT
   Called only after commit/skip dissolve is fully complete.
   Dissolve effect: opacity 0→1 + y offset + blur 0→none
───────────────────────────────────────────────────────────── */
function revealHeroContent() {
    heroContent.style.pointerEvents = 'auto';   // FIX: set directly, not via tween
    gsap.fromTo(heroContent,
        { opacity: 0, y: 28, filter: 'blur(8px)' },
        { opacity: 1, y: 0,  filter: 'blur(0px)', duration: 0.5, ease: 'power3.out' }
    );
}

function hideHeroContent() {
    heroContent.style.pointerEvents = 'none';
    gsap.to(heroContent, { opacity: 0, y: 28, filter: 'blur(8px)', duration: 0.35, ease: 'power2.in' });
}

/* ─────────────────────────────────────────────────────────────
   SCROLL TRIGGER INIT
   Guard: only creates once per session; retries on metadata.
───────────────────────────────────────────────────────────── */
function initScrollTrigger() {
    if (stInitialised || scrollTrig) return;
    if (!video.duration || isNaN(video.duration)) return;  // metadata not ready yet

    stInitialised = true;

    scrollTrig = ScrollTrigger.create({
        id           : 'heroST',
        trigger      : stageWrap,
        start        : 'top top',
        end          : `+=${SCROLL_DISTANCE}`,
        pin          : true,
        anticipatePin: 1,
        scrub        : SCRUB_SPEED,
        onUpdate(self) {
            if (onNextSection || transitioning) return;
            const p = self.progress;

            // Scrub video
            video.currentTime = p * video.duration;

            updateSlides(p);
            updateDots(p);

            // Scroll hint
            const showHint = p < 0.02;
            scrollHint.style.opacity       = showHint ? '1' : '0';
            scrollHint.style.pointerEvents = showHint ? 'auto' : 'none';

            // Dissolve zone
            if (p >= DISSOLVE_START) {
                const t = (p - DISSOLVE_START) / (1 - DISSOLVE_START);
                applyDissolve(t);
                if (t >= 0.999) commitToNextSection();  // single call guarded inside
            } else {
                hero.style.opacity    = '1';
                nextSec.style.opacity = '0';
                mainNav.style.opacity = '1';
            }
        }
    });
}

/* FIX: dual-path init — covers both fast and slow video loads */
if (video.readyState >= 1) {
    video.currentTime = 0.001;
    initScrollTrigger();
}
video.addEventListener('loadedmetadata', () => {
    video.currentTime = 0.001;
    initScrollTrigger();   // no-op if already done via readyState
}, { once: true });

/* ─────────────────────────────────────────────────────────────
   COMMIT — lock into Section 2
   FIX: double-entry fully blocked; nav fades back in via tween
───────────────────────────────────────────────────────────── */
function commitToNextSection() {
    if (onNextSection || transitioning) return;
    onNextSection = true;
    transitioning = true;

    // Hard-set final states
    hero.style.opacity          = '0';
    hero.style.pointerEvents    = 'none';
    nextSec.style.opacity       = '1';
    nextSec.style.pointerEvents = 'auto';

    // Nav always stays in DOM — fade it back in smoothly
    gsap.to(mainNav, { opacity: 1, duration: 0.55, ease: 'power2.out',
        onComplete() {
            mainNav.style.pointerEvents = 'auto';
        }
    });

    // Kill ST and reset scroll so content below stageWrap is reachable
    if (scrollTrig) { scrollTrig.kill(); scrollTrig = null; stInitialised = false; }
    window.scrollTo(0, 0);

    revealHeroContent();

    transitioning = false;
    attachReturnListeners();
}

/* ─────────────────────────────────────────────────────────────
   SKIP — animated dissolve (time-driven, not scroll-driven)
   FIX: scroll reset moved to AFTER the dissolve tween starts
───────────────────────────────────────────────────────────── */
function doSkip() {
    if (onNextSection || transitioning) return;
    transitioning = true;

    if (scrollTrig) { scrollTrig.kill(); scrollTrig = null; stInitialised = false; }
    hero.style.pointerEvents = 'none';

    const proxy = { t: 0 };
    gsap.to(proxy, {
        t       : 1,
        duration: 1.2,
        ease    : 'power2.inOut',
        onStart() {
            window.scrollTo(0, 0);  // FIX: reset inside tween start, not before
        },
        onUpdate() {
            applyDissolve(proxy.t);
        },
        onComplete() {
            onNextSection               = true;
            nextSec.style.pointerEvents = 'auto';

            gsap.to(mainNav, { opacity: 1, duration: 0.55, ease: 'power2.out',
                onComplete() { mainNav.style.pointerEvents = 'auto'; }
            });

            transitioning = false;
            revealHeroContent();
            attachReturnListeners();
        }
    });
}

/* ─────────────────────────────────────────────────────────────
   RETURN — scroll-up from Section 2 back to hero
   FIX: pointerEvents managed correctly throughout
   FIX: ScrollTrigger.refresh() called before reading .start/.end
   FIX: scrollHint restored only if user scrolls back to p < 0.02
───────────────────────────────────────────────────────────── */
function doReturn() {
    if (!onNextSection || transitioning) return;
    transitioning = true;
    detachReturnListeners();

    hideHeroContent();

    // Nav stays interactive — just let applyDissolve drive its opacity
    mainNav.style.pointerEvents = 'auto';

    const proxy = { t: 1 };
    gsap.to(proxy, {
        t       : 0,
        duration: 1.2,
        ease    : 'power2.inOut',
        onUpdate() { applyDissolve(proxy.t); },
        onComplete() {
            onNextSection = false;

            // Hard-set final states for hero
            hero.style.opacity          = '1';
            hero.style.pointerEvents    = 'auto';
            nextSec.style.opacity       = '0';
            nextSec.style.pointerEvents = 'none';
            mainNav.style.opacity       = '1';

            // Reset slides to first
            resetSlides();

            // Place video at last frame — scrubs backward as user scrolls up
            video.currentTime = video.duration;

            // scrollHint stays hidden — onUpdate will show it once p < 0.02
            scrollHint.style.opacity       = '0';
            scrollHint.style.pointerEvents = 'none';

            // Kill any stale trigger
            if (scrollTrig) { scrollTrig.kill(); scrollTrig = null; }
            stInitialised = false;

            // FIX: use rAF + ScrollTrigger.refresh() before reading .start/.end
            requestAnimationFrame(() => {
                initScrollTrigger();

                requestAnimationFrame(() => {
                    ScrollTrigger.refresh();  // ensure pin spacer dimensions settled

                    const st = ScrollTrigger.getById('heroST');
                    if (st) {
                        const returnY = st.start + DISSOLVE_START * (st.end - st.start);
                        window.scrollTo(0, returnY);
                    }
                    transitioning = false;
                });
            });
        }
    });
}

/* ─────────────────────────────────────────────────────────────
   SLIDE RESET HELPER — extracted for reuse
───────────────────────────────────────────────────────────── */
function resetSlides() {
    currentSlide = 0;
    slides.forEach((s, i) => {
        const active = i === 0;
        s.classList.toggle('active', active);
        gsap.set(s, {
            opacity: active ? 1 : 0,
            y      : active ? 0 : 32,
            filter : active ? 'blur(0px)' : 'blur(6px)'
        });
    });
    dotWraps.forEach((d, i) => {
        d.classList.remove('active', 'done');
        if (i === 0) d.classList.add('active');
    });
    dotFills.forEach((f, i) => {
        f.style.opacity    = i === 0 ? '1' : '0';
        f.style.background = 'conic-gradient(rgba(255,255,255,.85) 0%,transparent 0%)';
    });
}

/* ─────────────────────────────────────────────────────────────
   SCROLL-UP DETECTION on Section 2
───────────────────────────────────────────────────────────── */
function onWheel(e) {
    if (window.scrollY === 0 && e.deltaY < -10) doReturn();
}
function onTouchStart(e) { lastTouchY = e.touches[0].clientY; }
function onTouchEnd(e) {
    const delta = lastTouchY - e.changedTouches[0].clientY;
    if (window.scrollY === 0 && delta < 0) doReturn();
}

function attachReturnListeners() {
    window.addEventListener('wheel',      onWheel,      { passive: true });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchend',   onTouchEnd,   { passive: true });
}
function detachReturnListeners() {
    window.removeEventListener('wheel',      onWheel);
    window.removeEventListener('touchstart', onTouchStart);
    window.removeEventListener('touchend',   onTouchEnd);
}

/* ─────────────────────────────────────────────────────────────
   MUTE TOGGLE
   FIX: nsMuteBtn removed — no such ID in HTML
───────────────────────────────────────────────────────────── */
function toggleMute() {
    video.muted = !video.muted;
    muteBtn.textContent = video.muted ? '🔇' : '🔊';
    gsap.fromTo(muteBtn, { scale: 0.85 }, { scale: 1, duration: 0.22, ease: 'back.out(2)' });
}
muteBtn.addEventListener('click', toggleMute);

/* ─────────────────────────────────────────────────────────────
   SKIP BUTTON
───────────────────────────────────────────────────────────── */
skipBtn.addEventListener('click', doSkip);

/* ─────────────────────────────────────────────────────────────
   DOT CLICK NAVIGATION
   FIX: reads live trigger via getById() at click time
───────────────────────────────────────────────────────────── */
dotWraps.forEach((d, i) => {
    d.addEventListener('click', () => {
        if (onNextSection || transitioning) return;
        const st = ScrollTrigger.getById('heroST');
        if (!st) return;

        const targetY = st.start + CONTENT_MILESTONES[i] * (st.end - st.start);
        gsap.to(window, {
            scrollTo: { y: targetY, autoKill: false },
            duration : 0.9,
            ease     : 'power3.inOut'
        });
    });
});

/* ─────────────────────────────────────────────────────────────
   SLIDE UPDATES
───────────────────────────────────────────────────────────── */
function updateSlides(p) {
    const idx = getSlideIdx(p);
    if (idx === currentSlide) return;

    const card    = document.querySelector('.content-card');
    const current = slides[currentSlide];
    const next    = slides[idx];

    gsap.killTweensOf(card);
    gsap.killTweensOf(current);
    gsap.killTweensOf(next);

    gsap.to(card, {
        opacity : 0,
        y       : -28,
        scale   : 0.96,
        filter  : 'blur(10px)',
        duration: 0.45,
        ease    : 'power2.inOut',
        onComplete() {
            current.classList.remove('active');
            gsap.set(current, { opacity: 0, y: 0, filter: 'blur(6px)' });

            next.classList.add('active');
            gsap.set(next,    { opacity: 1, y: 0, filter: 'blur(0px)' });

            gsap.fromTo(card,
                { opacity: 0, y: 28, scale: 0.96, filter: 'blur(10px)' },
                { opacity: 1, y: 0,  scale: 1,    filter: 'blur(0px)', duration: 0.6, ease: 'power3.out' }
            );
        }
    });

    currentSlide = idx;
}

/* ─────────────────────────────────────────────────────────────
   DOT UPDATES (conic-gradient progress ring)
───────────────────────────────────────────────────────────── */
function updateDots(p) {
    const ai = getSlideIdx(p);

    dotWraps.forEach((d, i) => {
        d.classList.toggle('active', i === ai);
        d.classList.toggle('done',   i < ai);
    });

    const s   = CONTENT_MILESTONES[ai];
    const e   = ai < CONTENT_MILESTONES.length - 1 ? CONTENT_MILESTONES[ai + 1] : 1.0;
    const pct = clamp((p - s) / (e - s), 0, 1) * 100;

    dotFills.forEach((f, i) => {
        if (i === ai) {
            f.style.opacity    = '1';
            f.style.background = `conic-gradient(rgba(255,255,255,.85) ${pct}%,transparent ${pct}%)`;
        } else {
            f.style.opacity = '0';
        }
    });
}
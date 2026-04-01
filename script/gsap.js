
/* ═══════════════════════════════════════════════════════════════
   IBDIC — Cross-dissolve transition system
   Hero (z-index 2) dissolves into nextSection (z-index 1)
   Both sections are absolute inside #stageWrap which is pinned.
   No black cover needed — both are visible simultaneously.
═══════════════════════════════════════════════════════════════ */
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
window.scrollTo(0, 0);
gsap.registerPlugin(ScrollTrigger, ScrollToPlugin);

/* ── CONFIG ── */
const SCROLL_DISTANCE    = 4000;
const CONTENT_MILESTONES = [0, 0.25, 0.52, 0.78];
const DISSOLVE_START     = 0.92; // last 8% of story = dissolve zone

/* ── REFS ── */
const stageWrap  = document.getElementById('stageWrap');
const hero       = document.getElementById('hero');
const video      = document.getElementById('heroVideo');
const nextSec    = document.getElementById('nextSection');
const slides     = document.querySelectorAll('.content-slide');
const dotWraps   = document.querySelectorAll('.dot-wrap');
const dotFills   = [0,1,2,3].map(i => document.getElementById(`dotFill${i}`));
const muteBtn    = document.getElementById('muteBtn');
const nsMuteBtn  = document.getElementById('nsMuteBtn');
const skipBtn    = document.getElementById('skipBtn');
const scrollHint = document.getElementById('scrollHint');

/* ── STATE ── */
let currentSlide  = 0;
let scrollTrig    = null;
let onNextSection = false;  // fully committed to Section 2
let transitioning = false;  // guard
let lastTouchY    = 0;

/* ── VIDEO INIT ── */
video.muted = true;
video.pause();

/* ════════════════════════════════════════════════════════════
   SCROLL TRIGGER — pins stageWrap, scrubs video + dissolve
════════════════════════════════════════════════════════════ */
function initScrollTrigger() {
    if (scrollTrig) return;
    if (!video.duration || isNaN(video.duration)) return;

    scrollTrig = ScrollTrigger.create({
        trigger      : stageWrap,
        start        : 'top top',
        end          : `+=${SCROLL_DISTANCE}`,
        pin          : true,
        anticipatePin: 1,
        scrub        : 1.2,
        onUpdate(self) {
            if (onNextSection) return;
            const p = self.progress;

            // Drive video
            video.currentTime = p * video.duration;

            // Drive slides + dots
            updateSlides(p);
            updateDots(p);

            // Hide scroll hint once scrolled
            scrollHint.style.opacity      = p > 0.02 ? '0' : '1';
            scrollHint.style.pointerEvents = p > 0.02 ? 'none' : 'auto';

            // Cross-dissolve zone: last 8%
            if (p >= DISSOLVE_START) {
                const t = (p - DISSOLVE_START) / (1 - DISSOLVE_START); // 0 → 1
                applyDissolve(t);
                if (t >= 0.999) commitToNextSection();
            } else {
                // Reset if user scrolls back into story
                hero.style.opacity    = '1';
                nextSec.style.opacity = '0';
                mainNav.style.opacity = '1';
            }
        }
    });
}

video.addEventListener('loadedmetadata', () => { video.currentTime = 0.001; initScrollTrigger(); });
if (video.readyState >= 1) { video.currentTime = 0.001; initScrollTrigger(); }

/* ════════════════════════════════════════════════════════════
   CROSS-DISSOLVE — sets opacities directly from scroll
   Hero fades out, nextSection fades in simultaneously.
   Both visible at the same time = true dissolve.
════════════════════════════════════════════════════════════ */
function applyDissolve(t) {
    const c = Math.max(0, Math.min(1, t));
    hero.style.opacity    = String(1 - c);
    nextSec.style.opacity = String(c);
    // Also fade the hero navbar out, nextSec has its own nav
    //mainNav.style.opacity = String(1 - c);
}

/* ════════════════════════════════════════════════════════════
   COMMIT — lock into Section 2, free scroll for content below
════════════════════════════════════════════════════════════ */
function commitToNextSection() {
    if (onNextSection || transitioning) return;
    onNextSection = true;
    transitioning = true;

    hero.style.opacity       = '0';
    hero.style.pointerEvents = 'none';
    nextSec.style.opacity    = '1';
    mainNav.style.opacity    = '0';
    mainNav.style.pointerEvents = 'none';

    // Kill ST + reset scroll so content below stageWrap is reachable
    if (scrollTrig) { scrollTrig.kill(); scrollTrig = null; }
    window.scrollTo(0, 0);

    transitioning = false;
    attachReturnListeners();
}

/* ════════════════════════════════════════════════════════════
   SKIP BUTTON — animated dissolve (same feel, time-driven)
════════════════════════════════════════════════════════════ */
function doSkip() {
    if (onNextSection || transitioning) return;
    transitioning = true;

    if (scrollTrig) { scrollTrig.kill(); scrollTrig = null; }
    window.scrollTo(0, 0);
    hero.style.pointerEvents = 'none';

    // Tween a proxy value and call applyDissolve on each frame
    const proxy = { t: 0 };
    gsap.to(proxy, {
        t       : 1,
        duration: 1.2,
        ease    : 'power2.inOut',
        onUpdate() { applyDissolve(proxy.t); },
        onComplete() {
            onNextSection = true;
            mainNav.style.pointerEvents = 'none';
            transitioning = false;
            attachReturnListeners();
        }
    });
}

/* ════════════════════════════════════════════════════════════
   RETURN — scroll-up on Section 2 dissolves back to hero
════════════════════════════════════════════════════════════ */
function doReturn() {
    if (!onNextSection || transitioning) return;
    transitioning = true;
    detachReturnListeners();

    hero.style.pointerEvents    = 'auto';
    mainNav.style.pointerEvents = 'auto';

    const proxy = { t: 1 }; // start fully on nextSection
    gsap.to(proxy, {
        t       : 0,
        duration: 1.2,
        ease    : 'power2.inOut',
        onUpdate() { applyDissolve(proxy.t); },
        onComplete() {
            onNextSection         = false;
            hero.style.opacity    = '1';
            nextSec.style.opacity = '0';
            mainNav.style.opacity = '1';

            // Reset slides
            currentSlide = 0;
            slides.forEach((s, i) => {
                const active = i === 0;
                s.classList.toggle('active', active);
                gsap.set(s, {
                    opacity: active ? 1 : 0,
                    y      : active ? 0 : 32,
                    filter : active ? 'blur(0)' : 'blur(6px)'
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

            // Rewind video + scroll + re-init ST
            video.currentTime = 0.001;
            scrollHint.style.opacity      = '1';
            scrollHint.style.pointerEvents = 'auto';
            window.scrollTo(0, 0);
            if (scrollTrig) { scrollTrig.kill(); scrollTrig = null; }
            requestAnimationFrame(() => {
                initScrollTrigger();
                transitioning = false;
            });
        }
    });
}

/* ════════════════════════════════════════════════════════════
   SCROLL-UP DETECTION on Section 2
════════════════════════════════════════════════════════════ */
function onWheel(e) {
    if (window.scrollY === 0 && e.deltaY < -10) doReturn();   //this was 0 but it was so smooth
}
function onTouchStart(e) { lastTouchY = e.touches[0].clientY; }
function onTouchEnd(e) {
    const delta = lastTouchY - e.changedTouches[0].clientY;
    if (window.scrollY === 0 && delta < 0) doReturn();      //this was -30 but it was so smooth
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

/* ════════════════════════════════════════════════════════════
   CONTROLS
════════════════════════════════════════════════════════════ */
skipBtn.addEventListener('click', doSkip);

function toggleMute() {
    video.muted = !video.muted;
    const icon = video.muted ? '🔇' : '🔊';
    muteBtn.textContent   = icon;
    nsMuteBtn.textContent = icon;
    gsap.fromTo(muteBtn, { scale: 0.88 }, { scale: 1, duration: 0.22, ease: 'back.out(2)' });
}
muteBtn.addEventListener('click',   toggleMute);
nsMuteBtn.addEventListener('click', toggleMute);

/* ════════════════════════════════════════════════════════════
   DOT CLICK NAVIGATION
════════════════════════════════════════════════════════════ */
dotWraps.forEach((d, i) => {
    d.addEventListener('click', () => {
        if (!scrollTrig || onNextSection) return;
        const targetY = scrollTrig.start + (scrollTrig.end - scrollTrig.start) * CONTENT_MILESTONES[i];
        gsap.to(window, { scrollTo: { y: targetY, autoKill: false }, duration: 1.0, ease: 'power3.inOut' });
    });
});

/* ════════════════════════════════════════════════════════════
   SLIDE UPDATES
════════════════════════════════════════════════════════════ */
function getSlideIdx(p) {
    let idx = 0;
    CONTENT_MILESTONES.forEach((m, i) => { if (p >= m) idx = i; });
    return idx;
}

// function updateSlides(p) {
//     const idx = getSlideIdx(p);
//     if (idx === currentSlide) return;

//     const out = slides[currentSlide];
//     gsap.killTweensOf(out);
//     gsap.to(out, {
//         opacity: 0, y: -20, filter: 'blur(8px)',
//         duration: 0.4, ease: 'power2.in',
//         onComplete() { out.classList.remove('active'); gsap.set(out, { y: 0 }); }
//     });

//     const ins = slides[idx];
//     ins.classList.add('active');
//     gsap.killTweensOf(ins);
//     gsap.fromTo(ins,
//         { opacity: 0, y: 32, filter: 'blur(8px)' },
//         { opacity: 1, y: 0, filter: 'blur(0px)', duration: 0.5, ease: 'power3.out', delay: 0.06 }
//     );
//     currentSlide = idx;
// }


function updateSlides(p) {
    const idx = getSlideIdx(p);
    if (idx === currentSlide) return;

    const card = document.querySelector('.content-card');
    const current = slides[currentSlide];
    const next = slides[idx];

    gsap.killTweensOf(card);
    gsap.killTweensOf(current);
    gsap.killTweensOf(next);

    // Animate full card out
    gsap.to(card, {
        opacity: 0,
        y: -30,
        scale: 0.96,
        filter: 'blur(10px)',
        duration: 0.5,
        ease: 'power2.inOut',
        onComplete() {
            // Hide old slide
            current.classList.remove('active');
            gsap.set(current, {
                opacity: 0,
                y: 0,
                filter: 'blur(6px)'
            });

            // Show new slide
            next.classList.add('active');
            gsap.set(next, {
                opacity: 1,
                y: 0,
                filter: 'blur(0px)'
            });

            // Animate full card in
            gsap.fromTo(card,
                {
                    opacity: 0,
                    y: 30,
                    scale: 0.96,
                    filter: 'blur(10px)'
                },
                {
                    opacity: 1,
                    y: 0,
                    scale: 1,
                    filter: 'blur(0px)',
                    duration: 0.65,
                    ease: 'power3.out'
                }
            );
        }
    });

    currentSlide = idx;
}




/* ════════════════════════════════════════════════════════════
   DOT UPDATES (with conic-gradient progress ring)
════════════════════════════════════════════════════════════ */
function updateDots(p) {
    const ai = getSlideIdx(p);
    dotWraps.forEach((d, i) => {
        d.classList.remove('active', 'done');
        if      (i < ai)   d.classList.add('done');
        else if (i === ai) d.classList.add('active');
    });
    const s   = CONTENT_MILESTONES[ai];
    const e   = ai < CONTENT_MILESTONES.length - 1 ? CONTENT_MILESTONES[ai + 1] : 1.0;
    const pct = Math.min(1, Math.max(0, (p - s) / (e - s))) * 100;
    dotFills.forEach((f, i) => {
        if (i === ai) {
            f.style.background = `conic-gradient(rgba(255,255,255,.85) ${pct}%,transparent ${pct}%)`;
            f.style.opacity    = '1';
        } else {
            f.style.opacity = '0';
        }
    });
}

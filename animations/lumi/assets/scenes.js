/* global gsap */
/**
 * What Lumi does in each scene. Looping scenes end on the pose they start with.
 * Scenes that play a set number of times rest on their last frame, so that frame
 * has to carry the mood by itself.
 */
const tl = gsap.timeline({ paused: true });
const MOUTH = {
  smile: "M-37 -12 Q0 28 37 -12",
  worried: "M-34 10 Q0 -14 34 6",
  wobble: "M-34 4 Q0 -20 34 12",
  sad: "M-42 20 Q0 -30 42 20",
  sadder: "M-46 24 Q0 -40 46 24",
  asleep: "M-24 -6 Q0 14 24 -6",
};
const SHUT = {
  happy: ["M-216 14 Q-166 -44 -116 14", "M114 14 Q166 -44 218 14"],
  asleep: ["M-214 -8 Q-166 30 -118 -4", "M116 -4 Q166 30 216 -8"],
};

/** Runs `build` with helpers bound to one scene; times are seconds into the scene. */
function scene(id, build) {
  const host = document.getElementById(id);
  const start = Number(host.dataset.start);
  const length = Number(host.dataset.duration);
  const $ = (name) => name.split(" ").map((n) => `#${id} .${n}`).join(", ");
  const to = (name, at, duration, vars) => tl.to($(name), { duration, ...vars }, start + at);
  const pose = (name, vars) => gsap.set($(name), vars);
  /** There and back in equal halves, `times` over, so the scene loops cleanly. */
  const sway = (name, vars, times = 1) =>
    tl.to($(name), { duration: length / times / 2, ease: "sine.inOut", yoyo: true, repeat: times * 2 - 1, ...vars }, start);
  const blink = (at) => {
    to("eye", at, 0.08, { scaleY: 0.06, ease: "power2.in" });
    to("eye", at + 0.1, 0.12, { scaleY: 1, ease: "power2.out" });
  };
  /** Sparkles twinkle out of step; `show` is how many are lit. */
  const twinkle = (show = 10, times = 1) => {
    host.querySelectorAll(".pane").forEach((pane) =>
      pane.querySelectorAll(".sparkle").forEach((el, i) => {
        gsap.set(el, { opacity: i < show ? 0.9 : 0, scale: i % 2 ? 0.75 : 1.05 });
        if (i >= show) return;
        tl.to(el, {
          scale: i % 2 ? 1.15 : 0.55, opacity: i % 3 ? 0.55 : 1, rotation: i % 2 ? 18 : -18,
          duration: length / times / 2, ease: "sine.inOut", yoyo: true, repeat: times * 2 - 1,
        }, start);
      }));
  };
  const shutEyes = (kind) => {
    pose("eyes", { opacity: 0 });
    pose("shut", { opacity: 1 });
    pose("shut-l", { attr: { d: SHUT[kind][0] } });
    pose("shut-r", { attr: { d: SHUT[kind][1] } });
  };
  build({ to, pose, sway, blink, twinkle, shutEyes, length });
}

// Idle: floats, breathes and blinks.
scene("calm", ({ sway, blink, twinkle }) => {
  sway("lumi", { y: -26 });
  sway("squash", { scaleX: 1.014, scaleY: 0.988, skewX: -1.2 });
  sway("shade", { scaleX: 0.86, opacity: 0.75 });
  sway("halo", { scale: 1.03 });
  twinkle();
  blink(1.9);
});

// Opening: a still Lumi crouches, hops up, lands and waves.
scene("hello", ({ to, pose, twinkle }) => {
  pose("arm-l", { rotation: 40, scale: 0.4 });
  pose("grin", { scaleY: 0.3, transformOrigin: "50% 0%" });
  twinkle(10, 2);
  to("squash", 0.05, 0.16, { scaleY: 0.86, scaleX: 1.1, ease: "power2.out" });
  to("squash", 0.21, 0.12, { scaleY: 1.06, scaleX: 0.95, ease: "power3.out" });
  to("lumi", 0.21, 0.24, { y: -88, rotation: -5, ease: "power3.out" });
  to("shade", 0.21, 0.24, { scaleX: 0.6, opacity: 0.45, ease: "power3.out" });
  to("lumi", 0.47, 0.2, { y: 0, rotation: 0, ease: "power2.in" });
  to("shade", 0.47, 0.2, { scaleX: 1, opacity: 1, ease: "power2.in" });
  to("squash", 0.67, 0.09, { scaleY: 0.89, scaleX: 1.08, ease: "power2.out" });
  to("squash", 0.76, 0.5, { scaleY: 1, scaleX: 1, ease: "elastic.out(1, 0.5)" });
  to("halo", 0.21, 0.3, { scale: 1.03, ease: "power2.out" });
  to("halo", 0.7, 0.8, { scale: 1, ease: "sine.inOut" });
  // The wave
  to("arm-l", 0.62, 0.06, { opacity: 1 });
  to("arm-l", 0.62, 0.24, { rotation: 122, scale: 1.25, ease: "back.out(1.6)" });
  to("lumi", 0.72, 0.3, { rotation: 4, ease: "sine.out" });
  to("mouth", 0.6, 0.02, { opacity: 0 });
  to("grin", 0.6, 0.02, { opacity: 1 });
  to("grin", 0.62, 0.14, { scaleY: 1, ease: "back.out(2)" });
  [146, 108, 146, 108, 130].forEach((rotation, i) =>
    to("arm-l", 0.9 + i * 0.2, 0.2, { rotation, ease: "sine.inOut" }));
  to("arm-l", 2.05, 0.28, { rotation: 40, scale: 0.4, ease: "power2.in" });
  to("arm-l", 2.27, 0.06, { opacity: 0 });
  to("lumi", 2.05, 0.4, { rotation: 0, ease: "sine.inOut" });
  to("grin", 2.06, 0.12, { scaleY: 0.3, ease: "power2.in" });
  to("grin", 2.18, 0.02, { opacity: 0 });
  to("mouth", 2.18, 0.02, { opacity: 1 });
  to("eye", 2.5, 0.08, { scaleY: 0.06, ease: "power2.in" });
  to("eye", 2.6, 0.12, { scaleY: 1, ease: "power2.out" });
});

// Pleased: eyes closed, rocking from side to side.
scene("happy", ({ pose, sway, twinkle, shutEyes }) => {
  shutEyes("happy");
  pose("lumi", { rotation: -4 });
  sway("lumi", { rotation: 4 });
  sway("squash", { scaleY: 0.965, scaleX: 1.022 }, 2);
  sway("halo", { scale: 1.03 }, 2);
  twinkle(10, 2);
});

// Success: jumps with both arms up.
scene("success", ({ to, pose, twinkle, shutEyes }) => {
  shutEyes("happy");
  pose("mouth", { opacity: 0 });
  pose("grin", { opacity: 1 });
  pose("arm-l", { opacity: 1, rotation: 62, scale: 1.2 });
  pose("arm-r", { opacity: 1, rotation: -62, scale: 1.2 });
  pose("rays", { scale: 0.7 });
  twinkle(10, 2);
  to("squash", 0, 0.18, { scaleY: 0.84, scaleX: 1.1, ease: "power2.out" });
  to("squash", 0.18, 0.12, { scaleY: 1.06, scaleX: 0.95, ease: "power3.out" });
  to("lumi", 0.18, 0.28, { y: -92, ease: "power3.out" });
  to("arm-l", 0.16, 0.24, { rotation: 132, ease: "back.out(2)" });
  to("arm-r", 0.2, 0.24, { rotation: -132, ease: "back.out(2)" });
  to("shade", 0.18, 0.28, { scaleX: 0.55, opacity: 0.4, ease: "power3.out" });
  to("rays", 0.26, 0.1, { opacity: 1 });
  to("rays", 0.26, 0.5, { scale: 1.12, ease: "expo.out" });
  to("rays", 0.62, 0.45, { opacity: 0, ease: "power1.in" });
  to("rays", 1.1, 0.05, { scale: 0.7 });
  to("lumi", 0.56, 0.24, { y: 0, ease: "power2.in" });
  to("shade", 0.56, 0.24, { scaleX: 1, opacity: 1, ease: "power2.in" });
  to("squash", 0.8, 0.09, { scaleY: 0.9, scaleX: 1.07, ease: "power2.out" });
  to("squash", 0.89, 0.6, { scaleY: 1, scaleX: 1, ease: "elastic.out(1, 0.45)" });
  [[100, -100], [130, -130], [100, -100]].forEach(([l, r], i) => {
    to("arm-l", 0.92 + i * 0.22, 0.22, { rotation: l, ease: "sine.inOut" });
    to("arm-r", 0.97 + i * 0.22, 0.22, { rotation: r, ease: "sine.inOut" });
  });
  to("arm-l", 1.75, 0.45, { rotation: 62, ease: "sine.inOut" });
  to("arm-r", 1.8, 0.45, { rotation: -62, ease: "sine.inOut" });
});

// Info: holds up an "i" and looks at it, then at you.
scene("info", ({ to, pose, sway, blink, twinkle }) => {
  pose("badge", { opacity: 1, scale: 0.92 });
  pose("arm-l", { opacity: 1, rotation: 158, scale: 1.35 });
  pose("lumi", { x: 92, scale: 0.9 });
  pose("shade halo", { x: 60 });
  twinkle(7);
  sway("lumi", { y: -18 });
  sway("shade", { scaleX: 0.88 });
  to("face", 0.3, 0.25, { x: -20, y: -8, ease: "power2.out" });
  to("badge", 0.35, 0.16, { scale: 1.1, rotation: -8, ease: "power2.out" });
  to("badge", 0.51, 0.6, { scale: 0.92, rotation: 0, ease: "elastic.out(1, 0.4)" });
  to("face", 1.45, 0.3, { x: 0, y: 0, ease: "power2.inOut" });
  blink(1.5);
});

// Warning: worried and a little sad, glancing about with paws held close.
scene("warning", ({ to, pose, sway, blink, twinkle }) => {
  pose("brows", { opacity: 1 });
  pose("mouth", { attr: { d: MOUTH.worried } });
  pose("paw", { opacity: 1 });
  pose("paw-l", { x: 118, y: -14 });
  pose("paw-r", { x: -84, y: -14 });
  pose("halo", { opacity: 0.8 });
  pose("squash", { scaleY: 0.97, scaleX: 1.01 });
  twinkle(4);
  to("face", 0.3, 0.22, { x: -26, y: 4, ease: "power2.inOut" });
  to("lumi", 0.3, 0.3, { rotation: -3, ease: "power2.inOut" });
  to("mouth", 0.5, 0.3, { attr: { d: MOUTH.wobble }, ease: "sine.inOut" });
  to("face", 1.15, 0.26, { x: 24, y: 2, ease: "power2.inOut" });
  to("lumi", 1.15, 0.36, { rotation: 3, ease: "power2.inOut" });
  to("mouth", 1.3, 0.3, { attr: { d: MOUTH.worried }, ease: "sine.inOut" });
  to("face", 2.05, 0.3, { x: 0, y: 0, ease: "power2.inOut" });
  to("lumi", 2.05, 0.4, { rotation: 0, ease: "power2.inOut" });
  to("brows", 2.1, 0.2, { y: -8, ease: "power2.out" });
  to("brows", 2.5, 0.35, { y: 0, ease: "sine.inOut" });
  sway("paw", { y: "-=7" }, 3);
  blink(2.15);
});

// Danger: sad. Slumps with a sigh while a tear rolls down.
scene("danger", ({ to, pose, twinkle, blink }) => {
  pose("brows", { opacity: 1, y: 6 });
  pose("shine", { opacity: 1 });
  pose("mouth", { attr: { d: MOUTH.sad } });
  pose("paw", { opacity: 1 });
  pose("paw-l", { x: 142, y: 0 });
  pose("paw-r", { x: -108, y: -4 });
  pose("halo", { opacity: 0.5, scale: 0.92 });
  pose("face", { y: 12 });
  pose("squash", { scaleY: 0.93, scaleX: 1.03, skewX: -3 });
  pose("tear", { scale: 0, y: -26 });
  twinkle(2);
  // Sigh
  to("squash", 0, 0.9, { scaleY: 0.965, scaleX: 1.012, ease: "sine.inOut" });
  to("squash", 0.95, 1.1, { scaleY: 0.915, scaleX: 1.04, ease: "power2.inOut" });
  to("squash", 2.5, 1.05, { scaleY: 0.93, scaleX: 1.03, ease: "sine.inOut" });
  to("face", 0.95, 0.9, { y: 24, ease: "power2.inOut" });
  to("face", 2.5, 1.05, { y: 12, ease: "sine.inOut" });
  to("mouth", 0.5, 0.5, { attr: { d: MOUTH.sadder }, ease: "sine.inOut" });
  to("mouth", 2.5, 0.6, { attr: { d: MOUTH.sad }, ease: "sine.inOut" });
  // Tear
  to("tear", 0.7, 0.05, { opacity: 1 });
  to("tear", 0.7, 0.6, { scale: 1, y: 0, ease: "power2.out" });
  to("tear", 1.5, 0.85, { y: 190, ease: "power2.in" });
  to("tear", 2.2, 0.15, { opacity: 0 });
  to("tear", 2.6, 0.05, { scale: 0, y: -26 });
  blink(2.75);
});

// Loading: bobs while the sparkles circle.
scene("loading", ({ sway, pose, length }) => {
  sway("lumi", { y: -34 }, 2);
  sway("squash", { scaleY: 1.03, scaleX: 0.975 }, 2);
  sway("shade", { scaleX: 0.8, opacity: 0.7 }, 2);
  pose("sparkles", { opacity: 1 });
  const start = Number(document.getElementById("loading").dataset.start);
  document.querySelectorAll("#loading .pane").forEach((pane) =>
    pane.querySelectorAll(".sparkle").forEach((el, i) => {
      const holder = el.parentNode;
      if (i > 5) return gsap.set(el, { opacity: 0 });
      // Six sparkles on one ring, brightest at the head, turning one sixth per loop.
      const angle = (i / 6) * 360;
      holder.setAttribute("transform", `translate(620 660) rotate(${angle}) translate(0 -545)`);
      holder.parentNode.appendChild(holder);
      gsap.set(el, { opacity: 0.95, scale: 1.5 });
      return null;
    }));
  gsap.set("#loading .sparkles", { svgOrigin: "620 660" });
  tl.to("#loading .sparkles", { rotation: 60, duration: length, ease: "none" }, start);
  pose("face", { x: 0 });
  sway("face", { x: 12 });
});

// Bite: zooms in carrying a news tile with a bite out of it, then offers it.
scene("bite", ({ to, pose, twinkle, blink }) => {
  pose("tile", { opacity: 1, scale: 0.98, rotation: -4 });
  pose("paw", { opacity: 1 });
    pose("lumi", { x: -1150, rotation: 14 });
  pose("shade", { x: -1150 });
  pose("halo", { x: -1150 });
  pose("sparkles", { opacity: 0 });
  twinkle(10, 2);
  to("lumi shade halo", 0.05, 0.55, { x: 0, ease: "power3.out" });
  to("lumi", 0.42, 0.2, { rotation: -7, ease: "power2.out" });
  to("lumi", 0.62, 0.6, { rotation: 0, ease: "elastic.out(1, 0.45)" });
  to("squash", 0.42, 0.12, { scaleX: 0.93, scaleY: 1.06, ease: "power2.out" });
  to("squash", 0.54, 0.6, { scaleX: 1, scaleY: 1, ease: "elastic.out(1, 0.45)" });
  to("sparkles", 0.6, 0.25, { opacity: 1 });
  // Offers the tile
  to("tile", 0.95, 0.2, { scale: 1.08, y: -14, rotation: 3, ease: "back.out(2)" });
  to("paw", 0.95, 0.2, { y: -14, ease: "back.out(2)" });
  pose("grin", { scale: 0.8, transformOrigin: "50% 0%" });
  to("mouth", 0.95, 0.02, { opacity: 0 });
  to("grin", 0.95, 0.02, { opacity: 1 });
  to("tile", 1.7, 0.5, { scale: 1, y: 0, rotation: 0, ease: "sine.inOut" });
  to("paw", 1.7, 0.5, { y: 0, ease: "sine.inOut" });
  to("grin", 2.2, 0.02, { opacity: 0 });
  to("mouth", 2.2, 0.02, { opacity: 1 });
  blink(2.35);
});

// Sleepy: tucked into a moon, breathing slowly.
scene("sleepy", ({ pose, sway, twinkle, shutEyes }) => {
  shutEyes("asleep");
  pose("mouth", { attr: { d: MOUTH.asleep } });
  pose("moon", { opacity: 1 });
  pose("tail", { opacity: 0 });
  pose("face", { y: -24 });
  twinkle(6);
  sway("squash", { scaleY: 1.028, scaleX: 0.99 });
  sway("face", { y: -30 });
  sway("halo", { scale: 1.03 });
  sway("moon", { rotation: 1.6 });
});

// Reading: looks along the lines of a news tile, then turns to the next one.
scene("reading", ({ to, pose, sway, blink, twinkle }) => {
  pose("tile", { opacity: 1, scale: 1.06 });
  pose("paw", { opacity: 1 });
  pose("mouth", { attr: { d: MOUTH.asleep } });
  pose("face", { x: -20, y: 26 });
  twinkle(8);
  sway("lumi", { y: -16 });
  sway("shade", { scaleX: 0.9 });
  to("face", 0.1, 0.55, { x: 24, ease: "sine.inOut" });
  to("face", 0.7, 0.16, { x: -20, y: 32, ease: "power2.inOut" });
  to("face", 0.9, 0.55, { x: 24, ease: "sine.inOut" });
  // Next page
  to("tile", 1.55, 0.16, { scaleX: 0.06, ease: "power2.in" });
  to("tile", 1.71, 0.2, { scaleX: 1.06, ease: "back.out(1.7)" });
  to("face", 1.6, 0.3, { x: -20, y: 26, ease: "power2.inOut" });
  blink(1.6);
});

// Shy: puts its paws over its eyes, so nobody sees the password.
scene("shy", ({ to, pose, twinkle }) => {
  // A darker edge, or the paws disappear against the body.
  pose("paw", { opacity: 1, attr: { stroke: "#e6a963", "stroke-width": 9 } });
  pose("grin", { scale: 0.7, transformOrigin: "50% 0%" });
  twinkle(5);
  to("squash", 0, 0.14, { scaleY: 0.95, scaleX: 1.03, ease: "power2.out" });
  to("paw-l", 0.08, 0.3, { x: 34, y: -336, scale: 1.5, ease: "back.out(1.4)" });
  to("paw-r", 0.12, 0.3, { x: -14, y: -292, scale: 1.55, ease: "back.out(1.4)" });
  to("squash", 0.14, 0.5, { scaleY: 1, scaleX: 1, ease: "elastic.out(1, 0.5)" });
  to("lumi", 0.2, 0.3, { rotation: -4, ease: "power2.out" });
  to("mouth", 0.3, 0.02, { opacity: 0 });
  to("grin", 0.3, 0.02, { opacity: 1 });
  to("lumi", 0.7, 0.5, { rotation: 3, ease: "sine.inOut" });
  to("lumi", 1.2, 0.35, { rotation: 0, ease: "sine.inOut" });
});

// Love: closes its eyes and hugs a story while hearts float up.
scene("love", ({ to, pose, twinkle, shutEyes }) => {
  shutEyes("happy");
  pose("tile", { opacity: 1, scale: 0.98, rotation: -5 });
  pose("paw", { opacity: 1 });
  pose("paw-l", { x: 62, y: -26 });
  pose("paw-r", { x: -44, y: -26 });
  pose("heart", { opacity: 0, scale: 0.3 });
  twinkle(4);
  to("squash", 0, 0.2, { scaleY: 0.94, scaleX: 1.045, ease: "power2.out" });
  to("tile", 0, 0.2, { scale: 0.92, ease: "power2.out" });
  to("squash", 0.2, 0.7, { scaleY: 1, scaleX: 1, ease: "elastic.out(1, 0.45)" });
  to("tile", 0.2, 0.6, { scale: 0.98, ease: "elastic.out(1, 0.5)" });
  to("lumi", 0.1, 0.5, { rotation: -5, ease: "sine.inOut" });
  to("lumi", 0.6, 0.8, { rotation: 5, ease: "sine.inOut" });
  to("lumi", 1.4, 0.6, { rotation: 0, ease: "sine.inOut" });
  document.querySelectorAll("#love .pane").forEach((pane) =>
    pane.querySelectorAll(".heart").forEach((el, i) => {
      const at = Number(document.getElementById("love").dataset.start) + 0.12 + i * 0.16;
      tl.to(el, { opacity: 1, duration: 0.12 }, at);
      tl.to(el, { scale: 1, duration: 0.4, ease: "back.out(2.4)" }, at);
      tl.to(el, { y: -46, rotation: i % 2 ? 10 : -10, duration: 1.4, ease: "sine.out" }, at);
    }));
});

// Wow: jumps back with wide eyes and an open mouth.
scene("wow", ({ to, pose, blink, twinkle }) => {
  pose("brows", { opacity: 0, y: 14 });
  pose("rays", { scale: 0.7 });
  twinkle(10, 2);
  to("squash", 0, 0.12, { scaleY: 0.9, scaleX: 1.06, ease: "power2.out" });
  to("lumi", 0.12, 0.2, { y: -64, ease: "power3.out" });
  to("squash", 0.12, 0.16, { scaleY: 1.08, scaleX: 0.95, ease: "power3.out" });
  to("shade", 0.12, 0.2, { scaleX: 0.65, opacity: 0.5, ease: "power3.out" });
  to("mouth", 0.12, 0.02, { opacity: 0 });
  to("gasp", 0.12, 0.02, { opacity: 1 });
  to("gasp", 0.12, 0.3, { scale: 1.12, ease: "back.out(2.4)" });
  to("brows", 0.12, 0.05, { opacity: 1 });
  to("brows", 0.12, 0.25, { y: -26, ease: "back.out(2)" });
  to("eye", 0.12, 0.25, { scale: 1.13, ease: "back.out(2)" });
  to("rays", 0.12, 0.06, { opacity: 1 });
  to("rays", 0.12, 0.45, { scale: 1.12, ease: "expo.out" });
  to("rays", 0.45, 0.4, { opacity: 0, ease: "power1.in" });
  to("lumi", 0.36, 0.2, { y: 0, ease: "power2.in" });
  to("shade", 0.36, 0.2, { scaleX: 1, opacity: 1, ease: "power2.in" });
  to("squash", 0.56, 0.08, { scaleY: 0.93, scaleX: 1.05, ease: "power2.out" });
  to("squash", 0.64, 0.6, { scaleY: 1, scaleX: 1, ease: "elastic.out(1, 0.45)" });
  to("gasp", 0.7, 0.6, { scale: 1, ease: "sine.inOut" });
});

// Idea: a light bulb comes on above Lumi's paw.
scene("idea", ({ to, pose, sway, blink, twinkle }) => {
  pose("bulb", { opacity: 1, scale: 0.2 });
  pose("glow", { opacity: 0, transformOrigin: "50% 50%" });
  pose("arm-l", { opacity: 1, rotation: 158, scale: 1.35 });
  pose("lumi", { x: 92, scale: 0.9 });
  pose("shade halo", { x: 60 });
  pose("face", { x: -20, y: -8 });
  pose("grin", { scale: 0.85, transformOrigin: "50% 0%" });
  twinkle(7);
  sway("lumi", { y: -16 });
  sway("shade", { scaleX: 0.9 });
  to("bulb", 0.05, 0.6, { scale: 0.92, ease: "elastic.out(1, 0.55)" });
  to("glow", 0.35, 0.1, { opacity: 1 });
  to("glow", 0.45, 0.08, { opacity: 0.25 });
  to("glow", 0.53, 0.14, { opacity: 1 });
  to("mouth", 0.4, 0.02, { opacity: 0 });
  to("grin", 0.4, 0.02, { opacity: 1 });
  to("face", 0.95, 0.3, { x: 0, y: 0, ease: "power2.inOut" });
  blink(1.05);
});

// Portrait: a still without the glow, for the logo and the chat avatar.
scene("portrait", ({ pose }) => {
  pose("halo shade tail sparkles", { opacity: 0 });
  pose("lumi", { svgOrigin: "620 640", scale: 1.3 });
});

window.__timelines = window.__timelines || {};
window.__timelines["lumi"] = tl;
tl.seek(0);

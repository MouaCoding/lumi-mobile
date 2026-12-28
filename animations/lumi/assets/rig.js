/* global gsap */
/**
 * Lumi's rig. Every `.pane` in index.html gets the same drawing, so one timeline
 * can move the copy on black and the copy on white together.
 *
 * Coordinates are a 1240 x 1240 box. The body and eyes are cut from
 * images/lumi.png (see prepare-art.py); everything else is drawn here to match.
 * Static placement sits on outer groups; GSAP only touches groups with a class.
 */
(function () {
  const INK = "#3a1a12";
  const PAW = "M-46 -8 C-60 56 -58 128 0 136 C58 128 60 56 46 -8 C30 -40 -30 -40 -46 -8Z";
  const STAR = "M0 -34 C4 -9 9 -4 34 0 C9 4 4 9 0 34 C-4 9 -9 4 -34 0 C-9 -4 -4 -9 0 -34Z";

  // x, y, size of the sparkles around the body
  const SPARKLES = [
    [168, 520, 0.9], [262, 300, 1.35], [420, 178, 0.75], [905, 150, 0.8],
    [1078, 470, 1.4], [1120, 760, 0.85], [150, 830, 1.05], [1040, 1010, 1.0],
    [310, 1060, 0.7], [1010, 300, 0.65],
  ];
  const HEART = "M0 34 C-52 -2 -44 -44 -20 -44 C-8 -44 0 -34 0 -26 C0 -34 8 -44 20 -44 C44 -44 52 -2 0 34Z";
  // x, y, size of the hearts that rise beside the body
  const HEARTS = [[236, 520, 1.5], [1010, 420, 1.9], [150, 760, 1.05], [1090, 700, 1.2]];
  const RAYS = [-72, -46, -20, 20, 46, 72];

  const drawing = (id) => `
<svg viewBox="0 0 1240 1240" width="100%" height="100%" aria-hidden="true">
  <defs>
    <radialGradient id="${id}-halo"><stop offset="0" stop-color="#ffb45e" stop-opacity=".62"/><stop offset=".55" stop-color="#ffb45e" stop-opacity=".3"/><stop offset="1" stop-color="#ffb45e" stop-opacity="0"/></radialGradient>
    <radialGradient id="${id}-shade"><stop offset="0" stop-color="#8a5638" stop-opacity=".34"/><stop offset="1" stop-color="#8a5638" stop-opacity="0"/></radialGradient>
    <linearGradient id="${id}-paw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbd9a0"/><stop offset="1" stop-color="#fff3d2"/></linearGradient>
    <linearGradient id="${id}-tile" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb163"/><stop offset="1" stop-color="#ee7d33"/></linearGradient>
    <linearGradient id="${id}-moon" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff0c4"/><stop offset="1" stop-color="#f7c165"/></linearGradient>
    <linearGradient id="${id}-ray" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ffb14f" stop-opacity=".85"/><stop offset="1" stop-color="#ffb14f" stop-opacity="0"/></linearGradient>
    <linearGradient id="${id}-tear" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e9f6ff"/><stop offset="1" stop-color="#7fb9e6"/></linearGradient>
    <linearGradient id="${id}-tail" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffedc6" stop-opacity=".42"/><stop offset=".8" stop-color="#ffedc6" stop-opacity="0"/></linearGradient>
  </defs>

  <circle class="halo" cx="620" cy="690" r="528" fill="url(#${id}-halo)"/>
  <ellipse class="shade" cx="620" cy="1158" rx="270" ry="38" fill="url(#${id}-shade)"/>
  <g transform="translate(620 700)"><g class="rays">
    ${RAYS.map((a) => `<path transform="rotate(${a})" d="M-16 -400 L16 -400 L34 -590 L-34 -590Z" fill="url(#${id}-ray)"/>`).join("")}
  </g></g>

  <g class="lumi"><g class="squash">
    <path class="tail" d="M470 1010 C540 1120 700 1130 860 1150 C780 1110 760 1060 800 1000Z" fill="url(#${id}-tail)"/>
    <g transform="translate(268 770)"><g class="arm-l"><path d="${PAW}" fill="url(#${id}-paw)" stroke="#fffaf0" stroke-width="13"/></g></g>
    <g transform="translate(980 812)"><g class="arm-r"><path d="${PAW}" fill="url(#${id}-paw)" stroke="#fffaf0" stroke-width="13"/></g></g>
    <image class="body" href="assets/body.png" x="210" y="190" width="820" height="890"/>

    <g transform="translate(578 658) rotate(9.5)"><g class="face">
      <g class="eyes">
        <g transform="rotate(-9.5)">
          <g class="eye eye-l"><image href="assets/eye-left.png" x="-231" y="-100" width="132" height="144"/></g>
          <g class="eye eye-r"><image href="assets/eye-right.png" x="89" y="-49" width="152" height="153"/></g>
        </g>
      </g>
      <g class="shine" fill="none" stroke="#d8eeff" stroke-width="11" stroke-linecap="round" opacity=".8"><path d="M-196 40 Q-166 62 -134 42"/><path d="M134 44 Q170 68 206 46"/></g>
      <g class="shut" fill="none" stroke="${INK}" stroke-width="17" stroke-linecap="round">
        <path class="shut-l" d="M-216 14 Q-166 -44 -116 14"/><path class="shut-r" d="M114 14 Q166 -44 218 14"/>
      </g>
      <g class="brows" fill="none" stroke="#6b3420" stroke-width="15" stroke-linecap="round">
        <path class="brow-l" d="M-222 -88 Q-176 -118 -128 -126"/><path class="brow-r" d="M224 -88 Q178 -118 130 -126"/>
      </g>
      <g transform="translate(-16 62)">
        <path class="mouth" d="M-37 -12 Q0 28 37 -12" fill="none" stroke="#cf5a24" stroke-width="10" stroke-linecap="round"/>
        <ellipse class="gasp" cx="0" cy="14" rx="25" ry="33" fill="#8f2c12"/>
        <g class="grin"><path d="M-50 -20 Q0 2 50 -20 Q50 54 0 58 Q-50 54 -50 -20Z" fill="#8f2c12"/><path d="M-32 34 Q0 8 32 34 Q18 56 0 57 Q-18 56 -32 34Z" fill="#e2662f"/></g>
      </g>
      <g transform="translate(206 76)"><path class="tear" d="M0 -34 C10 -8 24 6 24 24 C24 40 13 50 0 50 C-13 50 -24 40 -24 24 C-24 6 -10 -8 0 -34Z" fill="url(#${id}-tear)" stroke="#fff" stroke-width="5"/></g>
    </g></g>

    <path class="moon" d="M258 560 C120 770 205 1085 560 1128 C780 1150 960 1056 1010 930 C820 1008 580 985 440 862 C330 764 270 660 258 560Z" fill="url(#${id}-moon)" stroke="#fffaf0" stroke-width="13"/>
    <g transform="translate(560 938)"><g class="tile">
      <path d="M-155 -135 H72 A46 46 0 0 0 124 -84 A46 46 0 0 0 190 -40 V105 Q190 140 155 140 H-155 Q-190 140 -190 105 V-100 Q-190 -135 -155 -135Z" fill="url(#${id}-tile)" stroke="#fff1d8" stroke-width="11"/>
      <rect x="-148" y="-94" width="112" height="96" rx="18" fill="#fff4df"/>
      <g stroke="#fff4df" stroke-width="20" stroke-linecap="round"><path d="M4 -74 H58"/><path d="M4 -22 H112"/><path d="M-138 50 H138"/></g>
    </g></g>
    <g transform="translate(176 420)"><g class="badge">
      <circle r="118" fill="url(#${id}-tile)" stroke="#fff1d8" stroke-width="14"/>
      <circle cy="-50" r="17" fill="#fffaf0"/><path d="M0 -8 V58" stroke="#fffaf0" stroke-width="30" stroke-linecap="round"/>
    </g></g>
    <g transform="translate(176 420)"><g class="bulb">
      <circle class="glow" r="196" fill="url(#${id}-halo)"/>
      <path d="M0 -118 C-68 -118 -112 -68 -112 -10 C-112 34 -86 58 -66 82 C-54 97 -50 108 -48 122 H48 C50 108 54 97 66 82 C86 58 112 34 112 -10 C112 -68 68 -118 0 -118Z" fill="#ffd36b" stroke="#fffaf0" stroke-width="14"/>
      <path d="M-34 6 L-14 -20 L0 8 L14 -20 L34 6 M-14 -20" fill="none" stroke="#ee7d33" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M-44 146 H44 M-30 176 H30" stroke="#8a5638" stroke-width="22" stroke-linecap="round"/>
    </g></g>
    <g transform="translate(372 968)"><ellipse class="paw paw-l" rx="70" ry="60" fill="url(#${id}-paw)" stroke="#fffaf0" stroke-width="13"/></g>
    <g transform="translate(756 980)"><ellipse class="paw paw-r" rx="70" ry="60" fill="url(#${id}-paw)" stroke="#fffaf0" stroke-width="13"/></g>
  </g></g>

  ${HEARTS.map(([x, y, s]) => `<g transform="translate(${x} ${y}) scale(${s})"><path class="heart" d="${HEART}" fill="#ee6a4c" stroke="#fffaf0" stroke-width="7"/></g>`).join("")}
  <g class="sparkles">
    ${SPARKLES.map(([x, y, s]) => `<g transform="translate(${x} ${y}) scale(${s})"><g class="sparkle"><path d="${STAR}" fill="#f6a94a"/><path d="${STAR}" transform="scale(.42)" fill="#fffbea"/></g></g>`).join("")}
  </g>
</svg>`;

  document.querySelectorAll(".pane").forEach((pane, i) => {
    pane.innerHTML = drawing(`p${i}`);
  });

  // Parts that a pose has to ask for.
  gsap.set(".rays, .shut, .shine, .brows, .grin, .tear, .moon, .tile, .badge, .bulb, .gasp, .heart, .paw, .arm-l, .arm-r", { opacity: 0 });
  gsap.set(".squash", { svgOrigin: "620 1080" });
  gsap.set(".lumi", { svgOrigin: "620 1080" });
  gsap.set(".arm-l, .arm-r, .rays, .tile, .badge, .bulb, .heart", { svgOrigin: "0 0" });
  gsap.set(".eye, .halo, .shade, .sparkle, .moon, .gasp, .paw", { transformOrigin: "50% 50%" });
  gsap.set(".tear", { transformOrigin: "50% 0%" });
})();

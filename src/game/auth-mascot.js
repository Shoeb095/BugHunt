// auth-mascot.js — the "Cyber-Bug Hunter" bot shown above the title of the sign-in / create-account modal.
// Pure inline SVG + CSS (see the "Cyber-Bug" block in styles/polish.css), no libraries. Its state is derived from the
// form, never stored separately:
//   username focused   -> lenses open, pupils slide with the amount of text typed
//   password focused   -> both claws close over the lenses
//   password revealed  -> (while focused) the right claw lifts so one lens peeks out, the left stays shut
//   login failed       -> brief red lens flash;  login succeeded -> emerald glow pulse
// All of it is presentational; nothing here touches credentials beyond reading the username's length.

const MAX_PUPIL_SHIFT = 5; // user units; the lens interior leaves room for ±6

export function mascotMarkup() {
  return `
    <div class="cb-wrap" aria-hidden="true">
      <svg class="cb-svg" id="cb-mascot" viewBox="0 0 120 100" width="112" height="93" data-state="idle" data-flash="" role="presentation" focusable="false">
        <defs>
          <radialGradient id="cb-lens-fill" cx="50%" cy="45%" r="60%">
            <stop offset="0%" stop-color="#bbf7d0"/>
            <stop offset="45%" stop-color="#22c55e"/>
            <stop offset="100%" stop-color="#14532d"/>
          </radialGradient>
          <linearGradient id="cb-metal" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#17304d"/>
            <stop offset="100%" stop-color="#0f2137"/>
          </linearGradient>
          <clipPath id="cb-clip-l"><circle cx="40" cy="56" r="13"/></clipPath>
          <clipPath id="cb-clip-r"><circle cx="80" cy="56" r="13"/></clipPath>
        </defs>

        <!-- antenna + side modules -->
        <line x1="60" y1="22" x2="60" y2="9" stroke="#22c55e" stroke-width="2" stroke-linecap="round"/>
        <circle class="cb-bulb" cx="60" cy="7" r="3.2" fill="#22c55e"/>
        <rect x="8" y="44" width="9" height="24" rx="4" fill="#0f2137" stroke="#22c55e" stroke-width="1.6"/>
        <rect x="103" y="44" width="9" height="24" rx="4" fill="#0f2137" stroke="#22c55e" stroke-width="1.6"/>

        <!-- head -->
        <path d="M24 22 H96 Q104 22 104 30 V80 Q104 90 94 90 H26 Q16 90 16 80 V30 Q16 22 24 22 Z"
              fill="url(#cb-metal)" stroke="#22c55e" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M30 32 H90" stroke="#22c55e" stroke-opacity="0.35" stroke-width="1.4" stroke-linecap="round"/>

        <!-- mouth grille -->
        <path d="M46 79 H74 M50 83 H70" stroke="#22c55e" stroke-opacity="0.7" stroke-width="1.8" stroke-linecap="round"/>

        <!-- lenses -->
        <g class="cb-lens" id="cb-lens-l">
          <circle cx="40" cy="56" r="14.5" fill="#08121f" stroke="#22c55e" stroke-width="2"/>
          <circle class="cb-glow" cx="40" cy="56" r="13" fill="url(#cb-lens-fill)"/>
          <g clip-path="url(#cb-clip-l)">
            <g class="cb-pupil" id="cb-pupil-l"><circle cx="40" cy="56" r="5.2" fill="#052e16"/><circle cx="38.2" cy="54.2" r="1.6" fill="#ecfdf5"/></g>
          </g>
        </g>
        <g class="cb-lens" id="cb-lens-r">
          <circle cx="80" cy="56" r="14.5" fill="#08121f" stroke="#22c55e" stroke-width="2"/>
          <circle class="cb-glow" cx="80" cy="56" r="13" fill="url(#cb-lens-fill)"/>
          <g clip-path="url(#cb-clip-r)">
            <g class="cb-pupil" id="cb-pupil-r"><circle cx="80" cy="56" r="5.2" fill="#052e16"/><circle cx="78.2" cy="54.2" r="1.6" fill="#ecfdf5"/></g>
          </g>
        </g>

        <!-- claws / shutters (raised = brow plates, closed = over the lens) -->
        <g class="cb-claw cb-claw-l" id="cb-claw-l">
          <rect x="22" y="40" width="36" height="32" rx="8" fill="#0f2137" stroke="#22c55e" stroke-width="2"/>
          <path d="M27 50 H53 M27 56 H53 M27 62 H53" stroke="#22c55e" stroke-opacity="0.55" stroke-width="1.6" stroke-linecap="round"/>
        </g>
        <g class="cb-claw cb-claw-r" id="cb-claw-r">
          <rect x="62" y="40" width="36" height="32" rx="8" fill="#0f2137" stroke="#22c55e" stroke-width="2"/>
          <path d="M67 50 H93 M67 56 H93 M67 62 H93" stroke="#22c55e" stroke-opacity="0.55" stroke-width="1.6" stroke-linecap="round"/>
        </g>
      </svg>
    </div>`;
}

/**
 * Wire the mascot (inside `root`) to the form fields. Returns { update, flash }.
 * `update()` re-reads focus / visibility / text length; call it whenever the password visibility changes.
 */
export function initMascot(root, { usernameInput, passwordInput, eyeBtn }) {
  const svg = root.querySelector('#cb-mascot');
  if (!svg) return { update() {}, flash() {} };
  const pupils = svg.querySelectorAll('.cb-pupil');
  let flashTimer = null;

  function shiftPupils() {
    const len = usernameInput ? Math.min(usernameInput.value.length, 20) : 0;
    const dx = -MAX_PUPIL_SHIFT + (len / 20) * (MAX_PUPIL_SHIFT * 2);
    const shift = usernameInput && document.activeElement === usernameInput ? dx : (len ? dx : 0);
    pupils.forEach(p => { p.style.transform = `translateX(${shift.toFixed(2)}px)`; });
  }

  function update() {
    const active = document.activeElement;
    const onPassword = !!active && (active === passwordInput || active === eyeBtn);
    const onUsername = !!active && active === usernameInput;
    let state = 'idle';
    if (onPassword) state = passwordInput && passwordInput.type === 'text' ? 'peek' : 'covered';
    else if (onUsername) state = 'watching';
    svg.dataset.state = state;
    shiftPupils();
  }

  if (usernameInput) {
    usernameInput.addEventListener('focus', update);
    usernameInput.addEventListener('input', update);
    usernameInput.addEventListener('blur', () => setTimeout(update, 0));
  }
  if (passwordInput) {
    passwordInput.addEventListener('focus', update);
    passwordInput.addEventListener('blur', () => setTimeout(update, 0));
  }
  if (eyeBtn) {
    // Keep keyboard focus in the password field when the eye is clicked with the mouse, so the claws do not
    // flicker open and shut around the click.
    eyeBtn.addEventListener('mousedown', e => e.preventDefault());
    eyeBtn.addEventListener('focus', update);
    eyeBtn.addEventListener('blur', () => setTimeout(update, 0));
  }

  function flash(kind) {
    clearTimeout(flashTimer);
    svg.dataset.flash = '';
    void svg.getBoundingClientRect(); // restart the CSS animation if the same flash repeats
    svg.dataset.flash = kind;
    flashTimer = setTimeout(() => { svg.dataset.flash = ''; }, kind === 'success' ? 900 : 750);
  }

  update();
  return { update, flash };
}

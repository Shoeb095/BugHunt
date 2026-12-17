import { getPlayer, updateSettings, savePlayer } from '../game/player.js';
import { icon } from '../utils/icons.js';
import { getAllChallenges } from '../data/challenges.js';
import { navigate } from '../router.js';
import { apiResetProgress, apiGetMe, apiChangePassword, apiGetProfile, apiUpdateLab } from '../utils/api.js';
import { isLoggedIn } from '../game/auth.js';
import { mergeServerProgress } from '../game/player.js';
import { showToast, escapeHtml } from '../utils/helpers.js';

export function render(params) {
  const player = getPlayer();
  const settings = player.settings || {
    soundEffects: true,
    animations: true,
    codeTheme: 'Dark',
    showTimer: true,
    difficulty: 'Show All',
    fontSize: 'Medium',
    compactMode: false
  };

  let html = `
    <style>
      .settings-page { padding: 2rem 0; max-width: 800px; margin: 0 auto; }
      .settings-header { display: flex; align-items: center; gap: 1rem; margin-bottom: 2rem; border-bottom: 1px solid rgb(var(--ink) / calc(0.1 * var(--ink-k))); padding-bottom: 1rem; }
      .settings-title { font-size: 2rem; font-family: var(--font-display); color: var(--text-heading); margin: 0; }
      
      .settings-section { background: var(--bg-card); border-radius: var(--radius-lg); padding: 2rem; margin-bottom: 2rem; border: 1px solid rgb(var(--ink) / calc(0.05 * var(--ink-k))); }
      .section-title { font-size: 1.2rem; color: var(--accent-primary); margin-bottom: 1.5rem; font-family: var(--font-display); display: flex; align-items: center; gap: 0.5rem; }
      
      .setting-row { display: flex; justify-content: space-between; align-items: center; padding: 1rem 0; border-bottom: 1px solid rgb(var(--ink) / calc(0.05 * var(--ink-k))); }
      .setting-row:last-child { border-bottom: none; padding-bottom: 0; }
      .setting-info { flex: 1; }
      .setting-name { font-weight: bold; color: var(--text-primary); margin-bottom: 0.2rem; }
      .setting-desc { font-size: 0.85rem; color: var(--text-muted); }
      
      .setting-control { display: flex; align-items: center; gap: 1rem; }
      
      /* Toggle Switch */
      .toggle-switch { position: relative; display: inline-block; width: 50px; height: 26px; }
      .toggle-switch input { opacity: 0; width: 0; height: 0; }
      .slider { position: absolute; cursor: pointer; top: 0; left: 0; right: 0; bottom: 0; background-color: var(--bg-tertiary); transition: .4s; border-radius: 34px; border: 1px solid rgb(var(--ink) / calc(0.1 * var(--ink-k))); }
      .slider:before { position: absolute; content: ""; height: 18px; width: 18px; left: 4px; bottom: 3px; background-color: var(--text-secondary); transition: .4s; border-radius: 50%; }
      input:checked + .slider { background-color: var(--accent-primary); }
      input:checked + .slider:before { transform: translateX(24px); background-color: var(--bg-primary); }
      
      /* Select / Inputs */
      .setting-select, .setting-input { background: var(--bg-input); border: 1px solid rgb(var(--ink) / calc(0.1 * var(--ink-k))); color: var(--text-primary); padding: 0.5rem 1rem; border-radius: var(--radius-sm); font-family: var(--font-body); outline: none; }
      .setting-select:focus, .setting-input:focus { border-color: var(--accent-primary); }
      .setting-input { width: 250px; }
      .setting-control-col { display: flex; flex-direction: column; align-items: flex-end; gap: 0.35rem; }
      .setting-input-locked, .setting-input-locked:focus { opacity: 0.55; cursor: not-allowed; border-color: rgb(var(--ink) / calc(0.1 * var(--ink-k))); }
      .pw-form { display: flex; flex-direction: column; gap: 0.85rem; padding-top: 1.25rem; margin-top: 0.5rem; border-top: 1px solid rgb(var(--ink) / calc(0.05 * var(--ink-k))); max-width: 420px; }
      .pw-title { margin: 0; font-size: 1rem; color: var(--text-heading); font-family: var(--font-display); }
      .pw-form label { display: flex; flex-direction: column; gap: 0.35rem; font-size: 0.85rem; font-weight: bold; color: var(--text-primary); }
      .pw-form .setting-input { width: 100%; box-sizing: border-box; }
      .pw-feedback { min-height: 1.2rem; font-size: 0.85rem; line-height: 1.35; }
      .pw-feedback.ok { color: var(--accent-primary); }
      .pw-feedback.err { color: var(--accent-danger, var(--tx-ffb4ab)); }
      .pw-btn { align-self: flex-start; background: var(--accent-primary); color: var(--on-accent); border: none; border-radius: var(--radius-sm); padding: 0.55rem 1.25rem; font-weight: 700; cursor: pointer; }
      .pw-btn:disabled { opacity: 0.6; cursor: wait; }
      .setting-note { font-size: 0.72rem; color: var(--text-secondary, var(--tx-8b949e)); max-width: 250px; text-align: right; }
      @media (max-width: 480px) { .setting-control-col { align-items: stretch; } .setting-input, .setting-note { width: 100%; max-width: 100%; text-align: left; } }
      
      /* Buttons */
      .action-btn { background: var(--bg-tertiary); border: 1px solid rgb(var(--ink) / calc(0.1 * var(--ink-k))); color: var(--text-primary); padding: 0.5rem 1rem; border-radius: var(--radius-sm); cursor: pointer; transition: var(--transition-fast); font-weight: bold; }
      .action-btn:hover { background: var(--bg-card-hover); }
      .action-btn.primary { background: var(--accent-primary); color: var(--bg-primary); border: none; }
      .action-btn.danger { background: rgba(var(--rgb-ff4757), 0.1); color: var(--accent-danger); border: 1px solid var(--accent-danger); }
      .action-btn.danger:hover { background: var(--accent-danger); color: white; }
      
      .about-section { text-align: center; padding: 2rem; color: var(--text-muted); }
      .about-title { font-family: var(--font-display); color: var(--text-heading); font-size: 1.5rem; margin-bottom: 0.5rem; }
      .about-version { color: var(--accent-primary); font-family: var(--font-code); margin-bottom: 1rem; }
      
      /* Modal */
      .modal-overlay { position: fixed; top: 0; left: 0; right: 0; bottom: 0; background: rgb(var(--scrim-rgb) / calc(0.8 * var(--scrim-k))); display: flex; justify-content: center; align-items: center; z-index: 1000; opacity: 0; pointer-events: none; transition: opacity var(--transition-normal); }
      .modal-overlay.active { opacity: 1; pointer-events: auto; }
      .modal-content { background: var(--bg-card); padding: 2rem; border-radius: var(--radius-lg); border: 1px solid var(--accent-danger); max-width: 400px; width: 90%; text-align: center; transform: translateY(20px); transition: transform var(--transition-normal); }
      .modal-overlay.active .modal-content { transform: translateY(0); }
      .modal-title { color: var(--accent-danger); font-size: 1.5rem; margin-bottom: 1rem; font-family: var(--font-display); }
      .modal-actions { display: flex; justify-content: center; gap: 1rem; margin-top: 2rem; }
    </style>
    
    <div class="container page animate-fadeIn">
      <div class="settings-page">
        <div class="settings-header">
          <h1 class="settings-title">Settings</h1>
        </div>
        
        <div class="settings-section">
          <h2 class="section-title">${icon('user', { size: 19 })}Profile</h2>
          <div class="setting-row">
            <div class="setting-info">
              <div class="setting-name"><label for="set-player-name">Username</label></div>
              <div class="setting-desc">How you appear on the leaderboard</div>
            </div>
            <div class="setting-control setting-control-col">
              <input type="text" class="setting-input setting-input-locked cursor-not-allowed" id="set-player-name" value="${escapeHtml(player.name)}" maxlength="20" readonly disabled aria-describedby="username-note">
              <small class="setting-note" id="username-note">Usernames cannot be changed.</small>
            </div>
          </div>

          <form class="pw-form" id="lab-details-form" autocomplete="on" novalidate>
            <h3 class="pw-title with-ico">${icon('graduation-cap', { size: 17 })}Lab record (optional)</h3>
            <p class="setting-desc" style="margin:0 0 0.5rem">Your name and college email help your instructor match this account to the lab register. Only the administrator can see them; they never appear on the leaderboard.</p>
            <label>Full name
              <input type="text" class="setting-input" id="lab-full-name" maxlength="80" autocomplete="name" placeholder="e.g. Asha Rao">
            </label>
            <label>Email
              <input type="email" class="setting-input" id="lab-email" maxlength="254" autocomplete="email" placeholder="e.g. asha@college.edu">
            </label>
            <button type="submit" class="action-btn" id="lab-save">Save lab details</button>
            <div class="pw-feedback" id="lab-feedback" role="status" aria-live="polite"></div>
          </form>

          <form class="pw-form" id="change-password-form" autocomplete="off" novalidate>
            <h3 class="pw-title with-ico">${icon('key-round', { size: 17 })}Change password</h3>
            <label>Current Password
              <input type="password" class="setting-input" id="pw-current" autocomplete="current-password" maxlength="128" required>
            </label>
            <label>New Password
              <input type="password" class="setting-input" id="pw-new" autocomplete="new-password" minlength="8" maxlength="128" placeholder="Min. 8 characters" required>
            </label>
            <label>Confirm New Password
              <input type="password" class="setting-input" id="pw-confirm" autocomplete="new-password" minlength="8" maxlength="128" required>
            </label>
            <div class="pw-feedback" id="pw-feedback" role="status" aria-live="polite"></div>
            <button type="submit" class="pw-btn" id="pw-submit">Update Password</button>
          </form>
        </div>
        
        <div class="settings-section">
          <h2 class="section-title">${icon('gamepad-2', { size: 19 })}Game</h2>
          <div class="setting-row">
            <div class="setting-info">
              <div class="setting-name">Sound Effects</div>
              <div class="setting-desc">Play sounds for achievements, level ups, etc.</div>
            </div>
            <div class="setting-control">
              <label class="toggle-switch">
                <input type="checkbox" id="set-sound" ${settings.soundEffects ? 'checked' : ''}>
                <span class="slider"></span>
              </label>
            </div>
          </div>
          <div class="setting-row">
            <div class="setting-info">
              <div class="setting-name">Animations</div>
              <div class="setting-desc">Show UI animations and particle effects</div>
            </div>
            <div class="setting-control">
              <label class="toggle-switch">
                <input type="checkbox" id="set-animations" ${settings.animations ? 'checked' : ''}>
                <span class="slider"></span>
              </label>
            </div>
          </div>
          <div class="setting-row">
            <div class="setting-info">
              <div class="setting-name">Timer Display</div>
              <div class="setting-desc">Show the countdown timer during challenges</div>
            </div>
            <div class="setting-control">
              <label class="toggle-switch">
                <input type="checkbox" id="set-timer" ${settings.showTimer ? 'checked' : ''}>
                <span class="slider"></span>
              </label>
            </div>
          </div>
          <div class="setting-row">
            <div class="setting-info">
              <div class="setting-name">Difficulty Preference</div>
              <div class="setting-desc">Filter challenges by default</div>
            </div>
            <div class="setting-control">
              <select class="setting-select" id="set-difficulty">
                <option value="Show All" ${settings.difficulty === 'Show All' ? 'selected' : ''}>Show All</option>
                <option value="Beginner Only" ${settings.difficulty === 'Beginner Only' ? 'selected' : ''}>Beginner Only</option>
                <option value="Intermediate+" ${settings.difficulty === 'Intermediate+' ? 'selected' : ''}>Intermediate+</option>
                <option value="Advanced+" ${settings.difficulty === 'Advanced+' ? 'selected' : ''}>Advanced+</option>
              </select>
            </div>
          </div>
        </div>
        
        <div class="settings-section">
          <h2 class="section-title">${icon('monitor', { size: 19 })}Display</h2>
          <div class="setting-row">
            <div class="setting-info">
              <div class="setting-name">Code Editor Theme</div>
              <div class="setting-desc">Color scheme for the code editor</div>
            </div>
            <div class="setting-control">
              <select class="setting-select" id="set-theme">
                <option value="Dark" ${settings.codeTheme === 'Dark' ? 'selected' : ''}>Dark</option>
                <option value="Darker" ${settings.codeTheme === 'Darker' ? 'selected' : ''}>Darker</option>
                <option value="Midnight" ${settings.codeTheme === 'Midnight' ? 'selected' : ''}>Midnight</option>
              </select>
            </div>
          </div>
          <div class="setting-row">
            <div class="setting-info">
              <div class="setting-name">Font Size</div>
              <div class="setting-desc">Size of text in the code editor</div>
            </div>
            <div class="setting-control">
              <select class="setting-select" id="set-font">
                <option value="Small" ${settings.fontSize === 'Small' ? 'selected' : ''}>Small</option>
                <option value="Medium" ${settings.fontSize === 'Medium' ? 'selected' : ''}>Medium</option>
                <option value="Large" ${settings.fontSize === 'Large' ? 'selected' : ''}>Large</option>
              </select>
            </div>
          </div>
          <div class="setting-row">
            <div class="setting-info">
              <div class="setting-name">Compact Mode</div>
              <div class="setting-desc">Reduce padding and margins to fit more on screen</div>
            </div>
            <div class="setting-control">
              <label class="toggle-switch">
                <input type="checkbox" id="set-compact" ${settings.compactMode ? 'checked' : ''}>
                <span class="slider"></span>
              </label>
            </div>
          </div>
        </div>
        
        <div class="settings-section">
          <h2 class="section-title">${icon('save', { size: 19 })}Your data</h2>
          <div class="setting-row">
            <div class="setting-info">
              <div class="setting-name">Export Progress</div>
              <div class="setting-desc">Download your save data as a JSON file</div>
            </div>
            <div class="setting-control">
              <button class="action-btn" id="btn-export">Export Data</button>
            </div>
          </div>
          <div class="setting-row">
            <div class="setting-info">
              <div class="setting-name">Import Progress</div>
              <div class="setting-desc">Load a previous save file</div>
            </div>
            <div class="setting-control">
              <input type="file" id="import-file" style="display:none" accept=".json">
              <button class="action-btn" id="btn-import">Import Data</button>
            </div>
          </div>
          <div class="setting-row">
            <div class="setting-info">
              <div class="setting-name" style="color: var(--accent-danger);">Reset All Progress</div>
              <div class="setting-desc">Permanently delete all save data. Cannot be undone!</div>
            </div>
            <div class="setting-control">
              <button class="action-btn danger" id="btn-reset">Reset Everything</button>
            </div>
          </div>
        </div>
        
        <div class="about-section">
          <div class="about-title">BUG HUNT v2.1.0</div>
          <div class="about-version">Major Release — ${getAllChallenges().length} Multi-Language Challenges</div>
          <p>A gamified coding-debugging platform.</p>
          <p>Find the bug. Fix the code. Become the Hunter.</p>
          <p style="font-size: 0.8rem; margin-top: 1rem;">Built with HTML, CSS, JavaScript, and Vite.</p>
        </div>
      </div>
    </div>
    
    <!-- Modal -->
    <div class="modal-overlay" id="reset-modal">
      <div class="modal-content">
        <h2 class="modal-title with-ico">${icon('triangle-alert', { size: 22 })}Are you sure?</h2>
        <p>Are you sure you want to reset all progress? All XP, ranks, achievements, and statistics will be permanently deleted.</p>
        <p><strong>This action cannot be undone.</strong></p>
        <div class="modal-actions">
          <button class="action-btn" id="modal-cancel">Cancel</button>
          <button class="action-btn danger" id="modal-confirm">Yes, Reset Everything</button>
        </div>
      </div>
    </div>
  `;

  return html;
}

export function init(params) {
  // Toggles and Selects
  const inputs = ['set-sound', 'set-animations', 'set-timer', 'set-compact'];
  inputs.forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener('change', updateAllSettings);
    }
  });

  const selects = ['set-difficulty', 'set-theme', 'set-font'];
  selects.forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener('change', updateAllSettings);
    }
  });

  function updateAllSettings() {
    const newSettings = {
      soundEffects: document.getElementById('set-sound').checked,
      animations: document.getElementById('set-animations').checked,
      showTimer: document.getElementById('set-timer').checked,
      compactMode: document.getElementById('set-compact').checked,
      difficulty: document.getElementById('set-difficulty').value,
      codeTheme: document.getElementById('set-theme').value,
      fontSize: document.getElementById('set-font').value
    };
    updateSettings(newSettings);
  }

  // Lab record: optional name and email, visible to the administrator only
  const labForm = document.getElementById('lab-details-form');
  if (labForm) {
    if (!isLoggedIn()) labForm.hidden = true;
    else {
      const nameEl = document.getElementById('lab-full-name');
      const emailEl = document.getElementById('lab-email');
      const labFeedback = document.getElementById('lab-feedback');
      apiGetProfile().then(res => {
        if (res.ok && res.lab) { nameEl.value = res.lab.full_name || ''; emailEl.value = res.lab.email || ''; }
      }).catch(() => {});
      labForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = document.getElementById('lab-save');
        btn.disabled = true;
        const res = await apiUpdateLab({ full_name: nameEl.value, email: emailEl.value });
        btn.disabled = false;
        labFeedback.textContent = res.ok && res.success ? 'Saved.' : (res.message || 'Could not save.');
        labFeedback.className = `pw-feedback ${res.ok && res.success ? 'ok' : 'err'}`;
      });
    }
  }

  // Change password (the server re-checks everything; these checks just save a round trip)
  const pwForm = document.getElementById('change-password-form');
  if (pwForm) {
    const feedback = document.getElementById('pw-feedback');
    const submit = document.getElementById('pw-submit');
    const field = id => document.getElementById(id);
    const say = (message, ok) => { feedback.textContent = message; feedback.className = `pw-feedback ${ok ? 'ok' : 'err'}`; };

    pwForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const current = field('pw-current').value;
      const next = field('pw-new').value;
      const confirm = field('pw-confirm').value;
      if (!current) return say('Enter your current password.', false);
      if (next.length < 8) return say('The new password must be at least 8 characters.', false);
      if (next !== confirm) return say('The new passwords do not match.', false);
      if (next === current) return say('The new password must be different from the current one.', false);

      submit.disabled = true;
      say('Updating…', true);
      try {
        const res = await apiChangePassword(current, next, confirm);
        if (res.ok && res.success) {
          pwForm.reset();
          say(res.message || 'Password updated.', true);
          showToast('Password updated', 'success');
        } else {
          say(res.message || 'Could not update the password.', false);
        }
      } finally {
        submit.disabled = false;
      }
    });
  }

  // Export
  const btnExport = document.getElementById('btn-export');
  if (btnExport) {
    btnExport.addEventListener('click', () => {
      const data = localStorage.getItem('hunt_player');
      if (data) {
        const blob = new Blob([data], {type: 'application/json'});
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `hunt_save_${new Date().toISOString().split('T')[0]}.json`;
        a.click();
        URL.revokeObjectURL(url);
      }
    });
  }

  // Import
  const btnImport = document.getElementById('btn-import');
  const fileInput = document.getElementById('import-file');
  if (btnImport && fileInput) {
    btnImport.addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (file) {
        const reader = new FileReader();
        reader.onload = (ev) => {
          try {
            const data = JSON.parse(ev.target.result);
            // Progress lives on the server and cannot be overwritten from a file (that would
            // allow editing XP by hand). Only preferences are restored from a save file.
            if (data && typeof data === 'object' && data.settings && typeof data.settings === 'object') {
              updateSettings(data.settings);
              showToast('Preferences restored from save file. Progress is stored on your account.', 'success');
            } else {
              showToast('That file has no preferences to restore.', 'warning');
            }
          } catch(err) {
            alert('Error parsing save file.');
          }
        };
        reader.readAsText(file);
      }
    });
  }

  // Reset Modal
  const btnReset = document.getElementById('btn-reset');
  const modal = document.getElementById('reset-modal');
  const btnCancel = document.getElementById('modal-cancel');
  const btnConfirm = document.getElementById('modal-confirm');

  if (btnReset && modal) {
    btnReset.addEventListener('click', () => modal.classList.add('active'));
    btnCancel.addEventListener('click', () => modal.classList.remove('active'));
    btnConfirm.addEventListener('click', async () => {
      btnConfirm.disabled = true;
      const res = await apiResetProgress();
      if (!res.ok) {
        btnConfirm.disabled = false;
        showToast(res.message || 'Could not reset progress. Try again.', 'error');
        return;
      }
      const me = await apiGetMe();
      if (me.ok) {
        localStorage.removeItem('hunt_player');
        localStorage.removeItem('hunt_current_mission');
        mergeServerProgress(me.progress, me.user);
      }
      modal.classList.remove('active');
      showToast('Progress reset.', 'success');
      navigate('/dashboard');
      location.reload();
    });
  }
}

export function cleanup() {
}

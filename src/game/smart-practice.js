// smart-practice.js — Shared launcher for Smart Practice (Adaptive Mode) buttons.
import { getPlayer } from './player.js';
import { pickAdaptiveChallenge, setAdaptiveSession } from './adaptive.js';
import { isPreviewMode } from './preview.js';
import { openAuthModal } from './auth.js';
import { getTrack } from '../utils/track.js';
import { showToast } from '../utils/helpers.js';
import { navigate } from '../router.js';

export function launchSmartPractice(trackOverride) {
  const player = getPlayer();
  const track = trackOverride !== undefined ? trackOverride : getTrack();
  const preview = isPreviewMode();

  let pick = pickAdaptiveChallenge(player, { track, previewOnly: preview });
  if (!pick.challenge && track !== 'all') {
    pick = pickAdaptiveChallenge(player, { track: 'all', previewOnly: preview });
  }

  if (!pick.challenge) {
    if (preview) {
      openAuthModal({ register: true, onSuccess: () => navigate('/dashboard') });
      return false;
    }
    showToast('You have solved every available Bug Hunt mission!', 'success');
    return false;
  }

  setAdaptiveSession(true);
  navigate(`/hunt/${pick.challenge.id}`);
  return true;
}

export function bindSmartPracticeButtons(container, getLang = () => getTrack()) {
  if (!container) return;
  container.querySelectorAll('[data-smart-practice]').forEach(btn => {
    btn.addEventListener('click', () => {
      const lang = typeof getLang === 'function' ? getLang() : btn.getAttribute('data-track');
      launchSmartPractice(lang);
    });
  });
}

// Taking photos, and putting the HUD away for them (part of main.js: see SPLIT-PLAN.md).
import { g, $ } from './g.js';

export let photoPending = false, hudHidden = false;

export function takePhoto() {
  photoPending = true;
}

// Called right after drawing a frame, while the picture is still there.
export function savePhoto() {
  photoPending = false;
  g.sounds.shutter();
  const flash = $('flash');
  flash.classList.remove('show');
  void flash.offsetWidth;
  flash.classList.add('show');
  g.canvas.toBlob(blob => {
    if (!blob) return;
    const a = document.createElement('a');
    const d = new Date(), pad = n => String(n).padStart(2, '0');
    a.download = `BuildZone ${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}.${pad(d.getMinutes())}.${pad(d.getSeconds())}.png`;
    a.href = URL.createObjectURL(blob);
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    g.hud.toast('📸 Photo saved! (Look in your Downloads)');
  }, 'image/png');
}

export function toggleHud() {
  hudHidden = !hudHidden;
  $('hud').classList.toggle('photo-mode', hudHidden);
  g.hud.toast(hudHidden ? '🙈 HUD hidden. Press H to bring it back.' : '👀 HUD is back.');
}

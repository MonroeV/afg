// The Chinook's panel (G in it, flying or walking about inside): call your family along (or send
// them back), drive a vehicle out of the hold, and take a gas can off the rack or put one on it.
const ICONS = { police: '🚓', sports: '🏎️', kart: '🏎️', pickup: '🛻', camper: '🚐', dump: '🚚', tractor: '🚜', ambulance: '🚑', skateboard: '🛹', bmx: '🚲', bumper: '🎪' };
export const cargoIcon = kind => ICONS[kind] || '🚗';

export class ChinookUI {
  // onFamily(on), onUnload(car), onRack(), onClose().
  constructor({ onFamily, onUnload, onRack, onClose }) {
    Object.assign(this, { onFamily, onUnload, onRack, onClose });
    this.el = document.createElement('div');
    this.el.id = 'chinook-panel';
    this.el.className = 'screen hidden';
    this.el.innerHTML = '<div class="panel game-panel"><button class="pet-close secondary" title="Close">✖</button><h2>🚁 Helicopter</h2><div class="game-choices"></div></div>';
    document.body.append(this.el);
    this.el.querySelector('.pet-close').addEventListener('click', () => this.close());
    this.el.addEventListener('pointerdown', e => e.target === this.el && this.close());
  }

  get open() {
    return !this.el.classList.contains('hidden');
  }

  // state: { family: you have one, along: they're with you, cargo: [cars], cans, max, carrying }
  show({ family, along, cargo, cans, max, carrying }) {
    const grid = this.el.querySelector('.game-choices');
    grid.textContent = '';
    const add = (id, icon, label, fn, off = false) => {
      const b = document.createElement('button');
      b.dataset.do = id;
      b.disabled = off;
      const big = document.createElement('span');
      big.className = 'big';
      big.textContent = icon;
      b.append(big, label);
      b.addEventListener('click', () => {
        this.close();
        fn();
      });
      grid.append(b);
    };
    if (family) add('family', along ? '👋' : '👨‍👩‍👧', along ? 'BYE!' : 'COME ALONG!', () => this.onFamily(!along));
    add('rack', '⛽', `${carrying ? 'PUT CAN BACK' : 'TAKE A CAN'} (${cans} / ${max})`, () => this.onRack(), carrying ? cans >= max : !cans);
    for (const car of cargo) add('unload', cargoIcon(car.kind), 'TAKE OUT', () => this.onUnload(car));
    this.el.classList.remove('hidden');
  }

  close() {
    if (!this.open) return;
    this.el.classList.add('hidden');
    this.onClose();
  }
}

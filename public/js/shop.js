// The Luxe Store's window: everything for sale, what it costs, and a Buy button. (The server
// keeps everyone's coins and decides what they can buy.)
import { BLOCKS, SHOP_ITEMS, SHOP_TOOLS, SHOP_ABOUT, STORES, storeOf } from './shared/blocks.js';
import { ISLE_STEPS, LAND_STEPS, isleMax, landMax } from './shared/claims.js';
import { itemName } from './items.js';

const $ = id => document.getElementById(id);

export class Shop {
  // icons: item -> canvas. onBuy(item) asks the server to buy it.
  constructor({ icons, sounds, onBuy, onClose }) {
    this.icons = icons;
    this.sounds = sounds;
    this.onBuy = onBuy;
    this.onClose = onClose;
    this.coins = 0;
    this.owned = new Set();
    this.isOpen = false;
    this.freeTacos = 0; // (Taco Tuesday at Casa Fiesta: how many free tacos you've still got)
    $('shop-done').addEventListener('click', () => this.close());
  }

  // store: which store's window (see STORES): the Luxe Store, or one of the others.
  open(store = 'luxe') {
    this.store = STORES[store] ? store : 'luxe';
    const s = STORES[this.store];
    $('shop-title').textContent = `${s.icon} ${s.name} ${s.icon}${this.store === 'fiesta' && this.freeTacos > 0 ? ' 🎉 TACO TUESDAY! 🎉' : ''}`;
    $('shop').style.setProperty('--store', s.color);
    this.isOpen = true;
    $('shop').classList.remove('hidden');
    this.render();
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    $('shop').classList.add('hidden');
    this.onClose?.();
  }

  // The wallet changed (bought something, picked up a coin).
  update(coins, owned, vacation = false, agent = false, land = 0, isleLand = 0) {
    this.isleLand = isleLand; // (and on Paradise Island)
    this.land = land; // (how much More Land they've bought: see claims.js)
    this.agent = agent; // (has Top Secret clearance: the bodyguards are for agents only)
    this.coins = coins;
    this.owned = new Set(owned);
    this.vacation = vacation; // (has vacation land already, so no new Vacation Flag for now)
    if (this.isOpen) this.render();
  }

  render() {
    $('shop-coins').textContent = `🪙 ${this.coins} coin${this.coins === 1 ? '' : 's'}`;
    const grid = $('shop-grid');
    grid.textContent = '';
    for (const [item, price] of SHOP_ITEMS) {
      if (storeOf(item) !== this.store) continue;
      const card = document.createElement('div');
      card.className = 'shop-card';
      const pic = document.createElement('canvas');
      pic.width = pic.height = 64;
      if (this.icons[item]) pic.getContext('2d').drawImage(this.icons[item], 0, 0);
      const name = document.createElement('b');
      name.textContent = itemName(item);
      const about = document.createElement('div');
      about.className = 'shop-about';
      about.textContent = typeof item === 'number' ? SHOP_ABOUT[item] || BLOCKS[item].name : SHOP_TOOLS[item].about;
      if (item === 'moreland') about.textContent += ` ${[...new Set([landMax(this.land), landMax(this.land + 1)])].map(n => `${n} × ${n}`).join(', then ')}`;
      if (item === 'isleland') about.textContent += ` ${[...new Set([isleMax(this.isleLand), isleMax(this.isleLand + 1)])].map(n => `${n} × ${n}`).join(', then ')}`;
      const button = document.createElement('button');
      const owned = this.owned.has(item) && !SHOP_TOOLS[item]?.again;
      if (owned) {
        button.textContent = '✓ YOURS';
        button.disabled = true;
        card.classList.add('owned');
      } else if ((item === 'moreland' && this.land >= LAND_STEPS) || (item === 'isleland' && this.isleLand >= ISLE_STEPS)) {
        button.textContent = '✓ MAX';
        button.disabled = true;
        card.classList.add('owned');
      } else if (item === 'vacationflag' && this.vacation) {
        button.textContent = '🏖️ You have vacation land';
        button.disabled = true;
        card.classList.add('owned');
      } else if (SHOP_TOOLS[item]?.clearance && !this.agent) {
        button.textContent = '🕶️ Agents only';
        button.disabled = true;
        button.title = 'You need Top Secret clearance (Agent Shadow on the town square knows how)';
      } else if (item === 'food_taco' && this.freeTacos > 0) {
        // Taco Tuesday!
        button.textContent = `🆓 🌮 × ${this.freeTacos}`;
        card.classList.add('free');
        button.addEventListener('click', () => {
          this.sounds.click();
          this.onBuy(item);
        });
      } else if (this.coins < price) {
        button.textContent = `🪙 ${price}`;
        button.disabled = true;
        button.title = `You need ${price - this.coins} more coins`;
      } else {
        button.textContent = `BUY 🪙 ${price}`;
        button.addEventListener('click', () => {
          this.sounds.click();
          this.onBuy(item);
        });
      }
      card.append(pic, name, about, button);
      grid.append(card);
    }
  }
}

// 🔑 My vehicles (since v0.95; in the pause menu, or click one of yours with the Land Flag): the
// vehicles that are yours, where they are, and a button to sell each one back to BuildZone Motors
// from wherever you are (half what you paid: they come and tow it away). One claimed back when
// the town's vehicles could be claimed (before v0.95) was free, so it can only be given back.
// 🧭 shows the way to one.
const $ = id => document.getElementById(id);

export class Garage {
  // list(): [{ id, name, where, sell (coins, 0: given back instead), busy (someone's in it) }]
  constructor({ list, sell, giveBack, find, onClose, click }) {
    Object.assign(this, { list, sell, giveBack, find, onClose, click });
    this.isOpen = false;
    this.timer = 0;
    this.confirm = null; // (the id of the one whose button was pressed once: press again to be sure)
    $('garage-done').addEventListener('click', () => this.close());
  }

  open() {
    this.isOpen = true;
    this.confirm = null;
    this.sig = '';
    $('garage').classList.remove('hidden');
    this.render();
    clearInterval(this.timer);
    this.timer = setInterval(() => this.render(), 1000); // (sold and towed away: off the list)
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    clearInterval(this.timer);
    $('garage').classList.add('hidden');
    this.onClose();
  }

  render() {
    const el = $('garage-list'), items = this.list();
    // (Only when something's changed: a button swapped mid-tap would lose the tap.)
    const sig = JSON.stringify([items, this.confirm]);
    if (sig === this.sig) return;
    this.sig = sig;
    el.textContent = '';
    if (!items.length) {
      const p = document.createElement('p');
      p.className = 'hint';
      p.textContent = '🚗🪙 BuildZone Motors · 🛹 Sporty Sam\'s';
      el.append(p);
      return;
    }
    for (const v of items) {
      const row = document.createElement('div');
      row.className = 'garage-row';
      const name = document.createElement('div');
      name.className = 'garage-name';
      name.innerHTML = `<b></b><span></span>`;
      name.firstChild.textContent = v.name;
      name.lastChild.textContent = `📍 ${v.where}`;
      const b = document.createElement('button');
      const sure = this.confirm === v.id;
      b.className = v.sell ? 'garage-sell' : 'secondary';
      b.disabled = v.busy;
      b.textContent = v.busy ? '🚗 In use' : sure ? '✔️ Sure?' : v.sell ? `💰 Sell +${v.sell} 🪙` : '👋 Give back';
      b.addEventListener('click', () => {
        if (this.confirm !== v.id) {
          this.confirm = v.id;
          this.click();
          return this.render();
        }
        this.confirm = null;
        if (v.sell) this.sell(v.id);
        else this.giveBack(v.id);
        this.click();
      });
      // (🧭: an arrow to it in the 📋 To do list, and a beam of light over it. Since v1.31.)
      const go = document.createElement('button');
      go.className = 'secondary';
      go.title = 'Show me the way';
      go.textContent = '🧭 Find';
      go.addEventListener('click', () => {
        this.click();
        this.find(v.id);
      });
      row.append(name, go, b);
      el.append(row);
    }
  }
}

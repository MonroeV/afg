// The Bookworm Library's books (since v1.2; the books are in shared/library.js). At the library
// (talk to Ms. Page) you see them all: tap one to read it, and check it out (📖➕) to read it
// anywhere, or bring it back (↩️). Away from the library you can read the ones you've got
// (🎒, the Fun tab). The reader: a big picture and a line or two per page, ◀ ▶ to turn.
import { BOOKS, MAX_BOOKS, bookById } from './shared/library.js';

export class LibraryPanel {
  constructor({ onOut, onBack, onClose, sounds }) {
    Object.assign(this, { onOut, onBack, onClose, sounds });
    this.books = []; // the ones checked out
    this.atLibrary = false;
    this.book = null;
    this.page = 0;
    this.el = document.createElement('div');
    this.el.id = 'library-panel';
    this.el.className = 'screen hidden';
    this.el.innerHTML = `<div class="panel game-panel library-panel">
      <button class="pet-close secondary" title="Close">✖</button>
      <h2>📚 Library</h2>
      <div class="library-shelf"></div>
      <div class="library-reader hidden">
        <div class="book-page"><div class="book-pic"></div><div class="book-words"></div></div>
        <div class="book-turn"><button class="book-prev secondary">◀</button><span class="book-num"></span><button class="book-next secondary">▶</button></div>
        <div class="book-acts"><button class="book-shelf secondary">All books</button><button class="book-out">Borrow</button><button class="book-back secondary">Give back</button></div>
      </div>
    </div>`;
    document.body.append(this.el);
    const q = s => this.el.querySelector(s);
    this.title = q('h2');
    this.shelf = q('.library-shelf');
    this.reader = q('.library-reader');
    q('.pet-close').addEventListener('click', () => this.close());
    this.el.addEventListener('pointerdown', e => e.target === this.el && this.close());
    q('.book-prev').addEventListener('click', () => this.turn(-1));
    q('.book-next').addEventListener('click', () => this.turn(1));
    q('.book-shelf').addEventListener('click', () => this.showShelf());
    q('.book-out').addEventListener('click', () => this.book && this.onOut(this.book.id));
    q('.book-back').addEventListener('click', () => this.book && this.onBack(this.book.id));
  }

  get open() {
    return !this.el.classList.contains('hidden');
  }

  // At the library: every book on the shelf.
  show(books) {
    this.books = books || [];
    this.atLibrary = true;
    this.el.classList.remove('hidden');
    this.showShelf();
  }

  // Pulled off a shelf in the library: that book, open, ready to read (or check out).
  pull(id, books) {
    const book = bookById(id);
    if (!book) return;
    this.books = books || [];
    this.atLibrary = true;
    this.el.classList.remove('hidden');
    this.openBook(book);
  }

  // Anywhere: read one you've checked out.
  read(id) {
    const book = bookById(id);
    if (!book) return;
    this.atLibrary = false;
    this.el.classList.remove('hidden');
    this.openBook(book);
  }

  // The server says which books you've got now.
  setBooks(books, got) {
    this.books = books || [];
    if (got) this.sounds?.coin?.();
    if (!this.open) return;
    if (this.book) this.drawPage();
    else this.showShelf();
  }

  showShelf() {
    this.book = null;
    this.title.textContent = `📚 Your books: ${this.books.length} of ${MAX_BOOKS}`;
    this.reader.classList.add('hidden');
    this.shelf.classList.remove('hidden');
    this.shelf.textContent = '';
    for (const b of BOOKS) {
      const card = document.createElement('button');
      card.className = 'library-book' + (this.books.includes(b.id) ? ' mine' : '');
      card.style.setProperty('--cover', b.color);
      card.title = b.title;
      const icon = document.createElement('span');
      icon.className = 'big';
      icon.textContent = b.icon;
      const name = document.createElement('b');
      name.textContent = b.title;
      card.append(icon, name);
      card.addEventListener('click', () => this.openBook(b));
      this.shelf.append(card);
    }
  }

  openBook(book) {
    this.book = book;
    this.page = 0;
    this.shelf.classList.add('hidden');
    this.reader.classList.remove('hidden');
    this.drawPage();
    this.sounds?.click?.();
  }

  turn(d) {
    if (!this.book) return;
    const p = Math.max(0, Math.min(this.book.pages.length - 1, this.page + d));
    if (p === this.page) return;
    this.page = p;
    this.drawPage();
    this.sounds?.click?.();
  }

  drawPage() {
    const b = this.book, [pic, words] = b.pages[this.page], q = s => this.el.querySelector(s);
    this.title.textContent = `${b.icon} ${b.title}`;
    q('.book-page').style.setProperty('--cover', b.color);
    q('.book-pic').textContent = pic;
    q('.book-words').textContent = words;
    q('.book-num').textContent = `${this.page + 1} / ${b.pages.length}`;
    q('.book-prev').disabled = this.page === 0;
    q('.book-next').disabled = this.page === b.pages.length - 1;
    const mine = this.books.includes(b.id);
    q('.book-shelf').classList.toggle('hidden', !this.atLibrary);
    q('.book-out').classList.toggle('hidden', !this.atLibrary || mine);
    q('.book-out').disabled = this.books.length >= MAX_BOOKS;
    q('.book-back').classList.toggle('hidden', !this.atLibrary || !mine);
  }

  // Arrow keys turn the pages; Escape closes.
  key(e) {
    if (e.code === 'Escape') this.close();
    else if (e.code === 'ArrowRight' || e.code === 'KeyD') this.turn(1);
    else if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.turn(-1);
  }

  close() {
    if (!this.open) return;
    this.el.classList.add('hidden');
    this.book = null;
    this.onClose();
  }
}

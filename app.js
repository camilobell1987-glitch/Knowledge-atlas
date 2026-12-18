// ===== Step 3: storing notes =====

// The name your notes are saved under in the browser's storage
const STORAGE_KEY = 'atlas-notes';
// The kinds of note you can make; used to build the Type dropdown
const TYPES = ['Place', 'Person', 'Event', 'Era', 'Theme', 'Source'];

// Reads your saved notes when the page opens
function loadNotes() {
  // "try" lets us catch problems instead of crashing
  try {
    // Gets the saved text and turns it back into a list; "|| []" means "or an empty list if nothing is saved"
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  // Runs only if the saved text was broken
  } catch {
    // Starts with no notes rather than crashing
    return [];
  }
}

// Saves all notes to the browser's storage
function saveNotes() {
  // Turns the list into text (storage only holds text) and saves it
  localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
}

// Makes a unique id for each new note
function makeId() {
  // Current time in letters and numbers, plus 5 random characters
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

// All your notes, loaded from storage. "let" because this list gets replaced later
let notes = loadNotes();
// The id of the note on screen; null means no note is open
let openId = null;
// ===== Step 4: showing the list and a note =====

// Finds the empty list in the sidebar
const listEl = document.getElementById('note-list');
// Finds the area where a note is shown
const viewEl = document.getElementById('view');
// Finds the search box
const searchEl = document.getElementById('search');

// Makes text safe to put on the page, so a "<" in a note can't become real HTML
function escapeHtml(text) {
  // Swaps each risky character for its safe code
  return String(text).replace(/[&<>"']/g, char => ({
    // The table of swaps: & becomes &amp; and so on
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  // Looks up the character being swapped in that table
  }[char]));
}

// Draws the list of notes in the sidebar
function renderList() {
  // What's typed in the search box, without spaces at the ends, in lowercase
  const query = searchEl.value.trim().toLowerCase();
  // Builds the list of notes to show
  const matches = notes
    // Keeps only notes whose title or text contains the search words
    .filter(note => (note.title + ' ' + note.body).toLowerCase().includes(query))
    // Sorts them A to Z by title
    .sort((a, b) => a.title.localeCompare(b.title));

  // Turns each note into a list item and puts them all on the page.
  // data-id stores the note's id on its button; class "current" marks the open note;
  // the coloured label shows the note's type; escapeHtml keeps the title safe
  listEl.innerHTML = matches.map(note => `
    <li>
      <button data-id="${note.id}" class="${note.id === openId ? 'current' : ''}">
        <span class="type type-${note.type}">${note.type}</span>
        ${escapeHtml(note.title)}
      </button>
    </li>`).join('');
}

// Draws the open note in the main area
function renderView() {
  // Finds the note whose id matches the open one
  const note = notes.find(n => n.id === openId);
  // If no note is open...
  if (!note) {
    // ...show a hint instead
    viewEl.innerHTML = '<p class="empty">Pick a note from the list, or click New note.</p>';
    // Stops here
    return;
  }

  // Gets the notes that link to this one (written in Step 5)
  const backlinks = backlinksTo(note);
  // Builds the note on the page: type label and date, title, text with links,
  // the "Linked from" list (or a message if it's empty), and an Edit button
  viewEl.innerHTML = `
    <p><span class="type type-${note.type}">${note.type}</span> ${escapeHtml(note.date)}</p>
    <h2>${escapeHtml(note.title)}</h2>
    <div class="body">${renderBody(note.body)}</div>
    <h3>Linked from</h3>
    <ul>
      ${backlinks.map(n => `<li><a href="#" data-id="${n.id}">${escapeHtml(n.title)}</a></li>`).join('')
        || '<li class="empty">Nothing links here yet.</li>'}
    </ul>
    <button id="edit-btn">Edit</button>`;
}

// Opens a note: remembers which one, then redraws the list and the note
function openNote(id) {
  // Remembers the open note's id
  openId = id;
  // Redraws the sidebar, so the open note is highlighted
  renderList();
  // Redraws the main area
  renderView();
}
// ===== Step 5: links and backlinks =====

// Finds a note by its title, ignoring capitals and spaces at the ends
function findByTitle(title) {
  // Tidies the title we're looking for
  const wanted = title.trim().toLowerCase();
  // Returns the first note whose tidied title matches, or undefined if none does
  return notes.find(note => note.title.trim().toLowerCase() === wanted);
}

// Turns a note's text into HTML paragraphs, with [[links]] made clickable
function renderBody(body) {
  // Splits the text into paragraphs wherever there's a blank line
  return body.split(/\n\s*\n/).map(paragraph => {
    // Splits each paragraph at every [[link]]; pieces alternate text, link, text, link...
    const html = paragraph.split(/\[\[(.+?)\]\]/).map((part, i) => {
      // Even pieces (0, 2, 4...) are ordinary text: just make them safe
      if (i % 2 === 0) return escapeHtml(part);
      // Odd pieces are link titles: "missing" if that note doesn't exist yet
      const cls = findByTitle(part) ? 'link' : 'link missing';
      // Builds the link, storing the title in data-title for when it's clicked
      return `<a href="#" class="${cls}" data-title="${escapeHtml(part)}">${escapeHtml(part)}</a>`;
    // Glues the pieces of the paragraph back together
    }).join('');
    // Wraps the paragraph in <p> tags
    return `<p>${html}</p>`;
  // Glues all the paragraphs together
  }).join('');
}

// Lists every title a note links to, in lowercase
function linksIn(note) {
  // Finds every [[...]] in the text and keeps the title inside each
  return [...note.body.matchAll(/\[\[(.+?)\]\]/g)].map(match => match[1].trim().toLowerCase());
}

// Finds every note that links to the given note
function backlinksTo(note) {
  // This note's title, tidied
  const title = note.title.trim().toLowerCase();
  // Keeps other notes whose links include this title
  return notes.filter(other => other.id !== note.id && linksIn(other).includes(title));
}
// ===== Step 6: writing and editing =====

// Starts a new, empty note; can take a title (used by dashed links)
function newNote(title = '') {
  // Makes a blank note and opens it in the editor
  renderEditor({ id: makeId(), title, type: 'Place', date: '', body: '' });
}

// Shows the form for writing or editing a note
function renderEditor(note) {
  // True if this note hasn't been saved into the list yet
  const isNew = !notes.includes(note);
  // Builds the form: title, type dropdown (made from TYPES, with the current type selected),
  // date, text, a tip about links, and Save / Cancel buttons. New notes get no Delete button
  viewEl.innerHTML = `
    <form id="editor">
      <label>Title <input name="title" required value="${escapeHtml(note.title)}"></label>
      <label>Type
        <select name="type">
          ${TYPES.map(t => `<option ${t === note.type ? 'selected' : ''}>${t}</option>`).join('')}
        </select>
      </label>
      <label>Date or period <input name="date" value="${escapeHtml(note.date)}" placeholder="e.g. 44 BCE"></label>
      <label>Notes <textarea name="body" rows="12">${escapeHtml(note.body)}</textarea></label>
      <p class="hint">Link to another note by writing its title in double brackets: [[Roman Empire]]</p>
      <button type="submit">Save</button>
      <button type="button" id="cancel-btn">Cancel</button>
      ${isNew ? '' : '<button type="button" id="delete-btn">Delete</button>'}
    </form>`;

  // Finds the form we just put on the page
  const form = document.getElementById('editor');

  // Runs when you press Save
  form.addEventListener('submit', event => {
    // Stops the browser reloading the page, which forms do by default
    event.preventDefault();
    // Reads every field in the form by its name
    const data = new FormData(form);
    // The title typed in, without spaces at the ends
    const title = data.get('title').trim();

    // Looks for another note with the same title
    const clash = findByTitle(title);
    // If one exists and it isn't this note...
    if (clash && clash !== note) {
      // ...warn, because links find notes by title
      alert('You already have a note with that title.');
      // Stops without saving
      return;
    }

    // Copies the form's values into the note
    note.title = title;
    note.type = data.get('type');
    note.date = data.get('date').trim();
    note.body = data.get('body');
    // Adds the note to the list if it's new
    if (isNew) notes.push(note);
    // Saves everything to storage
    saveNotes();
    // Shows the saved note
    openNote(note.id);
  });

  // Runs when you press Cancel
  document.getElementById('cancel-btn').addEventListener('click', () => {
    // Goes back to whatever was open before (or this note, if editing it)
    openNote(isNew ? openId : note.id);
  });

  // Only saved notes have a Delete button
  if (!isNew) {
    // Runs when you press Delete
    document.getElementById('delete-btn').addEventListener('click', () => {
      // Asks "are you sure?"; carries on only if you click OK
      if (confirm(`Delete "${note.title}"?`)) {
        // Keeps every note except this one
        notes = notes.filter(n => n !== note);
        // Saves the shorter list
        saveNotes();
        // Shows the empty view
        openNote(null);
      }
    });
  }
}
// ===== Step 7: clicks and search =====

// Runs whenever anything in the sidebar list is clicked
listEl.addEventListener('click', event => {
  // Finds the note button that was clicked (even if you clicked the text inside it)
  const button = event.target.closest('button[data-id]');
  // Opens that note, using the id stored on the button
  if (button) openNote(button.dataset.id);
});

// Runs whenever anything in the note area is clicked
viewEl.addEventListener('click', event => {
  // Finds the link that was clicked, if any
  const link = event.target.closest('a');
  // If a link was clicked...
  if (link) {
    // ...stop the browser jumping to "#"
    event.preventDefault();
    // A backlink stores an id: open that note
    if (link.dataset.id) {
      openNote(link.dataset.id);
    // A [[link]] stores a title
    } else {
      // Looks up the note with that title
      const target = findByTitle(link.dataset.title);
      // Opens it if it exists...
      if (target) openNote(target.id);
      // ...or starts a new note with that title if it doesn't
      else newNote(link.dataset.title);
    }
  }
  // If the Edit button was clicked, open the open note in the editor
  if (event.target.id === 'edit-btn') {
    renderEditor(notes.find(n => n.id === openId));
  }
});

// The New note button starts a blank note
document.getElementById('new-btn').addEventListener('click', () => newNote());
// Redraws the list every time you type in the search box
searchEl.addEventListener('input', renderList);

// Start the app: draw the page once when it loads (keep this as the very last line)
openNote(null);

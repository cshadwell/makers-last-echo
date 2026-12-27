import {StanzaAttempts, pitchForKey, staffMarkup} from './stanza-feedback.js?v=staff-feedback-2';
import {fitInstrument} from './instrument-fit.js';
import {SamplePiano} from './sample-piano.js?v=staff-feedback-2';
import {NarratedPrologue} from './prologue.js?v=entrance-first-1';

import {assetURL as asset} from './image-assets.js';

export const validFinalLine = text =>
  text.trim().replace(/\.$/, '').trim().toUpperCase().replace(/\s+/g, ' ') === 'A FADED AGE DEFACED';

export class StanzaPlayer extends NarratedPrologue {
  constructor(options) {
    super(options);
    this.endTimes = options.endTimes || [];
    this.audio.addEventListener('timeupdate', () => {
      const endAt = this.endTimes[this.index];
      if (this.phase === 'playing' && Number.isFinite(endAt) && this.audio.currentTime >= endAt) {
        this.advance();
      }
    });
  }

  startInitial() {
    this.sequential = true;
    this.start();
  }
  replay(index) {
    this.stop();
    this.sequential = false;
    this.start(index);
  }
  async advance() {
    if (this.phase !== 'playing') return;
    if (this.sequential) {
      const completion = super.advance();
      this.audio.pause();
      return completion;
    }
    this.stop();
    this.onRest();
  }
}

export class FinalChallenge {
  constructor({audio, settings, storage, onSolved = () => {}}) {
    this.settings = settings;
    this.storage = storage;
    this.solved = false; // Completion is per visit; returning players can solve and replay the ending.
    try {
      const saved = JSON.parse(storage?.getItem(settings.storageKey));
      this.listened = saved?.listened === true || saved?.solved === true;
    } catch {}
    this.feedback = new StanzaAttempts(settings.feedback.phrases);
    this.selectButtons = [];
    this.lamps = [];
    this.panels = [];
    this.buttons = [];
    this.images = [];
    this.ready = false;
    this.entered = false;
    this.sequential = false;

    settings.stanzas.forEach((stanza, index) => {
      const panel = document.createElement('div');
      panel.className = 'stanza-card';
      const frame = document.createElement('div');
      frame.className = 'portrait-frame';
      const blurred = new Image();
      blurred.src = asset(stanza.blurred);
      blurred.alt = '';
      const sharp = new Image();
      sharp.src = asset(stanza.sharp);
      sharp.alt = `Stanza ${index + 1}`;
      sharp.className = 'portrait-sharp';
      const aperture = document.createElement('div'); aperture.className = 'window-aperture';
      const roll = document.createElement('div'); roll.className = 'window-roll';
      const portrait = document.createElement('div'); portrait.className = 'portrait-slot';
      portrait.append(blurred, sharp);
      const staff = document.createElement('div'); staff.className = 'staff-slot';
      staff.innerHTML = staffMarkup(settings.feedback.phrases[index]);
      roll.append(portrait, staff); aperture.append(roll); frame.append(aperture);
      const select = document.createElement('button');
      select.type = 'button'; select.className = 'stanza-select'; select.disabled = true;
      select.setAttribute('aria-label', `Select stanza ${index + 1}`); select.setAttribute('aria-pressed', 'false');
      select.onclick = () => this.selectStanza(index);
      frame.append(select); this.selectButtons.push(select);
      const lamps = document.createElement('div'); lamps.className = 'note-lights';
      lamps.setAttribute('role', 'group'); lamps.setAttribute('aria-label', `Stanza ${index + 1} note feedback`);
      const lights = Array.from(settings.feedback.phrases[index], (_, position) => {
        const lamp = document.createElement('span'); lamp.className = 'note-light'; lamp.setAttribute('role','img');
        lamp.setAttribute('aria-label', `Note ${position + 1}: not played`);
        for (const [file, className] of [['lightoff.png','light-off'],['lighton.png','light-on']]) {
          const img = new Image(); img.src = asset(file); img.alt = ''; img.className = className;
          lamp.append(img); this.images.push(img);
        }
        lamps.append(lamp); return lamp;
      });
      this.lamps.push(lights);
      const button = document.createElement('button');
      button.textContent = `Replay stanza ${index + 1}`;
      button.classList.add('wooden-button');
      button.setAttribute('aria-label', `Replay stanza ${index + 1}`);
      button.textContent = '';
      const buttonArt = new Image();
      buttonArt.src = asset(`button${index + 1}.png`);
      buttonArt.alt = '';
      button.append(buttonArt);
      this.images.push(buttonArt);
      button.disabled = true;
      button.addEventListener('click', () => {
        if (this.listened && !this.sequential && this.ready) {
          this.selectStanza(index, {replay:true});
        }
      });
      panel.append(frame, button, lamps);
      document.getElementById('stanza-panels').append(panel);
      this.panels.push(frame);
      this.buttons.push(button);
      this.images.push(blurred, sharp);
    });

    const makeVerse = lines => {
      const verse = document.createElement('p');
      verse.className = 'poem-verse';
      lines.forEach(line => {
        const row = document.createElement('span');
        row.textContent = line;
        verse.append(row);
      });
      return verse;
    };
    this.poemSheets = settings.poemStanzas.map((lines, index) => {
      const sheet = document.createElement('div');
      sheet.className = 'stanza-sheet';
      const image = new Image();
      image.src = asset(settings.parchmentImage);
      image.alt = '';
      sheet.setAttribute('aria-hidden', 'true');
      const content = document.createElement('div');
      content.className = 'stanza-handwriting';
      content.append(makeVerse(index === 3 ? [...lines, '…'] : lines));
      sheet.append(image, content);
      document.getElementById('stanza-readalong').append(sheet);
      this.images.push(image);
      return sheet;
    });
    const fullPoem = document.getElementById('full-poem-image');
    fullPoem.src = asset(settings.parchmentImage);
    fullPoem.alt = '';
    const fullText = document.getElementById('full-poem-text');
    settings.poemStanzas.forEach(lines => fullText.append(makeVerse(lines)));
    this.images.push(fullPoem);

    const piano = document.getElementById('keyboard-image');
    piano.src = asset(settings.pianoImage);
    this.images.push(piano);
    this.player = new StanzaPlayer({
      audio,
      clips: settings.stanzas.map(stanza => asset(stanza.audio)),
      endTimes: settings.stanzas.map(stanza => stanza.endAt),
      holdMs: settings.stanzaGapMs,
      images: this.images,
      onScene() {},
      onPlaying: index => this.reveal(index),
      onAdvance: async next => {
        if (next === settings.stanzas.length) {
          this.player.stop();
          this.reveal(null);
          if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
            await new Promise(resolve => setTimeout(resolve, 800));
          }
          this.listened = true;
          this.sequential = false;
          this.save();
          this.render();
        }
      },
      onRetry: show => this.recovery(show ? 'Playback was interrupted. Retry to continue this stanza.' : ''),
      onReady: ready => {
        this.ready = ready;
        if (!ready && this.entered) this.recovery('The recordings or images could not load. Please retry.');
        if (ready && this.entered && this.sequential) this.startInitial();
        this.render();
      },
    });
    const complete = document.getElementById('complete-line');
    complete.classList.add('wooden-button');
    complete.setAttribute('aria-label', 'Complete the final line');
    complete.textContent = '';
    const completeArt = new Image();
    completeArt.src = asset('complete_button.png');
    completeArt.alt = '';
    complete.append(completeArt);
    this.images.push(completeArt);
    fitInstrument(document.getElementById('puzzle'));
    this.player.onRest = () => this.reveal(null);
    this.piano = new SamplePiano({
      root: document.getElementById('future-key-regions'),
      settings: settings.piano,
      captureNoteContext: () => this.feedback.context(),
      onNote: (id, context) => this.judgeNote(id, context),
    });
    document.getElementById('retry-stanza').onclick = () => {
      if (this.player.phase === 'retry') this.player.retry();
      else if (!this.ready) this.player.prepare();
    };
    document.getElementById('complete-line').onclick = () => {
      if (this.listened && !this.sequential) document.getElementById('line-dialog').showModal();
    };
    document.getElementById('cancel-line').onclick = () => document.getElementById('line-dialog').close();
    document.getElementById('line-form').onsubmit = event => {
      event.preventDefault();
      if (!this.listened || this.sequential || this.ending) return;
      const value = document.getElementById('missing-line').value;
      if (!validFinalLine(value)) {
        document.getElementById('line-feedback').textContent = 'Not quite. Listen again.';
        return;
      }
      this.ending = true;
      this.piano.stop();
      this.solved = true;
      this.player.stop();
      this.reveal(null);
      this.save();
      this.render();
      const note = document.getElementById('line-dialog');
      document.getElementById('missing-line').readOnly = true;
      document.getElementById('missing-line').blur();
      note.classList.add('is-completed');
      // Keep the completed note visible, outside the modal top layer so the cinematic curtain covers it.
      note.close();
      note.show();
      document.getElementById('missing-line').blur();
      onSolved();
    };
    window.addEventListener('pagehide', () => this.piano.stop());
    this.render();
  }

  prepare() {
    this.piano.prepareEffect(asset(this.settings.feedback.sound)).catch(() => {});
    return this.player.prepare();
  }

  selectStanza(index, {replay = false} = {}) {
    if (!this.listened || this.sequential || this.ending || !this.entered || !this.ready) return;
    this.feedback.select(index);
    this.renderFeedback();
    if (replay) this.player.replay(index);
    else if (this.player.active && this.player.index !== index) {
      this.player.stop(); this.reveal(null);
    }
  }

  judgeNote(id, context) {
    if (!this.listened || this.sequential || this.ending || !this.entered) return;
    const result = this.feedback.submit(pitchForKey(id), context);
    if (result.ignored) return;
    this.renderFeedback();
    const status = document.getElementById('note-feedback-status');
    status.textContent = result.solved
      ? `Stanza ${result.index + 1} complete. Handwritten notation revealed.`
      : `Stanza ${result.index + 1}, note ${result.position + 1} of ${this.settings.feedback.phrases[result.index].length}: ${result.correct ? 'correct' : 'not matched'}.${result.complete ? ' The next key starts a fresh attempt.' : ''}`;
    if (result.solved) {
      this.panels[result.index].style.setProperty('--roll-ms', `${this.settings.feedback.rollMs}ms`);
      void this.piano.playEffect(asset(this.settings.feedback.sound), this.settings.feedback.soundVolume);
    }
  }

  renderFeedback() {
    if (!this.feedback) return;
    const enabled = this.listened && !this.sequential && !this.ending && this.entered && this.ready;
    this.panels.forEach((panel, index) => {
      const selected = this.feedback.selected === index;
      panel.classList.toggle('is-selected', !!enabled && selected);
      panel.classList.toggle('is-melody-solved', !this.sequential && this.feedback.solved[index]);
      const select = this.selectButtons[index];
      select.disabled = !enabled; select.setAttribute('aria-pressed', String(!!enabled && selected));
      select.setAttribute('aria-label', `Select stanza ${index + 1}${this.feedback.solved[index] ? ', notation revealed' : ''}`);
      const attemptLength = this.feedback.attempts[index].length;
      this.lamps[index].forEach((lamp, position) => {
        const match = this.feedback.matches[index][position];
        lamp.classList.toggle('is-lit', match === true);
        lamp.classList.toggle('is-wrong', match === false);
        lamp.classList.toggle('is-next', !!enabled && selected && !this.feedback.solved[index] && position === attemptLength);
        const current = enabled && selected && !this.feedback.solved[index] && position === attemptLength;
        lamp.setAttribute('aria-label', `Note ${position + 1}: ${current ? 'current note, yellow' : match === null ? 'not played' : match ? 'correct, green' : 'not matched, red'}`);
      });
    });
  }

  prepareEntry({playSequence = false, skipListening = false} = {}) {
    if (skipListening) { this.listened = true; this.save(); }
    this.sequential = playSequence || !this.listened;
    this.render();
  }

  enter(options = {}) {
    this.entered = true;
    this.piano?.preload();
    this.prepareEntry(options);
    if (!this.sequential) return;
    if (this.ready) this.startInitial();
    else this.recovery('Loading the stanzas. Retry if loading fails.');
  }

  startInitial() {
    if (this.player.active) return;
    this.sequential = true;
    this.recovery('');
    this.render();
    this.player.startInitial();
  }

  stop() {
    this.entered = false;
    this.piano.setEnabled(false);
    this.player.stop();
    this.reveal(null);
  }

  reveal(index) {
    this.poemSheets?.forEach((sheet, i) => {
      const active = (this.sequential || !this.listened) && i === index;
      sheet.classList.toggle('is-reading', active);
      sheet.setAttribute('aria-hidden', String(!active));
    });
    this.panels.forEach((panel, i) => {
      panel.classList.toggle('is-sharp', (this.solved && !this.sequential) || i === index);
      panel.classList.toggle('is-playing', i === index);
    });
  }

  recovery(message) {
    document.getElementById('stanza-recovery').hidden = !message;
    document.getElementById('stanza-status').textContent = message;
  }

  render() {
    const enabled = !this.ending && !!this.listened && !this.sequential;
    document.getElementById('puzzle').classList.toggle('initial-listening', this.sequential || !this.listened);
    document.getElementById('stanza-readalong').hidden = !this.sequential && !!this.listened;
    this.piano?.setEnabled(enabled && this.entered);
    this.buttons.forEach(button => { button.disabled = !enabled || !this.ready; });
    document.getElementById('complete-line').disabled = !enabled;
    document.getElementById('final-victory').hidden = !this.solved || this.sequential;
    this.reveal(this.player?.phase === 'playing' ? this.player.index : null);
    this.renderFeedback();
  }

  save() {
    try {
      this.storage.setItem(this.settings.storageKey, JSON.stringify({listened: !!this.listened}));
    } catch {
      const status = document.getElementById('save-status');
      status.hidden = false;
      status.textContent = 'Progress could not be saved in this browser. Keep this page open.';
    }
  }
}

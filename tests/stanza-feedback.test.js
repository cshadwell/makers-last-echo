import test from 'node:test';import assert from 'node:assert/strict';
import {StanzaAttempts,pitchForKey,staffMarkup} from '../stanza-feedback.js';
const phrases=['A','FADED','AGE','DEFACED'];
test('both octaves of every white key have the same pitch class; sharps remain distinct',()=>{
 const expected=['C','D','E','F','G','A','B'];
 for(let i=0;i<15;i++)assert.equal(pitchForKey(`white-${String(i+1).padStart(2,'0')}`),expected[i%7]);
 assert.equal(pitchForKey('black-01'),'C#');assert.equal(pitchForKey('black-06'),'C#');assert.equal(pitchForKey('white-00'),null);assert.equal(pitchForKey('white-16'),null);
 for(const note of ['A3','A4','A5']){const model=new StanzaAttempts(phrases);model.beginAttempt(0);assert.equal(model.submit(note).solved,true);}
 const sharp=new StanzaAttempts(phrases);sharp.beginAttempt(0);assert.equal(sharp.submit('A#4').correct,false);
});
test('wrong presses still advance the position, and later correct positions light independently',()=>{
 const m=new StanzaAttempts(phrases);m.beginAttempt(1);
 for(const note of ['C','C','C','E','D'])m.submit(note);
 assert.deepEqual(m.matches[1],[false,false,false,true,true]);assert.equal(m.solved[1],false);
});
test('practice is unscored; one full attempt requires another repeat before scoring again',()=>{
 const m=new StanzaAttempts(phrases);
 assert.equal(m.submit('A').ignored,true);assert.equal(m.active,false);
 assert.ok(m.matches.every(row=>row.every(x=>x===null)));
 m.beginAttempt(1);
 for(const note of ['F','A','D','C','C'])m.submit(note);
 assert.deepEqual(m.matches[1],[true,true,true,false,false]);assert.equal(m.active,false);
 for(const note of phrases[1])assert.equal(m.submit(note).ignored,true);
 assert.deepEqual(m.matches[1],[true,true,true,false,false]);assert.equal(m.solved[1],false);
 m.beginAttempt(1);assert.deepEqual(m.matches[1],[null,null,null,null,null]);
 for(const note of phrases[1])m.submit(note);
 assert.equal(m.solved[1],true);assert.deepEqual(m.matches[1],[true,true,true,true,true]);
});
test('a single-note stanza also gets only one scored press per repeat',()=>{
 const m=new StanzaAttempts(phrases);m.beginAttempt(0);m.submit('C');
 assert.equal(m.submit('A').ignored,true);assert.equal(m.matches[0][0],false);
 m.beginAttempt(0);assert.equal(m.submit('A5').solved,true);
});
test('a solved stanza stays revealed while other stanzas and later attempts remain independent',()=>{
 const m=new StanzaAttempts(phrases);m.beginAttempt(0);m.submit('A');assert.equal(m.submit('C').ignored,true);
 m.beginAttempt(2);m.submit('A');m.beginAttempt(0);assert.equal(m.solved[0],true);m.beginAttempt(2);assert.deepEqual(m.attempts[2],[]);
 assert.equal(new StanzaAttempts(phrases).solved.some(Boolean),false,'completion lasts only for the visit');
});
test('selection invalidates a delayed key event; replay restarts only the selected unsolved attempt',()=>{
 const m=new StanzaAttempts(phrases);const stale=m.context();m.beginAttempt(1);
 assert.equal(m.submit('A',stale).ignored,true);assert.equal(m.attempts[1].length,0);
 m.submit('F');m.beginAttempt(1);assert.deepEqual(m.matches[1],[null,null,null,null,null]);
});
test('all four complete phrases solve once, with notation containing note heads and no note-letter labels',()=>{
 const m=new StanzaAttempts(phrases);
 phrases.forEach((phrase,index)=>{m.beginAttempt(index);let solves=0;for(const note of phrase)solves+=Number(m.submit(note+'5').solved);assert.equal(solves,1);assert.equal(m.submit('C').ignored,true);
 const markup=staffMarkup(phrase);assert.equal((markup.match(/<ellipse/g)||[]).length,phrase.length);assert.ok(!/<text[^>]*>[A-G]</.test(markup));});
 assert.ok(m.solved.every(Boolean));
});

test('replay practice stays unscored until the clip finishes, including delayed decoded notes',()=>{
 const m=new StanzaAttempts(phrases);m.prepareAttempt(1);
 const practice=m.context();
 for(const note of phrases[1])assert.equal(m.submit(note).ignored,true);
 assert.deepEqual(m.matches[1],[null,null,null,null,null]);assert.equal(m.active,false);
 assert.equal(m.finishPlayback(0),false);
 assert.equal(m.finishPlayback(1),true);
 assert.equal(m.submit('F',practice).ignored,true,'a click made during playback cannot count after decoding');
 assert.equal(m.submit('F').correct,true);
 assert.equal(m.finishPlayback(1),false,'duplicate playback events cannot rearm a finished attempt');
 for(const note of 'ADED')m.submit(note);assert.equal(m.solved[1],true);
 m.prepareAttempt(1);assert.equal(m.finishPlayback(1),false);assert.equal(m.active,false);
});
test('switching replay cancels the earlier pending attempt',()=>{
 const m=new StanzaAttempts(phrases);m.prepareAttempt(1);m.prepareAttempt(2);
 assert.equal(m.finishPlayback(1),false);assert.equal(m.active,false);
 assert.equal(m.finishPlayback(2),true);assert.equal(m.submit('A').correct,true);
});

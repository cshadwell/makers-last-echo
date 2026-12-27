import test from 'node:test';import assert from 'node:assert/strict';
import {StanzaAttempts,pitchForKey,staffMarkup} from '../stanza-feedback.js';
const phrases=['A','FADED','AGE','DEFACED'];
test('both octaves of every white key have the same pitch class; sharps remain distinct',()=>{
 const expected=['C','D','E','F','G','A','B'];
 for(let i=0;i<15;i++)assert.equal(pitchForKey(`white-${String(i+1).padStart(2,'0')}`),expected[i%7]);
 assert.equal(pitchForKey('black-01'),'C#');assert.equal(pitchForKey('black-06'),'C#');assert.equal(pitchForKey('white-00'),null);assert.equal(pitchForKey('white-16'),null);
 for(const note of ['A3','A4','A5']){const model=new StanzaAttempts(phrases);assert.equal(model.submit(note).solved,true);}
 assert.equal(new StanzaAttempts(phrases).submit('A#4').correct,false);
});
test('wrong presses still advance the position, and later correct positions light independently',()=>{
 const m=new StanzaAttempts(phrases);m.select(1);
 for(const note of ['C','C','C','E','D'])m.submit(note);
 assert.deepEqual(m.matches[1],[false,false,false,true,true]);assert.equal(m.solved[1],false);
});
test('each new attempt clears the previous pattern instead of accumulating correct positions',()=>{
 const m=new StanzaAttempts(phrases);m.select(1);
 for(const note of ['F','A','D','C','C'])m.submit(note);
 assert.deepEqual(m.matches[1],[true,true,true,false,false]);
 m.submit('C');assert.deepEqual(m.matches[1],[false,null,null,null,null]);
 for(const note of ['C','C','E','D'])m.submit(note);
 assert.equal(m.solved[1],false);assert.deepEqual(m.matches[1],[false,false,false,true,true]);
 for(const note of phrases[1])m.submit(note);
 assert.equal(m.solved[1],true);assert.deepEqual(m.matches[1],[true,true,true,true,true]);
});
test('a solved stanza stays revealed while other stanzas and later attempts remain independent',()=>{
 const m=new StanzaAttempts(phrases);m.submit('A');assert.equal(m.submit('C').ignored,true);
 m.select(2);m.submit('A');m.select(0);assert.equal(m.solved[0],true);m.select(2);assert.deepEqual(m.attempts[2],[]);
 assert.equal(new StanzaAttempts(phrases).solved.some(Boolean),false,'completion lasts only for the visit');
});
test('selection invalidates a delayed key event; replay restarts only the selected unsolved attempt',()=>{
 const m=new StanzaAttempts(phrases);const stale=m.context();m.select(1);
 assert.equal(m.submit('A',stale).ignored,true);assert.equal(m.attempts[1].length,0);
 m.submit('F');m.select(1);assert.deepEqual(m.matches[1],[null,null,null,null,null]);
});
test('all four complete phrases solve once, with notation containing note heads and no note-letter labels',()=>{
 const m=new StanzaAttempts(phrases);
 phrases.forEach((phrase,index)=>{m.select(index);let solves=0;for(const note of phrase)solves+=Number(m.submit(note+'5').solved);assert.equal(solves,1);assert.equal(m.submit('C').ignored,true);
 const markup=staffMarkup(phrase);assert.equal((markup.match(/<ellipse/g)||[]).length,phrase.length);assert.ok(!/<text[^>]*>[A-G]</.test(markup));});
 assert.ok(m.solved.every(Boolean));
});

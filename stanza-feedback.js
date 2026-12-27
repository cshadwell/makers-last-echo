const WHITE = ['C','D','E','F','G','A','B'];
const BLACK = ['C#','D#','F#','G#','A#'];
export function pitchForKey(id) {
  const match=/^(white|black)-(\d{2})$/.exec(id || '');
  if(!match)return null;
  const index=Number(match[2])-1, white=match[1]==='white';
  if(index<0||index>=(white?15:10))return null;
  return (white?WHITE:BLACK)[index%(white?7:5)];
}
export function pitchClass(note) {
  const match=/^([A-G])([#b]?)(?:-?\d+)?$/i.exec(String(note));
  return match?match[1].toUpperCase()+match[2]:null;
}
export class StanzaAttempts {
  constructor(phrases) {
    this.phrases=phrases.map(phrase=>Array.from(phrase,pitchClass));
    this.selected=null;this.pending=null;this.active=false;this.run=0;this.solved=phrases.map(()=>false);
    this.attempts=phrases.map(()=>[]);this.matches=phrases.map(p=>Array(p.length).fill(null));
  }
  beginAttempt(index) {
    if(!this.phrases[index])return false;
    this.selected=index;this.pending=null;this.run++;this.active=!this.solved[index];
    if(!this.solved[index])this.reset(index);
    return true;
  }
  prepareAttempt(index) {
    if(!this.beginAttempt(index))return false;
    this.active=false;
    this.pending=this.solved[index]?null:index;
    return true;
  }
  finishPlayback(index) {
    if(this.pending!==index||this.selected!==index)return false;
    this.pending=null;this.run++;this.active=true;
    return true;
  }
  reset(index) {this.attempts[index]=[];this.matches[index]=this.phrases[index].map(()=>null);}
  context() {return {stanza:this.selected,run:this.run};}
  submit(note,context=this.context()) {
    const index=this.selected,target=this.phrases[index];
    if(!this.active||context.run!==this.run||context.stanza!==index||this.solved[index]||!pitchClass(note))return {ignored:true};
    const position=this.attempts[index].length,correct=pitchClass(note)===target[position];
    this.attempts[index].push(pitchClass(note));this.matches[index][position]=correct;
    const complete=this.attempts[index].length===target.length;
    const solved=complete&&this.matches[index].every(Boolean);
    if(complete)this.active=false;
    if(solved)this.solved[index]=true;
    return {index,position,correct,complete,solved};
  }
}

// Untimed pitch notation for the user-supplied clues; no letter labels are rendered.
export function staffMarkup(notes) {
  const ys={C:535,D:517.5,E:500,F:482.5,G:465,A:447.5,B:430};
  const width=notes.length>5?720:600;
  const start=notes.length>1?190:340,end=width-64;
  const heads=Array.from(notes,(note,i)=>{
    const x=notes.length===1?start:start+i*(end-start)/(notes.length-1),y=ys[note];
    return `${note==='C'?`<path d="M${x-23} 535h46"/>`:''}<ellipse cx="${x}" cy="${y}" rx="14" ry="10" transform="rotate(-18 ${x} ${y})" fill="#3e2818"/><path d="M${x+12} ${y-3}v-86"/>`;
  }).join('');
  return `<svg viewBox="0 0 ${width} 900" aria-hidden="true" class="handwritten-staff"><defs><filter id="ink-${notes.length}" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".08" numOctaves="2" seed="7" result="grain"/><feDisplacementMap in="SourceGraphic" in2="grain" scale="1.2"/></filter></defs><g stroke="#3e2818" stroke-width="3" stroke-linecap="round" fill="none" filter="url(#ink-${notes.length})">${[360,395,430,465,500].map((y,i)=>`<path d="M24 ${y} Q${width*.45} ${y+(i%2?1.1:-1.1)} ${width-20} ${y}"/>`).join('')}<text x="23" y="502" stroke="none" fill="#3e2818" font-family="Georgia, 'Times New Roman', serif" font-size="174">𝄞</text><g stroke="none" fill="#3e2818" font-family="Georgia,serif" font-style="italic" font-size="48"><text x="127" y="414">4</text><text x="127" y="468">4</text></g>${heads}</g></svg>`;
}

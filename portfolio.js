// The same live site markup travels from the reel to the index and into the editor.
export const reelStops = [9.48, 10.43, 11.31];
export const reelEnd = 12.04;
const projects = [
  ['still', 'Stillwater', 'Alpine retreats', 'portfolio-3.jpg', 'strong'],
  ['atelier', 'Atelier 08', 'Interior design', 'hotel-room.jpg', 'strong'],
  ['ascent', 'Ascent', 'Trail guides', 'portfolio-2.jpg', 'strong'],
  ['restaurant', 'Lido', 'Restaurant', null, '.lido-copy strong'],
  ['shop', 'Form', 'Online shop', null, '.form-copy strong'],
  ['hotel', 'Casa Sol', 'Boutique hotel', null, '.sol-copy strong'],
  ['portfolio', 'Mira Vale', 'Photography', null, 'strong']
];
const designs = {
  still: `<span class="mock-header"><b>∿∿</b> THE LODGE　　 EXPERIENCES　　 GETTING HERE <i>Book a stay ↗</i></span>
    <span class="lake-type"><small>PRIVATE ALPINE RETREATS</small><strong>Stillwater</strong></span>
    <span class="lake-base">01　──　03 <i>↓</i> THE DOLOMITES</span>`,
  atelier: `<span class="mock-header"><b>A<span> / </span>08</b> Projects　　 Studio　　 Contact ↗</span>
    <strong>Atelier 08</strong><i>Interiors</i><small>RESIDENTIAL　 /　 08</small><b class="atelier-go">↗</b>`,
  ascent: `<span class="mock-header"><b>◢◢</b><span>TRAIL INDEX　　 FIELD NOTES</span><i>MENU　＝</i></span>
    <strong>Ascent</strong>
    <svg viewBox="0 0 500 150" fill="none"><path d="M-10 138Q62 73 130 84T244 49T351 44T511 10" stroke="currentColor" stroke-dasharray="4 4"/><circle cx="244" cy="49" r="5" fill="currentColor"/><circle cx="244" cy="49" r="10" stroke="currentColor"/></svg>
    <span class="peak-label">01 / 06　　 THE RIDGELINE</span><span class="peak-link">Explore trails　 ↗</span>`
};

function makeScreen(index) {
  const [id, , , file] = projects[index];
  let screen;
  if (file) {
    screen = document.createElement('span');
    screen.className = 'site-preview ' + id;
    screen.innerHTML = '<img alt="">' + designs[id];
    screen.querySelector('img').src = new URL('./assets/' + file, import.meta.url).href;
  } else {
    screen = document.querySelector('.showcase [data-project="' + id + '"] .site-preview').cloneNode(true);
  }
  screen.setAttribute('aria-hidden', 'true');
  return screen;
}

const clamp = n => Math.min(1,Math.max(0,n));
function ease(t,a,b) {
  const v=clamp((t-a)/(b-a));
  return v*v*(3-2*v);
}

// Each end of the strip has an extra frame outside the three scroll stops.
// Use a common arc so the shoulder frames and their horizons stay aligned.
export function drawReel(reel, index, aperture) {
  const selected = Math.round(index);
  const frames = reel.querySelector('.reel-track').children;
  const spread = ease(aperture,.12,1);
  reel.style.setProperty('--open',spread);
  for (let i=0; i<frames.length; i++) {
    const card=frames[i], d=i-1-index, a=Math.abs(d);
    const focus=1-ease(a,0,1.07);
    const x=d*96*spread, y=10*Math.pow(a,1.6)*spread;
    const scale=(.06+.94*aperture)*(.78+.22*focus);
    card.style.transform='translate(-50%, -50%) translate('+x+'%,'+y+'%) rotate('+
      (d*9*spread - (1-aperture)*24)+'deg) scale('+scale+')';
    card.style.opacity=(1-ease(a,1.25,1.75))*(i===selected+1?1:spread);
    card.style.setProperty('--drift',Math.min(1,Math.max(-1,d)));
    card.style.zIndex=String(10-Math.round(a*4));
    card.style.setProperty('--shade',.55*(1-focus));
    if (card.inert!==(i!==selected+1)) card.inert=i!==selected+1;
  }
  if (reel.dataset.frame!==String(selected)) {
    reel.dataset.frame=selected;
    const [,name,category]=projects[selected];
    reel.querySelector('h3').textContent=name;
    reel.querySelector('.reel-caption p').textContent='0'+(selected+1)+' / 03　'+category;
  }
}

export function mountPortfolio() {
  const reel=document.querySelector('.work-reel');
  const track=reel.querySelector('.reel-track');
  const dialog=document.querySelector('.collection');
  const list=dialog.querySelector('.collection-list');
  const indexPane=dialog.querySelector('.collection-index');
  const back=dialog.querySelector('.collection-back');
  const identity=dialog.querySelector('.collection-id');
  const space=dialog.querySelector('.play-space');
  const desk=space.querySelector('.play-desk');
  const screenBox=space.querySelector('.play-screen');
  const device=space.querySelector('.play-device');
  const input=space.querySelector('input');
  const steps=[...space.querySelectorAll('.play-steps button')];
  const colours=[...space.querySelectorAll('.play-colours button')];
  const font=space.querySelector('.play-font');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const positions=[0,.36,.63,1];
  const labels=['Set the layout.','Bring in the photo.','Make it yours.','Fit the phone.'];
  let project, headline, original, fontIndex, selectedStep, frame=0, returnScroll=0, manual=2;
  const changes=new Map();

  function entry(i, reelCard) {
    const [,title,category]=projects[i];
    const item=document.createElement('button');
    item.type='button';
    item.className=reelCard?'reel-frame':'index-card';
    item.setAttribute('aria-label','Edit '+title+' in the playground');
    if(reelCard) item.setAttribute('aria-haspopup','dialog');
    item.append(makeScreen(i));
    if (!reelCard) {
      item.insertAdjacentHTML('beforeend','<span class="index-label"><b>'+title+'</b><span>'+category+'</span><i>↗</i></span>');
    } else {
      const link=document.createElement('span');
      link.className='enter-play';
      link.textContent='Open playground ↗';
      item.append(link);
    }
    item.addEventListener('click',()=>openEditor(i));
    return item;
  }
  for (const i of [4,0,1,2,3]) track.append(entry(i,true));
  projects.forEach((_,i)=>list.append(entry(i,false)));

  for(const button of reel.querySelectorAll('[data-step]')){
    button.addEventListener('click',()=>{
      const to=(Number(reel.dataset.frame)+Number(button.dataset.step)+3)%3;
      if(!reel.closest('.pinned')) return drawReel(reel,to,1);
      const h=reel.parentElement.getBoundingClientRect().height;
      const start=document.getElementById('reel').getBoundingClientRect().top+scrollY;
      window.scrollTo({top:start+(reelStops[to]-reelStops[0])*h,behavior:'smooth'});
    });
  }

  function showIndex() {
    const fresh=!dialog.open;
    if(fresh) returnScroll=0;
    space.hidden=true;
    back.hidden=true;
    indexPane.hidden=false;
    identity.textContent='d/str/ct.　 /　 Concept sites';
    dialog.setAttribute('aria-labelledby','collection-title');
    if(fresh) dialog.showModal();
    indexPane.scrollTop=returnScroll;
    if(!fresh && project!=null) list.children[project].focus({preventScroll:true});
  }
  reel.querySelector('.portfolio-link').onclick=showIndex;
  back.onclick=showIndex;
  dialog.querySelector('.collection-close').onclick=()=>dialog.close();
  dialog.addEventListener('close',()=>{
    cancelAnimationFrame(frame);
    frame=0;
    returnScroll=0;
  });

  function openEditor(i) {
    if(dialog.open) returnScroll=indexPane.scrollTop;
    project=i;
    const [,name,,,selector]=projects[i];
    const screen=makeScreen(i);
    headline=screen.querySelector(selector);
    headline.classList.add('live-title');
    original=headline.textContent;
    screenBox.replaceChildren(screen);
    indexPane.hidden=true;
    back.hidden=false;
    space.hidden=false;
    selectedStep=-1;
    manual=2;
    identity.textContent=name+'　 /　 Playground';
    dialog.setAttribute('aria-labelledby','play-title');
    if(!dialog.open) dialog.showModal();
    space.scrollTo({top:0,behavior:'instant'});
    space.focus({preventScroll:true});
    restore(changes.get(i));
    paint();
  }

  function restore(settings) {
    input.value=settings?.title ?? original;
    fontIndex=settings?.font ?? 0;
    colours.forEach((c,i)=>c.setAttribute('aria-pressed',String(i===(settings?.colour ?? 0))));
    update();
  }
  function update(){
    const colour=colours.findIndex(c=>c.getAttribute('aria-pressed')==='true');
    const text=input.value.trim()||original;
    const family=['','Georgia,serif','var(--mono)','var(--studio-sans)'][fontIndex];
    headline.textContent=text;
    headline.style.fontFamily=family;
    headline.style.color=colours[colour].style.getPropertyValue('--swatch');
    headline.classList.toggle('recoloured',colour>0);
    font.querySelector('span').textContent=['Font','Serif','Mono','Sans'][fontIndex];
    changes.set(project,{title:input.value,colour,font:fontIndex});
    fitText();
  }
  function fitText() {
    // Fit the headline to the available column, including user-entered text.
    const screen=screenBox.firstElementChild;
    if(!screen || !screen.clientWidth)return;
    const title=screen.querySelector('.live-title');
    title.style.removeProperty('font-size');
    const fraction=screenBox.classList.contains('vertical') ? .89 : [.94,.45,.94,.45,.48,.9,.94][project];
    const max=screen.clientWidth*fraction;
    const measure=document.createRange();
    measure.selectNodeContents(title);
    const width=measure.getBoundingClientRect().width;
    if(width>max){
      // Keep type proportional even while the viewport morphs between shapes.
      const size=parseFloat(getComputedStyle(title).fontSize);
      title.style.fontSize=(size*100*fraction/width)+'cqw';
    }
  }
  function edit(){
    update();
    // Editing before the headline appears should still give immediate feedback.
    if(selectedStep<2 || Number(desk.style.getPropertyValue('--type'))<.95)goToStep(2);
  }
  input.addEventListener('input',edit);
  colours.forEach(button=>button.onclick=()=>{
    colours.forEach(el=>el.setAttribute('aria-pressed',String(el===button)));
    edit();
  });
  font.onclick=()=>{
    const serif=[0,1,3,5].includes(project);
    const sequence=serif?[0,3,2]:[0,1,2];
    fontIndex=sequence[(sequence.indexOf(fontIndex)+1)%sequence.length];
    edit();
  };
  space.querySelector('.play-reset').onclick=()=>restore();

  function paint(){
    frame=0;
    if(!dialog.open||space.hidden)return;
    const range=scrollRange();
    const progress=range>1?clamp(space.scrollTop/range):positions[manual];
    const step=progress<.17?0:progress<.48?1:progress<.78?2:3;
    if(selectedStep!==step){
      selectedStep=step;
      space.querySelector('h2').textContent=labels[step];
      steps.forEach((el,i)=>el.setAttribute('aria-pressed',String(step===i)));
    }
    const photo=ease(progress,.015,.36);
    const type=ease(progress,.365,.62);
    const narrow=ease(progress,.68,.97);
    const mobile=narrow>.7;
    const switchLayout=screenBox.classList.contains('vertical')!==mobile;
    screenBox.classList.toggle('vertical',mobile);
    screenBox.classList.toggle('gallery',mobile);
    desk.style.setProperty('--photo',photo);
    desk.style.setProperty('--type',type);
    desk.style.setProperty('--mobile',narrow);
    desk.style.setProperty('--scan',progress*100+'%');
    const w=desk.clientWidth,h=desk.clientHeight;
    const wide=Math.min(w*.91,h*1.48);
    const phone=Math.min(w*.69,h*.505);
    device.style.width=(wide+(phone-wide)*narrow)+'px';
    device.style.height=(wide/1.62*(1-narrow)+phone*1.81*narrow)+'px';
    if(switchLayout)fitText();
    desk.style.setProperty('--handles',ease(progress,.37,.49)*(1-ease(progress,.66,.76)));
  }
  function schedule(){
    if(!frame && dialog.open && !space.hidden)frame=requestAnimationFrame(paint);
  }
  space.addEventListener('scroll',schedule,{passive:true});
  new ResizeObserver(()=>{schedule();if(dialog.open&&!space.hidden)fitText()}).observe(desk);
  const flat=matchMedia('(prefers-reduced-motion: reduce), (max-height:600px)');
  const hint=space.querySelector('.play-hint');
  function scrollRange(){
    return flat.matches?0:space.scrollHeight-space.clientHeight;
  }
  function describe(){
    hint.textContent=flat.matches?'Pick a step to build the site.':'Scroll to build the site, or pick a step.';
    schedule();
  }
  flat.addEventListener('change',describe);
  describe();
  function goToStep(i) {
    manual=i;
    const range=scrollRange();
    if(range>1)space.scrollTo({top:range*positions[i],behavior:reduced.matches?'instant':'smooth'});
    else paint();
  }
  steps.forEach((button,i)=>button.onclick=()=>goToStep(i));
}

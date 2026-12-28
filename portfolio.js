// The same live site markup travels from the reel to the index and into the build film.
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
  const space=dialog.querySelector('.build-film');
  const player=buildPlayer(space);
  let project,returnScroll=0;

  function entry(i, reelCard) {
    const [,title,category]=projects[i];
    const item=document.createElement('button');
    item.type='button';
    item.className=reelCard?'reel-frame':'index-card';
    item.setAttribute('aria-label','Watch '+title+' being built');
    if(reelCard) item.setAttribute('aria-haspopup','dialog');
    item.append(makeScreen(i));
    if (!reelCard) {
      item.insertAdjacentHTML('beforeend','<span class="index-label"><b>'+title+'</b><span>'+category+'</span><i>↗</i></span>');
    } else {
      const link=document.createElement('span');
      link.className='enter-play';
      link.textContent='▶　Watch timelapse';
      item.append(link);
    }
    item.addEventListener('click',()=>showFilm(i));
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
    player.stop();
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
    player.stop();
    returnScroll=0;
  });


  function showFilm(i) {
    if(dialog.open && !indexPane.hidden) returnScroll=indexPane.scrollTop;
    project=i;
    indexPane.hidden=true;
    back.hidden=false;
    space.hidden=false;
    identity.textContent='d/str/ct.　 /　 Design timelapse';
    dialog.setAttribute('aria-labelledby','film-title');
    if(!dialog.open) dialog.showModal();
    player.start(i);
  }
  space.querySelector('.film-next').onclick=()=>showFilm((project+1)%projects.length);
}

// A shot list for each design. Secondary copy, controls and captions each
// have their own cue. Keep these separate from the original hover previews.
const shots = [
  ['.lake-type small', '.lake-base', '.lake-base i', 'Placing the scroll cue'],
  ['.atelier > i', '.atelier > small', '.atelier-go', 'Adding the project link'],
  ['svg', '.peak-label', '.peak-link', 'Drawing the trail'],
  ['.lido-copy small', '.lido-copy i, .lido-foot', '.reserve', 'Adding reservations'],
  ['.form-copy small', '.form-copy > span, .form-price', '.form-buy', 'Adding the shop button'],
  ['.sol-copy b', '.sol-copy small', '.sol-stay', 'Adding availability'],
  ['', '.mira-caption', '.mira-caption span:last-child', 'Adding gallery controls']
];
const mix=(a,b,t)=>a+(b-a)*t;
const timestamps=[0,1.65,3.7,5.6,8.1,10.85];

function buildPlayer(space) {
  const set=space.querySelector('.film-set');
  const canvas=set.querySelector('.film-canvas');
  const page=set.querySelector('.film-page');
  const phone=set.querySelector('.film-phone');
  const toggle=space.querySelector('.film-toggle');
  const seek=space.querySelector('input');
  const clock=space.querySelector('.film-clock');
  const action=space.querySelector('.film-action');
  const count=space.querySelector('.film-count');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const duration=Number(seek.max);
  let render,seconds=0,frame=0,playing=false,epoch=0,chapter=-1,labels;
  let scrubbing=false,resume=false;

  function draw(t){
    seconds=t;
    render(t);
    seek.value=t;
    seek.style.setProperty('--position',100*t/duration+'%');
    const time='0:'+String(Math.floor(t)).padStart(2,'0');
    clock.textContent=time+' / 0:'+duration;
    const index=timestamps.filter(start=>t>=start).length-1;
    if(index!==chapter){
      count.textContent='0'+(index+1)+' / 06';
      action.textContent=labels[index];
      chapter=index;
    }
    seek.setAttribute('aria-valuetext',time+' — '+labels[index]);
  }
  function run(now){
    frame=0;
    const elapsed=Math.min(duration,Math.max(0,(now-epoch)/1000));
    draw(elapsed);
    if(elapsed>=duration) play(false);
    else frame=requestAnimationFrame(run);
  }
  function play(on){
    cancelAnimationFrame(frame);
    frame=0;
    playing=on;
    if(on && seconds>=duration) draw(0);
    const ended=seconds>=duration;
    toggle.setAttribute('aria-label',(on?'Pause':ended?'Replay':'Play')+' timelapse');
    toggle.querySelector('path').setAttribute('d',on?'M6 4h4v16H6zm8 0h4v16h-4z':
      ended?'M4 3v8h8L8.8 7.8A6 6 0 1 1 6 13H3a9 9 0 1 0 3.65-7.35Z':'M6 3L21 12 6 21Z');
    if(on && !document.hidden){
      epoch=performance.now()-seconds*1000;
      frame=requestAnimationFrame(run);
    }
  }
  function stop(){
    play(false);
    render=null;
    scrubbing=false;
    resume=false;
    page.replaceChildren();
    phone.replaceChildren();
  }
  toggle.onclick=()=>play(!playing);
  space.addEventListener('keydown',e=>{
    if(e.key===' ' && e.target===seek){e.preventDefault();play(!playing)}
  });
  seek.addEventListener('pointerdown',e=>{
    seek.setPointerCapture(e.pointerId);
    scrubbing=true;
    resume=playing;
    play(false);
  });
  seek.addEventListener('input',()=>{
    draw(+seek.value);
    play(false);
  });
  seek.addEventListener('lostpointercapture',()=>{
    if(scrubbing && resume && seconds<duration)play(true);
    scrubbing=false;
  });
  document.addEventListener('visibilitychange',()=>{if(playing)play(true)});
  reduced.addEventListener('change',()=>{if(reduced.matches && playing)play(false)});

  function fit(){
    if(!render)return;
    render.measure();
    draw(seconds);
  }
  new ResizeObserver(fit).observe(set);
  document.fonts.ready.then(fit);
  function start(i){
    stop();
    const name=projects[i][1];
    space.querySelector('h2').textContent=name;
    labels=['Drawing the layout','Framing the photo','Building the navigation',
      'Setting the headline',shots[i][3],'Adapting to mobile'];
    chapter=-1;
    page.append(makeScreen(i));
    phone.append(makeScreen(i));
    render=choreograph(canvas,phone,i);
    render.measure();
    draw(reduced.matches?duration:0);
    play(!reduced.matches);
    toggle.focus({preventScroll:true});
  }
  return {start,stop};
}

// One reversible timeline drives the actual site elements and the simulated
// design cursor. All geometry is measured at rest, outside the playback loop.
function choreograph(canvas,phone,i){
  const screen=canvas.querySelector('.site-preview');
  const pointer=canvas.querySelector('.film-pointer');
  const outline=canvas.querySelector('.film-outline');
  const guides=canvas.querySelector('.film-guides');
  const image=screen.querySelector('img');
  const title=screen.querySelector(projects[i][4]);
  const header=screen.querySelector('.mock-header');
  const [sub,details,cta]=shots[i];
  const subtitle=sub && screen.querySelector(sub);
  const extras=[...screen.querySelectorAll(details)];
  const button=screen.querySelector(cta);
  // Isolate text nodes as well as links for staggered navigation reveals.
  for(const node of [...header.childNodes]){
    if(node.nodeType!==Node.TEXT_NODE || !node.textContent.trim())continue;
    const span=document.createElement('bdi');
    span.textContent=node.textContent;
    node.replaceWith(span);
  }
  const links=[...header.children];
  const elements=[image,title,...links,...extras,button,subtitle].filter(Boolean);
  const phoneParts=[...phone.querySelectorAll('.site-preview > :not(img)')];
  let hero,photo,nav,buttonBox,letters,stacked,w,h,phoneH,room;
  function measure(){
    canvas.style.transform='none';
    for(const el of elements)el.removeAttribute('style');
    const box=screen.getBoundingClientRect();
    w=box.width;
    h=box.height;
    room=canvas.parentNode.getBoundingClientRect();
    phoneH=phone.offsetHeight;
    stacked=room.height>room.width*1.05;
    const bounds=r=>({x:r.left-box.left,y:r.top-box.top,w:r.width,h:r.height});
    photo=bounds((screen.querySelector('.lido-art')||image).getBoundingClientRect());
    if(i===4)photo={x:.39*w,y:0,w:.61*w,h};
    nav=bounds(header.getBoundingClientRect());
    buttonBox=bounds(button.getBoundingClientRect());
    const range=document.createRange();
    range.selectNodeContents(title);
    hero=bounds(range.getBoundingClientRect());
    const titleBox=bounds(title.getBoundingClientRect());
    letters=Array.from({length:title.textContent.length+1},(_,n)=>{
      if(!n)return hero.x;
      range.setEnd(title.firstChild,n);
      return range.getBoundingClientRect().right-box.left;
    });
    hero.left=titleBox.x;
  }
  const reveal=(node,f,dy=12)=>{
    node.style.opacity=f;
    node.style.translate='0 '+(dy*(1-f))+'px';
  };
  function paint(t){
    const at=(a,b)=>ease(t,a,b);
    const layout=at(.24,1.37);
    const crop=at(1.68,3.32);
    const done=at(10.85,12.65);
    const pull=at(9.95,10.84);
    const focusNav=at(3.3,4.14)*(1-at(5.1,5.93));
    const focusType=at(5.32,6.22)*(1-at(7.22,8.22));
    const focusLink=at(8.25,9.19)*(1-pull);
    // Keep the entire navigation in frame. For wide headlines and links on
    // opposite sides of the page, keep both ends visible during the close-up.
    const fullWidth=Math.min(room.width/w*.98,room.height/h*.98);
    const typeZoom=hero.w>w*.55?fullWidth:Math.min(1.55,w*.94/hero.w);
    const linkZoom=[0,2,4,5,6].includes(i)?fullWidth:1.39;
    const navZoom=Math.min(1.21,fullWidth);
    const zoom=1+(navZoom-1)*focusNav+(typeZoom-1)*focusType+(linkZoom-1)*focusLink;
    function pan(axis,size,length){
      const extent=(axis==='x'?room.width:room.height);
      function offset(rect,scale){
        const travel=(scale-1)*length/2;
        const limit=scale<=fullWidth?Math.max(0,(extent-length*scale)/2-6):travel;
        const target=(length/2-rect[axis]-rect[size]/2)*3/length*travel;
        return Math.max(-limit,Math.min(limit,target));
      }
      return offset(nav,navZoom)*focusNav+offset(hero,typeZoom)*focusType+offset(buttonBox,linkZoom)*focusLink;
    }
    const endScale=stacked?Math.min(.94,(room.height-phoneH-32)/h):.735;
    const x=stacked?0:-w*.169;
    const y=stacked?-(phoneH+22)/2:0;
    canvas.style.transform='translate('+ (pan('x','w',w)+x*done)+'px,'+(pan('y','h',h)+y*done)+'px) scale('+mix(zoom,endScale,done)+')';
    const rise=at(11.22,12.44);
    phone.style.opacity=rise;
    phone.style.transform='translate('+(stacked?0:w*.383)+'px,'+((stacked?(h*endScale+22)/2:0)+phoneH*.19*(1-rise))+'px) scale('+(.84+.16*rise)+')';
    phoneParts.forEach((part,j)=>reveal(part,at(11.67+j*.13,12.24+j*.13),18));
    screen.style.clipPath=layout===1?'none':'inset(0 '+(100-100*layout)+'% '+(100-100*layout)+'% 0)';
    screen.style.opacity=at(.36,1.28);
    guides.style.opacity=at(.09,.88)*(1-at(1.73,2.73));
    guides.style.clipPath='inset(0 '+(100-layout*100)+'% '+(100-layout*100)+'% 0)';
    image.style.opacity=at(1.74,2.14);
    image.style.scale=.52+.48*crop;
    image.style.rotate=(-7*(1-crop))+'deg';
    image.style.translate=(18*(1-crop))+'% '+(12*(1-crop))+'%';
    image.style.clipPath='inset(0 0 '+((1-crop)*26)+'% 0 round '+((1-crop)*8)+'%)';
    links.forEach((link,j)=>reveal(link,at(3.84+j*.34,4.29+j*.34),-16));
    if(subtitle){
      if(i===2)subtitle.style.clipPath='inset(0 '+(100*(1-at(8,9.37)))+'% 0 0)';
      else reveal(subtitle,i===1?at(7.48,8.24):at(5.52,6.04));
    }
    const n=Math.floor(clamp((t-5.95)/1.3)*(letters.length-1));
    const letter=letters[n];
    title.style.opacity=n?1:0;
    title.style.clipPath=n===letters.length-1?'none':'inset(-20% calc(100% - '+(letter-hero.left)+'px) -20% -10%)';
    extras.forEach((el,j)=>reveal(el,at(8.12+j*.32,8.62+j*.32)));
    const add=at(8.94,9.64);
    const click=at(9.72,9.89)*(1-at(9.89,10.18));
    button.style.opacity=add;
    button.style.scale=.56+.44*add-.09*click;
    button.style.translate='0 '+((1-add)*20)+'px';


    // Drag out the artboard, frame the image, then turn the selection into a caret.
    const typing=t>=5.86 && t<7.36;
    const selection=t<1.7?{x:0,y:0,w:w*layout,h:h*layout}:
      t<3.68?{x:photo.x+photo.w*.44*(1-crop),y:photo.y+photo.h*.38*(1-crop),
        w:photo.w*(.56+.44*crop),h:photo.h*(.37+.63*crop)}:
      t<5.53?nav:typing?{x:letter,y:hero.y,w:1,h:hero.h}:t<8.25?hero:buttonBox;
    const alpha=t<1.7?at(0,.21)*(1-at(1.4,1.69)):t<3.68?at(1.87,2.3)*(1-at(3.31,3.65)):
      t<5.53?at(3.7,3.87)*(1-at(5.04,5.46)):typing?1:
      t<8.25?at(7.34,7.51)*(1-at(7.78,8.16)):at(9.22,9.55)*(1-at(9.83,10.25));
    const gap=typing?0:w*.006;
    outline.classList.toggle('typing',typing);
    const sizeText=t<1.7?Math.round(selection.w)+' × '+Math.round(selection.h):'';
    if(outline.textContent!==sizeText)outline.textContent=sizeText;
    outline.style.cssText='left:'+(selection.x-gap)+'px;top:'+(selection.y-gap)+'px;width:'+
      (selection.w+gap*2)+'px;height:'+(selection.h+gap*2)+'px;opacity:'+alpha;

    const keyframes=[
      [.22,0,0],[1.4,w,h],[1.91,photo.x+photo.w*.79,photo.y+photo.h*.54],
      [3.26,photo.x+photo.w,photo.y+photo.h],
      [3.89,nav.x+nav.w*.06,nav.y+nav.h*.9],[4.97,nav.x+nav.w*.95,nav.y+nav.h],
      [5.87,hero.x,hero.y+hero.h*.55],[6.32,hero.x+hero.w*.06,hero.y+hero.h*1.2],
      [7.65,hero.x+hero.w,hero.y+hero.h],[8.52,w*.34,h*.88],
      [9.69,buttonBox.x+buttonBox.w*.69,buttonBox.y+buttonBox.h*.59],
      [10.07,buttonBox.x+buttonBox.w*.69,buttonBox.y+buttonBox.h*.59],[10.85,w*.84,h*1.07]
    ];
    const index=keyframes.findIndex(key=>t<=key[0]);
    const dest=keyframes[index<0?keyframes.length-1:index];
    const src=keyframes[Math.max(0,index-1)];
    const u=index>0?at(src[0],dest[0]):1;
    pointer.style.transform='translate('+mix(src[1],dest[1],u)+'px,'+
      (mix(src[2],dest[2],u)-Math.sin(Math.PI*u)*h*.053)+'px) scale('+(1-click*.22)+')';
    pointer.style.opacity=(1-at(10.24,10.69))*(1-at(5.88,6.15)+at(7.22,7.61));
  }
  paint.measure=measure;
  return paint;
}

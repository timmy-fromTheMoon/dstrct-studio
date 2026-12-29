import {mountPlaceReel} from './preview-places.js?v=signal-3';
import {mountProductReel} from './preview-products.js?v=signal-3';
import {playBuildCut} from './portfolio.js?v=pocket-1';

const editions = {
  restaurant: ['Lido', 'Try a reservation'],
  shop: ['Form', 'Try the bag'],
  hotel: ['Casa Sol', 'Compare rooms'],
  portfolio: ['Mira Vale', 'Explore gallery'],
};
const limit = (v,min,max) => Math.max(min,Math.min(max,v));

// The preview is a temporary enlargement, not a modal. The source stays put
// so leaving the enlarged screen can never chase a moving hit target.
export function mountPreviews(openDemo) {
  let active, pending, current, tracking, scrollAt=0, ignore, keyboard=false;
  const reduced = () => document.documentElement.classList.contains('motion-off');
  const ease = 'cubic-bezier(.19,.82,.18,1)';
  let lastPointer = {x:0,y:0};

  function warmUp(){
    for(const file of ['hotel-room.jpg','portfolio-2.jpg','portfolio-3.jpg']){
      const img = new Image();
      img.fetchPriority='low';
      img.src=new URL('./assets/'+file,import.meta.url);
      img.decode().catch(()=>{});
    }
  }
  if (document.readyState === 'complete') warmUp();
  else window.addEventListener('load',warmUp,{once:true});

  function cancel() {
    clearTimeout(pending);
    current=null;
  }
  function hide(instant=false){
    cancel();
    if(!active) return;
    const {stage,source,transform,stop}=active;
    active=null;
    cancelAnimationFrame(tracking);
    source.removeAttribute('aria-expanded');
    document.body.classList.remove('watching');
    stage.inert=true;
    stage.style.pointerEvents='none';
    const finish=()=>{stop?.();stage.remove()};
    if(instant || reduced()) return finish();
    const exit=stage.animate([{opacity:1},{transform,opacity:0}],{duration:275,easing:ease,fill:'both'});
    exit.onfinish=exit.oncancel=finish;
  }

  function track(){
    if(!active || reduced()) return;
    const a=active;
    const tx=limit((lastPointer.x-a.x)/a.width*2-1,-1,1);
    const ty=limit((lastPointer.y-a.y)/a.height*2-1,-1,1);
    a.mx+=(tx-a.mx)*.135;
    a.my+=(ty-a.my)*.135;
    a.stage.style.setProperty('--mx',a.mx.toFixed(4));
    a.stage.style.setProperty('--my',a.my.toFixed(4));
    tracking=Math.abs(tx-a.mx)+Math.abs(ty-a.my)>.002 ? requestAnimationFrame(track) : 0;
  }

  function play(source,mode){
    if(active?.source===source) return;
    hide(true);
    if(!source.isConnected || source.closest('[inert]') || document.querySelector('dialog[open]')) return;
    const id=source.dataset.project;
    const [title,action]=editions[id];
    const card=source.querySelector('.site-preview');
    const rect=card.getBoundingClientRect();
    const small=innerWidth<740 || mode==='touch';
    const edge=small?10:24;
    const stretch=source.closest('.gallery')?1.63:1.19;
    const width=Math.round(Math.min(1050,innerWidth-2*edge,Math.max(200,innerHeight-115)*1.62,
      small ? innerWidth : Math.max(490,rect.width*stretch)));
    const height=width/1.62;
    const x=limit(Math.round(small?(innerWidth-width)/2:rect.left-(width-rect.width)*.5),edge,innerWidth-width-edge);
    const y=limit(Math.round(small?(innerHeight-height-50)/2:rect.top-(height-rect.height)*.48),edge,innerHeight-height-54-edge);
    const stage=document.createElement('div');
    stage.className='hover-stage';
    stage.setAttribute('role','group');
    stage.setAttribute('aria-label',title+' website preview');
    stage.style.cssText='left:'+x+'px;top:'+y+'px;width:'+width+'px';
    stage.innerHTML='<div class="reel-controls"><span>'+title+'</span><button type="button" class="try-demo">'+action+
      ' <span aria-hidden="true">↗</span></button><button type="button" class="end-reel" aria-label="Dismiss preview">×</button></div>';
    const screen=card.cloneNode(true);
    screen.setAttribute('aria-hidden','true');
    stage.prepend(screen);
    document.body.append(stage);
    source.setAttribute('aria-expanded','true');
    document.body.classList.add('watching');
    const transform='translate3d('+(rect.left-x)+'px,'+(rect.top-y)+'px,0) scale('+(rect.width/width)+','+(rect.height/height)+')';
    const mount=id==='hotel'||id==='portfolio'?mountPlaceReel:mountProductReel;
    let extended;
    const details=()=>{extended=mount(screen,id)};
    const cancelCut=reduced()?details():playBuildCut(stage,id,details);
    const stop=()=>{cancelCut?.();extended?.()};
    if(!reduced()) stage.animate([{transform,opacity:.78},{transform:'none',opacity:1}],{duration:330,easing:ease});
    active={stage,source,transform,stop,mode,x,y,width,height,mx:0,my:0};
    if(mode==='pointer')track();
    stage.querySelector('.try-demo').onclick=()=>{
      hide(true);
      ignore=source;
      source.focus({preventScroll:true});
      openDemo(id);
    };
    stage.querySelector('.end-reel').onclick=()=>{
      ignore=source;
      hide();
      source.focus({preventScroll:true});
    };
  }

  function cue(source,mode) {
    if(active?.source===source || current===source || source===ignore || source.closest('[inert]'))return;
    cancel();
    current=source;
    function start(){
      if (mode==='pointer' && performance.now()-scrollAt<100) {
        pending=setTimeout(start,110);
        return;
      }
      current=null;
      if(mode!=='pointer' || source.matches(':hover'))play(source,mode);
    }
    pending=setTimeout(start,mode==='keyboard'?0:85);
  }
  // Ignore hover generated by a card moving under a parked cursor on scroll.
  document.addEventListener('pointermove',event=>{
    if(event.pointerType==='touch'||event.buttons||document.querySelector('dialog[open]')) return;
    keyboard=false;
    const source=event.target.closest('.sample');
    if(source!==ignore)ignore=null;
    lastPointer={x:event.clientX,y:event.clientY};
    if(active && (active.stage.contains(event.target)||source===active.source)){
      if(!tracking)track();
      return;
    }
    if(active)hide();
    if(!source){cancel();return}
    cue(source,'pointer');
  },{passive:true});
  document.addEventListener('pointerdown',event=>{
    keyboard=false;
    if(active && !active.stage.contains(event.target) && !active.source.contains(event.target)) hide(true);
  },true);
  document.addEventListener('click',event=>{
    const source=event.target.closest('.sample');
    if(!source) return;
    // Tapping a screen on a tablet gives the same film as hovering on a desktop.
    if(event.detail===0) {
      hide(true);ignore=source;openDemo(source.dataset.project);
    } else if(event.pointerType==='touch' || matchMedia('(hover:none)').matches) {
      play(source,'touch');
    }
  });
  document.addEventListener('keydown',event=>{
    if(event.key==='Tab'){keyboard=true;ignore=null}
    if(event.key==='Escape' && (active||current)){
      ignore=active?.source||current;
      hide();
    }
  });
  document.addEventListener('focusin',event=>{
    if(!keyboard||active?.stage.contains(event.target)) return;
    const source=event.target.closest('.sample');
    if(!source)hide();
    else cue(source,'keyboard');
  });
  document.documentElement.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse') hide()});
  window.addEventListener('scroll',()=>{scrollAt=performance.now();if(active)hide(true)},{passive:true});
  window.addEventListener('resize',()=>hide(true));
  window.addEventListener('blur',()=>hide(true));
}

// Both studies run on a single 8-second timeline. Removing a stage cancels its
// animations without retaining timers or scheduling work on the main thread.
const duration = 8000;
const settle = 'cubic-bezier(.22,.7,.22,1)';
const glide = 'cubic-bezier(.64,0,.26,1)';
const photo = file => new URL('./assets/'+file+'.jpg', import.meta.url).href;

function floorPlan() {
  // Chairs, tables and banquettes are inked at the same scale as the plan.
  function table(n, x, y) {
    const chairs = [0,180].map(angle =>
      `<path transform="rotate(${angle})" d="M-16-29v-3q0-12 16-12t16 12v3z M-15-34q15-12 30 0"/>`).join('');
    return `<g transform="translate(${x} ${y})">
      <g class="lid-seat">${chairs}
        <circle r="24" fill="#fff3d9"/>
        <text y="7" class="lid-number">0${n}</text>
        ${n === 5 ? '<g class="lid-selection"><circle r="24" fill="currentColor"/><text y="7" fill="#fff3d9" stroke="none">05</text></g>' : ''}
      </g>
    </g>`;
  }
  function fern(x, y) {
    return `<g transform="translate(${x} ${y})">${Array.from({ length:9 }, (_,i)=>
      `<path transform="rotate(${40*i})" d="M0 0q-10-9 0-${i%2?20:27}Q9-14 0 0Z"/>`).join('')}</g>`;
  }
  return `<svg viewBox="0 0 450 260" class="lid-plan" fill="none" stroke="currentColor" stroke-width="1.8">
    <path d="M5 158V4h440v252H5v-44M5 154h14M5 212h14M3 4v72M3 229v27" stroke-width="3"/>
    <path d="M13 155l42 24M13 212a52 52 0 0 0 42-33M28 6h95v86a14 14 0 0 1-14 14H28zM37 6v85h77"/>
    <path d="M51 106v9a10 9 0 0 0 20 0v-9M84 106v9a10 9 0 0 0 20 0v-9M123 24h9a9 10 0 0 1 0 20h-9M123 57h9a9 10 0 0 1 0 20h-9"/>
    <text x="77" y="55" font-size="16" letter-spacing="3">BAR</text>
    ${fern(98,224)}${fern(137,229)}
    ${[0,1,2,3,4,5].map(i=>table(i+1,196+96*(i%3),70+119*Math.floor(i/3))).join('')}
    <path d="M168 250h244m-244 3h244" stroke-width="1.25"/>
    <path class="lid-ink" pathLength="1" d="M322 139c-34-12-81 8-78 54 4 56 91 69 97-3 3-33-24-58-56-55" stroke-width="3.6" stroke-linecap="round"/>
  </svg>`;
}

function lido(layer, cue) {
  layer.innerHTML = `
    <div class="lid-room"><img src="${photo('trattoria')}" alt=""></div>
    <div class="lid-credit"><i>Lido</i><span>TRATTORIA　 /　 VALLETTA</span></div>
    <div class="lid-panel">
      <div class="lid-title">Choose your table</div>
      <div class="lid-hours"><span>2 guests</span><span>18:30</span><span>19:30</span><span>20:30</span></div>
      ${floorPlan()}
      <div class="lid-table">Table 05 <i>By the window</i><span>✓</span></div>
    </div>
    <div class="lid-paper">
      <div class="lid-ticket">
        <div class="lid-frame">
          <span>TRATTORIA LIDO</span>
          <svg viewBox="0 0 100 49" fill="none" stroke="currentColor" stroke-width="1.8">
            <path d="M3 40h94l-5 4H8ZM10 38a40 36 0 0 1 80 0M16 34q2-16 20-23M48 3q-5-6 2-6t2 6" transform="translate(0 4)"/>
          </svg>
          <b>Dinner for two</b>
          <i>By the window</i>
          <div class="lid-guests"><span>19:30</span><span>Table 05</span></div>
        </div>
      </div>
    </div>`;
  cue('.lido-art img', 'transform', [[0,'scale(1) rotate(0deg)'],[17,'scale(1.55) rotate(-12deg)'],[76,'scale(1.35) rotate(10deg)'],[96,'scale(1) rotate(0deg)']]);
  const iris = radius => 'circle('+radius+'% at 74% 56%)';
  cue(layer, 'clipPath', [[0,iris(0)],[2,iris(0)],[16,iris(98)],[82,iris(98),glide],[96,iris(0)]]);
  cue('.lid-room', 'transform', [[0,'translateX(-13%) scale(1.45)'],[21,'translateX(-10%) scale(1.28)'],[49,'translateX(-10%) scale(1.28)',glide],[68,'translateX(0%) scale(1.03)'],[100,'translateX(0%) scale(1.14)']]);
  cue('.lid-credit', 'transform', [[0,'translateY(50%)'],[6,'translateY(50%)'],[21,'translateY(0)'],[84,'translateY(0)'],[96,'translateY(50%)']]);
  cue('.lid-panel', 'transform', [[0,'translateX(12%)'],[16,'translateX(0)'],[50,'translateX(0)',glide],[62,'translateX(102%)']]);
  layer.querySelectorAll('.lid-seat').forEach((seat,i) => {
    cue(seat,'transform', [[7+i,'scale(0)'],[15+i,'scale(1.1)'],[20+i,'scale(1)']]);
  });
  cue('.lid-selection','transform',[[23,'scale(0)'],[28,'scale(1.1)'],[31,'scale(1)']]);
  cue('.lid-ink','strokeDashoffset',[[28,1],[37,0]]);
  cue('.lid-table','opacity',[[28,0],[37,1]]);
  cue('.lid-table','transform',[[28,'translateY(1.7cqw)'],[37,'translateY(0)']]);
  cue('.lid-ticket','transform',[[53,'translateY(124%) rotate(-12deg)'],[66,'translateY(-2%) rotate(4deg)'],[72,'translateY(0) rotate(3deg)'],[84,'translateY(0) rotate(3deg)',glide],[96,'translateY(124%) rotate(10deg)']]);
}

function dial() {
  const ticks = Array.from({ length:96 }, (_,i) =>
    `<path transform="rotate(${i*3.75})" d="M0-212v${i%8===0?14:5}" />`).join('');
  return `<svg class="frm-dial" viewBox="-220 -220 440 440" stroke="currentColor" stroke-width="2" fill="none">
    ${ticks}<circle r="194"/><path d="M-9-216h18L0-205Z" fill="currentColor"/>
  </svg>`;
}

function form(layer, cue) {
  const shot = `<img alt="" src="${photo('shop')}">`;
  layer.innerHTML = `
    <div class="frm-camera">${shot}</div>
    <div class="frm-optic">
      ${dial()}
      <div class="frm-crop"><div>${shot}</div></div>
    </div>
    <div class="frm-specs">
      <div class="frm-top"><b>form<sup>®</sup></b><span>H–01　 /　 Over-ear</span></div>
      <div class="frm-info">
        <span class="frm-index"><span>01</span><span>02</span></span>
        <div class="frm-row">
          <span class="frm-numeral"><span>4</span><span>3</span></span>
          <span class="frm-numeral"><span>0</span><span>2</span></span>
          <span class="frm-unit"><span>mm</span><span>h</span></span>
        </div>
        <span class="frm-name"><span>Dynamic drivers</span><span>Wireless playtime</span></span>
      </div>
      <div class="frm-sound" aria-hidden="true">${'<i></i>'.repeat(40)}</div>
    </div>
    <div class="frm-cart">
      <div class="frm-bag-shot">${shot}</div>
      <div class="frm-receipt">
        <div class="frm-bag-title">Your bag <span>1</span></div>
        <div class="frm-product">H–01 <span>€249</span></div>
        <div class="frm-details">Wireless headphones · Black</div>
        <div class="frm-total">Subtotal <b>€249</b></div>
        <div class="frm-checkout">Checkout <span>↗</span></div>
      </div>
    </div>`;
  cue(layer,'opacity',[[0,0],[7,1],[90,1],[98,0]]);
  // Both photos use exactly the same moving focus point, including during
  // the pan between the earpad and controls. The lens magnifies it by 1.8×.
  const camera = [
    [0,.11,-.01,1.02], [15,-.015,-.323,1.4], [35,-.015,-.323,1.4],
    [46,-.748,-1.017,2.05], [64,-.748,-1.017,2.05], [76,.11,-.01,1.02]
  ];
  const shots = multiplier => camera.map(([at,x,y,s]) => {
    const tx = (.72+(x-.72)*multiplier)*100;
    const ty = (.51+(y-.51)*multiplier)*100;
    return [at,`translate(${tx}%,${ty}%) scale(${s*multiplier})`,glide];
  });
  cue('.frm-camera img','transform',shots(1));
  cue('.frm-crop img','transform',shots(1.8));
  cue('.frm-optic','transform',[[2,'scale(0)'],[16,'scale(1)'],[34,'scale(1)',glide],[40,'scale(.76)'],[47,'scale(1)'],[63,'scale(1)',glide],[72,'scale(0)']]);
  cue('.frm-dial','transform',[[0,'rotate(-135deg)'],[16,'rotate(0deg)','linear'],[35,'rotate(22deg)',glide],[47,'rotate(203deg)','linear'],[69,'rotate(235deg)']]);
  cue('.frm-specs','transform',[[0,'translateX(-9%)'],[14,'translateX(0)'],[63,'translateX(0)',glide],[72,'translateX(-24%)']]);
  cue('.frm-specs','opacity',[[0,0],[10,1],[63,1],[71,0]]);
  layer.querySelectorAll('.frm-info span > span').forEach((span,i)=>{
    const offset = Math.floor(i/2);
    cue(span,'transform',[[0,'translateY(110%)'],[10+offset,'translateY(0)'],[34+offset,'translateY(0)',glide],[44+offset,'translateY(-100%)']]);
  });
  layer.querySelectorAll('.frm-sound i').forEach((bar,i)=>{
    const count = 18;
    const shape = step=> {
      const phase=step*Math.PI*2/count;
      const y=Math.sin(phase*2+i*.29)*Math.sin(phase*3-i*.66);
      return [step*100/count,`scaleY(${.08+.92*Math.abs(y)*Math.sin(Math.PI*i/40)})`,'linear'];
    };
    cue(bar,'transform',Array.from({length:count+1},(_,j)=>shape(j)));
  });
  cue('.frm-cart','clipPath',[[64,'inset(0 0 0 100%)'],[74,'inset(0 0 0 0)'],[86,'inset(0 0 0 0)',glide],[96,'inset(0 100% 0 0)']]);
  cue('.frm-receipt','transform',[[65,'translateX(30%)'],[77,'translateX(0)']]);
  cue('.frm-bag-shot img','transform',[[64,'scale(1.55)'],[78,'scale(1)']]);
  cue('.frm-bag-title span','transform',[[71,'scale(0)'],[76,'scale(1.18)'],[80,'scale(1)']]);
}

export function mountProductReel(screen,id) {
  const layer = document.createElement('div');
  layer.className = 'product-reel';
  layer.setAttribute('aria-hidden','true');
  screen.append(layer);
  const animations = [];
  function cue(target, property, frames) {
    const el = typeof target==='string' ? screen.querySelector(target) : target;
    const keys = frames.map(([at,value,easing=settle])=>({offset:at/100,[property]:value,easing}));
    if(keys[0].offset>0) keys.unshift({...keys[0],offset:0});
    if(keys.at(-1).offset<1) keys.push({...keys.at(-1),offset:1});
    animations.push(el.animate(keys,{duration,iterations:Infinity,fill:'both'}));
  }
  if(id==='restaurant') lido(layer,cue);
  else form(layer,cue);
  if(screen.closest('.motion-off') || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    for(const animation of animations) {
      animation.pause();
      animation.currentTime=duration*(id==='restaurant'?.42:.25);
    }
  }
  return () => {
    for(const animation of animations) animation.cancel();
    layer.remove();
  };
}

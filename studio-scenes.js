import { mountSonicField } from './sonic-field.js?v=pocket-1';
import { drawReel, reelStops, reelEnd } from './portfolio.js?v=pocket-1';
import { appendThreadCurve, paintThread, threadIntersection, visibleThread } from './thread-path.js?v=signal-3';

const clamp = n => Math.min(1, Math.max(0,n));
const lerp = (a,b,t) => a+(b-a)*t;
const ease = (t,a,b) => {
  const u=clamp((t-a)/(b-a));
  return u*u*(3-2*u);
};
const tau = 2*Math.PI;
const chapters = {approach:.36, method:1.76, sound:3.81, process:5.25, work:7.28, reel:reelStops[0]};
const holdEnd = reelEnd;
const pose = (el, x, y, scale=1, angle=0) => {
  el.style.transform = 'translate3d('+x+'px,'+y+'px,0) rotate('+angle+'deg) scale('+scale+')';
};
function visible(el, alpha, enabled=false) {
  el.style.opacity = alpha;
  el.style.visibility = alpha <= .001 ? 'hidden' : 'visible';
  if (el.inert !== !enabled) el.inert = !enabled;
}

export function mountStudioScenes({reducedMotion}) {
  const journey = document.querySelector('.journey');
  const stage = journey.querySelector('.story-stage');
  const canvas = journey.querySelector('.story-ink');
  const ctx = canvas.getContext('2d');
  const behind = stage.querySelector('.ink-under');
  const back = behind.getContext('2d');
  const field = stage.querySelector('.sound-field');
  const sound = stage.querySelector('.sound-story');
  const sheet = stage.querySelector('.contact-sheet');
  const prints = document.querySelector('.opening-prints');
  const backdrop = journey.querySelector('.backdrop');
  const [interior,product] = backdrop.children;
  const features = [...stage.querySelectorAll('.feature')];
  const process = stage.querySelector('.process');
  const notes = [...process.querySelectorAll('li')];
  const heading = stage.querySelector('.concept-heading');
  const reel = stage.querySelector('.work-reel');
  const samples = [...stage.querySelectorAll('.sample')];
  const labels = samples.map(el=>el.querySelector('.sample-title'));
  const film = document.querySelector('.brand-film');
  const origin = film.querySelector('.brand-film-ink .district-period');
  const terminal = document.querySelector('[data-thread-terminal]');
  const fallback = matchMedia('(max-height:550px), (max-width:309px)');
  let dispose;
  function refresh() {
    dispose?.();
    dispose = reducedMotion || fallback.matches || !ctx || !back ? stack() : animate();
  }
  function stack() {
    drawReel(reel,0,1);
    const copies = features.map((feature,i)=>{
      const copy = samples[i].cloneNode(true);

      feature.append(copy);
      return copy;
    });
    return ()=>copies.forEach(el=>el.remove());
  }

  function animate() {
    const controller = new AbortController();
    const {signal} = controller;
    journey.classList.add('pinned');
    journey.style.height='calc('+(holdEnd+1)*100+'svh + var(--stage-size,100svh))';
    canvas.classList.add('active');
    document.body.append(canvas);
    // Real fragment links land in the still part of each scene, even on a deep link.
    const stops = Object.entries(chapters).map(([id,at])=>{
      const el=document.getElementById(id);
      el.removeAttribute('id');
      const stop=document.createElement('div');
      stop.id=id;
      stop.style.cssText='position:absolute;inset-inline:0;top:'+(at+1)*100+'svh;height:1px;pointer-events:none';
      journey.prepend(stop);
      return {id,el,stop};
    });
    const sonic=mountSonicField(field,product);
    const tileNames=['portfolio-2','hotel','restaurant','portfolio','hotel-room','shop','portfolio-3'];
    const tiles=tileNames.map(name=>{
      const img=new Image();
      img.src=new URL('./assets/'+name+'.jpg',import.meta.url);
      img.alt='';
      sheet.append(img);
      return img;
    });
    const lines=features.map(el=>[...el.querySelectorAll('.feature-copy > .eyebrow,h1 > span,h2 > span,.feature-copy > p:not(.eyebrow),.feature-copy > button')]);
    let thickness, endThickness, endColor, headline, tileSize, bottom, unit, phone, warmed=false;
    let width,height,top,portrait,originX,originY,finalX,finalY,route,ringRadius,cardWidth,cardHeight;
    let gallery, focus,frame,coords=[],pulse,mouse,dirty=true;
    let ripple, waveOpen=false;
    const observer = new ResizeObserver(resize);
    document.fonts.ready.then(()=>{if(!signal.aborted)resize()});
    for(const el of [stage,film,document.body,terminal]) observer.observe(el);
    function measure(){
      const y=scrollY;
      const rect=stage.getBoundingClientRect();
      // Keep chapter positions stable as the address bar retracts. Only the
      // visible stage grows, never the distance between the scroll markers.
      unit=film.getBoundingClientRect().height;
      top=journey.getBoundingClientRect().top+y+unit;
      width=rect.width;
      height=rect.height;
      phone=width<=650 && height>=width;
      portrait=width<=760 || width<=height;
      const dpr=Math.min(2,devicePixelRatio||1);
      for(const c of [ctx,back]){
        const px=Math.round(width*dpr),py=Math.round(c.canvas.clientHeight*dpr);
        if(c.canvas.width!==px)c.canvas.width=px;
        if(c.canvas.height!==py)c.canvas.height=py;
        c.setTransform(dpr,0,0,dpr,0,0);
        c.lineCap=c.lineJoin='round';
      }
      const start=origin.getBoundingClientRect();
      thickness=start.width;
      endColor=getComputedStyle(origin).backgroundColor;
      originX=start.left+start.width/2;
      originY=start.top+start.height/2+y;
      const end=terminal.getBoundingClientRect();
      endThickness=end.width;
      finalX=end.left+end.width/2;
      finalY=end.top+end.height/2+y;
      const contact=document.querySelector('#contact').getBoundingClientRect();
      const pit=document.querySelector('.glyph-pit-field').getBoundingClientRect();
      const baseY=top+holdEnd*unit+height*.5;
      bottom=document.documentElement.scrollHeight-document.documentElement.clientHeight;
      const mobile=width<=650;
      const studioTitle=document.querySelector('.studio-intro h2').getBoundingClientRect();
      const contactTitle=document.querySelector('.contact h2').getBoundingClientRect();
      const foot=document.querySelector('.footer .wordmark').getBoundingClientRect();
      const first=studioTitle.top+y;
      const second=contactTitle.top+y;
      // Throw a loop through each headline. The white type is above the ink,
      // so the crossing moves behind the letters without washing out the copy.
      // Vertical tangents are shared at each turn. Keeping y monotonic
      // allows clipping by scroll without retracing the entire document.
      const w=width, s=studioTitle.height, c=contactTitle.height;
      const shoulder=mobile?.944:.569;
      const waist=contact.top+y-80;
      const gutter=mobile?.96:.627;
      route=[[w*.5,baseY]];
      function bend(ax,ay,bx,by,x,v){
        appendThreadCurve(route,[ax*w,ay],[bx*w,by],[x*w,v]);
      }
      if(phone){
        bend(.5,baseY+(first-baseY)*.38,.038,first-s*.7,.038,first+s*.18);
        bend(.038,first+s*1.66,shoulder,first+s*.62,shoulder,first+s*1.44);
      }else{
        bend(.5,baseY+(first-baseY)*.46,.145,first-s*.66,.145,first-s*.14);
        bend(.145,first+s*.55,shoulder,first+s*.21,shoulder,first+s*1.5);
      }
      if(mobile){
        bend(.952,first+s*1.94,.927,waist-168,.95,waist);
      }else{
        bend(.569,first+s*1.64,.58,waist-60,.55,waist);
      }
      bend(mobile?.972:.48,waist+140,.036,second-24,.036,second+c*.49);
      bend(.036,second+c*(phone?1.55:1.2),gutter,second+c*(phone?.84:.6),gutter,second+c*1.45);
      const fieldTop=pit.top+y;
      bend(gutter,fieldTop-12,.81,fieldTop,.81,fieldTop+pit.height*.18);
      bend(.81,fieldTop+pit.height*.41,.227,fieldTop+pit.height*.41,.227,fieldTop+pit.height*.7);
      bend(.227,pit.bottom+y+74,finalX/w,foot.top+y-165,finalX/w,foot.top+y-5);
      bend(finalX/w,foot.top+y+4,finalX/w,finalY-10,finalX/w,finalY);
      ringRadius=Math.min(width*(portrait?.328:.187),height*(portrait?.182:.325));
      const centerX=width/2,centerY=height/2;
      const r=ringRadius*Math.SQRT1_2;
      notes.forEach((el,i)=>{
        const right=i<2, lower=i===1 || i===2;
        const x=portrait?(right?.54*width:.065*width):centerX+(right?r+width*.055:-r-width*.055-el.offsetWidth);
        const v=portrait?(lower?centerY+ringRadius+24:centerY-ringRadius-24-el.offsetHeight)
          :centerY+(lower?r:-r)-el.offsetHeight*.5;
        pose(el,x,v);
      });
      cardWidth=portrait?Math.min(width*(phone?.89:.85),height*.565):Math.min(width*.485,height*.907,868);
      cardHeight=cardWidth/1.62+34;
      const titleY=Math.max(76,height*(phone?.116:portrait?.13:.106));
      heading.style.top=titleY+'px';
      const areaTop=titleY+heading.offsetHeight+(portrait?18:12);
      const areaBottom=height-82;
      const mid=(areaTop+areaBottom)/2;
      const tall=height/width>1.16;
      const gap=portrait?Math.min(width*(phone?.054:.073),50):Math.min(width*.055,88);
      const rowHeight=(areaBottom-areaTop)/2;
      const itemWidth=Math.min((width*(portrait?.92:.89)-gap)/2, (rowHeight-47)*1.62);
      const itemHeight=phone?Math.min(rowHeight-49,itemWidth*1.34):tall?Math.min(rowHeight-65,itemWidth*1.26):itemWidth/1.62;
      const offsetX=(itemWidth+gap)/2;
      const offsetY=Math.min(rowHeight/2,(itemHeight+34)/2+(tall?32:18));
      gallery={mid,offsetX,offsetY,itemWidth,itemHeight};
      journey.style.setProperty('--preview-width',cardWidth+'px');
      journey.style.setProperty('--sample-width',itemWidth+'px');
      journey.style.setProperty('--sample-height',itemHeight+'px');
      journey.classList.toggle('vertical',itemHeight>itemWidth*.94);
      focus=features.map((el,i)=>{
        const copy=el.querySelector('.feature-copy');
        const space=height-(phone?96:82)-copy.offsetTop-copy.offsetHeight-20;
        const scale=portrait? Math.min(1,Math.max(.43,space/(cardWidth/1.62))):1;
        return {x:portrait?centerX:(i?.306:.694)*width, y:portrait?height-(phone?96:82)-space*.5:height*.5,scale};
      });
      // Measure in the copy's own coordinates so repeated resizes do not
      // accumulate transforms from a partially completed transition.
      headline=features.map(el=>{
        const copy=el.querySelector('.feature-copy');
        const title=copy.querySelector('h1,h2');
        const top=copy.offsetTop-(portrait?0:copy.offsetHeight/2)+title.offsetTop;
        return {y:top,h:title.offsetHeight};
      });
      warmed=false;
      tileSize=Math.min(width*.245,height*.34);
      tiles.forEach((tile,i)=>{
        tile.style.width=tileSize+'px';
        tile.style.height=tileSize*[.8,1.21,.95,.71,1.13,.77,.86][i]+'px';
      });
      dirty=false;
    }

    // The lead photograph and its neighbours travel together at different
    // depths. The central crop opens out to become the dining room itself.
    function camera(t,mix,dive,p){
      const open=ease(t,-.46,.145);
      stage.style.setProperty('--night',ease(t,-.8,-.235));
      const pos=[
        [.045,.585,.50], [.218,.35,.74], [.342,.669,.75], [.63,.228,.45],
        [.704,.70,.64], [.854,.405,.72], [.965,.57,.42],
      ];
      const photos=ease(t,-.96,-.58)*(1-ease(t,-.35,.04));
      visible(sheet,photos);
      film.style.setProperty('--departure',1-ease(t,-1,-.82));
      if(phone)film.style.setProperty('--drift-away',ease(t,-.98,-.64));
      if(prints.inert!==(phone&&t>-.7))prints.inert=phone&&t>-.7;
      if(photos>0){
        tiles.forEach((img,i)=>{
          const [u,v,s]=pos[i];
          const depth=ease(t,-.99+.043*i,-.5+.018*i);
          const scale=s*(.1+.9*depth)*(1+.45*open);
          const arc=(1-depth)*(.19+.025*i);
          const x=width*(u+(u-.5)*1.3*open+arc);
          const y=height*(v+(v-.5)*1.8*open+(1-depth)*.41-.12*(t+.5));
          pose(img,x-tileSize/2,y-tileSize*[.8,1.21,.95,.71,1.13,.77,.86][i]/2,scale);
        });
      }
      const alpha=ease(t,-.81,-.5)*(1-ease(p,.08,.18));
      visible(backdrop,alpha);
      if(!warmed && t>1.45 && t<2.72){
        sonic.draw(0,width,height,ringRadius);
        warmed=true;
      }
      if(alpha>0){
        const r=(1-open)*(portrait?.305:.388);
        const b=(1-open)*(portrait?.35:.322);
        const shift=(1-open)*(.12-.21*ease(t,-.73,-.30));
        backdrop.style.clipPath='inset('+(b+shift)*100+'% '+r*100+'% '+(b-shift)*100+'% '+r*100+'%)';
        backdrop.style.setProperty('--side',mix);
        backdrop.style.setProperty('--dive',dive);
        // The next photograph lifts through the last one like a moving curtain.
        product.style.clipPath='inset('+(100*(1-mix))+'% 0 0 0)';
        pose(interior,0,height*(shift*.14-.08*mix),1.19-.17*open+.18*mix);
        pose(product,0,(1-mix)*height*.12,1+.32*(1-mix)+.1*(1-dive));
        interior.style.opacity=1-ease(mix,.91,1);
        product.style.opacity=1-ease(dive,.04,.45)+ease(dive,.965,1);
      }
      const soundAlpha=ease(p,0,.12)*(1-ease(p,.91,1));
      visible(field,soundAlpha);
      if(p>0&&p<1)sonic.draw(p,width,height,ringRadius,ripple);
      const caption=ease(p,.22,.36)*(1-ease(p,.69,.83));
      visible(sound,caption);
      if(caption>0){
        sound.style.setProperty('--tone',ease(p,.3,.77)*100+'%');
        sound.querySelector('h2').style.clipPath='inset(0 0 '+(1-caption)*100+'% 0)';
        pose(sound.querySelector('h2'),0,24*(1-caption));
      }
    }

    function featureText(t,mix){
      for(const [i,feature] of features.entries()){
        const show=i?ease(t,1.08,1.57):ease(t,-.24,.24);
        const leave=i?ease(t,2.04,2.36):ease(t,.7,1.06);
        const alpha=show*(1-leave);
        visible(feature,alpha,alpha>.87);
        if(!alpha)continue;
        pose(feature,(i?1-mix:-mix)*width*.045,(1-show)*height*.035-leave*height*.066);
        lines[i].forEach((element,n)=>{
          const up=ease(show,n*.066,.72+n*.065);
          const away=ease(leave,0,.92);
          element.style.opacity=up*(1-away);
          element.style.clipPath='inset('+(-18+118*away)+'% -30% '+(100-120*up)+'% -30%)';
          pose(element,0,(1-up)*42-away*24);
        });
      }
    }

    function draw(time){
      frame=0;
      if(dirty)measure();
      const y=Math.max(0,scrollY);
      const t=(y-top)/unit;
      const cx=width/2, cy=height/2;
      const mix=ease(t,.67,1.60),dive=ease(t,2.04,2.72);
      const p=clamp((t-2.72)/2);
      waveOpen=phone&&p>.34&&p<.7;
      if(ripple){
        ripple.age=clamp((time-ripple.start)/940);
        if(!waveOpen||ripple.age>=1)ripple=null;
        else schedule();
      }
      const ring=ease(t,4.34,5.14),wind=ease(t,5.60,6.44);
      const spread=ease(t,6.38,7.09),gather=ease(t,8.19,8.89);
      const show=spread*(1-gather);
      const hubY=lerp(cy,gallery.mid,show);
      const entrance=ease(t,-.24,.22);
      camera(t,mix,dive,p);
      featureText(t,mix);
      const noteAlpha=ease(t,4.44,4.86)*(1-ease(t,5.6,5.99));
      visible(process,noteAlpha,noteAlpha>.4);
      if(noteAlpha){
        for (const [i,el] of notes.entries()){
          const amount=ease(t,4.47+i*.15,4.68+i*.15);
          el.style.opacity=amount;
          el.style.translate='0 '+(1-amount)*28+'px';
          el.style.clipPath='inset(-2% -4% '+(100-104*amount)+'% -4%)';
        }
        pose(process,0,0,1.08-.08*ring-.42*wind,-6*wind);
      }
      const titleAlpha=ease(t,6.78,7.11)*(1-ease(t,8.19,8.54));
      visible(heading,titleAlpha,titleAlpha>.4);
      heading.style.translate='0 '+(1-titleAlpha)*26+'px';
      journey.classList.toggle('gallery',t>=3.15 && t<8.92);
      const centers=[];
      for (const [i,el] of samples.entries()){
        const right=!!(i%2), lower=i>=2;
        const flight=ease(t,6.34+i*.063,6.98+i*.051)*(1-ease(t,8.18+i*.052,8.74+i*.051));
        const arc=Math.sin(Math.PI*flight);
        let x=cx+(right?1:-1)*gallery.offsetX*flight+(lower?1:-1)*arc*width*.066;
        let sy=hubY+(lower?1:-1)*gallery.offsetY*flight+(right?1:-1)*arc*height*.076;
        let k=flight+.085*arc;
        let rotation=(right===lower?-1:1)*19*(1-flight);
        let alpha=ease(flight,.018,.29);
        let label=ease(flight,.7,1);
        const wide=t<3.15;
        if(i<2 && wide){
          const bridge=Math.sin(Math.PI*mix);
          const scale=lerp(focus[0].scale,focus[1].scale,mix);
          const startX=lerp(focus[0].x,focus[1].x,mix);
          x=lerp(startX,cx,.68*(1-entrance));
          sy=lerp(focus[0].y,focus[1].y,mix)+17+height*(.12*(1-entrance)-.04*bridge);
          k=scale*(.36+.64*entrance)*(1+.26*bridge);
          rotation=4*(1-entrance)-3.6*bridge;
          alpha=ease(entrance,.04,.63)*(1-ease(dive,.992,1));
          // A matched wipe replaces Lido's page with Form. The type and
          // controls peel off and the camera passes through the product.
          const wipe=ease(t,.89,1.37);
          if(i===1){
            alpha*=wipe>0?1:0;
            el.style.clipPath=wipe===1?'':'inset('+(1-wipe)*100+'% 0 -5% 0)';
            el.style.setProperty('--through',ease(dive,.01,.49));
            if(dive>0){
              k=lerp(k,Math.max(width/cardWidth,height*1.62/cardWidth)*1.006,dive);
              x=lerp(x,cx,dive);
              sy=lerp(sy,cy+17*k,dive);
            }
          }else alpha*=wipe===1?0:1;
          label=(i===0?ease(t,.12,.28)*(1-ease(t,.7,.84)):ease(t,1.46,1.62)*(1-ease(t,2.05,2.19)));
        } else if(el.style.clipPath)el.style.clipPath='';
        if(!wide && i===1)el.style.removeProperty('--through');
        const ready=wide?i===0?t>.18&&t<.77:i===1&&t>1.54&&t<2.11:flight>.978;
        visible(el,alpha,alpha>.94 && ready);
        labels[i].style.opacity=label;
        centers.push([x,sy]);
        if(alpha>0)pose(el,x-(wide?cardWidth:gallery.itemWidth)/2,sy-(wide?cardHeight:gallery.itemHeight+34)/2,Math.max(.001,k),rotation);
      }
      ctx.clearRect(0,0,width,canvas.height);
      back.clearRect(0,0,width,height);
      coords=[];
      const ink=ctx.createLinearGradient(0,cy-ringRadius,0,cy+ringRadius);
      ink.addColorStop(0,'#a4ebd5');
      ink.addColorStop(.56,'#85aeec');
      ink.addColorStop(1,'#8981f6');
      function dot(x,sy,r,alpha=1,fill=ink){
        if(alpha<=0||r<=0)return;
        ctx.globalAlpha=alpha;
        ctx.fillStyle=fill;
        ctx.beginPath();ctx.arc(x,sy,r,0,tau);ctx.fill();
        ctx.globalAlpha=1;
      }
      function paint(points,layer=ctx,alpha=1,gradient=ink,weight=thickness){
        if(points.length<2||alpha<=0)return;
        paintThread(layer,points,{width,height,scroll:y,pulse,age:pulse?(time-pulse.time)/1000:0,tip:0,alpha,gradient,thickness:weight});
      }
      // The stroke starts at the measured SVG period. A second drawing plane
      // lets the same continuous path move behind the type and re-emerge.
      if(y>0 && t<2.72){
        const intro=ease(t,-1,-.38);
        const weave=ease(t,-.39,.18);
        const exit=ease(t,1.98,2.65);
        const h0=headline[0],h1=headline[1];
        const topY=lerp(h0.y,h1.y,mix);
        const size=lerp(h0.h,h1.h,mix);
        const mobileShort=!phone&&portrait&&height<=710&&width<=760;
        const fromY=Math.max(-.07*height,originY-y);
        const x1=lerp(originX,width*(portrait?.86:lerp(.22,.805,mix)),ease(t,-.5,-.05));
        const edge=lerp(.052,.954,mix)*width;
        const dir=1-2*mix;
        const loop=lerp(.32,.758,mix)*width;
        const cx1=lerp(cx,portrait?width*.771:loop,weave);
        const cy1=lerp(height*.47,topY+size*(mobileShort?.84:.46),weave);
        const arrival=lerp(cx,cx1,intro);
        const ay=lerp(height*.76,cy1,intro);
        const start=[[x1,fromY]];
        const w=width,h=height;
        const x2=portrait?.953*w:lerp(.551,.439,mix)*w;
        const x3=portrait?.043*w:edge;
        const lobeY=topY+size*(mobileShort?.96:.74);
        // Sweep across the photo mosaic as it becomes the full-bleed scene.
        appendThreadCurve(start,[x1,lerp(fromY,ay,.62)],
          [lerp(w*.58,x2,weave),ay-lerp(h*.24,portrait?size*.13:h*.18,weave)],[arrival,ay],intro);
        const strand=start;
        const firstEnd=strand.length-1;
        const wrap=ease(t,-.218,.08);
        if(portrait){
          appendThreadCurve(strand,[w*.62,cy1+size*.127],[x3,lobeY-size*.4],[x3,lobeY],wrap);
        } else {
          appendThreadCurve(strand,[loop-w*.077*dir,cy1+size*.244],
            [edge,lobeY-size*.468],[edge,lobeY],wrap);
        }
        const midEnd=strand.length-1;
        const cardX=lerp(focus[0].x,focus[1].x,mix);
        const cardY=lerp(focus[0].y,focus[1].y,mix);
        const topCard=cardY-cardWidth*lerp(focus[0].scale,focus[1].scale,mix)/3.24;
        const stretch=ease(t,.04,.298);
        if(portrait) {
          const a=topY+size*1.32;
          appendThreadCurve(strand,[x3,lobeY+size*(phone?.49:.66)],[.953*w,topY+size*(phone?.91:.659)],[.953*w,a],stretch);
          appendThreadCurve(strand,[.953*w,topCard+.031*h],[.804*w,topCard-.03*h],[cardX,topCard+.03*h],stretch);
        } else {
          appendThreadCurve(strand,[edge,lobeY+size*.413],
            [edge+w*.062*dir,topY+size*1.088],[edge+w*.157*dir,topY+size*1.028],stretch);
          appendThreadCurve(strand,[edge+w*.238*dir,topY+size*.974],
            [lerp(.4,.575,mix)*w,cardY+h*.061],[cardX,cardY],stretch);
        }
        const tone=ctx.createLinearGradient(0,fromY,0,lerp(Math.max(ay+.19*h,fromY+2),h*.42,exit));
        tone.addColorStop(0,endColor);tone.addColorStop(.34,'#9693f7');
        tone.addColorStop(.65,'#88baf2');tone.addColorStop(1,'#94ebc9');
        const tip=[w*.78,h*.42];
        if(exit>0){
          for(let j=0;j<strand.length;j++){
            const u=j/(strand.length-1);
            // Unwind into a single falling stroke before making contact.
            const uncoil=ease(exit,.02,.81);
            strand[j]=[lerp(strand[j][0],tip[0]+w*(1-exit)*(.22*Math.sin(u*Math.PI)-.12*u),uncoil),
              lerp(strand[j][1],tip[1]-.52*h*(1-u)*(1-exit),uncoil)];
          }
        }
        coords=strand;
        paint(strand,back,1,tone);
        // Only one short crossing is in front. The rest is always below text,
        // controls and screens. Both passes share the same gradient coordinates.
        const overStart=Math.max(0,firstEnd-Math.ceil(firstEnd*(.29-.225*mix)));
        const overEnd=firstEnd+Math.round((midEnd-firstEnd)*.12);
        const reveal=weave*(1-ease(mix,.012,.16)+ease(mix,.88,1))*(1-exit);
        if(!portrait && reveal>0)paint(strand.slice(overStart,overEnd+1),ctx,reveal,tone);
        if(portrait && stretch>.01)paint(strand.slice(midEnd,midEnd+Math.floor((strand.length-midEnd)*.14)),ctx,stretch*(1-exit),tone);
        if(exit>.15)paint(strand,ctx,ease(exit,.15,.62),tone);
      }

      if(t>=2.72 && t<=4.34){
        // The ball falls into the sound field, rebounds and joins the halo.
        const fall=ease(p,.08,.50);
        const rise=ease(p,.515,.81);
        const release=ease(p,.5,.67)*(1-ease(p,.67,.81));
        const sx=cx+width*(.28*(1-fall)-.087*release);
        const sy=lerp(lerp(.42,.302,ease(p,.04,.26))*height,cy,ease(p,.285,.50))
          +height*.089*Math.sin(Math.PI*ease(p,.5,.611))-ringRadius*rise;
        dot(sx,sy,thickness/2,1,'#a5ead6');
        if(p>.50&&p<.70){
          const hit=ease(p,.50,.7);
          ctx.save();
          ctx.strokeStyle='#b4ffed';ctx.lineWidth=1.5;
          for(let j=0;j<3;j++){
            const k=clamp(hit*1.36-j*.16);
            ctx.globalAlpha=.59*(1-k);
            ctx.beginPath();ctx.ellipse(cx,cy,ringRadius*1.66*k,ringRadius*.33*k,0,0,tau);ctx.stroke();
          }
          ctx.restore();
        }
      }
      if(t>=4.34 && t<6.66){
        const shrink=ease(t,6.21,6.66);
        const r0=ringRadius*(1-shrink);
        const n=320, count=Math.ceil(n*ring);
        ctx.strokeStyle=ink;
        ctx.lineWidth=1;
        ctx.globalAlpha=.5*(1-wind);
        ctx.beginPath();
        for(let j=0;j<96*ring;j++){
          const angle=tau*j/96-Math.PI/2;
          const r=ringRadius-thickness*.5-7;
          const s=r-(j%12===0?10:3);
          ctx.moveTo(cx+Math.cos(angle)*r,cy+Math.sin(angle)*r);
          ctx.lineTo(cx+Math.cos(angle)*s,cy+Math.sin(angle)*s);
        }
        ctx.stroke();ctx.globalAlpha=1;
        for(let i=0;i<=count;i++){
          const u=Math.min(ring,i/n);
          const angle=-Math.PI/2+tau*(u+wind*(1.55*u+.31));
          const radius=r0*(1-wind*u);
          coords.push([cx+Math.cos(angle)*radius,cy+Math.sin(angle)*radius]);
        }
        paint(coords);
        dot(...coords.at(-1),thickness*.5);
        for(let i=0;i<4;i++){
          const u=(i+.5)/4;
          const a=tau*u-Math.PI/2;
          const fade=ease(ring,u-.075,u)*(1-ease(wind,0,.24));
          dot(cx+r0*Math.cos(a),cy+r0*Math.sin(a),thickness*.325,fade,'#101222');
        }
      }
      if(t>=6.32 && t<8.9){
        const amount=ease(t,6.32,6.56);
        for(const [x,sy] of centers){
          const dx=x-cx,dy=sy-hubY;
          const spoke=[[cx,hubY]];
          const destX=x-Math.sign(dx)*gallery.itemWidth*.215*show;
          const destY=sy-Math.sign(dy)*gallery.itemHeight*.18*show-16*show;
          appendThreadCurve(spoke,[cx+dx*.023,hubY+dy*.41],[cx+dx*.11,destY],[destX,destY]);
          paint(spoke,back,amount,ink);
        }
        dot(cx,hubY,thickness/2,amount);
      }
      const aperture=ease(t,8.88,9.38)*(1-ease(t,11.53,holdEnd));
      const reelIndex=ease(t,9.72,10.27)+ease(t,10.59,11.14);
      if (aperture>0 || !reel.inert || reel.style.visibility!=='hidden'){
        visible(reel,aperture,aperture>.9);
        if(aperture>0){
          drawReel(reel,reelIndex,aperture);
        }
      }
      if(t>=8.9 && t<holdEnd){
        const reach=ease(aperture,.04,.94);
        const span=Math.min(width*.55,height*.51)*reach;
        const x=cx+(reelIndex-1)*span/2;
        const sy=cy+height*.226*reach;
        ctx.save();
        ctx.fillStyle=ink;
        for(let n=0;n<=48;n++){
          const tick=(n%12===0?13:n%4===0?8:4)*reach;
          ctx.globalAlpha=(n<=reelIndex*24 ? .88 : .28)*reach;
          ctx.fillRect(cx+span*(n/48-.5),sy-tick/2,1,tick);
        }
        ctx.restore();
        dot(x,sy,thickness*(.5-.25*reach));
      }
      if(t>=holdEnd){
        const length=ease(t,holdEnd,holdEnd+.48);
        const base=route[0][1];
        const landing=Math.max(bottom-175,finalY-height*.77);
        const end=lerp(base,Math.max(base,Math.min(finalY,y+height*.82)),length);
        const tuck=ease(y,landing,bottom);
        const clipY=lerp(y-thickness,finalY,tuck);
        coords=visibleThread(route,clipY,Math.min(finalY,end),y);
        const weight=lerp(thickness,endThickness,ease(end,finalY-height*.4,finalY));
        paint(coords,ctx,1,ink,weight);
        dot(cx,base-y,thickness/2,1-length);
        terminal.toggleAttribute('data-thread-landed',end>=finalY);
      }else terminal.removeAttribute('data-thread-landed');
      if(pulse && time-pulse.time<440) schedule();
      else pulse=null;
    }
    function schedule(){if(!frame)frame=requestAnimationFrame(draw)}
    function resize(){dirty=true;schedule()}
    window.addEventListener('resize',resize,{signal});
    window.addEventListener('scroll',schedule,{signal,passive:true});
    window.addEventListener('pointerdown',e=>{
      if(!waveOpen||!e.isPrimary||e.target.closest('button,a,dialog,nav'))return;
      const y=e.clientY/height-.5;
      if(Math.abs(y)>.23)return;
      ripple={x:e.clientX/width-.5,y:Math.min(.13,Math.max(-.11,y)),start:performance.now()};
      schedule();
    },{signal,passive:true});
    window.addEventListener('pointermove',e=>{
      if(e.pointerType!=='mouse')return;
      const here=[e.clientX,e.clientY];
      if(mouse&&!pulse){
        const point=threadIntersection(coords,mouse,here);
        if(point){pulse={x:point[0],y:point[1]+scrollY,time:performance.now()};schedule()}
      }
      mouse=here;
    },{signal,passive:true});
    draw(performance.now());
    // Compile while the intro is resting, never block its two-second reveal.
    const warmTimer=setTimeout(()=>{
      if(!warmed && scrollY<top+height*1.45 && product.naturalWidth){
        sonic.draw(0,width,height,ringRadius);
        warmed=true;
      }
    },2600);
    return ()=>{
      clearTimeout(warmTimer);controller.abort();sonic.destroy();sheet.replaceChildren();observer.disconnect();cancelAnimationFrame(frame);
      for(const {id,el,stop} of stops){stop.remove();el.id=id}
      journey.classList.remove('pinned','gallery','vertical');
      journey.removeAttribute('style');
      canvas.classList.remove('active');
      film.style.removeProperty('--departure');
      film.style.removeProperty('--drift-away');
      prints.inert=false;
      stage.append(canvas);
      terminal.removeAttribute('data-thread-landed');
      for (const el of [stage,sheet,field,sound,...sound.children,...lines.flat(),backdrop,interior,product,...features,process,...notes,heading,reel,...samples,...labels]){
        el.removeAttribute('style');el.removeAttribute('inert');
      }
    };
  }
  refresh();
  fallback.addEventListener('change',refresh);
  return ()=>{fallback.removeEventListener('change',refresh);dispose?.()};
}

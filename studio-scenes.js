import { mountSonicField } from './sonic-field.js?v=pocket-1';
import { drawReel, reelStops, reelEnd } from './portfolio.js?v=pocket-1';
import { appendThreadCurve, paintThread, threadIntersection, measureThread, cutThread, pageThread, refractThread } from './thread-path.js?v=current-1';

const clamp = n => Math.min(1, Math.max(0,n));
const lerp = (a,b,t) => a+(b-a)*t;
const ease = (t,a,b) => {
  const u=clamp((t-a)/(b-a));
  return u*u*(3-2*u);
};
const tau = 2*Math.PI;
// Rounded acceleration and braking, with a constant-speed middle.
function ramp(value,edge=.16){
  const u=clamp(value);
  if(u<edge)return u*u/(2*edge*(1-edge));
  if(u>1-edge)return 1-(1-u)**2/(2*edge*(1-edge));
  return (u-edge*.5)/(1-edge);
}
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
  const pitField = document.querySelector('.glyph-pit-field');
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
    let ripple, waveOpen=false, pitBounds, lastTip;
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
      const pit=pitField.getBoundingClientRect();
      pitBounds={left:pit.left,top:pit.top+y,height:pit.height};
      lastTip=null;
      const baseY=top+holdEnd*unit+height*.5;
      bottom=document.documentElement.scrollHeight-document.documentElement.clientHeight;
      const studioTitle=document.querySelector('.studio-intro h2').getBoundingClientRect();
      const contactTitle=document.querySelector('.contact h2').getBoundingClientRect();
      const first=studioTitle.top+y,second=contactTitle.top+y;
      const w=width,s=studioTitle.height,c=contactTitle.height;
      const stacked=width<=650;
      // A single sweep between each pair of extrema. The vertical handles
      // meet on a common tangent and bow out over the entire available span.
      const trail=[[w*.5,baseY]];
      function sweep(x,level,out=.59,into=.59){
        const [px,py]=trail.at(-1);
        const dy=level-py;
        appendThreadCurve(trail,[px,py+out*dy],[x,level-into*dy],[x,level]);
      }
      const shoulder=stacked?.957*w:studioTitle.right+w*.011;
      sweep(stacked?.035*w:studioTitle.left+w*.021,first-s*(stacked?.58:.38),.49,.48);
      const shoulderY=stacked?first+s*1.6:Math.min(first+s*1.98,lerp(first,second,.5));
      sweep(shoulder,shoulderY,.62,.64);
      // On a narrow screen the thread passes outside the service descriptions.
      if(stacked)sweep(.966*w,second-c*2.24,.34,.34);
      sweep(stacked?.036*w:contactTitle.left+Math.max(92,.081*w),
        second+c*(stacked?-.31:.102),.59,.59);
      if(stacked){
        sweep(.966*w,second+c*1.65,.59,.61);
        sweep(.95*w,pit.top+y-55,.32,.32);
      }else{
        sweep(.744*w,pit.top+y+pit.height*.086,.57,.61);
      }
      sweep(w*(stacked?.298:.344),pit.bottom+y-pit.height*.098,.53,.52);
      sweep(finalX,finalY,.55,.55);
      route=pageThread(trail);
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
      function paint(points,layer=ctx,alpha=1,gradient=ink,weight=thickness,light){
        if(points.length<2||alpha<=0)return;
        paintThread(layer,points,{width,height,scroll:y,pulse,age:pulse?(time-pulse.time)/1000:0,tip:0,alpha,gradient,thickness:weight,light});
      }
      // The stroke starts at the measured SVG period. A second drawing plane
      // lets the same continuous path move behind the type and re-emerge.
      if(y>0 && t<2.72){
        const w=width,h=height;
        const weave=ease(t,-.58,.075);
        const exit=ease(t,2.02,2.69);
        const topY=lerp(headline[0].y,headline[1].y,mix);
        const size=lerp(headline[0].h,headline[1].h,mix);
        const bridge=Math.sin(Math.PI*mix);
        const source=originY-y;
        const fromY=source>=0?source:.11*h*Math.expm1(source/(.11*h));
        const fromX=lerp(originX,w*(portrait?.865:lerp(.316,.689,mix)),ease(t,-.55,-.10));
        const side=portrait?.035:lerp(.041,.942,mix);
        const apexX=lerp(.481,side,weave)*w;
        const apexY=lerp(h*(.55+.38*(1-ease(t,-1,-.48))),topY-size*(portrait?.235:.047)+bridge*h*.036,weave)
          -(portrait?.22*h*exit:0);
        const targetY=topY+size*1.068;
        const cardX=lerp(focus[0].x,focus[1].x,mix);
        const cardY=lerp(focus[0].y,focus[1].y,mix);
        const path=[[fromX,fromY]];
        // Draw the whole ribbon first. Revealing partial control polygons
        // independently would create a moving corner at every splice.
        const dy=apexY-fromY;
        appendThreadCurve(path,[fromX,fromY+dy*.48],[apexX,apexY-dy*.55],[apexX,apexY]);
        const turn=path.length-1;
        if(portrait){
          const right=lerp(.954,.82,exit)*w;
          const entry=lerp(lerp(.78*h,topY+size*1.63,weave),.25*h,exit);
          const delta=entry-apexY;
          appendThreadCurve(path,[apexX,apexY+delta*.567],[right,entry-delta*.635],[right,entry]);
          const landing=lerp(lerp(h*1.15,cardY,weave),.42*h,exit);
          const endpoint=lerp(cardX,.78*w,exit);
          appendThreadCurve(path,[right,entry+(landing-entry)*.57],
            [lerp(right,endpoint,.58),landing-(landing-entry)*.08],[endpoint,landing]);
        }else{
          const landing=lerp(h*.86,targetY+bridge*h*.137,weave);
          const reach=lerp(.83*w,cardX,weave);
          const endpoint=lerp(reach,.78*w,exit);
          const deep=lerp(landing,.42*h,exit);
          const span=deep-apexY;
          const pass=bridge**4;
          appendThreadCurve(path,[apexX,apexY+span*(1.065-.61*pass)],
            [lerp(apexX,endpoint,.302),deep+span*(.122-.38*pass)],[endpoint,deep]);
        }
        const track=measureThread(path);
        const turnAt=track.lengths[turn]/track.total;
        const head=.18*ease(t,-1,-.47)+.82*ramp((t+1)/1.39,.19);
        const tail=ramp((t-2.015)/.64,.26);
        coords=cutThread(track,tail,head);
        const tone=ctx.createLinearGradient(0,fromY,0,Math.max(fromY+2,coords.at(-1)[1],targetY));
        tone.addColorStop(0,endColor);
        tone.addColorStop(.24,'#938aff');
        tone.addColorStop(.67,'#82bbff');
        tone.addColorStop(1,'#99efd1');
        // A specular wave races ahead as the two layouts exchange places.
        const trace=Math.min(head,Math.max(tail,head-.73*Math.sin(Math.PI*clamp((t-.19)/1.82))**2));
        const light=cutThread(track,trace,trace)[0];
        const flare=Math.max(Math.sin(Math.PI*ease(t,-.94,.15)),bridge,
          Math.sin(Math.PI*exit));
        refractThread(back,coords,tone,thickness,t*3.25+1.88,flare);
        paint(coords,back,1,tone,thickness,light);
        const a=Math.max(tail,turnAt-.046),b=Math.min(head,turnAt+.061);
        const reveal=weave*(1-bridge)*(1-exit);
        if(b>a&&reveal>0)paint(cutThread(track,a,b),ctx,reveal,tone,thickness,light);
        // Reel the tail along precisely the same path. Let the final segment
        // surface over the product and resolve into the falling bead.
        if(exit>0){
          const above=ease(exit,.12,.64);
          paint(coords,ctx,above,tone,thickness,light);
          dot(...coords.at(-1),thickness*.5,above,'#a5ead6');
        }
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
        const shrink=ease(t,6.14,6.54);
        const r0=ringRadius*(1-shrink);
        const n=420, count=Math.ceil(n*ring);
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
          // Release the last turn into a tangent, then unwind the outer
          // orbit as it shrinks instead of grinding down to subpixel loops.
          const turns=u+wind*(1.36*u-.43*u**5);
          const angle=-Math.PI/2+tau*(turns*(1-shrink)+wind*.38+shrink*1.3);
          const radius=r0*(1-wind*u);
          coords.push([cx+Math.cos(angle)*radius,hubY+Math.sin(angle)*radius]);
        }
        const orbitLight=coords.at(-1);
        if(r0>thickness*1.55)paint(coords,ctx,ease(r0,thickness*1.55,thickness*4.3),ink,thickness,orbitLight);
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
          // Launch each arm along its actual vector. Offsets based on the
          // sign of a coordinate jump when a card crosses the centre.
          const ex=dx*.76,ey=dy*.81;
          const flex=(portrait?.249:.18)*ease(Math.hypot(dx,dy),0,thickness*11);
          appendThreadCurve(spoke,[cx+ex*(.32-flex),hubY+ey*(.32+flex)],
            [cx+ex*(.68-flex),hubY+ey*(.68+flex)],[cx+ex,hubY+ey]);
          paint(spoke,back,amount,ink,thickness,[cx+ex*show,hubY+ey*show]);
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
        const base=route.points[0][1],start=base-height*.5;
        const travel=y-start;
        const lead=height*.26*ease(travel,0,height*.64);
        // Allow the same graceful landing even with a tall phone viewport.
        const finish=Math.min(bottom-height*.102,finalY-height*.72);
        const run=finish-start;
        const advance=(travel+lead)/(run+height*.26);
        const end=route.progress(ramp(advance,.074));
        const tuck=ease(y,bottom-Math.min(.52*height,run*.35),bottom);
        const clip=route.atHeight(y-2*thickness);
        const tail=lerp(Math.min(clip,end),end,tuck);
        coords=cutThread(route,tail,end,y);
        const weight=lerp(thickness,endThickness,ease(end,.84,1));
        const light=coords.at(-1);
        const py=light[1]+y-pitBounds.top;
        if(py>-60&&py<pitBounds.height+60){
          const px=light[0]-pitBounds.left;
          if(lastTip){
            const dx=px-lastTip[0],dy=py-lastTip[1];
            if(Math.abs(dx)+Math.abs(dy)>.01){
              pitField.dispatchEvent(new CustomEvent('threadmove',{detail:{px,py,dx,dy}}));
            }
          }
          lastTip=[px,py];
        }else lastTip=null;
        const passing=ease(py,-pitBounds.height*.35,0)*(1-ease(py,pitBounds.height*.95,pitBounds.height*1.45));
        refractThread(ctx,coords,ink,weight,.71+py/pitBounds.height*.74,passing*.96);
        paint(coords,ctx,1,ink,weight,light);
        dot(...light,weight/2,1-tuck,'#a4eedc');
        terminal.toggleAttribute('data-thread-landed',end>=.99999);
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

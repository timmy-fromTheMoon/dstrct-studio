import { appendThreadCurve, paintThread, threadIntersection, sampleThreadRoute, visibleThread } from './thread-path.js?v=journey-02';

const clamp = n => Math.min(1, Math.max(0,n));
const lerp = (a,b,t) => a+(b-a)*t;
const ease = (t,a,b) => {
  const u=clamp((t-a)/(b-a));
  return u*u*(3-2*u);
};
const tau = 2*Math.PI;
const chapters = {approach:.04, method:1.15, process:2.45, work:4.17};
const holdEnd = 5.52;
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
  const canvas = journey.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const backdrop = journey.querySelector('.backdrop');
  const [interior,product] = backdrop.children;
  const features = [...stage.querySelectorAll('.feature')];
  const process = stage.querySelector('.process');
  const notes = [...process.querySelectorAll('li')];
  const heading = stage.querySelector('.showcase h2');
  const samples = [...stage.querySelectorAll('.sample')];
  const labels = samples.map(el=>el.querySelector('.sample-title'));
  const film = document.querySelector('.brand-film');
  const origin = film.querySelector('.brand-film-ink .district-period');
  const terminal = document.querySelector('[data-thread-terminal]');
  const fallback = matchMedia('(max-height:550px), (max-width:339px)');
  let dispose;
  function refresh() {
    dispose?.();
    dispose = reducedMotion || fallback.matches || !ctx ? stack() : animate();
  }
  function stack() {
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
    journey.style.height=(holdEnd+1)*100+'svh';
    canvas.classList.add('active');
    document.body.append(canvas);
    // Real fragment links land in the still part of each scene, even on a deep link.
    const stops = Object.entries(chapters).map(([id,at])=>{
      const el=document.getElementById(id);
      el.removeAttribute('id');
      const stop=document.createElement('div');
      stop.id=id;
      stop.style.cssText='position:absolute;inset-inline:0;top:'+at*100+'svh;height:1px;pointer-events:none';
      journey.prepend(stop);
      return {id,el,stop};
    });
    let width,height,top,portrait,originX,originY,finalX,finalY,route,ringRadius,cardWidth,cardHeight;
    let gallery, focus,frame,coords=[],pulse,mouse,dirty=true;
    const observer = new ResizeObserver(resize);
    document.fonts.ready.then(()=>{if(!signal.aborted)resize()});
    for(const el of [stage,film,document.body,terminal]) observer.observe(el);
    function measure(){
      const y=scrollY;
      const rect=stage.getBoundingClientRect();
      top=journey.getBoundingClientRect().top+y;
      width=rect.width;
      height=rect.height;
      portrait=width<=760 || width<=height;
      const dpr=Math.min(2,devicePixelRatio||1);
      canvas.width=Math.round(width*dpr);
      canvas.height=Math.round(canvas.clientHeight*dpr);
      ctx.setTransform(dpr,0,0,dpr,0,0);
      ctx.lineCap=ctx.lineJoin='round';
      const start=origin.getBoundingClientRect();
      originX=start.left+start.width/2;
      originY=start.top+start.height/2+y;
      const end=terminal.getBoundingClientRect();
      finalX=end.left+end.width/2;
      finalY=end.top+end.height/2+y;
      const studio=document.querySelector('#studio').getBoundingClientRect();
      const contact=document.querySelector('#contact').getBoundingClientRect();
      const pit=document.querySelector('.glyph-pit-field').getBoundingClientRect();
      const baseY=top+(holdEnd+.5)*height;
      route=sampleThreadRoute([
        [width*.5,baseY], [width*(width>650?.589:.963),studio.top+y+studio.height*.14],
        [width*(width>650?.576:.978),studio.top+y+studio.height*.51],
        [width*(width>650?.59:.965),studio.bottom+y-studio.height*.17],
        [width*(width>650?.637:.88),contact.top+y], [width*(width>650?.658:.976),contact.top+y+contact.height*.28], [width*(width>650?.665:.966),contact.bottom+y-contact.height*.36],
        [width*.62,pit.top+y+pit.height*.10], [width*.295,pit.top+y+pit.height*.65],
        [width*.48,pit.bottom+y+24], [finalX,finalY],
      ]);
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
      cardWidth=portrait?Math.min(width*.85,height*.565):Math.min(width*.485,height*.907,868);
      cardHeight=cardWidth/1.62+34;
      const titleY=Math.max(82,height*(portrait?.144:.11));
      heading.style.top=titleY+'px';
      const areaTop=titleY+heading.offsetHeight+(portrait?30:20);
      const areaBottom=height-82;
      const mid=(areaTop+areaBottom)/2;
      const tall=height/width>1.16;
      const gap=portrait?Math.min(width*.073,50):Math.min(width*.055,88);
      const rowHeight=(areaBottom-areaTop)/2;
      const itemWidth=Math.min((width*(portrait?.92:.89)-gap)/2, (rowHeight-53)*1.62);
      const itemHeight=tall?Math.min(rowHeight-65,itemWidth*1.26):itemWidth/1.62;
      const offsetX=(itemWidth+gap)/2;
      const offsetY=Math.min(rowHeight/2,(itemHeight+34)/2+(tall?32:18));
      gallery={mid,offsetX,offsetY,itemWidth,itemHeight};
      journey.style.setProperty('--preview-width',cardWidth+'px');
      journey.style.setProperty('--sample-width',itemWidth+'px');
      journey.style.setProperty('--sample-height',itemHeight+'px');
      journey.classList.toggle('vertical',itemHeight>itemWidth*.94);
      focus=features.map((el,i)=>{
        const copy=el.querySelector('.feature-copy');
        const space=height-82-copy.offsetTop-copy.offsetHeight-20;
        const scale=portrait? Math.min(1,Math.max(.43,space/(cardWidth/1.62))):1;
        return {x:portrait?centerX:(i?.306:.694)*width, y:portrait?height-82-space*.5:height*.5,scale};
      });
      dirty=false;
    }

    function draw(time){
      frame=0;
      if(dirty)measure();
      const y=Math.max(0,scrollY);
      const t=(y-top)/height;
      const cx=width/2, cy=height/2;
      const viewY=Math.max(0,-t)*height-Math.max(0,t-holdEnd)*height;
      const mix=ease(t,.32,1.08),fade=ease(t,1.53,2.14);
      const ring=ease(t,1.7,2.38),wind=ease(t,2.84,3.58);
      const spread=ease(t,3.49,4.1),gather=ease(t,4.87,5.46);
      const show=spread*(1-gather);
      const hubY=lerp(cy,gallery.mid,show);
      const entrance=ease(t,-.81,-.075);
      const backdropAlpha=ease(t,-1,-.12)*(1-fade);
      backdrop.style.opacity=backdropAlpha;
      backdrop.style.setProperty('--side',mix);
      product.style.opacity=mix;
      pose(interior,0,0,1+.18*(1-entrance)+.09*mix);
      pose(product,0,0,1.27-.23*mix+.06*fade);
      const diningAlpha=ease(t,-.65,-.07)*(1-ease(t,.32,.7));
      const retailAlpha=ease(t,.7,1.09)*(1-ease(t,1.53,1.93));
      visible(features[0],diningAlpha,diningAlpha>.72);
      visible(features[1],retailAlpha,retailAlpha>.72);
      pose(features[0],-width*.08*mix,(1-entrance)*52-mix*55);
      pose(features[1],width*.065*(1-mix),40*(1-mix)-55*fade);
      const noteAlpha=ease(t,1.86,2.33)*(1-ease(t,2.84,3.18));
      visible(process,noteAlpha,noteAlpha>.4);
      for (const [i,el] of notes.entries()) el.style.opacity=ease(t,1.92+i*.082,2.13+i*.082);
      pose(process,0,0,1.12-.12*ring-.34*wind,-6*wind);
      const titleAlpha=ease(t,3.79,4.11)*(1-ease(t,4.87,5.16));
      visible(heading,titleAlpha,titleAlpha>.4);
      journey.classList.toggle("gallery", t>=2.35);
      const centers=[];
      for (const [i,el] of samples.entries()){
        const right=!!(i%2), lower=i>=2;
        const flight=ease(t,3.48+i*.054,3.97+i*.035)*(1-ease(t,4.88+i*.04,5.34+i*.035));
        let x=cx+(right?1:-1)*gallery.offsetX*flight;
        let sy=hubY+(lower?1:-1)*gallery.offsetY*flight;
        let k=flight;
        let rotation=(right?1:-1)*15*(1-flight);
        let alpha=ease(flight,.015,.32);
        let label=ease(flight,.64,1);
        if (el.style.clipPath) el.style.clipPath='';
        if(i<2 && t<2.35){
          const leave=ease(t,1.57,2.1);
          const bridge=Math.sin(Math.PI*mix);
          const scale=lerp(focus[0].scale,focus[1].scale,mix);
          const startX=lerp(focus[0].x,focus[1].x,mix);
          x=lerp(startX,cx,(1-entrance+leave)*.81);
          sy=lerp(focus[0].y,focus[1].y,mix)+17+height*(.16*(1-entrance)-.2*leave)-bridge*height*.035;
          k=scale*lerp(.67,1,entrance)*(1-.64*leave)*(1+bridge*.14);
          rotation=6*(1-entrance)-6*leave-3*bridge;
          alpha=ease(entrance,0,.55)*(1-ease(leave,.29,1));
          // A circular wipe passes between the two aligned website layouts.
          const wipe=ease(t,.47,.93);
          if(i===1){
            if(wipe===0) alpha=0;
            else if(wipe<1) el.style.clipPath='circle('+(wipe*110)+'% at 68% 50%)';
          }else if(wipe===1) alpha=0;
          label=0;
        }
        visible(el,alpha,alpha>.87 && (flight>.8 || (i===0?diningAlpha:retailAlpha)>.8));
        labels[i].style.opacity=label;
        centers.push([x,sy]);
        const wide=t<2.35;
        pose(el,x-(wide?cardWidth:gallery.itemWidth)/2,sy-(wide?cardHeight:gallery.itemHeight+34)/2,Math.max(.001,k),rotation);
      }
      ctx.clearRect(0,0,width,canvas.clientHeight);
      // One quiet lead-in arrives at the active screen. Its tip becomes the
      // process ring, winds in, and opens up into the four spokes.
      coords=[];
      const ink=ctx.createLinearGradient(0,cy-ringRadius,0,cy+ringRadius);
      ink.addColorStop(0,'#a4ebd5');
      ink.addColorStop(1,'#8f89f9');
      function dot(x,sy,r,alpha){
        if(alpha<=0)return;
        ctx.globalAlpha=alpha;
        ctx.fillStyle=ink;
        ctx.beginPath(); ctx.arc(x,sy,r,0,tau);ctx.fill();
        ctx.globalAlpha=1;
      }
      if(t<1.99 && y>0){
        const fromY=Math.max(-height*.18,originY-y);
        const fromX=lerp(originX,portrait?width*.93:lerp(width*.8,width*.185,mix),ease(t,-.45,0));

        const activeScale=lerp(focus[0].scale,focus[1].scale,mix);
        const cardY=centers[0][1]-17-activeScale*cardWidth/3.24*(1+.14*Math.sin(Math.PI*mix));
        const x=lerp(lerp(focus[0].x,focus[1].x,mix),cx,fade);
        const sy=lerp(cardY+viewY,cy-ringRadius,fade);
        const lead=ease(y,0,height*.75);
        coords=[[fromX,fromY]];
        const at=portrait?width*.963:lerp(fromX,x,.67);
        if (portrait) {
          const offset=lerp(.125*height,0,fade);
          appendThreadCurve(coords,[fromX,fromY+(sy-fromY)*.42],[at,sy-offset-.13*height],[at,sy-offset],lead);
          appendThreadCurve(coords,[at,sy-offset*.34],[x+width*.15,sy-offset*.53],[x,sy],ease(y,height*.75,height*.98));
        } else {
          appendThreadCurve(coords,[fromX,fromY+(sy-fromY)*.42],[x,sy-.12*height],[x,sy],lead);
        }
        ctx.save();
        ctx.globalAlpha=1-ease(t,1.72,1.99);
        paint(coords,time,ctx.globalAlpha);
        ctx.restore();
      }
      if(t>=1.7 && t<3.8){
        const alpha=ease(t,1.7,1.89)*(1-ease(t,3.5,3.8));
        const n=260, count=Math.floor(n*ring);
        ctx.strokeStyle=ink;
        ctx.lineWidth=1;
        ctx.globalAlpha=.4*(1-wind);
        ctx.beginPath();
        for(let j=0;j<96*ring;j++){
          const angle=tau*j/96-Math.PI/2;
          const r=ringRadius-8;
          const s=r-(j%12===0?10:3);
          ctx.moveTo(cx+Math.cos(angle)*r,cy+Math.sin(angle)*r);
          ctx.lineTo(cx+Math.cos(angle)*s,cy+Math.sin(angle)*s);
        }
        ctx.stroke();ctx.globalAlpha=1;
        coords=[];
        for(let i=0;i<=count;i++){
          const u=i/n;
          const angle=-Math.PI/2+tau*(u+wind*(1.68*u+.31));
          const radius=ringRadius*(1-wind*u)* (1-ease(t,3.35,3.8));
          coords.push([cx+Math.cos(angle)*radius,cy+Math.sin(angle)*radius]);
        }
        // The stroke opens into a fine ribbon only during the spiral.
        const strandWeight=ease(wind,.02,.78)*alpha;
        if(strandWeight>.005){
          ctx.save();
          ctx.globalCompositeOperation='lighter';
          ctx.strokeStyle=ink;
          for(let n=1;n<=38;n++){
            const strand=n/38;
            ctx.globalAlpha=strandWeight*(.066+.16*(1-strand)**3);
            ctx.lineWidth=1;
            ctx.beginPath();
            coords.forEach(([x,y],index)=>{
              const u=index/coords.length;
              const a=Math.atan2(y-cy,x-cx);
              const offset=ringRadius*strand*.22*Math.sin(u*Math.PI)*Math.sin(a+wind*6+strand);
              ctx.lineTo(x+Math.cos(a)*offset,y+Math.sin(a)*offset);
            });
            ctx.stroke();
          }
          ctx.restore();
        }
        paint(coords,time,alpha);
        dot(...coords.at(-1),3.5,alpha*wind);
        for(let i=0;i<4;i++){
          const u=(i+.5)/4;
          const a=tau*u-Math.PI/2;
          dot(cx+ringRadius*Math.cos(a),cy+ringRadius*Math.sin(a),4.2,alpha*ease(ring,u-.06,u)*(1-wind));
        }
      }
      if(t>=3.48 && t<holdEnd){
        const amount=ease(t,3.48,3.63);
        ctx.strokeStyle=ink;
        ctx.lineWidth=1.1;
        ctx.globalAlpha=amount*.64;
        for(const [x,sy] of centers){
          ctx.beginPath();ctx.moveTo(cx,hubY);
          ctx.quadraticCurveTo(lerp(cx,x,.084),lerp(hubY,sy,.20),lerp(cx,x,(gallery.offsetX-gallery.itemWidth/2)/gallery.offsetX),lerp(hubY,sy,.37));
          ctx.stroke();
        }
        ctx.globalAlpha=1;
        dot(cx,hubY,5+9*(1-show),amount);
      }
      if(t>=holdEnd){
        const length=ease(t,holdEnd,6.05);
        const base=route[0][1];
        const end=lerp(base,Math.max(base,y+height*.86),length);
        coords=visibleThread(route,y-5,Math.min(finalY,end),y);
        paint(coords,time,.7);
        dot(cx,base-y,14*(1-length),1-length);
        terminal.toggleAttribute('data-thread-landed',end>=finalY);
      }else terminal.removeAttribute('data-thread-landed');
      if(pulse && time-pulse.time<440) schedule();
      else pulse=null;
    }
    function paint(points,time,alpha){
      if(points.length<2)return;
      paintThread(ctx,points,{width,height,scroll:scrollY,pulse,age:pulse?(time-pulse.time)/1000:0,tip:0,alpha});
    }
    function schedule(){if(!frame)frame=requestAnimationFrame(draw)}
    function resize(){dirty=true;schedule()}
    window.addEventListener('resize',resize,{signal});
    window.addEventListener('scroll',schedule,{signal,passive:true});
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
    return ()=>{
      controller.abort();observer.disconnect();cancelAnimationFrame(frame);
      for(const {id,el,stop} of stops){stop.remove();el.id=id}
      journey.classList.remove('pinned','gallery','vertical');
      journey.removeAttribute('style');
      canvas.classList.remove('active');
      stage.prepend(canvas);
      terminal.removeAttribute('data-thread-landed');
      for (const el of [backdrop,interior,product,...features,process,...notes,heading,...samples,...labels]){
        el.removeAttribute('style');el.removeAttribute('inert');
      }
    };
  }
  refresh();
  fallback.addEventListener('change',refresh);
  return ()=>{fallback.removeEventListener('change',refresh);dispose?.()};
}

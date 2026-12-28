// Illustrative data, scoped to the concept films. All coordinates share one
// 800 x 494 artboard and a normalized, seekable clock.
const clamp=n=>Math.min(1,Math.max(0,n));
function ease(p,a,b){
  const t=clamp((p-a)/(b-a));
  return t*t*(3-2*t);
}
const rect=(x,y,w,h,fill,r=0)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" rx="${r}"/>`;
const dot=(x,y,r,fill)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const text=(x,y,label,size,fill,weight=500,anchor='start')=>`<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" font-weight="${weight}" text-anchor="${anchor}">${label}</text>`;
const photo=(name,x,y,w,h)=>`<image href="${new URL('./assets/'+name+'.jpg',import.meta.url).href}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice"/>`;
const path=(d,color,width=2)=>`<path d="${d}" stroke="${color}" stroke-width="${width}" fill="none" stroke-linejoin="round" stroke-linecap="round"/>`;
const tick=(x,y,color)=>path('M'+(x-6)+' '+y+'l4 4 8-9',color,2.8);
const group=(key,body)=>'<g data-shot="'+key+'">'+body+'</g>';
const series=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
const num=n=>n.toLocaleString('en-US');
const serif=body=>'<g font-family="Georgia, serif">'+body+'</g>';
const pointer=(x,y)=>`<g transform="translate(${x} ${y})"><path d="M0 0L23 18L12 18L6 28Z" fill="#fff" stroke="#17181e" stroke-width="2"/></g>`;

// The order and reservation dashboards use different data and chart types.
function dashboard(id,store){
  const ink=store?'#151618':'#f9faf1',bg=store?'#f4f4f0':'#0c2524';
  const card=store?'white':'#193735',soft=store?'#64676e':'#adc4bd';
  const accent=store?'#ffcf27':'#aff5cc',green=store?'#087851':accent;
  const chart='M52 304 C90 306 95 263 132 269 S171 294 207 250 S254 263 292 229 S352 262 381 218 S432 237 466 181';
  const heights=[50,76,47,94,86,110,137];
  const html=rect(0,0,800,494,bg)+
    (store?text(30,49,'form®',35,ink,700):serif(text(30,49,'Stillwater',33,ink)))+
    text(248,45,'Overview',19,ink,650)+text(373,45,store?'Orders':'Stays',19,soft)+text(478,45,'Insights',19,soft)+
    rect(246,59,90,3,store?ink:accent)+dot(682,39,5,green)+text(696,45,'Live view',17,ink)+
    rect(27,87,466,272,card,18)+rect(509,87,264,128,card,18)+rect(509,231,264,128,card,18)+
    text(52,123,store?'Total sales':'Booked nights',20,soft)+
    group('total',text(50,174,'',48,ink,600))+
    text(463,123,'This week',17,soft,400,'end')+
    series(4,i=>rect(52,195+38*i,415,1,soft+'39'))+
    series(7,i=>text(54+67*i,337,'MTWTFSS'[i],15,soft,500))+
    (store?`<defs><linearGradient id="${id}-area" x2="0" y2="1"><stop stop-color="#ffce20" stop-opacity=".8"/><stop offset="1" stop-color="#ffce20" stop-opacity=".07"/></linearGradient>
      <clipPath id="${id}-reveal"><rect width="0" height="320" data-shot="sweep"/></clipPath></defs>
      <g clip-path="url(#${id}-reveal)"><path fill="url(#${id}-area)" d="${chart}V310H52Z"/>${path(chart,ink,3.5)}</g>`+
      group('point',dot(466,181,14,accent)+dot(466,181,6,ink)):
      series(7,i=>group('bar'+i,rect(53+66*i,309-heights[i],28,heights[i],i===6?accent:'#639b8f',6))))+
    text(533,125,store?'Orders':'Check-ins',20,soft)+group('orders',text(532,182,'',42,ink,600))+
    rect(659,146,87,36,store?'#d9f8df':'#254d43',18)+text(702,171,'↗ 18%',18,green,600,'middle')+
    text(533,267,store?'Sales target':'Occupancy',20,soft)+text(531,326,store?'77%':'92%',42,ink,600)+
    `<circle cx="709" cy="304" r="32" stroke="${soft}35" stroke-width="10" fill="none"/>
    <circle data-shot="ring" cx="709" cy="304" r="32" fill="none" stroke="${accent}" stroke-width="10" stroke-linecap="round" transform="rotate(-90 709 304)" pathLength="1" stroke-dasharray="1"/>`+
    group('receipt',rect(27,376,746,93,store?ink:accent,18)+
      photo(store?'shop':'portfolio-3',42,390,72,65)+
      text(134,414,store?'New order   #1084':'New reservation',22,store?'white':bg,600)+
      text(134,441,store?'H–01 headphones   /   1 item':'Lake suite   /   3 nights',17,store?'#d3d4d2':bg)+
      text(743,432,store?'+ €249':'+ €840',30,store?accent:bg,600,'end'));
  return [html,(p,n)=>{
    const gain=ease(p,.52,.7),draw=ease(p,.07,.54);
    n.total.firstChild.textContent=(store?'€':'')+num(Math.round((store?18674:147)*draw+(store?249:3)*gain));
    n.orders.firstChild.textContent=Math.round((store?83:48)*draw+gain);
    n.ring.setAttribute('stroke-dashoffset',1-(store ? .77 : .92)*draw);
    if(store){
      n.sweep.setAttribute('width',52+373*draw+57*gain);
      n.point.setAttribute('opacity',ease(p,.65,.71));
    } else heights.forEach((h,i)=>{
      const bar=n['bar'+i].firstChild;
      const height=h*ease(p,.05+i*.045,.38+i*.045);
      bar.setAttribute('y',309-height);
      bar.setAttribute('height',height);
    });
    const enter=ease(p,.43,.61);
    n.receipt.setAttribute('transform','translate(0 '+125*(1-enter)+')');
    n.receipt.setAttribute('opacity',enter);
  }];
}

function interiors(id){
  const cream='#f1e9d8',rust='#9c4628',ink='#36271e';
  const html=rect(0,0,800,494,cream)+serif(text(28,54,'Atelier 08',40,ink))+
    text(768,51,'01     /     Room visualiser',19,ink,500,'end')+
    rect(0,83,800,338,'#d9cfbd')+
    '<g stroke="#705849" fill="none" stroke-width="1.5">'+
    '<path d="M0 83L286 161H543L800 83 M0 421L286 320H543L800 421 M286 161V320M543 161V320 M305 320V180H509V320M402 180V320M353 180V320M455 180V320M0 186L258 211V321L0 396Z M56 193V378M177 204V346M0 301L258 271 M539 351V274L726 240V320L800 352V420H537Z M539 351L726 320 M539 302L726 272M0 120L286 170 M94 421L314 320 M362 421L388 320 M602 421L469 320"/></g>'+
    `<defs><clipPath id="${id}-room"><rect data-shot="mask" y="83" height="338" width="0"/></clipPath></defs>
      <g clip-path="url(#${id}-room)">${photo('hotel-room',0,83,800,338)}</g>`+
    group('split',rect(-1.5,83,3,338,cream)+dot(0,243,29,cream)+text(0,251,'↔',29,ink,500,'middle')+pointer(12,254))+
    text(30,466,'Material study',21,ink)+dot(245,458,14,rust)+dot(289,458,14,'#b89a79')+dot(333,458,14,'#4d3728')+
    serif(text(770,468,'From plan to finish',27,rust,400,'end'));
  return [html,(p,n)=>{
    const x=64+666*ease(p,.07,.57)-222*ease(p,.58,.88);
    n.mask.setAttribute('width',x);
    n.split.setAttribute('transform','translate('+x+' 0)');
  }];
}

function trail(){
  const lime='#cfff69',off='#f6f5e5';
  const route='M67 328C193 244 96 205 234 225S412 141 340 150S291 89 430 119S577 278 642 186S723 111 744 110';
  const html=rect(0,0,800,494,'#142d2b')+
    '<g fill="none" stroke="#709a794d" stroke-width="1.3">'+
    series(22,i=>`<path d="M-10 ${110+i*14}Q100 ${80+i*10} 210 ${103+i*12}T440 ${64+i*13}T655 ${125+i*15}T850 ${100+i*11}"/>`)+
    '</g>'+text(32,55,'Ascent',36,off,700)+text(767,51,'Ridge trail     /     01',20,off,500,'end')+
    path(route,'#91b599',4)+
    `<path data-shot="route" d="${route}" stroke="${lime}" stroke-width="6" stroke-linecap="round" fill="none" pathLength="1" stroke-dasharray="1"/>`+
    dot(67,328,8,off)+dot(744,110,8,off)+group('pin',dot(0,0,24,'#cfff6944')+dot(0,0,11,lime)+dot(0,0,5,'#20332b'))+
    rect(21,361,758,111,'#071d1bf5',15)+text(46,397,'Distance',18,off)+group('km',text(45,449,'',37,lime,600))+
    text(258,397,'Elevation gain',18,off)+group('alt',text(257,449,'',37,lime,600))+
    path('M482 445L518 423L539 430L565 405L603 412L634 396L672 414L699 393L720 398L753 381',lime,3)+
    group('marker',rect(0,378,2,72,off));
  let length;
  return [html,(p,n)=>{
    length??=n.route.getTotalLength();
    const v=ease(p,.05,.83);
    const point=n.route.getPointAtLength(v*length);
    n.pin.setAttribute('transform','translate('+point.x+' '+point.y+')');
    n.route.setAttribute('stroke-dashoffset',1-v);
    n.marker.setAttribute('transform','translate('+(482+271*v)+' 0)');
    n.km.firstChild.textContent=(12.4*v).toFixed(1)+' km';
    n.alt.firstChild.textContent=Math.round(842*v)+' m';
  }];
}

function tables(){
  const red='#a72411',paper='#fff0ce',rose='#edb7a0';
  const html=rect(0,0,800,494,paper)+
    serif(text(32,58,'Lido',51,red,700))+text(763,51,'Dinner service   /   19:30',22,red,500,'end')+
    rect(30,86,453,379,'#f8e1ba',15)+
    rect(50,107,412,55,red,8)+text(255,142,'O P E N    K I T C H E N',17,paper,600,'middle')+
    series(6,i=>{
      const x=122+i%3*134,y=239+Math.floor(i/3)*133;
      return dot(x,y-45,13,rose)+dot(x,y+45,13,rose)+dot(x,y,38,i===2||i===3?rose:paper)+
        text(x,y+8,'0'+(i+1),23,red,500,'middle');
    })+
    group('table',dot(256,372,39,red)+text(256,380,'05',23,paper,600,'middle')+
      path('M205 378C191 299 303 287 310 352S209 451 196 381Q189 317 253 314',red,3))+
    text(513,141,'NEW RESERVATION',18,red,600)+serif(text(510,205,'Table for two',40,red))+
    rect(511,231,247,1,rose)+text(511,269,'19:30    /    2 guests',22,red)+text(511,311,'By the window',22,red)+
    group('booked',rect(510,381,254,62,red,31)+tick(551,411,paper)+text(577,420,'Confirmed',23,paper,600))+
    group('cursor',pointer(0,0));
  return [html,(p,n)=>{
    const v=ease(p,.07,.43);
    n.cursor.setAttribute('transform','translate('+(573-308*v)+' '+(242+138*v)+')');
    n.cursor.setAttribute('opacity',1-ease(p,.45,.57));
    n.table.setAttribute('opacity',ease(p,.36,.49));
    n.booked.setAttribute('opacity',ease(p,.52,.67));
  }];
}
function booking(){
  const white='#fff7e8',deep='#502d31';
  const html=rect(0,0,800,494,white)+photo('hotel',0,0,310,494)+rect(0,0,310,494,'#1b0e2544')+
    serif(text(25,65,'Casa Sol',47,white))+text(27,444,'Pool terrace',26,white)+
    serif(text(345,62,'Choose your stay',38,deep))+text(347,110,'September',21,deep,600)+text(750,110,'←     →',24,deep,500,'end')+
    group('range',rect(420,248,205,42,'#eccbab',21))+
    series(7,i=>text(367+61*i,151,'MTWTFSS'[i],17,deep,600,'middle'))+
    series(28,i=>text(367+61*(i%7),193+42*Math.floor(i/7),i+1,19,deep,500,'middle'))+
    group('from',dot(428,269,22,deep)+text(428,277,'16',20,white,500,'middle'))+
    group('to',dot(611,269,22,deep)+text(611,277,'19',20,white,500,'middle'))+
    rect(348,354,410,1,'#d8c5b1')+
    group('price',text(348,410,'3 nights',18,deep)+serif(text(348,452,'€720',38,deep)))+
    group('confirmed',rect(534,393,223,59,deep,8)+tick(567,423,white)+text(592,431,'Stay booked',22,white))+
    group('cursor',pointer(0,0));
  return [html,(p,n)=>{
    const v=ease(p,.2,.47),b=ease(p,.48,.68);
    n.cursor.setAttribute('transform','translate('+(436+183*v+39*b)+' '+(277+150*b)+')');
    n.cursor.setAttribute('opacity',1-ease(p,.7,.8));
    n.from.setAttribute('opacity',ease(p,.08,.19));
    n.range.firstChild.setAttribute('width',200*v);
    n.to.setAttribute('opacity',ease(p,.43,.53));
    n.price.setAttribute('opacity',ease(p,.45,.58));
    n.confirmed.setAttribute('opacity',ease(p,.61,.75));
  }];
}
function proofing(){
  const white='#fff8ed',blue='#c2c4ff';
  const html=rect(0,0,800,494,'#171719')+text(25,56,'MV∗',37,white,700)+text(768,50,'Private client gallery',21,white,400,'end')+
    ['portfolio','portfolio-2','portfolio-3'].map((name,i)=>{
      const x=25+i*254;
      return group('print'+i,photo(name,x,88,240,270)+text(x,388,'0'+(i+1)+'  /  RAW',17,white)+
        group('check'+i,dot(x+209,120,19,blue)+tick(x+209,120,'#131416')));
    }).join('')+
    group('count',text(25,455,'',24,white))+
    group('send',rect(507,417,266,56,blue,28)+text(640,453,'Selection shared  ↗',20,'#161618',600,'middle'));
  return [html,(p,n)=>{
    let selected=0;
    for(let i=0;i<3;i++){
      const start=.04+i*.12,f=ease(p,start,start+.22),chosen=ease(p,start+.28,start+.38);
      n['print'+i].setAttribute('transform','translate(0 '+(1-f)*120+')');
      n['print'+i].setAttribute('opacity',f);
      n['check'+i].setAttribute('opacity',chosen);
      if(chosen>.5)selected++;
    }
    n.count.firstChild.textContent=selected+' of 3 selected';
    n.send.setAttribute('opacity',ease(p,.7,.86));
  }];
}

export const featureNames=['Booking dashboard','Room visualiser','Route tracking','Table reservations','Sales dashboard','Instant booking','Client proofing'];
let serial=0;
export function featureFilm(canvas,i){
  const id='shot-'+(++serial);
  const [html,paint]=[dashboard,interiors,trail,tables,k=>dashboard(k,true),booking,proofing][i](id);
  const layer=document.createElement('div');
  layer.className='feature-film';
  layer.innerHTML='<svg viewBox="0 0 800 494" aria-hidden="true">'+html+'</svg>';
  canvas.append(layer);
  const nodes=Object.fromEntries([...layer.querySelectorAll('[data-shot]')].map(el=>[el.dataset.shot,el]));
  return {layer,paint:p=>paint(clamp(p),nodes)};
}

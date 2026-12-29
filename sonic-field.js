// The same lattice is a photograph, a vibrating membrane and the process ring.
// The scroll phase is reversible. A tap adds a short, independent wave.
const vertex = `
precision highp float;
attribute vec2 cell;
attribute vec4 seed;
attribute vec3 photo;
uniform vec2 view;
uniform vec2 cells;
uniform float phase;
uniform vec3 tap;
uniform float radius;
uniform float dpr;
varying vec4 light;
varying float feather;
const float PI = 3.14159265;
float bell(float x) { return exp(-x*x); }

void main() {
  float p = phase;
  vec2 uv = (cell + .5) / cells;
  vec2 plane = uv*2. - 1.;
  float x = plane.x;
  float z = plane.y;
  float gain = mix(.72,1.,smoothstep(.45,1.5,view.x/view.y));
  float r = length(vec2(x*clamp(view.x/view.y,.75,2.2),z));
  float side = smoothstep(-1.,1.,x+z*.44);
  float melt = smoothstep(.173,.369,p + .022*plane.x + .014*sin(z*4.3) + .021*(seed.w-.5));
  float travel = sin(melt*PI);
  float resolve = smoothstep(.68,.935,p + .037*(seed.x-.5) + .015*z);
  float flying = sin(resolve*PI);

  // The impulse leaves a depression, a raised travelling rim, and a damped wake.
  float hit = p-.5;
  float wave = r-hit*6.2;
  float impulse = smoothstep(0.,.019,hit)*(1.-smoothstep(.164,.302,hit));
  float trough = -.118*bell(r*4.1)*bell((hit-.048)*17.);
  float wake = bell((wave+.17)*2.6)*cos(wave*16.4);
  float impact = impulse*(trough + .075*wake + .037*bell(wave*8.));
  float tone = sin(4.1*z - p*15. + x*5.6)*.043
             + sin(5.8*z + p*8. - x*4.7)*.036
             + cos(3.8*x*z + z*2.8 + p*10.)*.031;
  tone *= smoothstep(.07,.8,r);
  float lens = 1./(1.-z*.223);
  float lift = tone+impact;
  float highlight = impulse*bell(wave*7.);
  if (tap.z > 0.) {
    float front = length(vec2(x*.655*lens, z*.144*lens)-tap.xy)-tap.z*.87;
    float crest = cos(front*39.)*bell(front*10.)*bell(tap.z*1.95)*smoothstep(0.,.065,tap.z);
    lift += .094*crest;
    highlight += max(crest,0.);
  }
  // Keep the contact patch attached to the bead during compression and
  // recoil. The travelling rim is free to propagate beyond this patch.
  float anchor = -.087*smoothstep(.5,.67,p)/.655;
  float contactDistance = length(vec2((x-anchor)*clamp(view.x/view.y,.75,2.2),z));
  float contact = -.089*sin(PI*smoothstep(.5,.611,p)) + radius/view.y*smoothstep(.515,.81,p);
  float hold = smoothstep(.48,.5,p)*(1.-smoothstep(.59,.636,p));
  lift = mix(lift,contact/gain,bell(contactDistance*4.35)*hold);
  vec2 surface = vec2(x*.655, z*.144-lift)*lens;
  surface.y *= gain;

  // Ballistic spray. Most grains stay in the fabric, the rest lift off
  // once as the first compression reaches them.
  float launch = max(0.,hit*5.7-r*.68);
  float air = max(0.,launch*(1.-launch)*4.);
  float spray = step(seed.y,.108)*air*bell(r*1.42);
  surface += spray*vec2((seed.w-.5)*.53,-(.09+seed.z*.26)*gain);
  surface += (seed.zw-.5)*vec2(.005,.012)*smoothstep(.57,1.,seed.x);
  surface += travel*vec2(.087*cos(z*6.3+x*2.+p*17.),.12*sin(x*5.+p*16.+z*1.25));
  surface += travel*(seed.xz-.5)*(.025+.15*seed.w*seed.w);
  vec2 position = mix(.5*plane,surface,melt)*view;

  // Roll up the sheet into filaments. A complete revolution is a single
  // closed contour when the next scene takes over.
  if (resolve>0.) {
    position.x *= mix(1.,min(1.,.45*view.y/view.x),smoothstep(0.,.21,resolve));
    float spin = resolve*(3.6+1.14*r) + flying*(1.32*z+.13*seed.z);
    float angle = atan(position.y,position.x+.00001) + spin;
    float orbit = mix(length(position),radius,resolve);
    orbit += radius*flying*(.24*sin(7.*z+resolve*4.)+.22*sin(x*3.-z*1.5)+.05*(seed.x-.5));
    position = orbit*vec2(cos(angle),sin(angle));
  }
  gl_Position = vec4(position.x*2./view.x,-position.y*2./view.y,0.,1.);

  float fibre = 1.-step(.5,mod(cell.y,10.));
  float pearl = pow(seed.y,12.);
  float edge = 1.-smoothstep(.68,1.,abs(z));
  vec3 blue = vec3(.36,.33,1.);
  vec3 ice = vec3(.66,.97,1.);
  vec3 ink = mix(blue,vec3(.22,.98,.78),side);
  ink = mix(ink,ice,clamp(.28+lift*2.+.5*spray+highlight*.65+.13*fibre,0.,1.));
  float shine = (.28 + .47*pearl + .42*fibre + .27*highlight + .12*sin(lift*18.))*edge;
  shine += .53*spray;
  shine *= .64+.55*lens;
  shine = mix(shine,.21+.14*seed.x,smoothstep(.5,.94,resolve));
  shine *= 1.-.93*smoothstep(.935,1.,resolve);
  shine *= 1.-smoothstep(.304,.37,abs(position.y/view.y))*smoothstep(.28,.4,p)*(1.-smoothstep(.8,.98,resolve));
  float pitch = view.x/cells.x;
  float diameter = (1.57 + .98*pearl + .75*fibre + .53*highlight + .85*spray)*lens;
  diameter *= clamp(pitch/3.,.73,1.45);
  gl_PointSize = max(1.,dpr*mix(pitch*mix(1.5,.89,smoothstep(.005,.145,p)),diameter,melt));
  feather = mix(.69,.08,melt);
  light = vec4(mix(photo,ink,melt),mix(1.,shine,melt));
}
`;

const fragment = `
precision mediump float;
uniform vec2 dotAspect;
varying vec4 light;
varying float feather;
void main() {
  vec2 d = (gl_PointCoord*2.-1.)*dotAspect;
  float opacity = 1.-smoothstep(feather,1.,dot(d,d));
  gl_FragColor = vec4(light.rgb,light.a*opacity);
}
`;

function sample(image,w,h,cols,rows) {
  const buffer = document.createElement('canvas');
  buffer.width = cols;
  buffer.height = rows;
  const ctx = buffer.getContext('2d',{willReadFrequently:true});
  if (image.naturalWidth) {
    const cover = Math.max(w/image.naturalWidth,h/image.naturalHeight);
    const x = w/cover, y = h/cover;
    ctx.drawImage(image,(image.naturalWidth-x)/2,(image.naturalHeight-y)/2,x,y,0,0,cols,rows);
  } else {
    ctx.fillStyle = '#ffcb25';
    ctx.fillRect(0,0,cols,rows);
  }
  return ctx.getImageData(0,0,cols,rows).data;
}

function createGPU(gl) {
  const program = gl.createProgram();
  for (const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader,src);
    gl.compileShader(shader);
    gl.attachShader(program,shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  gl.useProgram(program);
  const uniforms = {};
  for (const name of ['view','cells','phase','radius','dpr','dotAspect','tap'])
    uniforms[name] = gl.getUniformLocation(program,name);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  // Interleave two uint16 coordinates with four random seeds and sampled RGB.
  for (const [name,size,type,offset] of [
    ['cell',2,gl.UNSIGNED_SHORT,0],['seed',4,gl.UNSIGNED_BYTE,4],['photo',3,gl.UNSIGNED_BYTE,8]
  ]) {
    const loc = gl.getAttribLocation(program,name);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc,size,type,offset!==0,12,offset);
  }
  gl.clearColor(.0196,.0235,.0353,1);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA,gl.ONE);
  let count;
  return {
    prepare(w,h,dpr,image) {
      const step = Math.max(2.15,w/550,Math.sqrt(w*h/145000));
      const cols = Math.ceil(w/step), rows = Math.ceil(h/step);
      count = cols*rows;
      const photo = sample(image,w,h,cols,rows);
      const bytes = new Uint32Array(count*3);
      const colors = new Uint32Array(photo.buffer);
      let seed = 31317;
      for (let i=0;i<count;i++) {
        bytes[3*i] = ((i/cols|0)<<16) | (i%cols);
        seed = (Math.imul(1664525,seed) + 1013904223)>>>0;
        bytes[3*i+1] = seed;
        bytes[3*i+2] = colors[i];
      }
      gl.bufferData(gl.ARRAY_BUFFER,bytes,gl.STATIC_DRAW);
      gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight);
      gl.uniform2f(uniforms.view,w,h);
      gl.uniform2f(uniforms.cells,cols,rows);
      // Keep point sprites round if the viewport changes aspect ratio.
      const dx = gl.drawingBufferWidth/w, dy = gl.drawingBufferHeight/h;
      const scale = Math.max(dx,dy);
      gl.uniform1f(uniforms.dpr,scale);
      gl.uniform2f(uniforms.dotAspect,scale/dx,scale/dy);
    },
    draw(p,radius,tap) {
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(uniforms.phase,p);
      gl.uniform3f(uniforms.tap,tap?.x||0,tap?.y||0,tap?.age||0);
      gl.uniform1f(uniforms.radius,radius);
      gl.drawArrays(gl.POINTS,0,count);
    },
    destroy() {
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    }
  };
}

function smooth(lo,hi,n) {
  const t = Math.min(1,Math.max(0,(n-lo)/(hi-lo)));
  return t*t*(3-2*t);
}

// On hardware without WebGL, rasterise a smaller version of the same
// surface into a single persistent pixel buffer. No per-point DOM or paths.
function createCPU(ctx) {
  let cols,rows,frame,clear,data,photo,density,grid,film;
  return {
    cpu: true,
    prepare(width,height,dpr,image) {
      density = dpr;
      const step = Math.max(3.4,Math.sqrt(width*height/12000));
      cols = Math.ceil(width/step);
      rows = Math.ceil(height/step);
      photo = sample(image,width,height,cols,rows);
      frame = ctx.createImageData(ctx.canvas.width,ctx.canvas.height);
      data = frame.data;
      clear = new Uint32Array(data.buffer);
      const {width:w,height:h} = frame;
      grid = new Float32Array(cols*rows*11);
      film = new Uint32Array(clear.length);
      film.fill(0xff090605);
      const stretch = Math.min(2.2,Math.max(.75,w/h));
      const size = Math.round(.85*w/cols);
      let seed = 31317;
      for (let j=0;j<rows;j++) {
        const z = (j+.5)/rows*2-1;
        for (let i=0;i<cols;i++) {
          const k = j*cols+i, pix = 4*k;
          const x = (i+.5)/cols*2-1;
          const r = Math.sqrt(x*x*stretch*stretch+z*z);
          const a = 4.1*z+x*5.6, b = 5.8*z-x*4.7, c = 3.8*x*z+z*2.8;
          seed = (Math.imul(1664525,seed)+1013904223)>>>0;
          grid.set([x,r,smooth(.07,.8,r),(seed&255)/255,(seed>>>24)/255,
            .043*Math.sin(a),.043*Math.cos(a),.036*Math.sin(b),.036*Math.cos(b),
            .031*Math.cos(c),.031*Math.sin(c)],k*11);
          const tx = ((i+.5)*w/cols-size/2)|0, ty = ((j+.5)*h/rows-size/2)|0;
          const pixel = 0xff000000|(photo[pix+2]<<16)|(photo[pix+1]<<8)|photo[pix];
          for(let dy=0;dy<size;dy++) {
            const ix = (ty+dy)*w+tx;
            film.fill(pixel,ix,ix+size);
          }
        }
      }
    },
    draw(p,radius,tap) {
      const {width:w,height:h} = frame;
      if (p<.126) {
        clear.set(film);
        ctx.putImageData(frame,0,0);
        return;
      }
      clear.fill(0xff090605);
      const hit = p-.5;
      const impulse = smooth(0,.019,hit)*(1-smooth(.164,.302,hit));
      const gain = .72+.28*smooth(.45,1.5,w/h);
      const ring = radius*density;
      const anchor = -.087*smooth(.5,.67,p)/.655;
      const hold = smooth(.48,.5,p)*(1-smooth(.59,.636,p));
      const contact = (-.089*Math.sin(Math.PI*smooth(.5,.611,p))+ring/h*smooth(.515,.81,p))/gain;
      const stretch = Math.min(2.2,Math.max(.75,w/h));
      const pitch = Math.round(.85*w/cols);
      const az = Math.sin(p*15), ac = Math.cos(p*15);
      const bz = Math.sin(p*8), bc = Math.cos(p*8);
      const cz = Math.sin(p*10), cc = Math.cos(p*10);
      const tapStrength = tap ? .094*Math.exp(-3.8025*tap.age*tap.age)*smooth(0,.065,tap.age) : 0;
      for (let j=0;j<rows;j++) {
        const z = (j+.5)/rows*2-1;
        const lens = 1/(1-z*.223);
        const edge = 1-smooth(.68,1,Math.abs(z));
        const delay = p+.014*Math.sin(z*4.3);
        for (let i=0;i<cols;i++) {
          const at = (j*cols+i)*11, pix = 4*(j*cols+i);
          const x = grid[at], r = grid[at+1], u = grid[at+3], v = grid[at+4];
          const fold = smooth(.173,.369,delay+.022*x+.021*(v-.5));
          const wave = r-hit*6.2;
          let lift = (ac*grid[at+5]-az*grid[at+6]+bc*grid[at+7]+bz*grid[at+8]+
            cc*grid[at+9]-cz*grid[at+10])*grid[at+2];
          if (impulse) lift += impulse*(-.118*Math.exp(-16.8*r*r-289*(hit-.048)**2)
            +.075*Math.cos(wave*16.4)*Math.exp(-6.76*(wave+.17)**2)+.037*Math.exp(-64*wave*wave));
          if (tapStrength) {
            const front = Math.sqrt((x*.655*lens-tap.x)**2+(z*.144*lens-tap.y)**2)-tap.age*.87;
            lift += tapStrength*Math.cos(front*39)*Math.exp(-100*front*front);
          }
          if (hold) {
            const delta = (x-anchor)*stretch;
            lift += (contact-lift)*hold*Math.exp(-18.92*(delta*delta+z*z));
          }
          const launch = Math.max(0,hit*5.7-r*.68);
          const spray = hit>0 && u<.11?Math.max(0,launch*(1-launch)*4)*Math.exp(-2*r*r):0;
          const air = 4*fold*(1-fold);
          let sx = (x*(.5+(.655*lens-.5)*fold)+spray*(v-.5)*.53+air*(u-.5)*.24)*w;
          let sy = ((z*.144-lift)*lens*gain*fold+z*(1-fold)*.5-spray*(.09+v*.26)*gain+air*(v-.5)*.24)*h;
          const orbit = smooth(.68,.935,p+.037*(u-.5)+.015*z);
          if (orbit>0) {
            sx *= 1+(Math.min(1,.45*h/w)-1)*smooth(0,.21,orbit);
            const arc = Math.sin(Math.PI*orbit);
            const angle = Math.atan2(sy,sx+.00001)+orbit*(3.6+1.14*r)+arc*(1.32*z+.13*v);
            const radial = (1-orbit)*Math.sqrt(sx*sx+sy*sy)+ring*orbit+
              ring*arc*(.24*Math.sin(7*z+orbit*4)+.22*Math.sin(x*3-z*1.5)+.05*(u-.5));
            sx = Math.cos(angle)*radial;
            sy = Math.sin(angle)*radial;
          }
          const dim = fold<.68 ? Math.max(2,Math.round(pitch-(pitch-2)*smooth(0,.68,fold))) : 2;
          const tx = (sx+w/2-dim/2)|0, ty = (sy+h/2-dim/2)|0;
          if (tx<0 || tx>w-dim || ty<0 || ty>h-dim) continue;
          const fade = 1-smooth(.305,.36,Math.abs(sy)/h)*smooth(.28,.4,p)*(1-smooth(.8,.98,orbit));
          const strength = ((.33+.48*v+(j%7===0?.5:0))*edge+.75*spray)*fold*(1-.92*orbit**9)*fade;
          const red = photo[pix]*(1-fold)+strength*106;
          const green = photo[pix+1]*(1-fold)+strength*(187+82*x);
          const blue = photo[pix+2]*(1-fold)+strength*(243-24*x);
          if (dim>2) {
            const pixel = 0xff000000|(Math.min(255,blue)<<16)|(Math.min(255,green)<<8)|Math.min(255,red);
            for (let dy=0;dy<dim;dy++) {
              const ix = (ty+dy)*w+tx;
              clear.fill(pixel,ix,ix+dim);
            }
            continue;
          }
          for (let k=0;k<2;k++) {
            const index = 4*((ty+k)*w+tx);
            data[index] += red;
            data[index+1] += green;
            data[index+2] += blue;
            data[index+4] += red;
            data[index+5] += green;
            data[index+6] += blue;
          }
        }
      }
      ctx.putImageData(frame,0,0);
    },
    destroy() { film = grid = photo = frame = clear = data = null; }
  };
}

// A WebKit compositor can drop a GL layer when a live canvas reallocates.
// Keep its backing store stable across both resizes and motion toggles.
// The projection and the photo are still resampled at each new viewport.
const sized = new WeakSet();
export function mountSonicField(canvas,image) {
  let renderer, dpr, w, h, request, ready, done = false;
  function restore() {
    renderer = undefined;
    if (request) draw(...request);
  }
  function loaded() {
    if (request && !ready) draw(...request);
  }
  function lost(event) { event.preventDefault(); }
  function draw(p,width,height,radius,tap) {
    if (done || width<=0 || height<=0) return;
    request = [p,width,height,radius];
    if (!renderer) {
      // WebKit can otherwise composite the previous frame on a single seek.
      // This canvas has no animation loop to repaint after a scroll stops.
      const gl = canvas.getContext('webgl',{
        alpha:false,antialias:false,depth:false,preserveDrawingBuffer:true
      });
      if (gl) renderer = createGPU(gl);
      else {
        const ctx = canvas.getContext('2d',{alpha:false});
        if (ctx) renderer = createCPU(ctx);
      }
      if (!renderer) return;
      ready = undefined;
    }
    const density = Math.min(renderer.cpu?1.35:2,devicePixelRatio||1,
      Math.sqrt((renderer.cpu?630000:3500000)/(width*height)));
    if (w!==width || h!==height || density!==dpr || ready!==!!image.naturalWidth) {
      w = width;
      h = height;
      dpr = density;
      ready = !!image.naturalWidth;
      if (renderer.cpu || !sized.has(canvas)) {
        const scale = renderer.cpu ? dpr : Math.max(dpr,Math.min(2,Math.sqrt(1024000/(w*h))));
        canvas.width = Math.round(w*scale);
        canvas.height = Math.round(h*scale);
        sized.add(canvas);
      }
      renderer.prepare(w,h,dpr,image);
    }
    renderer.draw(p,radius,tap);
  }
  image.addEventListener('load',loaded);
  canvas.addEventListener('webglcontextlost',lost);
  canvas.addEventListener('webglcontextrestored',restore);
  function destroy() {
    done = true;
    renderer?.destroy();
    image.removeEventListener('load',loaded);
    canvas.removeEventListener('webglcontextlost',lost);
    canvas.removeEventListener('webglcontextrestored',restore);
  }
  return {draw,destroy};
}


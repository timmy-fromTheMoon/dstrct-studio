const mix = (from, to, phase) => from + (to - from) * phase;

export function appendThreadCurve(points, a, b, end, amount = 1) {
  if (amount <= 0) return;
  const start = points.at(-1);
  const pixels = Math.hypot(a[0] - start[0], a[1] - start[1]) +
    Math.hypot(b[0] - a[0], b[1] - a[1]) + Math.hypot(end[0] - b[0], end[1] - b[1]);
  const steps = Math.max(2, Math.ceil(pixels * amount / 6));
  for (let index = 1; index <= steps; index++) {
    const t = amount * index / steps;
    const s = 1 - t;
    points.push([
      s ** 3 * start[0] + 3 * s ** 2 * t * a[0] + 3 * s * t ** 2 * b[0] + t ** 3 * end[0],
      s ** 3 * start[1] + 3 * s ** 2 * t * a[1] + 3 * s * t ** 2 * b[1] + t ** 3 * end[1],
    ]);
  }
}

// Track distance once per path. Both ends of the thread can then travel
// independently without changing the curve or restarting at a Bézier join.
export function measureThread(points) {
  const lengths = new Float64Array(points.length);
  for(let i=1;i<points.length;i++){
    lengths[i]=lengths[i-1]+Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]);
  }
  return {points,lengths,total:lengths.at(-1)};
}

function locate(values, distance){
  let lo=0,hi=values.length-1;
  while(lo+1<hi){
    const mid=(lo+hi)>>1;
    if(values[mid]<=distance)lo=mid;
    else hi=mid;
  }
  const ratio=(distance-values[lo])/(values[hi]-values[lo]||1);
  return {lo,hi,ratio};
}

export function cutThread({points,lengths,total},from,to,scroll=0){
  const a=locate(lengths,from*total),b=locate(lengths,to*total);
  const point=({lo,hi,ratio})=>[mix(points[lo][0],points[hi][0],ratio),
    mix(points[lo][1],points[hi][1],ratio)-scroll];
  const part=[point(a)];
  for(let i=a.hi;i<=b.lo;i++)part.push([points[i][0],points[i][1]-scroll]);
  part.push(point(b));
  return part;
}

// A small fan of filaments opens on the long throws and folds back into
// the core at both ends. Phase comes from scroll, including when rewinding.
export function refractThread(context,points,ink,width,phase,amount) {
  if(amount<.01||points.length<18)return;
  const {lengths,total}=measureThread(points);
  const spread=Math.min(width*5.8,total*.098)*amount;
  if(spread<1)return;
  const count=points.length;
  const envelope=new Float32Array(count);
  for(let i=1;i<count-1;i++){
    const u=lengths[i]/total;
    envelope[i]=Math.sin(Math.PI*u)**2*spread;
  }
  context.save();
  context.strokeStyle=ink;
  context.lineWidth=Math.min(1.65,Math.max(.96,width*.089));
  for(let j=1;j<=7;j++){
    const q=j/7;
    const angle=phase+q*.34;
    const dx=Math.cos(angle)*q,dy=Math.sin(angle)*q;
    context.globalAlpha=(.87-q*.49)*amount;
    context.beginPath();
    context.moveTo(...points[0]);
    for(let i=1;i<count;i++){
      context.lineTo(points[i][0]+dx*envelope[i],points[i][1]+dy*envelope[i]);
    }
    context.stroke();
  }
  context.restore();
}

// A vertical clock alone races through horizontal sections. A distance
// clock alone can leave the visible page. Blend the two before inversion.
export function pageThread(points) {
  const path=measureThread(points);
  const start=points[0][1],height=points.at(-1)[1]-start;
  const clock=path.lengths.map((s,i)=>mix((points[i][1]-start)/height,s/path.total,.61));
  path.atHeight=y=>{
    const i=indexAtY(points,y);
    return i ? path.lengths[i-1]/path.total : 0;
  };
  path.progress=value=>{
    const {lo,hi,ratio}=locate(clock,Math.max(0,Math.min(1,value)));
    return mix(path.lengths[lo],path.lengths[hi],ratio)/path.total;
  };
  return path;
}

export function appendThreadLine(points, end) {
  const [x, y] = points.at(-1);
  const steps = Math.max(1, Math.ceil(Math.hypot(end[0] - x, end[1] - y) / 10));
  for (let index = 1; index <= steps; index++) {
    points.push([mix(x, end[0], index / steps), mix(y, end[1], index / steps)]);
  }
}

// Match the tangents at each waypoint while keeping both coordinates between adjacent waypoints.
export function sampleThreadRoute(waypoints) {
  const segments = waypoints.slice(1).map(([x, y], index) => {
    const [previousX, previousY] = waypoints[index];
    return (x - previousX) / (y - previousY);
  });
  const tangents = waypoints.map((_, index) => {
    const before = segments[index - 1];
    const after = segments[index];
    return before * after > 0 ? 2 * before * after / (before + after) : 0;
  });
  const points = [waypoints[0]];
  for (let index = 1; index < waypoints.length; index++) {
    const [x, y] = waypoints[index - 1];
    const [nextX, nextY] = waypoints[index];
    const height = (nextY - y) / 3;
    appendThreadCurve(points, [x + tangents[index - 1] * height, y + height],
      [nextX - tangents[index] * height, nextY - height], waypoints[index]);
  }
  return points;
}

function indexAtY(points, y) {
  let low = 0;
  let high = points.length - 1;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (points[middle][1] < y) low = middle + 1;
    else high = middle;
  }
  return low;
}

export function threadXAt(points, y, index = indexAtY(points, y)) {
  if (index === 0 || y >= points.at(-1)[1]) return points[index][0];
  const [x, top] = points[index - 1];
  const [nextX, bottom] = points[index];
  return mix(x, nextX, (y - top) / (bottom - top));
}

export function visibleThread(points, top, bottom, scroll) {
  if (points.length < 2) return [];
  const start = Math.max(top, points[0][1]);
  const end = Math.min(bottom, points.at(-1)[1]);
  if (start >= end) return [];

  const index = indexAtY(points, start);
  const visible = [[threadXAt(points, start, index), start - scroll]];
  for (let next = index; next < points.length && points[next][1] < end; next++) {
    if (points[next][1] > start) visible.push([points[next][0], points[next][1] - scroll]);
  }
  visible.push([threadXAt(points, end), end - scroll]);
  return visible;
}

// Fast pointer moves can cross the ink between events, so intersect the entire mouse stroke.
export function threadIntersection(points, from, to) {
  const rx = to[0] - from[0];
  const ry = to[1] - from[1];
  if (Math.hypot(rx, ry) < 2) return null;
  for (let index = 1; index < points.length; index++) {
    const [x, y] = points[index - 1];
    const sx = points[index][0] - x;
    const sy = points[index][1] - y;
    const determinant = rx * sy - ry * sx;
    if (Math.abs(determinant) < .01) continue;
    const dx = x - from[0];
    const dy = y - from[1];
    const mouse = (dx * sy - dy * sx) / determinant;
    const line = (dx * ry - dy * rx) / determinant;
    if (mouse >= 0 && mouse <= 1 && line >= 0 && line <= 1) return [x + sx * line, y + sy * line];
  }
  return null;
}

function wavePoint(points, index, pulse, age, scroll) {
  const [x, y] = points[index];
  if (!pulse || index === 0 || index === points.length - 1) return [x, y];
  const distance = Math.hypot(x - pulse.x, y + scroll - pulse.y, 26);
  if (distance > 240) return [x, y];
  const before = points[index - 1];
  const after = points[index + 1];
  const dx = after[0] - before[0];
  const dy = after[1] - before[1];
  const tangent = Math.max(1, Math.hypot(dx, dy));
  // Keep pointer feedback as a soft acknowledgement instead of a second
  // animation system. The route should stay readable while the cursor is
  // moving through the page.
  const displacement = Math.sin(distance * .048 - age * 16) * 3.5 * Math.exp(-distance*distance/8100 - age * 5);
  return [x - dy / tangent * displacement, y + dx / tangent * displacement];
}

export function paintThread(context, points, { width, height, scroll, pulse, age, tip, alpha = 1, thickness, gradient, light }) {
  if (points.length < 2) return;
  const ink = context.createLinearGradient(0, -height * .08, width, height * .93);
  ink.addColorStop(0, '#9debd4');
  ink.addColorStop(.42, '#a0b7f1');
  ink.addColorStop(.72, '#8784d5');
  ink.addColorStop(1, '#acfae5');
  const weight = thickness || (width <= 650 ? 1.25 : 1.5);
  context.beginPath();
  context.moveTo(...points[0]);
  for (let index = 1; index < points.length; index++) {
    context.lineTo(...wavePoint(points, index, pulse, age, scroll));
  }
  context.strokeStyle = gradient || ink;
  context.globalAlpha = alpha;
  context.lineWidth = weight;
  context.stroke();
  // A travelling reflection rides inside the ink. Reuse the original path
  // so the two drawing planes agree exactly at a type crossing.
  if(light){
    const [x,y]=light;
    const radius=Math.max(weight*6,Math.min(width,height)*.17);
    const gleam=context.createRadialGradient(x,y,0,x,y,radius);
    gleam.addColorStop(0,'rgba(232,255,255,.86)');
    gleam.addColorStop(.28,'rgba(191,255,248,.44)');
    gleam.addColorStop(.68,'rgba(143,235,255,.15)');
    gleam.addColorStop(1,'rgba(143,235,255,0)');
    context.strokeStyle=gleam;
    context.stroke();
    context.lineWidth=weight*.16;
    context.globalAlpha=alpha*.58;
    context.stroke();
  }
  context.globalAlpha = 1;
  if (tip > 0) {
    context.globalAlpha = tip;
    context.fillStyle = '#b7fae3';
    context.beginPath();
    context.arc(...points.at(-1), weight * 1.15, 0, Math.PI * 2);
    context.fill();
    context.globalAlpha = 1;
  }
  if (pulse) {
    const y = pulse.y - scroll;
    context.globalAlpha = Math.max(0, (.38 - age) * .8);
    context.lineWidth = 1;
    context.strokeStyle = '#c9ffe8';
    context.beginPath();
    context.arc(pulse.x, y, weight*.51 + age * 45, 0, Math.PI * 2);
    context.stroke();
    context.globalAlpha = 1;
  }
}

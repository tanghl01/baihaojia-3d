export function footprint(item) {
  const turn = Math.abs(item.angle % 180) === 90;
  return {w: turn ? item.d : item.w, d: turn ? item.w : item.d};
}

function overlaps(a, b) {
  const first = footprint(a);
  const second = footprint(b);
  return Math.abs(a.x - b.x) < (first.w + second.w) / 2 - 0.001
    && Math.abs(a.z - b.z) < (first.d + second.d) / 2 - 0.001;
}

export function surfaces(item) {
  const result = [{key:'top', label:'顶部', height:item.h, inset:0}];
  if (item.kind === 'kallax') {
    const thickness=3.3;
    const gap=(item.h-thickness)/4;
    const width=item.w/2-1.5*thickness;
    for (let row=0;row<4;row++) for (const [side,sign] of [['左',-1],['右',1]]) {
      result.push({key:'cell-'+row+'-'+sign,label:'第 '+(row+1)+' 层'+side+'格',
        height:thickness+row*gap, headroom:gap-thickness, inset:0,
        width, offsetX:sign*(item.w-thickness)/4});
    }
  }
  if (['shoe','narrow'].includes(item.kind)) {
    const first = item.kind === 'shoe' ? 5.7 : 1.7;
    const gap = (item.h - first) / 2;
    result.unshift(
      {key:'lower', label:'下层', height:first, inset:1.7, headroom:gap-1.7},
      {key:'middle', label:'中层', height:first+gap, inset:1.7, headroom:gap-1.7}
    );
  }
  return result;
}

export function supportArea(item, surface) {
  const {w,d}=footprint({...item,w:surface.width??item.w});
  const angle=item.angle*Math.PI/180,offset=surface.offsetX??0;
  return {x:item.x+Math.cos(angle)*offset,z:item.z+Math.sin(angle)*offset,
    w:w-2*surface.inset,d:d-2*surface.inset};
}

export function elevation(item, items) {
  let height = 0;
  const visited = new Set();
  while (item?.supportId && !visited.has(item.id)) {
    visited.add(item.id);
    const parent = items.find(i=>i.id===item.supportId);
    height += parent ? surfaces(parent).find(s=>s.key===item.surface)?.height ?? parent.h : 0;
    item = parent;
  }
  return height + (item?.y || 0);
}

export function descendants(id, items) {
  const ids = new Set([id]);
  for (let size = 0; size !== ids.size;) {
    size = ids.size;
    for (const i of items) if (ids.has(i.supportId)) ids.add(i.id);
  }
  ids.delete(id);
  return ids;
}

export function transformItem(items, id, changes) {
  const item = items.find(i=>i.id===id);
  if (!item) return items;
  const next = {...item,...changes};
  const children = descendants(id,items);
  const turn = (next.angle-item.angle)*Math.PI/180;
  const cos = Math.cos(turn), sin = Math.sin(turn);
  const round = n=>Math.round(n*100)/100;
  return items.map(i=>{
    if (i.id===id) return next;
    if (!children.has(i.id)) return i;
    const x = i.x-item.x, z = i.z-item.z;
    return {...i,x:round(next.x+x*cos-z*sin),z:round(next.z+x*sin+z*cos),
      angle:(i.angle+next.angle-item.angle+360)%360};
  });
}

export function clearance(room) {
  return {x:room.doorX + room.doorW / 2, z:room.d - room.doorW / 2,
    w:room.doorW, d:room.doorW, angle:0};
}

export function check(item, room, items) {
  const {w,d} = footprint(item);
  const bottom = elevation(item,items);
  const top = bottom+item.h;
  const problems = [];
  if (item.x - w / 2 < 0 || item.x + w / 2 > room.w
    || item.z - d / 2 < 0 || item.z + d / 2 > room.d) problems.push("超出房间边界");
  if (bottom < 0 || top > room.h) problems.push("超过房间高度");
  if (bottom < Math.min(room.h,205) && overlaps(item,clearance(room))) problems.push("占用门前预留区");
  const parent = items.find(i=>i.id===item.supportId);
  const surface = parent && surfaces(parent).find(s=>s.key===item.surface);
  if (surface) {
    const base = supportArea(parent,surface);
    if (Math.abs(item.x-base.x)+w/2 > base.w/2+.001 ||
        Math.abs(item.z-base.z)+d/2 > base.d/2+.001) problems.push("超出承托面");
    if (surface.headroom !== undefined && item.h > surface.headroom+.001) problems.push("超过隔层净高");
  }
  for (const other of items) {
    if (other.id === item.id || (surface?.headroom !== undefined && other.id === parent.id)) continue;
    const otherSurface = surfaces(item).find(s=>s.key===other.surface);
    if (other.supportId===item.id && otherSurface?.headroom !== undefined) continue;
    const otherBottom = elevation(other,items);
    if (bottom < otherBottom+other.h-.001 && otherBottom < top-.001 && overlaps(item,other)) {
      problems.push("与" + other.name + "重叠");
    }
  }
  return problems;
}

export function suggestedPosition(item, room, items, target = {x:item.x,z:item.z}) {
  if (!check(item,room,items).length) return item;
  let best = null;
  let score = Infinity;
  for (const angle of [item.angle,(item.angle + 90) % 360]) {
    const {w,d} = footprint({...item,angle});
    for (let x=w/2+2;x<=room.w-w/2;x+=5) {
      for (let z=d/2+2;z<=room.d-d/2;z+=5) {
        const next = {...item, x, z, angle};
        const distance = Math.hypot(x-target.x,z-target.z) + (angle===item.angle ? 0 : 12);
        if (distance < score && !check(next,room,items).length) {
          best = next;
          score = distance;
        }
      }
    }
  }
  return best;
}

export const addedCost = items => items.reduce((sum,item)=>sum+(item.owned?0:item.cents),0);

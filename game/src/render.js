import { FIELD, HUD, FONT, PALETTE as P, TOTAL_LAPS } from "./config.js";
import { CARS } from "./cars.js";
import { TRACKS, nearestSample, trackPoint } from "./tracks.js";
import { createRandom } from "./random.js";

// World artwork is baked once for the selected circuit. Cars, marks, signals,
// timing and telemetry always come from the supplied race, never a shot preset.
const W = HUD.roadWidth, TOP = 76, H = 586, INK = "#202029", RULE = "#514951";
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const digits = Array.from({ length: 1000 }, (_, i) => String(i));
const pairs = digits.slice(0, 100).map(v => v.padStart(2, "0"));
const places = ["", "P1/4", "P2/4", "P3/4", "P4/4"];
const laps = Array.from({ length: TOTAL_LAPS + 1 }, (_, i) => `LAP ${i}/${TOTAL_LAPS}`);
const face = (size, weight = 600, family = FONT.ui) => `${weight} ${size}px ${family}`;
const MICRO = face(12, 700, FONT.digits), LABEL = face(15), BODY = face(18), HEAD = face(32, 700, FONT.display);
const COMPACT_HEAD = face(27, 700, FONT.display);
const SPEED = face(64, 700, FONT.digits), CLOCK = face(20, 600, FONT.digits);
const COURSE = ["01   /   COAST SERIES", "02   /   DOCK SERIES", "03   /   MESA SERIES"];
const NOTES = ["Balanced grip · clean exits", "Big power · brake early", "Light chassis · late apexes"];

function rect(g, x, y, w, h, color) { g.fillStyle = color; g.fillRect(x, y, w, h); }
function dot(g, x, y, r, color) {
  g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
}
function label(g, str, x, y, font = LABEL, color = P.text, align = "left") {
  g.font = font; g.fillStyle = color; g.textAlign = align; g.fillText(str, x, y);
}
function poly(g, color, ...points) {
  g.fillStyle = color; g.beginPath(); g.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) g.lineTo(points[i], points[i + 1]);
  g.closePath(); g.fill();
}
function band(g, path, width, color) { g.lineWidth = width; g.strokeStyle = color; g.stroke(path); }
function circuitPath(track, offset = 0) {
  const path = new Path2D();
  for (let i = 0; i < track.samples.length; i++) {
    const p = track.samples[i], x = p.x - Math.sin(p.angle)*offset, y = p.y + Math.cos(p.angle)*offset;
    if (i) path.lineTo(x, y); else path.moveTo(x, y);
  }
  path.closePath(); return path;
}

// Contoured water or sandstone formations: offset concentric terraces make the
// landscape legible both from the grid overview and at full driving scale.
function formation(g, x, y, rx, ry, type, random) {
  const colors = type === "mesa" ? ["#82513c", "#ba7352", "#94573f", "#d99764", "#bd8057"] :
    type === "coast" ? ["#d1af78", "#f2d5a1", "#85b3a0", "#569798", "#377f86"] :
    ["#486d70", "#87938b", "#273e50", "#294b59", "#284956"];
  const radii = Array.from({ length: 36 }, (_, i) => 1 + 0.08*Math.sin(i*0.55) + 0.06*random());
  for (let k = 0; k < colors.length; k++) {
    g.fillStyle = colors[k]; g.beginPath();
    for (let i = 0; i < radii.length; i++) {
      const a = TAU*i/radii.length, r = radii[i] * (1 - 0.07*k);
      const px = x + rx*r*Math.cos(a), py = y + ry*r*Math.sin(a) - k*2;
      if (i) g.lineTo(px, py); else g.moveTo(px, py);
    }
    g.closePath(); g.fill();
  }
  for (let i = 0; i < 38; i++) {
    const a = random()*TAU, r = Math.sqrt(random())*0.62;
    rect(g, x+rx*r*Math.cos(a), y+ry*r*Math.sin(a), 6+random()*24, 2, "#fff1c42c");
  }
}

function prop(g, type, variant) {
  if (variant < 0.30) {
    poly(g,"#362d3244",-12,8,-3,-9,14,-7,22,5,7,14);
    poly(g,"#796152",-15,4,-8,-9,7,-12,15,-2,8,8,-6,10);
    poly(g,"#c8a988",-15,4,-8,-9,7,-12,2,-1);
  } else if (type === "coast") {
    poly(g,"#42372d4f",-3,3,34,20,42,18,8,-3);
    for (let i = 0; i < 7; i++) {
      g.rotate(TAU/7); poly(g, i%2 ? "#405843" : "#577554",-2,1,6,-6,18,-7,32,-1,18,-2,9,6);
      poly(g,"#88905a",0,0,17,-5,27,-2,13,-2);
    }
    dot(g,0,0,3,"#b49c5b");
  } else if (type === "mesa") {
    poly(g,"#61433555",-5,4,30,15,35,9,3,-4);
    rect(g,-4,-17,9,36,"#416956"); rect(g,-14,-9,5,15,"#496e57"); rect(g,-12,2,10,5,"#496e57");
    rect(g,4,-1,11,5,"#305a4a"); rect(g,11,-14,5,17,"#305a4a"); rect(g,-2,-15,2,29,"#9caf76");
  } else if (variant < 0.82) {
    rect(g,-24,-9,55,25,"#17293666"); rect(g,-27,-13,54,24,variant < 0.55 ? "#b36d57" : "#618a86");
    for (let x=-24;x<26;x+=6) rect(g,x,-11,2,20,"#f4d8ba50");
    rect(g,-27,-14,54,2,"#d6bda1");
  } else {
    rect(g,-13,-13,28,28,"#233943"); rect(g,-17,-11,33,6,"#d1a35b");
    rect(g,-6,-7,48,9,"#644d3d"); rect(g,-6,-10,49,4,"#efc574");
    rect(g,38,-8,3,19,"#c8c1ad"); dot(g,39,13,4,INK);
  }
}

const GATE_FONT = face(12, 800, FONT.digits);
const BASINS = [[180,210,540,230],[1040,780,290,134],[1620,1350,430,185]];
function bake(canvas, track) {
  const b = track.bounds, x0 = Math.floor(b.minX)-480, y0 = Math.floor(b.minY)-480;
  const sheet = canvas.ownerDocument.createElement("canvas");
  sheet.width = Math.ceil(b.maxX-x0)+480; sheet.height = Math.ceil(b.maxY-y0)+480;
  const g = sheet.getContext("2d"), th = track.theme, type = th.scenery;
  const index = TRACKS.indexOf(track), random = createRandom(1701+index);
  const grad = g.createLinearGradient(0,0,sheet.width,sheet.height);
  grad.addColorStop(0,th.sky); grad.addColorStop(0.42,th.grass); grad.addColorStop(1,type === "docks" ? "#223747" : "#765943");
  rect(g,0,0,sheet.width,sheet.height,grad); g.translate(-x0,-y0);
  for (let i=0;i<4200;i++) rect(g,x0+random()*sheet.width,y0+random()*sheet.height,2+random()*7,2,"#fff2cd18");
  for (const basin of BASINS) formation(g,...basin,type,random);
  const path = circuitPath(track), w = track.width;
  g.lineJoin = "round";
  band(g,path,w+37,type === "coast" ? "#bba074" : type === "docks" ? "#60716e" : "#c4865e");
  // Reserve clearance for the entire prop, including its displaced shadow.
  for (let i=0;i<1050;i++) {
    const x=x0+random()*sheet.width, y=y0+random()*sheet.height, size=0.55+random()*0.8;
    if (nearestSample(track,x,y).distance < w/2 + 22 + 46*size) continue;
    // Containers, palms and cacti belong on land, not in the water basins.
    if (type !== "mesa" && BASINS.some(([cx,cy,rx,ry]) => Math.hypot((x-cx)/rx,(y-cy)/ry)<1.23)) continue;
    g.save(); g.translate(x,y); g.rotate(type === "docks" ? -0.15 : random()*TAU); g.scale(size,size);
    prop(g,type,random()); g.restore();
  }
  band(g,path,w+9,"#493c3988"); band(g,path,w,th.asphalt);
  for (const side of [-1,1]) {
    const edge=circuitPath(track,side*(w/2-3));
    band(g,edge,7,P.curbCream); g.setLineDash([17,17]); band(g,edge,7,P.curbRed); g.setLineDash([]);
    band(g,circuitPath(track,side*(w/2-10)),1.7,"#f4e7d19c");
    band(g,circuitPath(track,side*w*0.18),3,"#17151c28");
  }
  g.setLineDash([12,38]); band(g,path,1.6,"#f6e8d248"); g.setLineDash([]);
  const start=track.start;
  g.save(); g.translate(start.x,start.y); g.rotate(start.angle);
  const cell=w/14;
  for (let i=0;i<14;i++) for (let j=0;j<2;j++) rect(g,(j-1)*cell,-w/2+i*cell,cell+0.3,cell+0.3,(i+j)%2 ? INK : P.text);
  rect(g,15,-w/2-10,6,w+20,"#17182255");
  rect(g,20,-w/2-9,3,w+18,"#746e65");
  for (const side of [-1,1]) rect(g,13,side*w/2-4,18,8,INK);
  rect(g,-54,w/2+8,108,21,INK); rect(g,-54,w/2+8,108,2,th.accent);
  label(g,"START / FINISH",0,w/2+23,GATE_FONT,P.text,"center");
  g.restore();
  for (const [s,side] of [[-75,-1],[-20,1],[-31,-1],[-87,1]]) {
    const q=trackPoint(track,s), lane=side*w*0.19;
    g.save(); g.translate(q.x,q.y); g.rotate(q.angle); g.strokeStyle="#fff0d885"; g.lineWidth=2;
    g.beginPath(); g.moveTo(-12,lane-12); g.lineTo(19,lane-12); g.lineTo(19,lane+12); g.lineTo(-12,lane+12); g.stroke(); g.restore();
  }
  return { track, sheet, x0, y0, path, index };
}

// In chassis space the nose points right: 100 long by 50 wide.
function chassis(g, shape, color, accent, braking, number) {
  const open=shape.openWheels, fast=shape.cabin === "fastback", nose=shape.nose*22;
  g.save(); g.scale(shape.length/100,shape.width/50);
  g.fillStyle="#16151d66"; g.beginPath(); g.ellipse(2,4,51,24,0,0,TAU); g.fill();
  for (const x of [-31,29]) for (const y of [-24,15]) {
    rect(g,x-9,y,19,10,"#171921"); rect(g,x-6,y+2,13,2,"#555658");
  }
  const breadth=open ? 12 : 22;
  poly(g,color,-46,-breadth+3,-36,-breadth,18,-breadth,43,-nose,50,-nose*0.55,50,nose*0.55,
    43,nose,18,breadth,-36,breadth,-46,breadth-3);
  rect(g,8,-4,39,open ? 5 : 8,accent); rect(g,-43,-4,18,8,accent);
  if (open) {
    rect(g,34,-20,7,40,color); rect(g,36,-20,2,40,accent);
    g.fillStyle=INK; g.beginPath(); g.ellipse(-5,0,15,9,0,0,TAU); g.fill(); dot(g,-8,0,5,accent);
  } else {
    const back=fast ? -33 : -28;
    poly(g,"#162c37",back,-9,-16,-15,9,-15,17,-10,17,10,9,15,-16,15,back,9);
    poly(g,"#83a9ae",7,-13,15,-9,15,9,8,13,10,0);
    poly(g,color,back+6,-8,-13,-12,5,-12,7,0,5,12,-13,12,back+6,8);
    if (fast) for (let x=-31;x<-21;x+=4) rect(g,x,-8,2,16,"#8b9497");
    if (number !== undefined) {
      dot(g,-7,0,8,accent); label(g,digits[number],-7,4,GATE_FONT,INK,"center");
    }
  }
  if (shape.wing) { rect(g,-43,-21,7,42,INK); rect(g,-44,-21,3,42,accent); }
  for (const side of [-1,1]) {
    rect(g,42,side*nose*0.79-2,5,5,P.headlightCream);
    rect(g,-46,side*(breadth-5)-2,4,5,braking ? "#ff6954" : "#a94542");
  }
  g.restore();
}

function drawCar(g,car,player) {
  g.save(); g.translate(car.x,car.y);
  if (car.speed>185 && !car.finished) {
    g.save(); g.rotate(Math.atan2(car.vy,car.vx));
    const tail=-car.shape.length/2, stretch=Math.min(34,(car.speed-185)*0.22);
    for (const side of [-1,1]) rect(g,tail-stretch,side*car.shape.width*0.4,stretch,1.2,"#ffe1b84d");
    g.restore();
  }
  g.rotate(car.angle);
  chassis(g,car.shape,car.color,car.accent,car.brake>0.15,car.id+1);
  if (player) {
    const tip=-car.shape.length/2-3;
    poly(g,INK,tip+1,0,tip-11,-7,tip-11,7); poly(g,P.gold,tip-1,0,tip-10,-5,tip-10,5);
  }
  g.restore();
}

function stage(g,race) {
  for (const mark of race.skids) {
    const dx=Math.cos(mark.angle)*5,dy=Math.sin(mark.angle)*5;
    g.globalAlpha=mark.alpha; g.strokeStyle=mark.color; g.lineWidth=mark.width;
    g.beginPath(); g.moveTo(mark.x-dx,mark.y-dy); g.lineTo(mark.x+dx,mark.y+dy); g.stroke();
  }
  for (const p of race.dust) { g.globalAlpha=p.alpha; dot(g,p.x,p.y,p.radius ?? 3,p.color ?? "#e0bc89"); }
  g.globalAlpha=1;
  for (const car of race.cars) if (car!==race.player) drawCar(g,car,false);
  drawCar(g,race.player,true);
  if (race.phase === "countdown" || race.time < 0.9) {
    const { start,width }=race.track;
    g.save(); g.translate(start.x,start.y); g.rotate(start.angle); g.translate(20,-width/2-10);
    rect(g,-31,-11,62,22,INK);
    dot(g,-19,0,7,race.countdown>1 ? "#ff564d" : "#633938");
    dot(g,0,0,7,race.countdown<=1 && race.countdown>0 ? P.gold : "#69523c");
    dot(g,19,0,7,race.countdown===0 ? "#84f2b2" : "#355547"); g.restore();
  }
}

function fit(track,w,h,pad) {
  const b=track.bounds;
  return Math.min((w-2*pad)/(b.maxX-b.minX),(h-2*pad)/(b.maxY-b.minY));
}
function overview(track) {
  const b=track.bounds;
  return { x:(b.minX+b.maxX)/2, y:(b.minY+b.maxY)/2, z:fit(track,W,H,31) };
}
function view(g,art,camera,x,y,w,h,race) {
  g.save(); g.beginPath(); g.rect(x,y,w,h); g.clip();
  g.translate(x+w/2,y+h/2); g.scale(camera.z,camera.z); g.translate(-camera.x,-camera.y);
  g.drawImage(art.sheet,art.x0,art.y0);
  if (race) stage(g,race);
  g.restore();
}

function mini(g,art,race,x,y,w,h) {
  const b=art.track.bounds,z=fit(art.track,w,h,9);
  g.save(); g.translate(x+w/2,y+h/2); g.scale(z,z); g.translate(-(b.minX+b.maxX)/2,-(b.minY+b.maxY)/2);
  g.lineJoin="round"; band(g,art.path,5/z,"#57515a"); band(g,art.path,1.5/z,"#b9a99c");
  for (let i=race.cars.length-1;i>=0;i--) {
    const c=race.cars[i]; dot(g,c.x,c.y,(i ? 4.4 : 5.6)/z,INK); dot(g,c.x,c.y,(i ? 3 : 4)/z,i ? c.color : P.gold);
  }
  g.restore();
}

// Write a clock from preformatted glyph groups instead of allocating four new
// time strings every animation frame. Display hundredths; pad minutes to one digit.
function clock(g,value,x,y,small=false) {
  const font=small ? MICRO : CLOCK, dx=small ? 7.25 : 12.1;
  if (value==null) { label(g,"–:––.––",x,y,font,P.muted); return; }
  const n=Math.floor(Math.max(0,value)*100), m=Math.min(999,Math.floor(n/6000));
  label(g,digits[m],x,y,font); x+=dx*digits[m].length;
  label(g,":",x,y,font); label(g,pairs[Math.floor(n/100)%60],x+dx,y,font);
  label(g,".",x+3*dx,y,font); label(g,pairs[n%100],x+4*dx,y,font);
}
function emblem(g,x,y) {
  poly(g,P.gold,x,y+19,x+12,y-4,x+19,y-4,x+7,y+19);
  poly(g,P.text,x+12,y+19,x+24,y-4,x+30,y-4,x+18,y+19);
}
function checkers(g,x,y) {
  for (let r=0;r<3;r++) for (let c=0;c<7;c++) if ((r+c)%2===0) rect(g,x+c*6,y+r*6,6,6,P.text);
}
const HUD_NUMBER=face(26,700,FONT.digits), SIGNAL=face(44,800,FONT.digits);
const GEARS=["N","1","2","3","4","5","6"];
function telemetry(g,race,art,mode,overlay) {
  const car=race.player, x=W+HUD.padding, right=FIELD.width-HUD.padding;
  const end=car.finished || overlay==="finished", paused=overlay==="paused";
  rect(g,0,0,W,TOP,INK); rect(g,0,TOP-3,W,3,P.gold);
  emblem(g,24,24); label(g,"GOLDEN APEX",68,49,HEAD); label(g,COURSE[art.index],345,45,MICRO,P.muted);
  if (paused || end) {
    if (end && !paused) checkers(g,644,28);
    label(g,paused ? "PAUSED" : "FINISH",W-26,55,SIGNAL,P.gold,"right");
  } else if (race.phase==="countdown" || race.time<0.9) {
    const n=Math.ceil(race.countdown);
    label(g,n ? "STARTING GRID" : "LIGHTS OUT",W-106,45,MICRO,P.text,"right");
    label(g,n ? digits[n] : "GO",W-26,55,SIGNAL,n>1 ? "#ff8276" : n ? P.gold : "#85e8b0","right");
  } else label(g,"●   LIVE TIMING",W-26,45,MICRO,P.gold,"right");

  rect(g,W,0,HUD.panelWidth,FIELD.height,P.panel); rect(g,W,0,2,FIELD.height,RULE);
  label(g,"CIRCUIT CONTROL",x,37,MICRO,P.gold); label(g,race.track.name,x,73,race.track.id==="harbor" ? COMPACT_HEAD : HEAD);
  rect(g,x,92,right-x,1,RULE);
  label(g,laps[car.lap],x,133,HUD_NUMBER); label(g,places[race.playerPlace],right,133,HUD_NUMBER,P.gold,"right");
  rect(g,x,153,right-x,1,RULE);
  label(g,end ? "CLASSIFIED SPEED" : "GROUND SPEED",x,182,MICRO,P.muted);
  // Arcade scale: one world unit represents 0.20 m; 1 unit/s = 0.72 km/h.
  const kph=Math.min(999,Math.round(Math.hypot(car.vx,car.vy)*0.72));
  label(g,digits[kph],x,249,SPEED); label(g,"km/h",right,246,BODY,P.muted,"right");
  const drift=car.onTrack && Math.abs(car.slip)>(car.handbrake ? 15 : 40);
  rect(g,x,265,90,29,"#37333e"); label(g,"GEAR",x+9,285,MICRO,P.muted);
  label(g,car.speed < -2 ? "R" : GEARS[kph<2 ? 0 : Math.min(6,1+Math.floor(kph/38))],x+76,286,BODY,P.text,"right");
  rect(g,x+98,265,right-x-98,29,drift ? P.gold : "#37333e");
  label(g,drift ? "DRIFT" : car.onTrack ? "ASPHALT" : "OFF ROAD",x+165,285,MICRO,drift ? INK : P.muted,"center");
  rect(g,x,314,right-x,1,RULE);
  label(g,end ? "TOTAL TIME" : "RACE TIME",x,343,MICRO,P.muted); clock(g,car.finishTime ?? race.time,x+115,345);
  label(g,"LAP TIME",x,376,MICRO,P.muted); clock(g,end ? car.lastLap : Math.max(0,race.time-car.lapStart),x+115,378);
  label(g,"LAST LAP",x,414,MICRO,P.muted); clock(g,car.lastLap,x+115,414,true);
  label(g,"BEST LAP",x,438,MICRO,P.muted); clock(g,car.bestLap,x+115,438,true);
  rect(g,x,458,right-x,1,RULE); label(g,"SECTOR MAP",x,485,MICRO,P.gold);
  mini(g,art,race,x,494,right-x,137);
  rect(g,x,642,right-x,1,RULE); dot(g,x+5,678,4,P.gold); label(g,"YOU",x+18,683,MICRO,P.muted);
  label(g,mode==="overview" ? "CIRCUIT CAM" : "CHASE CAM",right,683,MICRO,P.muted,"right");

  rect(g,0,TOP+H,W,FIELD.height-TOP-H,INK);
  g.save(); g.translate(61,689); g.scale(1.75,1.75); chassis(g,car.shape,car.color,car.accent,car.brake>0.15,1); g.restore();
  label(g,car.spec.name,111,694,BODY);
  label(g,paused ? "P resume  ·  R restart  ·  Esc back" : end ? "R restart · Esc back" : "WASD / arrows   ·   Space drift   ·   P pause",W-24,694,LABEL,P.muted,"right");
}

const HERO = face(85,700,FONT.display), CARD = face(29,700,FONT.display);
function titleScreen(g,art,selection,time) {
  const track=art.track, b=track.bounds, accent=track.theme.accent;
  rect(g,0,0,FIELD.width,FIELD.height,INK);
  emblem(g,26,26); label(g,"GOLDEN APEX   /   CIRCUIT CLUB",72,46,MICRO,P.gold);
  label(g,"ENTRY BOOK     /     THREE-LAP SPRINT",1256,46,MICRO,P.muted,"right");
  rect(g,24,66,1232,1,RULE);
  label(g,"THE DUSK CHAMPIONSHIP",28,116,MICRO,accent);
  label(g,"GOLDEN",24,204,HERO); label(g,"APEX",24,282,HERO,P.gold);
  label(g,"Four on the grid. First to the stripe.",29,328,BODY);
  label(g,"THREE CIRCUITS    /    THREE CHASSIS",29,365,MICRO,P.muted);

  const px=500, py=85, pw=756, ph=259;
  // A letterboxed full circuit, not a separately illustrated course.
  const cam={ x:(b.minX+b.maxX)/2, y:(b.minY+b.maxY)/2, z:fit(track,pw,ph,12) };
  rect(g,px,py,pw,ph,track.theme.grass);
  view(g,art,cam,px,py,pw,ph,null);
  rect(g,px,py+ph,pw,51,"#302d36"); rect(g,px,py+ph,4,51,accent);
  label(g,track.name,px+17,py+ph+34,CARD); label(g,COURSE[art.index],px+pw-17,py+ph+30,MICRO,accent,"right");

  const circuitFocus=selection.row===1 || selection.row==="track";
  label(g,"01   /   SELECT CHASSIS",25,437,MICRO,circuitFocus ? P.muted : P.gold);
  label(g,"02   /   SELECT CIRCUIT",1256,437,MICRO,circuitFocus ? P.gold : P.muted,"right");
  for (let i=0;i<CARS.length;i++) {
    const spec=CARS[i], active=i===selection.carIndex, x=24+i*416, y=455;
    rect(g,x,y,400,170,active ? "#403a38" : "#302e37");
    rect(g,x,y,400,3,active ? P.gold : RULE);
    label(g,active ? "●   SELECTED" : "○   AVAILABLE",x+16,y+25,MICRO,active ? P.gold : P.muted);
    label(g,spec.name,x+16,y+67,CARD); label(g,NOTES[i],x+16,y+94,LABEL,P.muted);
    g.save(); g.translate(x+324,y+67); g.rotate(-0.28); g.scale(2.65,2.65);
    chassis(g,spec.shape,spec.color,spec.accent,false,i+1); g.restore();
    label(g,"PACE",x+16,y+127,MICRO); label(g,"TURN",x+16,y+149,MICRO);
    rect(g,x+77,y+119,145,5,RULE); rect(g,x+77,y+141,145,5,RULE);
    rect(g,x+77,y+119,145*spec.stats.topSpeed/340,5,spec.color);
    rect(g,x+77,y+141,145*spec.stats.steer/1.25,5,spec.color);
  }
  rect(g,24,654,1232,1,RULE); dot(g,30,682,4+0.7*Math.sin(time*3),P.gold);
  label(g,"← → choose car · ↑ ↓ choose circuit · Enter race",48,689,BODY);
  label(g,"SCRUTINEERING   /   READY",1256,689,MICRO,P.muted,"right");
}

export function createRenderer(canvas) {
  const g=canvas.getContext("2d",{ alpha:false });
  let art, followed, lastTime=0, lastMode, cx=0, cy=0, zoom=1;
  function resize() {
    // The HTML scales this logical surface as a single 16:9 rectangle.
    const scale=clamp(canvas.ownerDocument.defaultView?.devicePixelRatio || 1,1,2);
    const width=Math.round(FIELD.width*scale), height=Math.round(FIELD.height*scale);
    if (canvas.width!==width || canvas.height!==height) { canvas.width=width; canvas.height=height; }
    g.setTransform(width/FIELD.width,0,0,height/FIELD.height,0,0);
  }
  resize();
  function getArt(track) {
    if (art?.track!==track) art=bake(canvas,track);
    return art;
  }
  function drawTitle(selection,time=0) {
    followed=null;
    titleScreen(g,getArt(TRACKS[selection.trackIndex]),selection,time);
  }
  function paint(race,mode,overlay,snap=false) {
    const a=getArt(race.track), cam=overview(race.track), car=race.player;
    const now=race.time-race.countdown, dt=now-lastTime;
    if (mode!=="overview") {
      const speed=Math.min(340,Math.abs(car.speed));
      cam.z=1.8-0.35*speed/340;
      // North stays fixed. Look along velocity rather than swinging with drift yaw.
      cam.x=car.x+car.vx*0.46; cam.y=car.y+car.vy*0.46;
      if (car.finished) { cam.x=race.track.start.x; cam.y=race.track.start.y; cam.z=1.65; }
    }
    const reset=snap || followed!==race || dt<0 || dt>0.25 || mode==="overview" || (lastMode!==mode && dt===0);
    const mix=reset ? 1 : 1-Math.exp(-8*dt);
    cx+=(cam.x-cx)*mix; cy+=(cam.y-cy)*mix; zoom+=(cam.z-zoom)*mix;
    const hw=W/(2*zoom), hh=H/(2*zoom);
    cam.x=cx=clamp(cx,a.x0+hw,a.x0+a.sheet.width-hw);
    cam.y=cy=clamp(cy,a.y0+hh,a.y0+a.sheet.height-hh); cam.z=zoom;
    followed=race; lastMode=mode; lastTime=now;
    view(g,a,cam,0,TOP,W,H,race); telemetry(g,race,a,mode,overlay);
  }
  return {
    resize, drawTitle,
    drawRace(race,cameraMode="chase",options) { paint(race,cameraMode,null,options?.snap); },
    drawPaused(race,cameraMode="chase") { paint(race,cameraMode,"paused"); },
    drawResults(race,cameraMode="chase") { paint(race,cameraMode,"finished"); },
  };
}

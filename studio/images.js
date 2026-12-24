import {btn,icon,modalHead,tool} from './ui.js';
import {tones, originals} from '../supabase/functions/studio/catalog.mjs';
import {imagePath,maxFile} from '../supabase/functions/studio/publisher.mjs';

export const pending = new Map();
const urls = new Map();
export const src = path => urls.get(path) || '../'+path;
export function remember(path,blob,upload=false) {
  if(urls.has(path)) URL.revokeObjectURL(urls.get(path));
  urls.set(path,URL.createObjectURL(blob));
  if(upload) pending.set(path,blob);
}
export function clearImages() {
  urls.forEach(url=>URL.revokeObjectURL(url));
  urls.clear();pending.clear();
}
async function register(blob) {
  const key = await imagePath(new Uint8Array(await blob.arrayBuffer()));
  remember(key,blob,true);
  return key;
}
function canvas(w,h) {
  const el=document.createElement('canvas');
  el.width=w;el.height=h;
  return el;
}
const encode=(el,mime,quality) => new Promise((resolve,reject)=>{
  el.toBlob(blob=>blob ? resolve(blob):reject(new Error('Image processing failed. Please use a smaller photo.')),mime,quality);
});
async function compress(el,card=false) {
  let img;
  for(const q of [card?.92:.88,.78,.65]) {
    img=await encode(el,card?'image/jpeg':'image/webp',q);
    if(img.type==='image/png') img=await encode(el,'image/jpeg',q);
    if(img.size<=maxFile) return register(img);
  }
  throw new Error('This image is still larger than 2 MB. Choose a smaller photo.');
}
export async function loadImage(url) {
  const im=new Image();
  im.src=url;
  try { await im.decode(); } catch { throw new Error('Couldn’t open a photo. Use a valid JPEG, PNG or WebP.'); }
  return im;
}
function fit(ctx,img,x,y,w,h,scale=1,originX=.5,originY=.5,position=.5) {
  const ratio=Math.max(w/img.width,h/img.height);
  const dw=img.width*ratio*scale,dh=img.height*ratio*scale;
  ctx.drawImage(img,x+(w-img.width*ratio)*.5*scale-(scale-1)*w*originX,
    y+(h-img.height*ratio)*position*scale-(scale-1)*h*originY,dw,dh);
}
function makeFlower(ctx,x,y,size) {
  ctx.save();ctx.translate(x,y);ctx.fillStyle='#993c24';
  for(let i=0;i<8;i++){
    ctx.rotate(Math.PI/4);
    ctx.beginPath();ctx.ellipse(0,-size*.6,size*.2,size*.4,0,0,Math.PI*2);ctx.fill();
  }
  ctx.beginPath();ctx.arc(0,0,size*.16,0,Math.PI*2);ctx.fill();ctx.restore();
}
const cropDefaults = {
  panithuli:[1.32,.68,.86,.8,1.3,.5,1],
  kumkum:[1.76,.46,.93,.79,2.05,1,.85],
  aazhi:[1.51,.5,.69,.71,1.13,.5,1],
  manjal:[1.04,.54,.29,.26,1.06,.5,.30]
};
const arch='M0 1000V335C0 303 17 278 46 267C24 218 58 169 107 168C101 115 155 85 200 99C212 50 265 38 306 59C333 14 383 12 418 32Q471 26 500 0Q529 26 582 32C617 12 667 14 694 59C735 38 788 50 800 99C845 85 899 115 893 168C942 169 976 218 954 267C983 278 1000 303 1000 335V1000Z';

// Draw the matching card before upload, so the public site only needs a JPEG.
export async function generateCard(l,handle) {
  const [model,detail,logo,border,plant,butterfly]=await Promise.all([
    src(l.photo),src(l.detail),'../assets/brand/wordmark.svg','../assets/art/selvedge.svg',
    '../assets/art/chintz.webp','../assets/art/butterfly.webp'
  ].map(loadImage));
  await Promise.all([document.fonts.load('500 60px Cormorant'),document.fonts.load('500 16px "DM Sans"')]);
  const card=canvas(1080,1350);
  const ctx=card.getContext('2d');
  const [ink,wash]=tones[l.tone];
  ctx.fillStyle=wash;ctx.fillRect(0,0,1080,1350);
  ctx.fillStyle='#fffaf05c';ctx.fillRect(0,0,1080,1350);
  ctx.drawImage(logo,363,96,354,63);
  const bw=44*(border.naturalWidth/border.naturalHeight);
  ctx.fillStyle='#f8e9d2';
  for(const y of [0,1306]) {
    ctx.fillRect(0,y,1080,44);
    for(let x=0;x<1080;x+=bw)ctx.drawImage(border,x,y,bw+.5,44);
  }
  const outline=new Path2D(arch);
  ctx.save();ctx.translate(210,194);ctx.scale(.66,.735);
  ctx.strokeStyle=ink;ctx.lineWidth=3;ctx.stroke(outline);ctx.restore();
  ctx.save();
  const clip=new Path2D();clip.addPath(outline,new DOMMatrix([.634,0,0,.708,223,206]));
  ctx.clip(clip);
  const crop=cropDefaults[l.id];
  const base=originals[l.id];
  const mainCrop=base && l.photo==='assets/looks/'+base[0]+'.webp'?crop.slice(0,4):[];
  fit(ctx,model,223,206,634,708,...mainCrop);ctx.restore();
  ctx.drawImage(plant,786,374,263,263*plant.height/plant.width);
  ctx.drawImage(butterfly,166,288,120,120);
  ctx.save();ctx.translate(220,778);ctx.rotate(-.155);
  ctx.shadowColor='#3e231e40';ctx.shadowBlur=24;ctx.shadowOffsetY=11;
  ctx.fillStyle='#fffdf5';ctx.fillRect(-124,-124,248,248);ctx.shadowColor='transparent';
  ctx.beginPath();ctx.rect(-112,-112,224,224);ctx.clip();
  const detailCrop=base && l.detail==='assets/looks/'+base[1]+'.webp'?[...crop.slice(4),crop[6]]:[];
  fit(ctx,detail,-112,-112,224,224,...detailCrop);ctx.restore();
  ctx.textAlign='center';ctx.fillStyle=ink;
  function line(text,y,font,min,family) {
    let px=font;
    do {ctx.font='500 '+px+'px "'+family+'"';px-=2;} while(ctx.measureText(text).width>940 && px>=min);
    ctx.fillText(text,540,y,952);
  }
  line(l.name,1068,135,54,'Cormorant');
  ctx.fillStyle='#66483a';
  const info=[...new Set([l.type,l.features[0],l.features.at(-1)].filter(Boolean))];
  while(info.join(' · ').length>70 && info.length>1) info.pop();
  line(info.join(' · '),1145,30,20,'DM Sans');
  ctx.fillStyle='#963720';ctx.letterSpacing='3px';
  line('VANNRITI     ·     @'+handle.toUpperCase(),1248,22,17,'DM Sans');
  makeFlower(ctx,540,1192,13);
  return compress(card,true);
}

// Only pixels inside the selected crop are re-encoded. Original files and
// embedded photo metadata never go to the draft bucket or the Git repository.
export async function cropImage(file,mode,modal,onApply) {
  if(!file || !['image/jpeg','image/png','image/webp'].includes(file.type) || file.size>30*1024*1024)
    throw new Error('Choose a JPEG, PNG or WebP up to 30 MB.');
  const input=URL.createObjectURL(file);
  let image;
  try { image=await loadImage(input); } finally { URL.revokeObjectURL(input); }
  if (image.naturalWidth*image.naturalHeight>50000000) throw new Error('Choose a photo under 50 megapixels.');
  const review=mode==='review', free=review||mode==='extra';
  modal.className='crop-dialog';
  const sliders=free?['Top','Bottom','Left','Right']:['Zoom','Horizontal','Vertical'];
  const starts=free?[0,0,0,0]:[100,50,50];
  modal.innerHTML=modalHead(review?'Crop screenshot':'Frame photo')+
    `<div class="crop-body"><div class="canvas-box"><canvas aria-label="Selected area"></canvas></div>
    <div class="sliders"><p>${review?'Only the cropped area will be saved. Remove names, contact details and profile pictures before sharing.':free?'Trim the edges. Only the selected area is saved.':'Drag to reposition, or use the sliders to adjust framing.'}</p>
    ${sliders.map((label,i)=>`<label>${label}<output>${starts[i]}%</output><input data-slider="${i}" type="range" min="${!free&&!i?100:0}" max="${!free&&!i?400:free?95:100}" value="${starts[i]}"></label>`).join('')}
    <span class="dims"></span>
    <button type="button" class="btn link-btn reset-crop">${icon('rotate')}Reset crop</button>
    </div></div><div class="modal-actions">${btn('close','Cancel',null,'ghost')}<button type="button" class="btn primary apply-crop">${icon('check')}Use image</button></div>`;
  const view=modal.querySelector('canvas'), ranges=[...modal.querySelectorAll('input')];
  const w=image.naturalWidth,h=image.naturalHeight;
  let area;
  function update(changed) {
    const pos=ranges.map(r=>Number(r.value)/100);
    if(free) {
      if (changed!==undefined) {
        const other=changed%2 ? changed-1 : changed+1;
        if(pos[other]+pos[changed]>.96) {
          pos[changed]=.96-pos[other];ranges[changed].value=Math.round(pos[changed]*100);
        }
      }
      area=[pos[2]*w,pos[0]*h,Math.max(1,w*(1-pos[2]-pos[3])),Math.max(1,h*(1-pos[0]-pos[1]))];
    } else {
      const aspect=mode==='model'?.8:1;
      const width=Math.min(w,h*aspect)/pos[0],height=width/aspect;
      area=[(w-width)*pos[1],(h-height)*pos[2],width,height];
    }
    ranges.forEach(r=>r.previousElementSibling.textContent=r.value+'%');
    render(view,840);
    modal.querySelector('.dims').textContent=Math.round(area[2])+' × '+Math.round(area[3])+' px selected';
  }
  function render(target,max) {
    const ratio=Math.min(1,max/Math.max(area[2],area[3]));
    target.width=Math.max(1,Math.round(area[2]*ratio));target.height=Math.max(1,Math.round(area[3]*ratio));
    const ctx=target.getContext('2d');ctx.fillStyle='#fffbf5';ctx.fillRect(0,0,target.width,target.height);
    ctx.imageSmoothingQuality='high';ctx.drawImage(image,...area,0,0,target.width,target.height);
  }
  ranges.forEach((r,i)=>r.oninput=()=>update(i));
  if(!free) {
    view.dataset.move='';
    let drag;
    view.onpointerdown=ev=>{
      drag={x:ev.clientX,y:ev.clientY,dx:Number(ranges[1].value),dy:Number(ranges[2].value)};
      view.setPointerCapture(ev.pointerId);
    };
    view.onpointermove=ev=>{
      if(!drag)return;
      if(w>area[2]+1)ranges[1].value=drag.dx-(ev.clientX-drag.x)*area[2]*100/(view.clientWidth*(w-area[2]));
      if(h>area[3]+1)ranges[2].value=drag.dy-(ev.clientY-drag.y)*area[3]*100/(view.clientHeight*(h-area[3]));
      update();
    };
    view.onlostpointercapture=()=>{drag=null;};
  }
  modal.querySelector('.reset-crop').onclick=()=>{ranges.forEach((r,i)=>r.value=starts[i]);update();};
  const accept=modal.querySelector('.apply-crop');
  accept.onclick=async()=>{
    accept.disabled=true;
    try {
      const cropped=canvas(1,1); render(cropped,mode==='fabric'?1100:review?1800:1600);
      if (cropped.width<32 || cropped.height<32) throw new Error('Select a larger area.');
      const path=await compress(cropped);
      if(modal.open && modal.contains(accept)) { modal.close(); onApply(path); }
    } catch(e) { modal.querySelector('.dims').textContent=e.message;accept.disabled=false; }
  };
  update();
  modal.showModal();
}

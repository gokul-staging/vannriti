'use strict';
(() => {
  const $ = (selector,el=document)=>el.querySelector(selector);
  const all = (selector,el=document)=>[...el.querySelectorAll(selector)];
  const preview=document.body.hasAttribute('data-preview');
  const simulate=preview&&!document.body.hasAttribute('data-test-chat');
  const handle=document.body.dataset.handle;
  const pieces=all('[data-piece]');
  const product=$('.product'),chart=$('.chart'),sheet=$('.sheet',product);
  const filter=$('.filter select');
  const sizes=piece=>all('.size:enabled',$('template',piece).content).map(b=>b.dataset.size);
  function showMatches(){
    let count=0;
    for(const piece of pieces) {
      piece.hidden=!!filter.value && !sizes(piece).includes(filter.value);
      if(!piece.hidden)count++;
    }
    $('.count').textContent=count+(count===1?' piece':' pieces');
    $('.empty').hidden=!!count;
  }
  if(pieces.some(p=>sizes(p).length)){
    $('.filter').hidden=false;
    filter.onchange=showMatches;
    $('.empty button').onclick=()=>{filter.value='';showMatches();filter.focus();};
    showMatches();
  }

  const inches=all('td',chart).map(cell=>cell.textContent);
  all('.units button').forEach((btn,i)=>btn.onclick=()=>{
    all('.units button').forEach(node=>node.setAttribute('aria-pressed',String(node===btn)));
    all('td',chart).forEach((td,j)=>{
      td.textContent=i?inches[j].split('–').map(n=>Number((Number(n)*2.54).toFixed(1))).join('–'):inches[j];
    });
    $('caption',chart).textContent='Measurements in '+(i?'centimetres':'inches');
  });
  for(const dialog of [chart,product]){
    $('.close',dialog).onclick=()=>dialog.close();
    dialog.addEventListener('click',ev=>{
      if(ev.target!==dialog)return;
      const box=dialog.getBoundingClientRect();
      if(ev.clientX<box.left||ev.clientX>box.right||ev.clientY<box.top||ev.clientY>box.bottom)dialog.close();
    });
  }
  document.addEventListener('click',ev=>{
    if(!ev.target.closest('[data-guide]'))return;
    chart.showModal();
    chart.scrollTop=0;
  });

  function photos(section){
    const frame=$('.product-image',section),thumbs=all('.thumbs button',section);
    const image=$('img',frame),originalClass=frame.className;
    let current=0,start;
    function choose(i){
      current=(i+thumbs.length)%thumbs.length;
      const next=thumbs[current],{image:src,alt}=next.dataset;
      image.src=src;
      image.alt=alt;
      frame.href=src;
      frame.className=current?'picture product-image detail-image':originalClass;
      thumbs.forEach(t=>t.setAttribute('aria-pressed',String(t===next)));
      const strip=next.parentElement;
      strip.scrollLeft=next.offsetLeft-(strip.clientWidth-next.clientWidth)/2;
      strip.scrollTop=next.offsetTop-(strip.clientHeight-next.clientHeight)/2;
    }
    thumbs.forEach((t,i)=>t.onclick=()=>choose(i));
    frame.addEventListener('touchstart',event=>{start=event.touches.length===1?event.touches[0]:null;},{passive:true});
    frame.addEventListener('touchend',event=>{
      if(!start)return;
      const dx=event.changedTouches[0].clientX-start.clientX,dy=event.changedTouches[0].clientY-start.clientY;
      start=null;
      if(Math.abs(dx)>46 && Math.abs(dx)>Math.abs(dy)*1.3){
        if(event.cancelable)event.preventDefault();
        choose(current+(dx<0?1:-1));
      }
    },{passive:false});
  }

  async function verified(item,size){
    if(preview)return true;
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),8000);
    try{
      const res=await fetch('stock.json',{cache:'no-store',credentials:'omit',signal:controller.signal});
      if(!res.ok)throw new Error('Could not load stock');
      const stock=await res.json();
      return stock.open===true && stock.instagram===handle && stock.items.some(entry=>
        entry.id===item.id && entry.name===item.name && entry.colour===item.colour && entry.sizes.includes(size));
    }finally{clearTimeout(timer);}
  }
  async function copyText(text){
    // Clipboard access on Safari must begin inside the tap, before any await.
    try { await navigator.clipboard.writeText(text);return true; }
    catch { return false; }
  }
  function order(section){
    const action=$('.prepare',section);
    if(!action)return;
    const info=section.dataset;
    const choices=all('.size',section),stepper=$('.stepper',section),total=$('output',stepper);
    const [less,more]=all('button',stepper);
    const note=$('.feedback',section),box=$('.handoff',section),message=$('.message',section);
    const direct=$('.direct',section),explain=$('.explain',section),refresh=$('.refresh',section);
    const label=action.innerHTML;
    let quantity=1,selected='',version=0;
    function say(text){
      note.textContent=text;
      note.hidden=!text;
    }
    function reset(){
      version++;
      message.value='';
      box.hidden=refresh.hidden=true;
      action.hidden=explain.hidden=false;
      action.disabled=!selected;
      direct.hidden=simulate;
      action.innerHTML=label;
      less.disabled=quantity===1;
      more.disabled=false;
      total.value=String(quantity);
      say('');
    }
    function offer(button){
      if(button.disabled)return;
      selected=button.dataset.size;
      choices.forEach(choice=>choice.setAttribute('aria-pressed',String(choice===button)));
      reset();
    }
    choices.forEach(button=>button.onclick=()=>offer(button));
    less.onclick=()=>{quantity=Math.max(1,quantity-1);reset();};
    more.onclick=()=>{quantity++;reset();};
    const filtered=choices.find(button=>button.dataset.size===filter.value);
    if(filtered)offer(filtered);
    refresh.onclick=()=>location.reload();
    const stillHere=token=>token===version&&section.isConnected&&product.open;
    function outdated(){
      version++;
      box.hidden=action.hidden=explain.hidden=true;
      refresh.hidden=false;
      choices.forEach(b=>b.disabled=true);
      more.disabled=less.disabled=true;
      say('Availability has changed. Refresh the collection to check your size again.');
      refresh.focus({preventScroll:true});
    }
    function manual(){
      say('Copy the message below, then open our Instagram chat and paste it.');
      message.focus({preventScroll:true});
      message.select();
      message.setSelectionRange(0,message.value.length);
    }
    action.onclick=async()=>{
      if(!selected || action.disabled || !choices.some(b=>!b.disabled&&b.dataset.size===selected))return;
      const token=++version;
      const text=[
        'Hi Vannriti! ❤️',"I'd love to order this piece.",'',
        '🌸 Collection: '+info.name,'📏 Size: '+selected,'🎨 Colour: '+info.colour,'🛍️ Quantity: '+quantity,
        '','Could you please confirm availability and pricing?'
      ].join('\n');
      action.disabled=true;
      action.textContent='Checking availability…';
      // A customer may have left this page open while a size sold out. Never
      // open Instagram until the latest published stock agrees with this piece.
      const copied=simulate?false:copyText(text);
      try{
        const [canOrder,success]=await Promise.all([verified(info,selected),copied]);
        if(!stillHere(token))return;
        if(!canOrder){outdated();return;}
        action.hidden=explain.hidden=true;
        message.value=text;
        box.hidden=false;
        if(!simulate)direct.hidden=false;
        if(simulate){
          say('Studio preview only. This is the message customers can send on Instagram.');
          direct.hidden=$('.profile-help',section).hidden=true;
        }else if(success){
          say('Order details copied! Paste them into the Instagram chat and tap Send.');
        }else{
          manual();
        }
        // Bring both the copy instructions and the manual chat link into view.
        note.scrollIntoView({block:'start',behavior:'instant'});
        if(success){
          // The visible link also works when an in-app browser blocks a new tab.
          if(!preview && matchMedia('(pointer: coarse)').matches)direct.removeAttribute('target');
          direct.click();
        }
      }catch{
        if(!stillHere(token))return;
        reset();
        say('Couldn’t check availability. Check your connection and try again.');
      }
    };
    // Revalidate handoffs on return from the app, including browser back/forward cache.
    section.addEventListener('recheck',async()=>{
      if(!selected||preview||box.hidden)return;
      const token=version;
      direct.hidden=true;
      try{
        const valid=await verified(info,selected);
        if(!stillHere(token))return;
        if(!valid){outdated();return;}
        direct.hidden=false;
      }catch{
        if(!stillHere(token))return;
        reset();
        say('Check your connection and try again.');
      }
    });
  }
  function openPiece(id){
    const piece=pieces.find(p=>p.dataset.piece===id);
    if(!piece){
      if(product.open)product.close();
      return;
    }
    if(piece.hidden){filter.value='';showMatches();}
    sheet.replaceChildren($('template',piece).content.cloneNode(true));
    const section=$('.selection',sheet);
    photos(section);
    order(section);
    if(!product.open)product.showModal();
    product.scrollTop=0;
  }
  pieces.forEach(piece=>{
    $('.piece-link',piece).addEventListener('click',event=>{
      if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
      event.preventDefault();
      const id=piece.dataset.piece;
      if(!preview)history.pushState({piece:id},'','#'+id);
      openPiece(id);
    });
  });
  product.addEventListener('close',()=>{
    if(product.open)return;
    const id=$('.selection',sheet)?.dataset.id;
    sheet.replaceChildren();
    if(!preview && id && location.hash==='#'+id){
      if(history.state?.piece===id)history.back();
      else history.replaceState(null,'',location.pathname+location.search);
    }
  });
  if(!preview){
    window.addEventListener('popstate',()=>openPiece(location.hash.slice(1)));
    const check=()=>$('.selection',sheet)?.dispatchEvent(new Event('recheck'));
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)check();});
    window.addEventListener('pageshow',ev=>{if(ev.persisted)check();});
  }
  openPiece(preview?document.body.dataset.initial:location.hash.slice(1));
})();

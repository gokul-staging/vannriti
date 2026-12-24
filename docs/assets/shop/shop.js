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
    const action=$('.order',section);
    if(!action)return;
    const info=section.dataset;
    const choices=all('.size',section),stepper=$('.stepper',section),total=$('output',stepper);
    const [less,more]=all('button',stepper);
    const note=$('.feedback',section),box=$('.handoff',section),message=$('.message',section);
    const explain=$('.explain',section),copied=$('span',explain),refresh=$('.refresh',section);
    const profile=$('.profile-help',section),label=action.innerHTML;
    let quantity=1,selected='',version=0;
    const stillHere=token=>token===version&&section.isConnected&&product.open;
    function orderText(){
      return [
        'Hi Vannriti! ❤️',"I'd love to order this piece.",'',
        '🌸 Collection: '+info.name,'📏 Size: '+selected,'🎨 Colour: '+info.colour,'🛍️ Quantity: '+quantity,
        '','Could you please confirm availability and pricing?'
      ].join('\n');
    }
    function say(text){
      note.textContent=text;
      note.hidden=!text;
    }
    function showMessage(){
      copied.hidden=true;
      message.value=orderText();
      box.hidden=false;
      if(simulate)$('label',box).textContent='Studio preview only. This is the message customers can send on Instagram.';
    }
    message.onclick=message.onfocus=()=>message.select();
    async function update(autoCopy=true){
      const token=++version;
      message.value='';
      copied.hidden=box.hidden=profile.hidden=true;
      action.innerHTML=label;
      less.disabled=quantity===1;
      total.value=String(quantity);
      say('');
      action.disabled=!selected;
      // Viewing a filtered piece, restoring history or previewing a draft must
      // never overwrite the clipboard. Only deliberate choices start a copy.
      if(!autoCopy||!selected||simulate)return;
      action.disabled=true;
      const success=await copyText(orderText());
      if(!stillHere(token))return;
      action.disabled=false;
      if(success)copied.hidden=false;
      else showMessage();
    }
    function offer(button,autoCopy=true){
      if(button.disabled)return;
      selected=button.dataset.size;
      choices.forEach(choice=>choice.setAttribute('aria-pressed',String(choice===button)));
      update(autoCopy);
    }
    choices.forEach(button=>button.onclick=()=>offer(button));
    less.onclick=()=>{quantity=Math.max(1,quantity-1);update();};
    more.onclick=()=>{quantity++;update();};
    const filtered=choices.find(button=>button.dataset.size===filter.value);
    if(filtered)offer(filtered,false);
    refresh.onclick=()=>location.reload();
    function outdated(){
      version++;
      box.hidden=profile.hidden=action.hidden=explain.hidden=true;
      refresh.hidden=false;
      choices.forEach(b=>b.disabled=true);
      more.disabled=less.disabled=true;
      say('Availability has changed. Refresh the collection to check your size again.');
      refresh.focus({preventScroll:true});
    }
    action.onclick=async()=>{
      if(!selected||action.disabled||!choices.some(b=>!b.disabled&&b.dataset.size===selected))return;
      if(simulate){showMessage();return;}
      const token=++version;
      action.disabled=true;
      say('');
      // A size can already be selected by the collection filter. In that case
      // start the copy on this tap, before waiting for the current stock.
      const needsCopy=copied.hidden&&box.hidden;
      const copying=needsCopy?copyText(orderText()):true;
      action.textContent='Checking availability…';
      try{
        const [canOrder,success]=await Promise.all([verified(info,selected),copying]);
        if(!stillHere(token))return;
        if(!canOrder){outdated();return;}
        if(!success){
          showMessage();
          message.focus({preventScroll:true});
          box.scrollIntoView({block:'center',behavior:'instant'});
          return;
        }
        if(needsCopy)copied.hidden=false;
        profile.hidden=false;
        // This explicit button press is the only route to the chat. Keep
        // Studio open when testing, and avoid pop-up blockers in the shop.
        if(preview)window.open(action.dataset.chat,'_blank','noopener,noreferrer');
        else location.assign(action.dataset.chat);
      }catch{
        if(stillHere(token))say('Couldn’t check availability. Check your connection and try again.');
      }finally{
        if(stillHere(token)){
          action.innerHTML=label;
          action.disabled=false;
        }
      }
    };
    section.addEventListener('recheck',async()=>{
      if(!selected||preview||action.hidden)return;
      // The customer may have copied something else while away from the shop.
      copied.hidden=true;
      if(profile.hidden)return;
      const token=version;
      try{
        const valid=await verified(info,selected);
        if(stillHere(token)&&!valid)outdated();
      }catch{
        if(stillHere(token))say('Check your connection and try again.');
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

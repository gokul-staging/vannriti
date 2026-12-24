import {escape as e} from '../supabase/functions/studio/catalog.mjs';
import {parseRupees,priceKey,rupees} from '../supabase/functions/studio/prices.mjs';
import {art,btn,heading,icon,pill,when} from './ui.js';

const invalid='Enter a price above ₹0 with up to two decimal places, or leave it blank.';
const keyOf=input=>priceKey(input.dataset.price,input.dataset.size);
const fields=scope=>[...scope.querySelectorAll('input[data-price]')];

// This editor owns a separate versioned list. Nothing here is attached to
// state.catalog, whose contents can be staged for the public repository.
export class PriceEditor {
  constructor(book) {
    this.revision=book.revision;
    this.at=book.at;
    this.saved=new Map(book.entries.map(row=>[priceKey(row.look,row.size),row]));
    this.dirty=false;
  }
  tidy(input) {
    const amount=parseRupees(input.value);
    if(!Number.isNaN(amount))input.value=rupees(amount);
  }
  render({looks,sizes},src) {
    const labels=sizes.map(row=>row[0].trim());
    const unique=labels.every(Boolean)&&new Set(labels.map(s=>s.toLowerCase())).size===labels.length;
    const rows=unique?looks.map((look,i)=>{
      const name=e(look.name||'Untitled dress');
      return `<section class="price-row" data-price-row="${i}" aria-labelledby="price-title-${i}">
        <div class="price-identity">${art(look,src,'mini')}<div>
          <h2 id="price-title-${i}">${name}</h2>
          <small>${look.status==='live'?e(look.colour||look.type):pill(look.status)}</small>
        </div></div>
        <div class="price-controls">
          <div class="price-grid">${labels.map(size=>{
            const amount=this.saved.get(priceKey(look.id,size))?.paise;
            return `<label>${e(size)}
              <span class="rupee-field"><span aria-hidden="true">₹</span>
                <input type="text" inputmode="decimal" autocomplete="off" spellcheck="false"
                  aria-label="${name} size ${e(size)} price in rupees" placeholder="—"
                  data-price="${e(look.id)}" data-size="${e(size)}" value="${rupees(amount)}">
              </span></label>`;
          }).join('')}</div>
          ${btn('fill-prices','Fill empty sizes',null,'link-btn fill-prices','hidden')}
          <p class="price-error" hidden>${invalid}</p>
        </div>
      </section>`;
    }).join(''):'';
    return heading('Private','prices','Set the price of one piece in rupees. Only your Studio team can view and edit these prices.')+
      `<div class="price-toolbar">
        <div>${icon('lock')}<span id="price-count"></span>${this.at?`<span class="price-time">Saved ${e(when(this.at))}</span>`:''}</div>
        ${btn('page:prices','Reload prices','rotate','link-btn')}
      </div>
      <div class="panel price-list">${rows||(unique?'<p>Add a dress to your collection to set prices.</p>':
        `<p>Give every size a unique label in the size guide before setting prices.</p>${btn('page:sizes','Size guide','ruler','link-btn')}`)}</div>
      <p class="hint">Leave a price blank to keep it unset. Saving prices won’t publish your draft or change stock.</p>`;
  }
  // Keep entries that belong to a different saved draft or a hidden style.
  // Matching on the dress ID and size label prevents row reordering from
  // silently assigning an amount to another piece.
  update(work) {
    this.dirty=false;
    let count=0,total=0;
    for(const row of work.querySelectorAll('[data-price-row]')){
      const amounts=new Set();
      let blanks=0,errors=false;
      for(const input of fields(row)){
        const value=parseRupees(input.value);
        const bad=Number.isNaN(value);
        input.setCustomValidity(bad?invalid:'');
        input.setAttribute('aria-invalid',String(bad));
        if(value!==(this.saved.get(keyOf(input))?.paise??null))this.dirty=true;
        if(bad)errors=true;
        else if(value===null)blanks++;
        else {amounts.add(value);count++;}
        total++;
      }
      row.querySelector('.price-error').hidden=!errors;
      const fill=row.querySelector('.fill-prices');
      fill.hidden=errors||!blanks||amounts.size!==1;
      if(!fill.hidden){
        fill.dataset.amount=rupees([...amounts][0]);
        fill.textContent='Fill empty sizes with ₹'+fill.dataset.amount;
      }
    }
    work.querySelector('#price-count').textContent=total?count+' of '+total+' prices set':'Studio only';
  }
  fill(button) {
    const row=button.closest('[data-price-row]');
    const empty=fields(row).filter(input=>!input.value.trim());
    for(const input of empty)input.value=button.dataset.amount;
    empty[0]?.focus({preventScroll:true});
  }
  changes(work) {
    const next=new Map(this.saved);
    for(const input of fields(work)){
      if(!input.reportValidity())return null;
      const {price:look,size}=input.dataset;
      const paise=parseRupees(input.value);
      if(paise===null)next.delete(keyOf(input));
      else next.set(keyOf(input),{look,size,paise});
    }
    return {revision:this.revision,entries:[...next.values()]};
  }
}

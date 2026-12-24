import {check, originals} from './catalog.mjs';

// Prices are private, not catalog fields. A size follows its label even if
// the chart order changes. Blank fields are absent and amounts use paise.
export const priceKey = (look,size) => JSON.stringify([look,size]);

export function parseRupees(input) {
  if (!input.trim()) return null;
  const text=input.trim().replace(/^₹\s*/,'');
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})+,\d{3})(?:\.\d{1,2})?$/.test(text)) return NaN;
  const [whole,fraction='']=text.replaceAll(',','').split('.');
  const paise=Number(whole+fraction.padEnd(2,'0'));
  return Number.isSafeInteger(paise) && paise>0 ? paise : NaN;
}

export function rupees(paise) {
  if (paise==null) return '';
  const digits=String(paise).padStart(3,'0');
  return digits.slice(0,-2)+(digits.endsWith('00')?'':'.'+digits.slice(-2));
}

export function priceEntries(entries) {
  check(Array.isArray(entries),'Check the price list.');
  const seen=new Set();
  return entries.map(item=>{
    const {look,size,paise}=item??{};
    check(typeof look==='string' && (Object.hasOwn(originals,look) || /^look-[a-z0-9][a-z0-9-]{0,41}$/.test(look)),
      'Check the dress identifier.');
    check(typeof size==='string' && size.length>0 && size.length<=10 && size.trim()===size &&
      !/[\x00-\x1f\x7f]/.test(size),'Check the size label.');
    check(Number.isSafeInteger(paise) && paise>0,'Use a positive price with up to two decimal places.');
    const key=priceKey(look,size);
    check(!seen.has(key),'Each dress and size can have only one price.');
    seen.add(key);
    return {look,size,paise};
  });
}

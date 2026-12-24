// The Pages build runs against the same Git commit as the lookbook. Start with
// a fresh output and copy only the images and assets the current shop uses.
import {readFile,writeFile,mkdir,copyFile,rm} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {dirname} from 'node:path';
import {normalize,publicCatalog} from '../supabase/functions/studio/catalog.mjs';
import {renderShop,shopStock} from '../shop/view.mjs';

process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const out='dist/shop';
const catalog=publicCatalog(normalize(JSON.parse(await readFile('docs/catalog.json','utf8'))));
const assets=new Set([
  'brand/mark.svg','brand/wordmark.svg','brand/share.jpg','art/selvedge.svg','art/chintz.webp','art/grain.svg',
  'fonts/cormorant.woff2','fonts/cormorant-italic.woff2','fonts/dm-sans.woff2',
  'fonts/DM-Sans-OFL.txt','fonts/Cormorant-Garamond-OFL.txt','shop/shop.css'
].map(path=>'assets/'+path));
for(const look of catalog.looks){
  assets.add(look.photo);
  if(look.photo==='assets/looks/panithuli.webp')assets.add('assets/looks/panithuli-small.webp');
  if(catalog.site.ordersOpen) {
    assets.add(look.detail);
    for(const item of look.extra) assets.add(item.src);
  }
}
if(catalog.site.ordersOpen)assets.add('assets/shop/shop.js');
const html=renderShop(catalog);
await rm(out,{recursive:true,force:true});
await mkdir(out,{recursive:true});
for(const path of assets){
  await mkdir(dirname(out+'/'+path),{recursive:true});
  await copyFile('docs/'+path,out+'/'+path);
}
await writeFile(out+'/index.html',html);
await writeFile(out+'/stock.json',JSON.stringify(shopStock(catalog))+'\n');
await copyFile('shop/_headers',out+'/_headers');
await writeFile(out+'/404.html','<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Vannriti</title><p>This page has moved. <a href="/">Return to the Vannriti shop</a></p></html>\n');
console.log('Built '+out+' with '+catalog.looks.length+' pieces. Instagram orders are '+(catalog.site.ordersOpen?'open':'paused')+'.');

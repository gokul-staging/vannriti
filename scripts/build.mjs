import {build} from 'esbuild';
import {readFile,writeFile,copyFile} from 'node:fs/promises';
import {renderSite} from '../supabase/functions/studio/render.mjs';
import {normalize, publicCatalog, media} from '../supabase/functions/studio/catalog.mjs';
import {pretty} from '../supabase/functions/studio/publisher.mjs';
import {access} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';

process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const catalog=publicCatalog(normalize(JSON.parse(await readFile('docs/catalog.json','utf8'))));
for(const file of media(catalog)) await access('docs/'+file);
await writeFile('docs/catalog.json',pretty(catalog));
await writeFile('docs/index.html',renderSite(catalog));
await build({entryPoints:['studio/main.js'],bundle:true,format:'esm',platform:'browser',
  target:['es2022','safari16'],supported:{'template-literal':false},
  minify:true,legalComments:'inline',outfile:'docs/admin/studio.js'});
await copyFile('node_modules/@supabase/auth-js/LICENSE','docs/admin/AUTH-LICENSE.txt');
console.log('Compiled the static lookbook and Vannriti Studio.');

import {fileURLToPath} from 'node:url';
import sharp from 'sharp';

const asset=name=>fileURLToPath(new URL('../art/desk/'+name,import.meta.url));
const result=await sharp(asset('background.jpg')).resize({width:2048,withoutEnlargement:true})
  .webp({quality:82,effort:5}).toFile(asset('background-web.webp'));
console.log('Web background · '+result.width+' × '+result.height+' · '+result.size+' bytes');

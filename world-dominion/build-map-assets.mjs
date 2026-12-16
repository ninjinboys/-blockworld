import {readFile,writeFile,mkdir} from 'node:fs/promises';
const html=await readFile(new URL('./index.html',import.meta.url),'utf8');
const js=html.split('<script>')[1].split('</script>')[0];
const countries=js.slice(js.indexOf('const COUNTRIES='),js.indexOf(';\nlet DATA=')+1);
const jp=js.slice(js.indexOf('const JP_NAMES='),js.indexOf('const CAPITALS='));
const geom=js.slice(js.indexOf('function simplifyRing('),js.indexOf('let labelTimer='));
const build=new Function(countries+'\n'+jp+'\n'+geom+'\nreturn raw=>buildProvinces(raw.features,COUNTRIES)')();
const source=process.argv[2];
const raw=JSON.parse(await readFile(source,'utf8'));const regions=build(raw);if(regions.length<1000)throw Error('Invalid province count');
const assets=new URL('./assets/',import.meta.url);await mkdir(assets,{recursive:true});
// Split the detailed outlines from the immediately required geometry.
const detail={};const compact=regions.map(({detailPath,...d})=>{if(detailPath)(detail[d.country]??={})[d.id]=detailPath;return d});
await writeFile(new URL('admin1-packed-v1.json',assets),JSON.stringify(compact));
for(const [code,paths] of Object.entries(detail))await writeFile(new URL('detail-'+code+'-v1.json',assets),JSON.stringify(paths));
console.log('Prepared',regions.length,'regions');

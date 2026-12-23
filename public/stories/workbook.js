/* Local Office Open XML reader for rectangular label + number tables.
   No macros, external connections or formulas are executed. */
async function readWorkbook(file){
 if(file.size>3000000)throw Error('Choose an XLSX file under 3 MB.');
 const bytes=new Uint8Array(await file.arrayBuffer()),view=new DataView(bytes.buffer);
 const u16=i=>view.getUint16(i,true),u32=i=>view.getUint32(i,true);
 const decoder=new TextDecoder('utf-8',{fatal:true});
 let end=bytes.length-22;
 while(end>=Math.max(0,bytes.length-65557)&&u32(end)!==0x06054b50)end--;
 if(end<0||u32(end)!==0x06054b50||u16(end+10)>500)throw Error('Unsupported or damaged workbook.');
 const files=new Map();
 for(let i=0,p=u32(end+16);i<u16(end+10);i++){
  if(u32(p)!==0x02014b50)throw Error('Invalid workbook directory.');
  const name=decoder.decode(bytes.subarray(p+46,p+46+u16(p+28)));
  files.set(name,{method:u16(p+10),packed:u32(p+20),size:u32(p+24),offset:u32(p+42),crc:u32(p+16)});
  p+=46+u16(p+28)+u16(p+30)+u16(p+32);
 }
 async function xml(name){
  const f=files.get(name);
  if(!f||f.size>2500000||![0,8].includes(f.method)||u32(f.offset)!==0x04034b50)throw Error('Unsupported workbook part. Save the table as CSV.');
  const start=f.offset+30+u16(f.offset+26)+u16(f.offset+28);
  let data=bytes.subarray(start,start+f.packed);
  if(f.method===8){
   const stream=new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
   const reader=stream.getReader();data=new Uint8Array(f.size);
   let pos=0;
   for(;;){
    const {value,done}=await reader.read();if(done)break;
    if(pos+value.length>f.size){await reader.cancel();throw Error('Workbook exceeds declared size.')}
    data.set(value,pos);pos+=value.length;
   }
   if(pos!==f.size)throw Error('Incomplete workbook.');
  }
  let crc=-1;
  for(const byte of data){crc^=byte;for(let n=0;n<8;n++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}
  if((~crc>>>0)!==f.crc)throw Error('Damaged spreadsheet data.');
  const raw=decoder.decode(data);
  if(/<!DOCTYPE|<!ENTITY/i.test(raw))throw Error('Unsupported XML declaration.');
  const doc=new DOMParser().parseFromString(raw,'application/xml');
  if(doc.querySelector('parsererror'))throw Error('Unreadable workbook XML.');
  return doc;
 }
 const workbook=await xml('xl/workbook.xml');
 const sheet=Array.from(workbook.querySelectorAll('sheet')).find(s=>!s.hasAttribute('state')||s.getAttribute('state')==='visible');
 if(!sheet)throw Error('No visible worksheet.');
 const rel=await xml('xl/_rels/workbook.xml.rels');
 const target=Array.from(rel.querySelectorAll('Relationship')).find(r=>r.getAttribute('Id')===sheet.getAttribute('r:id'))?.getAttribute('Target');
 if(!target||! /^(\/xl\/)?worksheets\/[a-z0-9_-]+\.xml$/i.test(target))throw Error('Cannot locate the first visible sheet.');
 const sheetXML=await xml(target.startsWith('/')?target.slice(1):'xl/'+target);
 const strings=files.has('xl/sharedStrings.xml')?Array.from((await xml('xl/sharedStrings.xml')).querySelectorAll('si'),s=>s.textContent):[];
 const result=[];
 for(const row of sheetXML.querySelectorAll('row')){
  const cells=[];
  for(const c of row.querySelectorAll('c')){
   if(c.querySelector('f'))throw Error('Convert formulas to values before import.');
   const text=c.querySelector('v,is')?.textContent;
   if(text==null)continue;
   const ref=c.getAttribute('r')||'';
   if(!/^[A-Y][0-9]+$/.test(ref))throw Error('Use up to 25 columns starting in A.');
   const type=c.getAttribute('t')||'n';
   if(!['n','s','inlineStr','str'].includes(type))throw Error('Only text and numeric cells are supported.');
   const value=type==='s'?strings[Number(text)]:text;
   if(value==null||/[\r\n\t]/.test(value))throw Error('Use single-line labels and values.');
   cells[ref.charCodeAt(0)-65]=value;
  }
  if(cells.length)result.push(cells.join('\t'));
  if(result.length>101)throw Error('Use up to 100 data rows and one header row.');
 }
 return {sheet:sheet.getAttribute('name'),text:result.join('\n')};
}
function parsePeriods(raw){
 const rows=raw.trim().split(/\r?\n/);
 const tab=rows[0].includes('\t');
 if(!tab&&rows.some(r=>r.includes('"')))return null;
 const cells=rows.map(row=>row.split(tab?'\t':',').map(c=>c.trim()));
 if(cells[0].length<3)return null;
 const [head,...records]=cells,periods=head.slice(1);
 if(records.length<2||records.length>100||periods.length>24||periods.some(p=>!p||p.length>32)||new Set(periods).size!==periods.length||records.some(r=>r.length!==head.length||r.slice(1).some(v=>!/^\d+(\.\d{1,2})?$/.test(v)||Number(v)>1e9)))throw Error('Use a header with 2–24 unique periods and 2–100 complete numeric rows.');
 const labels=records.map(r=>r[0]);
 if(labels.some(l=>!l||l.length>60)||new Set(labels).size!==labels.length)throw Error('Use short, unique row labels.');
 return {labels,periods,series:periods.map((_,i)=>records.map(r=>Number(r[i+1])))};
}

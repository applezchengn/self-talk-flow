export async function readMaterial(file) {
  if(file.size>8*1024*1024)throw new Error('文件请控制在 8 MB 以内。');
  const ext=file.name.split('.').pop().toLowerCase();let text='';
  if(['txt','md','csv'].includes(ext))text=await file.text();
  else if(ext==='pdf') {
    let pdfjs;try{pdfjs=await import('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs');}catch{throw new Error('PDF 解析器加载失败。联网后重试，或直接粘贴简历文字。');}
    pdfjs.GlobalWorkerOptions.workerSrc='https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs';
    const doc=await pdfjs.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false}).promise;
    try{if(doc.numPages>60)throw new Error('请上传不超过 60 页的资料。');for(let i=1;i<=doc.numPages;i++){const page=await doc.getPage(i);const content=await page.getTextContent();text+=content.items.map(x=>x.str+(x.hasEOL?'\n':' ')).join('')+'\n';}}finally{await doc.destroy();}
  } else if(ext==='docx')text=await readDOCX(await file.arrayBuffer());
  else throw new Error('支持 PDF、DOCX、TXT、Markdown 和 CSV 文件。');
  if(text.trim().length<10)throw new Error('没有读取到足够文字。扫描版 PDF 请先 OCR，或粘贴文字。');
  if(text.length>60000)throw new Error('资料超过 60,000 字，请拆分或精简后上传。');
  return text.trim();
}

export async function readDOCX(buffer) {
  const data=new DataView(buffer);const bytes=new Uint8Array(buffer);let end=-1;
  for(let p=buffer.byteLength-22;p>=Math.max(0,buffer.byteLength-65558);p--){if(data.getUint32(p,true)===0x06054b50){end=p;break;}}
  if(end<0)throw new Error('不是有效的 DOCX 文件。');
  let at=data.getUint32(end+16,true);const count=data.getUint16(end+10,true);if(count>5000)throw new Error('DOCX 文件过于复杂。');
  for(let i=0;i<count;i++){
    if(data.getUint32(at,true)!==0x02014b50)throw new Error('DOCX 目录损坏。');
    const method=data.getUint16(at+10,true),size=data.getUint32(at+20,true),uncompressed=data.getUint32(at+24,true),nameLen=data.getUint16(at+28,true),extra=data.getUint16(at+30,true),comment=data.getUint16(at+32,true),local=data.getUint32(at+42,true);
    const name=new TextDecoder().decode(bytes.slice(at+46,at+46+nameLen));
    if(name==='word/document.xml'){
      if(uncompressed>4*1024*1024)throw new Error('DOCX 内容过大，请精简。');
      const offset=local+30+data.getUint16(local+26,true)+data.getUint16(local+28,true);const chunk=bytes.slice(offset,offset+size);
      let xml;if(method===0)xml=new TextDecoder().decode(chunk);else if(method===8){const stream=new Blob([chunk]).stream().pipeThrough(new DecompressionStream('deflate-raw'));const reader=stream.getReader();const out=[];let total=0;while(true){const {value,done}=await reader.read();if(done)break;total+=value.length;if(total>4*1024*1024){await reader.cancel();throw new Error('DOCX 解压内容过大。');}out.push(value);}xml=await new Blob(out).text();}else throw new Error('不支持此 DOCX 压缩格式。');
      const doc=new DOMParser().parseFromString(xml,'application/xml');if(doc.querySelector('parsererror'))throw new Error('DOCX 文字解析失败。');
      return [...doc.getElementsByTagName('w:p')].map(p=>[...p.getElementsByTagName('w:t')].map(t=>t.textContent).join('')).join('\n');
    }
    at+=46+nameLen+extra+comment;
  }
  throw new Error('DOCX 中没有正文。');
}

// Separate from the profile and all exports. IndexedDB can clone a non-exportable CryptoKey.
function withVault(operation){
  return new Promise((resolve,reject)=>{
    const open=indexedDB.open('talk-flow-connections',1);
    open.onupgradeneeded=()=>open.result.createObjectStore('devices');
    open.onerror=open.onblocked=()=>reject(new Error('本机密钥库不可用'));
    open.onsuccess=()=>{
      const db=open.result;
      try{
        const tx=db.transaction('devices','readwrite');
        const request=operation(tx.objectStore('devices'));
        tx.oncomplete=()=>resolve(request.result);
        tx.onabort=()=>reject(tx.error);
      }catch(err){reject(err);}finally{db.close();}
    };
  });
}
function vaultScope(){
  return location.protocol==='file:'?location.pathname:new URL('.',location.href).pathname;
}
function vaultContext(record){
  return new TextEncoder().encode(JSON.stringify([vaultScope(),record.provider,record.model,record.direct,record.thinking]));
}
export async function sealConnection({key,provider,model,direct,thinking}){
  const aes=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
  const record={provider,model,direct:!!direct,thinking:!!thinking,aes,iv:crypto.getRandomValues(new Uint8Array(12))};
  record.cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv:record.iv,additionalData:vaultContext(record)},aes,new TextEncoder().encode(key));
  return record;
}
export async function unsealConnection(record){
  const {provider,model,direct,thinking,aes,iv,cipher}=record;
  const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:vaultContext(record)},aes,cipher);
  return {provider,model,direct,thinking,key:new TextDecoder().decode(bytes)};
}
export async function saveDeviceConnection(settings){
  const record=await sealConnection(settings);
  await withVault(store=>store.put(record,vaultScope()));
}
export async function readDeviceConnection(){
  if(typeof indexedDB==='undefined')return null;
  const record=await withVault(store=>store.get(vaultScope()));
  return record?unsealConnection(record):null;
}
export async function forgetDeviceConnection(){
  if(typeof indexedDB!=='undefined')await withVault(store=>store.delete(vaultScope()));
}

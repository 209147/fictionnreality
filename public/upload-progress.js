// Upload at most two modest files concurrently. Large originals remain serial
// to avoid excessive memory pressure, and successful files preserve selection order.
export function uploadBatches(files){
 const batches=[];
 for(let i=0;i<files.length;){
  const first=files[i++],second=files[i];
  if(second&&first.size+second.size<=12_000_000){batches.push([first,second]);i++;}
  else batches.push([first]);
 }
 return batches;
}
export async function uploadInOrder(files,upload,onBatch,onProgress){
 const total=files.reduce((sum,file)=>sum+file.size,0),done=new Map();let completed=0,failed=[];
 for(const batch of uploadBatches(files)){
  const results=await Promise.allSettled(batch.map(file=>upload(file,loaded=>{
   done.set(file,Math.max(done.get(file)||0,Math.min(file.size,loaded)));
   onProgress([...done.values()].reduce((a,b)=>a+b,0),total,completed,files.length);
  })));
  const success=[];
  results.forEach((result,i)=>{
   const file=batch[i];completed++;done.set(file,file.size);
   if(result.status==="fulfilled")success.push(result.value);
   else failed.push({name:file.name,error:result.reason?.message||"上傳失敗"});
  });
  if(success.length)onBatch(success);
  onProgress([...done.values()].reduce((a,b)=>a+b,0),total,completed,files.length);
 }
 return failed;
}

export async function register(){
  if(process.env.NEXT_RUNTIME==='nodejs' && process.env.BLUPAL_API_KEY){
    const {pollBlu,bluMode}=await import('./server/blupal');
    if(!bluMode())return;
    let running=false;
    setInterval(async()=>{
      if(running)return;
      running=true;
      try{await pollBlu();}catch{console.warn('BluPal polling unavailable');}finally{running=false;}
    },30000).unref();
  }
}

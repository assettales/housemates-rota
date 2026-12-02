window.__boot=0;setTimeout(function(){if(window.__boot)return;var rr="";try{rr=sessionStorage.getItem("rr")}catch(e){}
if(rr){var a=document.getElementById("app");if(a){a.innerHTML='<div style="padding:30vh 20px;text-align:center"><p>Could not load the app.</p><button id="rl" style="padding:14px 28px;font-size:16px;border-radius:14px;border:0;background:#0d9488;color:#fff">Reload</button></div>';var b=document.getElementById("rl");if(b)b.onclick=function(){location.reload()}}return}
try{sessionStorage.setItem("rr","1")}catch(e){}
(async function(){try{var rs=await navigator.serviceWorker.getRegistrations();for(var r of rs)await r.unregister();for(var k of await caches.keys())await caches.delete(k)}catch(e){}location.replace(location.pathname+"?r="+Date.now())})()},10000);

/* Previews and copies of the site have no data folder, so they read the published one. */
(()=>{
 const live='https://dsmichaud.github.io/climate/',native=self.fetch.bind(self);
 if(self.location.href.startsWith(live))return;
 self.fetch=async(url,options)=>{
  if(typeof url!=='string'||!url.startsWith('../data/'))return native(url,options);
  const own=await native(url,options).catch(()=>null);
  return own?.ok?own:native(live+url.slice(3),options&&{signal:options.signal})
 }
})();

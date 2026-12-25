'use strict';
const assert=require('node:assert/strict');
const {bulletin,region}=require('../now-products.js');
const base={issuingOffice:'KGYX',productCode:'AFD',issuanceTime:'2026-12-25T09:00:00Z',id:'a'};
const latest={...base,issuanceTime:'2026-12-25T11:51:00Z',id:'b'};
const rows=[base,{...latest,issuingOffice:'KBOX',id:'c'},latest,{...base,productCode:'CLI'}];
const mock=(detail)=>async url=>({ok:true,json:async()=>url.endsWith('/locations/GYX')?{'@graph':rows}:
  url.endsWith('/b')?detail:null});
(async()=>{
  assert.equal((await bulletin('GYX',mock({...latest,productText:'Example discussion'}))).id,'b');
  await assert.rejects(bulletin('GYX',mock({...latest,issuingOffice:'KBOX',productText:'Wrong office'})));
  await assert.rejects(bulletin('GYX',mock({...latest,productText:''})));
  await assert.rejects(bulletin('XYZ/',mock(latest)));
  assert.equal(region({lat:43.2,lon:-71.5})[1],'SECTOR/ne');
  assert.equal(region({lat:25.8,lon:-80})[1],'SECTOR/se');
  assert.equal(region({lat:33,lon:-112})[1],'CONUS');
  assert.equal(region({lat:21,lon:-157})[1],'FD');
  console.log('Local discussion selection and satellite regions passed.');
})().catch(e=>{console.error(e);process.exitCode=1});

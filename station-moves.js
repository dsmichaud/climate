// Station moves and changes near the station, for every U.S. station, from the remarks in NOAA's station history (HOMR).
// Read by hand on 2027-01-01 and 02 for 2,964 stations; checkup/README.md, "Station moves", says how to read them again.
//     StationMoves.history('KMHT')   // plain sentences about moves, for any station
//     StationMoves.near('KBWI')      // [[when, what]] about buildings, trees and pavement nearby
(()=>{
  'use strict';
  // [when, how far, unit, which way, what else, when in words]. Inexact dates carry a year only, or words in the last place.
  const AUTO='when the automated station began';
  const MOVES={
    K2WX:[['1988-11-01',22.9,'mi','north','from the old Redig site']],
    K9V9:[['1981-05-01',0,'','','to the new municipal airport']],
    KACY:[['1994',0,'','','before the automated station officially began in 1995']],
    KADS:[['2007-03-13',264,'ft','northwest']],
    KAGC:[['1999-02-03',1880,'ft','northeast',AUTO]],
    KAKR:[['1999-05-19',1670,'ft','south',AUTO]],
    KANJ:[['1997-01-01',1000,'ft','east-northeast',AUTO]],
    KANW:[['1984-11-26',0,'','','to a new administration building']],
    KAPA:[['1986-10-28',0,'','','to a new control tower']],
    KAPN:[['1953-05-13',1.5,'mi','north','to the county airport'],['1957-04-27',.5,'mi','south']],
    KARA:[['2007-12-01',5,'mi','northwest','back to its original site']],
    KATT:[['1999-07-26',0,'','','from Mueller Airport to Camp Mabry']],
    KAVL:[['1996-06-01',1500,'ft','south',AUTO]],
    KBAF:[['1998-08-05',1628,'ft','northeast',AUTO]],
    KBFD:[['1996-12-02',1283,'ft','southeast',AUTO]],
    KBFF:[['1997-11-25',.9,'mi','west-northwest']],
    KBGR:[['2009-08',30,'ft','northwest']],
    KBKE:[['1949-02-10',.3,'mi','east']],
    KBML:[['1995-04-28',0,'','south-southeast',AUTO]],
    KBNA:[['2009-07-23',3612,'ft','south']],
    KBOS:[['1987-05-13',.3,'mi','south']],
    KBZN:[['1943-05-15',1,'mi','southeast','to Gallatin Field'],['1950-03-21',200,'ft','east']],
    KCAD:[['1961-06-01',2.9,'mi','west-southwest'],['1962-05-11',3.4,'mi','south-southeast'],['1962-11-01',4.8,'mi','northeast'],['1963-01-04',.8,'mi','south-southeast']],
    KCAR:[['2006-09-15',0,'','']],
    KCHO:[['1998-11-18',2149,'ft','northwest',AUTO]],
    KCKB:[['1998-08-12',2700,'ft','northeast',AUTO]],
    KCLE:[['',1.1,'mi','southeast','','before the automated station began']],
    KCLT:[['2023-03-29',1,'mi','south-southwest','to make room for a runway']],
    KCMH:[['1996-02',1.5,'mi','south-southeast'],['2013-08',1538,'ft','south','because of runway construction']],
    KCQT:[['2024-05-20',4.2,'mi','northeast','from the University of Southern California to a site near Dodger Stadium']],
    KCSV:[['2010-08-19',1100,'ft','south']],
    KCVG:[['1995-10-01',.75,'mi','south',AUTO]],
    KCXY:[['2000-10-11',870,'ft','south-southwest',AUTO]],
    KDAY:[['1995-11-01',.5,'mi','west',AUTO]],
    KDMH:[['2022-08-15',169,'ft','east-southeast','because of construction']],
    KDSM:[['2022-09-15',1505,'ft','northwest']],
    KDTN:[['2016-02-29',1240,'ft','south-southwest','because buildings were going up around it']],
    KDUJ:[['2000-06-14',2297,'ft','southeast',AUTO]],
    KELM:[['1997-12-17',3025,'ft','southwest',AUTO],['2017-08-26',87,'ft','west-northwest','because of taxiway construction']],
    KEWB:[['2003-10-10',1605,'ft','north-northwest']],
    KEWN:[['1997-09-12',704,'ft','east-northeast',AUTO]],
    KEYW:[['2004-10-22',4,'ft','north'],['2010-01-20',.25,'mi','northwest','to a more open side of the airport']],
    KFCM:[['2000-07-01',2240,'ft','north-northwest']],
    KFDY:[['2000-08-16',2674,'ft','south-southeast',AUTO]],
    KFLD:[['',.25,'mi','west','','on a date NOAA does not give']],
    KFLG:[['',0,'','','','at some time before July 2004']],
    KFLL:[['2017-11-10',.71,'mi','northwest','to the other side of the airport']],
    KGCK:[['1960-11-18',3000,'ft','north']],
    KGEG:[['2004-05-11',250,'ft','north-northwest']],
    KGMU:[['1999-04-28',655,'ft','southeast',AUTO]],
    KGNR:[['2001-12-05',10330,'ft','east-northeast','to the airport'],['2017-07-25',115,'ft','northeast','to stop frost from heaving its base']],
    KGRB:[['1994-04-05',990,'ft','north']],
    KGSP:[['2019-12-02',1.5,'mi','north-northeast','because of construction']],
    KHFD:[['1997-05-15',.3,'mi','north-northeast',AUTO]],
    KHLG:[['1998-03-25',4224,'ft','',AUTO]],
    KHVN:[['2001-11-14',.68,'mi','south-southeast',AUTO]],
    KILM:[['1951-10-02',3.1,'mi','northeast','to the airport']],
    KINT:[['1998-12-02',1729,'ft','southeast',AUTO]],
    KJXN:[['2017-08-17',.3,'mi','east-northeast']],
    KLAN:[['2004-09-14',1.1,'mi','west-southwest','except for the wind sensor, which stayed']],
    KLAS:[['2001-11-27',3500,'ft','southwest','because the airport was growing']],
    KLEB:[['1998-05-13',1500,'ft','southeast',AUTO]],
    KLUK:[['1997-08-13',3800,'ft','east-northeast',AUTO]],
    KMGW:[['1999-01-06',1.16,'mi','north-northwest',AUTO]],
    KMHT:[['2022-08-04',2838,'ft','southeast']],
    KMPO:[['2017-11-01',893,'ft','southeast','because a pond was being built beside it']],
    KMPV:[['2010-11-30',22,'ft','southwest']],
    KMSS:[['2000-09-13',1520,'ft','west',AUTO]],
    KMSY:[['2016-11-09',1.4,'mi','west-northwest','to the other side of the runways']],
    KMVL:[['2017-09-28',.22,'mi','south-southeast']],
    KN60:[['1991-07-16',19.8,'mi','east-southeast','from Roseglen']],
    KORD:[['2023-09-15',2.4,'mi','south']],
    KORH:[['2008-07',40,'ft','northwest']],
    KOWD:[['1998-06-03',2000,'ft','northeast',AUTO]],
    KPBG:[['2007',0,'','','from the old county airport to the former air base']],
    KPIB:[['1974-07-01',0,'','','from the Laurel airport']],
    KPKB:[['',0,'','','','at some time before July 2011']],
    KPNS:[['2022-03-17',805,'ft','south-southeast']],
    KPUB:[['2011-08-09',.4,'mi','west']],
    KRAL:[['2007-07-05',0,'','','and sent nothing until July 2008']],
    KRFD:[['2023-06-01',.3,'mi','east-southeast']],
    KSAV:[['2008',0,'','','','between March 2008 and September 2009']],
    KSBY:[['2001-05-09',.56,'mi','north-northeast',AUTO]],
    KSGU:[['',0,'','','','around 2008']],
    KSHV:[['1952-07-06',7.6,'mi','south-southwest','from the downtown airport']],
    KSTP:[['2007-10-16',325,'ft','northwest','because a dike was being built along the river']],
    KTDZ:[['1997-12-17',1250,'ft','northeast',AUTO]],
    KTVF:[['1971-06-30',3.3,'mi','north']],
    KXWA:[['2019-10-25',7.5,'mi','northwest','when this airport replaced the old one']],
    KYNG:[['1995-09',.5,'mi','northwest',AUTO]],
    PAKT:[['1997-05-23',2.9,'mi','northwest',AUTO]],
    PAYA:[['1997-11-01',2440,'ft','south-southeast',AUTO]],
    PHNL:[['1998-08-06',.5,'mi','east-northeast']]};
  // What the remarks say was built, cut down or grown near the station. NOAA does this for few stations.
  const NEAR={
    KAMG:[['May 2026','The station was off while a new terminal was being built.']],
    KATT:[['2011','A survey called the spot marginal at best, with one tree crowding the instruments.']],
    KAVP:[['2010 to 2011','A new control tower was built 286 feet east-northeast of the station and a parking lot 150 feet to the east. The land had been woods.']],
    KBFD:[['By 2020','Trees on the edge of the airport had grown.']],
    KBWI:[['2015 to 2017','Structures were built just southwest of the station.'],['2018 to 2019','A large air freight terminal was built about 650 feet to the south, on what had been an open field.'],['2019','The runway just to the south was repaved in dark black. It had faded by April 2022.']],
    KCRW:[['By May 2007','Trees near the station were removed.']],
    KCZZ:[['November 2020','The station closed because of construction at the site.']],
    KDMH:[['June 2020','The station was taken down for construction at the site. It was set up again in August 2022.']],
    KDTN:[['By 2016','New structures were closing in on the station before it was moved.']],
    KEKA:[['By August 2009','Trees near the station were trimmed.']],
    KELM:[['By 2023','A taxiway used by private hangars runs about 100 feet east-northeast of the station.']],
    KEYW:[['Before 2010','A new terminal blocked east and south winds at the old spot, and very high tides flooded it.']],
    KLGA:[['By March 2003','A new building went up near the station.']],
    KMSY:[['2016','Airport construction changed the station’s surroundings and may have affected its temperatures before it was moved that November.']],
    KMVL:[['Before September 2017','The station stood 19 feet from a paved two-lane road.']],
    KOQT:[['By 2016','Parking lots had come to surround the station, the nearest 15 feet away. NOAA says this has affected its readings.']],
    KORF:[['2014 to 2018','Paved ground spread just northeast of the station.']],
    KRDU:[['June 2010','The parking pad near the station was painted white.']],
    TJSJ:[['2006 to 2008','A taxiway was built 30 feet from the station.']]};
  // Stations whose remarks say the automated station has not moved: since when, and the year of the remark.
  const STAYED='ABE,1995-11,2023 ACY,1995-09,2023 AGS,1994-05,2023 AKQ,1997-10,2022 ALB,1995-08,2023 AQW,1995-06,2023 ART,2001-01,2022 AUG,2001-01,2023 BAF,1998-08, '+
    'BDL,1996-04,2022 BFD,1996-12,2023 BGM,1995-11,2022 BKW,1996-02,2022 BLF,2000-11,2022 BOS,1996-04,2022 BTV,1996-02,2023 BUF,1995-12,2022 '+
    'BWI,1996-04,2023 CAE,1995-12,2022 CHS,1995-10,2022 CON,1996-03,2023 CRE,1999-06,2022 CVG,1995-10,2022 CXY,2000-10, DAN,2000-08,2022 DAY,1995-11,2023 '+
    'DCA,1998-02,2023 DDH,1998-12,2023 DYL,1999-07,2023 EKN,1996-05,2022 ELM,2017-08-26,2023,1 ERI,1995-10,2023 EWN,1997-09,2022 FLO,1999-04,2022 '+
    'FWN,2000-10,2023 GED,1997-10,2023 GFL,2001-07,2023 GMU,1999-04, GSO,1995-10,2022 HFD,2004,2023,1 HKY,1997-09,2022 HPN,2001-04,2023 HSE,1995-07,2022 '+
    'HTS,1996-09, HVN,2001-11, IAD,1996-05,2023 ILG,1994-10,2023 ILM,1995-11,2022 INT,1998-12, IPT,1995-09,2023 ISP,1999-08,2023 JFK,1996-05,2023 '+
    'LBT,1998-09,2022 LGA,1996-05,2023 LUK,1997-08,2023 LYH,1996-08,2022 MDT,2000-12,2023 MGW,1999-01,2022 MIV,1999-02,2023 MKG,1996-05,2022 '+
    'MPV,2010-11-30,2023,1 MRB,2000-11,2023 MRH,1999-04,2022 ORF,1996-03,2022 OWD,1998-06, PHL,1995-12,2023 PNE,1996-05,2023 POU,2000-09,2023 '+
    'PSF,1999-01,2023 PTW,1999-03,2023 PVD,1995-09,2022 PWM,1994-08,2023 RDG,1999-02,2023 RDU,1996-02,2022 RIC,1995-10,2022 ROA,1996-05,2022 '+
    'ROC,1996-07,2022 SMQ,1999-06,2023 SYR,1993-11,2022 TOL,1995-12,2023 TTN,1998-03,2023 VAY,1997-11,2023 YNG,1995-09,2023';
  // Every other station with remarks. A three-letter name is short for K and the name.
  const NOTED='0J4 12N 1H2 1J0 2WX 40B 48I 4CR 4HV 5T6 6R6 79J 87Q 8D3 9V9 AAF AAO AAT ABE ABI ABQ ABR ABY ACB ACK ACT ACV ACY ADG ADM ADS ADU AEJ AEL AEX AFJ AFK '+
    'AFN AFW AGC AGS AHN AIA AJO AKH AKO AKQ AKR ALB ALI ALK ALM ALO ALS ALW AMA AMG AMW ANB AND ANE ANJ ANW AOH AOO APA APC APF APG APN AQV AQW ARA ARB '+
    'ARG ARR ART ASD ASE ASG ASH AST ASX ATL ATT ATY AUG AUH AUN AUO AUS AUW AVL AVP AVX AWH AWM AXN AYS AZO BAB BAF BAM BAZ BBW BCE BCR BDE BDL BDR BED '+
    'BEH BFD BFF BFI BFL BFM BGD BGM BGR BHB BHK BHM BID BIE BIH BIL BIS BIV BJI BJJ BKB BKE BKF BKL BKT BKV BKW BLF BLH BLI BLM BLU BLV BMG BMI BML BMQ '+
    'BNA BNO BOI BOS BPI BPK BPT BRD BRL BRO BSM BTA BTL BTM BTR BTV BUF BUO BUR BUY BVE BVI BVN BVO BVS BVY BWG BWI BYG BYI BYS BZN CAD CAE CAG CAK CAO '+
    'CAR CCR CDC CDD CDJ CDR CDS CDW CEC CEF CEU CEW CEZ CFV CGI CGZ CHA CHO CHS CIC CID CIR CKB CKV CLE CLK CLL CLM CLT CMA CMH CMI CMX CNK CNM CNO CNU '+
    'CNY COD COE CON COS COT COU CPR CPS CQC CQT CQV CQX CRE CRG CRP CRQ CRS CRW CSG CSM CSV CTB CTY CUB CUT CVG CWI CXO CXY CYS CZD CZZ D07 DAB DAG DAL '+
    'DAN DAW DAY DBQ DCA DCU DDC DDH DEC DEN DEQ DET DEW DFI DFW DGW DHN DHT DIK DJT DKK DLH DLN DLS DMH DMN DMO DNL DPA DRA DRI DRO DRT DSM DSV DTA DTL '+
    'DTN DTO DTS DTW DUG DUJ DVL DVN DVT DWH DXR DYL DYR EAT EAU ECG ECP ECU EDW EED EEN EEO EET EFK EGE EHA EKA EKM EKN EKO EKY ELD ELK ELM ELN ELO ELP '+
    'ELY ELZ EMP END ENV ENW EPH EQY ERI ESC ESF EST EUF EUG EUL EVV EVW EWB EWN EWR EYE EYW FAR FAT FAY FBL FCH FCM FCS FDR FDY FFC FFM FFT FFZ FHR FHU '+
    'FIG FIT FLD FLG FLL FLO FMN FMY FNB FNL FNT FOE FOK FPR FRG FRI FSD FSM FST FTG FTW FTY FUL FVE FWA FWN FWS FXE FYV FZY GAG GAI GBN GCC GCK GCN GDP '+
    'GED GEG GEY GEZ GFA GFK GFL GGG GGI GGW GIF GJT GKJ GKT GKY GLD GLH GLR GLS GMU GNA GNG GNR GNT GNV GOK GON GPI GPT GRB GRD GRI GRK GRR GSB GSH GSO '+
    'GSP GTF GUP GUY GVL GVW GWO GYR GZH HAO HBG HBR HDE HDO HEI HEY HFD HGR HHR HIB HIE HIO HJH HJO HKA HKS HKY HLC HLG HLN HLR HMS HOB HON HOT HOU HPN '+
    'HQM HRI HRL HRO HSE HSI HSV HTL HTS HUF HUL HUM HUT HVE HVN HVR HWD HWO HWV HYA HYR HYX HZY IAD IAG IAH IBM ICR ICT IDA IEN IGM IGX IJD ILE ILG ILM '+
    'ILN IML IMT IND INJ INK INL INT INW IOW IPL IPT IRK ISN ISO ISP ISW ITR IWA IWI IXD IZG JAN JAX JBR JCT JDN JEF JER JFK JKL JLN JMS JOT JST JXN JYR '+
    'LAA LAF LAN LAR LAS LAW LAX LBB LBF LBT LBX LCG LCH LEB LEE LEX LFI LFK LFT LGA LGB LGU LHQ LHX LIC LIT LKV LLJ LLQ LMT LND LNK LNN LNR LNS LOL LOR '+
    'LOT LOU LOZ LPC LPR LRD LSE LUK LVJ LVK LVM LVS LWC LWD LWM LWS LWT LWV LXN LXT LXV LYH LZK M19 MAE MAF MAI MBG MBS MCB MCE MCI MCK MCN MCO MCW MDH '+
    'MDT MDW MEB MEH MEI MEM MFD MFE MFI MFR MGJ MGM MGW MGY MHE MHK MHS MHT MHV MIA MIC MIE MIV MIW MKC MKE MKG MKL MKO MKT MLB MLC MLD MLE MLF MLI MLP '+
    'MLS MLT MLU MMH MMK MMV MNN MOB MOD MOR MOT MPO MPR MPV MQE MQI MQY MRB MRF MRH MRY MSL MSN MSO MSP MSS MSY MTC MTH MTJ MTO MTP MVL MVN MVY MWC MWH '+
    'MWL MWN MWS MWT MYF MYL MYV N60 NAK NBJ NDZ NEL NEN NEW NFE NFG NFJ NFW NGP NHZ NID NJK NJW NKX NOG NPA NQA NQI NQX NRA NRS NSI NTD NUQ NXP NXX NYC '+
    'NZY OAJ OAK OAR ODO ODX OFF OFK OFP OGA OGB OGD OJC OKB OKC OLD OLF OLM OLS OLY OMA OMK ONL ONO ONP ONT OPF OQT OQU ORD ORE ORF ORH ORL OSH OSU OTH '+
    'OTM OUN OVE OVS OWD OXB OXR P28 P53 P58 P59 P60 P68 P69 P92 PAE PAH PBF PBG PDK PDT PDX PEO PFN PGA PGD PHD PHF PHG PHL PHP PHX PIA PIB PIE PIH PIL '+
    'PIR PIT PKB PKD PLB PLN PMD PMP PNC PNE PNS POB POE POF POU PPF PQL PRB PRC PRN PSB PSC PSF PSP PSX PTK PTW PUB PUC PUW PVD PWA PWK PWM PYM QCA RAC '+
    'RAL RAP RBD RBG RBL RDD RDG RDM RDU REO RFD RHI RHV RIC RID RIL RIW RKP RKS RME RMG RND RNM RNO RNT ROA ROC ROW RQB RQE RSL RST RSW RTN RUE RVS RWF '+
    'RWI RWL RXE RYT RZZ SAC SAD SAF SAN SAT SAV SAW SBA SBM SBN SBP SBS SBY SCK SDB SDF SDL SDM SEA SEE SEG SEP SET SFB SFD SFF SFO SGF SGR SGU SHN SHR '+
    'SHV SIY SJC SJN SJT SKX SLC SLE SLI SLK SLN SLO SMF SMN SMO SMP SMQ SMX SNA SNS SNT SNY SOW SPA SPB SPD SPG SPI SPS SPW SRQ SRR SSF SSI STC STJ STL '+
    'STP STS SUE SUN SUS SUU SUX SVC SVE SVN SWF SWO SXT SYR TAD TAN TCC TCL TCS TDO TDZ TEB TEX THV TIF TIW TIX TKI TLH TMB TOI TOL TOP TOR TPA TPF TPH '+
    'TQE TRI TRL TRM TTD TTN TTS TUL TUP TUS TVC TVF TVL TVR TWF TXK TYR TYS U78 UAO UCA UGN UIL UIN UKI UNO UTS UUU UZA VAY VBT VCB VCT VEL VGT VIH VJI '+
    'VLD VNY VPC VPZ VRB VSF VTA VTN VUO WAL WEY WJF WLD WMC WRL WST WVI XNA XWA YIP YKM YNG YUM ZZV PAAP PAAQ PABA PABE PABI PABR PABT PACD PACV PACZ PADE'+
    ' PADK PADL PADQ PADT PADU PAEC PAED PAEG PAEH PAEI PAEL PAEM PAEN PAFA PAGA PAGB PAGK PAGM PAGN PAGS PAGY PAHL PAHN PAHO PAHS PAIL PAIM PAIN PAJN PAJV'+
    ' PAKN PAKT PAKV PAKW PALH PALJ PALR PALU PAMC PAMH PAML PAMR PAMY PANC PANI PANN PANT PAOM PAOR PAOT PAPB PAPC PAPG PAPH PAPO PAPT PAQT PASC PASD PASH'+
    ' PASI PASN PASO PASW PASY PATA PATC PATK PATL PATO PAUM PAUN PAUO PAVD PAVL PAVW PAWD PAWG PAWI PAWM PAWS PAXK PAYA PGRO PGUA PGUM PHBK PHHI PHJH PHJR'+
    ' PHKO PHLI PHMK PHMU PHNL PHNY PHOG PHTO TIST TISX TJBQ TJMZ TJNR TJRV TJSJ';
  const MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
  const unpack=(s,f)=>{const o={};for(const part of s.split(' ')){const [id,...rest]=part.split(',');o[id.length===3?'K'+id:id]=f(rest)}return o};
  const stayed=unpack(STAYED,([since,year,moved])=>({since,year,moved:!!moved})),noted=unpack(NOTED,()=>true);
  const US=/^(K[A-Z0-9]{3}|P[AFGHKMOPTW][A-Z]{2}|T[IJ][A-Z]{2})$/; // the places NOAA's station history covers
  const onDay=d=>d.length>7?`on ${MONTHS[+d.slice(5,7)-1]} ${+d.slice(8)}, ${d.slice(0,4)}`:d.length>4?`in ${MONTHS[+d.slice(5)-1]} ${d.slice(0,4)}`:`in ${d}`;
  const tidy=n=>+n.toPrecision(2),count=(n,one,many)=>`${n.toLocaleString('en-US')} ${n===1?one:many}`;
  function far(n,unit,metric){
    const ft=unit==='mi'?n*5280:n;
    if(metric)return ft>3280?`${tidy(ft*.0003048)} km`:count(tidy(ft*.3048),'meter','meters');
    return ft>=5280||unit==='mi'&&ft>=2640?count(tidy(ft/5280),'mile','miles'):unit==='mi'?count(n,'mile','miles'):count(n,'foot','feet');
  }
  const moves=id=>(MOVES[id]||[]).map(([on,n,unit,way,why='',when])=>({on,n,unit,way,why,when:when||onDay(on)}));
  const sentence=(m,metric,again)=>`${again?'It':'The weather station'} was moved${m.n?` about ${far(m.n,m.unit,metric)}`:''}${m.way?' '+m.way:''} ${m.when}${m.why?`, ${m.why}`:''}.`;
  /** What is known about moves of a station, in plain sentences. */
  function history(id,metric){
    const say=moves(id).map((m,i)=>sentence(m,metric,i)),s=stayed[id];
    if(s)say.push(`NOAA’s ${s.year?`notes from ${s.year}`:'notes'} say the automated station had not moved since ${s.moved?'':'it began in '}${onDay(s.since).slice(3)}.`);
    return say.join(' ')||(noted[id]?'NOAA’s notes on this station do not describe a move.':US.test(id)?'NOAA keeps no notes on this station, so any move is not known here.':'Station moves come from NOAA’s notes, which cover only U.S. stations. Any move of this one is not known here.');
  }
  /** Draw a dashed line at the year of each dated move on a chart with one point per year (an ECharts option), and say whether there was one. */
  function mark(option,id){
    const years=(option.xAxis.data||[]).map(String),at=[...new Set((MOVES[id]||[]).filter(m=>m[0]&&!m[5]).map(m=>years.indexOf(m[0].slice(0,4))))].filter(i=>i>=0).sort((a,b)=>a-b);
    if(!at.length)return false;
    let named=-Infinity; // lines too close together share one label
    const data=at.map(i=>{
      const show=i-named>=years.length*.35;if(show)named=i;
      return {xAxis:years[i],label:{show,formatter:'Station moved',position:'end',align:i>years.length/2?'right':'left',distance:3,color:'#5d6570',fontSize:10}};
    });
    option.series[0].markLine={symbol:'none',silent:true,animation:false,lineStyle:{color:'#5d6570',type:[4,4],width:1.2},data};
    option.grid={...option.grid,top:(+option.grid?.top||0)+14};
    return true;
  }
  const api={moves,mark,near:id=>NEAR[id]||[],sentence,history,ids:()=>Object.keys({...MOVES,...NEAR,...stayed,...noted})};
  globalThis.StationMoves=api;if(typeof module!=='undefined')module.exports=api;
})();

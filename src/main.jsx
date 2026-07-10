import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import JSZip from 'jszip';
import './styles.css';

const today = () => new Date().toISOString().slice(0, 10);
const uid = () => `SEC-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
const num = v => { const x = Number(String(v ?? '').replace(',', '.')); return Number.isFinite(x) ? x : NaN; };
const fmt = (v, d=2) => Number.isFinite(v) ? v.toFixed(d).replace('.', ',') : '—';
const safe = s => String(s || 'affaire').replace(/[\\/:*?"<>|]+/g, '-').trim();

const IS_DESKTOP = typeof window !== 'undefined' && Boolean(window.secabDesktop);

const COMMUNES = ['Bras-Panon','Cilaos','Entre-Deux','L’Étang-Salé','La Plaine-des-Palmistes','La Possession','Le Port','Le Tampon','Les Avirons','Petite-Île','Saint-André','Saint-Benoît','Saint-Denis','Saint-Joseph','Saint-Leu','Saint-Louis','Saint-Paul','Saint-Philippe','Saint-Pierre','Sainte-Marie','Sainte-Rose','Sainte-Suzanne','Salazie','Trois-Bassins'];
const OUVRAGES = ['Poste HTA/BT au sol','Poste H61 sur support','Poste cabine maçonné','Poste préfabriqué','Armoire de coupure HTA','IACM / interrupteur aérien HTA','IA2T / IA3T','Remontée aéro-souterraine HTA','Support HTA avec parafoudre','Poteau métallique HTA','Écrans de câbles aériens','Autotransformateur HTA/HTA','Terre du neutre BT individuelle','Terre globale du neutre BT','Terre des masses HTA','Coffret réseau BT / CCPC','Autre ouvrage à vérifier'];

const EMPTY = {
  id:'', uuid:'', affaire:'', codeGdo:'', commune:'Saint-Denis', typeOuvrage:'Poste HTA/BT au sol', terreConfig:'separee', zone:'Rurale', regime:'150 A',
  date:today(), technicien:'', responsable:'', appareil:'TERCA 3', rapport:'', marche:'', client:'', contact:'',
  rm:'', rng:'', rni:'', rmn:'', rcDirect:'', mode:'edf', resistivite:'', distance:'',
  gpsLat:'', gpsLng:'', gpsAccuracy:'', observations:'', cadastre:null, contraintes:null, cadastreSync:{status:'idle',message:'',loadedAt:'',radius:50}, parcelStatus:{}, implantation:{orientation:0,selectedSolution:'',centerLat:'',centerLng:'',analysis:[],ranking:'compromis'}, diagnosticTerrain:'', solutionRetenue:'', materielReprise:'', reprise:'', cout:'', nextControl:'', statut:'À contrôler',
  measurePhotos:{ rm:null, rng:null, rni:null, rmn:null, rc:null }, photos:[], signatures:{technicien:'',responsable:'',client:''}, createdAt:'', updatedAt:''
};

const MEASURE_META = {
  rm:{label:'RM — Terre des masses', key:'rm'},
  rng:{label:'RNg — Terre globale du neutre', key:'rng'},
  rni:{label:'RNi — Terre individuelle du neutre', key:'rni'},
  rmn:{label:'RMN — Mesure entre terres', key:'rmn'},
  rc:{label:'Rc / écran TERCA / coefficient', key:'rcDirect'}
};

const ELECTRODES = [
  {id:'piquet3',work:1,eff:4,title:'Piquet plein inox ou cuivré — longueur 3 m',short:'Piquet vertical 3 m',factor:.34,footprint:'Très faible',material:'1 piquet de 3 m, câblette cuivre, raccord autorisé ou soudure aluminothermique',steps:['Implanter le piquet hors zone d’influence immédiate','Raccorder la câblette avec raccord autorisé','Créer un regard de visite et repérer la liaison'],svg:'piquet'},
  {id:'vertical3',work:2,eff:4,title:'Conducteur vertical — longueur 3 m',short:'Conducteur vertical 3 m',factor:.37,footprint:'Très faible',material:'Conducteur cuivre vertical 3 m, raccords et regard',steps:['Réaliser le forage ou l’enfoncement','Mettre en place le conducteur vertical','Raccorder et protéger la jonction'],svg:'vertical'},
  {id:'grille14',work:3,eff:5,title:'Grille en tranchée — largeur 1,4 m',short:'Grille 1,4 m',factor:.30,footprint:'Faible',material:'Grille cuivre, tranchée 0,40 à 0,60 m, câblette de liaison',steps:['Ouvrir la tranchée','Déployer la grille à la profondeur prescrite','Raccorder, remblayer et poser le grillage avertisseur'],svg:'grille'},
  {id:'grille24',work:4,eff:6,title:'Grille en tranchée — largeur 2,4 m',short:'Grille 2,4 m',factor:.20,footprint:'Moyenne',material:'Grille cuivre 2,4 m, câblette, raccords et grillage avertisseur',steps:['Créer une tranchée adaptée','Poser la grille sans boucle serrée','Raccorder puis recontrôler'],svg:'grille2'},
  {id:'serp10',work:4,eff:6,title:'Serpentin — 1 tranchée de 3 m, conducteur 10 m',short:'Serpentin 10 m',factor:.25,footprint:'Moyenne',material:'10 m de cuivre nu, tranchée 3 m, raccords C sertis',steps:['Créer une tranchée de 3 m','Déployer 10 m de cuivre en serpentin','Raccorder et poser le grillage avertisseur'],svg:'serpentin'},
  {id:'bff',work:5,eff:7,title:'Boucle à fond de fouille — périmètre poste 10 m',short:'Boucle fond de fouille',factor:.17,footprint:'Autour du poste',material:'Cuivre nu périphérique, raccords, regards de contrôle',steps:['Créer la boucle périphérique','Éviter les angles vifs','Raccorder à la barrette principale'],svg:'boucle'},
  {id:'serp20',work:6,eff:8,title:'Serpentin — 2 tranchées de 3 m, conducteurs 2 × 10 m',short:'Double serpentin 2 × 10 m',factor:.14,footprint:'Importante',material:'20 m de cuivre nu, deux tranchées, raccords et regards',steps:['Créer deux tranchées distinctes','Poser deux serpentins de 10 m','Interconnecter puis mesurer'],svg:'double'},
  {id:'serp30',work:7,eff:9,title:'Serpentin — 2 tranchées de 5 m, conducteurs 2 × 15 m',short:'Double serpentin 2 × 15 m',factor:.10,footprint:'Très importante',material:'30 m de cuivre nu, deux tranchées de 5 m, raccords',steps:['Créer deux tranchées de 5 m','Déployer 15 m par tranchée','Interconnecter, protéger et recontrôler'],svg:'doubleLong'},
  {id:'patte',work:8,eff:10,title:'Étoile — 3 tranchées de 10 m (patte d’oie)',short:'Patte d’oie 3 × 10 m',factor:.06,footprint:'Très importante',material:'30 m minimum de cuivre nu, trois tranchées rayonnantes, raccord central',steps:['Tracer trois axes de 10 m à environ 120°','Poser le cuivre nu dans chaque branche','Raccorder au point central et recontrôler'],svg:'patte'}
];

function targetInterconnected(regime){ return regime === '1000 A' ? 1 : 2.5; }
function compute(m){
  const rm=num(m.rm), rng=num(m.rng), rni=num(m.rni), rmn=num(m.rmn), rcD=num(m.rcDirect);
  if(m.terreConfig==='interconnectee'){
    const target=targetInterconnected(m.regime); const ok=Number.isFinite(rng)&&rng<=target;
    return {rm,rng,rni,rmn,rc:NaN,c:NaN,target,ok,mode:'interconnectee',diagnostic:!Number.isFinite(rng)?'RNg à renseigner.':ok?'Prise de terre globale conforme.':'Prise de terre globale à améliorer.',initial:rng};
  }
  const rc = m.mode==='direct' ? rcD : (Number.isFinite(rm)&&Number.isFinite(rni)&&Number.isFinite(rmn)?(rm+rni-rmn)/2:NaN);
  const c = Number.isFinite(rm)&&rm>0&&Number.isFinite(rc)?rc/rm:NaN; const ok=Number.isFinite(c)&&c<.15&&rc>=0;
  const issues=[];
  if(m.mode==='edf' && (!Number.isFinite(rni)||!Number.isFinite(rmn))) issues.push('RNi et RMN sont obligatoires pour le calcul EDF complet.');
  if(Number.isFinite(rni)&&Number.isFinite(rng)&&rni<=rng) issues.push('Vérifier RNi > RNg lorsque RNg est connu.');
  if(Number.isFinite(rm)&&Number.isFinite(rni)&&Number.isFinite(rmn)&&rm+rni<rmn) issues.push('RM + RNi doit être supérieur ou égal à RMN.');
  return {rm,rng,rni,rmn,rc,c,target:.15,ok,mode:'separee',issues,diagnostic:!Number.isFinite(c)?'Mesures à compléter.':ok?'Couplage conforme.':'Couplage non conforme : c ≥ 0,15.',initial:Number.isFinite(rm)?rm:NaN};
}

function estimateSolutions(m){
  const c=compute(m), rho=num(m.resistivite), initial=c.initial;
  return ELECTRODES.map(s=>{
    const electrode=Number.isFinite(rho)&&rho>0?rho*s.factor:NaN;
    const after=Number.isFinite(initial)&&initial>0&&Number.isFinite(electrode)&&electrode>0 ? 1/(1/initial+1/electrode) : electrode;
    const gain=Number.isFinite(initial)&&Number.isFinite(after)?initial-after:NaN;
    return {...s,electrode,after,gain};
  }).sort((a,b)=>a.work-b.work || b.eff-a.eff);
}

function requiredPhotoKeys(m){ return m.terreConfig==='interconnectee' ? ['rm','rng'] : (m.mode==='direct'?['rm','rc']:['rm','rni','rmn']); }
function useLocal(key,initial){ const [v,setV]=useState(()=>{try{return JSON.parse(localStorage.getItem(key))||initial}catch{return initial}}); useEffect(()=>localStorage.setItem(key,JSON.stringify(v)),[key,v]); return [v,setV]; }
function download(name,data,type='application/octet-stream'){ const a=document.createElement('a');a.href=typeof data==='string'&&data.startsWith('data:')?data:URL.createObjectURL(new Blob([data],{type}));a.download=name;a.click();setTimeout(()=>{if(a.href.startsWith('blob:'))URL.revokeObjectURL(a.href)},1000); }
function dataUrlBytes(data){ return Uint8Array.from(atob(data.split(',')[1]),c=>c.charCodeAt(0)); }


const EARTH_M=6378137;
function toLocal(lng,lat,cLng,cLat){const x=(lng-cLng)*Math.PI/180*EARTH_M*Math.cos(cLat*Math.PI/180);const y=(lat-cLat)*Math.PI/180*EARTH_M;return [x,y]}
function toLngLat(x,y,cLng,cLat){return [cLng+x/(EARTH_M*Math.cos(cLat*Math.PI/180))*180/Math.PI,cLat+y/EARTH_M*180/Math.PI]}
function rotatePt([x,y],deg){const a=deg*Math.PI/180;return [x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a)]}
function pointInRing(pt,ring){let inside=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const [xi,yi]=ring[i],[xj,yj]=ring[j];const hit=((yi>pt[1])!==(yj>pt[1]))&&(pt[0]<(xj-xi)*(pt[1]-yi)/(yj-yi||1e-12)+xi);if(hit)inside=!inside}return inside}
function pointInGeom(pt,g){if(!g)return false;if(g.type==='Polygon')return g.coordinates.some((r,i)=>i===0?pointInRing(pt,r):false);if(g.type==='MultiPolygon')return g.coordinates.some(poly=>pointInRing(pt,poly[0]));return false}
function parcelId(f,i){const p=f.properties||{};return String(p.parcelle||p.numero||p.NUMERO||p.id||p.ID||p.fid||`PARCELLE-${i+1}`)}
function landRule(status){if(status==='Privé')return {need:'OUI',label:'Convention ou servitude à vérifier avant travaux'};if(['Commune','Département','État','ONF'].includes(status))return {need:'À VÉRIFIER',label:'Autorisation d’occupation du gestionnaire à obtenir'};if(status==='EDF / Enedis')return {need:'NON*',label:'Vérifier l’emprise et les droits existants'};if(status==='Domaine public routier')return {need:'À VÉRIFIER',label:'Permission de voirie / arrêté selon travaux'};return {need:'À VÉRIFIER',label:'Propriétaire et droits existants non renseignés'}}
function solutionShape(id,angle=0){
  const rot=p=>rotatePt(p,angle), lines=[];
  if(id==='piquet3'||id==='vertical3') lines.push([[0,0],[0,0.4]]);
  if(id==='grille14') lines.push([[-.7,-.7],[.7,-.7],[.7,.7],[-.7,.7],[-.7,-.7]]);
  if(id==='grille24') lines.push([[-1.2,-1.2],[1.2,-1.2],[1.2,1.2],[-1.2,1.2],[-1.2,-1.2]]);
  if(id==='serp10') lines.push([[0,0],[.7,.5],[1.4,-.5],[2.1,.5],[2.8,-.5],[3,0]]);
  if(id==='bff') lines.push([[-5,-3],[5,-3],[5,3],[-5,3],[-5,-3]]);
  if(id==='serp20') {lines.push([[0,0],[.7,.5],[1.4,-.5],[2.1,.5],[3,0]]);lines.push([[0,2],[.7,2.5],[1.4,1.5],[2.1,2.5],[3,2]])}
  if(id==='serp30') {lines.push([[0,0],[1,.7],[2,-.7],[3,.7],[4,-.7],[5,0]]);lines.push([[0,3],[1,3.7],[2,2.3],[3,3.7],[4,2.3],[5,3]])}
  if(id==='patte') lines.push([[0,0],[10,0]],[[0,0],[-5,8.66]],[[0,0],[-5,-8.66]]);
  return lines.map(line=>line.map(rot));
}
function sampleLines(lines,step=1){const out=[];for(const line of lines){for(let i=0;i<line.length-1;i++){const a=line[i],b=line[i+1],d=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.ceil(d/step));for(let k=0;k<=n;k++){const t=k/n;out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t])}}}return out}
function analyzeImplantation(m,solution,angle){const lat=num(m.implantation?.centerLat||m.gpsLat),lng=num(m.implantation?.centerLng||m.gpsLng);if(!Number.isFinite(lat)||!Number.isFinite(lng)||!m.cadastre?.features)return {lines:[],parcels:[],convention:'PLAN / GPS MANQUANT'};const local=solutionShape(solution.id,angle), geoLines=local.map(line=>line.map(([x,y])=>toLngLat(x,y,lng,lat)));const samples=sampleLines(local,.75).map(([x,y])=>toLngLat(x,y,lng,lat));const hits=[];m.cadastre.features.forEach((f,i)=>{if(samples.some(pt=>pointInGeom(pt,f.geometry)))hits.push({id:parcelId(f,i),feature:f,status:m.parcelStatus?.[parcelId(f,i)]||'Non renseigné'})});const rules=hits.map(x=>landRule(x.status));const conv=rules.some(x=>x.need==='OUI')?'OUI':rules.some(x=>x.need==='À VÉRIFIER')?'À VÉRIFIER':hits.length?'NON*':'HORS PARCELLE / À VÉRIFIER';return {lines:geoLines,parcels:hits,convention:conv,ruleText:[...new Set(rules.map(x=>x.label))].join(' · ')}}
function geoBounds(fc,extra=[]){let xs=[],ys=[];(fc?.features||[]).forEach(f=>{const walk=c=>Array.isArray(c?.[0])?c.forEach(walk):(xs.push(c[0]),ys.push(c[1]));walk(f.geometry?.coordinates)});extra.flat(3).forEach((v,i,a)=>{});for(const line of extra)for(const p of line){xs.push(p[0]);ys.push(p[1])}if(!xs.length)return [55.44,-20.9,55.46,-20.88];return [Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)]}
function pathForRing(r,b,w=900,h=560,pad=25){const [minX,minY,maxX,maxY]=b,s=Math.min((w-2*pad)/(maxX-minX||1),(h-2*pad)/(maxY-minY||1));return r.map((p,i)=>`${i?'L':'M'} ${pad+(p[0]-minX)*s} ${h-pad-(p[1]-minY)*s}`).join(' ')+' Z'}
function linePath(line,b,w=900,h=560,pad=25){const [minX,minY,maxX,maxY]=b,s=Math.min((w-2*pad)/(maxX-minX||1),(h-2*pad)/(maxY-minY||1));return line.map((p,i)=>`${i?'L':'M'} ${pad+(p[0]-minX)*s} ${h-pad-(p[1]-minY)*s}`).join(' ')}

function allCoords(fc){
  const out=[];
  const walk=c=>{
    if(!Array.isArray(c)) return;
    if(c.length>=2 && Number.isFinite(Number(c[0])) && Number.isFinite(Number(c[1]))) { out.push([Number(c[0]),Number(c[1])]); return; }
    c.forEach(walk);
  };
  (fc?.features||[]).forEach(f=>walk(f?.geometry?.coordinates));
  return out;
}
function bbox(points){
  const valid=(points||[]).filter(p=>Array.isArray(p)&&Number.isFinite(p[0])&&Number.isFinite(p[1]));
  if(!valid.length) return [55.44,-20.90,55.46,-20.88];
  let minX=Math.min(...valid.map(p=>p[0])), maxX=Math.max(...valid.map(p=>p[0]));
  let minY=Math.min(...valid.map(p=>p[1])), maxY=Math.max(...valid.map(p=>p[1]));
  if(minX===maxX){minX-=.0001;maxX+=.0001} if(minY===maxY){minY-=.0001;maxY+=.0001}
  const dx=(maxX-minX)*.08,dy=(maxY-minY)*.08;
  return [minX-dx,minY-dy,maxX+dx,maxY+dy];
}
function geometryRings(geometry){
  if(!geometry) return [];
  if(geometry.type==='Polygon') return geometry.coordinates||[];
  if(geometry.type==='MultiPolygon') return (geometry.coordinates||[]).flat();
  return [];
}


class ErrorBoundary extends React.Component{
  constructor(props){super(props);this.state={error:null}}
  static getDerivedStateFromError(error){return {error}}
  componentDidCatch(error,info){console.error('SECAB UI error',error,info)}
  render(){
    if(this.state.error)return <section className="card"><h2>Module momentanément indisponible</h2><div className="status ko">Une erreur d’affichage a été interceptée sans fermer le logiciel.</div><p>{String(this.state.error?.message||this.state.error)}</p><button onClick={()=>this.setState({error:null})}>Réessayer</button></section>;
    return this.props.children;
  }
}

function App(){
  const seed=[{...EMPTY,id:uid(),uuid:uid(),affaire:'POKOLBIN',codeGdo:'97420P7733',commune:'Saint-Denis',rapport:'R-2026-001',rm:'4.28',rni:'247',rmn:'246.9',resistivite:'98.6',createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()}];
  const [records,setRecords]=useLocal('secab-premium-v24-records',seed); const [current,setCurrent]=useState(records[0]?.id); const [tab,setTab]=useState('dashboard');
  const m=records.find(x=>x.id===current)||records[0]||{...EMPTY,id:uid(),uuid:uid()};
  const update=p=>setRecords(rs=>rs.map(r=>r.id===m.id?{...r,...p,updatedAt:new Date().toISOString()}:r));
  const add=()=>{const x={...EMPTY,id:uid(),uuid:uid(),rapport:`R-${new Date().getFullYear()}-${String(records.length+1).padStart(3,'0')}`,createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()};setRecords([x,...records]);setCurrent(x.id);setTab('identification')};
  const stats=useMemo(()=>({total:records.length,ok:records.filter(r=>compute(r).ok).length,ko:records.filter(r=>!compute(r).ok).length,photos:records.reduce((a,r)=>a+Object.values(r.measurePhotos||{}).filter(Boolean).length,0)}),[records]);
  const workflow=[['identification','1','Identification'],['terrain','2','Terrain / GPS'],['mesures','3','Mesures'],['solutions','4','Diagnostic'],['implantation','5','Implantation'],['rapport','6','Rapport']];
  const workflowIndex=workflow.findIndex(([k])=>k===tab);
  return <div className="app"><aside><div className="brand"><img src="./secab-logo.jpg"/><div><b>SECAB</b><span>Couplage Expert</span></div></div><button className="new" onClick={add}>＋ Nouvelle affaire</button>{[['dashboard','Accueil'],['identification','1. Identification'],['terrain','2. Terrain / GPS'],['mesures','3. Mesures & photos'],['solutions','4. Diagnostic & solutions'],['implantation','5. Carte & implantation'],['rapport','6. Rapport premium'],['registre','Registre EDF / DOE']].map(([k,l])=><button key={k} className={tab===k?'active':''} onClick={()=>setTab(k)}>{l}</button>)}</aside><main><header><div><h1>{m.affaire||'Nouvelle affaire'}</h1><p>{m.typeOuvrage||'Type d’ouvrage à renseigner'} · {m.commune} <span className="platformBadge">{IS_DESKTOP?'Mode bureau':'Mode terrain'}</span></p></div><select value={m.id} onChange={e=>setCurrent(e.target.value)}>{records.map(r=><option key={r.id} value={r.id}>{r.rapport||r.uuid} · {r.affaire||'Sans affaire'}</option>)}</select></header>{workflowIndex>=0&&<nav className="workflowStepper">{workflow.map(([k,n,l],i)=><button key={k} className={`${tab===k?'active ':''}${i<workflowIndex?'done':''}`} onClick={()=>setTab(k)}><span>{i<workflowIndex?'✓':n}</span><b>{l}</b></button>)}</nav>}{tab==='dashboard'&&<Dashboard stats={stats} records={records} setCurrent={setCurrent} setTab={setTab}/>} {tab==='identification'&&<Identification m={m} update={update} next={()=>setTab('terrain')}/>} {tab==='terrain'&&<Terrain m={m} update={update} next={()=>setTab('mesures')} back={()=>setTab('identification')}/>} {tab==='mesures'&&<Measures m={m} update={update} next={()=>setTab('solutions')} back={()=>setTab('terrain')}/>} {tab==='solutions'&&<Solutions m={m} update={update} next={()=>setTab(compute(m).ok?'rapport':'implantation')} back={()=>setTab('mesures')}/>} {tab==='implantation'&&<ErrorBoundary><Implantation m={m} update={update} next={()=>setTab('rapport')} back={()=>setTab('solutions')}/></ErrorBoundary>} {tab==='registre'&&<Registry records={records} setRecords={setRecords} active={m}/>} {tab==='rapport'&&<><Report m={m}/><div className="workflowActions noPrint"><button onClick={()=>setTab(compute(m).ok?'solutions':'implantation')}>← Étape précédente</button><button onClick={()=>setTab('registre')}>Enregistrer / synchroniser →</button></div></>}</main></div>
}

function Dashboard({stats,records,setCurrent,setTab}){ const card=(label,val,tab)=> <button className="kpi" onClick={()=>setTab(tab)}><span>{label}</span><b>{val}</b></button>; return <section className="grid"><div className="hero"><div><small>SECAB COUPLAGE EXPERT</small><h2>Contrôle, diagnostic et amélioration des mises à la terre</h2><p>Application terrain Android et logiciel bureau Windows. Formules EDF B13-23 verrouillées.</p></div><div className="formula"><b>Couplage séparé</b><span>Rc = (RM + RNi − RMN) / 2</span><span>c = Rc / RM</span><em>Conforme si c &lt; 0,15</em></div></div>{card('Affaires',stats.total,'registre')}{card('Conformes',stats.ok,'registre')}{card('Non conformes',stats.ko,'solutions')}{card('Photos mesures',stats.photos,'mesures')}<div className="card wide"><h2>Affaires en mémoire</h2>{records.map(r=>{const c=compute(r);return <button className="recordRow" key={r.id} onClick={()=>{setCurrent(r.id);setTab('identification')}}><b>{r.affaire||'Sans affaire'}</b><span>{r.commune}</span><span>{r.terreConfig==='interconnectee'?'Interconnectée':'Séparée'}</span><span className={c.ok?'okText':'koText'}>{c.ok?'Conforme':'À traiter'}</span></button>})}</div></section> }

function Field({label,value,onChange,type='text',disabled=false}){return <label>{label}<input type={type} value={value||''} disabled={disabled} onChange={e=>onChange(e.target.value)}/></label>}
function Select({label,value,onChange,options}){return <label>{label}<select value={value||''} onChange={e=>onChange(e.target.value)}>{options.map(o=><option key={o.value||o} value={o.value||o}>{o.label||o}</option>)}</select></label>}

function Identification({m,update,next}){ const setConfig=v=>update({terreConfig:v,rng:v==='interconnectee'?m.rng:'',rni:v==='separee'?m.rni:'',rmn:v==='separee'?m.rmn:'',rcDirect:v==='separee'?m.rcDirect:''}); const ready=Boolean(m.affaire&&m.commune&&m.typeOuvrage&&m.technicien); return <section className="card guidedCard"><div className="stepTitle"><span>1</span><div><h2>Identification de l’affaire</h2><p>Créer et vérifier la fiche avant le relevé terrain.</p></div></div><div className="form"><Field label="Affaire" value={m.affaire} onChange={v=>update({affaire:v})}/><Field label="Code GDO" value={m.codeGdo} onChange={v=>update({codeGdo:v})}/><Select label="Commune" value={m.commune} onChange={v=>update({commune:v})} options={COMMUNES}/><Select label="Type d’ouvrage" value={m.typeOuvrage} onChange={v=>update({typeOuvrage:v})} options={OUVRAGES}/><Select label="Régime" value={m.regime} onChange={v=>update({regime:v})} options={['150 A','300 A','1000 A','NC']}/><Field label="Technicien" value={m.technicien} onChange={v=>update({technicien:v})}/><Field label="Appareil de mesure" value={m.appareil} onChange={v=>update({appareil:v})}/></div><h3>Configuration des prises de terre</h3><div className="choice"><button className={m.terreConfig==='interconnectee'?'selected':''} onClick={()=>setConfig('interconnectee')}>Interconnectées</button><button className={m.terreConfig==='separee'?'selected':''} onClick={()=>setConfig('separee')}>Séparées</button></div><p className="hint">Le choix détermine automatiquement les champs de mesure demandés.</p><div className="workflowActions"><span className={ready?'readyText':'warningText'}>{ready?'✓ Identification complète':IS_DESKTOP?'Informations incomplètes — navigation autorisée au bureau':'Compléter affaire, commune, ouvrage et technicien'}</span><button disabled={!ready && !IS_DESKTOP} onClick={next}>{IS_DESKTOP?'Ouvrir Terrain / GPS (facultatif) →':'Continuer vers Terrain / GPS →'}</button></div></section> }

function PhotoField({m,update,photoKey}){ const meta=MEASURE_META[photoKey], p=m.measurePhotos?.[photoKey]; async function take(e){const f=e.target.files?.[0];if(!f)return;const data=await new Promise(res=>{const r=new FileReader();r.onload=()=>res(r.result);r.readAsDataURL(f)});update({measurePhotos:{...m.measurePhotos,[photoKey]:{name:f.name,type:f.type,size:f.size,lastModified:f.lastModified,data,label:meta.label}}});e.target.value=''} return <div className="measurePhoto"><div><b>{meta.label}</b><span>{p?'Photo originale jointe':'Photo obligatoire'}</span></div>{p&&<img src={p.data}/>}<label className="photoBtn">📷 Prendre la photo<input type="file" accept="image/*" capture="environment" onChange={take}/></label><label className="photoBtn secondary">🖼 Galerie<input type="file" accept="image/*" onChange={take}/></label>{p&&<><button onClick={()=>download(p.name||`${photoKey}.jpg`,p.data)}>Télécharger l’original</button><button className="danger" onClick={()=>update({measurePhotos:{...m.measurePhotos,[photoKey]:null}})}>Retirer</button></>}</div> }

function Measures({m,update,next,back}){ const c=compute(m), req=requiredPhotoKeys(m); const complete=req.every(k=>m.measurePhotos?.[k]); return <section><div className="card guidedCard"><div className="stepTitle"><span>3</span><div><h2>Mesures et photos obligatoires</h2><p>Chaque valeur mesurée doit être accompagnée de sa photo originale.</p></div></div><div className="measureColumns"><div><Field label="RM masses (Ω)" value={m.rm} onChange={v=>update({rm:v})}/><PhotoField m={m} update={update} photoKey="rm"/>{m.terreConfig==='interconnectee'?<><Field label="RNg neutre global (Ω)" value={m.rng} onChange={v=>update({rng:v})}/><PhotoField m={m} update={update} photoKey="rng"/></>:<><div className="choice small"><button className={m.mode==='edf'?'selected':''} onClick={()=>update({mode:'edf',rcDirect:''})}>Calcul EDF complet</button><button className={m.mode==='direct'?'selected':''} onClick={()=>update({mode:'direct',rni:'',rmn:''})}>Rc direct TERCA</button></div>{m.mode==='edf'?<><Field label="RNi neutre individuel (Ω)" value={m.rni} onChange={v=>update({rni:v})}/><PhotoField m={m} update={update} photoKey="rni"/><Field label="RMN mesuré (Ω)" value={m.rmn} onChange={v=>update({rmn:v})}/><PhotoField m={m} update={update} photoKey="rmn"/></>:<><Field label="Rc direct TERCA (Ω)" value={m.rcDirect} onChange={v=>update({rcDirect:v})}/><PhotoField m={m} update={update} photoKey="rc"/></>}</>}</div><div><Field label="Résistivité du sol ρ (Ω.m)" value={m.resistivite} onChange={v=>update({resistivite:v})}/><Field label="Distance entre terres (m)" value={m.distance} onChange={v=>update({distance:v})}/><div className={c.ok?'status ok':'status ko'}>{c.ok?'CONFORME':'À TRAITER'}</div><p><b>{c.mode==='interconnectee'?'RNg':'Rc'} :</b> {fmt(c.mode==='interconnectee'?c.rng:c.rc,3)} Ω</p>{c.mode==='separee'&&<p><b>c = Rc / RM :</b> {fmt(c.c,4)}</p>}<p>{c.diagnostic}</p><div className="alerts"><b>Contrôle des photos :</b>{req.map(k=><p key={k}>{m.measurePhotos?.[k]?'✅':'❌'} {MEASURE_META[k].label}</p>)}</div></div></div><div className="workflowActions"><button className="secondaryAction" onClick={back}>← Retour Terrain</button><span className={complete?'readyText':'warningText'}>{complete?'✓ Photos obligatoires complètes':IS_DESKTOP?'Photos manquantes — contrôle bureau à compléter':'Photos obligatoires manquantes'}</span><button disabled={!complete && !IS_DESKTOP} onClick={next}>{IS_DESKTOP&&!complete?'Continuer malgré les pièces manquantes →':'Analyser les mesures →'}</button></div></div></section> }

function ReferenceDiagram({solutionId,title}){ return <figure className="referenceDiagram"><img src={`./b1323/${solutionId}.png`} alt={`Schéma de principe B13-23 - ${title}`} onError={e=>{e.currentTarget.style.display='none'}}/><figcaption>Schéma de principe lisible, redessiné d’après le mémento EDF B13-23 — « Choix de la forme des prises de terre », page 8.</figcaption></figure> }

function Solutions({m,update,next,back}){
  const c=compute(m), sols=estimateSolutions(m), chosen=sols.find(s=>s.id===m.solutionRetenue);
  if(c.ok){
    return <section><div className="card"><h2>Diagnostic et décision</h2><div className="status ok">{c.diagnostic}</div><div className="noWorkChoice"><h3>✅ Installation existante conservée</h3><p>Les valeurs sont conformes. Aucune amélioration de prise de terre n’est nécessaire.</p><button className={m.solutionRetenue==='none'?'selected':''} onClick={()=>update({solutionRetenue:'none',reprise:'Aucun travail nécessaire',materielReprise:'Aucun',diagnosticTerrain:c.diagnostic})}>{m.solutionRetenue==='none'?'Décision enregistrée':'Retenir : aucune intervention'}</button></div><p className="hint">Les solutions techniques restent disponibles uniquement lorsqu’une amélioration est nécessaire. Le rapport mentionnera explicitement « aucune intervention ».</p><div className="workflowActions"><button className="secondaryAction" onClick={back}>← Retour Mesures</button><button onClick={next}>Continuer vers le rapport →</button></div></div></section>
  }
  return <section><div className="card"><h2>Diagnostic et solutions d’amélioration</h2><div className="status ko">{c.diagnostic}</div><p><b>Valeur initiale :</b> {fmt(c.initial,2)} Ω · <b>Résistivité :</b> {m.resistivite||'—'} Ω.m</p><p className="hint">Les estimations sont des aides au choix basées sur le tableau pratique B13-23. La valeur réelle doit toujours être confirmée par mesure après travaux.</p></div><div className="solutionGrid">{sols.map((s,i)=><article className={`solution ${m.solutionRetenue===s.id?'chosen':''}`} key={s.id}><div className="solutionHead"><span>#{i+1} · Niveau travaux {s.work}/8</span><b>{s.title}</b></div><ReferenceDiagram solutionId={s.id} title={s.title}/><p><b>Emprise :</b> {s.footprint}</p><p><b>Matériel :</b> {s.material}</p><ol>{s.steps.map(x=><li key={x}>{x}</li>)}</ol><div className="values"><span>Initiale <b>{fmt(c.initial)} Ω</b></span><span>Électrode théorique <b>{fmt(s.electrode)} Ω</b></span><span>Après travaux estimée <b>{fmt(s.after)} Ω</b></span><span>Gain estimé <b>{fmt(s.gain)} Ω</b></span></div><button onClick={()=>update({solutionRetenue:s.id,reprise:s.steps.join(' · '),materielReprise:s.material})}>{m.solutionRetenue===s.id?'Solution retenue':'Choisir cette solution'}</button></article>)}</div>{chosen&&<div className="card"><h2>Solution retenue</h2><h3>{chosen.title}</h3><textarea value={m.diagnosticTerrain||''} onChange={e=>update({diagnosticTerrain:e.target.value})} placeholder="Diagnostic détaillé et justification du choix"/><textarea value={m.reprise||''} onChange={e=>update({reprise:e.target.value})}/></div>}<div className="workflowActions"><button className="secondaryAction" onClick={back}>← Retour Mesures</button><span className={chosen?'readyText':'warningText'}>{chosen?'✓ Solution retenue':IS_DESKTOP?'Aucune solution retenue — navigation autorisée':'Choisir une solution avant de continuer'}</span><button disabled={!chosen && !IS_DESKTOP} onClick={next}>{IS_DESKTOP&&!chosen?'Ouvrir Implantation sans solution →':'Continuer vers Implantation →'}</button></div></section>
}

function gpsBufferPolygon(lng,lat,radiusM=50,steps=32){
  const ring=[];
  const latRad=lat*Math.PI/180;
  for(let i=0;i<=steps;i++){
    const a=2*Math.PI*i/steps;
    const dx=Math.cos(a)*radiusM, dy=Math.sin(a)*radiusM;
    ring.push([lng+dx/(EARTH_M*Math.cos(latRad))*180/Math.PI,lat+dy/EARTH_M*180/Math.PI]);
  }
  return {type:'Polygon',coordinates:[ring]};
}
function cadastreCommuneName(fc){
  const p=fc?.features?.[0]?.properties||{};
  return p.nom_com||p.nom_commune||p.commune||p.libcom||p.libelle_commune||'';
}
async function requestCadastre(lng,lat,radiusM=50){
  const geom=gpsBufferPolygon(lng,lat,radiusM);
  if(window.secabDesktop?.fetchCadastre){
    const result=await window.secabDesktop.fetchCadastre({geom,radiusM});
    if(!result?.ok)throw new Error(result?.error||'Service cadastral indisponible');
    return result.data;
  }
  const url=`https://apicarto.ign.fr/api/cadastre/parcelle?geom=${encodeURIComponent(JSON.stringify(geom))}&source_ign=PCI&_limit=200`;
  const r=await fetch(url,{headers:{accept:'application/json'}});
  if(!r.ok)throw new Error(`IGN API Carto : erreur ${r.status}`);
  return r.json();
}

function Terrain({m,update,next,back}){
  function gps(){
    navigator.geolocation?.getCurrentPosition(
      p=>update({gpsLat:p.coords.latitude.toFixed(6),gpsLng:p.coords.longitude.toFixed(6),gpsAccuracy:Math.round(p.coords.accuracy)}),
      ()=>alert(IS_DESKTOP?'Géolocalisation indisponible sur ce poste. Saisissez les coordonnées si nécessaire.':'GPS indisponible ou refusé')
    )
  }
  async function add(e){
    const fs=[...e.target.files];
    const arr=await Promise.all(fs.map(f=>new Promise(res=>{const r=new FileReader();r.onload=()=>res({name:f.name,type:f.type,size:f.size,lastModified:f.lastModified,data:r.result,caption:''});r.readAsDataURL(f)})));
    update({photos:[...(m.photos||[]),...arr]});e.target.value=''
  }
  const gpsReady=Boolean(m.gpsLat&&m.gpsLng);
  return <section className="grid two">
    <div className="card"><h2>Terrain / GPS</h2>
      <div className="modeNotice">{IS_DESKTOP?'💻 Mode bureau : GPS facultatif. Vous pouvez consulter, corriger ou saisir les coordonnées manuellement.':'📱 Mode terrain : capture GPS requise avant la poursuite.'}</div>
      <button onClick={gps}>📍 {IS_DESKTOP?'Tenter la géolocalisation':'Capturer la position'}</button>
      {IS_DESKTOP&&<div className="form desktopGps"><Field label="Latitude (facultative)" value={m.gpsLat} onChange={v=>update({gpsLat:v})}/><Field label="Longitude (facultative)" value={m.gpsLng} onChange={v=>update({gpsLng:v})}/><Field label="Précision GPS (m)" value={m.gpsAccuracy} onChange={v=>update({gpsAccuracy:v})}/></div>}
      <p>{m.gpsLat||'—'}, {m.gpsLng||'—'} · précision {m.gpsAccuracy||'—'} m</p>
      <textarea placeholder="Observations terrain" value={m.observations||''} onChange={e=>update({observations:e.target.value})}/>
      <label className="photoBtn">Ajouter photos générales<input type="file" accept="image/*" multiple capture={IS_DESKTOP?undefined:'environment'} onChange={add}/></label>
    </div>
    <div className="card"><h2>Photos complémentaires</h2><div className="photos">{(m.photos||[]).map((p,i)=><figure key={i}><img src={p.data}/><input value={p.caption||''} placeholder="Légende" onChange={e=>{const a=[...m.photos];a[i]={...a[i],caption:e.target.value};update({photos:a})}}/><button onClick={()=>download(p.name,p.data)}>Original</button><button className="danger" onClick={()=>update({photos:m.photos.filter((_,x)=>x!==i)})}>Retirer</button></figure>)}</div></div>
    <div className="workflowActions"><button className="secondaryAction" onClick={back}>← Retour Identification</button><span className={gpsReady?'readyText':IS_DESKTOP?'desktopInfo':'warningText'}>{gpsReady?`✓ GPS renseigné · précision ${m.gpsAccuracy||'—'} m`:IS_DESKTOP?'GPS non renseigné — étape facultative au bureau':'Capturer la position avant de continuer'}</span><button disabled={!gpsReady&&!IS_DESKTOP} onClick={next}>{IS_DESKTOP&&!gpsReady?'Passer aux mesures →':'Continuer vers Mesures →'}</button></div>
  </section>
}

function xmlEsc(v){return String(v??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;')}
function featureCollection(name,features){return {type:'FeatureCollection',name,crs:{type:'name',properties:{name:'urn:ogc:def:crs:OGC:1.3:CRS84'}},features}}
function qgisProjectXml(m,layers){
  const layerXml=layers.map((l,i)=>`<maplayer type="vector" geometry="${l.geometry}" simplifyDrawingHints="1"><id>${l.id}</id><datasource>./${l.file}</datasource><layername>${xmlEsc(l.name)}</layername><provider encoding="UTF-8">ogr</provider><renderer-v2 type="singleSymbol"><symbols><symbol type="${l.symbol}" name="0"><layer class="${l.symbol==='line'?'SimpleLine':l.symbol==='marker'?'SimpleMarker':'SimpleFill'}" enabled="1"/></symbol></symbols></renderer-v2></maplayer>`).join('');
  return `<?xml version="1.0" encoding="UTF-8"?><qgis projectname="SECAB_${xmlEsc(m.affaire||m.uuid)}" version="3.34"><title>SECAB Couplage Expert — ${xmlEsc(m.affaire||m.uuid)}</title><projectCrs><spatialrefsys><authid>EPSG:4326</authid><description>WGS 84</description></spatialrefsys></projectCrs><layer-tree-group name="SECAB Couplage Expert">${layers.map(l=>`<layer-tree-layer id="${l.id}" name="${xmlEsc(l.name)}" checked="Qt::Checked"/>`).join('')}</layer-tree-group><projectlayers>${layerXml}</projectlayers><properties><Paths><Absolute type="bool">false</Absolute></Paths></properties></qgis>`;
}
function Implantation({m,update,next,back}){
  const c=compute(m), solutions=estimateSolutions(m);
  const [loadingCadastre,setLoadingCadastre]=useState(false);
  const [cadastreError,setCadastreError]=useState('');
  const autoStarted=React.useRef(false);
  const selected=m.implantation?.selectedSolution || (c.ok?'none':m.solutionRetenue||solutions[0]?.id||'none');
  const angle=Number(m.implantation?.orientation||0), noWork=selected==='none';
  const sol=solutions.find(x=>x.id===selected)||solutions[0];
  const analysis=noWork?{lines:[],parcels:[],convention:'NON',ruleText:'Installation existante conservée : aucune emprise nouvelle.'}:sol?analyzeImplantation(m,sol,angle):{lines:[],parcels:[],convention:'SOLUTION MANQUANTE',ruleText:'Sélectionner une solution.'};
  const lat=num(m.implantation?.centerLat||m.gpsLat),lng=num(m.implantation?.centerLng||m.gpsLng);
  const geo=allCoords(m.cadastre); const lineCoords=analysis.lines.flat(); const bounds=bbox(geo.length||lineCoords.length?[...geo,...lineCoords]:[[lng-.0002,lat-.0002],[lng+.0002,lat+.0002]]);
  const allParcels=(m.cadastre?.features||[]).map((f,i)=>({id:parcelId(f,i),f}));
  const solutionOptions=[{value:'none',label:'Aucune intervention — installation conforme'},...solutions.map(x=>({value:x.id,label:x.title}))];

  const loadCadastreAt=async(position)=>{
    const latitude=position.coords.latitude, longitude=position.coords.longitude, accuracy=Math.round(position.coords.accuracy||0);
    const radius=Math.max(30,Math.min(100,Number(m.cadastreSync?.radius||50)));
    setLoadingCadastre(true);setCadastreError('');
    update({gpsLat:String(latitude),gpsLng:String(longitude),gpsAccuracy:String(accuracy),cadastreSync:{...(m.cadastreSync||{}),status:'loading',message:'Interrogation automatique du cadastre IGN…',radius},implantation:{...(m.implantation||{}),centerLat:String(latitude),centerLng:String(longitude)}});
    try{
      const data=await requestCadastre(longitude,latitude,radius);
      if(data?.type!=='FeatureCollection')throw new Error('Réponse cadastrale non exploitable');
      const commune=cadastreCommuneName(data);
      const patch={cadastre:data,cadastreSync:{status:'ready',message:`${data.features?.length||0} parcelle(s) chargée(s) automatiquement`,loadedAt:new Date().toISOString(),radius,source:'IGN API Carto — PCI Express'},implantation:{...(m.implantation||{}),centerLat:String(latitude),centerLng:String(longitude)}};
      if(commune && COMMUNES.includes(commune))patch.commune=commune;
      update(patch);
    }catch(err){
      const msg=err?.message||'Impossible de charger le cadastre';setCadastreError(msg);
      update({cadastreSync:{...(m.cadastreSync||{}),status:'error',message:msg,radius}});
    }finally{setLoadingCadastre(false)}
  };
  const locateAndLoad=()=>{
    if(!navigator.geolocation)return setCadastreError('GPS indisponible sur cet appareil.');
    setLoadingCadastre(true);setCadastreError('');
    navigator.geolocation.getCurrentPosition(loadCadastreAt,e=>{setLoadingCadastre(false);setCadastreError(`Position impossible : ${e.message}`);update({cadastreSync:{...(m.cadastreSync||{}),status:'error',message:`GPS : ${e.message}`}})},{enableHighAccuracy:true,timeout:25000,maximumAge:0});
  };
  useEffect(()=>{if(!autoStarted.current&&!m.cadastre?.features?.length){autoStarted.current=true;locateAndLoad()}},[]);

  const importGeo=async(e,key)=>{const f=e.target.files?.[0];if(!f)return;try{const data=JSON.parse(await f.text());if(data.type!=='FeatureCollection')throw new Error();update({[key]:data});}catch{alert('Le fichier doit être un GeoJSON FeatureCollection en EPSG:4326.')}e.target.value=''};
  const setSelected=v=>update({solutionRetenue:v,implantation:{...(m.implantation||{}),selectedSolution:v}});
  const setAngle=v=>update({implantation:{...(m.implantation||{}),orientation:v}});
  const save=()=>update({solutionRetenue:selected,implantation:{...(m.implantation||{}),selectedSolution:selected,orientation:angle,analysis:{...analysis,parcels:analysis.parcels.map(x=>({id:x.id,status:x.status})),savedAt:new Date().toISOString()}}});

  const autoCandidates=useMemo(()=>{
    if(c.ok)return [{id:'none',title:'Aucune intervention',short:'Installation existante conservée',work:0,eff:10,angle:0,analysis:{lines:[],parcels:[],convention:'NON',ruleText:'Mesures conformes.'},score:100,reason:'Valeurs conformes : aucun travail nécessaire.'}];
    const out=[];
    solutions.forEach(s=>[0,45,90,135,180,225,270,315].forEach(a=>{
      const an=analyzeImplantation(m,s,a); const privateCount=an.parcels.filter(p=>landRule(p.status).need==='OUI').length; const unknownCount=an.parcels.filter(p=>landRule(p.status).need==='À VÉRIFIER').length;
      const constraintHits=(m.contraintes?.features||[]).filter(f=>sampleLines(solutionShape(s.id,a),.75).map(([x,y])=>toLngLat(x,y,lng,lat)).some(pt=>pointInGeom(pt,f.geometry))).length;
      const score=Math.max(0,100-s.work*5-privateCount*20-unknownCount*8-constraintHits*30+Math.min(20,s.eff*2));
      out.push({...s,angle:a,analysis:an,constraintHits,score,reason:constraintHits?`${constraintHits} contrainte(s) cartographique(s) détectée(s)`:privateCount?'Convention probable sur parcelle privée':an.parcels.length?'Implantation réalisable à confirmer sur site':'Données cadastrales insuffisantes'});
    }));
    const best=new Map();out.sort((a,b)=>b.score-a.score||a.work-b.work).forEach(x=>{if(!best.has(x.id))best.set(x.id,x)});return [...best.values()].sort((a,b)=>b.score-a.score||a.work-b.work);
  },[m.cadastre,m.contraintes,m.parcelStatus,m.implantation?.centerLat,m.implantation?.centerLng,m.gpsLat,m.gpsLng,m.resistivite,m.rm,m.rng,m.rni,m.rmn,m.rcDirect,m.terreConfig,m.mode,c.ok]);

  const chooseCandidate=x=>{setSelected(x.id);setAngle(x.angle);update({implantation:{...(m.implantation||{}),selectedSolution:x.id,orientation:x.angle,autoChoice:{score:x.score,reason:x.reason}}});};
  const exportGeo=()=>{if(noWork)return;download(`${safe(m.affaire)}_implantation.geojson`,JSON.stringify({type:'FeatureCollection',name:'SECAB implantation',features:analysis.lines.map((coordinates,i)=>({type:'Feature',properties:{affaire:m.affaire,solution:sol.title,branche:i+1,orientation:angle},geometry:{type:'LineString',coordinates}}))},null,2),'application/geo+json')};
  const exportSvg=()=>{const el=document.getElementById('implantation-plan');if(!el)return;download(`${safe(m.affaire)}_plan.svg`,new XMLSerializer().serializeToString(el),'image/svg+xml')};
  const sync=m.cadastreSync||{};

  return <section className="grid two"><div className="card"><h2>Carte et implantation automatique</h2><p className="hint">Le technicien ne prépare rien en amont : le GPS localise le poste puis SECAB Couplage Expert interroge automatiquement le cadastre IGN autour de la position.</p>
    <div className="actions"><button onClick={locateAndLoad} disabled={loadingCadastre}>{loadingCadastre?'⏳ Chargement GPS + cadastre…':'📍 Localiser le poste et charger le cadastre'}</button></div>
    <div className={`status ${sync.status==='ready'?'ok':sync.status==='error'?'ko':''}`}><b>{sync.status==='ready'?'Cadastre chargé automatiquement':sync.status==='loading'?'Chargement en cours':'Cadastre à charger'}</b><span>{sync.message||'Le chargement démarre automatiquement à l’ouverture de cet onglet.'}</span>{cadastreError&&<small>{cadastreError}</small>}</div>
    <div className="mapSyncStatus"><b>Situation terrain</b><span>GPS : {Number.isFinite(lat)&&Number.isFinite(lng)?`${fmt(lat,6)} / ${fmt(lng,6)}`:'non positionné'}</span><span>Précision : {m.gpsAccuracy?`${m.gpsAccuracy} m`:'—'}</span><span>Rayon cadastral : {sync.radius||50} m</span><span>Parcelles : {m.cadastre?.features?.length||0}</span><span>Source : {sync.source||'IGN API Carto — PCI Express'}</span></div>
    <div className="form"><Field label="Latitude centre" value={m.implantation?.centerLat||m.gpsLat} onChange={v=>update({implantation:{...(m.implantation||{}),centerLat:v}})}/><Field label="Longitude centre" value={m.implantation?.centerLng||m.gpsLng} onChange={v=>update({implantation:{...(m.implantation||{}),centerLng:v}})}/><label>Rayon de chargement cadastral<select value={sync.radius||50} onChange={e=>update({cadastreSync:{...sync,radius:Number(e.target.value)}})}><option value="30">30 m</option><option value="50">50 m</option><option value="75">75 m</option><option value="100">100 m</option></select></label><Select label="Décision / solution" value={selected} onChange={setSelected} options={solutionOptions}/>{!noWork&&<label>Orientation : {angle}°<input type="range" min="0" max="355" step="5" value={angle} onChange={e=>setAngle(Number(e.target.value))}/></label>}</div>
    {c.ok&&<div className="status ok">Mesures conformes : aucune intervention peut être retenue.</div>}
    <div className={`status ${analysis.convention==='OUI'?'ko':analysis.convention==='NON'||analysis.convention==='NON*'?'ok':''}`}>Convention : {analysis.convention}</div><p>{analysis.ruleText||'Les parcelles sont déterminées automatiquement autour du GPS.'}</p>
    <h3>Parcelles traversées</h3>{analysis.parcels.length?analysis.parcels.map(p=><div className="parcelRow" key={p.id}><b>{p.id}</b><span>{p.status}</span><strong>{landRule(p.status).need}</strong></div>):<p className="hint">{noWork?'Aucune emprise nouvelle.':m.cadastre?.features?.length?'La solution ne traverse aucune parcelle détectée.':'Cadastre non encore disponible.'}</p>}
    <div className="actions"><button onClick={save}>Enregistrer l’implantation</button><button onClick={exportGeo} disabled={noWork}>Exporter GeoJSON</button><button onClick={exportSvg}>Exporter le plan</button></div>
    <details className="advanced"><summary>Secours / administration cartographique</summary><p>L’import manuel reste disponible uniquement en secours si le service IGN ou la connexion terrain est indisponible.</p><label className="photoBtn">Importer cadastre GeoJSON<input type="file" accept=".geojson,.json" onChange={e=>importGeo(e,'cadastre')}/></label><label className="photoBtn secondary">Importer réseaux / contraintes<input type="file" accept=".geojson,.json" onChange={e=>importGeo(e,'contraintes')}/></label></details>
  </div><div className="card mapCard"><h2>Plan cadastral intégré</h2><svg id="implantation-plan" viewBox="0 0 900 560" role="img"><rect width="900" height="560" fill="#f7fafc"/>{(m.cadastre?.features||[]).map((f,i)=>{const rings=geometryRings(f.geometry);return rings.map((r,j)=><path key={`${i}-${j}`} d={pathForRing(r,bounds)} fill={analysis.parcels.some(x=>x.id===parcelId(f,i))?'#ffe0b2':'#e4edf7'} stroke="#64748b" strokeWidth="1.2"/>)} )}{analysis.lines.map((l,i)=><path key={i} d={linePath(l,bounds)} fill="none" stroke="#e11d48" strokeWidth="5" strokeLinecap="round"/>)}<circle cx="450" cy="280" r="8" fill="#0f2744"/><text x="25" y="35" fill="#0f2744" fontSize="18" fontWeight="700">{m.affaire||'Affaire'} — {noWork?'Aucune intervention':sol.short}</text><text x="25" y="60" fill="#475569" fontSize="13">{noWork?'Installation existante conservée':`Orientation ${angle}° · parcelles ${analysis.parcels.map(x=>x.id).join(', ')||'—'}`}</text></svg><div className="legend"><span><i className="parcelHit"></i> Parcelle traversée</span><span><i className="implantLine"></i> Implantation proposée</span></div>
    <h3>Propositions automatiques</h3><div className="candidateList">{autoCandidates.map((x,i)=><button key={`${x.id}-${x.angle}`} className={`candidate ${selected===x.id&&angle===x.angle?'selectedCandidate':''}`} onClick={()=>chooseCandidate(x)}><span>#{i+1} · score {Math.round(x.score)}/100</span><b>{x.title}</b><small>{x.id==='none'?x.reason:`Orientation ${x.angle}° · travaux ${x.work}/8 · efficacité ${x.eff}/10`}</small><em>{x.reason}</em></button>)}</div>
    <h3>Nature foncière des parcelles</h3><div className="parcelEditor">{allParcels.map(p=><label key={p.id}>{p.id}<select value={m.parcelStatus?.[p.id]||'Non renseigné'} onChange={e=>update({parcelStatus:{...(m.parcelStatus||{}),[p.id]:e.target.value}})}>{['Non renseigné','EDF / Enedis','Privé','Commune','Département','État','ONF','Domaine public routier'].map(x=><option key={x}>{x}</option>)}</select></label>)}</div>
  </div><div className="workflowActions"><button className="secondaryAction" onClick={back}>← Retour Diagnostic</button><span className={m.implantation?.selectedSolution?'readyText':'warningText'}>{m.implantation?.selectedSolution?'✓ Implantation enregistrée':IS_DESKTOP?'Implantation facultative au bureau':'Sélectionner ou confirmer une implantation'}</span><button disabled={!m.implantation?.selectedSolution && !IS_DESKTOP} onClick={next}>{IS_DESKTOP&&!m.implantation?.selectedSolution?'Ouvrir le rapport sans implantation →':'Générer le rapport →'}</button></div></section>
}

function packageRecord(r){return {type:'SECAB_AFFAIRE_PACKAGE',version:'28.0.0',uuid:r.uuid||r.id,exportedAt:new Date().toISOString(),record:r};}
function Registry({records,setRecords,active}){ function expOne(){download(`${safe(active.affaire||active.uuid)}.secabpkg`,JSON.stringify(packageRecord(active),null,2),'application/json')} function expDay(){download(`SECAB_journee_${today()}.secabday`,JSON.stringify({type:'SECAB_DAY',version:'28.0.0',records:records.map(packageRecord)},null,2),'application/json')} function imp(e){[...e.target.files].forEach(f=>{const rd=new FileReader();rd.onload=()=>{try{const d=JSON.parse(rd.result),incoming=d.type==='SECAB_DAY'?d.records.map(x=>x.record):[d.record||d];setRecords(old=>{const map=new Map(old.map(x=>[x.uuid||x.id,x]));incoming.forEach(x=>map.set(x.uuid||x.id,x));return [...map.values()]})}catch{alert(`Fichier incompatible : ${f.name}`)}};rd.readAsText(f)});e.target.value=''} function csv(){const cols=['uuid','rapport','affaire','codeGdo','commune','typeOuvrage','terreConfig','date','technicien','rm','rng','rni','rmn','rcDirect','resistivite','distance','diagnosticTerrain','solutionRetenue','observations','statut'];const rows=[cols.join(';'),...records.map(r=>cols.map(k=>`"${String(r[k]??'').replace(/"/g,'""')}"`).join(';'))];download(`SECAB_registre_${today()}.csv`,rows.join('\n'),'text/csv;charset=utf-8')} return <section className="card"><h2>Registre EDF / DOE</h2><div className="actions"><button onClick={expOne}>Exporter affaire .secabpkg</button><button onClick={expDay}>Exporter journée .secabday</button><label className="photoBtn">Importer packages<input type="file" multiple accept=".secabpkg,.secabday,application/json" onChange={imp}/></label><button onClick={csv}>Exporter CSV global</button></div><p className="hint">Les packages peuvent être déposés dans un dossier Google Drive SECAB. Ils contiennent les données et les photos originales en qualité native.</p>{records.map(r=><div className="recordRow" key={r.id}><b>{r.affaire||'Sans affaire'}</b><span>{r.commune}</span><span>{r.rapport||r.uuid}</span><span>{Object.values(r.measurePhotos||{}).filter(Boolean).length} photos mesure</span></div>)}</section> }

async function buildPortfolioPdf(m){
  const pdf=await PDFDocument.create(); const font=await pdf.embedFont(StandardFonts.Helvetica), bold=await pdf.embedFont(StandardFonts.HelveticaBold); const logoBytes=await fetch('./secab-logo.jpg').then(r=>r.arrayBuffer()); const logo=await pdf.embedJpg(logoBytes);
  const addPage=()=>{const p=pdf.addPage([595.28,841.89]);const {width,height}=p.getSize();p.drawImage(logo,{x:55,y:height/2-100,width:485,height:190,opacity:.15});return p};
  let page=addPage(), y=790; const text=(t,size=10,b=false)=>{if(y<70){page=addPage();y=790}page.drawText(String(t||'—'),{x:45,y,size,font:b?bold:font,color:rgb(.08,.12,.2)});y-=size+8};
  text('RAPPORT DE CONTRÔLE DES PRISES DE TERRE',17,true); text(`SECAB · Référentiel EDF B13-23`,11,true); y-=10; [['Affaire',m.affaire],['Code GDO',m.codeGdo],['Commune',m.commune],['Type d’ouvrage',m.typeOuvrage],['Configuration',m.terreConfig==='interconnectee'?'Interconnectée':'Séparée'],['Technicien',m.technicien],['Date',m.date]].forEach(([a,b])=>text(`${a} : ${b}`)); const c=compute(m); y-=8;text('RÉSULTATS',13,true);text(`RM : ${m.rm||'—'} Ω`);if(m.terreConfig==='interconnectee')text(`RNg : ${m.rng||'—'} Ω`);else {text(`RNi : ${m.rni||'—'} Ω`);text(`RMN : ${m.rmn||'—'} Ω`);text(`Rc : ${fmt(c.rc,3)} Ω`);text(`c = Rc / RM : ${fmt(c.c,4)}`)}text(`Conclusion : ${c.ok?'CONFORME':'NON CONFORME'}`,12,true);y-=8;text('DIAGNOSTIC ET SOLUTION',13,true);text(m.diagnosticTerrain||c.diagnostic);const s=ELECTRODES.find(x=>x.id===m.solutionRetenue);const noWork=m.solutionRetenue==='none';text(`Décision : ${noWork?'Aucune intervention — installation existante conservée':(s?.title||'Non renseignée')}`);text(`Matériel : ${noWork?'Aucun':(m.materielReprise||s?.material||'—')}`);
  if(s){try{
    page=addPage();
    page.drawText(`SOLUTION RETENUE - ${s.title}`,{x:45,y:790,size:14,font:bold,color:rgb(.08,.12,.2)});
    const refBytes=await fetch(`./b1323/${s.id}.png`).then(r=>r.arrayBuffer());
    const refImg=await pdf.embedPng(refBytes);
    const refScale=Math.min(430/refImg.width,620/refImg.height);
    page.drawImage(refImg,{x:(595-refImg.width*refScale)/2,y:120,width:refImg.width*refScale,height:refImg.height*refScale});
    page.drawText('Extrait du mémento EDF B13-23 - page 8.',{x:45,y:90,size:9,font});
  }catch{}}

  const originals=[...Object.values(m.measurePhotos||{}).filter(Boolean),...(m.photos||[])]; for(const p of originals){ try{await pdf.attach(dataUrlBytes(p.data),p.name||'photo.jpg',{mimeType:p.type||'image/jpeg',description:p.label||p.caption||'Photo originale SECAB',creationDate:new Date(p.lastModified||Date.now())})}catch{} }
  for(const p of originals){try{page=addPage();const bytes=dataUrlBytes(p.data);const img=(p.type||'').includes('png')?await pdf.embedPng(bytes):await pdf.embedJpg(bytes);const scale=Math.min(500/img.width,650/img.height,1);page.drawText(p.label||p.caption||p.name||'Photo',{x:45,y:790,size:14,font:bold});page.drawImage(img,{x:(595-img.width*scale)/2,y:100,width:img.width*scale,height:img.height*scale})}catch{}}
  const bytes=await pdf.save();download(`${safe(m.rapport||m.affaire||m.uuid)}_Portfolio_SECAB.pdf`,bytes,'application/pdf');
}

function Report({m}){ 
  const c=compute(m), sol=estimateSolutions(m).find(s=>s.id===m.solutionRetenue), photos=[...Object.entries(m.measurePhotos||{}).filter(([,p])=>p).map(([k,p])=>({...p,caption:MEASURE_META[k].label})),...(m.photos||[])]; 
  return <section className="report card">
    <img className="watermark" src="./secab-logo.jpg"/>
    <div className="reportContent">
      <div className="reportHead reportBlock">
        <div><h2>Rapport de contrôle des prises de terre</h2><p>SECAB · Référentiel EDF B13-23</p></div>
        <div className="actions"><button onClick={()=>window.print()}>Imprimer / PDF</button><button onClick={()=>buildPortfolioPdf(m)}>PDF Portfolio + originaux</button></div>
      </div>

      <section className="reportBlock">
        <h3>Identification de l’affaire</h3>
        <div className="reportGrid">
          <p><b>Affaire :</b> {m.affaire}</p>
          <p><b>Code GDO :</b> {m.codeGdo}</p>
          <p><b>Commune :</b> {m.commune}</p>
          <p><b>Type d’ouvrage :</b> {m.typeOuvrage}</p>
          <p><b>Configuration :</b> {m.terreConfig==='interconnectee'?'Interconnectée':'Séparée'}</p>
          <p><b>Technicien :</b> {m.technicien||'—'}</p>
        </div>
      </section>

      <section className="reportBlock">
        <h3>Mesures et conclusion</h3>
        <table><tbody>
          <tr><td>RM</td><td>{m.rm||'—'} Ω</td></tr>
          {m.terreConfig==='interconnectee'
            ?<tr><td>RNg</td><td>{m.rng||'—'} Ω</td></tr>
            :<><tr><td>RNi</td><td>{m.rni||'—'} Ω</td></tr><tr><td>RMN</td><td>{m.rmn||'—'} Ω</td></tr><tr><td>Rc</td><td>{fmt(c.rc,3)} Ω</td></tr><tr><td>c = Rc / RM</td><td>{fmt(c.c,4)}</td></tr></>}
          <tr><td>Conclusion</td><td><b>{c.ok?'CONFORME':'NON CONFORME'}</b></td></tr>
        </tbody></table>
      </section>

      <section className="reportBlock">
        <h3>Diagnostic</h3>
        <p>{m.diagnosticTerrain||c.diagnostic}</p>
      </section>

      <section className="reportBlock solutionReportBlock">
        <h3>Solution retenue</h3>
        {m.solutionRetenue==='none'?<div className="status ok"><h4>Aucune intervention nécessaire</h4><p>Les valeurs sont conformes. L’installation existante est conservée sans création d’une nouvelle prise de terre.</p></div>:sol?<div className="reportSolution">
          <h4>{sol.title}</h4>
          <ReferenceDiagram solutionId={sol.id} title={sol.title}/>
          <p><b>Valeur initiale :</b> {fmt(c.initial)} Ω</p>
          <p><b>Valeur estimée après travaux :</b> {fmt(sol.after)} Ω</p>
          <p><b>Matériel :</b> {sol.material}</p>
          <ol>{sol.steps.map(x=><li key={x}>{x}</li>)}</ol>
          <p className="sourceNote">Schéma reproduit à partir du tableau « Choix de la forme des prises de terre » du mémento EDF B13-23.</p>
        </div>:<p>Non renseignée.</p>}
      </section>

      <section className="reportBlock">
        <h3>Implantation et analyse foncière</h3>
        {m.implantation?.analysis?.parcels?.length?<><p><b>Solution implantée :</b> {ELECTRODES.find(x=>x.id===m.implantation.selectedSolution)?.title||'—'}</p><p><b>Orientation :</b> {m.implantation.orientation||0}°</p><p><b>Parcelles traversées :</b> {m.implantation.analysis.parcels.map(x=>x.id).join(', ')}</p><p><b>Convention :</b> {m.implantation.analysis.convention}</p><p>{m.implantation.analysis.ruleText}</p></>:<p>Plan d’implantation non renseigné.</p>}
      </section>

      <section className="reportBlock photosReportBlock">
        <h3>Photos et pièces justificatives</h3>
        <div className="reportPhotos">{photos.map((p,i)=><figure key={i}><img src={p.data}/><figcaption>{p.caption||p.label||p.name}<br/><button onClick={()=>download(p.name||`photo-${i+1}.jpg`,p.data)}>Extraire l’original</button></figcaption></figure>)}</div>
        <p className="hint">Le bouton « PDF Portfolio + originaux » joint les fichiers photo originaux au PDF sans recompression.</p>
      </section>
    </div>
  </section> 
}

createRoot(document.getElementById('root')).render(<App/>);

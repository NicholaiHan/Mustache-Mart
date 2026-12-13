import {EXPRESS_STATIONS} from './mega-layout.mjs';
export function renderElevatorDirectory({panel,state,currentStation,totalItems,onChoose}){
 const el=id=>panel.querySelector('#'+id);
 el('elevatorCurrent').textContent='FAST TRAVEL / '+currentStation.label;
 el('elevatorProgress').textContent=(state.stocked/totalItems*100).toFixed(1)+'% complete';
 el('elevatorComplete').textContent=state.stocked.toLocaleString()+' / '+totalItems.toLocaleString();
 const list=el('elevatorlist');list.replaceChildren();
 el('elevatorDestination').textContent=currentStation.label+' · CURRENT STATION';
 for(const [i,station] of EXPRESS_STATIONS.entries()){
  const current=station.id===currentStation.id;
  const btn=document.createElement('button');btn.className='elevatorFloor'+(current?' isCurrent':'');
  btn.type='button';btn.disabled=current;btn.dataset.station=station.id;
  btn.setAttribute('aria-label','Travel to '+station.label+(current?' (current station)':''));
  const number=document.createElement('strong');number.className='floorNumber';number.textContent=String(i+1).padStart(2,'0');
  const status=document.createElement('span');status.className='floorState';status.textContent=current?'YOU ARE HERE':station.label;
  const summary=document.createElement('small');summary.className='floorPercent';summary.textContent=current?station.label:'SAME FLOOR · FAST TRAVEL';
  btn.append(number,status,summary);btn.addEventListener('click',()=>onChoose(station));list.append(btn);
 }
}

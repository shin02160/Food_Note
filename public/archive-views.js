import { collections, currentMonth, dayStamp, monthDays, shiftMonth, visitFacts, visitPlace, visitUsage } from './archive-model.js';
import { periodRecords } from './statistics.js';

export function createArchiveViews({ $, el, photo, badge, detail, tab, gallery, mapLinks }) {
  let period='all', day='', mode='timeline', collection='';
  const button=(label,action)=>{const b=el('button',label);b.type='button';b.onclick=action;return b;};
  const panel=(title,description,root)=>{root.replaceChildren(el('h2',title),el('p',description,'meta'));return root;};
  const section=(title,cls='archive-card')=>{const box=el('section',null,cls);box.append(el('h3',title));return box;};
  const grid=()=>el('div',null,'archive-grid');
  function visitRow(visit,places,privateView,{showPhoto=true,priority=false}={}) {
    const row=el('article',null,'archive-visit'), place=visitPlace(visit,places);
    row.append(el('time',dayStamp(visit.date),'date-stamp'));
    if(showPhoto&&visit.photos?.length){
      const media=el('div',null,'archive-visit-media');
      media.append(photo(visit,0,{priority}));
      row.append(media);
    }
    const text=el('div'), snapshot=visit.snapshot||visit;
    text.append(el('h3',(snapshot.name||visit.name||'상호명 미기록').replaceAll('_',' ')),el('p',[snapshot.region,snapshot.area,visitUsage(visit)].filter(Boolean).join(' · '),'meta'));
    if(visit.menu||visit.purchases)text.append(el('p',[visit.menu,visit.purchases].filter(Boolean).join(' · ')));
    if(visit.revisit)text.append(badge(visit.revisit));
    if(privateView&&visit.review)text.append(el('p',visit.review,'full-text'));
    if(place){
      const opener=button('방문 상세',()=>detail({...place,id:visit.id},opener));
      opener.dataset.placeId=visit.id;
      const actions=el('div',null,'visit-actions');
      actions.append(opener,button('장소 보기',()=>detail(place)));
      text.append(actions);
    }
    row.append(text);return row;
  }
  function calendar(month,records,onMonth,onDay) {
    const nav=el('div',null,'calendar-nav'), cal=el('div',null,'archive-calendar');
    nav.append(button('이전 달',()=>onMonth(shiftMonth(month,-1))),el('strong',month),button('다음 달',()=>onMonth(shiftMonth(month,1))));
    const {offset,length}=monthDays(month);
    const counts=new Map();
    for(const visit of periodRecords(records,month))counts.set(visit.date,(counts.get(visit.date)||0)+1);
    for(const name of ['일','월','화','수','목','금','토'])cal.append(el('span',name,'meta'));
    for(let i=0;i<offset;i++)cal.append(el('span'));
    for(let i=1;i<=length;i++){
      const date=month+'-'+String(i).padStart(2,'0'),count=counts.get(date);
      if(!count){cal.append(el('span',i));continue;}
      const b=button(i,()=>onDay(date));
      b.setAttribute('aria-label',date+' 방문 기록 보기');
      cal.append(b);
    }
    const box=el('div');box.append(nav,cal);return box;
  }
  let homeMonth='';
  function home(records,places,privateView,partial,actions){
    const root=panel('나의 장소 기록','좋아했던 장소와 최근 방문을 다시 찾아보세요.', $('homePanel'));
    const facts=visitFacts(records,places), latest=facts.visits.find(visit=>visit.date);
    const columns=el('div',null,'home-columns'), main=el('div'), side=el('div');
    if(latest){
      const feature=section('가장 최근 방문','archive-card editorial-feature');
      feature.append(visitRow(latest,places,privateView,{priority:!$('archive').hidden}));main.append(feature);
    }
    const recent=section('최근 방문 기록');
    for(const visit of facts.visits.filter(visit=>visit.date).slice(0,5))recent.append(visitRow(visit,places,privateView,{showPhoto:visit.id!==latest?.id}));
    if(!latest)recent.append(el('p','날짜가 기록된 방문이 없어요.'));
    recent.append(button('전체 방문 기록',()=>tab('visits')));main.append(recent);
    const explore=section('나의 컬렉션');
    const shortcuts=el('div',null,'collection-shortcuts');
    explore.append(shortcuts);
    for(const item of collections(places,records).slice(0,3))shortcuts.append(button(item.label,()=>{collection=item.id;tab('collections');}));
    const rediscover=facts.positivePlaces.filter(place=>place.date).sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id))[0];
    if(rediscover){shortcuts.append(button('다시 발견 · '+rediscover.name,()=>detail(rediscover)));explore.append(el('p','또 갈래 평가 장소 중 최근 방문일이 가장 오래된 장소','meta'));}
    main.append(explore);
    const metrics=section(partial?'조회된 기록 요약 · 일부 조회 실패':'아카이브 요약');
    const tiles=grid();
    for(const [label,n,action] of [
      ['방문한 장소',facts.ids.size,()=>actions('visited')],
      ['방문 기록',facts.visits.length,()=>tab('visits')],
      ['또 갈래 장소',facts.positivePlaces.length,()=>actions('positive')],
      ...(privateView?[['위시 장소',places.filter(place=>place.wishlist).length,()=>tab('wishlist')]]:[]),
    ])tiles.append(button(label+' '+n,action));
    metrics.append(tiles);
    if(facts.missing)metrics.append(el('p','장소 연결 미확인 방문 '+facts.missing+'건은 장소 집계에서 제외했습니다.','meta'));
    side.append(metrics);
    const month=section('방문 달력');
    homeMonth ||= latest?.date.slice(0,7)||currentMonth();
    month.append(calendar(homeMonth,records,next=>{homeMonth=next;home(records,places,privateView,partial,actions);},date=>{period=date.slice(0,7);day=date;mode='timeline';tab('visits');}));
    side.append(month);columns.append(main,side);root.append(columns);
  }
  function visits(records,places,privateView){
    const root=panel('방문 기록','날짜, 메뉴, 사진과 함께 방문을 돌아보세요.', $('visitsPanel'));
    const controls=el('div',null,'archive-actions'), select=el('select');
    select.setAttribute('aria-label','방문 기간');
    const periods=[...new Set(records.flatMap(visit=>visit.date?[visit.date.slice(0,4),visit.date.slice(0,7)]:[]))].sort().reverse();
    select.append(new Option('전체 기간','all'),...[...new Set([...periods,...(period==='all'?[]:[period])])].map(value=>new Option(value,value)));
    select.value=period;
    select.onchange=()=>{period=select.value;day='';visits(records,places,privateView);};
    controls.append(select);
    for(const [key,label] of [['timeline','타임라인'],['calendar','달력'],['gallery','갤러리']]){
      const b=button(label,()=>{mode=key;if(key==='gallery')gallery(period);else visits(records,places,privateView);});
      b.setAttribute('aria-pressed',String(mode===key));controls.append(b);
    }
    root.append(controls);
    if(mode==='calendar'){
      const month=period.length===7?period:(records.find(visit=>visit.date?.startsWith(period==='all'?'':period))?.date.slice(0,7)||currentMonth());
      root.append(calendar(month,records,next=>{period=next;day='';visits(records,places,privateView);},date=>{period=date.slice(0,7);day=date;mode='timeline';visits(records,places,privateView);}));
      return;
    }
    if(mode==='gallery')mode='timeline';
    const filtered=periodRecords(records,period).filter(visit=>!day||visit.date===day);
    if(day)root.append(button(day+' · 날짜 필터 해제',()=>{day='';visits(records,places,privateView);}));
    root.append(el('p',filtered.length+'건','meta'));
    if(!filtered.length)root.append(el('p','선택한 기간에 방문 기록이 없어요.'));
    let last;
    for(const visit of filtered){
      const month=visit.date?.slice(0,7)||'날짜 미확인';
      if(last!==month){root.append(el('h3',month));last=month;}
      root.append(visitRow(visit,places,privateView));
    }
  }
  function showCollections(records,places,privateView){
    const root=panel('컬렉션','장소와 방문 기록을 조건별로 모아 봅니다.', $('collectionsPanel'));
    const items=collections(places,records), tiles=grid();
    for(const item of items){
      const card=section(item.label,'archive-card collection-card'), entries=item.visits||item.places;
      const cover=item.places?.[0]?.cover;
      const media=el('div',null,'collection-media');
      if(cover)media.append(photo({...item.places[0],photos:[cover]}));
      else{media.setAttribute('aria-hidden','true');media.textContent='사진 없음';}
      card.append(media);
      card.append(el('p',item.rule,'meta'),button(entries.length+(item.visits?'건 보기':'곳 보기'),()=>{collection=item.id;showCollections(records,places,privateView);$('collectionResult').focus();}));
      tiles.append(card);
    }
    root.append(tiles);
    const selected=items.find(item=>item.id===collection);
    if(!selected)return;
    const result=section(selected.label);result.id='collectionResult';result.tabIndex=-1;
    for(const visit of selected.visits||[])result.append(visitRow(visit,places,privateView));
    for(const place of selected.places||[])result.append(button(place.name,()=>detail(place)));
    if(!(selected.visits||selected.places).length)result.append(el('p','조건에 맞는 기록이 없어요.'));
    root.append(result);
  }
  function map(places){
    const root=panel('지도','확인된 좌표가 없어 장소 목록과 등록된 지도 링크를 제공합니다.', $('mapPanel'));
    root.append(el('p','좌표 미확인 '+places.length+'곳','meta'));
    for(const place of places){
      const card=section(place.name);
      card.append(el('p',place.address||[place.region,place.area].filter(Boolean).join(' · ')||'주소 미기록'));
      card.append(...mapLinks(place),button('장소 보기',()=>detail(place)));
      root.append(card);
    }
  }
  return {home,visits,collections:showCollections,map};
}

import { periodRecords, placeCategory, restaurantRegion, shopKey, usageLabels } from './statistics.js';

export const ratings = ['또 갈래','보통','재방문 X'];
export const uniqueVisits = records => [...new Map(records.map(record => [record.id, record])).values()]
  .sort((a,b) => (b.date||'').localeCompare(a.date||'') || a.id.localeCompare(b.id));

export function visitFacts(records, places) {
  const visits=uniqueVisits(records);
  const ids=new Map();
  for(const visit of visits)if(visit.shopId)ids.set(visit.shopId,(ids.get(visit.shopId)||0)+1);
  const rated=visits.filter(visit=>ratings.includes(visit.revisit));
  return {visits, ids, missing:visits.filter(visit=>!visit.shopId).length, rated,
    positive:rated.filter(visit=>visit.revisit==='또 갈래').length,
    repeat:[...ids.values()].filter(count=>count>1).length,
    positivePlaces:places.filter(place=>ids.has(place.id)&&place.revisit==='또 갈래')};
}

const isFoodGroup = place => ['카페','베이커리','디저트'].includes(place.placeType)||['카페','베이커리','디저트'].includes(place.type);
export function collections(places, records) {
  const month=records.find(visit=>visit.date)?.date.slice(0,7);
  return [
    {id:'favorite-food',label:'또 갈래 일식',rule:'음식 종류 일식 · 장소 대표 평가 또 갈래',places:places.filter(place=>place.type==='일식'&&place.revisit==='또 갈래')},
    {id:'cafe',label:'카페·디저트',rule:'카페·베이커리·디저트 분류',places:places.filter(isFoodGroup)},
    {id:'region',label:'지역별 장소',rule:'지역을 선택해 저장 장소 탐색',places:places.filter(place=>restaurantRegion(place)!=='지역 미입력')},
    ...(month?[{id:'month',label:month+' 방문 기록',rule:'최근 기록이 있는 월 · 방문 기준',visits:periodRecords(records,month),month}]:[]),
    {id:'repeat',label:'두 번 이상 방문한 장소',rule:'같은 지점에 연결된 방문 2회 이상',places:places.filter(place=>place.visitCount>=2&&place.visits.some(visit=>visit.shopId===place.id))},
    {id:'shopping',label:'쇼핑 스팟',rule:'장소 유형 쇼핑',places:places.filter(place=>placeCategory(place)==='쇼핑')},
  ];
}

export function matchVisitFilters(visit, filters) {
  return (!filters.menu||visit.menuCategories?.includes(filters.menu))&&
    (!filters.usage||visit.usageMode===filters.usage)&&
    (!filters.period||periodRecords([visit],filters.period).length>0);
}

const dateOnly = date => new Date(date+'T12:00:00+09:00');
export function dayStamp(date) {
  if(!date)return '날짜 미확인';
  return date.slice(5).replace('-','/')+' ('+new Intl.DateTimeFormat('ko-KR',{weekday:'short',timeZone:'Asia/Seoul'}).format(dateOnly(date))+')';
}
export function shiftMonth(month, offset) {
  const [year,value]=month.split('-').map(Number);
  return new Date(Date.UTC(year,value-1+offset,1)).toISOString().slice(0,7);
}
export function monthDays(month) {
  const [year,value]=month.split('-').map(Number);
  return {offset:new Date(Date.UTC(year,value-1,1)).getUTCDay(),length:new Date(Date.UTC(year,value,0)).getUTCDate()};
}
export const currentMonth=()=>new Intl.DateTimeFormat('sv-SE',{year:'numeric',month:'2-digit',timeZone:'Asia/Seoul'}).format(new Date());

export function visitPlace(visit, places) {
  return places.find(place=>place.id===(visit.shopId||shopKey(visit)));
}
export const visitUsage = visit => usageLabels[visit.usageMode]||'미확인';

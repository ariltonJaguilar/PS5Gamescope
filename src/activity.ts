// Live Steam activity for the themes that show it as part of their own look (Wii U Plaza now, the 3DS later):
// notifications, friends (online / playing), a game's achievements (names, icons, unlock times) and the
// facts for a "details" card. Everything reads Steam's own UI stores and SteamClient when they exist and
// returns empty lists when they do not, so a theme never has to guard against missing data.
// See handoff-notes/notifications-details-data.md for the sources and how to call each helper.
import {useEffect,useRef,useState} from "react";
import {Game,achievements,fmtLastPlayed,fmtPlaytime} from "./library";
import {useDownloads} from "./downloads";
import {NoticeSound,playNoticeSound,useSteamStatus,getSteamNotificationTray} from "./steam";
import {deckCompat,useProtonTier} from "./badges";
import {accountIdFromSteamId64,applyNicknames,findFriendBySteamId64,friendName,nicknameOf,normalizeFriendsWhoPlay} from "./steamData";

export type NoticeKind="friend"|"message"|"download"|"achievement"|"other";
export interface Notice{id:string;kind:NoticeKind;title:string;body:string;appid?:number;time?:number;unread:boolean}
export interface Friend{id:string;name:string;persona?:string;nickname?:string;online:boolean;game?:string;appid?:number;avatar?:string;statusText?:string;personaState?:number;lastSeen?:number;device?:string}
export interface Ach{id:string;name:string;desc:string;achieved:boolean;hidden?:boolean;time:number;image?:string;percent?:number}
export interface AchList{unlocked:number;total:number;percent:number;items:Ach[];recent:Ach[];loaded:boolean}

const root=()=>globalThis as any;
const arr=(v:any):any[]=>Array.isArray(v)?v:v&&typeof v.values==="function"&&!(typeof v==="string")?Array.from(v.values()):v&&typeof v==="object"?Object.values(v):[];
const steamBool=(v:any):boolean=>typeof v==="boolean"?v:typeof v==="number"?v!==0:typeof v==="string"?["1","true","yes"].includes(v.trim().toLowerCase()):false;
const steamIdValue=(value:any):string=>{
  const candidate=value&&typeof value==="object"?(value.steamid??value.steamID??value.m_steamid??value.m_steamID??value.accountid??value.accountID??value.m_unAccountID??value.id??""):value;
  if(typeof candidate==="bigint")return candidate.toString();
  return typeof candidate==="string"||typeof candidate==="number"?String(candidate).trim():"";
};
/** Normalize the SteamClient response and its protobuf variants into one stable achievement list. */
export function normalizeAchievements(response:any,appid:number):Ach[]{
  const data=response?.data??response;
  let raw=arr(data?.rgAchievements??response?.rgAchievements??data?.achievements??response?.achievements);
  if(!raw.length){
    const groups=[data?.vecAchievedHidden,data?.vecHighlight,data?.vecUnachieved,data?.vecAchieved,response?.vecAchievedHidden,response?.vecHighlight,response?.vecUnachieved].flatMap(arr);
    const seen=new Set<string>();raw=groups.filter((a:any)=>{const id=String(a?.strID??a?.id??"");if(!id||seen.has(id))return false;seen.add(id);return true;});
  }
  return raw.map((a:any,i:number):Ach=>({
    id:String(a.strID??a.id??i),name:String(a.strName??a.name??"Achievement"),
    desc:String(a.strDescriptionUnlocked??a.strDescription??a.description??a.desc??""),
    achieved:steamBool(a.bAchieved??a.achieved??a.unlocked),hidden:steamBool(a.bHidden??a.hidden),time:Number(a.rtUnlocked??a.unlock_time??a.time??0),
    image:art(appid,a.strImage??a.strIconURL??a.image),percent:Number(a.flAchieved??a.flGlobalPercentage??a.percent??NaN),
  }));
}

// ───────────── notifications ─────────────
/** What kind of notice this is, from its type number when Steam gives one, otherwise from its words. */
export function noticeKind(title:string,body:string):NoticeKind{
  const t=`${title} ${body}`.toLowerCase();
  if(/achievement|trophy|unlocked/.test(t))return "achievement";
  if(/download|install|update(d)? (is )?(complete|ready)|ready to play|finished/.test(t))return "download";
  if(/friend request|invite|wants to be your friend|join(ed)? .*game|game invite/.test(t))return "friend";
  if(/message|chat|said|wrote/.test(t))return "message";
  return "other";
}
/** Friends who have a nickname, as persona/nickname pairs (for rewriting names inside notification text). */
export function nicknamedFriends():{persona:string;nickname:string}[]{
  try{
    const fs=root().friendStore;
    return arr(fs?.allFriends??fs?.m_FriendsUIFriendStore?.allFriends).map((f:any)=>{const p=f?.persona??f;return {persona:String(p?.m_strPlayerName??p?.display_name??p?.name??""),nickname:nicknameOf(f,fs)};}).filter(x=>x.nickname&&x.persona);
  }catch{return [];}
}
/** Steam's notification tray: root().notificationStore.m_rgNotificationTray (older builds: m_rgTrayNotifications). */
export function readNotices():Notice[]{
  try{
    const tray=getSteamNotificationTray();
    if(!tray)return [];
    const names=nicknamedFriends();
    return arr(tray).filter(Boolean).map((n:any,i:number)=>{
      const data=n.data?.item??n.data??n;
      let payload:any={};try{payload=JSON.parse(String(data.body_data??"{}"));}catch{}
      const type=Number(n.eType??data.notification_type??0);
      const labels:Record<number,string>={1:"Download concluído",2:"Pedido de amizade",3:"Amigo está jogando",4:"Amigo ficou online",5:"Conquista desbloqueada",6:"Bateria fraca",7:"Atualização do sistema",8:"Nova mensagem",9:"Mensagem de grupo",14:"Captura de tela",15:"Falha na sincronização da Nuvem Steam",16:"Conflito na Nuvem Steam",19:"Presente recebido",27:"Novo comentário",28:"Novidade na lista de desejos",29:"Oferta de troca",37:"Grande promoção Steam"};
      const steamTitle=String(n.title??n.strTitle??n.data?.title??"").trim();
      const title=applyNicknames(String(!steamTitle||/^(steam notification|notificação do steam)$/i.test(steamTitle)?payload.title??labels[type]??"Notificação do Steam":steamTitle),names);
      const genericBody=type===28?`${Number(payload.count)||1} jogo(s) da sua lista de desejos estão em oferta.`:type===27?String(payload.text??""):"";
      const body=applyNicknames(String(n.body??n.strBody??payload.text??payload.body??n.data?.body??genericBody),names);
      return {id:String(n.notificationID??data.notification_id??n.id??n.rtCreated??`${title}:${i}`),kind:noticeKind(title,body),title,body,appid:Number(n.appid??n.unAppID??payload.appid??payload.appids?.[0]??data.appid??0)||undefined,time:Number(n.rtCreated??n.time??data.timestamp??0)||undefined,unread:!(n.bViewed||n.viewed||n.bNewIndicator===false||n.rtMenuFirstViewed||data.read)};
    });
  }catch{return [];}
}
export interface Notices{count:number;items:Notice[]}
/** Unread count and the tray items, refreshed every few seconds. Finished downloads of this session are added as notices. */
export function useNotices(on=true):Notices{
  const status=useSteamStatus(),dls=useDownloads();
  const [items,setItems]=useState<Notice[]>(()=>readNotices());
  useEffect(()=>{if(!on)return;const read=()=>setItems(readNotices());read();const t=setInterval(read,4000);return()=>clearInterval(t);},[on]);
  const done:Notice[]=dls.items.filter(d=>d.completed).map(d=>({id:`download:${d.appid}`,kind:"download",title:"Download complete",body:"",appid:d.appid,unread:true}));
  const all=!on?[]:[...items,...done.filter(d=>!items.some(n=>n.kind==="download"&&n.appid===d.appid))];
  const unread=all.filter(n=>n.unread).length;
  return {count:Math.max(status.notifications??0,unread),items:all};
}

// ───────────── friends ─────────────
/** Steam's friend list: root().friendStore.allFriends (each entry or its .persona). */
export function readFriends():Friend[]{
  try{
    const fs=root().friendStore;
    const source=fs?.allFriends??fs?.m_FriendsUIFriendStore?.allFriends;
    const entries:Array<[any,any]>=Array.isArray(source)?source.map((friend:any,index:number)=>[index,friend]):source&&typeof source.entries==="function"?Array.from(source.entries()):source&&typeof source==="object"?Object.entries(source):[];
    return entries.map(([key,f],i)=>{
      const p=f?.persona??f?.m_persona??f,persona=String(p?.m_strPlayerName??p?.display_name??p?.name??""),nickname=nicknameOf(f,fs),name=friendName(f,fs);
      const personaState=Number(p?.m_ePersonaState??p?.ePersonaState??0);
      // Steam persona state 7 is invisible; it must not be shown as online.
      const online=p?.is_online===true||p?.m_bIsOnline===true||(personaState>=1&&personaState<=6);
      const game=String(p?.m_strGameName??p?.game_name??"")||undefined,hash=p?.m_strAvatarHash;
      const keyId=Array.isArray(source)?"":steamIdValue(key);
      const steamIdObject=p?.m_steamid??p?.m_steamID??f?.m_steamid;
      const convertedSteamId=steamIdObject?.ConvertTo64BitString?.()??steamIdObject?.ConvertToUint64?.()??steamIdValue(steamIdObject);
      let id=String(convertedSteamId||steamIdValue(p)||steamIdValue(f)||keyId);
      if(!/^\d{17}$/.test(id)){
        const account=Number(p?.m_unAccountID??f?.m_unAccountID??p?.accountid??f?.accountid??id);
        id=Number.isSafeInteger(account)&&account>0?(76561197960265728n+BigInt(account)).toString():String(persona||`${i}`);
      }
      const avatarUrl=p?.avatar_url??f?.avatar_url??p?.avatar?.url??f?.avatar?.url;
      const avatar=typeof avatarUrl==="string"&&/^https?:\/\//.test(avatarUrl)?avatarUrl:typeof hash==="string"&&/^[0-9a-f]{40}$/i.test(hash)&&!/^0+$/.test(hash)?`https://avatars.steamstatic.com/${hash}_medium.jpg`:undefined;
      const rich=p?.m_mapRichPresence?.data_??p?.m_mapRichPresence??p?.rich_presence??{};
      const richEntries=rich instanceof Map?[...rich.entries()]:Object.entries(rich??{});
      const richText=richEntries.map(([key,value]:any)=>[String(key).toLowerCase(),String(value??"").trim()] as const).find(([key,value])=>value&&/^(status|state|steam_display|loc_name|connect|game:state)$/.test(key))?.[1];
      const statusText=String(p?.m_strGameExtraInfo??p?.m_strPersonaState??richText??"").trim()||undefined;
      const deviceType=Number(p?.m_eGamingDeviceType??p?.m_eDeviceType??0);
      // EGamingDeviceType values from Steam: 1 is the generic StandardPC
      // session, so omit it from each row; only show meaningful non-defaults.
      const devices:Record<number,string>={256:"Console",272:"PS3",288:"Steam Machine",320:"Tesla",512:"Handheld",528:"Celular",541:"SteamOS",544:"Steam Deck",545:"Legion Go S"};
      const lastSeen=Number(p?.m_rtLastSeenOnline??p?.rtLastSeenOnline??0)||undefined;
      return {id,name,persona,nickname:nickname||undefined,online,game,appid:Number(p?.m_gameid??p?.game_id??0)||undefined,avatar,statusText,personaState,lastSeen,device:devices[deviceType]};
    }).filter((f:Friend)=>f.name);
  }catch{return [];}
}
/** Friends who are online, those playing something first. Refreshed every few seconds. */
export function useFriends(on=true):Friend[]{
  const [list,setList]=useState<Friend[]>(()=>readFriends());
  useEffect(()=>{if(!on)return;const read=()=>setList(readFriends());read();const t=setInterval(read,6000);return()=>clearInterval(t);},[on]);
  return list.filter(f=>f.online).sort((a,b)=>Number(!!b.game)-Number(!!a.game));
}
/** Complete friend list (online and offline), refreshed from Steam's friend store. */
export function useAllFriends(on=true):Friend[]{
  const [list,setList]=useState<Friend[]>(()=>readFriends());
  useEffect(()=>{if(!on)return;const read=()=>setList(readFriends());read();const t=setInterval(read,8000);return()=>clearInterval(t);},[on]);
  return list;
}

/** Steam's incoming invite group is maintained by the client's FriendStore. */
export function readFriendRequests():Friend[]{
  try{
    const store=root().friendStore?.m_FriendsUIFriendStore;
    if(!store)return [];
    const ids=new Set<number>();
    for(const value of arr(store.m_setIncomingInviteAccountIDs)){
      const id=Number(value);if(Number.isSafeInteger(id)&&id>0)ids.add(id);
    }
    const members=store.m_FriendGroupStore?.incoming_invites_group?.member_list;
    for(const value of arr(members)){
      const id=Number(value?.accountid??value?.m_unAccountID??value);
      if(Number.isSafeInteger(id)&&id>0)ids.add(id);
    }
    return [...ids].map((accountId):Friend=>{
      const player=store.GetPlayerIfCached?.(accountId)??store.GetPlayer?.(accountId);
      const persona=player?.persona??player?.m_persona??player;
      if(persona&&!persona.m_strPlayerName&&!persona.display_name)try{void player?.LoadIfNecessary?.();}catch{}
      const steamId=persona?.m_steamid?.ConvertTo64BitString?.()??(76561197960265728n+BigInt(accountId)).toString();
      const name=String(player?.display_name??persona?.m_strPlayerName??persona?.display_name??`Steam user ${accountId}`);
      const state=Number(persona?.m_ePersonaState??persona?.ePersonaState??0);
      const avatarHash=String(persona?.m_strAvatarHash??"");
      const avatarUrl=persona?.avatar_url??persona?.m_strAvatarUrl;
      const avatar=typeof avatarUrl==="string"&&/^https?:\/\//.test(avatarUrl)?avatarUrl:/^[0-9a-f]{40}$/i.test(avatarHash)&&!/^0+$/.test(avatarHash)?`https://avatars.steamstatic.com/${avatarHash}_medium.jpg`:undefined;
      return {id:String(steamId),name,persona:name,online:state>=1&&state<=6,personaState:state,avatar};
    }).sort((a,b)=>a.name.localeCompare(b.name));
  }catch{return [];}
}
export async function acceptFriendRequest(steamId64:string):Promise<boolean>{
  try{const store=root().friendStore?.m_FriendsUIFriendStore;const result=await store?.SendFriendInviteBySteamID?.(steamId64);return Number(result?.eResult)===1;}catch{return false;}
}
export async function declineFriendRequest(steamId64:string):Promise<boolean>{
  try{const store=root().friendStore?.m_FriendsUIFriendStore;await store?.RemoveFriendBySteamID?.(steamId64);return true;}catch{return false;}
}
export function useFriendRequests(on=true):Friend[]{
  const [list,setList]=useState<Friend[]>(()=>readFriendRequests());
  useEffect(()=>{if(!on)return;const read=()=>setList(readFriendRequests());read();const t=setInterval(read,6000);return()=>clearInterval(t);},[on]);
  return list;
}

/** Friends with a game in their Steam library, using SteamClient's own app/friends lookup. */
export function useFriendsWhoPlay(g:Game|undefined):Friend[]{
  const [friends,setFriends]=useState<Friend[]>([]);
  useEffect(()=>{
    let alive=true;
    let refreshTimer:ReturnType<typeof setInterval>|undefined;
    setFriends([]);
    if(!g||g.kind!=="game"||g.shortcut)return()=>{alive=false;};
    let ids:string[]=[];
    let fallbackAttempted=false;
    let refreshing=false;
    const resolve=()=>{
      if(!alive||!ids.length)return;
      const fs=root().friendStore;
      const all=arr(fs?.allFriends??fs?.m_FriendsUIFriendStore?.allFriends);
      const byId=new Map<string,Friend>();
      for(const friend of readFriends()){
        const accountId=accountIdFromSteamId64(friend.id);
        if(accountId!==undefined)byId.set(String(accountId),friend);
      }
      setFriends(ids.map((id):Friend=>{
        const record=findFriendBySteamId64(id,all);
        const p=record?.persona??record?.m_persona??record;
        const avatar=p?.avatar_url??p?.m_strAvatarUrl??record?.avatar_url;
        const fromStore=record?{
          id,
          name:String(record.display_name??p?.display_name??p?.m_strPlayerName??(friendName(record,fs)||"Steam friend")),
          persona:String(p?.display_name??p?.m_strPlayerName??"")||undefined,
          nickname:nicknameOf(record,fs)||undefined,
          online:p?.is_online===true||p?.m_bIsOnline===true||Number(p?.m_ePersonaState??p?.ePersonaState??0)>0,
          game:String(p?.m_strGameName??p?.game_name??"")||undefined,
          appid:Number(p?.m_gameid??p?.game_id??0)||undefined,
          avatar:typeof avatar==="string"?avatar:undefined,
        }:undefined;
        return fromStore??byId.get(String(accountIdFromSteamId64(id)))??{id,name:"Steam friend",online:false};
      }));
    };
    const refresh=async()=>{
      if(!alive||refreshing)return;
      refreshing=true;
      try{
        // Steam can install this bridge after the home view mounts. Retry the API itself,
        // not only the friendStore mapping, so a late bridge response is picked up too.
        const lookup=root().SteamClient?.Apps?.GetFriendsWhoPlay;
        const response=typeof lookup==="function"?await lookup.call(root().SteamClient.Apps,g.appid):undefined;
        const found=normalizeFriendsWhoPlay(response);
        if(found.length)ids=found;
        // GetFriendsWhoPlay omits friends who hide playtime. Try Steam's per-friend
        // achievement endpoint once when the primary lookup is ready but has no results.
        if(!ids.length&&!fallbackAttempted&&typeof root().SteamClient?.Apps?.GetFriendAchievementsForApp==="function"){
          fallbackAttempted=true;
          const fs=root().friendStore,source=fs?.allFriends??fs?.m_FriendsUIFriendStore?.allFriends;
          const records=arr(source),candidates=records.map((record:any)=>{
            const persona=record?.persona??record?.m_persona??record;
            const rawId=steamIdValue(persona)||steamIdValue(record);
            if(/^\d{15,20}$/.test(rawId))return rawId;
            const account=Number(record?.m_unAccountID??record?.accountid??record?.account_id);
            return Number.isSafeInteger(account)&&account>0?(76561197960265728n+BigInt(account)).toString():"";
          }).filter((id:string,index:number,all:string[])=>/^\d{15,20}$/.test(id)&&all.indexOf(id)===index);
          for(let i=0;i<candidates.length;i+=5){
            const batch=candidates.slice(i,i+5);
            const results=await Promise.all(batch.map(async(id:string)=>{
              try{
                const result=await root().SteamClient.Apps.GetFriendAchievementsForApp(String(g.appid),id);
                const data=result?.data??result,items=arr(data?.rgAchievements??data?.achievements);
                return items.some((item:any)=>steamBool(item?.bAchieved??item?.achieved??item?.unlocked))?id:"";
              }catch{return "";}
            }));
            ids.push(...results.filter(Boolean));
          }
        }
        resolve();
      }catch{/* Retry on the next tick; Steam's bridge is not always ready at mount time. */}
      finally{refreshing=false;}
    };
    const timer=setTimeout(()=>{
      void refresh();
      refreshTimer=setInterval(()=>void refresh(),3000);
    },250);
    return()=>{alive=false;clearTimeout(timer);if(refreshTimer)clearInterval(refreshTimer);};
  },[g?.appid,g?.kind,g?.shortcut]);
  return friends;
}

// ───────────── achievements ─────────────
const cache=new Map<number,{at:number;list:Ach[]|null}>(),inflight=new Map<number,Promise<void>>(),subs=new Set<()=>void>();
const art=(appid:number,v:any)=>{const s=String(v??"");return !s?undefined:/^(https?:|data:|blob:)/.test(s)?s:/^[0-9a-f]{40}$/i.test(s)?`https://cdn.cloudflare.steamstatic.com/steamcommunity/public/images/apps/${appid}/${s}.jpg`:undefined;};
/** One game's achievements through SteamClient.Apps.GetMyAchievementsForApp(game.gameid); cached for a minute. null when Steam gives none. */
export function loadAchievements(g:Game):Promise<void>{
  const hit=cache.get(g.appid);if(hit&&Date.now()-hit.at<60000)return Promise.resolve();
  const running=inflight.get(g.appid);if(running)return running;
  const call=root().SteamClient?.Apps?.GetMyAchievementsForApp;
  const p=(typeof call==="function"?new Promise<any>(res=>res(call.call(root().SteamClient.Apps,g.gameid))):Promise.resolve(null)).then((r:any)=>{
    const data=r?.data??r;
    const list=normalizeAchievements(r,g.appid);
    const hasRows=Array.isArray(data?.rgAchievements)||Array.isArray(r?.rgAchievements)||Array.isArray(data?.achievements)||Array.isArray(r?.achievements)||list.length>0;
    cache.set(g.appid,{at:Date.now(),list:hasRows?list:null});
  }).catch(()=>{cache.set(g.appid,{at:Date.now(),list:null});}).finally(()=>{inflight.delete(g.appid);subs.forEach(f=>f());});
  inflight.set(g.appid,p);return p;
}
/** Achievements for a game: progress (the cached counts when the full list is missing) and the most recently unlocked ones. Loads once the game stays selected for a moment. */
export function useAchievementList(g:Game|undefined,delay=350):AchList{
  const [,tick]=useState(0);
  useEffect(()=>{const f=()=>tick(n=>n+1);subs.add(f);return()=>{subs.delete(f);};},[]);
  useEffect(()=>{if(!g||g.shortcut)return;const t=setTimeout(()=>{loadAchievements(g);},delay);return()=>clearTimeout(t);},[g?.appid,delay]);
  const items=g&&!g.shortcut?cache.get(g.appid)?.list??[]:[],counts=g?achievements(g):null;
  const unlocked=items.length?items.filter(a=>a.achieved).length:counts?.unlocked??0,total=items.length||counts?.total||0;
  const recent=items.filter(a=>a.achieved).sort((a,b)=>b.time-a.time).slice(0,3);
  return {unlocked,total,percent:total?Math.round(unlocked/total*100):0,items,recent,loaded:items.length>0};
}
/** Recently unlocked achievements across a few games (for posts); only what is already cached. */
export function cachedRecentUnlocks(games:Game[]):{game:Game;ach:Ach}[]{
  return games.flatMap(game=>(cache.get(game.appid)?.list??[]).filter(a=>a.achieved&&a.time).map(ach=>({game,ach}))).sort((a,b)=>b.ach.time-a.ach.time).slice(0,6);
}

// ───────────── details ─────────────
export interface Details{name:string;playtime:string;lastPlayed:string;installed:boolean;installLabel:string;deck:ReturnType<typeof deckCompat>;proton:ReturnType<typeof useProtonTier>;achievements:AchList}
/** Everything a details card shows for one game, using the same formatters as the other pages. */
export function useGameDetails(g:Game|undefined):Details|null{
  const ach=useAchievementList(g),proton=useProtonTier(g),deck=deckCompat(g);
  if(!g)return null;
  return {name:g.name,playtime:fmtPlaytime(g.playtime, g.lastPlayed, true),lastPlayed:g.lastPlayed?fmtLastPlayed(g.lastPlayed):"Never",installed:g.installed,installLabel:g.shortcut?"Shortcut":g.installed?"Installed":"Not installed",deck,proton,achievements:ach};
}

// ───────────── notification sounds ─────────────
/** Which notification cues a change between two reads calls for: a friend who came online, a friend who started a game, a new message notice. */
export function noticeCues(prevFriends:Friend[]|null,friends:Friend[],prevNotices:Notice[]|null,notices:Notice[]):NoticeSound[]{
  const out:NoticeSound[]=[];
  if(prevFriends){
    const before=new Map(prevFriends.map(f=>[f.id,f]));
    if(friends.some(f=>f.online&&before.has(f.id)&&!before.get(f.id)?.online))out.push("friendOnline");
    if(friends.some(f=>f.online&&f.game&&before.get(f.id)?.online&&!before.get(f.id)?.game))out.push("friendJoin");
  }
  if(prevNotices){
    const seen=new Set(prevNotices.map(n=>n.id));
    if(notices.some(n=>n.kind==="message"&&n.unread&&!seen.has(n.id)))out.push("message");
  }
  return out;
}
/** Plays the active sound pack's friend online / joined / message cues (a random variant) when they happen. The first read only sets the baseline. */
export function useNoticeSounds(on=true){
  const notices=useNotices(on);
  const [friends,setFriends]=useState<Friend[]>(()=>readFriends());
  useEffect(()=>{if(!on)return;const t=setInterval(()=>setFriends(readFriends()),6000);return()=>clearInterval(t);},[on]);
  const last=useRef<{f:Friend[];n:Notice[]}|null>(null);
  useEffect(()=>{
    if(!on)return;
    const prev=last.current;
    last.current={f:friends,n:notices.items};
    if(prev)for(const cue of noticeCues(prev.f,friends,prev.n,notices.items))playNoticeSound(cue);
  },[on,friends,notices.items]);
}

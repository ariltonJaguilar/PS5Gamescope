import { ControllerGlyph } from "./ControllerGlyph";
import { PS5_PALETTE } from "./ps5Palette";
import { CSSProperties, useCallback, useEffect, useRef, useState } from "react";
import { opensKeyboardOnTap, showSteamKeyboard } from "./steamKeyboard";
import { collectionMenu, GameArt, Icon, IconName, MenuView, useMenu } from "./common";
import { Game, Library, SteamPlace, achievements, fmtPlaytime, openSteam } from "./library";
import { Press, pushModalInput, setGlobalHintOverride, spatial, Stage } from "./input";
import { Settings, updateSettings } from "./settings";
import { getSteamNotificationTray, playSound, playSwitchSound, useSteamStatus } from "./steam";
import { PAGE_LOOKS } from "./pageLooks";
import { downloadLine, pauseDownload, removeDownload, resumeDownload, useDownloads } from "./downloads";
import { Ps5Achievements } from "./themes/Ps5Achievements";
import { AchievementGameProgress, AchievementGameSort, Ps5AchievementGamePicker } from "./themes/Ps5AchievementGamePicker";
import { usePs5Locale } from "./themes/ps5Locale";
import { normalizeAchievements, useAllFriends } from "./activity";
import { FriendsSort, Ps5FriendsList } from "./themes/Ps5FriendsList";
import { openSteamAddFriends } from "./themes/Ps5FriendsDialog";

export type Destination = {place: SteamPlace | "game" | "achievements" | "music"; game?:Game; url?:string};
let opener: ((destination:Destination)=>void)|null=null;
export const setDestinationOpener=(fn:typeof opener)=>{opener=fn;};
export const openDestination=(destination:Destination)=>{if(!opener)return false;opener(destination);return true;};
interface Row {label:string; isSwitch?:boolean; sub?:string; icon?:IconName; game?:Game; run?:()=>void; state?:"on"|"off"; progress?:number}
const names:Record<Destination["place"],string>={library:"Game Library",search:"Search Library",game:"Game Details",achievements:"Achievements",friends:"Friends",settings:"Settings",qam:"Home Screen Settings",downloads:"Downloads",media:"Media",store:"Store",power:"Power",mainmenu:"Home",browser:"Internet Browser",community:"Community",cloud:"Cloud Saves",notifications:"Notifications",music:"Music"};
const client=()=> (globalThis as any).SteamClient;

/** Theme-owned destinations use real library/client data. Missing data is explicit. */
export function DestinationView({destination,settings:homeSettings,lib,onClose,onLaunch,onMedia,onTrailer}:{destination:Destination;settings:Settings;lib:Library;onClose:()=>void;onLaunch:(g:Game)=>void;onMedia:()=>void;onTrailer:(g:Game)=>void}) {
  const menu=useMenu();
  const [page,setPage]=useState(destination);
  const settings = homeSettings;
  const skin = PS5_PALETTE;
  const surfaceRef = useRef<HTMLDivElement>(null);
  const closeSurface = onClose;
  const [history,setHistory]=useState<Destination[]>([]);
  const [sel,setSel]=useState(0);
  const [achievementSortFocused,setAchievementSortFocused]=useState(false);
  const achievementSortOpener=useRef<()=>void>(()=>{});
  const registerAchievementSortOpener=useCallback((open:()=>void)=>{achievementSortOpener.current=open;},[]);
  const achievementDetailsOpener=useRef<()=>void>(()=>{});
  const registerAchievementDetailsOpener=useCallback((open:()=>void)=>{achievementDetailsOpener.current=open;},[]);
  const [canRevealAchievement,setCanRevealAchievement]=useState(false);
  const achievementRevealHandler=useRef<()=>void>(()=>{});
  const registerAchievementRevealHandler=useCallback((reveal:()=>void)=>{achievementRevealHandler.current=reveal;},[]);
  const [query,setQuery]=useState("");
  const [notice,setNotice]=useState("");
  const [webUrl,setWebUrl]=useState(destination.url??(destination.place==="community"?"https://steamcommunity.com/":"https://store.steampowered.com/"));
  const [address,setAddress]=useState(webUrl);
  const [,refresh]=useState(0);
  const [ach,setAch]=useState<any[]|null>(null);
  const [achCounts,setAchCounts]=useState<{unlocked:number;total:number}|null>(null);
  const [achievementGameProgress,setAchievementGameProgress]=useState<Record<number,AchievementGameProgress|undefined>>({});
  const [achievementGameSort,setAchievementGameSort]=useState<AchievementGameSort>("lastPlayed");
  const [achievementPickerSortFocused,setAchievementPickerSortFocused]=useState(false);
  const achievementPickerSortOpener=useRef<()=>void>(()=>{});
  const registerAchievementPickerSortOpener=useCallback((open:()=>void)=>{achievementPickerSortOpener.current=open;},[]);
  const [friendsSort,setFriendsSort]=useState<FriendsSort>("name");
  const [friendsSortFocused,setFriendsSortFocused]=useState(false);
  const [friendsAddFocused,setFriendsAddFocused]=useState(false);
  const friendsSortOpener=useRef<()=>void>(()=>{});
  const registerFriendsSortOpener=useCallback((open:()=>void)=>{friendsSortOpener.current=open;},[]);
  const friendsChatOpener=useRef<()=>void>(()=>{});
  const registerFriendsChatOpener=useCallback((open:()=>void)=>{friendsChatOpener.current=open;},[]);
  const listRef=useRef<HTMLDivElement>(null);
  const inputRef=useRef<HTMLInputElement>(null);
  const status=useSteamStatus();
  const locale=usePs5Locale();
  const allFriends=useAllFriends(settings.theme==="ps5"&&page.place==="friends");
  const sortedFriends=[...allFriends].sort((a,b)=>{
    const byName=()=>a.name.localeCompare(b.name,locale);
    const bySort=friendsSort==="game"?Number(!!b.game)-Number(!!a.game)||byName():friendsSort==="lastSeen"?(b.lastSeen??0)-(a.lastSeen??0)||byName():byName();
    return Number(b.online)-Number(a.online)||bySort;
  });
  const friendsCurrent=Math.min(sel,Math.max(0,sortedFriends.length-1));
  const dls=useDownloads();
  const ps5AchievementPickerPage=settings.theme==="ps5"&&page.place==="achievements"&&!page.game;
  const ps5FriendsPage=settings.theme==="ps5"&&page.place==="friends";
  useEffect(()=>{if(ps5FriendsPage){setFriendsSortFocused(false);setFriendsAddFocused(false);setSel(0);}},[ps5FriendsPage]);
  // The home/library list is intentionally capped by maxGames. The achievements
  // picker represents the account library, so use the uncapped source list.
  const achievementGames=lib.allOwned.filter(game=>game.kind==="game"&&!game.shortcut);
  const achievementGameKey=achievementGames.map(game=>game.appid).join(",");
  useEffect(()=>{
    if(!ps5AchievementPickerPage)return;
    let dead=false;
    const next:Record<number,AchievementGameProgress|undefined>={};
    for(const game of achievementGames){
      const cached=achievements(game);
      if(cached)next[game.appid]=cached;
    }
    setAchievementGameProgress(next);
    const apps=client()?.Apps;
    if(typeof apps?.GetMyAchievementsForApp!=="function"){
      for(const game of achievementGames)if(next[game.appid]===undefined)next[game.appid]=null;
      setAchievementGameProgress({...next});
      return;
    }
    let cursor=0;
    let pending:Record<number,AchievementGameProgress>={};
    let pendingCount=0;
    const flush=()=>{
      if(!pendingCount||dead)return;
      const batch=pending;
      pending={};
      pendingCount=0;
      setAchievementGameProgress(previous=>({...previous,...batch}));
    };
    const workers=Array.from({length:Math.min(3,achievementGames.length)},async()=>{
      while(!dead&&cursor<achievementGames.length){
        const game=achievementGames[cursor++];
        try{
          const result=await apps.GetMyAchievementsForApp(game.gameid);
          const raw=result?.data??result;
          const list=normalizeAchievements(result,game.appid);
          const total=Number(raw?.nTotal??raw?.total??list.length);
          const unlocked=Number(raw?.nAchieved??raw?.unlocked??list.filter(item=>item.achieved).length);
          pending[game.appid]=total>0?{total,unlocked:Math.max(0,Math.min(total,unlocked))}:null;
        }catch{pending[game.appid]=null;}
        pendingCount++;
        if(pendingCount>=25)flush();
      }
    });
    void Promise.all(workers).then(flush);
    return()=>{dead=true;};
  },[ps5AchievementPickerPage,achievementGameKey]);
  useEffect(()=>{const timer=setInterval(()=>refresh(n=>n+1),3000);return()=>clearInterval(timer);},[]);
  useEffect(()=>{setPage(destination);setHistory([]);setSel(0);setAchievementSortFocused(false);setNotice("");},[destination]);
  useEffect(()=>{setAch(null);setAchCounts(null);let dead=false;if(page.place==="achievements"&&page.game)client()?.Apps?.GetMyAchievementsForApp?.(page.game.gameid)?.then((result:any)=>{if(dead)return;const raw=result?.data??result;const list=normalizeAchievements(result,page.game!.appid);setAch(list);const total=Number(raw?.nTotal??raw?.total??0),unlocked=Number(raw?.nAchieved??raw?.unlocked??0);if(total>0)setAchCounts({total,unlocked:Math.max(0,Math.min(total,unlocked))});}).catch(()=>{});return()=>{dead=true;};},[page.place,page.game?.appid]);
  const go=(next:Destination)=>{setHistory(h=>[...h,page]);setPage(next);setSel(0);setNotice("");playSound("open");};
  const back=()=>{if(menu.isOpen){menu.handle({btn:"b",repeat:false});return;}if(history.length){setPage(history[history.length-1]);setHistory(h=>h.slice(0,-1));setSel(0);}else closeSurface();playSound("back");};
  const call=(fn:(...args:any[])=>any,...args:any[])=>{try{if(typeof fn!=="function")throw new Error();Promise.resolve(fn(...args)).catch(()=>setNotice("This action is unavailable in this Steam session."));}catch{setNotice("This action is unavailable in this Steam session.");}};
  const option=(label:string,items:()=>any[])=>({label,icon:"gear" as IconName,run:()=>menu.open(items(),label)});
  const toggle=(label:string,on:boolean,run:()=>void):Row=>({label,sub:on?"On":"Off",icon:"gear",isSwitch:true,run:()=>{run();playSwitchSound(!on);}});
  const browse=(place:Destination["place"],icon:IconName):Row=>({label:names[place],icon,run:()=>go({place})});
  let rows:Row[]=[];
  const game=page.game;
  let subtitle="";
  const all=lib;
  if(page.place==="library"||page.place==="search") {
    rows=all.games.filter(g=>g.name.toLowerCase().includes(query.toLowerCase())).map(g=>({label:g.name,sub:fmtPlaytime(g.playtime, g.lastPlayed)+(g.installed?" · Installed":" · Not installed"),game:g,run:()=>go({place:"game",game:g})}));
    subtitle=`${rows.length} games`;
  } else if(page.place==="game"&&game) {
    rows=[{label:game.installed?"Play":"Install / Play",icon:"play",run:()=>onLaunch(game)},{label:"Achievements",icon:"trophy",run:()=>go({place:"achievements",game})},{label:"Screenshots",icon:"photo",run:onMedia},{label:"Watch Trailer",icon:"video",run:()=>onTrailer(game)},{label:"Browse Store",icon:"store",run:()=>openSteam("store")}];
    subtitle=fmtPlaytime(game.playtime, game.lastPlayed);
  } else if(page.place==="achievements"&&game) {
    const progress=achievements(game);subtitle=progress?`${progress.unlocked} / ${progress.total} unlocked`:"Achievement progress";
    rows=(ach??[]).map(a=>({label:a.strName??a.name??"Achievement",sub:a.bAchieved?"Unlocked":a.strDescription??a.description??"Locked",icon:"trophy",state:a.bAchieved?"on":"off"}));
    if(!rows.length)subtitle+=" · Detailed achievements are not available in this session.";
  } else if(ps5AchievementPickerPage) {
    const sortedGames=[...achievementGames].sort((a,b)=>{
      if(achievementGameSort==="name")return a.name.localeCompare(b.name,locale);
      if(achievementGameSort==="playtime")return b.playtime-a.playtime||a.name.localeCompare(b.name,locale);
      if(achievementGameSort==="completion"||achievementGameSort==="completion-low"){
        const ap=achievementGameProgress[a.appid],bp=achievementGameProgress[b.appid];
        const av=ap&&ap.total?ap.unlocked/ap.total:-1,bv=bp&&bp.total?bp.unlocked/bp.total:-1;
        return (achievementGameSort==="completion"?bv-av:av-bv)||a.name.localeCompare(b.name,locale);
      }
      return b.lastPlayed-a.lastPlayed||b.playtime-a.playtime||a.name.localeCompare(b.name,locale);
    });
    rows=sortedGames.map(game=>{
      const value=achievementGameProgress[game.appid]??achievements(game);
      const sub=value?locale==="pt-BR"?`${value.unlocked} de ${value.total} · ${Math.round(value.unlocked/value.total*100)}% concluído`:`${value.unlocked} of ${value.total} · ${Math.round(value.unlocked/value.total*100)}% complete`:locale==="pt-BR"?"Carregando progresso…":"Loading progress…";
      return{label:game.name,sub,game,progress:value&&value.total?value.unlocked/value.total:undefined,run:()=>go({place:"achievements",game})};
    });
    subtitle=locale==="pt-BR"?`${sortedGames.length} jogos`:`${sortedGames.length} games`;
  } else if(page.place==="qam"||page.place==="settings") {
    rows=[option("Collections",()=>collectionMenu(settings.theme).sub!()),option("Icon size",()=>[75,85,100,110].map(size=>({label:`${size}%${size===100?" · Default":""}`,checked:(settings.iconSizes?.[settings.theme]??100)===size,action:()=>updateSettings(p=>({iconSizes:{...p.iconSizes,[settings.theme]:size}}))}))),option("Game order",()=>["recent","alpha","playtime"].map(sort=>({label:sort==="recent"?"Recently played":sort==="alpha"?"Alphabetical":"Play time",action:()=>updateSettings({sort:sort as any}),checked:settings.sort===sort}))),toggle("TV mode",settings.tvMode,()=>updateSettings({tvMode:!settings.tvMode})),toggle("Animations",settings.animations,()=>updateSettings({animations:!settings.animations})),toggle("Sound effects",settings.sounds,()=>updateSettings({sounds:!settings.sounds})),toggle("Background music",settings.music[settings.theme]!==false,()=>updateSettings({music:{...settings.music,[settings.theme]:settings.music[settings.theme]===false}})),option("Sound effects volume",()=>[0,20,40,60,80,100].map(sfxVolume=>({label:`${sfxVolume}%`,checked:settings.sfxVolume===sfxVolume,action:()=>updateSettings({sfxVolume})}))),option("Music volume",()=>[0,20,40,60,80,100].map(musicVolume=>({label:`${musicVolume}%`,checked:settings.musicVolume===musicVolume,action:()=>updateSettings({musicVolume})}))),toggle("24-hour clock",settings.clock24,()=>updateSettings({clock24:!settings.clock24})),browse("cloud","cloud"),browse("power","power")];
  } else if(page.place==="friends") {
    const sortedFriends=[...allFriends].sort((a,b)=>{
      if(friendsSort==="game")return Number(b.online&&!!b.game)-Number(a.online&&!!a.game)||a.name.localeCompare(b.name,locale);
      if(friendsSort==="lastSeen")return (b.lastSeen??0)-(a.lastSeen??0)||a.name.localeCompare(b.name,locale);
      return a.name.localeCompare(b.name,locale);
    });
    rows=sortedFriends.map(friend=>({label:friend.nickname||friend.name,sub:friend.game??friend.statusText??(friend.online?"Online":"Offline"),icon:"friends",state:friend.online?"on":"off"}));
    subtitle=`${allFriends.filter(friend=>friend.online).length} online · ${allFriends.filter(friend=>!friend.online).length} offline`;
  } else if(page.place==="downloads") {
    // the live queue (src/downloads.ts): progress, speed and time left, with Steam's own controls
    const live=dls.items;const ds=(globalThis as any).downloadsStore;const raw=ds?.m_DownloadItems??ds?.downloadItems;
    rows=live.length?live.map(d=>({label:lib.byId.get(d.appid)?.name??`App ${d.appid}`,sub:downloadLine(d),game:lib.byId.get(d.appid),icon:"download" as IconName,state:(d.active&&!d.paused?"on":"off") as "on"|"off",progress:d.completed?1:d.progress,run:()=>menu.open([d.paused?{label:"Resume download",action:()=>resumeDownload(d.appid)}:{label:"Pause download",action:()=>pauseDownload(d.appid)},{label:"Remove from queue",action:()=>removeDownload(d.appid)}],"Download")})):(Array.isArray(raw)?raw:[]).map(d=>{const id=d.appid??d.nAppID;return{label:lib.byId.get(id)?.name??d.display_name??`App ${id}`,sub:d.completed?"Complete":d.paused?"Paused":"Downloading / queued",icon:"download" as IconName,run:()=>menu.open([{label:"Pause download",action:()=>pauseDownload(id)},{label:"Resume download",action:()=>resumeDownload(id)}],"Download")};});
    subtitle=rows.length?dls.running?"Downloading":"Download queue":Array.isArray(raw)||live.length||(globalThis as any).SteamClient?.Downloads?"No active downloads":"Download data is not available in this Steam session.";
  } else if(page.place==="notifications") {
    const items=getSteamNotificationTray();
    rows=(items??[]).map((n:any)=>({label:n.title??n.strTitle??n.data?.title??"Notificação do Steam",sub:n.body??n.strBody??n.data?.body??"Notificação recebida",icon:"bell"}));
    subtitle=Array.isArray(items)?"Notifications":"Notifications are not available in this Steam session.";
  } else if(page.place==="cloud") {
    subtitle=status.cloud===undefined?"Cloud status is unavailable.":status.cloud?"Steam Cloud is enabled. Saves synchronize when games start and close.":"Steam Cloud is disabled.";
    rows=lib.games.filter(g=>!g.shortcut).map(g=>({label:g.name,sub:"Managed by Steam Cloud when supported by this game",game:g,run:()=>go({place:"game",game:g})}));
  } else if(page.place==="power") {
    rows=[{label:"Sleep",icon:"power",run:()=>menu.open([{label:"Sleep now",action:()=>call(client()?.System?.SuspendPC?.bind(client()?.System))}],"Put the device to sleep?")},{label:"Restart",icon:"power",run:()=>menu.open([{label:"Restart now",action:()=>call(client()?.System?.RestartPC?.bind(client()?.System))}],"Restart the device?")},{label:"Shut down",icon:"power",run:()=>menu.open([{label:"Shut down now",action:()=>call(client()?.System?.ShutdownPC?.bind(client()?.System))}],"Shut down the device?")}];
  } else if(page.place==="music") {
    rows=[{label:"Play / Pause",icon:"music",run:()=>call(client()?.Music?.TogglePlayPause?.bind(client()?.Music))},{label:"Previous track",icon:"back",run:()=>call(client()?.Music?.PlayPrevious?.bind(client()?.Music))},{label:"Next track",icon:"play",run:()=>call(client()?.Music?.PlayNext?.bind(client()?.Music))}];subtitle="Steam soundtrack player";
  } else if(page.place==="browser"||page.place==="community") {
    rows=[browse("friends","friends"),browse("notifications","bell"),browse("library","library"),{label:"Store",icon:"store",run:()=>openSteam("store")}];subtitle="Steam community and discovery";
  } else rows=[browse("library","library"),{label:"Store",icon:"store",run:()=>openSteam("store")},{label:"Music",icon:"music",run:()=>openDestination({place:"music"})},{label:"Captures",icon:"photo",run:()=>openDestination({place:"media"})},browse("friends","friends"),browse("downloads","download"),browse("notifications","bell"),browse("settings","gear"),browse("power","power")];
  const current=Math.min(sel,Math.max(0,rows.length-1));
  const ps5AchievementPage=settings.theme==="ps5"&&page.place==="achievements"&&!!game;
  const choose=(i:number)=>{setSel(i);if(!rows[i]?.isSwitch)playSound("select");rows[i]?.run?.();};
  const tabs = ["library", "friends", "downloads", "settings"] as const;
  const switchTab = (place: typeof tabs[number]) => { setPage({place}); setHistory([]); setSel(0); setQuery(""); setNotice(""); playSound("tab"); };
  // lists a look lays out as a grid (Switch All Software, 3DS HOME icons): the d-pad moves to the nearest tile on screen
  const gridMove=(btn:"up"|"down"|"left"|"right")=>{const list=listRef.current;if(!list||getComputedStyle(list).display!=="grid")return false;const points=[...list.querySelectorAll<HTMLElement>(".dht-destination-row")].map(el=>{const r=el.getBoundingClientRect();return{x:r.left+r.width/2,y:r.top+r.height/2};});const next=spatial(points,current,btn);if(next>=0){setSel(next);playSound("move");}return true;};
  const handler=useRef<(p:Press)=>boolean>(()=>true);
  handler.current=p=>{
    if(ps5FriendsPage){
      if(p.btn==="b")back();
      else if(["left","right","up","down"].includes(p.btn)){
        const dir=p.btn as "left"|"right"|"up"|"down";
        if(friendsSortFocused){
          if(dir==="down"){setFriendsSortFocused(false);setFriendsAddFocused(true);}
          else if(dir==="right")setFriendsSortFocused(false);
          playSound("move");return true;
        }
        if(friendsAddFocused){
          if(dir==="up"){setFriendsAddFocused(false);setFriendsSortFocused(true);}
          else if(dir==="down"||dir==="right"){setFriendsAddFocused(false);if(dir==="down")setSel(0);}
          playSound("move");return true;
        }
        const tiles=[...surfaceRef.current?.querySelectorAll<HTMLElement>(".cgs-ps5-friends-full .cgs-ps5-friend-tile")??[]];
        const active=tiles.find(tile=>Number(tile.dataset.friendIndex)===friendsCurrent);
        if(active){
          const origin=active.getBoundingClientRect();
          const ox=origin.left+origin.width/2,oy=origin.top+origin.height/2;
          let best:{index:number;score:number}|undefined;
          for(const tile of tiles){
            if(tile===active)continue;
            const rect=tile.getBoundingClientRect();
            const dx=rect.left+rect.width/2-ox,dy=rect.top+rect.height/2-oy;
            const primary=dir==="left"?-dx:dir==="right"?dx:dir==="up"?-dy:dy;
            if(primary<=8)continue;
            const cross=dir==="left"||dir==="right"?Math.abs(dy):Math.abs(dx);
            const score=primary+cross*2.5;
            if(!best||score<best.score)best={index:Number(tile.dataset.friendIndex),score};
          }
          if(best)setSel(best.index);
          else if(dir==="up"||dir==="left"&&friendsCurrent===0)setFriendsSortFocused(true);
        } else if(dir==="up"||dir==="left")setFriendsSortFocused(true);
        playSound("move");
      }
      else if(p.btn==="a"){
        if(friendsSortFocused)friendsSortOpener.current();
        else if(friendsAddFocused)void openSteamAddFriends();
        else surfaceRef.current?.querySelector<HTMLElement>(`.cgs-ps5-friends-full .cgs-ps5-friend-tile[data-friend-index="${friendsCurrent}"]`)?.click();
      }
      else if(p.btn==="x"&&!friendsSortFocused&&!friendsAddFocused)friendsChatOpener.current();
      return true;
    }
    if(menu.isOpen&&menu.handle(p))return true;
    if(ps5AchievementPickerPage){if(p.btn==="b")back();else if(p.btn==="left"){setAchievementPickerSortFocused(true);playSound("move");}else if(p.btn==="right"&&achievementPickerSortFocused){setAchievementPickerSortFocused(false);playSound("move");}else if(p.btn==="up"){if(achievementPickerSortFocused)setAchievementPickerSortFocused(false);else if(current===0)setAchievementPickerSortFocused(true);else setSel(current-1);playSound("move");}else if(p.btn==="down"){if(achievementPickerSortFocused){setAchievementPickerSortFocused(false);setSel(0);}else setSel(Math.min(rows.length-1,current+1));playSound("move");}else if(p.btn==="a"){if(achievementPickerSortFocused)achievementPickerSortOpener.current();else choose(current);}return true;}
    if(ps5AchievementPage&&p.btn==="x"){achievementRevealHandler.current();return true;}if(ps5AchievementPage&&achievementSortFocused){if(p.btn==="a")achievementSortOpener.current();else if(p.btn==="right"||p.btn==="down"){setAchievementSortFocused(false);playSound("move");}else if(p.btn==="b")back();return true;}if(ps5AchievementPage&&p.btn==="left"){setAchievementSortFocused(true);playSound("move");return true;}if(ps5AchievementPage&&p.btn==="a"){achievementDetailsOpener.current();return true;}if(p.btn==="l1"||p.btn==="r1"){const index=tabs.indexOf(page.place as typeof tabs[number]);switchTab(tabs[(Math.max(0,index)+(p.btn==="l1"?tabs.length-1:1))%tabs.length]);return true;}if(p.btn==="b")back();else if((p.btn==="up"||p.btn==="down"||p.btn==="left"||p.btn==="right")&&gridMove(p.btn)){}else if(p.btn==="up"||p.btn==="down"){setSel(Math.max(0,Math.min(rows.length-1,current+(p.btn==="up"?-1:1))));playSound("move");}else if(p.btn==="a")choose(current);else if(p.btn==="y"){showSteamKeyboard(inputRef.current);}return true;
  };
  // Reclaim controller input when switching pages. Steam can leave
  // another Focusable modal layer registered above a destination opened from Home.
  useEffect(()=>pushModalInput(p=>handler.current(p)),[page.place]);
  useEffect(()=>{
    if(!ps5FriendsPage)return;
    const view=surfaceRef.current?.ownerDocument.defaultView??window;
    const onKeyDown=(event:KeyboardEvent)=>{
      if(event.altKey||event.ctrlKey||event.metaKey)return;
      const target=event.target as HTMLElement|null;
      if(target?.isContentEditable||target?.closest("input,textarea,select,[contenteditable='true']"))return;
      if(surfaceRef.current?.querySelector(".cgs-ps5-achievement-sort-menu"))return;
      const keyToButton:Record<string,Press["btn"]>={ArrowUp:"up",ArrowDown:"down",ArrowLeft:"left",ArrowRight:"right",Enter:"a"};
      const btn=keyToButton[event.key];
      if(!btn)return;
      event.preventDefault();event.stopPropagation();event.stopImmediatePropagation();
      handler.current({btn,repeat:event.repeat});
    };
    view.addEventListener("keydown",onKeyDown,true);
    return()=>view.removeEventListener("keydown",onKeyDown,true);
  },[ps5FriendsPage]);
  useEffect(()=>{listRef.current?.querySelector("[data-selected=true]")?.scrollIntoView({block:"nearest",inline:"nearest"});},[current,page.place]);
  const itemStyle:CSSProperties={display:"flex",alignItems:"center",gap:22,padding:"16px 22px",minHeight:68,boxSizing:"border-box",borderRadius:skin.radius,border:"1px solid transparent",color:skin.text,width:"100%",textAlign:"left",font:"inherit",cursor:"pointer"};
  useEffect(()=>{
    setGlobalHintOverride(ps5AchievementPage||ps5AchievementPickerPage||ps5FriendsPage ? { a: ps5FriendsPage?(friendsAddFocused?(locale==="pt-BR"?"Adicionar amigo":"Add friend"):friendsSortFocused?(locale==="pt-BR"?"Selecionar":"Select"):(locale==="pt-BR"?"Abrir perfil":"Open profile")):locale==="pt-BR"?"Selecionar":"Select", b: locale === "pt-BR" ? "Voltar" : "Back", x: ps5FriendsPage&&!friendsSortFocused&&!friendsAddFocused ? (locale === "pt-BR" ? "Conversar" : "Chat") : ps5AchievementPage&&canRevealAchievement ? (locale === "pt-BR" ? "Revelar (R no teclado)" : "Reveal (R on keyboard)") : undefined, y: undefined, menu: undefined } : null);
    return()=>setGlobalHintOverride(null);
  },[ps5AchievementPage,ps5AchievementPickerPage,ps5FriendsPage,friendsSortFocused,friendsAddFocused,locale,canRevealAchievement]);
  const achievementProgress=game?achCounts??achievements(game):null;
  return <div ref={surfaceRef} className="dht-destination" data-theme={settings.theme} data-place={page.place} style={{position:"absolute",inset:0,zIndex:85}}><Stage background={ps5AchievementPage||ps5AchievementPickerPage||ps5FriendsPage?"#11152c":skin.bg}><style>{PAGE_LOOKS}</style>
    {ps5AchievementPage&&game ? <Ps5Achievements game={game} items={(ach??[]) as any[]} selected={current} onSelect={setSel} locale={locale} sortFocused={achievementSortFocused} onSortFocusChange={setAchievementSortFocused} onRegisterSortOpener={registerAchievementSortOpener} onRegisterDetailsOpener={registerAchievementDetailsOpener} onRegisterRevealHandler={registerAchievementRevealHandler} onRevealAvailability={setCanRevealAchievement} unlockedFallback={achievementProgress?.unlocked} totalFallback={achievementProgress?.total} /> : ps5AchievementPickerPage ? <Ps5AchievementGamePicker games={rows.map(row=>row.game).filter((item):item is Game=>!!item)} progress={achievementGameProgress} selected={current} sort={achievementGameSort} sortFocused={achievementPickerSortFocused} locale={locale} onSelect={setSel} onChoose={game=>go({place:"achievements",game})} onSortFocus={setAchievementPickerSortFocused} onSortChange={setAchievementGameSort} onRegisterSortOpener={registerAchievementPickerSortOpener} /> : ps5FriendsPage ? <Ps5FriendsList friends={allFriends} selected={friendsCurrent} sort={friendsSort} sortFocused={friendsSortFocused} addFriendsFocused={friendsAddFocused} locale={locale} onSelect={setSel} onSortFocus={focused=>{setFriendsSortFocused(focused);if(focused)setFriendsAddFocused(false);}} onAddFriendsFocus={setFriendsAddFocused} onSortChange={next=>{setFriendsSort(next);setFriendsSortFocused(false);setFriendsAddFocused(false);setSel(0);}} onRegisterSortOpener={registerFriendsSortOpener} onRegisterChatOpener={registerFriendsChatOpener} onAddFriends={()=>{void openSteamAddFriends();}} /> : <>
    <div className="dht-page-frame" style={{position:"absolute",inset:"5% 6%",color:skin.text,fontFamily:skin.font,display:"flex",flexDirection:"column",gap:18}}>
      <header className="dht-page-header" style={{display:"flex",alignItems:"center",gap:24,color:skin.text}}>{<button className="dht-page-back" onClick={back} style={{...itemStyle,width:"auto",minHeight:48,background:skin.panel}}>‹ Back</button>}<h1 className="dht-page-title" data-focus-label={page.place==="library"||page.place==="search"?rows[current]?.label??"":undefined} style={{fontSize:38,fontWeight:400,margin:0}}>{game?.name??names[page.place]}</h1></header>
      <div className="dht-page-main">{<nav className="dht-page-tabs" aria-label="Page tabs">{tabs.map(place=><button key={place} style={{borderRadius:skin.radius,...skin.ring(page.place===place)}} aria-current={page.place===place?"page":undefined} onClick={()=>switchTab(place)}>{names[place]}</button>)}</nav>}
      <div className="dht-page-content">{subtitle&&<div className="dht-page-subtitle" style={{fontSize:21,color:skin.sub}}>{subtitle}</div>}
      {(page.place==="search"||page.place==="library")&&<input ref={inputRef} {...opensKeyboardOnTap} aria-label="Search games" placeholder="Search games…" value={query} onChange={e=>{setQuery(e.target.value);setSel(0);}} onKeyDown={e=>e.stopPropagation()} style={{fontSize:24,padding:14,background:skin.panel,color:skin.text,border:`1px solid ${skin.sub}`,borderRadius:skin.radius}}/>}
      {notice&&<p role="status">{notice}</p>}
      {(page.place==="browser"||page.place==="community") ? <div style={{display:"flex",flexDirection:"column",gap:12,flex:1,minHeight:0}}><form onSubmit={e=>{e.preventDefault();try{const u=new URL(address.includes("://")?address:`https://${address}`);if(u.protocol!=="https:")throw new Error();setWebUrl(u.href);setNotice("");}catch{setNotice("Enter a valid HTTPS address.");}}} style={{display:"flex",gap:12}}><input aria-label="Web address" value={address} onChange={e=>setAddress(e.target.value)} onKeyDown={e=>e.stopPropagation()} style={{flex:1,fontSize:21,padding:12}}/><button type="submit" style={{fontSize:20,padding:12}}>Go</button></form><iframe title="Themed web browser" src={webUrl} sandbox="allow-scripts allow-forms allow-same-origin allow-popups" style={{border:0,background:"white",flex:1}}/><div style={{fontSize:17}}>Some sites block embedded browsing. Checkout and sign-in use Steam’s browser.</div><button onClick={()=>{const sc=client();if(sc?.System?.OpenInSystemBrowser)sc.System.OpenInSystemBrowser(webUrl);else setNotice("The browser handoff is only available on Steam Deck.");}} style={{...itemStyle,background:skin.panel,minHeight:45,fontSize:20}}>Open in system browser</button></div> : <div className="dht-page-body" style={{display:"flex",gap:38,minHeight:0,flex:1}}>
        {game&&<GameArt g={game} kind="portrait" style={{width:250,alignSelf:"flex-start",maxHeight:"85%",borderRadius:skin.radius}}/>}
        <div ref={listRef} className="dht-page-list" data-place={page.place} style={{overflowY:"auto",flex:1,padding:6}}>{rows.length?rows.map((r,i)=><button key={`${r.label}-${i}`} className="dht-destination-row" data-selected={current===i} data-state={r.state} onClick={()=>choose(i)} style={{...itemStyle,marginBottom:8,background:current===i?skin.accent:skin.panel,color:current===i?skin.accentText:skin.text,...(current===i?{outline:`2px solid ${skin.sub}`,outlineOffset:1}:{} )}}><span className="dht-row-icon">{r.game?<GameArt g={r.game} kind="portrait" style={{width:42,height:58,borderRadius:3}}/>:<Icon name={r.icon??"info"} size={32}/>}</span><span className="dht-row-text"><span className="dht-row-label" style={{display:"block",fontSize:settings.tvMode?27:24}}>{r.label}</span>{r.sub&&<span className="dht-row-sub" style={{display:"block",fontSize:18,marginTop:5}}>{r.sub}</span>}{r.progress!==undefined&&r.progress>=0&&<span className="dht-row-progress" style={{display:"block",height:6,marginTop:8,borderRadius:3,background:"#0003",overflow:"hidden",width:"min(420px,100%)"}}><i style={{display:"block",height:"100%",width:`${r.progress*100}%`,background:"currentColor"}}/></span>}</span></button>):<p style={{fontSize:24}}>Nothing to display.</p>}</div>
      </div>}</div></div>
      <footer className="dht-page-footer" style={{fontSize:19,color:skin.text}}><ControllerGlyph button="A" /> Select　 {<><ControllerGlyph button="B" /> Back　</>}{(page.place==="library"||page.place==="search") && <><ControllerGlyph button="Y" /> Search</>}</footer>
    </div></>}
    <MenuView menu={menu}/>
  </Stage></div>;
}

// Repackage Kenny's standalone SKYRIFT export into a same-origin multi-file bundle
// compatible with KennyOS's strict Content-Security-Policy and bilingual navigation.
// Run from the project root: node tools/import-skyrift.mjs path/to/SKYRIFT.html
import { createHash } from 'node:crypto'
import { mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const inputPath = process.argv[2]
if (!inputPath) throw new Error('Usage: node tools/import-skyrift.mjs path/to/SKYRIFT.html')

const knownTextures = new Map([
  ['f649ab61', 'harbor.webp'],
  ['dcc2488b', 'alloy.webp'],
  ['c2a3e492', 'storm.webp'],
  ['efbb825d', 'concrete.webp'],
  ['1147800c', 'tarmac.webp'],
])

function replaceExact(source, target, replacement, label) {
  const parts = source.split(target)
  if (parts.length !== 2) {
    throw new Error(`Expected exactly 1 match for ${label}, found ${parts.length - 1}`)
  }
  return parts[0] + replacement + parts[1]
}

const source = readFileSync(inputPath, 'utf8').replaceAll('\r\n', '\n')
const files = new Map()
let fonts = 0
let unnamedTextures = 0

function extractWebp(base64) {
  const bytes = Buffer.from(base64, 'base64')
  const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 8)
  const name = knownTextures.get(hash) ?? `texture-${++unnamedTextures}.webp`
  files.set(name, bytes)
  return './' + name
}

const runtimePrelude = `let __skyLang = (() => {
  try { return localStorage.getItem("kennyos.language") === "en" ? "en" : "zh-CN"; } catch { return "zh-CN"; }
})();
const __skyT = (zh, en) => (__skyLang === "en" ? en : zh);
const __skyHosted = window.parent !== window && new URLSearchParams(window.location.search).get("embedded") === "1";
let __skyActive = !__skyHosted;
let __skyBootStatus = "loading";
function __skyEmit(type, extra = {}) {
  if (__skyHosted) window.parent.postMessage({ channel: "kennyos:skyrift", type, ...extra }, window.location.origin);
}
function __skyBoot(type) {
  __skyBootStatus = type;
  __skyEmit(type);
}
if (__skyHosted) {
  document.documentElement.dataset.kennyHostedActive = "false";
  window.addEventListener("message", e => {
    if (e.origin !== window.location.origin || e.source !== window.parent || e.data?.channel !== "kennyos:skyrift" || e.data.type !== "state") return;
    if (typeof e.data.active === "boolean") {
      __skyActive = e.data.active;
      document.documentElement.dataset.kennyHostedActive = String(__skyActive);
      if (!__skyActive) {
        window.__skyPause?.();
        if (document.pointerLockElement) document.exitPointerLock();
      }
    }
    if (e.data.language === "en" || e.data.language === "zh-CN") {
      if (__skyLang !== e.data.language) {
        __skyLang = e.data.language;
        window.__skyApplyLang?.();
      }
    }
    if (__skyBootStatus !== "loading") __skyEmit(__skyBootStatus);
  });
  window.addEventListener("error", () => __skyBoot("error"));
}
function __skyLeave() {
  if (__skyHosted) {
    if (document.pointerLockElement) document.exitPointerLock();
    __skyEmit("exit");
    return;
  }
  try {
    if (window.opener && !window.opener.closed) {
      window.opener.focus();
      window.close();
      return;
    }
  } catch {}
  window.location.assign("/");
}
function __skyFallbackImage(url) {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  if (String(url).includes("storm")) {
    const grad = g.createLinearGradient(0, 0, 0, 64);
    grad.addColorStop(0, "#37444f");
    grad.addColorStop(0.46, "#8e7b66");
    grad.addColorStop(0.52, "#596063");
    grad.addColorStop(1, "#1e2a31");
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
  } else {
    g.fillStyle = "#7a7c78";
    g.fillRect(0, 0, 64, 64);
    for (let y = 0; y < 64; y += 2) {
      for (let x = 0; x < 64; x += 2) {
        const v = 104 + ((x * 17 + y * 31) % 36);
        g.fillStyle = "rgb(" + v + "," + v + "," + v + ")";
        g.fillRect(x, y, 2, 2);
      }
    }
  }
  return c;
}
`

const runtimeI18nFooter = `
(() => {
  const set = (sel, zh, en) => {
    const el = document.querySelector(sel);
    if (el) el.textContent = __skyT(zh, en);
  };
  const setHtml = (sel, zh, en) => {
    const el = document.querySelector(sel);
    if (el) el.innerHTML = __skyT(zh, en);
  };
  const StaticPairs = [
    ["#loadingText", "正在进入云港", "Entering Cloudport"],
    [".brandText", "凌空突袭", "SKYRIFT"],
    ["#backKenny span", "KennyOS", "KennyOS"],
    ["#matchMap", "云港 07", "Cloudport 07"],
    ["#matchMode", "无人机歼灭战", "Drone Elimination"],
    ["#start span", "开始挑战", "START CHALLENGE"],
    ["#train span", "自由训练", "FREE TRAINING"],
    ["#pause h2", "行动暂停", "PAUSED"],
    ["#resume span", "继续行动", "RESUME"],
    ["#restart", "重新开始", "RESTART"],
    ["#pause [data-exit]", "返回主菜单", "MAIN MENU"],
    ["#pause [data-kenny]", "返回 KennyOS", "RETURN TO KENNYOS"],
    ["#result h2", "挑战结束", "CHALLENGE COMPLETE"],
    ["#again span", "再来一局", "PLAY AGAIN"],
    ["#result [data-exit]", "返回主菜单", "MAIN MENU"],
    ["#result [data-kenny]", "返回 KennyOS", "RETURN TO KENNYOS"],
    ["#help span", "操作指南", "CONTROLS"],
    ["#bestLabel", "最高得分", "HIGH SCORE"],
    ["#guide h3", "操作指南", "CONTROLS"],
    ["#guideLead", "瞄准无人机中央的红色核心可造成额外伤害。自由训练中可射击橙色翻倒靶，练习点射和压枪。", "Aim for the red core at the center of each drone for bonus damage. In Free Training, shoot the orange steel poppers to practice recoil and pacing."],
    ["#options h3", "游戏设置", "SETTINGS"],
    ["#lblSens", "鼠标灵敏度 ", "Mouse Sensitivity "],
    ["#lblFov", "视野角度 ", "Field of View "],
    ["#lblVol", "音效音量 ", "Sound Volume "],
    ["#lblQuality", "画质", "Graphics Quality"],
    ["#quality option[value='low']", "流畅", "Performance"],
    ["#quality option[value='high']", "高清", "High"],
    ["#otherInspect", "检视", "Inspect"],
  ];
  const KeyRows = [
    ["W A S D", "移动 · 自动奔跑", "Move · Auto-sprint"],
    ["Mouse 1 | 鼠标左键", "步枪连射 · 手枪点射", "Rifle burst · Pistol tap"],
    ["1 / 2", "步枪 / 手枪 · 滚轮切换", "Rifle / Pistol · Scroll wheel"],
    ["F", "检视 · 长按停留", "Inspect · Hold to pose"],
    ["Space | 空格", "跳跃 · 二段跳", "Jump · Double jump"],
    ["Mouse 2 | 鼠标右键", "按住开镜瞄准", "Hold to aim down sights"],
    ["Shift", "向移动方向冲刺", "Directional dash"],
    ["R", "换弹", "Reload"],
    ["E / M3 | E / 中键", "按住发射抓钩", "Hold to fire grapple"],
    ["C / Ctrl", "滑铲 · 空中快速下坠", "Slide · Air slam"],
    ["Wall + Space | 贴墙跳", "跑墙 · 攀墙", "Wall-run · Wall-climb"],
    ["Esc", "暂停 / 返回", "Pause / Back"],
  ];
  function applyLang() {
    const en = __skyLang === "en";
    document.documentElement.lang = en ? "en" : "zh-CN";
    document.title = en ? "SKYRIFT — Cloudport 07" : "SKYRIFT · 凌空突袭";
    document.documentElement.style.setProperty("--score-label", en ? '"SCORE"' : '"得分"');
    document.documentElement.style.setProperty("--kills-label", en ? '"KILLS"' : '"击落"');
    for (const [sel, zh, eng] of StaticPairs) set(sel, zh, eng);
    const keyDivs = document.querySelectorAll("#guide .keys > div");
    KeyRows.forEach(([keyLabel, zh, eng], idx) => {
      if (!keyDivs[idx]) return;
      const kbd = en ? keyLabel.split(" | ")[0] : (keyLabel.split(" | ")[1] || keyLabel);
      keyDivs[idx].innerHTML = "<kbd>" + kbd + "</kbd>" + (en ? eng : zh);
    });
    setHtml("#guideJump", "<em>飞跃</em>　瞄准屋顶边缘，准星变金时按住 E 直达屋顶，提前松手保留惯性。踩上橙色箭头板可以弹射升空。", "<em>Traversal</em> — Aim at a roof ledge; when the reticle turns gold, hold E to zip up or release early to carry momentum. Step onto orange arrow pads to launch.");
    setHtml("#guideWall", "<em>蹬墙</em>　贴墙起跳，沿墙前进可跑墙，正对墙面按住 W 可向上攀跑。再按空格向外蹬跳，靠近屋檐会自动翻越。", "<em>Wall-Run</em> — Jump beside a wall to run along it, or hold W facing a wall to climb. Press Space again to kick off; ledges auto-mantle.");
    setHtml("#pauseHint", "<kbd>Esc</kbd> 暂停", "<kbd>Esc</kbd> Pause");
    setHtml("#examine span", "<kbd>F</kbd> 结束检视", "<kbd>F</kbd> End Inspect");
    const langBtn = document.getElementById("langBtn");
    if (langBtn) {
      langBtn.textContent = en ? "中文" : "EN";
      langBtn.title = en ? "切换为中文" : "Switch to English";
      langBtn.setAttribute("aria-label", langBtn.title);
    }
    const prefs = document.getElementById("prefs");
    if (prefs) { prefs.title = __skyT("设置", "Settings"); prefs.setAttribute("aria-label", prefs.title); }
    const full = document.getElementById("fullBtn");
    if (full) { full.title = __skyT("切换全屏", "Toggle fullscreen"); full.setAttribute("aria-label", full.title); }
    const back = document.getElementById("backKenny");
    if (back) { back.title = __skyT("返回 KennyOS (Esc)", "Return to KennyOS (Esc)"); }
    document.querySelectorAll("[data-close]").forEach(btn => btn.setAttribute("aria-label", __skyT("关闭", "Close")));
    window.__skyRefreshDynamic?.();
  }
  document.getElementById("langBtn")?.addEventListener("click", () => {
    __skyLang = __skyLang === "en" ? "zh-CN" : "en";
    try { localStorage.setItem("kennyos.language", __skyLang); } catch {}
    applyLang();
    __skyEmit("language", { language: __skyLang });
  });
  document.querySelectorAll("#backKenny, [data-kenny]").forEach(el => {
    el.addEventListener("click", e => {
      e.preventDefault();
      __skyLeave();
    });
  });
  document.addEventListener("keydown", e => {
    if (e.code !== "Escape" || e.defaultPrevented) return;
    if (document.querySelector("dialog[open]")) return;
    const menu = document.getElementById("menu");
    const home = document.getElementById("home");
    if (menu && !menu.hidden && home && !home.hidden) {
      e.preventDefault();
      __skyLeave();
    }
  });
  window.__skyApplyLang = applyLang;
  applyLang();
})();
`

const html = source
  .replace(/<script>([\s\S]*?)<\/script>/, (_, code) => {
    let bundle = code.trim().replace(/[ \t]+$/gm, '')

    // 1. Extract embedded WebP textures in JS to same-origin static files.
    let jsWebpCount = 0
    bundle = bundle.replace(/data:image\/webp;base64,([A-Za-z0-9+/=]+)/g, (full, data) => {
      // Skip GLTFLoader's 1x1 WebP feature-detection probe (~60 chars).
      if (data.length < 256) return full
      jsWebpCount++
      return extractWebp(data)
    })
    if (jsWebpCount !== 4) throw new Error(`Expected 4 embedded WebP textures in JS, found ${jsWebpCount}`)

    // 2. Enable THREE.Cache so shared textures (./concrete.webp) load and decode only once.
    bundle = replaceExact(bundle, 'Rn={enabled:!1,', 'Rn={enabled:!0,', 'THREE.Cache')

    // 3. Track LoadingManager completion state so mapsLoaded never hangs on cached assets.
    bundle = replaceExact(
      bundle,
      'Pe=class{constructor(l,t,i){let n=this,Z=!1,e=0,c=0,j,m=[];this.onStart=void 0,',
      'Pe=class{constructor(l,t,i){let n=this,Z=!1,e=0,c=0,j,m=[];this.hasLoaded=()=>c>0&&!Z,this.onStart=void 0,',
      'LoadingManager state',
    )
    bundle = replaceExact(
      bundle,
      'nN=new Promise((s,l)=>{QZ.onLoad=s,QZ.onError=()=>l(new Error("\\u573A\\u666F\\u8D34\\u56FE\\u52A0\\u8F7D\\u5931\\u8D25\\uFF0C\\u8BF7\\u91CD\\u65B0\\u6253\\u5F00\\u6E38\\u620F\\u3002"))})',
      'nN=QZ.hasLoaded()?Promise.resolve():new Promise((s,l)=>{QZ.onLoad=s,QZ.onError=()=>l(new Error(__skyT("\\u573A\\u666F\\u8D34\\u56FE\\u52A0\\u8F7D\\u5931\\u8D25\\uFF0C\\u8BF7\\u91CD\\u65B0\\u6253\\u5F00\\u6E38\\u620F\\u3002","Scene textures failed to load. Please reopen the game.")))})',
      'mapsLoaded promise',
    )

    // 4. Select TextureLoader directly inside GLTFLoader so embedded GLB textures never fetch blob: URLs under connect-src 'self'.
    bundle = replaceExact(
      bundle,
      'typeof createImageBitmap>"u"||i&&n<17||Z&&e<98?this.textureLoader=new Ci(this.options.manager):this.textureLoader=new pZ(this.options.manager)',
      'this.textureLoader=new Ci(this.options.manager)',
      'GLTFLoader TextureLoader selection',
    )

    // 5. Harden THREE.ImageLoader: skip crossOrigin on blob:/data:, await img.decode() before URL.revokeObjectURL, and provide graceful canvas fallback.
    bundle = replaceExact(
      bundle,
      'Ce=class extends mn{constructor(l){super(l)}load(l,t,i,n){this.path!==void 0&&(l=this.path+l),l=this.manager.resolveURL(l);let Z=this,e=Rn.get(l);if(e!==void 0)return Z.manager.itemStart(l),setTimeout(function(){t&&t(e),Z.manager.itemEnd(l)},0),e;let c=u6("img");function j(){a(),Rn.add(l,this),t&&t(this),Z.manager.itemEnd(l)}function m(r){a(),n&&n(r),Z.manager.itemError(l),Z.manager.itemEnd(l)}function a(){c.removeEventListener("load",j,!1),c.removeEventListener("error",m,!1)}return c.addEventListener("load",j,!1),c.addEventListener("error",m,!1),l.slice(0,5)!=="data:"&&this.crossOrigin!==void 0&&(c.crossOrigin=this.crossOrigin),Z.manager.itemStart(l),c.src=l,c}}',
      'Ce=class extends mn{constructor(l){super(l)}load(l,t,i,n){this.path!==void 0&&(l=this.path+l),l=this.manager.resolveURL(l);let Z=this,e=Rn.get(l);if(e!==void 0)return Z.manager.itemStart(l),setTimeout(function(){t&&t(e),Z.manager.itemEnd(l)},0),e;let c=u6("img");function j(){a();let r=()=>{Rn.add(l,c),t&&t(c),Z.manager.itemEnd(l)};typeof c.decode=="function"?c.decode().then(r,r):r()}function m(){a(),console.warn("SKYRIFT texture fallback active for",l);let r=__skyFallbackImage(l);Rn.add(l,r),t?t(r):n&&n(new Error("Texture fallback")),Z.manager.itemEnd(l)}function a(){c.removeEventListener("load",j,!1),c.removeEventListener("error",m,!1)}return c.addEventListener("load",j,!1),c.addEventListener("error",m,!1),!/^(data|blob):/i.test(l)&&this.crossOrigin!==void 0&&(c.crossOrigin=this.crossOrigin),Z.manager.itemStart(l),c.src=l,c}}',
      'THREE.ImageLoader decode and graceful fallback',
    )

    // 6. Isolate GLTFLoader's LoadingManager, preserve steel-popper's painted map on shared materials, and dispose temporary GLB resources.
    bundle = replaceExact(
      bundle,
      'async function Nw(){let s=new Hc,',
      'async function Nw(){let s=new Hc(new Pe),',
      'equipment GLTFLoader manager',
    )
    bundle = replaceExact(
      bundle,
      'function pw(s){let l=[];for(let[t,i,n,Z]of[[-6.36,4.8,8.57,.26],[-4.57,4.8,8.57,.17],[-2.67,4.8,8.57,.08],[-.68,4.8,8.57,.03],[1.88,7.7,-6.5,-.08]]){let e=gw.clone(),c=e.getObjectByName("popper");e.position.set(t,i,n),e.rotation.y=Z,e.scale.setScalar(1.92),e.visible=!1,e.traverse(m=>{m.isMesh&&(m.material=new hi({color:m.parent===c?13521955:4211519,shininess:34,side:Gt}),m.receiveShadow=!0)});let j=c.children.find(m=>m.isMesh);vt(c,vw,0,.67,.011,.212,.212,[0,0,0],!1),vt(c,vw,0,.67,-.011,.212,.212,[0,El,0],!1),s.add(e),l.push({root:e,pivot:c,plate:j,time:0})}return l}',
      'function pw(s){let l=[],oMap=null;gw.traverse(m=>{if(m.isMesh&&m.material){m.material.map&&!oMap&&(oMap=m.material.map),m.material.dispose()}});let mOrange=new hi({color:13521955,map:oMap,shininess:34,side:Gt}),mFrame=new hi({color:4211519,shininess:34,side:Gt});for(let[t,i,n,Z]of[[-6.36,4.8,8.57,.26],[-4.57,4.8,8.57,.17],[-2.67,4.8,8.57,.08],[-.68,4.8,8.57,.03],[1.88,7.7,-6.5,-.08]]){let e=gw.clone(),c=e.getObjectByName("popper");e.position.set(t,i,n),e.rotation.y=Z,e.scale.setScalar(1.92),e.visible=!1,e.traverse(m=>{m.isMesh&&(m.material=m.parent===c?mOrange:mFrame,m.receiveShadow=!0)});let j=c.children.find(m=>m.isMesh);vt(c,vw,0,.67,.011,.212,.212,[0,0,0],!1),vt(c,vw,0,.67,-.011,.212,.212,[0,El,0],!1),s.add(e),l.push({root:e,pivot:c,plate:j,time:0})}return l}',
      'rangeTargets material sharing and cleanup',
    )
    bundle = replaceExact(
      bundle,
      'vj=wk(),fk=kk()',
      'vj=wk(),qw?.forEach(g=>g.traverse(o=>{o.isMesh&&(o.geometry?.dispose(),o.material?.dispose?.())})),fk=kk()',
      'magazine GLB cleanup',
    )

    // 7. Bilingual runtime HUD, weapon specs, pause/result summaries, and WebGL error copy.
    bundle = replaceExact(
      bundle,
      'IZ("loading").textContent="\\u6E38\\u620F\\u9700\\u8981 WebGL 2\\uFF0C\\u8BF7\\u5728\\u684C\\u9762\\u6D4F\\u89C8\\u5668\\u4E2D\\u542F\\u7528\\u56FE\\u5F62\\u52A0\\u901F\\u540E\\u5237\\u65B0\\u3002"',
      'IZ("loading").textContent=__skyT("\\u6E38\\u620F\\u9700\\u8981 WebGL 2\\uFF0C\\u8BF7\\u5728\\u684C\\u9762\\u6D4F\\u89C8\\u5668\\u4E2D\\u542F\\u7528\\u56FE\\u5F62\\u52A0\\u901F\\u540E\\u5237\\u65B0\\u3002","WebGL 2 is required. Enable hardware acceleration in a desktop browser and reload.")',
      'WebGL 2 notice',
    )
    bundle = replaceExact(
      bundle,
      '{pad:"\\u5F39\\u5C04\\u5347\\u7A7A",wall:"\\u6CBF\\u5899\\u5954\\u8DD1",climb:"\\u6500\\u5899",dive:"\\u5FEB\\u901F\\u4E0B\\u5760",mantle:"\\u7FFB\\u8D8A",miss:"\\u7784\\u51C6 50 \\u7C73\\u5185\\u7684\\u5EFA\\u7B51",catch:"\\u6293\\u94A9\\u7275\\u5F15",dash:"\\u51B2\\u523A"}',
      '{pad:__skyT("\\u5F39\\u5C04\\u5347\\u7A7A","JUMP PAD"),wall:__skyT("\\u6CBF\\u5899\\u5954\\u8DD1","WALL RUN"),climb:__skyT("\\u6500\\u5899","WALL CLIMB"),dive:__skyT("\\u5FEB\\u901F\\u4E0B\\u5760","SLAM DIVE"),mantle:__skyT("\\u7FFB\\u8D8A","MANTLE"),miss:__skyT("\\u7784\\u51C6 50 \\u7C73\\u5185\\u7684\\u5EFA\\u7B51","AIM AT STRUCTURE WITHIN 50M"),catch:__skyT("\\u6293\\u94A9\\u7275\\u5F15","GRAPPLE"),dash:__skyT("\\u51B2\\u523A","DASH")}',
      'movement signal labels',
    )
    bundle = replaceExact(
      bundle,
      '(L?"\\u6838\\u5FC3\\u51FB\\u6BC1":hl?"\\u7A7A\\u4E2D\\u51FB\\u6740":"\\u51FB\\u843D\\u65E0\\u4EBA\\u673A")+"\\u3000+"+et+(v>1?"\\u3000"+v+" \\u8FDE\\u51FB":"")',
      '(L?__skyT("\\u6838\\u5FC3\\u51FB\\u6BC1","CORE HIT"):hl?__skyT("\\u7A7A\\u4E2D\\u51FB\\u6740","AIR KILL"):__skyT("\\u51FB\\u843D\\u65E0\\u4EBA\\u673A","DRONE DOWN"))+"\\u3000+"+et+(v>1?"\\u3000"+v+__skyT(" \\u8FDE\\u51FB"," STREAK"):"")',
      'kill feed labels',
    )
    bundle = replaceExact(
      bundle,
      'vl("timer").textContent=a?"\\u81EA\\u7531\\u8BAD\\u7EC3":Iw(u)',
      'vl("timer").textContent=a?__skyT("\\u81EA\\u7531\\u8BAD\\u7EC3","FREE PLAY"):Iw(u)',
      'HUD training timer',
    )
    bundle = replaceExact(
      bundle,
      'vl("mode").textContent=hl.mode,vl("otherGun").textContent=et.name,vl("slot").textContent=2-y.slot,vl("inspectLabel").textContent=(y.slot?"\\u526F\\u6B66\\u5668":"\\u4E3B\\u6B66\\u5668")+"\\u3000/\\u3000"+hl.kind',
      'vl("mode").textContent=y.slot?__skyT("\\u534A\\u81EA\\u52A8","SEMI"):__skyT("\\u5168\\u81EA\\u52A8","AUTO"),vl("otherGun").textContent=et.name,vl("slot").textContent=2-y.slot,vl("inspectLabel").textContent=(y.slot?__skyT("\\u526F\\u6B66\\u5668\\u3000/\\u3000\\u534A\\u81EA\\u52A8\\u624B\\u67AA","SIDEARM  /  SEMI-AUTO PISTOL"):__skyT("\\u4E3B\\u6B66\\u5668\\u3000/\\u3000\\u7A81\\u51FB\\u6B65\\u67AA","PRIMARY  /  ASSAULT RIFLE"))',
      'weapon HUD labels',
    )
    bundle = replaceExact(
      bundle,
      'q>0&&(vl("respawn").textContent="\\u91CD\\u65B0\\u90E8\\u7F72\\u3000"+Math.ceil(q)),y.reloading?vl("hint").textContent="\\u6362\\u5F39\\u4E2D":(Yl<=0||vl("hint").textContent==="\\u6362\\u5F39\\u4E2D")&&(vl("hint").textContent=T.grapple?"\\u6293\\u94A9\\u7275\\u5F15":T.climbing?"\\u6500\\u5899":T.wallRun?"\\u6CBF\\u5899\\u5954\\u8DD1":"")',
      'q>0&&(vl("respawn").textContent=__skyT("\\u91CD\\u65B0\\u90E8\\u7F72\\u3000","REDEPLOYING  ")+Math.ceil(q)),y.reloading?vl("hint").textContent=__skyT("\\u6362\\u5F39\\u4E2D","RELOADING"):(Yl<=0||vl("hint").textContent===__skyT("\\u6362\\u5F39\\u4E2D","RELOADING"))&&(vl("hint").textContent=T.grapple?__skyT("\\u6293\\u94A9\\u7275\\u5F15","GRAPPLE"):T.climbing?__skyT("\\u6500\\u5899","WALL CLIMB"):T.wallRun?__skyT("\\u6CBF\\u5899\\u5954\\u8DD1","WALL RUN"):"")',
      'respawn and state hints',
    )
    bundle = replaceExact(
      bundle,
      'Ll("\\u70B9\\u51FB\\u753B\\u9762\\u9501\\u5B9A\\u9F20\\u6807\\uFF0C\\u53EF\\u6309 Esc \\u6682\\u505C")',
      'Ll(__skyT("\\u70B9\\u51FB\\u753B\\u9762\\u9501\\u5B9A\\u9F20\\u6807\\uFF0C\\u53EF\\u6309 Esc \\u6682\\u505C","Click screen to lock pointer · Esc to pause"))',
      'pointer lock toast 1',
    )
    bundle = replaceExact(
      bundle,
      'vl("intro").textContent="\\u5DE6\\u952E \\u5C04\\u51FB\\u3000 \\u53F3\\u952E \\u5F00\\u955C\\u3000 1 / 2 \\u5207\\u67AA\\u3000 F \\u68C0\\u89C6\\u3000 E \\u6293\\u94A9\\u3000 \\u7A7A\\u683C \\u4E8C\\u6BB5\\u8DF3\\u3000 C \\u6ED1\\u94F2"',
      'vl("intro").textContent=__skyT("\\u5DE6\\u952E \\u5C04\\u51FB\\u3000 \\u53F3\\u952E \\u5F00\\u955C\\u3000 1 / 2 \\u5207\\u67AA\\u3000 F \\u68C0\\u89C6\\u3000 E \\u6293\\u94A9\\u3000 \\u7A7A\\u683C \\u4E8C\\u6BB5\\u8DF3\\u3000 C \\u6ED1\\u94F2","LMB Fire   RMB Aim   1/2 Switch   F Inspect   E Grapple   Space Double-Jump   C Slide")',
      'HUD intro banner',
    )
    bundle = replaceExact(
      bundle,
      'vl("pauseMode").textContent=a?"\\u81EA\\u7531\\u8BAD\\u7EC3\\u3000/\\u3000"+k+" \\u67B6\\u51FB\\u843D":Iw(u)+"\\u3000/\\u3000"+cj(w)+" \\u5206"',
      'vl("pauseMode").textContent=a?__skyT("\\u81EA\\u7531\\u8BAD\\u7EC3\\u3000/\\u3000"+k+" \\u67B6\\u51FB\\u843D","FREE TRAINING  /  "+k+" DESTROYED"):Iw(u)+"\\u3000/\\u3000"+cj(w)+__skyT(" \\u5206"," PTS")',
      'pause kicker',
    )
    bundle = replaceExact(
      bundle,
      'vl("record").textContent=L?"\\u65B0\\u7684\\u6700\\u9AD8\\u5F97\\u5206":"\\u4E91\\u6E2F 07\\u3000/\\u3000\\u65E0\\u4EBA\\u673A\\u6B7C\\u706D\\u6218",vl("summary").innerHTML="<div>\\u5F97\\u5206<b>"+cj(w)+"</b></div><div>\\u51FB\\u843D<b>"+k+"</b></div><div>\\u6700\\u9AD8\\u8FDE\\u51FB<b>"+o+"</b></div>"',
      'vl("record").textContent=L?__skyT("\\u65B0\\u7684\\u6700\\u9AD8\\u5F97\\u5206","NEW HIGH SCORE"):__skyT("\\u4E91\\u6E2F 07\\u3000/\\u3000\\u65E0\\u4EBA\\u673A\\u6B7C\\u706D\\u6218","CLOUDPORT 07  /  DRONE ELIMINATION"),vl("summary").innerHTML="<div>"+__skyT("\\u5F97\\u5206","SCORE")+"<b>"+cj(w)+"</b></div><div>"+__skyT("\\u51FB\\u843D","KILLS")+"<b>"+k+"</b></div><div>"+__skyT("\\u6700\\u9AD8\\u8FDE\\u51FB","MAX STREAK")+"<b>"+o+"</b></div>"',
      'result summary',
    )
    bundle = replaceExact(
      bundle,
      'vl("audio").title=c.vol?"\\u5173\\u95ED\\u97F3\\u6548":"\\u5F00\\u542F\\u97F3\\u6548"',
      'vl("audio").title=c.vol?__skyT("\\u5173\\u95ED\\u97F3\\u6548","Mute audio"):__skyT("\\u5F00\\u542F\\u97F3\\u6548","Enable audio"),vl("audio").setAttribute("aria-label",vl("audio").title)',
      'audio button title',
    )
    bundle = replaceExact(
      bundle,
      'Ll("\\u53EF\\u4F7F\\u7528 F11 \\u8FDB\\u5165\\u5168\\u5C4F")',
      'Ll(__skyT("\\u53EF\\u4F7F\\u7528 F11 \\u8FDB\\u5165\\u5168\\u5C4F","Press F11 for fullscreen"))',
      'fullscreen toast',
    )
    bundle = replaceExact(
      bundle,
      'Ll("\\u70B9\\u51FB\\u753B\\u9762\\u91CD\\u65B0\\u9501\\u5B9A\\u9F20\\u6807")',
      'Ll(__skyT("\\u70B9\\u51FB\\u753B\\u9762\\u91CD\\u65B0\\u9501\\u5B9A\\u9F20\\u6807","Click screen to re-lock pointer"))',
      'pointer lock error toast',
    )
    bundle = replaceExact(
      bundle,
      'nl(),z(),P(),{update:Rl}',
      'window.__skyRefreshDynamic=()=>{nl(),s.state==="pause"&&(vl("pauseMode").textContent=a?__skyT("\\u81EA\\u7531\\u8BAD\\u7EC3\\u3000/\\u3000"+k+" \\u67B6\\u51FB\\u843D","FREE TRAINING  /  "+k+" DESTROYED"):Iw(u)+"\\u3000/\\u3000"+cj(w)+__skyT(" \\u5206"," PTS")),s.state==="result"&&(vl("record").textContent=__skyT("\\u4E91\\u6E2F 07\\u3000/\\u3000\\u65E0\\u4EBA\\u673A\\u6B7C\\u706D\\u6218","CLOUDPORT 07  /  DRONE ELIMINATION"),vl("summary").innerHTML="<div>"+__skyT("\\u5F97\\u5206","SCORE")+"<b>"+cj(w)+"</b></div><div>"+__skyT("\\u51FB\\u843D","KILLS")+"<b>"+k+"</b></div><div>"+__skyT("\\u6700\\u9AD8\\u8FDE\\u51FB","MAX STREAK")+"<b>"+o+"</b></div>"),dl()},nl(),z(),P(),{update:Rl}',
      'dynamic language refresh hook',
    )

    // Host bridge: keep the standalone game unchanged outside KennyOS.
    bundle = replaceExact(bundle, "window.__skyRefreshDynamic=()=>{", "window.__skyPause=d,window.__skyRefreshDynamic=()=>{", "embedded pause hook")
    bundle = replaceExact(bundle, "function gk(s){if(requestAnimationFrame(gk),", "function gk(s){if(requestAnimationFrame(gk),!__skyActive||document.hidden){$Z=s;return}if(", "embedded foreground and hidden loop guard")
    bundle = replaceExact(bundle, "IZ(\"menu\").hidden=!1}sN().catch(s=>{console.error(s),IZ(\"loading\").textContent=s.message});", "IZ(\"menu\").hidden=!1,__skyBoot(\"ready\")}sN().catch(s=>{console.error(s),IZ(\"loading\").textContent=s.message,__skyBoot(\"error\")});", "real game readiness")

    files.set('game.js', runtimePrelude + bundle + '\n' + runtimeI18nFooter)
    return '<script src="./game.js"></script>'
  })
  .replace(/<style>([\s\S]*?)<\/style>/, (_, styles) => {
    let cssWebpCount = 0
    let css = styles
      .replace(/url\(data:font\/woff2;base64,([\w+/=]+)\)/g, (_, data) => {
        const name = 'barlow-' + (++fonts) + '.woff2'
        files.set(name, Buffer.from(data, 'base64'))
        return 'url(./' + name + ')'
      })
      .replace(/url\(data:image\/webp;base64,([A-Za-z0-9+/=]+)\)/g, (_, data) => {
        cssWebpCount++
        return 'url(' + extractWebp(data) + ')'
      })
    if (cssWebpCount !== 1) throw new Error(`Expected 1 embedded WebP image in CSS, found ${cssWebpCount}`)

    css = replaceExact(css, '#points:before{content:"得分"}', '#points:before{content:var(--score-label,"得分")}', 'CSS score label')
    css = replaceExact(css, '#kills:before{content:"击落"}', '#kills:before{content:var(--kills-label,"击落")}', 'CSS kills label')
    css = replaceExact(css, '.lobby #cover{position:absolute;inset:0;z-index:-1;', '.lobby #cover{position:absolute;inset:0;z-index:0;pointer-events:none;', 'CSS #cover stacking')

    const extraCss = [
      '#home h1 text{font:900 205px Barlow;letter-spacing:-3px}',
      'dfn{font-style:normal}',
      '#menu>:not(#cover){z-index:1}',
      'dialog{overflow-y:auto}',
      '.headerLeft{display:flex;align-items:center;gap:.85rem}',
      '.backKenny{display:inline-flex;align-items:center;gap:.42em;color:#e6eef6;text-decoration:none;font-size:.86rem;font-weight:700;letter-spacing:.06em;background:#141a1ccc;border:1px solid #f2fbff45;height:clamp(36px,2.9vw,48px);padding:0 .85em;border-radius:.07em;backdrop-filter:blur(7px);transition:background .18s,color .18s,transform .18s}',
      '.backKenny:hover{background:#112739;color:var(--orange);transform:translateY(-1px)}',
      '.langBtn{font:700 .86rem/1 Barlow,"Microsoft YaHei",sans-serif;letter-spacing:.06em}',
      'html[lang="en"] .primary,html[lang="en"] .secondary{font-size:1.1rem;letter-spacing:.08em;white-space:nowrap}',
      '@media(max-width:520px){header{left:4.5vw;right:4.5vw;top:2.8vh}main,footer{left:5vw;right:5vw}.headerLeft{gap:.55rem}.brand{font-size:1.15rem}.brandText{display:none}.backKenny{height:36px;padding:0 .65em;font-size:.78rem}button.icon{width:36px}nav{gap:.42rem}h1{width:min(88vw,330px);min-width:0}.match{flex-wrap:wrap;row-gap:.4em;margin:1.8vh 0 3.8vh 0;font-size:.92rem}.choices{width:min(88vw,320px);margin-left:0}dialog{padding:1.35rem 1.25rem;width:92vw!important}.keys{gap:.85em;margin:1em 0;padding:1em 0}}',
      "html[data-kenny-hosted-active=\"false\"] *{animation-play-state:paused!important}",
      "@media(prefers-reduced-motion:reduce){.lobby #cover:before,.lobby #cover:after{animation:none}button{transition:none}}",
      "@media(max-height:360px){:root{--bh:35px;font-size:12px}header{top:5px}header .brandText{display:none}header button.icon,.backKenny{height:32px;width:auto;min-width:32px;padding:0 .5em}main{top:44px;bottom:32px;overflow:auto;margin:0;padding:0 0 4px}#home h1{width:min(230px,65vw,58vh);min-width:0}.match{margin:3px 0 7px;gap:.5em;font-size:.82rem}.choices{gap:5px}#pause h2,#result h2{font-size:clamp(22px,7vh,40px);margin:.15em 0 .4em}footer{bottom:3px;gap:.6em;font-size:.82rem}footer .link{padding:4px 0}}",
    ].join('\n')

    files.set('game.css', css.trim() + '\n' + extraCss + '\n')
    return '<link rel="icon" type="image/svg+xml" href="/favicon.svg">\n<link rel="stylesheet" href="./game.css">'
  })
  .replace(' style="font:900 205px Barlow;letter-spacing:-3px"', '')
  .replace('<div id="loading"><svg><use href="#mark"/></svg>正在进入云港</div>', '<div id="loading"><svg><use href="#mark"/></svg><span id="loadingText">正在进入云港</span></div>')
  .replace(
    '<div class="brand"><svg><use href="#mark"/></svg>凌空突袭</div>',
    '<div class="headerLeft"><a id="backKenny" class="backKenny" href="/">← <span>KennyOS</span></a><div class="brand"><svg><use href="#mark"/></svg><span class="brandText">凌空突袭</span></div></div>',
  )
  .replace(
    '<button id="audio"',
    '<button id="langBtn" class="icon langBtn" type="button" title="Switch to English" aria-label="Switch to English">EN</button>\n      <button id="audio"',
  )
  .replace(
    '<div class="match"><span><svg><use href="#pin"/></svg>云港 07</span><i></i><span><svg><use href="#target"/></svg>无人机歼灭战</span>',
    '<div class="match"><span><svg><use href="#pin"/></svg><dfn id="matchMap">云港 07</dfn></span><i></i><span><svg><use href="#target"/></svg><dfn id="matchMode">无人机歼灭战</dfn></span>',
  )
  .replace('<button class="primary" id="start">开始挑战<svg>', '<button class="primary" id="start"><span>开始挑战</span><svg>')
  .replace('<button class="secondary" id="train">自由训练<svg>', '<button class="secondary" id="train"><span>自由训练</span><svg>')
  .replace('<button class="primary" id="resume">继续行动<svg>', '<button class="primary" id="resume"><span>继续行动</span><svg>')
  .replace(
    '<button class="link" data-exit>返回主菜单</button>',
    '<button class="link" data-exit>返回主菜单</button>\n      <a class="link" data-kenny href="/">返回 KennyOS</a>',
  )
  .replace('<button class="primary" id="again">再来一局<svg>', '<button class="primary" id="again"><span>再来一局</span><svg>')
  .replace(
    '<button class="secondary" data-exit>返回主菜单</button>',
    '<button class="secondary" data-exit>返回主菜单</button>\n      <a class="link" data-kenny href="/">返回 KennyOS</a>',
  )
  .replace('<button class="link" id="help"><svg><use href="#keyboard"/></svg>操作指南</button>', '<button class="link" id="help"><svg><use href="#keyboard"/></svg><span>操作指南</span></button>')
  .replace('最高得分 <strong id="best">0</strong>', '<span id="bestLabel">最高得分</span> <strong id="best">0</strong>')
  .replace('<p>瞄准无人机中央的红色核心可造成额外伤害。自由训练中可射击橙色翻倒靶，练习点射和压枪。</p>', '<p id="guideLead">瞄准无人机中央的红色核心可造成额外伤害。自由训练中可射击橙色翻倒靶，练习点射和压枪。</p>')
  .replace('<p><em>飞跃</em>', '<p id="guideJump"><em>飞跃</em>')
  .replace('<p><em>蹬墙</em>', '<p id="guideWall"><em>蹬墙</em>')
  .replace('<label>鼠标灵敏度 <output id="sensVal"></output>', '<label><span id="lblSens">鼠标灵敏度 </span><output id="sensVal"></output>')
  .replace('<label>视野角度 <output id="fovVal"></output>', '<label><span id="lblFov">视野角度 </span><output id="fovVal"></output>')
  .replace('<label>音效音量 <output id="volVal"></output>', '<label><span id="lblVol">音效音量 </span><output id="volVal"></output>')
  .replace('<label>画质<select id="quality">', '<label><span id="lblQuality">画质</span><select id="quality">')
  .replace('<kbd>F</kbd>检视</div>', '<kbd>F</kbd><span id="otherInspect">检视</span></div>')
  .replace(/[ \t]+$/gm, '')

if (!html.includes('SKYRIFT') || !html.includes('MIT License') || !html.includes('OPEN FONT LICENSE')
  || fonts !== 2 || !files.has('game.js') || /<script>|<style>|\sstyle="/i.test(html)) {
  throw new Error('Unexpected SKYRIFT export. Check markup, font assets and third-party notices.')
}

files.set('index.html', html.trim() + '\n')
const destination = join('public', 'skyrift')
mkdirSync(destination, { recursive: true })
for (const existing of readdirSync(destination)) {
  if (!files.has(existing)) unlinkSync(join(destination, existing))
}
for (const [filename, bytes] of files) writeFileSync(join(destination, filename), bytes)

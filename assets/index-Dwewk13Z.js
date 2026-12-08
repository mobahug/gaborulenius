const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["assets/AppShell-DOC00CQr.js","assets/vendor-react-CptINutj.js","assets/vendor-intl-yz93lFsZ.js","assets/vendor-emotion-CS1ZSvAf.js","assets/theme-BPdt9spX.js","assets/vendor-mui-icons-CxYmXzqC.js","assets/vendor-mui-DHixjaIZ.js","assets/theme-CjK3DR0P.css","assets/AppShell-C5yEB0NH.css","assets/QuickReadShell-C5A6ZACR.js","assets/QuickReadShell-StjY5VHs.css"])))=>i.map(i=>d[i]);
import{r as u,j as s,a as K,d as Ue}from"./vendor-react-CptINutj.js";(function(){const t=document.createElement("link").relList;if(t&&t.supports&&t.supports("modulepreload"))return;for(const r of document.querySelectorAll('link[rel="modulepreload"]'))o(r);new MutationObserver(r=>{for(const a of r)if(a.type==="childList")for(const l of a.addedNodes)l.tagName==="LINK"&&l.rel==="modulepreload"&&o(l)}).observe(document,{childList:!0,subtree:!0});function n(r){const a={};return r.integrity&&(a.integrity=r.integrity),r.referrerPolicy&&(a.referrerPolicy=r.referrerPolicy),r.crossOrigin==="use-credentials"?a.credentials="include":r.crossOrigin==="anonymous"?a.credentials="omit":a.credentials="same-origin",a}function o(r){if(r.ep)return;r.ep=!0;const a=n(r);fetch(r.href,a)}})();const Ve="modulepreload",qe=function(e){return"/gaborulenius/"+e},Ee={},Ye=function(t,n,o){let r=Promise.resolve();if(n&&n.length>0){let l=function(h){return Promise.all(h.map(m=>Promise.resolve(m).then(g=>({status:"fulfilled",value:g}),g=>({status:"rejected",reason:g}))))};document.getElementsByTagName("link");const d=document.querySelector("meta[property=csp-nonce]"),y=(d==null?void 0:d.nonce)||(d==null?void 0:d.getAttribute("nonce"));r=l(n.map(h=>{if(h=qe(h),h in Ee)return;Ee[h]=!0;const m=h.endsWith(".css"),g=m?'[rel="stylesheet"]':"";if(document.querySelector(`link[href="${h}"]${g}`))return;const b=document.createElement("link");if(b.rel=m?"stylesheet":Ve,m||(b.as="script"),b.crossOrigin="",b.href=h,y&&b.setAttribute("nonce",y),document.head.appendChild(b),m)return new Promise((N,ce)=>{b.addEventListener("load",N),b.addEventListener("error",()=>ce(new Error(`Unable to preload CSS for ${h}`)))})}))}function a(l){const d=new Event("vite:preloadError",{cancelable:!0});if(d.payload=l,window.dispatchEvent(d),!d.defaultPrevented)throw l}return r.then(l=>{for(const d of l||[])d.status==="rejected"&&a(d.reason);return t().catch(a)})},Ze=({children:e})=>{const[t,n]=u.useState(!1);return u.useEffect(()=>{var h;let o=0,r=0,a=0,l=null;const d=()=>{l==null||l.disconnect(),cancelAnimationFrame(r),window.clearTimeout(a),window.clearTimeout(o)},y=()=>{d(),n(!0)};return o=window.setTimeout(y,1e3),(h=PerformanceObserver.supportedEntryTypes)!=null&&h.includes("largest-contentful-paint")?(l=new PerformanceObserver(m=>{m.getEntries().some(b=>{var N;return(N=b.element)==null?void 0:N.closest("#cover")})&&y()}),l.observe({type:"largest-contentful-paint",buffered:!0})):r=requestAnimationFrame(()=>{a=window.setTimeout(y)}),d},[]),t?e:null},V={bgDark:"#0b110d",textLight:"#f6f1e4",textMuted:"rgba(246, 241, 228, 0.74)",textHeading:"#e9dcb3",accent:"#d9c89a",accentHover:"#e9dcb3",accentRgb:"217, 200, 154",glassBg:"rgba(10, 16, 12, 0.6)",glassBgStrong:"rgba(9, 13, 10, 0.9)",glassBorder:"rgba(233, 220, 179, 0.16)",navBg:"rgba(7, 11, 8, 0.55)",drawerBg:"rgba(9, 13, 10, 0.94)",overlayBg:"rgba(3, 6, 4, 0.55)",dividerBg:"rgba(233, 220, 179, 0.16)",btnBg:"rgba(10, 16, 12, 0.5)",btnBgHover:"rgba(217, 200, 154, 0.16)",btnBorder:"rgba(217, 200, 154, 0.42)",floatBg:"rgba(10, 16, 12, 0.66)"},I=e=>`/gaborulenius/${e.replace(/^\/+/,"")}`,_e="data:image/jpeg;base64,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",z=(e,t=0,n=1)=>Math.min(n,Math.max(t,e)),Z=(e,t,n)=>n===t?e>=n?1:0:z((e-t)/(n-t)),It=(e,t,n)=>{const o=Z(n,e,t);return o*o*(3-2*o)},Yt=e=>1-Math.pow(1-e,3),Xe=e=>e*e*e,Ke="(prefers-reduced-motion: reduce)",et="(min-width: 900px)",tt="(hover: hover) and (pointer: fine)",se=e=>typeof window<"u"&&window.matchMedia(e).matches,ae=()=>typeof document<"u"&&document.documentElement.dataset.motion==="reduced"||se(Ke),nt=()=>se(et),fe=()=>se(tt),rt=()=>{var a;if(typeof window>"u")return"medium";const e=navigator,t=e.hardwareConcurrency??4,n=e.deviceMemory??8,o=se("(pointer: coarse)"),r=Math.min(window.screen.width,window.screen.height)<820;return(a=e.connection)!=null&&a.saveData||o&&r||n<=2||t<=2?"low":o||n<=4||t<=4?"medium":"high"},ot=.12;let Y=0,H=0,R=0,Ae=0;const it=()=>Y!==0,at=()=>Math.max(0,document.documentElement.scrollHeight-window.innerHeight),st=e=>e.deltaMode===1?e.deltaY*40:e.deltaMode===2?e.deltaY*window.innerHeight:e.deltaY,ct=(e,t)=>{let n=e instanceof Element?e:null;for(;n&&n!==document.body&&n!==document.documentElement;){if(n instanceof HTMLElement&&n.scrollHeight>n.clientHeight){const{overflowY:o}=getComputedStyle(n);if((o==="auto"||o==="scroll")&&(t<0?n.scrollTop>0:n.scrollTop+n.clientHeight<n.scrollHeight-1))return!0}n=n.parentElement}return!1},pe=()=>{cancelAnimationFrame(Y),Y=0},Pe=e=>{const t=Math.min(.05,(e-Ae)/1e3);Ae=e,R+=(H-R)*(1-Math.exp(-t/ot)),Math.abs(H-R)<.5&&(R=H),window.scrollTo({top:R,behavior:"instant"}),Y=R===H?0:requestAnimationFrame(Pe)},ke=e=>{if(e.defaultPrevented||e.ctrlKey||Math.abs(e.deltaX)>Math.abs(e.deltaY)||document.body.style.overflow==="hidden")return;const t=st(e);!t||ct(e.target,t)||(e.preventDefault(),Y||(R=window.scrollY,H=R,Ae=performance.now(),Y=requestAnimationFrame(Pe)),H=Math.max(0,Math.min(at(),H+t)))},Se=()=>{Y&&Math.abs(window.scrollY-R)>2&&pe()},ie=()=>{Y&&pe()},Pt=()=>{u.useEffect(()=>{if(!(!fe()||ae()))return window.addEventListener("wheel",ke,{passive:!1}),window.addEventListener("scroll",Se,{passive:!0}),window.addEventListener("pointerdown",ie,!0),window.addEventListener("keydown",ie,!0),()=>{pe(),window.removeEventListener("wheel",ke),window.removeEventListener("scroll",Se),window.removeEventListener("pointerdown",ie,!0),window.removeEventListener("keydown",ie,!0)}},[])},he=new Set,ue=new Set;let me=null,Qe=!1;const lt=.09,dt=.02;let B=null,le=0,Be=null;const Te=e=>typeof e=="function"?e():e;let q=null,we=0;const Oe=()=>{q||(q=document.createElement("div"),q.setAttribute("aria-hidden","true"),q.style.cssText="position:fixed;top:0;left:0;width:0;height:100vh;height:100lvh;visibility:hidden;pointer-events:none;",document.body.appendChild(q)),we=q.offsetHeight||window.innerHeight},ve=()=>{we||Oe();const e=window.scrollY;return{y:e,smoothY:B??e,vw:document.documentElement.clientWidth||window.innerWidth,vh:we,maxY:Math.max(0,document.documentElement.scrollHeight-window.innerHeight)}},Re=()=>{Oe(),D()},At=(e,t)=>{const n=performance.now(),o=n-le>100?1/60:(n-le)/1e3;if(le=n,B===null||Math.abs(e-B)>t*1.5||ae())B=e;else{Be??(Be=!fe());const r=Be||it()?dt:lt;B+=(e-B)*(1-Math.exp(-o/r)),Math.abs(e-B)<.5&&(B=e)}return B},We=(e,t,n)=>{const{smoothY:o,vh:r}=e;return{viewport:e,top:t,height:n,pin:z((o-t)/Math.max(1,n-r)),pass:z((o+r-t)/Math.max(1,n+r)),enter:z((o+r-t)/Math.max(1,r)),exit:z((o-(t+n-r))/Math.max(1,r)),near:o+2*r>t&&o-r<t+n}},$e=(e,t)=>{const n=e.getBoundingClientRect();return{top:n.top+t.y,height:n.height}},ht=()=>{me=null;const e=ve(),t={...e,smoothY:At(e.y,e.vh)},n=[];he.forEach(o=>{const r=Te(o.target);if(!r)return;const{top:a,height:l}=$e(r,t);n.push([o,a,l])}),n.forEach(([o,r,a])=>{o.callback(We(t,r,a))}),ue.forEach(o=>o(t)),t.smoothY!==t.y&&D()},D=()=>{me!==null||typeof window>"u"||(me=window.requestAnimationFrame(ht))},ze=()=>{Qe||typeof window>"u"||(Qe=!0,window.addEventListener("scroll",D,{passive:!0}),window.addEventListener("resize",Re),window.addEventListener("orientationchange",Re),window.addEventListener("load",D),"ResizeObserver"in window&&new ResizeObserver(D).observe(document.documentElement))},Ce=(e,t)=>{ze();const n={target:e,callback:t};he.add(n);const o=Te(e);if(o){const r=ve(),{top:a,height:l}=$e(o,r);t(We(r,a,l))}return D(),()=>{he.delete(n)}},Tt=e=>(ze(),ue.add(e),D(),()=>{ue.delete(e)}),Me={en:"Hi, I'm",fi:"Hei, olen"},Le={en:"Skip to content",fi:"Siirry sisältöön"},Fe={en:"Scroll",fi:"Vieritä"},de=()=>typeof document>"u"?"en":document.documentElement.dataset.locale==="fi"?"fi":"en",je=[{id:"banana-high",image:"banana-high",size:[365,972],origin:[.567,.959],rotate:128,exit:{x:-.36,y:-.5,scale:1.4},wide:{x:-3,y:-4,width:15.9},narrow:{x:-6,y:-3,width:32},breathe:[1.3,1.012,9.5,-3]},{id:"palm-high",image:"palm-high",size:[644,784],origin:[.324,.962],rotate:206,exit:{x:.34,y:-.5,scale:1.4},wide:{x:96,y:-8,width:34.8},narrow:{x:104,y:-4,width:71.6},breathe:[1.6,1.014,7.5,-1]},{id:"alocasia",image:"alocasia",size:[654,892],origin:[.5,.617],rotate:-52,exit:{x:.5,y:.35,scale:1.5},wide:{x:104,y:78,width:31.1},breathe:[1.1,1.015,8.5,-4],wideOnly:!0},{id:"monstera",image:"monstera",size:[827,883],origin:[.454,.739],rotate:16,exit:{x:-.5,y:.35,scale:1.5},wide:{x:11,y:100,width:28.5},narrow:{x:6,y:100,width:73.9},breathe:[.9,1.016,10.5,-6]},{id:"fern-near",image:"fern-near",size:[401,944],origin:[.101,.96],rotate:118,exit:{x:-.6,y:.5,scale:1.7},wide:{x:-2,y:62,width:16.4},breathe:[1.8,1.02,6.5,-2],wideOnly:!0},{id:"heart-near",image:"heart-near",size:[472,598],origin:[.5,.73],rotate:-28,exit:{x:.6,y:.6,scale:1.7},wide:{x:90,y:116,width:35.8},narrow:{x:96,y:108,width:77.9},breathe:[1.4,1.018,7,-5]}],Ie=e=>{e.dataset.ready!=="true"&&(e.dataset.ready="true",window.setTimeout(()=>{e.dataset.settled="true"},1500))},ut=e=>Array.from({length:e},(t,n)=>{const o=Math.sin(n*12.9898)*43758.5453,r=a=>{const l=Math.sin(o+a*78.233)*43758.5453;return l-Math.floor(l)};return{x:r(1),y:r(2),z:.25+r(3)*.75,phase:r(4)*Math.PI*2,alpha:.3+r(5)*.6}}),mt=(e,t)=>{const n=window;if(n.requestIdleCallback){const r=n.requestIdleCallback(e,{timeout:t});return()=>{var a;return(a=n.cancelIdleCallback)==null?void 0:a.call(n,r)}}const o=window.setTimeout(e,Math.min(t,1200));return()=>window.clearTimeout(o)},wt=()=>{const e=u.useRef(null),t=u.useRef(null),n=u.useRef(null),o=u.useRef(null),r=u.useRef(null),a=u.useRef(null),l=u.useRef({}),[d,y]=u.useState(de),[h,m]=u.useState(!1);u.useEffect(()=>{const i=document.documentElement;if(i.dataset.videoReady==="true"){m(!0);return}const A=new MutationObserver(()=>{i.dataset.videoReady==="true"&&m(!0)});A.observe(i,{attributes:!0,attributeFilter:["data-video-ready"]});const p=window.setTimeout(()=>m(!0),3e3);return()=>{A.disconnect(),window.clearTimeout(p)}},[]);const g=Me[d]??Me.en,b=Le[d]??Le.en,N=Fe[d]??Fe.en;u.useEffect(()=>{const i=document.documentElement;y(de());const A=new MutationObserver(()=>{y(de())});return A.observe(i,{attributes:!0,attributeFilter:["data-locale"]}),()=>A.disconnect()},[]),u.useEffect(()=>{const i=e.current;if(!i)return;const A=ae(),p=fe()&&!A,c={x:0,y:0,targetX:0,targetY:0};let w=0,P={vw:window.innerWidth,vh:window.innerHeight},E=null;const f=je,C=()=>{const v=A?0:Xe(w),{vw:G,vh:M}=P,L=A?1:1-Z(w,.72,.98);f.forEach(k=>{const F=l.current[k.id];if(!F)return;const te=k.exit.x*G*v+c.x*34,ne=k.exit.y*M*v+c.y*22,X=1+(k.exit.scale-1)*v;F.style.transform=`translate3d(${te.toFixed(1)}px, ${ne.toFixed(1)}px, 0) rotate(${k.rotate}deg) scale(${k.mirror?-X:X}, ${X})`,F.style.setProperty("--leave",L.toFixed(3))});const ee=t.current;if(ee){const k=A?0:Z(w,.3,.84),F=A?0:w;ee.style.transform=`translate3d(${(c.x*10).toFixed(1)}px, ${(c.y*8-F*M*.05).toFixed(1)}px, 0) scale(${(1+.3*v).toFixed(3)})`,ee.style.opacity=(1-k).toFixed(3)}const _=n.current;_&&(_.style.opacity=(1-Z(w,0,.1)).toFixed(3));const W=o.current;W&&(W.style.transform=`translate3d(${(c.x*14).toFixed(1)}px, ${(w*M*.07).toFixed(1)}px, 0) scale(${(1+.14*w).toFixed(3)})`,W.style.opacity=(A?1:1-Z(w,.55,.98)).toFixed(3));const J=r.current;J&&(J.style.transform=`translate3d(${(c.x*6).toFixed(1)}px, 0, 0)`,J.style.opacity=(A?1:1-Z(w,.55,.98)).toFixed(3));const U=a.current;U&&U.style.setProperty("--leave",L.toFixed(3))},T=Ce(i,v=>{w=v.pin,P={vw:v.viewport.vw,vh:v.viewport.vh},C()}),O=()=>{E=null,c.x+=(c.targetX-c.x)*.08,c.y+=(c.targetY-c.y)*.08,C(),(Math.abs(c.targetX-c.x)>.001||Math.abs(c.targetY-c.y)>.001)&&(E=window.requestAnimationFrame(O))},Q=v=>{w>=1||(c.targetX=z(v.clientX/P.vw-.5,-.5,.5),c.targetY=z(v.clientY/P.vh-.5,-.5,.5),E===null&&(E=window.requestAnimationFrame(O)))};return p&&window.addEventListener("pointermove",Q,{passive:!0}),()=>{T(),p&&window.removeEventListener("pointermove",Q),E!==null&&window.cancelAnimationFrame(E)}},[]),u.useEffect(()=>{const i=a.current,A=e.current;if(!i||!A)return;const p=i.getContext("2d");if(!p)return;const c=ae(),P=rt()==="low"?14:nt()?42:22,E=ut(P),f=Math.min(window.devicePixelRatio||1,1.5);let C=0,T=0,O=!0,Q=null,v=0,G=!1;const M=document.createElement("canvas");M.width=32,M.height=32;const L=M.getContext("2d");(()=>{if(!L)return;const x=L.createRadialGradient(16,16,0,16,16,16),$="255, 238, 196";x.addColorStop(0,`rgba(${$}, 1)`),x.addColorStop(.35,`rgba(${$}, 0.45)`),x.addColorStop(1,`rgba(${$}, 0)`),L.clearRect(0,0,32,32),L.fillStyle=x,L.fillRect(0,0,32,32)})();const _=()=>{C=i.clientWidth,T=i.clientHeight,i.width=Math.round(C*f),i.height=Math.round(T*f),p.setTransform(f,0,0,f,0,0)},W=x=>{p.clearRect(0,0,C,T);const $=x/1e3;E.forEach(j=>{const He=c?0:$*(.004+j.z*.01),De=c?0:Math.sin($*.6+j.phase)*.012,be=((j.x+De)%1+1)%1*C,Ne=c?0:v*j.z*.55;let re=j.y-He-Ne;re=(re%1+1)%1*T;const Ge=.62-re/T*.24,xe=Math.max(0,1-Math.abs(be/C-Ge)/.09),Je=c?1:.75+.25*Math.sin($*1.7+j.phase*3),oe=(1.2+j.z*3.2)*(1+xe*.6);p.globalAlpha=Math.min(1,j.alpha*(.45+xe*1.1)*Je),p.drawImage(M,be-oe,re-oe,oe*2,oe*2)}),p.globalAlpha=1},J=x=>{Q=null,W(x),O&&!document.hidden&&!c&&(Q=window.requestAnimationFrame(J))},U=()=>{Q===null&&O&&!document.hidden&&(Q=window.requestAnimationFrame(J))},k=Ce(A,x=>{v=x.pin}),F=new IntersectionObserver(([x])=>{O=x.isIntersecting,O&&G&&U()});F.observe(A);const te=()=>{!document.hidden&&G&&U()};document.addEventListener("visibilitychange",te);const ne=()=>{_(),c&&G&&W(0)};window.addEventListener("resize",ne);const X=mt(()=>{G=!0,_(),i.dataset.ready="true",window.setTimeout(()=>{i.dataset.settled="true"},1700),c?W(0):U()},2500);return()=>{k(),F.disconnect(),document.removeEventListener("visibilitychange",te),window.removeEventListener("resize",ne),Q!==null&&window.cancelAnimationFrame(Q),X()}},[]);const ce=i=>`cover-layer cover-layer--leaf cover-layer--${i.id}${i.wideOnly?" cover-layer--wide-only":""}`;return s.jsxs(s.Fragment,{children:[s.jsx("a",{className:"cover-skip",href:"#home",children:b}),s.jsxs("div",{id:"cover",ref:e,className:"cover",children:[s.jsxs("section",{className:"cover-scene","aria-labelledby":"cover-heading",children:[s.jsx("div",{className:"cover-lqip","aria-hidden":"true"}),s.jsxs("div",{className:"cover-depth","aria-hidden":"true",children:[s.jsxs("div",{ref:o,className:"cover-mist",children:[s.jsx("div",{className:"cover-mist-band cover-mist-band--a"}),s.jsx("div",{className:"cover-mist-band cover-mist-band--b"})]}),s.jsx("div",{ref:r,className:"cover-shaft"}),s.jsx("canvas",{ref:a,className:"cover-pollen"})]}),s.jsxs("div",{ref:t,className:"cover-copy",children:[s.jsx("img",{alt:"Gábor Ulenius",src:I("profile-160.webp"),srcSet:`${I("profile-160.webp")} 160w, ${I("profile-320.webp")} 320w`,sizes:"(max-width: 600px) 140px, (max-width: 900px) 150px, 160px",width:160,height:160,decoding:"async",fetchPriority:"high",loading:"eager",className:"cover-avatar"}),s.jsxs("h1",{id:"cover-heading",className:"cover-greeting",children:[g," ",s.jsx("span",{id:"cover-name",children:"Gábor"})]})]}),s.jsx("div",{ref:n,className:"cover-hint","aria-hidden":"true",children:s.jsxs("span",{className:"cover-hint-label",children:[N,s.jsx("svg",{viewBox:"0 0 24 24",width:"20",height:"20",children:s.jsx("path",{d:"M6 9l6 6 6-6",fill:"none",stroke:"currentColor",strokeWidth:"2",strokeLinecap:"round",strokeLinejoin:"round"})})]})}),s.jsx("div",{className:"cover-depth cover-depth--near","aria-hidden":"true",children:je.map(i=>{const[A,p]=i.size,c=i.narrow??i.wide,w=I(`cover/${i.image}.webp`),E=`${I(`cover/${i.image}-sm.webp`)} ${Math.ceil(A/2)}w, ${w} ${A}w`;return s.jsxs("picture",{children:[i.wideOnly&&h?s.jsx("source",{media:"(min-width: 900px)",srcSet:E,sizes:`${i.wide.width}vw`}):null,s.jsx("img",{ref:f=>{l.current[i.id]=f,f!=null&&f.complete&&f.naturalWidth&&Ie(f)},className:ce(i),src:h&&!i.wideOnly?w:void 0,srcSet:h&&!i.wideOnly?E:void 0,sizes:`(max-width: 899.95px) ${c.width}vw, ${i.wide.width}vw`,width:A,height:p,alt:"",decoding:"async",fetchPriority:"low",draggable:!1,onLoad:f=>Ie(f.currentTarget),style:{"--x":`${i.wide.x}%`,"--y":`${i.wide.y}%`,"--w":`${i.wide.width}vw`,"--nx":`${c.x}%`,"--ny":`${c.y}%`,"--nw":`${c.width}vw`,"--ox":i.origin[0],"--oy":i.origin[1],"--aspect":p/A,"--breath-turn":`${i.breathe[0]}deg`,"--breath-grow":i.breathe[1],"--breath-period":`${i.breathe[2]}s`,"--breath-delay":`${i.breathe[3]}s`}})]},i.id)})})]}),s.jsx("style",{children:`
        /* As tall as the large viewport, like the films behind it: while a
           phone's toolbars are hidden the screen is that tall, and the
           leaves must reach its bottom. */
        .cover {
          position: relative;
          z-index: 1;
          height: 150vh;
          height: 150lvh;
        }
        .cover-scene {
          position: sticky;
          top: 0;
          height: 100vh;
          height: 100lvh;
          overflow: hidden;
          display: flex;
          align-items: center;
          justify-content: center;
          text-align: center;
          color: ${V.textLight};
        }
        .cover-lqip {
          position: absolute;
          inset: -4%;
          background: #1e2a20 url("${_e}") center / cover no-repeat;
          filter: blur(22px) saturate(1.1);
          transition: opacity 900ms ease;
        }
        html[data-video-ready="true"] .cover-lqip { opacity: 0; }
        .cover-depth {
          position: absolute;
          inset: 0;
          pointer-events: none;
        }
        .cover-depth--near { z-index: 3; }
        .cover-layer {
          position: absolute;
          will-change: transform;
        }
        /* A leaf: placed by its stalk (--x, --y) and its width (--w), turned
           around the stalk, fading in once loaded, and breathing. */
        .cover-layer--leaf {
          --lx: var(--x);
          --ly: var(--y);
          --lw: var(--w);
          left: calc(var(--lx) - var(--ox) * var(--lw));
          top: calc(var(--ly) - var(--oy) * var(--lw) * var(--aspect));
          width: var(--lw);
          height: auto;
          transform-origin: calc(var(--ox) * 100%) calc(var(--oy) * 100%);
          opacity: 0;
          transition: opacity 1.4s ease;
          user-select: none;
          animation: cover-leaf-breathe var(--breath-period, 8s) ease-in-out var(--breath-delay, 0s) infinite;
        }
        .cover-layer--leaf[data-ready="true"] { opacity: var(--leave, 1); }
        .cover-layer--leaf[data-settled="true"],
        .cover-pollen[data-settled="true"] { transition: none; }
        @keyframes cover-leaf-breathe {
          0%, 100% { rotate: calc(var(--breath-turn, 1deg) * -1); scale: 1; }
          50% { rotate: var(--breath-turn, 1deg); scale: var(--breath-grow, 1.015); }
        }
        @media (max-width: 899.95px) {
          .cover { height: 130vh; height: 130lvh; }
          .cover-layer--wide-only { display: none; }
          .cover-layer--leaf { --lx: var(--nx); --ly: var(--ny); --lw: var(--nw); }
        }
        .cover-mist {
          position: absolute;
          inset: 0;
          will-change: transform, opacity;
        }
        .cover-mist-band {
          position: absolute;
          left: -20%;
          width: 140%;
          border-radius: 50%;
          filter: blur(30px);
        }
        .cover-mist-band--a {
          top: 52%;
          height: 42%;
          background: radial-gradient(closest-side, rgba(222, 236, 205, 0.18), rgba(222, 236, 205, 0));
          animation: cover-mist-drift 38s ease-in-out infinite alternate;
        }
        .cover-mist-band--b {
          top: 64%;
          height: 36%;
          background: radial-gradient(closest-side, rgba(240, 226, 186, 0.12), rgba(240, 226, 186, 0));
          animation: cover-mist-drift 52s ease-in-out -20s infinite alternate-reverse;
        }
        @keyframes cover-mist-drift {
          from { transform: translate3d(-4vw, 0, 0); }
          to { transform: translate3d(4vw, -1vh, 0); }
        }
        .cover-shaft {
          position: absolute;
          top: -12vh;
          left: 47vw;
          width: 22vw;
          height: 125vh;
          transform-origin: 50% 0;
          rotate: 17deg;
          background: linear-gradient(90deg, rgba(255, 226, 160, 0), rgba(255, 228, 168, 0.1) 38%, rgba(255, 240, 205, 0.16) 50%, rgba(255, 228, 168, 0.1) 62%, rgba(255, 226, 160, 0));
          -webkit-mask-image: linear-gradient(180deg, #000 0%, rgba(0, 0, 0, 0.6) 45%, transparent 88%);
          mask-image: linear-gradient(180deg, #000 0%, rgba(0, 0, 0, 0.6) 45%, transparent 88%);
          animation: cover-shaft-shimmer 9s ease-in-out infinite alternate;
        }
        @keyframes cover-shaft-shimmer {
          from { opacity: 0.7; }
          to { opacity: 1; }
        }
        .cover-pollen {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          opacity: 0;
          transition: opacity 1.6s ease;
        }
        .cover-pollen[data-ready="true"] { opacity: var(--leave, 1); }
        .cover-copy {
          position: relative;
          z-index: 2;
          max-width: 720px;
          padding: 0 24px;
          transform-origin: 50% 45%;
          will-change: transform, opacity;
        }
        .cover-avatar {
          display: block;
          width: 140px;
          height: 140px;
          margin: 0 auto 36px auto;
          border-radius: 50%;
          object-fit: cover;
          border: 3px solid ${V.accent};
          box-shadow: 0 10px 40px rgba(0, 0, 0, 0.55), 0 0 0 10px rgba(255, 236, 190, 0.06);
          background-color: ${V.bgDark};
        }
        @media (min-width: 600px) {
          .cover-avatar { width: 150px; height: 150px; }
        }
        @media (min-width: 900px) {
          .cover-avatar { width: 160px; height: 160px; }
        }
        .cover-greeting {
          margin: 0;
          font-family: "Inter", system-ui, sans-serif;
          font-size: clamp(2.5rem, 6.4vw, 5.4rem);
          font-weight: 700;
          letter-spacing: -0.03em;
          line-height: 1.02;
          color: #f4efdf;
          text-shadow: 0 2px 30px rgba(8, 14, 9, 0.6), 0 1px 2px rgba(8, 14, 9, 0.5);
        }
        /* Above the bottom of the screen a phone shows with its toolbars
           out (the scene is as tall as the screen without them). */
        .cover-hint {
          position: absolute;
          /* Over the leaves in front. */
          z-index: 4;
          left: 0;
          right: 0;
          bottom: 28px;
          bottom: calc(100lvh - 100svh + 28px);
          display: flex;
          justify-content: center;
          pointer-events: none;
        }
        .cover-hint-label {
          display: inline-flex;
          flex-direction: column;
          align-items: center;
          gap: 4px;
          font: 600 0.78rem/1 "Inter", system-ui, sans-serif;
          letter-spacing: 0.2em;
          text-indent: 0.2em;
          text-transform: uppercase;
          color: rgba(244, 239, 223, 0.86);
          text-shadow: 0 1px 3px rgba(8, 14, 9, 0.8), 0 1px 14px rgba(8, 14, 9, 0.8);
          opacity: 0;
          animation: cover-hint-in 0.9s ease 2.4s forwards;
        }
        .cover-hint-label svg {
          animation: cover-hint-nudge 2.4s ease-in-out 3.3s infinite;
        }
        @keyframes cover-hint-in {
          to { opacity: 1; }
        }
        @keyframes cover-hint-nudge {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(5px); }
        }
        .cover-skip {
          position: fixed;
          left: 16px;
          top: 16px;
          z-index: 1300;
          padding: 12px 18px;
          border-radius: 10px;
          background: ${V.btnBg};
          color: ${V.textLight};
          font: 600 1rem/1.2 "Inter", system-ui, sans-serif;
          text-decoration: none;
          transform: translateY(-160%);
          transition: transform 0.2s ease;
        }
        .cover-skip:focus-visible {
          transform: translateY(0);
          outline: 2px solid ${V.accentHover};
          outline-offset: 3px;
        }
        :root[data-motion="reduced"] .cover { height: 100vh; height: 100lvh; }
        :root[data-motion="reduced"] .cover-mist-band,
        :root[data-motion="reduced"] .cover-shaft { animation: none; }
        :root[data-motion="reduced"] .cover-lqip,
        :root[data-motion="reduced"] .cover-pollen,
        :root[data-motion="reduced"] .cover-layer--leaf { transition: none; }
        :root[data-motion="reduced"] .cover-layer--leaf { animation: none; }
        :root[data-motion="reduced"] .cover-hint-label { animation: none; opacity: 1; }
        :root[data-motion="reduced"] .cover-hint-label svg { animation: none; }
      `})]})]})},ft="journey-position",Ot=()=>{try{const e=sessionStorage.getItem(ft);return e?JSON.parse(e):null}catch{return null}},pt=()=>{const e=performance.getEntriesByType("navigation")[0];return(e==null?void 0:e.type)==="reload"||(e==null?void 0:e.type)==="back_forward"},ge=()=>{const e=navigator;return e.connection??e.mozConnection??e.webkitConnection},Wt=()=>{const e=ge();return e!=null&&e.saveData?!1:!["slow-2g","2g"].includes((e==null?void 0:e.effectiveType)??"")},vt=()=>{const e=ge();if(e!=null&&e.saveData||["slow-2g","2g","3g"].includes((e==null?void 0:e.effectiveType)??""))return!0;const t=navigator.deviceMemory;return t!==void 0&&t<=2},gt=()=>{var t;const e=(t=ge())==null?void 0:t.downlink;return typeof e=="number"&&e>0&&e<4},yt=e=>({hd:I(`film/hd/${e}.mp4`),sd:I(`film/sd/${e}.mp4`),portrait:I(`film/portrait/${e}.mp4`)}),bt=640/1080,xt=(e,t)=>e/Math.max(1,t)<=bt+.001,Et=()=>vt()||gt()?"sd":"hd",kt=async(e,t,n)=>{const o=await fetch(e,{signal:n});if(!o.ok)throw new Error(`${o.status}`);const r=Number(o.headers.get("content-length"))||0;if(!o.body||!r)return o.blob();const a=o.body.getReader(),l=[];let d=0,y=-1;for(;;){const{done:h,value:m}=await a.read();if(h)break;l.push(m),d+=m.length;const g=Math.min(1,d/r);(g-y>=.01||g===1)&&(y=g,window.dispatchEvent(new CustomEvent("filmprogress",{detail:{index:t,progress:g}})))}return new Blob(l,{type:o.headers.get("content-type")??"video/mp4"})},St="chase",Qt=(e,t)=>yt(St)[xt(e,t)?"portrait":Et()];let S=null;const Bt=()=>{if(S||document.documentElement.dataset.motion==="reduced"||window.location.hash||pt())return;const{vw:e,vh:t}=ve(),n=Qt(e,t),o=new AbortController,r=kt(n,0,o.signal);r.catch(()=>{}),S={url:n,blob:r,abort:o}},$t=e=>{if(!S||S.url!==e)return null;const t=S;return S=null,t},zt=()=>{S==null||S.abort.abort(),S=null},Rt="quickRead",Ct=()=>typeof document<"u"&&document.documentElement.dataset.quickRead==="true",Ht=e=>{const t=new URL(window.location.href);try{localStorage.setItem(Rt,e?"1":"0"),t.searchParams.delete("read")}catch{t.searchParams.set("read",e?"1":"0")}window.history.replaceState(window.history.state,"",t),window.location.reload()},Mt=K.lazy(()=>Ye(()=>import("./AppShell-DOC00CQr.js").then(e=>e.A),__vite__mapDeps([0,1,2,3,4,5,6,7,8]))),Lt=K.lazy(()=>Ye(()=>import("./QuickReadShell-C5A6ZACR.js"),__vite__mapDeps([9,1,4,5,6,3,2,7,10]))),ye=Ct();ye||Bt();window.addEventListener("vite:preloadError",()=>{try{const e=Number(sessionStorage.getItem("reloadedForUpdate")??0);if(Date.now()-e<3e4)return;sessionStorage.setItem("reloadedForUpdate",String(Date.now()))}catch{return}window.location.reload()});!ye&&"scrollRestoration"in window.history&&(window.history.scrollRestoration="manual");const Ft=Ue.createRoot(document.getElementById("root"));Ft.render(s.jsx(K.StrictMode,{children:ye?s.jsx(K.Suspense,{fallback:null,children:s.jsx(Lt,{})}):s.jsxs(s.Fragment,{children:[s.jsx(wt,{}),s.jsx(Ze,{children:s.jsx(K.Suspense,{fallback:null,children:s.jsx(Mt,{})})})]})}));export{ft as P,Ye as _,I as a,ve as b,z as c,D as d,Z as e,yt as f,rt as g,Yt as h,nt as i,pt as j,Ot as k,fe as l,Et as m,zt as n,Tt as o,ae as p,xt as q,Ce as r,It as s,$t as t,kt as u,Pt as v,vt as w,V as x,Ht as y,Wt as z};

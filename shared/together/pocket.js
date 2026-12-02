"use strict";(()=>{var ma=[{id:"osm-w237615585",canonicalId:"seoul-museum-of-craft-art",name:"\uC11C\uC6B8\uACF5\uC608\uBC15\uBB3C\uAD00",addressKey:"\uC885\uB85C\uAD6C\uC728\uACE1\uB85C3\uAE384",distanceMetres:71},{id:"osm-n13673804401",canonicalId:"point-of-view-seoul",name:"Point Of View",addressKey:"\uC131\uB3D9\uAD6C\uC5F0\uBB34\uC7A5\uAE3818",distanceMetres:1}];var ys=new Map(ma.map(e=>[e.id,e.canonicalId])),K=e=>ys.get(e)||e,xt=e=>String(e||"").normalize("NFKC").toLowerCase().replace(/[\s·(),._-]/g,""),Os=e=>{let t=String(e||"").match(/([가-힣A-Za-z0-9·.-]+(?:대로|로|길))\s*(\d+(?:-\d+)?)(?!\d)/);return t?xt(t[1])+" "+t[2]:""};function At(e){let t=xt(e.name),a=xt(e.branch);a&&!t.includes(a)&&(t+=a);let s=Os(e.address);return t&&s?t+"|"+s:""}function Ls(e,t){let a=At(e);if(!a||a!==At(t))return!1;let s=(e.lat-t.lat)*111200,o=(e.lng-t.lng)*88500;return s*s+o*o<=5625}function Le(e){let t=new Set,a=new Map,s=[];for(let o of e){let i=K(o.id);if(t.has(i))continue;t.add(i);let r=At(o),l=r&&a.get(r);l&&l.some(c=>Ls(c,o))||(r&&(l?l.push(o):a.set(r,[o])),s.push(o))}return s}var B={gangnam:{name:"\uAC15\uB0A8\uAD6C",district:"\uAC15\uB0A8\uAD6C",center:[127.03778,37.51209],cover:"gallery"},gangdong:{name:"\uAC15\uB3D9\uAD6C",district:"\uAC15\uB3D9\uAD6C",center:[127.13816,37.54166],cover:"gallery"},gangbuk:{name:"\uAC15\uBD81\uAD6C",district:"\uAC15\uBD81\uAD6C",center:[127.02414,37.63175],cover:"gallery"},gangseo:{name:"\uAC15\uC11C\uAD6C",district:"\uAC15\uC11C\uAD6C",center:[126.85146,37.55262],cover:"gallery"},gwanak:{name:"\uAD00\uC545\uAD6C",district:"\uAD00\uC545\uAD6C",center:[126.93931,37.48079],cover:"gallery"},gwangjin:{name:"\uAD11\uC9C4\uAD6C",district:"\uAD11\uC9C4\uAD6C",center:[127.07752,37.54974],cover:"gallery"},guro:{name:"\uAD6C\uB85C\uAD6C",district:"\uAD6C\uB85C\uAD6C",center:[126.86044,37.49122],cover:"gallery"},geumcheon:{name:"\uAE08\uCC9C\uAD6C",district:"\uAE08\uCC9C\uAD6C",center:[126.89897,37.46259],cover:"gallery"},nowon:{name:"\uB178\uC6D0\uAD6C",district:"\uB178\uC6D0\uAD6C",center:[127.07007,37.62346],cover:"gallery"},dobong:{name:"\uB3C4\uBD09\uAD6C",district:"\uB3C4\uBD09\uAD6C",center:[127.03407,37.64697],cover:"gallery"},dongdaemun:{name:"\uB3D9\uB300\uBB38\uAD6C",district:"\uB3D9\uB300\uBB38\uAD6C",center:[127.05373,37.58116],cover:"gallery"},dongjak:{name:"\uB3D9\uC791\uAD6C",district:"\uB3D9\uC791\uAD6C",center:[126.95014,37.50121],cover:"gallery"},mapo:{name:"\uB9C8\uD3EC\uAD6C",district:"\uB9C8\uD3EC\uAD6C",center:[126.92464,37.5544],cover:"gallery"},seodaemun:{name:"\uC11C\uB300\uBB38\uAD6C",district:"\uC11C\uB300\uBB38\uAD6C",center:[126.93776,37.57181],cover:"gallery"},seocho:{name:"\uC11C\uCD08\uAD6C",district:"\uC11C\uCD08\uAD6C",center:[127.01729,37.4897],cover:"gallery"},seongdong:{name:"\uC131\uB3D9\uAD6C",district:"\uC131\uB3D9\uAD6C",center:[127.04409,37.55183],cover:"gallery"},seongbuk:{name:"\uC131\uBD81\uAD6C",district:"\uC131\uBD81\uAD6C",center:[127.03065,37.60106],cover:"gallery"},songpa:{name:"\uC1A1\uD30C\uAD6C",district:"\uC1A1\uD30C\uAD6C",center:[127.11798,37.5027],cover:"gallery"},yangcheon:{name:"\uC591\uCC9C\uAD6C",district:"\uC591\uCC9C\uAD6C",center:[126.87636,37.53935],cover:"gallery"},yeongdeungpo:{name:"\uC601\uB4F1\uD3EC\uAD6C",district:"\uC601\uB4F1\uD3EC\uAD6C",center:[126.90837,37.52135],cover:"gallery"},yongsan:{name:"\uC6A9\uC0B0\uAD6C",district:"\uC6A9\uC0B0\uAD6C",center:[126.98446,37.53663],cover:"gallery"},eunpyeong:{name:"\uC740\uD3C9\uAD6C",district:"\uC740\uD3C9\uAD6C",center:[126.92031,37.61685],cover:"gallery"},jongno:{name:"\uC885\uB85C\uAD6C",district:"\uC885\uB85C\uAD6C",center:[126.98753,37.57758],cover:"gallery"},jung:{name:"\uC911\uAD6C",district:"\uC911\uAD6C",center:[126.99081,37.56315],cover:"gallery"},jungnang:{name:"\uC911\uB791\uAD6C",district:"\uC911\uB791\uAD6C",center:[127.08737,37.59009],cover:"gallery"}};var ye=e=>String(e||"").normalize("NFKC").toLowerCase().replace(/[\s.,·()_-]/g,""),be=e=>/^osm-[nwr]\d{1,16}$/.test(e);function As(e){return be(e)?"https://www.openstreetmap.org/"+{n:"node",w:"way",r:"relation"}[e[4]]+"/"+e.slice(5):""}function Ss([e,t,a,s,o,i,r,l,c,p,d]){return{id:e,name:t,area:a,group:s,lat:o,lng:i,address:r,branch:l,neighborhood:c,categoryLabel:p,aliases:d,district:B[a].name,sourceLabel:"OpenStreetMap",sourceUrl:As(e)}}var he=e=>e.branch&&!ye(e.name).includes(ye(e.branch))?e.name+" "+e.branch:e.name,St={\uCE74\uD398:"cafe",\uCEE4\uD53C:"cafe",\uB9DB\uC9D1:"food",\uC74C\uC2DD\uC810:"food",\uC2DD\uB2F9:"food",\uC804\uC2DC:"exhibition",\uCCB4\uD5D8:"experience",\uACF5\uBC29:"experience",\uBC15\uBB3C\uAD00:"culture",\uC18C\uD488:"shop",\uC18C\uD488\uC0F5:"shop",\uBB38\uAD6C:"shop",\uD31D\uC5C5:"popup",\uC0B0\uCC45:"walk"},Ut={food:"\uB9DB\uC9D1",cafe:"\uCE74\uD398",exhibition:"\uC804\uC2DC",shop:"\uC18C\uD488\uC0F5",popup:"\uD31D\uC5C5",experience:"\uCCB4\uD5D8",walk:"\uC0B0\uCC45",culture:"\uBB38\uD654\uC2DC\uC124"};function st(e,t,a=new Date().toLocaleDateString("sv-SE",{timeZone:"Asia/Seoul"})){var o,i,r,l;if(!t||t==="all"||(o=e.facets)!=null&&o.includes(t))return!0;let s=[e.categoryLabel,...e.tags||[]].join(" ");return t==="popup"?((i=e.event)==null?void 0:i.kind)==="popup"&&e.event.start<=a&&a<=e.event.end||e.popupKind==="venue"||e.group==="popup":t==="exhibition"?((r=e.event)==null?void 0:r.kind)==="exhibition"&&e.event.start<=a&&a<=e.event.end||/전시|갤러리|미술관/.test(s):t==="experience"?e.group==="experience"||/체험|공방|워크숍|만들기/.test(s):e.group===t||((l=e.secondaryGroups)==null?void 0:l.includes(t))}function Mt(e,t="",a="",s="",o=32){var d,y;let i=String(t).trim().toLowerCase().split(/\s+/).filter(b=>b&&!["\uC11C\uC6B8","\uC11C\uC6B8\uC2DC","\uC11C\uC6B8\uD2B9\uBCC4\uC2DC"].includes(b)),r=i.map(ye),l=[],c=((d=B[a])==null?void 0:d.name)||a,p=new Date().toLocaleDateString("sv-SE",{timeZone:"Asia/Seoul"});for(let b of e){if(a&&b.district!==c&&b.area!==a&&!String(b.address||"").includes(c)||!st(b,s,p))continue;let m=ye(he(b)),x=b.aliases||[],C=ye(b.address),j=ye((b.neighborhood||"")+(b.district||"")),v=ye([b.categoryLabel,...b.tags||[]].join(" ")),I=0,M=!0;for(let P=0;P<i.length;P++){let g=r[P],A=0;if(m===g?A=90:m.startsWith(g)?A=65:m.includes(g)?A=52:x.some(L=>ye(L).includes(g))?A=42:j.includes(g)||C.includes(g)?A=20:(v.includes(g)||St[g]&&st(b,St[g],p)||(y=b.secondaryGroups)!=null&&y.includes(St[g]))&&(A=16),!A){M=!1;break}I+=A}M&&l.push({p:b,score:I+(be(b.id)?0:6)})}return Le(l.sort((b,m)=>m.score-b.score||b.p.name.localeCompare(m.p.name,"ko")).map(b=>b.p)).slice(0,o)}var at,ot=[];function ke(){return at||(at=fetch("./search/index.json").then(e=>{if(!e.ok)throw Error("\uC11C\uC6B8 \uC7A5\uC18C \uBAA9\uB85D\uC744 \uBD88\uB7EC\uC624\uC9C0 \uBABB\uD588\uC5B4\uC694.");return e.json()}).then(e=>(ot=e.map(Ss),ot)).catch(e=>{throw at=null,e})),at}function $(){return ot}function ga(e){return be(e)?ot.find(t=>t.id===e):void 0}var fa=[{id:"field-bukchon-books",title:"\uB3C5\uB9BD\uC6B4\uB3D9 \uC5ED\uC0AC\uB3C4, \uB178\uBCA8\uBB38\uD559\uC0C1\uC758 \uAC10\uB3D9\uB3C4! \uB73B\uAE4A\uC740 \uBD81\uCD0C \uCF54\uC2A4 \uC81C\uC548",area:"\uC885\uB85C \xB7 \uBD81\uCD0C",category:"\uC804\uC2DC\xB7\uBB38\uD654",cover:"bukchon",stops:["\uC548\uAD6D\uC5ED 1\uBC88 \uCD9C\uAD6C","\uAC10\uACE0\uB2F9\uAE38","\uC815\uB3C5\uB3C4\uC11C\uAD00","\uD654\uAC1C\uAE38 \uB3C5\uB9BD\uC6B4\uB3D9\uAC00\uC758 \uAE38"],author:"\uAE40\uC9C0\uC5F0",publication:"\uB0B4 \uC190\uC548\uC5D0 \uC11C\uC6B8 \xB7 \uC2DC\uBBFC\uAE30\uC790",date:"2026-11-12",url:"https://mediahub.seoul.go.kr/archives/2019982",description:"\uC548\uAD6D\uC5ED\uC5D0\uC11C \uACE8\uBAA9\uC744 \uB530\uB77C \uC815\uB3C5\uB3C4\uC11C\uAD00\uC758 \uB178\uBCA8\uBB38\uD559\uB77C\uC6B4\uC9C0\uB97C \uB4E4\uC5EC\uB2E4\uBCF4\uACE0, \uD654\uAC1C\uAE38\uC758 \uB3C5\uB9BD\uC6B4\uB3D9\uAC00 \uBCBD\uD654\uAE4C\uC9C0 \uC774\uC5B4 \uAC78\uC740 \uAE30\uB85D\uC774\uC5D0\uC694."},{id:"field-mangwon-bridge",title:"\uC120\uC720\uB3C4\uACF5\uC6D0\uC5D0\uC11C \uB9DD\uC6D0\uC2DC\uC7A5\uAE4C\uC9C0\u2026\uC11C\uC6B8\uC758 \uB9E4\uB825 \uB2F4\uC740 2km \uCF54\uC2A4!",area:"\uB9C8\uD3EC \xB7 \uB9DD\uC6D0",category:"\uB3D9\uB124 \uC0B0\uCC45",cover:"mangwon",stops:["\uC120\uC720\uB3C4\uACF5\uC6D0","\uC591\uD654\uB300\uAD50","\uB9DD\uC6D0\uD55C\uAC15\uACF5\uC6D0","\uB9DD\uC6D0\uC2DC\uC7A5"],author:"\uC774\uBD09\uB355",publication:"\uB0B4 \uC190\uC548\uC5D0 \uC11C\uC6B8 \xB7 \uC2DC\uBBFC\uAE30\uC790",date:"2026-06-02",url:"https://mediahub.seoul.go.kr/archives/2018289",description:"\uC120\uC720\uB3C4\uACF5\uC6D0\uC758 \uC61B \uC815\uC218\uC7A5 \uD48D\uACBD\uC5D0\uC11C \uCD9C\uBC1C\uD574 \uAC15\uC744 \uAC74\uB108\uACE0, \uB9DD\uC6D0\uC2DC\uC7A5 \uBA39\uAC70\uB9AC \uACE8\uBAA9\uAE4C\uC9C0 \uC0AC\uC9C4\uC73C\uB85C \uB0A8\uAE34 \uBD04 \uC0B0\uCC45\uC774\uC5D0\uC694."},{id:"field-seochon-alleys",title:"\uBD04 \uC0B0\uCC45 \uCF54\uC2A4 \uCD94\uCC9C! \uC608\uC220\uACFC \uC774\uC57C\uAE30\uAC00 \uC788\uB294 \uC11C\uCD0C \uACE8\uBAA9 \uC5EC\uD589",area:"\uC885\uB85C \xB7 \uC11C\uCD0C",category:"\uB3D9\uB124 \uC0B0\uCC45",cover:"books",stops:["\uC11C\uCD0C \uC138\uC885\uB9C8\uC744","\uD1B5\uC778\uC2DC\uC7A5","\uC0C1\uCD0C\uC7AC","\uC218\uC131\uB3D9\uACC4\uACE1","\uC774\uC0C1\uC758 \uC9D1"],author:"\uAE40\uC5F0\uD76C",publication:"\uB0B4 \uC190\uC548\uC5D0 \uC11C\uC6B8 \xB7 \uC2DC\uBBFC\uAE30\uC790",date:"2026-03-30",url:"https://mediahub.seoul.go.kr/archives/2017570",description:"\uBB38\uD654\uD574\uC124\uC0AC\uC640 \uD568\uAED8 \uD1B5\uC778\uC2DC\uC7A5\uC5D0\uC11C \uC778\uC655\uC0B0 \uC790\uB77D\uAE4C\uC9C0 \uC62C\uB77C\uAC04 \uB4A4, \uC608\uC220\uAC00\uB4E4\uC774 \uC0B4\uC558\uB358 \uACE8\uBAA9\uC73C\uB85C \uB0B4\uB824\uC628 \uD558\uB8E8\uC608\uC694."}];var R=(e,t,a,s,o)=>({name:e,minutes:t,cost:a,indoor:s,note:o}),xe=(e,t,a,s,o,i,r,l)=>({id:e,title:t,area:a,category:s,cover:o,summary:i,tip:r,stops:l,editorial:!0,parent:""}),xo=[xe("bukchon","\uBD81\uCD0C \uACE8\uBAA9\uC744 \uAC77\uB294 \uB290\uAE0B\uD55C \uC624\uD6C4","\uC885\uB85C \xB7 \uBD81\uCD0C","\uB3D9\uB124 \uC0B0\uCC45","bukchon","\uD55C\uC625 \uCC98\uB9C8 \uC544\uB798 \uACE8\uBAA9\uBD80\uD130 \uC791\uC740 \uC804\uC2DC\uAE4C\uC9C0, \uCC9C\uCC9C\uD788 \uAC78\uC73C\uBA70 \uC218\uC9D1\uD558\uB294 \uBD81\uCD0C\uC758 \uC7A5\uBA74\uB4E4.","\uB450 \uC2DC\uAC04\uB9CC \uC788\uB2E4\uBA74 \uC804\uC2DC\uC640 \uACE8\uBAA9 \uC0B0\uCC45\uC744 \uB0A8\uACA8\uBCF4\uC138\uC694. \uD55C\uC625 \uC8FC\uAC70\uC9C0\uB294 \uAD00\uB78C \uAC00\uB2A5 \uC2DC\uAC04\uACFC \uD604\uC7A5 \uC548\uB0B4\uB97C \uBA3C\uC800 \uD655\uC778\uD574 \uC8FC\uC138\uC694.",[R("\uC11C\uC6B8\uACF5\uC608\uBC15\uBB3C\uAD00",60,0,!0,"\uC11C\uB85C \uAC00\uC7A5 \uB9C8\uC74C\uC5D0 \uB4E0 \uACF5\uC608\uD488\uC744 \uD558\uB098\uC529 \uACE8\uB77C\uBCF4\uC138\uC694."),R("\uBD81\uCD0C\uBB38\uD654\uC13C\uD130",40,0,!1,"\uD55C\uC625\uC758 \uB9C8\uB2F9\uACFC \uCC98\uB9C8\uB97C \uC0B4\uD3B4\uBD10\uC694."),R("\uC815\uB3C5\uB3C4\uC11C\uAD00",35,0,!1,"\uBCA4\uCE58\uC5D0\uC11C \uC7A0\uC2DC \uC26C\uBA74\uC11C \uC624\uB298 \uCC0D\uC740 \uC0AC\uC9C4\uC744 \uACE8\uB77C\uC694."),R("\uC548\uAD6D\uC5ED \uCE74\uD398 \uAC70\uB9AC",45,18e3,!0,"\uB9C8\uC74C\uC5D0 \uB4DC\uB294 \uCC3B\uC9D1\uC744 \uACE8\uB77C \uB9C8\uBB34\uB9AC\uD574\uC694.")]),xe("yeonnam","\uC5F0\uB0A8\uC5D0\uC11C \uCEE4\uD53C \uD55C \uC794, \uC0B0\uCC45 \uD55C \uBC14\uD034","\uB9C8\uD3EC \xB7 \uC5F0\uB0A8","\uB9DB\uC9D1\xB7\uCE74\uD398","yeonnam","\uB098\uBB34 \uADF8\uB298\uC744 \uB530\uB77C \uAC77\uB2E4\uAC00 \uC791\uC740 \uCE74\uD398\uC5D0 \uBA38\uBB34\uB294 \uC5F0\uB0A8\uC758 \uBC18\uB098\uC808.","\uACBD\uC758\uC120\uC232\uAE38\uC774 \uBD90\uBE44\uBA74 \uC5F0\uB0A8\uB3D9 \uC548\uCABD \uACE8\uBAA9\uC744 \uBA3C\uC800 \uAC77\uACE0, \uB3CC\uC544\uC624\uB294 \uAE38\uC5D0 \uC9E7\uAC8C \uB4E4\uB7EC\uBCF4\uC138\uC694.",[R("\uACBD\uC758\uC120\uC232\uAE38 \uC5F0\uB0A8\uB3D9",45,0,!1,"\uACF5\uC6D0\uC5D0\uC11C \uC624\uB298 \uAC78\uC744 \uBC29\uD5A5\uC744 \uACE8\uB77C\uC694."),R("\uC5F0\uB0A8\uB3D9 \uCE74\uD398\uAC70\uB9AC",60,18e3,!0,"\uCC3D\uAC00\uC5D0 \uC549\uC544 \uC7A0\uAE50 \uC26C\uC5B4\uAC00\uC694."),R("\uB3D9\uC9C4\uC2DC\uC7A5",45,12e3,!0,"\uACE8\uBAA9\uC744 \uB458\uB7EC\uBCF4\uBA70 \uD568\uAED8 \uB098\uB20C \uAC04\uC2DD\uC744 \uACE8\uB77C\uC694.")]),xe("seongsu","\uC624\uB798\uB41C \uBCBD\uB3CC\uAE38\uC5D0\uC11C \uB9CC\uB09C \uC131\uC218","\uC131\uB3D9 \xB7 \uC131\uC218","\uC804\uC2DC\xB7\uBB38\uD654","seongsu","\uBD89\uC740 \uBCBD\uB3CC \uC0AC\uC774\uB97C \uAC77\uACE0 \uCDE8\uD5A5\uC774 \uB2F4\uAE34 \uBB3C\uAC74\uACFC \uC804\uC2DC\uB97C \uBC1C\uACAC\uD574\uC694.","\uD31D\uC5C5\uC740 \uD68C\uCC28\uB9C8\uB2E4 \uC6B4\uC601\uC77C\uC774 \uB2EC\uB77C\uC694. \uCD9C\uBC1C \uC804 \uAC00\uACE0 \uC2F6\uC740 \uACF5\uAC04\uC758 \uACF5\uC9C0\uB97C \uD655\uC778\uD574 \uBCF4\uC138\uC694.",[R("\uC131\uC218\uC5F0\uBC29",50,0,!0,"\uC624\uB798\uB41C \uAC74\uBB3C \uC548\uC758 \uC791\uC740 \uAC00\uAC8C\uB4E4\uC744 \uB458\uB7EC\uBD10\uC694."),R("\uC5F0\uBB34\uC7A5\uAE38",40,0,!1,"\uBD89\uC740 \uBCBD\uB3CC\uAE38\uC744 \uCC9C\uCC9C\uD788 \uAC78\uC5B4\uC694."),R("\uC131\uC218\uB3D9 \uCE74\uD398\uAC70\uB9AC",60,22e3,!0,"\uAC01\uC790\uC758 \uCDE8\uD5A5\uC744 \uB2EE\uC740 \uB514\uC800\uD2B8\uB97C \uACE8\uB77C\uC694.")]),xe("mangwon","\uB9DD\uC6D0\uC5D0\uC11C \uB178\uC744\uC744 \uAE30\uB2E4\uB9AC\uB294 \uC2DC\uAC04","\uB9C8\uD3EC \xB7 \uB9DD\uC6D0","\uB3D9\uB124 \uC0B0\uCC45","mangwon","\uC2DC\uC7A5\uC5D0\uC11C \uAC04\uC2DD\uC744 \uCC59\uACA8 \uD55C\uAC15\uC5D0 \uC549\uC544 \uB178\uC744\uC744 \uAE30\uB2E4\uB9AC\uB294 \uC0B0\uCC45 \uCF54\uC2A4.","\uB3D7\uC790\uB9AC\uAC00 \uC5C6\uC5B4\uB3C4 \uAC15\uBCC0 \uBCA4\uCE58\uC5D0\uC11C \uC7A0\uC2DC \uBA38\uBB3C \uC218 \uC788\uC5B4\uC694. \uD574 \uC9C0\uB294 \uC2DC\uAC01\uC5D0 \uB9DE\uCDB0 \uC2DC\uC7A5\uBD80\uD130 \uB4E4\uB7EC\uBCF4\uC138\uC694.",[R("\uB9DD\uC6D0\uC2DC\uC7A5",45,16e3,!0,"\uC2DC\uC7A5 \uC548\uC5D0\uC11C \uAC04\uC2DD\uC744 \uB098\uB220 \uACE8\uB77C\uC694."),R("\uB9DD\uB9AC\uB2E8\uAE38",35,8e3,!1,"\uC791\uC740 \uAC00\uAC8C\uB97C \uB458\uB7EC\uBCF4\uBA70 \uAC15\uBCC0\uC73C\uB85C \uD5A5\uD574\uC694."),R("\uB9DD\uC6D0\uD55C\uAC15\uACF5\uC6D0",70,0,!1,"\uAC15\uBCC0\uC5D0\uC11C \uC624\uB298 \uBCF8 \uC0C9\uC744 \uC0AC\uC9C4\uC73C\uB85C \uB0A8\uACA8\uC694.")]),xe("books","\uC11C\uCD0C\uC758 \uC624\uB798\uB41C \uC11C\uC810\uACFC \uC2DC\uC7A5 \uACE8\uBAA9","\uC885\uB85C \xB7 \uC11C\uCD0C","\uCDE8\uBBF8\xB7\uCCB4\uD5D8","books","\uB300\uC624\uC11C\uC810\uACFC \uD1B5\uC778\uC2DC\uC7A5\uC744 \uC9C0\uB098 \uACE8\uBAA9 \uD48D\uACBD\uC744 \uB458\uB7EC\uBCF4\uB294 \uC11C\uCD0C \uB098\uB4E4\uC774.","\uC624\uB798\uB41C \uC11C\uC810 \uAC74\uBB3C\uC744 \uBA3C\uC800 \uB458\uB7EC\uBCF4\uACE0 \uD1B5\uC778\uC2DC\uC7A5\uC5D0\uC11C\uB294 \uD568\uAED8 \uB098\uB20C \uBA39\uAC70\uB9AC\uB97C \uACE8\uB77C\uBCF4\uC138\uC694.",[R("\uB300\uC624\uC11C\uC810",35,12e3,!0,"\uC601\uC5C5 \uC548\uB0B4\uB97C \uD655\uC778\uD558\uACE0 \uC624\uB798\uB41C \uC11C\uC810\uC744 \uB9CC\uB098\uBD10\uC694."),R("\uD1B5\uC778\uC2DC\uC7A5",45,14e3,!0,"\uB458\uC774 \uB098\uB220 \uBA39\uC744 \uC810\uC2EC\uC744 \uACE8\uB77C\uC694."),R("\uC11C\uCD0C \uC138\uC885\uB9C8\uC744",40,0,!1,"\uC870\uC6A9\uD55C \uACE8\uBAA9\uC744 \uCC9C\uCC9C\uD788 \uAC78\uC5B4\uBD10\uC694.")]),xe("gallery","\uBE44 \uC624\uB294 \uB0A0, \uC804\uC2DC \uD55C \uD3B8\uACFC \uAE34 \uB300\uD654","\uC885\uB85C \xB7 \uC0BC\uCCAD","\uC804\uC2DC\xB7\uBB38\uD654","gallery","\uC804\uC2DC\uC7A5 \uC548\uC5D0\uC11C \uCDE8\uD5A5\uC744 \uB098\uB204\uACE0 \uB530\uB73B\uD55C \uCC28\uC640 \uD568\uAED8 \uC5EC\uC6B4\uC744 \uB0A8\uACA8\uC694.","\uD2B9\uBCC4\uC804\uC740 \uC608\uB9E4\uC640 \uC785\uC7A5\uB8CC\uAC00 \uB2E4\uB97C \uC218 \uC788\uC5B4\uC694. \uAC00\uAE30 \uC804\uC5D0 \uC6D0\uD558\uB294 \uC804\uC2DC\uC758 \uACF5\uC2DD \uC548\uB0B4\uB97C \uD655\uC778\uD558\uC138\uC694.",[R("\uAD6D\uB9BD\uD604\uB300\uBBF8\uC220\uAD00 \uC11C\uC6B8",80,12e3,!0,"\uC791\uD488 \uC55E\uC5D0 \uC7A0\uAE50 \uBA48\uCDB0 \uC11C\uB85C\uC758 \uAC10\uC0C1\uC744 \uB098\uB220\uC694."),R("\uC0BC\uCCAD\uB3D9 \uCE74\uD398\uAC70\uB9AC",55,18e3,!0,"\uC624\uB298 \uAC00\uC7A5 \uC624\uB798 \uBC14\uB77C\uBCF8 \uC791\uD488\uC744 \uC774\uC57C\uAE30\uD574\uC694.")]),xe("seongsu-art","\uC131\uC218\uC5D0\uC11C \uC804\uC2DC \uD55C \uD3B8, \uCEE4\uD53C \uD55C \uC794","\uC131\uB3D9 \xB7 \uC131\uC218","\uC804\uC2DC\xB7\uBB38\uD654","gallery","\uC11C\uC6B8\uC232\uC5ED \uADFC\uCC98 \uB514\uBBA4\uC9C0\uC5C4\uC5D0\uC11C \uC804\uC2DC\uB97C \uBCF4\uACE0 \uC131\uC218\uB3D9 \uCE74\uD398\uC5D0\uC11C \uC774\uC57C\uAE30\uD558\uB294 \uC624\uD6C4\uC608\uC694.","\uB514\uBBA4\uC9C0\uC5C4 \uACF5\uC2DD \uC77C\uC815\uC5D0\uC11C \uC804\uC2DC \uAE30\uAC04\uACFC \uC694\uAE08\uC744 \uD655\uC778\uD55C \uB4A4 \uCE74\uD398\uC5D0 \uAC08 \uC2DC\uAC04\uC744 \uB9DE\uCDB0\uBCF4\uC138\uC694.",[R("\uB514\uBBA4\uC9C0\uC5C4",80,-1,!0,"\uACF5\uC2DD \uC608\uB9E4 \uC77C\uC815\uC5D0\uC11C \uB514\uBBA4\uC9C0\uC5C4 \uC804\uC2DC\uB97C \uACE8\uB77C\uC694."),R("\uC131\uC218\uB3D9 \uCE74\uD398\uAC70\uB9AC",50,22e3,!0,"\uBC29\uAE08 \uBCF8 \uC804\uC2DC\uC5D0\uC11C \uAE30\uC5B5\uC5D0 \uB0A8\uB294 \uC7A5\uBA74\uC744 \uC774\uC57C\uAE30\uD574\uC694.")])],Ao=fa.map(e=>({id:e.id,title:e.title,area:e.area,category:e.category,cover:e.cover,editorial:!0,summary:e.description,tip:"",parent:"",stops:e.stops.map(t=>({name:t,minutes:0,cost:-1,indoor:/상촌재|이상의 집|도서관/.test(t),note:""}))}));var ba={indoors:["\uBE44 \uC624\uB294 \uB0A0 \uC2E4\uB0B4\uC5D0\uC11C \uC26C\uACE0 \uC2F6\uC5B4","\uCDA5\uACE0 \uBC14\uB78C \uB9CE\uC774 \uBD88 \uB54C \uB530\uB73B\uD55C \uC2E4\uB0B4","\uD587\uBE5B \uD53C\uD574\uC11C \uAC74\uBB3C \uC548\uC5D0\uC11C \uB180\uACE0 \uC2F6\uC5B4","\uC548 \uAC77\uACE0 \uC549\uC544\uC11C \uAE34 \uB300\uD654","\uBE44\uC640\uB3C4 \uC88B\uC740 \uC2E4\uB0B4 \uB370\uC774\uD2B8","\uB0A0\uC528 \uC0C1\uAD00\uC5C6\uC774 \uC2E4\uB0B4 \uC704\uC8FC"],walk:["\uD55C\uAC15 \uD53C\uD06C\uB2C9 \uC0B0\uCC45\uD558\uAE30","\uACE8\uBAA9\uAE38 \uCC9C\uCC9C\uD788 \uAC77\uACE0 \uC2F6\uC5B4","\uC57C\uC678 \uACF5\uC6D0\uC5D0\uC11C \uAC77\uAE30","\uB178\uC744 \uBCF4\uBA70 \uBC14\uB78C \uC42C\uAE30","\uD478\uB987\uD55C \uAE38 \uB530\uB77C \uC0AC\uC9C4 \uC0B0\uCC45","\uAC15\uBCC0\uC5D0\uC11C \uB3D7\uC790\uB9AC \uD3B4\uACE0 \uC57C\uC678 \uB098\uB4E4\uC774"],cafe:["\uB9DB\uC788\uB294 \uCEE4\uD53C \uB514\uC800\uD2B8 \uBA39\uACE0 \uC2F6\uC5B4","\uB2EC\uB2EC\uD55C \uCE74\uD398 \uD22C\uC5B4","\uC870\uC6A9\uD55C \uCC3B\uC9D1\uC5D0\uC11C \uD55C \uC794","\uBA39\uAC70\uB9AC \uC2DC\uC7A5 \uB9DB\uC9D1 \uBA39\uBC29","\uBE0C\uB7F0\uCE58 \uBE75 \uCF00\uC774\uD06C\uC640 \uCEE4\uD53C","\uC608\uC05C \uCE74\uD398\uC5D0\uC11C \uC218\uB2E4 \uB5A8\uAE30"],art:["\uC804\uC2DC \uBCF4\uACE0 \uBB38\uD654\uC0DD\uD65C","\uBBF8\uC220\uAD00\uC774\uB098 \uBC15\uBB3C\uAD00 \uAD00\uB78C","\uC791\uD488\uACFC \uB514\uC790\uC778 \uAC10\uC0C1","\uAC24\uB7EC\uB9AC\uC5D0\uC11C \uC608\uC220 \uC804\uC2DC\uD68C","\uACF5\uC608 \uC804\uC2DC \uBCF4\uB7EC \uAC00\uACE0 \uC2F6\uC5B4","\uADFC\uB300 \uAC74\uCD95\uACFC \uBB38\uD654\uACF5\uAC04"],hobby:["\uC791\uC740 \uB3C5\uB9BD\uC11C\uC810\uC5D0\uC11C \uCC45 \uAD6C\uACBD","\uCC45\uBC29 \uC18C\uD488\uC20D \uCDE8\uD5A5 \uD0D0\uC0C9","\uACF5\uBC29\uC5D0\uC11C \uCCB4\uD5D8\uD558\uACE0 \uC2F6\uC5B4","\uAC19\uC774 \uCDE8\uBBF8 \uB9CC\uB4E4\uAE30","\uCC45 \uACE8\uB77C\uC8FC\uAE30 \uB3C5\uC11C","\uD5A5\uC218 \uB9CC\uB4E4\uAE30 \uCCB4\uD5D8"]};function ka(e){let t=[];for(let a of e.toLowerCase().split(/[^가-힣a-z0-9]+/).filter(Boolean)){t.push(a);for(let s=0;s<a.length-1;s++)t.push(a.slice(s,s+2))}return t}var Pt=Object.keys(ba),It=Object.fromEntries(Pt.map(e=>[e,new Map])),jt=new Set,Ct={};for(let e of Pt){Ct[e]=0;for(let t of ka(ba[e].join(" ")))jt.add(t),It[e].set(t,(It[e].get(t)||0)+1),Ct[e]++}function va(e){let t=ka(e).filter(s=>jt.has(s));if(!t.length)return"";let a=Pt.map(s=>[s,t.reduce((o,i)=>o+Math.log(((It[s].get(i)||0)+1)/(Ct[s]+jt.size)),0)]).sort((s,o)=>o[1]-s[1]);return a[0][1]-a[1][1]>=.35?a[0][0]:""}function wa(e){let t={\uD55C:1,\uB450:2,\uC138:3,\uB124:4,\uB2E4\uC12F:5,\uC5EC\uC12F:6,\uC77C\uACF1:7,\uC5EC\uB35F:8,\uC544\uD649:9,\uC5F4:10},a=e.replace(/,/g,"").replace(/(한|두|세|네|다섯|여섯|일곱|여덟|아홉|열)\s*(?=시간)/g,(l,c)=>String(t[c])),s=a.match(/(\d+(?:\.\d+)?)\s*시간(?:\s*(\d+)\s*분)?/),o=a.match(/(\d+)\s*분/),i=a.match(/(\d+(?:\.\d+)?)\s*(만|천)\s*원?/),r=a.match(/(\d+)\s*원/);return{time:s?Number(s[1])*60+Number(s[2]||0):o?Number(o[1]):null,cost:i?Number(i[1])*(i[2]==="\uB9CC"?1e4:1e3):r?Number(r[1]):null}}var le={shop:"\uC18C\uD488\uC0F5",cafe:"\uCE74\uD398",popup:"\uD31D\uC5C5 \uACF5\uAC04",culture:"\uC804\uC2DC\xB7\uBB38\uD654",experience:"\uCCB4\uD5D8",walk:"\uC0B0\uCC45",food:"\uB9DB\uC9D1",other:"\uAE30\uD0C0"},G={...B,seongsu:{name:"\uC131\uC218",district:"\uC131\uB3D9\uAD6C",center:[127.0538,37.5448],cover:"seongsu"},hongdae:{name:"\uD64D\uB300\xB7\uC5F0\uB0A8",district:"\uB9C8\uD3EC\uAD6C",center:[126.9248,37.5556],cover:"yeonnam"},anguk:{name:"\uC548\uAD6D\xB7\uBD81\uCD0C",district:"\uC885\uB85C\uAD6C",center:[126.9843,37.578],cover:"bukchon"}},ya={popup:/팝업|팝업스토어|한정 행사|popup/i,shop:/문구|소품|편집숍|편집샵|쇼핑|선물|스티커|서점|책방/,cafe:/커피|카페|디저트|케이크|차 한잔|브런치/,experience:/체험|공방|워크숍|만들기/,culture:/전시|공예|미술|문화|박물관/,walk:/산책|공원|걷|걷기|야외|숲길/,food:/식사|밥집|저녁밥|점심밥|맛집/},xa=e=>String(e||"").normalize("NFKC").toLowerCase().replace(/[^a-z0-9가-힣]/g,"");function rt(e){return/성수|서울숲|뚝섬/.test(e)?"seongsu":/홍대|연남|서교|홍익/.test(e)?"hongdae":/안국|북촌|삼청|인사동/.test(e)?"anguk":""}function Us(e){let t=String(e||"").match(/https?:\/\/[^\s<>"'\u3000]+/gi)||[];for(let a of t)try{let s=new URL(a.replace(/[.,)\]】]+$/g,""));if(s.protocol!=="https:"||s.username||s.password||s.port||!/^(www\.|m\.)?instagram\.com$/i.test(s.hostname))continue;let o=s.pathname.match(/^\/(p|reel|reels|tv|share\/(?:p|reel|r))\/([A-Za-z0-9_-]{2,85})\/?$/);if(o)return"https://www.instagram.com/"+o[1]+"/"+o[2]+"/"}catch(s){}return""}function ce(e){let t=Us(e);if(t)return t;for(let a of String(e).match(/https?:\/\/[^\s<>"']+/gi)||[])try{let s=new URL(a);if(s.protocol!=="https:"||s.username||s.password||s.port||!/^(map\.naver\.com|naver\.me|place\.map\.kakao\.com|map\.kakao\.com|kko\.to)$/.test(s.hostname)||s.pathname.length<2&&s.hostname!=="map.kakao.com")continue;let o=new URLSearchParams;for(let i of["itemId","q","map_type"])s.searchParams.has(i)&&o.set(i,s.searchParams.get(i).slice(0,130));return s.origin+s.pathname+(o.toString()?"?"+o:"")}catch(s){}return""}var Oa=e=>{let t=[e.name,...e.aliases||[]],a=e.name.replace(/(?:\s+(?:서교본점|성수점|안국점|연남점|본점|서울|성수|안국|연남|북촌))$/,"");return a.length>=2&&t.push(a),e.instagram&&t.push(String(e.instagram).replace(/^https?:\/\/(www\.)?instagram\.com\//i,"").replace(/\/.*$/,"")),[...new Set(t.map(xa).filter(s=>s.length>=2))]};function Aa(e,t){let a=xa(String(e).replace(/https?:\/\/\S+/gi," "));return a.length<2?[]:t.map(s=>{let o=Oa(s).filter(c=>a.includes(c)||c.includes(a)&&a.length>=2);if(o.length)return{p:s,score:10+Math.max(...o.map(c=>Math.min(c.length,a.length)))+(rt(e)===s.area?2:0)};let i=c=>new Set([...c].slice(1).map((p,d)=>c.slice(d,d+2))),r=i(a),l=0;for(let c of Oa(s)){let p=i(c),d=[...p].filter(y=>r.has(y)).length;d>=2&&(l=Math.max(l,d/p.size*.68+d/Math.max(r.size,1)*.32))}return{p:s,score:l>=.65?l:0}}).filter(s=>s.score>0).sort((s,o)=>o.score-s.score).slice(0,5).map(s=>s.p)}var Q=(e,t)=>{let a=Math.PI/180,s=(t.lat-e.lat)*a,o=(t.lng-e.lng)*a,i=Math.sin(s/2)**2+Math.cos(e.lat*a)*Math.cos(t.lat*a)*Math.sin(o/2)**2;return 12742e3*Math.asin(Math.min(1,Math.sqrt(i)))},Ke=e=>e.slice(1).reduce((t,a,s)=>t+Q(e[s],a),0),Vt=e=>e>=1e3?(e/1e3).toFixed(1)+" km":Math.max(0,Math.round(e/10)*10)+" m",La={hobby:"shop",cafe:"cafe",art:"culture",walk:"walk"};function Et(e,t=new Date().toISOString().slice(0,10)){var i;let a={walk:[35,0],shop:[35,0],cafe:[45,18e3],culture:[55,12e3],food:[55,32e3],popup:[40,null],experience:[60,null],other:[40,null]},[s,o]=a[e.group]||a.other;return{minutes:s,cost:((i=e.event)==null?void 0:i.admission)==="\uBB34\uB8CC"&&e.event.start<=t&&t<=e.event.end||e.id==="seoul-museum-of-craft-art"?0:o}}function Dt(e,t){var o;if(e.area===t)return!0;let a=G[t];return!a||(e.district||((o=G[e.area])==null?void 0:o.district))!==a.district?!1:!!B[t]||Q(e,{lng:a.center[0],lat:a.center[1]})<2100}function Sa(e,t,a,s,o,i=3,r={}){var na,la;let l=wa(o),c={time:(na=r.time)!=null?na:l.time,cost:(la=r.cost)!=null?la:l.cost},p=r.date||"",d=Object.keys(ya).filter(w=>ya[w].test(o)),y=va(o),b=d.length?d:La[y]?[La[y]]:[],m=/실내|비 오는|비가|우천|추운/.test(o)||y==="indoors",x=w=>new Set((w||[]).map(K)),C=x(r.skip),j=Le(e.filter(w=>{var ne;return Dt(w,t)&&!C.has(K(w.id))&&(!m||w.group!=="walk"||K(w.id)===K(a))&&(!p||!((ne=w.closedWeekdays)!=null&&ne.includes(new Date(p+"T12:00:00+09:00").getUTCDay())))})).map(w=>{var Ne;return((Ne=w.event)==null?void 0:Ne.kind)==="popup"&&(!p||w.event.start<=p&&p<=w.event.end)&&b.includes("popup")?{...w,group:"popup"}:w}),v=x(r.common),I=x(r.mine),M=x(r.partner),P=x(r.visited),g=x(s),A=w=>g.has(K(w.id)),L=w=>(b.includes(w.group)?6:0)+(A(w)?3:0)+(v.has(K(w.id))?24:0)+(I.has(K(w.id))||M.has(K(w.id))?3:0)-(P.has(K(w.id))&&!v.has(K(w.id))?4:0),V=a?j.find(w=>K(w.id)===K(a)):null;if(a&&!V)return{list:[],reason:"\uC120\uD0DD\uD55C \uB0A0\uC774\uB098 \uB3D9\uB124\uC5D0 \uC774 \uCD9C\uBC1C\uC9C0\uB97C \uCD94\uCC9C\uD560 \uC218 \uC5C6\uC5B4\uC694."};let ee=V?[V]:[...j].sort((w,ne)=>L(ne)-L(w)).slice(0,14),D=[],oe=-1/0;for(let w of ee){let ne=j.filter(J=>J.id!==w.id&&Q(w,J)<=2400).sort((J,Be)=>L(Be)-L(J)||Q(w,J)-Q(w,Be)).slice(0,10),Ne=(J,Be,Lt,ca,da,ua)=>{if(c.time!=null&&ca+Math.ceil(Lt*1.25/65)>c.time||c.cost!=null&&(ua||da>c.cost))return;let pa=new Set(J.map(Z=>Z.group)),ks=b.filter(Z=>pa.has(Z)).length,ha=J.length*25+ks*16+J.reduce((Z,Te)=>Z+L(Te),0)+(J.some(Z=>I.has(K(Z.id)))&&J.some(Z=>M.has(K(Z.id)))?6:0)+pa.size*2.5-Lt/360+(A(w)?1:0);if(ha>oe&&(oe=ha,D=J),!(J.length>=i))for(let Z of Be){let Te=Et(Z,p||void 0);Ne([...J,Z],Be.filter(vs=>vs!==Z),Lt+Q(J.at(-1),Z),ca+Te.minutes,da+(Te.cost||0),ua||Te.cost==null)}},Ot=Et(w,p||void 0);Ne([w],ne,0,Ot.minutes,Ot.cost||0,Ot.cost==null)}let W=new Set(D.map(w=>w.group)),te=b.filter(w=>W.has(w)).map(w=>le[w]),re=D.find(w=>v.has(K(w.id))),ie=D.map(w=>Et(w,p||void 0)),tt=ie.reduce((w,ne)=>w+ne.minutes,0),bs=ie.some(w=>w.cost==null)?null:ie.reduce((w,ne)=>w+ne.cost,0);return{list:D,explanation:re?"\uB458 \uB2E4 \uAC00\uACE0 \uC2F6\uC5B4 \uD55C "+re.name+" \uC8FC\uBCC0\uC5D0\uC11C \uCF54\uC2A4\uB97C \uACE8\uB790\uC5B4\uC694.":D.some(w=>I.has(K(w.id)))&&D.some(w=>M.has(K(w.id)))?"\uAC01\uC790\uAC00 \uD568\uAED8 \uB2F4\uC740 \uC7A5\uC18C\uB97C \uD55C \uCF54\uC2A4\uC5D0 \uB2F4\uC558\uC5B4\uC694.":"",minutes:tt+Math.ceil(Ke(D)*1.25/65),stayMinutes:tt,walkMinutes:Math.ceil(Ke(D)*1.25/65),cost:bs,reason:D.length?[te.length?te.join("\xB7")+" \uCDE8\uD5A5":"\uC120\uD0DD\uD55C \uB3D9\uB124",m?"\uC2E4\uB0B4 \uC6B0\uC120":"",D.some(A)?"\uC800\uC7A5\uD55C \uC7A5\uC18C \uBC18\uC601":"",D.some(w=>v.has(K(w.id)))?"\uB458 \uB2E4 \uD558\uD2B8\uD55C \uC7A5\uC18C":"","\uC9E7\uC740 \uC9C1\uC120 \uB3D9\uC120"].filter(Boolean).join(" \xB7 "):"\uC870\uAC74\uC5D0 \uB9DE\uB294 \uC7A5\uC18C\uAC00 \uC5C6\uC5B4\uC694. \uC2DC\uAC04\xB7\uC608\uC0B0 \uB610\uB294 \uCD9C\uBC1C\uC9C0\uB97C \uC870\uC815\uD574 \uC8FC\uC138\uC694.",unmatched:b.filter(w=>!W.has(w)).map(w=>le[w])}}function Nt(e){return e.custom?{id:e.id,name:e.name.slice(0,45),area:e.area,group:e.group,lat:+e.lat.toFixed(5),lng:+e.lng.toFixed(5)}:e.id}function it(e,t){if(!e.startsWith("#course=")||e.length>11e3)return null;try{let a=JSON.parse(decodeURIComponent(e.slice(8)));if(!Array.isArray(a.stops)||!a.stops.length||a.stops.length>10)return null;let s=[];for(let o of a.stops){let i=typeof o=="string"?t.find(r=>r.id===o):null;if(!i&&o&&typeof o=="object"&&/^pin-[a-z0-9-]{5,72}$/i.test(o.id)&&typeof o.name=="string"&&o.name.trim()&&Object.hasOwn(G,o.area)&&Object.hasOwn(le,o.group)&&Number.isFinite(o.lat)&&Number.isFinite(o.lng)&&Q({lat:G[o.area].center[1],lng:G[o.area].center[0]},o)<(B[o.area]?12e3:7e3)&&(i={id:o.id,name:o.name.trim().slice(0,45),group:o.group,area:o.area,lat:o.lat,lng:o.lng,custom:!0}),!i)return null;s.some(r=>r.id===i.id)||s.push(i)}return{title:String(a.title||"\uB458\uC774 \uAC08 \uCF54\uC2A4").slice(0,72),stops:s,publicNote:a.origin==="visit"&&typeof a.note=="string"?a.note.slice(0,240):"",origin:a.origin==="visit"?"visit":"plan"}}catch(a){return null}}var Ua=[{url:"https://www.instagram.com/reel/DVxIlHRiZeH/",placeId:"seoul-park-467517a65e56",venue:"\uBB38\uD654\uBE44\uCD95\uAE30\uC9C0",sourceUrl:"https://parks.seoul.go.kr/story/news/detailView.do?bIdx=3698&key=2604070028",sourceLabel:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC815\uC6D0\uB3C4\uC2DC \uC11C\uC6B8",verifiedAt:"2026-11-20",note:"\uC11C\uC6B8\uC2DC \uACF5\uC6D0 \uACF5\uC9C0\uAC00 \uD2B9\uBCC4\uC804 \uC7A5\uC18C\uB97C \uBB38\uD654\uBE44\uCD95\uAE30\uC9C0 T4\xB7T5\uB85C \uBA85\uC2DC\uD558\uACE0 \uC774 \uB9B4\uC2A4\uB97C \uC9C1\uC811 \uC5F0\uACB0\uD55C\uB2E4. \uC9C0\uB09C \uC804\uC2DC\uC758 \uAC1C\uCD5C \uC7A5\uC18C\uB9CC \uD655\uC778."},{url:"https://www.instagram.com/p/C5YDhc6rIoH/",placeId:"osm-w299797614",venue:"KT&G \uC0C1\uC0C1\uB9C8\uB2F9 \uD64D\uB300 (\uC2DC\uB124\uB9C8)",sourceUrl:"https://www.sangsangmadang.com/promotion/detail/698",sourceLabel:"KT&G \uC0C1\uC0C1\uB9C8\uB2F9",verifiedAt:"2026-11-20",note:"\uD64D\uB300 \uC2DC\uB124\uB9C8\uC758 \uBC30\uC6B0\uC804 \uC548\uB0B4\uAC00 \uC774 \uAC8C\uC2DC\uBB3C\uC744 \uC9C1\uC811 \uC5F0\uACB0\uD55C\uB2E4. \uC9C0\uBC88 \uC9C0\uC810 \uD63C\uB3D9\uC744 \uD53C\uD558\uAE30 \uC704\uD574 \uB9C8\uD3EC\uAD6C \uC5B4\uC6B8\uB9C8\uB2F9\uB85C 65\uC758 \uC0C1\uC0C1\uB9C8\uB2F9 \uAC74\uBB3C\uC5D0 \uC5F0\uACB0\uD55C\uB2E4. \uC9C0\uB09C \uC0C1\uC601\uC758 \uAC1C\uCD5C \uC7A5\uC18C\uB9CC \uD655\uC778."}];var Re=e=>String(e||"").normalize("NFKC").toLowerCase().replace(/[^a-z0-9가-힣]/g,""),Bt=new WeakMap,Is=new Set(["\uC2A4\uD0C0\uBC85\uC2A4","\uD22C\uC378\uD50C\uB808\uC774\uC2A4","\uB370\uC774\uD2B8","\uB9DB\uC9D1\uCD94\uCC9C","\uCE74\uD398\uCD94\uCC9C","\uCE74\uD398","\uC74C\uC2DD\uC810","\uC18C\uD488\uC0F5"]);function js(e){if(Bt.has(e))return Bt.get(e);let t=new Map;for(let a of e)for(let s of new Set([a.name,...a.aliases||[]].map(Re))){if(s.length<2||s.length>54)continue;let o=t.get(s)||[];o.push(a),t.set(s,o)}return Bt.set(e,t),t}var Ma=e=>ce(e).replace("/reels/","/reel/");function Ia(e,t,a,s,o){let i=Ma(e);if(i){let v=a.find(g=>g.place&&Ma(g.url)===i),I=Ua.find(g=>g.url===i),M=v&&s(v.place);if(M)return{choices:[M],selected:M,reason:"\uC804\uC5D0 \uC774 \uB9C1\uD06C\uC640 \uD568\uAED8 \uB2F4\uC740 \uC7A5\uC18C\uC608\uC694."};let P=I&&s(I.placeId);if(P)return{choices:[P],selected:P,reason:"\uC6B4\uC601\uCC98\uAC00 \uC774 \uAC8C\uC2DC\uBB3C\uC5D0 \uC548\uB0B4\uD55C \uC7A5\uC18C\uC608\uC694.",source:I.sourceUrl}}let r=Re(t).slice(0,500);if(!r)return{choices:[]};let l=new Set(String(t).toLowerCase().split(/[^가-힣a-z0-9]+/i).map(Re)),c=new Map;for(let v of o){let I=js(v);for(let M=0;M<r.length;M++)for(let P=2;P<=Math.min(54,r.length-M);P++){let g=r.slice(M,M+P);if(Is.has(g)||P<=3&&!l.has(g))continue;let A=I.get(g);if(A)for(let L of A){let V=[L.address,L.branch,L.neighborhood,L.district].filter(D=>Re(D).length>=2&&r.includes(Re(D))).length,ee=c.get(L.id);(!ee||g.length>ee.length)&&c.set(L.id,{p:L,name:g,length:P,relevance:V})}}}let p=[...c.values()],d=[...new Set(p.map(v=>v.name))],y=p.filter(v=>!d.some(I=>I!==v.name&&I.includes(v.name)));y.sort((v,I)=>I.relevance-v.relevance||I.length-v.length);let b=Le(y.map(v=>v.p)),m=y[0],x=m&&y.every(v=>v.name===m.name),C=m&&Le(y.filter(v=>v.relevance===m.relevance).map(v=>v.p)),j=b.length===1||x&&m.relevance>0&&C.length===1?b[0]:null;return{choices:b.slice(0,5),selected:j,reason:"\uACF5\uC720\uD55C \uAE00\uC5D0\uC11C \uCC3E\uC740 \uC7A5\uC18C\uC608\uC694."}}var ja=[{id:"seoul-park-a5f98e6194f6",name:"\uAD81\uC0B0\uADFC\uB9B0\uACF5\uC6D0",area:"gangseo",district:"\uAC15\uC11C\uAD6C",group:"walk",facets:["walk"],secondaryGroups:[],categoryLabel:"\uACF5\uC6D0\xB7\uC0B0\uCC45",tags:["\uC0B0\uCC45","\uACF5\uC6D0"],aliases:[],address:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uAC15\uC11C\uAD6C \uAC00\uC591\uB3D9 \uC0B04-7",lat:37.5735645,lng:126.838952,sourceLabel:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",sourceUrl:"https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",asOf:"2026-09-23",providerKey:"OA-394",officialUrl:"https://parks.seoul.go.kr/park/detailView.do?pIdx=54&tabTarget=1&key=2604070019",sources:[{providerId:"seoul-park-a5f98e6194f6",dataset:"OA-394",label:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",url:"https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",asOf:"2026-09-23"}]},{id:"seoul-park-195d17eb803a",name:"\uAE38\uB3D9\uC0DD\uD0DC\uACF5\uC6D0",area:"gangdong",district:"\uAC15\uB3D9\uAD6C",group:"walk",facets:["walk"],secondaryGroups:[],categoryLabel:"\uACF5\uC6D0\xB7\uC0B0\uCC45",tags:["\uC0B0\uCC45","\uACF5\uC6D0"],aliases:[],address:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uAC15\uB3D9\uAD6C \uCC9C\uD638\uB300\uB85C 1291(\uAE38\uB3D9\uC0DD\uD0DC\uACF5\uC6D0)",lat:37.5403935,lng:127.1547791,sourceLabel:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",sourceUrl:"https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",asOf:"2026-09-23",providerKey:"OA-394",officialUrl:"https://parks.seoul.go.kr/content.do?key=2604300010",sources:[{providerId:"seoul-park-195d17eb803a",dataset:"OA-394",label:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",url:"https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",asOf:"2026-09-23"}]},{id:"seoul-park-2894711befd8",name:"\uB099\uC0B0\uADFC\uB9B0\uACF5\uC6D0",area:"jongno",district:"\uC885\uB85C\uAD6C",group:"walk",facets:["walk"],secondaryGroups:[],categoryLabel:"\uACF5\uC6D0\xB7\uC0B0\uCC45",tags:["\uC0B0\uCC45","\uACF5\uC6D0"],aliases:["\uB099\uC0B0\uACF5\uC6D0"],address:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC885\uB85C\uAD6C \uB099\uC0B0\uAE38 41 (\uC6B0) 03085",lat:37.580477,lng:127.007587,sourceLabel:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",sourceUrl:"https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",asOf:"2026-09-23",providerKey:"OA-394",officialUrl:"https://parks.seoul.go.kr/content.do?key=2604300011",sources:[{providerId:"seoul-park-2894711befd8",dataset:"OA-394",label:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",url:"https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",asOf:"2026-09-23"}]},{id:"seoul-park-81a2d8fe38e2",name:"\uB3C5\uB9BD\uADFC\uB9B0\uACF5\uC6D0",area:"seodaemun",district:"\uC11C\uB300\uBB38\uAD6C",group:"walk",facets:["walk"],secondaryGroups:[],categoryLabel:"\uACF5\uC6D0\xB7\uC0B0\uCC45",tags:["\uC0B0\uCC45","\uACF5\uC6D0"],aliases:[],address:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC11C\uB300\uBB38\uAD6C \uD1B5\uC77C\uB85C251(\uB3C5\uB9BD\uACF5\uC6D0)",lat:37.5738289,lng:126.956771,sourceLabel:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",sourceUrl:"https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",asOf:"2026-09-23",providerKey:"OA-394",officialUrl:"https://parks.seoul.go.kr/park/detailView.do?pIdx=30&tabTarget=1&key=2604070019",sources:[{providerId:"seoul-park-81a2d8fe38e2",dataset:"OA-394",label:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",url:"https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",asOf:"2026-09-23"}]},{id:"seoul-park-80ecbf763810",name:"\uB9E4\uD5CC\uC2DC\uBBFC\uC758\uC232",area:"seocho",district:"\uC11C\uCD08\uAD6C",group:"walk",facets:["walk"],secondaryGroups:[],categoryLabel:"\uACF5\uC6D0\xB7\uC0B0\uCC45",tags:["\uC0B0\uCC45","\uACF5\uC6D0"],aliases:["\uC591\uC7AC\uC2DC\uBBFC\uC758\uC232"],address:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC11C\uCD08\uAD6C \uB9E4\uD5CC\uB85C 99 (\uC591\uC7AC\uB3D9)",lat:37.471225,lng:127.035042,sourceLabel:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",sourceUrl:"https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",asOf:"2026-09-23",providerKey:"OA-394",officialUrl:"https://parks.seoul.go.kr/content.do?key=2604300013",sources:[{providerId:"seoul-park-80ecbf763810",dataset:"OA-394",label:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",url:"https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",asOf:"2026-09-23"}]},{id:"seoul-park-467517a65e56",name:"\uBB38\uD654\uBE44\uCD95\uAE30\uC9C0",area:"mapo",district:"\uB9C8\uD3EC\uAD6C",group:"culture",facets:["culture","walk","exhibition"],secondaryGroups:["walk","exhibition"],categoryLabel:"\uACF5\uC6D0\xB7\uBB38\uD654\uACF5\uAC04",tags:["\uACF5\uC6D0","\uBB38\uD654\uC2DC\uC124","\uC804\uC2DC","\uC0B0\uCC45"],aliases:[],address:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uB9C8\uD3EC\uAD6C \uC99D\uC0B0\uB85C 87",lat:37.5717185,lng:126.8932455,sourceLabel:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",sourceUrl:"https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",asOf:"2026-09-23",providerKey:"OA-394",officialUrl:"https://parks.seoul.go.kr/content.do?key=2604300014",sources:[{providerId:"seoul-park-467517a65e56",dataset:"OA-394",label:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",url:"https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",asOf:"2026-09-23"},{providerId:"seoul-culture-467517a65e56",dataset:"OA-15487",label:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",url:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19"}]},{id:"seoul-park-d1e7a9189009",name:"\uBCF4\uB77C\uB9E4\uACF5\uC6D0",area:"dongjak",district:"\uB3D9\uC791\uAD6C",group:"walk",facets:["walk"],secondaryGroups:[],categoryLabel:"\uACF5\uC6D0\xB7\uC0B0\uCC45",tags:["\uC0B0\uCC45","\uACF5\uC6D0"],aliases:[],address:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uB3D9\uC791\uAD6C \uC5EC\uC758\uB300\uBC29\uB85C20\uAE38 33(\uBCF4\uB77C\uB9E4\uACF5\uC6D0)",lat:37.492333,lng:126.918289,sourceLabel:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",sourceUrl:"https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",asOf:"2026-09-23",providerKey:"OA-394",officialUrl:"https://parks.seoul.go.kr/content.do?key=2604300015",sources:[{providerId:"seoul-park-d1e7a9189009",dataset:"OA-394",label:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",url:"https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",asOf:"2026-09-23"}]},{id:"seoul-park-a0cb5f9050f7",name:"\uBD81\uC11C\uC6B8\uAFC8\uC758\uC232",area:"gangbuk",district:"\uAC15\uBD81\uAD6C",group:"walk",facets:["walk"],secondaryGroups:[],categoryLabel:"\uACF5\uC6D0\xB7\uC0B0\uCC45",tags:["\uC0B0\uCC45","\uACF5\uC6D0"],aliases:["\uBD81\uC11C\uC6B8 \uAFC8\uC758 \uC232"],address:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uAC15\uBD81\uAD6C \uC6D4\uACC4\uB85C 173",lat:37.6233355,lng:127.0407344,sourceLabel:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",sourceUrl:"https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",asOf:"2026-09-23",providerKey:"OA-394",officialUrl:"https://parks.seoul.go.kr/content.do?key=2604300016",sources:[{providerId:"seoul-park-a0cb5f9050f7",dataset:"OA-394",label:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",url:"https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",asOf:"2026-09-23"}]},{id:"seoul-park-c8f67ddf47f3",name:"\uC11C\uC11C\uC6B8\uD638\uC218\uACF5\uC6D0",area:"yangcheon",district:"\uC591\uCC9C\uAD6C",group:"walk",facets:["walk"],secondaryGroups:[],categoryLabel:"\uACF5\uC6D0\xB7\uC0B0\uCC45",tags:["\uC0B0\uCC45","\uACF5\uC6D0"],aliases:[],address:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC591\uCC9C\uAD6C \uB0A8\uBD80\uC21C\uD658\uB85C64\uAE38 20 (\uC2E0\uC6D4\uB3D9)",lat:37.5278392,lng:126.8304789,sourceLabel:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",sourceUrl:"https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",asOf:"2026-09-23",providerKey:"OA-394",officialUrl:"https://parks.seoul.go.kr/content.do?key=2604300017",sources:[{providerId:"seoul-park-c8f67ddf47f3",dataset:"OA-394",label:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",url:"https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",asOf:"2026-09-23"}]},{id:"seoul-park-5e402eac1739",name:"\uC11C\uC6B8\uC2DD\uBB3C\uC6D0",area:"gangseo",district:"\uAC15\uC11C\uAD6C",group:"walk",facets:["walk"],secondaryGroups:[],categoryLabel:"\uC2DD\uBB3C\uC6D0\xB7\uC0B0\uCC45",tags:["\uC0B0\uCC45","\uACF5\uC6D0","\uC2DD\uBB3C\uC6D0","\uC628\uC2E4"],aliases:[],address:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uAC15\uC11C\uAD6C \uB9C8\uACE1\uB3D9\uB85C 161 \uC11C\uC6B8\uC2DD\uBB3C\uC6D0",lat:37.569781,lng:126.83483,sourceLabel:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",sourceUrl:"https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",asOf:"2026-09-23",providerKey:"OA-394",officialUrl:"https://botanicpark.seoul.go.kr/front/main.do",visitorInfoUrl:"https://mediahub.seoul.go.kr/archives/2019755",photoFile:"gangseo-botanic-skywalk.webp",photoAlt:"\uC11C\uC6B8\uC2DD\uBB3C\uC6D0 \uC628\uC2E4 \uC2A4\uCE74\uC774\uC6CC\uD06C",admissionNote:"\uC628\uC2E4\xB7\uC8FC\uC81C\uC815\uC6D0\uC740 \uC6D4\uC694\uC77C\uC5D0 \uC26C\uC5B4\uC694. \uC5F4\uB9B0\uC232\uACFC \uD638\uC218\uC6D0\uC740 \uB530\uB85C \uC774\uC6A9\uD560 \uC218 \uC788\uC5B4\uC694.",checkedOn:"2026-11-19",sources:[{providerId:"seoul-park-5e402eac1739",dataset:"OA-394",label:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",url:"https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",asOf:"2026-09-23"}]},{id:"seoul-park-ba50d9d2586d",name:"\uC11C\uC6B8\uCC3D\uD3EC\uC6D0",area:"dobong",district:"\uB3C4\uBD09\uAD6C",group:"walk",facets:["walk"],secondaryGroups:[],categoryLabel:"\uC2DD\uBB3C\uC6D0\xB7\uC0B0\uCC45",tags:["\uC0B0\uCC45","\uACF5\uC6D0"],aliases:[],address:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uB3C4\uBD09\uAD6C \uB9C8\uB4E4\uB85C 916(\uC11C\uC6B8\uCC3D\uD3EC\uC6D0)",lat:37.689585,lng:127.047938,sourceLabel:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",sourceUrl:"https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",asOf:"2026-09-23",providerKey:"OA-394",officialUrl:"https://parks.seoul.go.kr/content.do?key=2604300018",sources:[{providerId:"seoul-park-ba50d9d2586d",dataset:"OA-394",label:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",url:"https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",asOf:"2026-09-23"}]},{id:"seoul-park-cacb216cf4dc",name:"\uC120\uC720\uB3C4\uADFC\uB9B0\uACF5\uC6D0",area:"yeongdeungpo",district:"\uC601\uB4F1\uD3EC\uAD6C",group:"walk",facets:["walk"],secondaryGroups:[],categoryLabel:"\uACF5\uC6D0\xB7\uC0B0\uCC45",tags:["\uC0B0\uCC45","\uACF5\uC6D0"],aliases:["\uC120\uC720\uB3C4\uACF5\uC6D0"],address:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC601\uB4F1\uD3EC\uAD6C \uC120\uC720\uB85C 343 (\uB2F9\uC0B0\uB3D9 1) \uC120\uC720\uB3C4\uACF5\uC6D0\uAD00\uB9AC\uC0AC\uBB34\uC18C",lat:37.543418,lng:126.90014,sourceLabel:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",sourceUrl:"https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",asOf:"2026-09-23",providerKey:"OA-394",officialUrl:"https://parks.seoul.go.kr/content.do?key=2604300018",sources:[{providerId:"seoul-park-cacb216cf4dc",dataset:"OA-394",label:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",url:"https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",asOf:"2026-09-23"}]},{id:"seoul-park-ca1ee65b250e",name:"\uC5B4\uB9B0\uC774\uB300\uACF5\uC6D0",area:"gwangjin",district:"\uAD11\uC9C4\uAD6C",group:"walk",facets:["walk"],secondaryGroups:[],categoryLabel:"\uACF5\uC6D0\xB7\uC0B0\uCC45",tags:["\uC0B0\uCC45","\uACF5\uC6D0"],aliases:["\uC11C\uC6B8\uC5B4\uB9B0\uC774\uB300\uACF5\uC6D0"],address:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uAD11\uC9C4\uAD6C \uB2A5\uB3D9\uB85C 216(\uC11C\uC6B8\uC5B4\uB9B0\uC774\uB300\uACF5\uC6D0)",lat:37.5498987,lng:127.0809212,sourceLabel:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",sourceUrl:"https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",asOf:"2026-09-23",providerKey:"OA-394",officialUrl:"https://www.sisul.or.kr/open_content/childrenpark/",sources:[{providerId:"seoul-park-ca1ee65b250e",dataset:"OA-394",label:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",url:"https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",asOf:"2026-09-23"}]},{id:"seoul-park-370d66f5f602",name:"\uC5EC\uC758\uB3C4\uADFC\uB9B0\uACF5\uC6D0",area:"yeongdeungpo",district:"\uC601\uB4F1\uD3EC\uAD6C",group:"walk",facets:["walk"],secondaryGroups:[],categoryLabel:"\uACF5\uC6D0\xB7\uC0B0\uCC45",tags:["\uC0B0\uCC45","\uACF5\uC6D0"],aliases:["\uC5EC\uC758\uB3C4\uACF5\uC6D0"],address:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC601\uB4F1\uD3EC\uAD6C \uC5EC\uC758\uACF5\uC6D0\uB85C 68 (\uC5EC\uC758\uB3C4\uB3D9)",lat:37.526129,lng:126.922377,sourceLabel:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",sourceUrl:"https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",asOf:"2026-09-23",providerKey:"OA-394",officialUrl:"https://parks.seoul.go.kr/content.do?key=2604300020",sources:[{providerId:"seoul-park-370d66f5f602",dataset:"OA-394",label:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",url:"https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",asOf:"2026-09-23"}]},{id:"seoul-park-fefc892948ec",name:"\uC640\uC6B0\uADFC\uB9B0\uACF5\uC6D0",area:"mapo",district:"\uB9C8\uD3EC\uAD6C",group:"walk",facets:["walk"],secondaryGroups:[],categoryLabel:"\uACF5\uC6D0\xB7\uC0B0\uCC45",tags:["\uC0B0\uCC45","\uACF5\uC6D0"],aliases:[],address:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uB9C8\uD3EC\uAD6C \uCC3D\uC804\uB3D9 3-193\uBC88\uC9C0 \uC77C\uB300(\uD64D\uC775\uB300 \uB4B7\uC0B0)",lat:37.5517298,lng:126.9289936,sourceLabel:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",sourceUrl:"https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",asOf:"2026-09-23",providerKey:"OA-394",officialUrl:"https://parks.seoul.go.kr/park/detailView.do?pIdx=1009&tabTarget=1&key=2604070019",sources:[{providerId:"seoul-park-fefc892948ec",dataset:"OA-394",label:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",url:"https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",asOf:"2026-09-23"}]},{id:"seoul-park-71f7029e2587",name:"\uC6A9\uC0B0\uAC00\uC871\uACF5\uC6D0",area:"yongsan",district:"\uC6A9\uC0B0\uAD6C",group:"walk",facets:["walk"],secondaryGroups:[],categoryLabel:"\uACF5\uC6D0\xB7\uC0B0\uCC45",tags:["\uC0B0\uCC45","\uACF5\uC6D0"],aliases:[],address:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC6A9\uC0B0\uAD6C \uC11C\uBE59\uACE0\uB85C 185",lat:37.522226,lng:126.983335,sourceLabel:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",sourceUrl:"https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",asOf:"2026-09-23",providerKey:"OA-394",officialUrl:"https://parks.seoul.go.kr/content.do?key=2604300021",sources:[{providerId:"seoul-park-71f7029e2587",dataset:"OA-394",label:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",url:"https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",asOf:"2026-09-23"}]},{id:"seoul-park-8cc74765090e",name:"\uC6D4\uB4DC\uCEF5\uACF5\uC6D0",area:"mapo",district:"\uB9C8\uD3EC\uAD6C",group:"walk",facets:["walk"],secondaryGroups:[],categoryLabel:"\uACF5\uC6D0\xB7\uC0B0\uCC45",tags:["\uC0B0\uCC45","\uACF5\uC6D0"],aliases:[],address:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uB9C8\uD3EC\uAD6C \uD558\uB298\uACF5\uC6D0\uB85C 84(\uC6D4\uB4DC\uCEF5\uACF5\uC6D0)",lat:37.571805,lng:126.878907,sourceLabel:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",sourceUrl:"https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",asOf:"2026-09-23",providerKey:"OA-394",officialUrl:"https://parks.seoul.go.kr/content.do?key=2604300022",sources:[{providerId:"seoul-park-8cc74765090e",dataset:"OA-394",label:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",url:"https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",asOf:"2026-09-23"}]},{id:"seoul-park-b13968e8b4af",name:"\uCC9C\uD638\uACF5\uC6D0",area:"gangdong",district:"\uAC15\uB3D9\uAD6C",group:"walk",facets:["walk"],secondaryGroups:[],categoryLabel:"\uACF5\uC6D0\xB7\uC0B0\uCC45",tags:["\uC0B0\uCC45","\uACF5\uC6D0"],aliases:[],address:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uAC15\uB3D9\uAD6C \uC62C\uB9BC\uD53D\uB85C 702(\uCC9C\uD638\uACF5\uC6D0)",lat:37.5444741,lng:127.1263451,sourceLabel:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",sourceUrl:"https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",asOf:"2026-09-23",providerKey:"OA-394",officialUrl:"https://parks.seoul.go.kr/content.do?key=2604300024",sources:[{providerId:"seoul-park-b13968e8b4af",dataset:"OA-394",label:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",url:"https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",asOf:"2026-09-23"}]},{id:"seoul-park-aec04580ca56",name:"\uD478\uB978\uC218\uBAA9\uC6D0",area:"guro",district:"\uAD6C\uB85C\uAD6C",group:"walk",facets:["walk"],secondaryGroups:[],categoryLabel:"\uC2DD\uBB3C\uC6D0\xB7\uC0B0\uCC45",tags:["\uC0B0\uCC45","\uACF5\uC6D0"],aliases:[],address:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uAD6C\uB85C\uAD6C \uC11C\uD574\uC548\uB85C 2117(\uD56D\uB3D981-1) \uD478\uB978\uC218\uBAA9\uC6D0\uAD00\uB9AC\uC0AC\uBB34\uC18C",lat:37.483029,lng:126.82407,sourceLabel:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",sourceUrl:"https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",asOf:"2026-09-23",providerKey:"OA-394",officialUrl:"https://botanicpark.seoul.go.kr/front/arboretum/arboretum.do",sources:[{providerId:"seoul-park-aec04580ca56",dataset:"OA-394",label:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",url:"https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",asOf:"2026-09-23"}]},{id:"seoul-culture-a31c72edbc6a",name:"KT&G \uC0C1\uC0C1\uB9C8\uB2F9 \uD64D\uB300 \uAC24\uB7EC\uB9AC",area:"mapo",district:"\uB9C8\uD3EC\uAD6C",group:"culture",facets:["culture","exhibition"],secondaryGroups:["exhibition"],categoryLabel:"\uBBF8\uC220\uAD00/\uAC24\uB7EC\uB9AC",tags:["\uBBF8\uC220\uAD00/\uAC24\uB7EC\uB9AC","\uBB38\uD654\uC2DC\uC124","\uC804\uC2DC"],aliases:["\uC0C1\uC0C1\uB9C8\uB2F9 \uD64D\uB300 \uAC24\uB7EC\uB9AC"],address:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uB9C8\uD3EC\uAD6C \uC5B4\uC6B8\uB9C8\uB2F9\uB85C 65",lat:37.5509577,lng:126.921063,sourceLabel:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",sourceUrl:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19",providerKey:"OA-15487",officialUrl:"https://www.sangsangmadang.com/main/HD",sources:[{providerId:"seoul-culture-a31c72edbc6a",dataset:"OA-15487",label:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",url:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19"}]},{id:"seoul-culture-b3f88e83d1bb",name:"\uACF5\uD3C9\uB3C4\uC2DC\uC720\uC801\uC804\uC2DC\uAD00",area:"jongno",district:"\uC885\uB85C\uAD6C",group:"culture",facets:["culture","exhibition"],secondaryGroups:["exhibition"],categoryLabel:"\uBC15\uBB3C\uAD00/\uAE30\uB150\uAD00",tags:["\uBC15\uBB3C\uAD00/\uAE30\uB150\uAD00","\uBB38\uD654\uC2DC\uC124","\uC804\uC2DC"],aliases:[],address:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC885\uB85C\uAD6C \uC6B0\uC815\uAD6D\uB85C 26",lat:37.5718908,lng:126.9833882,sourceLabel:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",sourceUrl:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19",providerKey:"OA-15487",officialUrl:"https://museum.seoul.go.kr/www/intro/annexIntro/annex_gongpyeong/annex_gongpyeong_01.jsp?sso=ok",sources:[{providerId:"seoul-culture-b3f88e83d1bb",dataset:"OA-15487",label:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",url:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19"}]},{id:"seoul-culture-42420ae1af2d",name:"\uAD6C\uB9BD\uC740\uD3C9\uB274\uD0C0\uC6B4\uB3C4\uC11C\uAD00",area:"eunpyeong",district:"\uC740\uD3C9\uAD6C",group:"culture",facets:["culture"],secondaryGroups:[],categoryLabel:"\uB3C4\uC11C\uAD00",tags:["\uB3C4\uC11C\uAD00","\uBB38\uD654\uC2DC\uC124"],aliases:[],address:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC740\uD3C9\uAD6C \uC9C4\uAD002\uB85C 111-51",lat:37.6372304,lng:126.9331183,sourceLabel:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",sourceUrl:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19",providerKey:"OA-15487",officialUrl:"https://www.eplib.or.kr/enlib/",sources:[{providerId:"seoul-culture-42420ae1af2d",dataset:"OA-15487",label:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",url:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19"}]},{id:"seoul-culture-9d8f26bb217a",name:"\uAD6D\uB9BD\uAD6D\uC545\uBC15\uBB3C\uAD00",area:"seocho",district:"\uC11C\uCD08\uAD6C",group:"culture",facets:["culture","exhibition"],secondaryGroups:["exhibition"],categoryLabel:"\uBC15\uBB3C\uAD00/\uAE30\uB150\uAD00",tags:["\uBC15\uBB3C\uAD00/\uAE30\uB150\uAD00","\uBB38\uD654\uC2DC\uC124","\uC804\uC2DC"],aliases:[],address:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC11C\uCD08\uAD6C \uB0A8\uBD80\uC21C\uD658\uB85C 2364",lat:37.477408,lng:127.0095786,sourceLabel:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",sourceUrl:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19",providerKey:"OA-15487",officialUrl:"https://www.gugak.go.kr/site/homepage/menu/viewMenu?menuid=001004001001&lang=ko",sources:[{providerId:"seoul-culture-9d8f26bb217a",dataset:"OA-15487",label:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",url:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19"}]},{id:"seoul-culture-d54439c6cab9",name:"\uAD6D\uB9BD\uD604\uB300\uBBF8\uC220\uAD00 \uB355\uC218\uAD81",area:"jung",district:"\uC911\uAD6C",group:"culture",facets:["culture","exhibition"],secondaryGroups:["exhibition"],categoryLabel:"\uBBF8\uC220\uAD00/\uAC24\uB7EC\uB9AC",tags:["\uBBF8\uC220\uAD00/\uAC24\uB7EC\uB9AC","\uBB38\uD654\uC2DC\uC124","\uC804\uC2DC"],aliases:[],address:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC911\uAD6C \uC138\uC885\uB300\uB85C 99",lat:37.5660868,lng:126.9737258,sourceLabel:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",sourceUrl:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19",providerKey:"OA-15487",officialUrl:"https://www.mmca.go.kr/visitingInfo/deoksugungInfo.do",sources:[{providerId:"seoul-culture-d54439c6cab9",dataset:"OA-15487",label:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",url:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19"}]},{id:"seoul-culture-5371232b12f2",name:"\uBD81\uCD0C\uC804\uD1B5\uACF5\uC608\uCCB4\uD5D8\uAD00",area:"jongno",district:"\uC885\uB85C\uAD6C",group:"culture",facets:["culture","experience"],secondaryGroups:["experience"],categoryLabel:"\uCCB4\uD5D8\xB7\uBB38\uD654",tags:["\uAE30\uD0C0","\uBB38\uD654\uC2DC\uC124","\uCCB4\uD5D8","\uACF5\uC608"],aliases:[],address:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC885\uB85C\uAD6C \uBD81\uCD0C\uB85C12\uAE38 24-5",lat:37.582435,lng:126.9859926,sourceLabel:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",sourceUrl:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19",providerKey:"OA-15487",officialUrl:"https://hanok.seoul.go.kr/front/kor/exp/expPlaceView.do?searchGubun=P300&spmSeq=128",reservationUrl:"https://yeyak.seoul.go.kr/web/reservation/selectReservView.do?rsv_svc_id=S240122144020674558",admissionNote:"\uC785\uC7A5\uC740 \uBB34\uB8CC\uC608\uC694. \uCCB4\uD5D8\uC740 \uD604\uC7A5 \uC811\uC218\uC640 \uC0AC\uC804 \uC608\uC57D\uC774 \uAC00\uB2A5\uD558\uACE0 \uC7AC\uB8CC\uBE44\uB294 \uD504\uB85C\uADF8\uB7A8\uB9C8\uB2E4 \uB2EC\uB77C\uC694.",checkedOn:"2026-11-19",sources:[{providerId:"seoul-culture-5371232b12f2",dataset:"OA-15487",label:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",url:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19"}]},{id:"seoul-culture-a355f0c2df77",name:"\uBD81\uCD0C\uD55C\uC625\uC5ED\uC0AC\uAD00",area:"jongno",district:"\uC885\uB85C\uAD6C",group:"culture",facets:["culture","exhibition"],secondaryGroups:["exhibition"],categoryLabel:"\uAE30\uD0C0",tags:["\uAE30\uD0C0","\uBB38\uD654\uC2DC\uC124","\uC804\uC2DC"],aliases:[],address:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC885\uB85C\uAD6C \uACC4\uB3D94\uAE38 3",lat:37.5823065,lng:126.987062,sourceLabel:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",sourceUrl:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19",providerKey:"OA-15487",officialUrl:"https://hanok.seoul.go.kr/front/kor/exp/expPlaceList.do?searchGubun=P300",sources:[{providerId:"seoul-culture-a355f0c2df77",dataset:"OA-15487",label:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",url:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19"}]},{id:"seoul-culture-11165e1ed71e",name:"\uC0BC\uCCAD\uACF5\uC6D0 \uC232\uC18D\uB3C4\uC11C\uAD00",area:"jongno",district:"\uC885\uB85C\uAD6C",group:"culture",facets:["culture"],secondaryGroups:[],categoryLabel:"\uB3C4\uC11C\uAD00",tags:["\uB3C4\uC11C\uAD00","\uBB38\uD654\uC2DC\uC124"],aliases:[],address:"\uC11C\uC6B8 \uC885\uB85C\uAD6C \uBD81\uCD0C\uB85C 134-3 \uC0BC\uCCAD\uACF5\uC6D0 \uB0B4",lat:37.5879787,lng:126.9840868,sourceLabel:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",sourceUrl:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19",providerKey:"OA-15487",officialUrl:"https://www.jfac.or.kr/site/main/content/samcheong01",sources:[{providerId:"seoul-culture-11165e1ed71e",dataset:"OA-15487",label:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",url:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19"}]},{id:"seoul-culture-37adadc6b31a",name:"\uC11C\uB300\uBB38\uC790\uC5F0\uC0AC\uBC15\uBB3C\uAD00",area:"seodaemun",district:"\uC11C\uB300\uBB38\uAD6C",group:"culture",facets:["culture","exhibition"],secondaryGroups:["exhibition"],categoryLabel:"\uBC15\uBB3C\uAD00/\uAE30\uB150\uAD00",tags:["\uBC15\uBB3C\uAD00/\uAE30\uB150\uAD00","\uBB38\uD654\uC2DC\uC124","\uC804\uC2DC"],aliases:[],address:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC11C\uB300\uBB38\uAD6C \uC5F0\uD76C\uB85C32\uAE38 51",lat:37.576752,lng:126.9378582,sourceLabel:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",sourceUrl:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19",providerKey:"OA-15487",officialUrl:"https://namu.sdm.go.kr/site/main/home",sources:[{providerId:"seoul-culture-37adadc6b31a",dataset:"OA-15487",label:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",url:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19"}]},{id:"seoul-culture-e01b1829ac44",name:"\uC11C\uC6B8\uAE30\uB85D\uC6D0",area:"eunpyeong",district:"\uC740\uD3C9\uAD6C",group:"culture",facets:["culture"],secondaryGroups:[],categoryLabel:"\uAE30\uD0C0",tags:["\uAE30\uD0C0","\uBB38\uD654\uC2DC\uC124"],aliases:[],address:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC740\uD3C9\uAD6C \uD1B5\uC77C\uB85C62\uAE38 7",lat:37.607551,lng:126.9348233,sourceLabel:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",sourceUrl:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19",providerKey:"OA-15487",officialUrl:"https://archives.seoul.go.kr/",sources:[{providerId:"seoul-culture-e01b1829ac44",dataset:"OA-15487",label:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",url:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19"}]},{id:"seoul-culture-091c2f58f856",name:"\uC11C\uC6B8\uC2DC\uB9BD \uB0A8\uC11C\uC6B8\uBBF8\uC220\uAD00",area:"gwanak",district:"\uAD00\uC545\uAD6C",group:"culture",facets:["culture","exhibition"],secondaryGroups:["exhibition"],categoryLabel:"\uBBF8\uC220\uAD00/\uAC24\uB7EC\uB9AC",tags:["\uBBF8\uC220\uAD00/\uAC24\uB7EC\uB9AC","\uBB38\uD654\uC2DC\uC124","\uC804\uC2DC"],aliases:[],address:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uAD00\uC545\uAD6C \uB0A8\uBD80\uC21C\uD658\uB85C 2076",lat:37.4760535,lng:126.9794659,sourceLabel:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",sourceUrl:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19",providerKey:"OA-15487",officialUrl:"https://sema.seoul.go.kr/kr/visit/namseoul",sources:[{providerId:"seoul-culture-091c2f58f856",dataset:"OA-15487",label:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",url:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19"}]},{id:"seoul-culture-a237b26cf2e4",name:"\uC11C\uC6B8\uC2DC\uB9BD\uBBF8\uC220\uAD00 \uC11C\uC18C\uBB38\uBCF8\uAD00",area:"jung",district:"\uC911\uAD6C",group:"culture",facets:["culture","exhibition"],secondaryGroups:["exhibition"],categoryLabel:"\uBBF8\uC220\uAD00/\uAC24\uB7EC\uB9AC",tags:["\uBBF8\uC220\uAD00/\uAC24\uB7EC\uB9AC","\uBB38\uD654\uC2DC\uC124","\uC804\uC2DC"],aliases:[],address:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC911\uAD6C \uB355\uC218\uAD81\uAE38 61",lat:37.5641061,lng:126.9736993,sourceLabel:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",sourceUrl:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19",providerKey:"OA-15487",officialUrl:"https://sema.seoul.go.kr/kr/visit/seosomun",sources:[{providerId:"seoul-culture-a237b26cf2e4",dataset:"OA-15487",label:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",url:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19"}]},{id:"seoul-culture-65abc21fd035",name:"\uC11C\uC6B8\uC6B0\uB9AC\uC18C\uB9AC\uBC15\uBB3C\uAD00",area:"jongno",district:"\uC885\uB85C\uAD6C",group:"culture",facets:["culture","exhibition"],secondaryGroups:["exhibition"],categoryLabel:"\uBC15\uBB3C\uAD00/\uAE30\uB150\uAD00",tags:["\uBC15\uBB3C\uAD00/\uAE30\uB150\uAD00","\uBB38\uD654\uC2DC\uC124","\uC804\uC2DC"],aliases:[],address:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC885\uB85C\uAD6C \uC728\uACE1\uB85C 96",lat:37.5771579,lng:126.989622,sourceLabel:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",sourceUrl:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19",providerKey:"OA-15487",officialUrl:"https://museum.seoul.go.kr/sekm",sources:[{providerId:"seoul-culture-65abc21fd035",dataset:"OA-15487",label:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",url:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19"}]},{id:"seoul-culture-fecbaff8ed42",name:"\uC11C\uC6B8\uD48D\uBB3C\uC2DC\uC7A5 \uC804\uD1B5\uBB38\uD654\uCCB4\uD5D8\uAD00",area:"dongdaemun",district:"\uB3D9\uB300\uBB38\uAD6C",group:"culture",facets:["culture","experience"],secondaryGroups:["experience"],categoryLabel:"\uCCB4\uD5D8\xB7\uBB38\uD654",tags:["\uAE30\uD0C0","\uBB38\uD654\uC2DC\uC124","\uCCB4\uD5D8"],aliases:[],address:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uB3D9\uB300\uBB38\uAD6C \uCC9C\uD638\uB300\uB85C4\uAE38 21",lat:37.5727132,lng:127.0255029,sourceLabel:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",sourceUrl:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19",providerKey:"OA-15487",visitorInfoUrl:"https://korean.visitkorea.or.kr/detail/ms_detail.do?cotid=a149ff38-2078-445c-b2be-177f06ecf8b3",sources:[{providerId:"seoul-culture-fecbaff8ed42",dataset:"OA-15487",label:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",url:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19"}]},{id:"seoul-culture-a831da4ae147",name:"\uC131\uBD81\uAD6C\uB9BD \uCD5C\uB9CC\uB9B0\uBBF8\uC220\uAD00",area:"seongbuk",district:"\uC131\uBD81\uAD6C",group:"culture",facets:["culture","exhibition"],secondaryGroups:["exhibition"],categoryLabel:"\uBBF8\uC220\uAD00/\uAC24\uB7EC\uB9AC",tags:["\uBBF8\uC220\uAD00/\uAC24\uB7EC\uB9AC","\uBB38\uD654\uC2DC\uC124","\uC804\uC2DC"],aliases:[],address:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC131\uBD81\uAD6C \uC194\uC0D8\uB85C7\uAE38 23",lat:37.6106598,lng:127.004288,sourceLabel:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",sourceUrl:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19",providerKey:"OA-15487",officialUrl:"https://sma.sbculture.or.kr/cml/index.do",sources:[{providerId:"seoul-culture-a831da4ae147",dataset:"OA-15487",label:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",url:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19"}]},{id:"seoul-culture-f21f2147ab98",name:"\uC131\uC218\uC544\uD2B8\uD640",area:"seongdong",district:"\uC131\uB3D9\uAD6C",group:"culture",facets:["culture"],secondaryGroups:[],categoryLabel:"\uBB38\uD654\uC608\uC220\uD68C\uAD00",tags:["\uBB38\uD654\uC608\uC220\uD68C\uAD00","\uBB38\uD654\uC2DC\uC124"],aliases:[],address:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC131\uB3D9\uAD6C \uB69D\uC12C\uB85C1\uAE38 43",lat:37.5454288,lng:127.0469481,sourceLabel:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",sourceUrl:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19",providerKey:"OA-15487",officialUrl:"https://www.sdfac.or.kr/kor/sdfac/sub/contents.do?gotoMenuNo=01020100",sources:[{providerId:"seoul-culture-f21f2147ab98",dataset:"OA-15487",label:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",url:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19"}]},{id:"seoul-culture-053e2b1777db",name:"\uC218\uB3C4\uBC15\uBB3C\uAD00",area:"seongdong",district:"\uC131\uB3D9\uAD6C",group:"culture",facets:["culture","exhibition"],secondaryGroups:["exhibition"],categoryLabel:"\uBC15\uBB3C\uAD00/\uAE30\uB150\uAD00",tags:["\uBC15\uBB3C\uAD00/\uAE30\uB150\uAD00","\uBB38\uD654\uC2DC\uC124","\uC804\uC2DC"],aliases:[],address:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC131\uB3D9\uAD6C \uC655\uC2ED\uB9AC\uB85C 27",lat:37.539827,lng:127.042263,sourceLabel:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",sourceUrl:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19",providerKey:"OA-15487",officialUrl:"https://arisu.seoul.go.kr/home/sub?menukey=7512",addressSourceUrl:"https://arisu.seoul.go.kr/home/sub?menukey=7510",closedWeekdays:[1],admissionNote:"\uC0C1\uC124\uC804\uC2DC\uB294 \uBB34\uB8CC\uC608\uC694. \uD574\uC124\uACFC \uCCB4\uD5D8\uC740 \uBBF8\uB9AC \uC608\uC57D\uD558\uC138\uC694.",checkedOn:"2026-11-19",sources:[{providerId:"seoul-culture-053e2b1777db",dataset:"OA-15487",label:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",url:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19"}]},{id:"seoul-culture-57a0f0a68c98",name:"\uC5F0\uC138\uB300\uD559\uAD50 \uAE40\uB300\uC911\uB3C4\uC11C\uAD00",area:"mapo",district:"\uB9C8\uD3EC\uAD6C",group:"culture",facets:["culture","exhibition"],secondaryGroups:["exhibition"],categoryLabel:"\uB3C4\uC11C\uAD00",tags:["\uB3C4\uC11C\uAD00","\uBB38\uD654\uC2DC\uC124","\uC804\uC2DC"],aliases:["\uC5F0\uC138\uB300 \uAE40\uB300\uC911\uB3C4\uC11C\uAD00","\uAE40\uB300\uC911\uB3C4\uC11C\uAD00"],address:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uB9C8\uD3EC\uAD6C \uC2E0\uCD0C\uB85C4\uAE38 5-26",lat:37.5569824,lng:126.92959,sourceLabel:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",sourceUrl:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19",providerKey:"OA-15487",officialUrl:"https://www.kdjlibrary.org/gallery/gallery",reservationUrl:"https://www.kdjlibrary.org/gallery/visitCalendar",closedWeekdays:[0,6],admissionNote:"\uC804\uC2DC\uAD00\uC740 \uD3C9\uC77C \uC608\uC57D\uC81C\uB85C \uC6B4\uC601\uD574\uC694. \uBC29\uBB38 1\uC8FC \uC804\uAE4C\uC9C0 \uC2E0\uCCAD\uD558\uC138\uC694.",checkedOn:"2026-11-19",sources:[{providerId:"seoul-culture-57a0f0a68c98",dataset:"OA-15487",label:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",url:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19"}]},{id:"seoul-culture-aa4dc6b99524",name:"\uC639\uAE30\uD14C\uB9C8\uACF5\uC6D0 \uCCB4\uD5D8\uC7A5",area:"jungnang",district:"\uC911\uB791\uAD6C",group:"culture",facets:["culture","experience"],secondaryGroups:["experience"],categoryLabel:"\uCCB4\uD5D8\xB7\uBB38\uD654",tags:["\uAE30\uD0C0","\uBB38\uD654\uC2DC\uC124","\uCCB4\uD5D8","\uACF5\uC608"],aliases:[],address:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC911\uB791\uAD6C \uC2E0\uB0B4\uB85C21\uAE38 116",lat:37.6126537,lng:127.0885194,sourceLabel:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",sourceUrl:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19",providerKey:"OA-15487",sources:[{providerId:"seoul-culture-aa4dc6b99524",dataset:"OA-15487",label:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",url:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19"}]},{id:"seoul-culture-16c965678ac7",name:"\uC6B0\uB7802\uACBD",area:"seongdong",district:"\uC131\uB3D9\uAD6C",group:"culture",facets:["culture"],secondaryGroups:[],categoryLabel:"\uACF5\uC5F0\uC7A5",tags:["\uACF5\uC5F0\uC7A5","\uBB38\uD654\uC2DC\uC124"],aliases:[],address:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC131\uB3D9\uAD6C \uC5F0\uBB34\uC7A57\uAE38 11 2\uCE35",lat:37.5437898,lng:127.0544169,sourceLabel:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",sourceUrl:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19",providerKey:"OA-15487",officialUrl:"https://www.wooranfdn.org/about/space.jsp",sources:[{providerId:"seoul-culture-16c965678ac7",dataset:"OA-15487",label:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",url:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19"}]},{id:"seoul-culture-65326e21583d",name:"\uC720\uB9AC\uC9C0\uACF5\uC608\uAD00",area:"seocho",district:"\uC11C\uCD08\uAD6C",group:"culture",facets:["culture","exhibition"],secondaryGroups:["exhibition"],categoryLabel:"\uBBF8\uC220\uAD00/\uAC24\uB7EC\uB9AC",tags:["\uBBF8\uC220\uAD00/\uAC24\uB7EC\uB9AC","\uBB38\uD654\uC2DC\uC124","\uC804\uC2DC","\uACF5\uC608"],aliases:[],address:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC11C\uCD08\uAD6C \uC911\uC559\uB85C 555",lat:37.4577578,lng:127.0123542,sourceLabel:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",sourceUrl:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19",providerKey:"OA-15487",officialUrl:"https://www.yoolizzycraftmuseum.com",sources:[{providerId:"seoul-culture-65326e21583d",dataset:"OA-15487",label:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",url:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19"}]},{id:"seoul-culture-467b7430f380",name:"\uC778\uC0AC\uB3C4\uC2DC\uC720\uC801\uC804\uC2DC\uAD00",area:"jongno",district:"\uC885\uB85C\uAD6C",group:"culture",facets:["culture","exhibition"],secondaryGroups:["exhibition"],categoryLabel:"\uBC15\uBB3C\uAD00/\uAE30\uB150\uAD00",tags:["\uBC15\uBB3C\uAD00/\uAE30\uB150\uAD00","\uBB38\uD654\uC2DC\uC124","\uC804\uC2DC"],aliases:[],address:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC885\uB85C\uAD6C \uC885\uB85C11\uAE38 18 G1 \uC11C\uC6B8 \uC9C0\uD5581\uCE35",lat:37.5707849,lng:126.9861987,sourceLabel:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",sourceUrl:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19",providerKey:"OA-15487",officialUrl:"https://museum.seoul.go.kr/www/intro/annexIntro/annex_insadosi/annex_insadosi_02.jsp?sso=ok",sources:[{providerId:"seoul-culture-467b7430f380",dataset:"OA-15487",label:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",url:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19"}]},{id:"seoul-culture-b83fb38e4908",name:"\uD669\uD559\uC815 \uAD6D\uAD81\uC804\uC2DC\uAD00",area:"jongno",district:"\uC885\uB85C\uAD6C",group:"culture",facets:["culture","exhibition","experience"],secondaryGroups:["exhibition","experience"],categoryLabel:"\uCCB4\uD5D8\xB7\uBB38\uD654",tags:["\uBC15\uBB3C\uAD00/\uAE30\uB150\uAD00","\uBB38\uD654\uC2DC\uC124","\uC804\uC2DC","\uCCB4\uD5D8"],aliases:[],address:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC885\uB85C\uAD6C \uC0AC\uC9C1\uB85C9\uAE38 15-32",lat:37.5779184,lng:126.9639458,sourceLabel:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",sourceUrl:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19",providerKey:"OA-15487",officialUrl:"https://www.jfac.or.kr/site/main/content/kbow01",sources:[{providerId:"seoul-culture-b83fb38e4908",dataset:"OA-15487",label:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",url:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19"}]},{id:"seoul-forest",name:"\uC11C\uC6B8\uC232",area:"seongdong",district:"\uC131\uB3D9\uAD6C",group:"walk",facets:["walk"],secondaryGroups:[],categoryLabel:"\uACF5\uC6D0\xB7\uC0B0\uCC45",tags:["\uC0B0\uCC45","\uACF5\uC6D0"],aliases:[],address:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC131\uB3D9\uAD6C \uB69D\uC12C\uB85C 273 (\uC131\uC218\uB3D91\uAC00)",lat:37.5430717,lng:127.0417982,sourceLabel:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",sourceUrl:"https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",asOf:"2026-09-23",providerKey:"OA-394",officialUrl:"https://parks.seoul.go.kr/mini/seoulforest/main.do",sources:[{providerId:"seoul-park-a4eb56d3e820",dataset:"OA-394",label:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",url:"https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",asOf:"2026-09-23"}]},{id:"osm-w343346373",name:"\uACB8\uC7AC\uC815\uC120\uBBF8\uC220\uAD00",area:"gangseo",district:"\uAC15\uC11C\uAD6C",group:"culture",facets:["culture","exhibition"],secondaryGroups:["exhibition"],categoryLabel:"\uBBF8\uC220\uAD00/\uAC24\uB7EC\uB9AC",tags:["\uBBF8\uC220\uAD00/\uAC24\uB7EC\uB9AC","\uBB38\uD654\uC2DC\uC124","\uC804\uC2DC"],aliases:[],address:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uAC15\uC11C\uAD6C \uC591\uCC9C\uB85C47\uAE38 36",lat:37.572223,lng:126.838412,sourceLabel:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",sourceUrl:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19",providerKey:"OA-15487",officialUrl:"https://culture.gangseo.seoul.kr/gsfc/main/contents.do?menuNo=800056",closedWeekdays:[1],admissionNote:"\uC6D4\uC694\uC77C\uACFC \uC124\xB7\uCD94\uC11D \uB2F9\uC77C, 1\uC6D4 1\uC77C\uC5D0 \uC26C\uC5B4\uC694. \uC77C\uBC18 \uC131\uC778 \uAD00\uB78C\uB8CC\uB294 1,000\uC6D0\uC774\uC5D0\uC694.",checkedOn:"2026-11-19",sources:[{providerId:"seoul-culture-76d02ffcee08",dataset:"OA-15487",label:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",url:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19"}]},{id:"osm-w168364800",name:"\uAD6D\uB9BD\uC911\uC559\uBC15\uBB3C\uAD00",area:"yongsan",district:"\uC6A9\uC0B0\uAD6C",group:"culture",facets:["culture","exhibition"],secondaryGroups:["exhibition"],categoryLabel:"\uBC15\uBB3C\uAD00/\uAE30\uB150\uAD00",tags:["\uBC15\uBB3C\uAD00/\uAE30\uB150\uAD00","\uBB38\uD654\uC2DC\uC124","\uC804\uC2DC"],aliases:[],address:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC6A9\uC0B0\uAD6C \uC11C\uBE59\uACE0\uB85C 137",lat:37.5238558,lng:126.980203,sourceLabel:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",sourceUrl:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19",providerKey:"OA-15487",officialUrl:"https://www.museum.go.kr/MUSEUM/contents/M0101000000.do?menuId=tour-guidance",sources:[{providerId:"seoul-culture-a772b7e761e9",dataset:"OA-15487",label:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",url:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19"}]},{id:"mmca-seoul",name:"\uAD6D\uB9BD\uD604\uB300\uBBF8\uC220\uAD00 \uC11C\uC6B8",area:"jongno",district:"\uC885\uB85C\uAD6C",group:"culture",facets:["culture","exhibition"],secondaryGroups:["exhibition"],categoryLabel:"\uBBF8\uC220\uAD00/\uAC24\uB7EC\uB9AC",tags:["\uBBF8\uC220\uAD00/\uAC24\uB7EC\uB9AC","\uBB38\uD654\uC2DC\uC124","\uC804\uC2DC"],aliases:[],address:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC885\uB85C\uAD6C \uC0BC\uCCAD\uB85C 30",lat:37.578628,lng:126.980088,sourceLabel:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",sourceUrl:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19",providerKey:"OA-15487",officialUrl:"https://www.mmca.go.kr/visitingInfo/seoulInfo.do",sources:[{providerId:"seoul-culture-eba309afd063",dataset:"OA-15487",label:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",url:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19"}]},{id:"bukchon-culture-center",name:"\uBD81\uCD0C\uBB38\uD654\uC13C\uD130",area:"jongno",district:"\uC885\uB85C\uAD6C",group:"culture",facets:["culture"],secondaryGroups:[],categoryLabel:"\uAE30\uD0C0",tags:["\uAE30\uD0C0","\uBB38\uD654\uC2DC\uC124"],aliases:[],address:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC885\uB85C\uAD6C \uACC4\uB3D9\uAE38 37",lat:37.5790744,lng:126.9864319,sourceLabel:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",sourceUrl:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19",providerKey:"OA-15487",officialUrl:"https://hanok.seoul.go.kr/front/kor/exp/expCenter.do?tab=1",sources:[{providerId:"seoul-culture-7ae619e5b44b",dataset:"OA-15487",label:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",url:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19"}]},{id:"osm-w414765804",name:"\uBD81\uCD0C\uD55C\uC625\uCCAD",area:"jongno",district:"\uC885\uB85C\uAD6C",group:"culture",facets:["culture","exhibition"],secondaryGroups:["exhibition"],categoryLabel:"\uBC15\uBB3C\uAD00/\uAE30\uB150\uAD00",tags:["\uBC15\uBB3C\uAD00/\uAE30\uB150\uAD00","\uBB38\uD654\uC2DC\uC124","\uC804\uC2DC"],aliases:[],address:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC885\uB85C\uAD6C \uBD81\uCD0C\uB85C12\uAE38 29-1",lat:37.5827367,lng:126.9856453,sourceLabel:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",sourceUrl:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19",providerKey:"OA-15487",officialUrl:"https://hanok.seoul.go.kr/front/kor/life/lifeSarang.do?tab=7",sources:[{providerId:"seoul-culture-7d4b794369a8",dataset:"OA-15487",label:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",url:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19"}]},{id:"seoul-museum-of-craft-art",name:"\uC11C\uC6B8\uACF5\uC608\uBC15\uBB3C\uAD00",area:"jongno",district:"\uC885\uB85C\uAD6C",group:"culture",facets:["culture","exhibition"],secondaryGroups:["exhibition"],categoryLabel:"\uBC15\uBB3C\uAD00/\uAE30\uB150\uAD00",tags:["\uBC15\uBB3C\uAD00/\uAE30\uB150\uAD00","\uBB38\uD654\uC2DC\uC124","\uC804\uC2DC"],aliases:[],address:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC885\uB85C\uAD6C \uC728\uACE1\uB85C3\uAE38 4",lat:37.5766482,lng:126.9835334,sourceLabel:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",sourceUrl:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19",providerKey:"OA-15487",officialUrl:"https://craftmuseum.seoul.go.kr/preview/visit",admissionNote:"\uC6D4\uC694\uC77C\uC740 \uC6D0\uCE59\uC801\uC73C\uB85C \uD734\uAD00\uD558\uACE0 \uACF5\uD734\uC77C\uC778 \uC6D4\uC694\uC77C\uC740 \uAC1C\uAD00\uD574\uC694.",checkedOn:"2026-11-19",sources:[{providerId:"seoul-culture-f7c941a0d4e9",dataset:"OA-15487",label:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",url:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19"}]},{id:"osm-w553495819",name:"\uC11C\uC6B8\uB3C4\uC2DC\uAC74\uCD95\uC804\uC2DC\uAD00",area:"jung",district:"\uC911\uAD6C",group:"culture",facets:["culture","exhibition"],secondaryGroups:["exhibition"],categoryLabel:"\uBC15\uBB3C\uAD00/\uAE30\uB150\uAD00",tags:["\uBC15\uBB3C\uAD00/\uAE30\uB150\uAD00","\uBB38\uD654\uC2DC\uC124","\uC804\uC2DC"],aliases:[],address:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC911\uAD6C \uC138\uC885\uB300\uB85C 119",lat:37.5668838,lng:126.9767024,sourceLabel:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",sourceUrl:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19",providerKey:"OA-15487",officialUrl:"https://sca.seoul.go.kr/seoulhour/site/urbanArch/home",sources:[{providerId:"seoul-culture-4c712ad5e307",dataset:"OA-15487",label:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",url:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19"}]},{id:"osm-w474937198",name:"\uC11C\uC6B8\uB85C\uBD07\uC778\uACF5\uC9C0\uB2A5\uACFC\uD559\uAD00",area:"dobong",district:"\uB3C4\uBD09\uAD6C",group:"culture",facets:["culture","experience"],secondaryGroups:["experience"],categoryLabel:"\uCCB4\uD5D8\xB7\uBB38\uD654",tags:["\uAE30\uD0C0","\uBB38\uD654\uC2DC\uC124","\uCCB4\uD5D8"],aliases:[],address:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uB3C4\uBD09\uAD6C \uB9C8\uB4E4\uB85C13\uAE38 56",lat:37.6555838,lng:127.0495062,sourceLabel:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",sourceUrl:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19",providerKey:"OA-15487",officialUrl:"https://science.seoul.go.kr/RAIM/index.do",sources:[{providerId:"seoul-culture-df8cedf7e74c",dataset:"OA-15487",label:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",url:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19"}]},{id:"osm-w1126563219",name:"\uC11C\uC6B8\uC0DD\uD65C\uC0AC\uBC15\uBB3C\uAD00",area:"nowon",district:"\uB178\uC6D0\uAD6C",group:"culture",facets:["culture","exhibition"],secondaryGroups:["exhibition"],categoryLabel:"\uBC15\uBB3C\uAD00/\uAE30\uB150\uAD00",tags:["\uBC15\uBB3C\uAD00/\uAE30\uB150\uAD00","\uBB38\uD654\uC2DC\uC124","\uC804\uC2DC"],aliases:[],address:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uB178\uC6D0\uAD6C \uB3D9\uC77C\uB85C174\uAE38 27",lat:37.6201739,lng:127.0769362,sourceLabel:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",sourceUrl:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19",providerKey:"OA-15487",officialUrl:"https://museum.seoul.go.kr/sulm/index.do",sources:[{providerId:"seoul-culture-d663cc0ccf1b",dataset:"OA-15487",label:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",url:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19"}]},{id:"osm-r7757855",name:"\uC11C\uC6B8\uC2DC\uB9BD \uBD81\uC11C\uC6B8\uBBF8\uC220\uAD00",area:"nowon",district:"\uB178\uC6D0\uAD6C",group:"culture",facets:["culture","exhibition"],secondaryGroups:["exhibition"],categoryLabel:"\uBBF8\uC220\uAD00/\uAC24\uB7EC\uB9AC",tags:["\uBBF8\uC220\uAD00/\uAC24\uB7EC\uB9AC","\uBB38\uD654\uC2DC\uC124","\uC804\uC2DC"],aliases:["\uBD81\uC11C\uC6B8\uBBF8\uC220\uAD00"],address:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uB178\uC6D0\uAD6C \uB3D9\uC77C\uB85C 1238",lat:37.6406605,lng:127.0668656,sourceLabel:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",sourceUrl:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19",providerKey:"OA-15487",officialUrl:"https://sema.seoul.go.kr/kr/visit/bukseoul",sources:[{providerId:"seoul-culture-fe8f2de01408",dataset:"OA-15487",label:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",url:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19"}]},{id:"osm-w545592753",name:"\uC11C\uC6B8\uC2DC\uB9BD\uACFC\uD559\uAD00",area:"nowon",district:"\uB178\uC6D0\uAD6C",group:"culture",facets:["culture","experience"],secondaryGroups:["experience"],categoryLabel:"\uCCB4\uD5D8\xB7\uBB38\uD654",tags:["\uAE30\uD0C0","\uBB38\uD654\uC2DC\uC124","\uCCB4\uD5D8"],aliases:[],address:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uB178\uC6D0\uAD6C \uD55C\uAE00\uBE44\uC11D\uB85C 160",lat:37.6419941,lng:127.0774371,sourceLabel:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",sourceUrl:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19",providerKey:"OA-15487",officialUrl:"https://science.seoul.go.kr/tmpl/static/info/use",sources:[{providerId:"seoul-culture-4be5d7df1f2c",dataset:"OA-15487",label:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",url:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19"}]},{id:"osm-w690415744",name:"\uC1A1\uD30C\uCC45\uBC15\uBB3C\uAD00",area:"songpa",district:"\uC1A1\uD30C\uAD6C",group:"culture",facets:["culture","exhibition"],secondaryGroups:["exhibition"],categoryLabel:"\uBC15\uBB3C\uAD00/\uAE30\uB150\uAD00",tags:["\uBC15\uBB3C\uAD00/\uAE30\uB150\uAD00","\uBB38\uD654\uC2DC\uC124","\uC804\uC2DC"],aliases:[],address:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC1A1\uD30C\uAD6C \uC1A1\uD30C\uB300\uB85C37\uAE38 77",lat:37.4988842,lng:127.1043834,sourceLabel:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",sourceUrl:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19",providerKey:"OA-15487",officialUrl:"https://www.bookmuseum.go.kr/",sources:[{providerId:"seoul-culture-1784c06c731c",dataset:"OA-15487",label:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",url:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19"}]},{id:"osm-w976970948",name:"\uC740\uD3C9\uC5ED\uC0AC\uD55C\uC625\uBC15\uBB3C\uAD00",area:"eunpyeong",district:"\uC740\uD3C9\uAD6C",group:"culture",facets:["culture","exhibition"],secondaryGroups:["exhibition"],categoryLabel:"\uBC15\uBB3C\uAD00/\uAE30\uB150\uAD00",tags:["\uBC15\uBB3C\uAD00/\uAE30\uB150\uAD00","\uBB38\uD654\uC2DC\uC124","\uC804\uC2DC"],aliases:[],address:"\uC11C\uC6B8 \uC740\uD3C9\uAD6C \uC5F0\uC11C\uB85C50\uAE38 8",lat:37.640401,lng:126.9380555,sourceLabel:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",sourceUrl:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19",providerKey:"OA-15487",visitorInfoUrl:"https://korean.visitseoul.net/attractions/Eunpyeong-History-Hanok-Museum/KOP44b0tv",sources:[{providerId:"seoul-culture-c7b3a86e13e0",dataset:"OA-15487",label:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",url:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19"}]},{id:"osm-w487580779",name:"\uCCAD\uACC4\uCC9C\uBC15\uBB3C\uAD00",area:"seongdong",district:"\uC131\uB3D9\uAD6C",group:"culture",facets:["culture","exhibition"],secondaryGroups:["exhibition"],categoryLabel:"\uBC15\uBB3C\uAD00/\uAE30\uB150\uAD00",tags:["\uBC15\uBB3C\uAD00/\uAE30\uB150\uAD00","\uBB38\uD654\uC2DC\uC124","\uC804\uC2DC"],aliases:[],address:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC131\uB3D9\uAD6C \uCCAD\uACC4\uCC9C\uB85C 530",lat:37.5712662,lng:127.0350432,sourceLabel:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",sourceUrl:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19",providerKey:"OA-15487",officialUrl:"https://museum.seoul.go.kr/cgcm/index.do",sources:[{providerId:"seoul-culture-562030a219f0",dataset:"OA-15487",label:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",url:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19"}]},{id:"osm-w415026027",name:"\uD55C\uC131\uBC31\uC81C\uBC15\uBB3C\uAD00",area:"songpa",district:"\uC1A1\uD30C\uAD6C",group:"culture",facets:["culture","exhibition"],secondaryGroups:["exhibition"],categoryLabel:"\uBC15\uBB3C\uAD00/\uAE30\uB150\uAD00",tags:["\uBC15\uBB3C\uAD00/\uAE30\uB150\uAD00","\uBB38\uD654\uC2DC\uC124","\uC804\uC2DC"],aliases:[],address:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC1A1\uD30C\uAD6C \uC704\uB840\uC131\uB300\uB85C 71",lat:37.5154388,lng:127.1208894,sourceLabel:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",sourceUrl:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19",providerKey:"OA-15487",officialUrl:"https://baekjemuseum.seoul.go.kr",sources:[{providerId:"seoul-culture-5dc4b6d2d40d",dataset:"OA-15487",label:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",url:"https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",asOf:"2026-11-19"}]}];var Ca={"seoul-park-a4eb56d3e820":"seoul-forest","seoul-culture-76d02ffcee08":"osm-w343346373","seoul-culture-a772b7e761e9":"osm-w168364800","seoul-culture-eba309afd063":"mmca-seoul","seoul-culture-467517a65e56":"seoul-park-467517a65e56","seoul-culture-7ae619e5b44b":"bukchon-culture-center","seoul-culture-7d4b794369a8":"osm-w414765804","seoul-culture-f7c941a0d4e9":"seoul-museum-of-craft-art","seoul-culture-4c712ad5e307":"osm-w553495819","seoul-culture-df8cedf7e74c":"osm-w474937198","seoul-culture-d663cc0ccf1b":"osm-w1126563219","seoul-culture-fe8f2de01408":"osm-r7757855","seoul-culture-4be5d7df1f2c":"osm-w545592753","seoul-culture-1784c06c731c":"osm-w690415744","seoul-culture-c7b3a86e13e0":"osm-w976970948","seoul-culture-562030a219f0":"osm-w487580779","seoul-culture-5dc4b6d2d40d":"osm-w415026027"};var Pa=[{id:"point-of-view-seoul",name:"\uD3EC\uC778\uD2B8\uC624\uBE0C\uBDF0 \uC11C\uC6B8",cluster:"seongsu",neighborhood:"\uC131\uC218",group:"shop",address:"\uC11C\uC6B8 \uC131\uB3D9\uAD6C \uC5F0\uBB34\uC7A5\uAE38 18",lat:37.543561,lng:127.051403,description:"\uC885\uC774\uC640 \uD544\uAE30\uAD6C, \uC791\uC5C5 \uB3C4\uAD6C\uC640 \uC624\uBE0C\uC81C\uB97C \uCE35\uBCC4\uB85C \uC0B4\uD3B4\uBCF4\uB294 \uBB38\uAD6C \uD3B8\uC9D1\uC20D\uC774\uC5D0\uC694.",aliases:["\uD3EC\uC778\uD2B8 \uC624\uBE0C \uBDF0 \uC11C\uC6B8","\uD3EC\uC778\uD2B8\uC624\uBE0C\uBDF0 \uC131\uC218","POINT OF VIEW SEOUL"],sourceUrl:"https://korean.visitseoul.net/shopping-list/POINT-OF-VIEW-SEOUL/KOP01flpb",sourceLabel:"\uC11C\uC6B8\uAD00\uAD11\uC7AC\uB2E8",checkedOn:"2026-11-19"},{id:"nagano-market-seoul",name:"\uB098\uAC00\uB178\uB9C8\uCF13 \uC11C\uC6B8",cluster:"seongsu",neighborhood:"\uC131\uC218",group:"shop",address:"\uC11C\uC6B8 \uC131\uB3D9\uAD6C \uC5F0\uBB34\uC7A5\uAE38 97",lat:37.541217,lng:127.059992,description:"\uCE58\uC774\uCE74\uC640\uC640 \uB18D\uB2F4\uACF0 \uCE90\uB9AD\uD130\uC758 \uC778\uD615, \uBB38\uAD6C\uC640 \uC0DD\uD65C\uC18C\uD488\uC744 \uD310\uB9E4\uD558\uB294 \uACF5\uC2DD \uB9E4\uC7A5\uC774\uC5D0\uC694.",aliases:["\uB098\uAC00\uB178\uB9C8\uCF13 SEOUL","\uB098\uAC00\uB178\uB9C8\uCF13 \uC131\uC218","\uB098\uAC00\uB178\uB9C8\uCF13 \uC11C\uC6B8\uC810"],sourceUrl:"https://korean.visitseoul.net/area/NaganoMarketSEOUL/KOPk1tc0u",sourceLabel:"\uC11C\uC6B8\uAD00\uAD11\uC7AC\uB2E8",checkedOn:"2026-11-19"},{id:"eql-grove-seongsu",name:"EQL GROVE \uC131\uC218",cluster:"seongsu",neighborhood:"\uC131\uC218",group:"popup",address:"\uC11C\uC6B8 \uC131\uB3D9\uAD6C \uC5F0\uBB34\uC7A515\uAE38 11",lat:37.542255,lng:127.059466,description:"\uD3B8\uC9D1\uC20D EQL\uC758 \uC131\uC218 \uB9E4\uC7A5\uC73C\uB85C, \uBE0C\uB79C\uB4DC\uBCC4 \uD31D\uC5C5\uC744 \uC5EC\uB294 \uACF5\uAC04\uC774\uC5D0\uC694.",aliases:["\uC774\uD050\uC5D8 \uC131\uC218","\uC774\uD050\uC5D8 \uADF8\uB85C\uBE0C","EQL \uADF8\uB85C\uBE0C \uC131\uC218","\uC774\uD050\uC5D8\uADF8\uB85C\uBE0C \uC131\uC218"],sourceUrl:"https://www.eqlstore.com/special/16043/view?prev=Y",sourceLabel:"\uD55C\uC12C EQL",checkedOn:"2026-11-19",secondaryGroups:["shop"],popupKind:"venue"},{id:"onion-seongsu",name:"\uC5B4\uB2C8\uC5B8 \uC131\uC218",cluster:"seongsu",neighborhood:"\uC131\uC218",group:"cafe",address:"\uC11C\uC6B8 \uC131\uB3D9\uAD6C \uC544\uCC28\uC0B0\uB85C9\uAE38 8",lat:37.544786,lng:127.058119,description:"\uC624\uB798\uB41C \uACF5\uC7A5 \uAC74\uBB3C\uC744 \uACE0\uCCD0 \uB9CC\uB4E0 \uBCA0\uC774\uCEE4\uB9AC \uCE74\uD398\uC608\uC694.",aliases:["\uC5B4\uB2C8\uC5B8 \uC131\uC218\uC810","\uCE74\uD398 \uC5B4\uB2C8\uC5B8 \uC131\uC218","Onion Seongsu"],sourceUrl:"https://korean.visitkorea.or.kr/detail/ms_detail.do?cotid=4894c511-2c88-4c1a-8e5a-ca58288c07f1",sourceLabel:"\uD55C\uAD6D\uAD00\uAD11\uACF5\uC0AC",checkedOn:"2026-11-19"},{id:"seongsu-yeonbang",name:"\uC131\uC218\uC5F0\uBC29",cluster:"seongsu",neighborhood:"\uC131\uC218",group:"culture",address:"\uC11C\uC6B8 \uC131\uB3D9\uAD6C \uC131\uC218\uC774\uB85C14\uAE38 14",lat:37.541576,lng:127.056778,description:"\uC2DD\uC74C\uB8CC \uB9E4\uC7A5\uACFC \uC0DD\uD65C\uC6A9\uD488 \uC0C1\uC810\uC744 \uD568\uAED8 \uB458\uB7EC\uBCFC \uC218 \uC788\uB294 \uBCF5\uD569\uBB38\uD654\uACF5\uAC04\uC774\uC5D0\uC694.",aliases:["\uC131\uC218 \uC5F0\uBC29","Seongsu Yeonbang"],sourceUrl:"https://korean.visitseoul.net/area/%EC%84%B1%EC%88%98%EC%97%B0%EB%B0%A9/KOP028794",sourceLabel:"\uC11C\uC6B8\uAD00\uAD11\uC7AC\uB2E8",checkedOn:"2026-11-19"},{id:"somunnan-seongsu-gamjatang",name:"\uC18C\uBB38\uB09C\uC131\uC218\uAC10\uC790\uD0D5 \uBCF8\uC810",cluster:"seongsu",neighborhood:"\uC131\uC218",group:"food",address:"\uC11C\uC6B8 \uC131\uB3D9\uAD6C \uC5F0\uBB34\uC7A5\uAE38 45",lat:37.542787,lng:127.0544,description:"\uC5F0\uBB34\uC7A5\uAE38\uC5D0 \uC788\uB294 \uAC10\uC790\uD0D5\uC9D1\uC73C\uB85C, \uC774 \uC8FC\uC18C\uB294 \uBCF8\uC810\uC774\uC5D0\uC694.",aliases:["\uC18C\uBB38\uB09C\uC131\uC218\uAC10\uC790\uD0D5","\uC18C\uBB38\uB09C \uC131\uC218 \uAC10\uC790\uD0D5 \uBCF8\uC810"],sourceUrl:"https://korean.visitseoul.net/restaurants/SeongsuGamjatang/KOPlceoxk",sourceLabel:"\uC11C\uC6B8\uAD00\uAD11\uC7AC\uB2E8",checkedOn:"2026-11-19"},{id:"object-seogyo",name:"\uC624\uBE0C\uC81D\uD2B8 \uC11C\uAD50\uBCF8\uC810",cluster:"hongdae",neighborhood:"\uD64D\uB300",group:"shop",address:"\uC11C\uC6B8 \uB9C8\uD3EC\uAD6C \uC640\uC6B0\uC0B0\uB85C35\uAE38 13",lat:37.555754,lng:126.929812,description:"\uAD6D\uB0B4 \uC791\uAC00\uB4E4\uC758 \uB514\uC790\uC778 \uC18C\uD488\uACFC \uBB38\uAD6C\uB97C \uB458\uB7EC\uBCF4\uB294 \uC624\uBE0C\uC81D\uD2B8\uC758 \uC11C\uAD50 \uB9E4\uC7A5\uC774\uC5D0\uC694.",aliases:["\uC624\uBE0C\uC81D\uD2B8 \uC11C\uAD50\uC810","\uC624\uBE0C\uC81D\uD2B8 \uD64D\uB300","object seogyo"],sourceUrl:"https://insideobject.shop/store.html",sourceLabel:"\uC624\uBE0C\uC81D\uD2B8",checkedOn:"2026-11-19"},{id:"sangsangmadang-design-square",name:"\uC0C1\uC0C1\uB9C8\uB2F9 \uD64D\uB300 \uB514\uC790\uC778\uC2A4\uD018\uC5B4",cluster:"hongdae",neighborhood:"\uD64D\uB300",group:"shop",address:"\uC11C\uC6B8 \uB9C8\uD3EC\uAD6C \uC5B4\uC6B8\uB9C8\uB2F9\uB85C 65",lat:37.55101,lng:126.92114,description:"\uD64D\uB300 \uC0C1\uC0C1\uB9C8\uB2F9 1\uCE35\uC5D0\uC11C \uB514\uC790\uC778 \uC18C\uD488\uACFC \uBB38\uAD6C, \uAE30\uD68D\uC804\uC744 \uD568\uAED8 \uBCFC \uC218 \uC788\uC5B4\uC694.",aliases:["\uC0C1\uC0C1\uB9C8\uB2F9 \uB514\uC790\uC778\uC2A4\uD018\uC5B4","KT&G \uC0C1\uC0C1\uB9C8\uB2F9 \uD64D\uB300","KT&G \uC0C1\uC0C1\uB9C8\uB2F9 \uB514\uC790\uC778\uC2A4\uD018\uC5B4","\uC0C1\uC0C1\uB9C8\uB2F9 \uD64D\uB300"],sourceUrl:"https://korean.visitkorea.or.kr/detail/ms_detail.do?cotid=60c2760a-cb76-4933-b121-c1f917fab4e4",sourceLabel:"\uD55C\uAD6D\uAD00\uAD11\uACF5\uC0AC",checkedOn:"2026-11-19",secondaryGroups:["popup"],instagram:"ssmadangdesign",event:{title:"\uB9E4\uB2C8\uC5B4\uB9AC\uD2C0\uC5D0\uC11C \uB108\uC758 \uCD5C\uC560\uB97C \uCC3E\uC544\uBD10!",kind:"popup",start:"2026-11-10",end:"2026-12-20",sourceUrl:"https://www.sangsangmadang.com/display/detail/3207",admission:"\uBB34\uB8CC",note:"\uC0C1\uC0C1\uB9C8\uB2F9 \uD64D\uB300 \uB514\uC790\uC778\uC2A4\uD018\uC5B4 1\uCE35\uC758 \uCE90\uB9AD\uD130 \uC778\uD615\xB7\uD0A4\uB9C1 \uD31D\uC5C5\uC774\uC5D0\uC694."}},{id:"gyeonguiseon-book-street",name:"\uACBD\uC758\uC120\uCC45\uAC70\uB9AC",cluster:"hongdae",neighborhood:"\uD64D\uB300",group:"walk",address:"\uC11C\uC6B8 \uB9C8\uD3EC\uAD6C \uC640\uC6B0\uC0B0\uB85C37\uAE38 35",lat:37.55647,lng:126.929001,description:"\uD64D\uB300\uC785\uAD6C\uC5ED \uC61B \uCCA0\uAE38\uC5D0 \uB9CC\uB4E0 \uCC45 \uD14C\uB9C8 \uC0B0\uCC45\uB85C\uC608\uC694. \uC9C0\uB3C4\uB294 \uC640\uC6B0\uC0B0\uB85C \uCABD \uC548\uB0B4 \uC9C0\uC810\uC744 \uAC00\uB9AC\uCF1C\uC694.",aliases:["\uACBD\uC758\uC120 \uCC45\uAC70\uB9AC","\uD64D\uB300 \uACBD\uC758\uC120\uCC45\uAC70\uB9AC","\uACBD\uC758\uC120 \uCC45\uAC70\uB9AC \uD64D\uB300"],sourceUrl:"https://access.visitkorea.or.kr/ms/detail.do?cotId=c4bdb0e9-7c13-4e94-b445-0f83b6504e95",sourceLabel:"\uD55C\uAD6D\uAD00\uAD11\uACF5\uC0AC",checkedOn:"2026-11-19"},{id:"cafe-layered-yeonnam",name:"\uCE74\uD398 \uB808\uC774\uC5B4\uB4DC \uC5F0\uB0A8\uC810",cluster:"hongdae",neighborhood:"\uC5F0\uB0A8",group:"cafe",address:"\uC11C\uC6B8 \uB9C8\uD3EC\uAD6C \uC131\uBBF8\uC0B0\uB85C 161-4",lat:37.564995,lng:126.924209,description:"\uC5EC\uB7EC \uC885\uB958\uC758 \uC2A4\uCF58\uACFC \uCF00\uC774\uD06C\uB97C \uD30C\uB294 \uC5F0\uB0A8\uB3D9 \uBCA0\uC774\uCEE4\uB9AC \uCE74\uD398\uC608\uC694.",aliases:["\uCE74\uD398 \uB808\uC774\uC5B4\uB4DC \uC5F0\uB0A8","\uB808\uC774\uC5B4\uB4DC \uC5F0\uB0A8","Cafe Layered Yeonnam"],sourceUrl:"https://korean.visitseoul.net/mapo-around/cafe-layered/KOP74gju2",sourceLabel:"\uC11C\uC6B8\uAD00\uAD11\uC7AC\uB2E8",checkedOn:"2026-11-19"},{id:"tuktuk-noodle-thai",name:"\uD22D\uD22D\uB204\uB4E4\uD0C0\uC774 \uC5F0\uB0A8",cluster:"hongdae",neighborhood:"\uC5F0\uB0A8",group:"food",address:"\uC11C\uC6B8 \uB9C8\uD3EC\uAD6C \uC131\uBBF8\uC0B0\uB85C 161-8",lat:37.56518,lng:126.924029,description:"\uC5F0\uB0A8\uB3D9 \uACE8\uBAA9\uC5D0\uC11C \uC3E8\uB540\uACFC \uB620\uC58C\uAFCD \uB4F1 \uD0DC\uAD6D \uC694\uB9AC\uB97C \uB9DB\uBCFC \uC218 \uC788\uC5B4\uC694.",aliases:["\uD22D\uD22D\uB204\uB4E4\uD0C0\uC774","\uD22D\uD22D \uB204\uB4E4 \uD0C0\uC774 \uC5F0\uB0A8","Tuk Tuk Noodle Thai"],sourceUrl:"https://korean.visitkorea.or.kr/detail/ms_detail.do?cotid=73288351-84ed-4627-8b6d-29a9e81b523a",sourceLabel:"\uD55C\uAD6D\uAD00\uAD11\uACF5\uC0AC",checkedOn:"2026-11-19"},{id:"onion-anguk",name:"\uC5B4\uB2C8\uC5B8 \uC548\uAD6D",cluster:"anguk",neighborhood:"\uC548\uAD6D",group:"cafe",address:"\uC11C\uC6B8 \uC885\uB85C\uAD6C \uACC4\uB3D9\uAE38 5",lat:37.57752,lng:126.986678,description:"\uC548\uAD6D\uC5ED \uADFC\uCC98 \uD55C\uC625\uC758 \uB9C8\uB8E8\uC640 \uB9C8\uB2F9\uC744 \uC0B4\uB9B0 \uBCA0\uC774\uCEE4\uB9AC \uCE74\uD398\uC608\uC694.",aliases:["\uC5B4\uB2C8\uC5B8 \uC548\uAD6D\uC810","\uCE74\uD398 \uC5B4\uB2C8\uC5B8 \uC548\uAD6D","Onion Anguk"],sourceUrl:"https://korean.visitkorea.or.kr/detail/ms_detail.do?cotid=a68306e2-d83f-461d-9d17-6a06298d4a9e",sourceLabel:"\uD55C\uAD6D\uAD00\uAD11\uACF5\uC0AC",checkedOn:"2026-11-19"},{id:"seoul-museum-of-craft-art",name:"\uC11C\uC6B8\uACF5\uC608\uBC15\uBB3C\uAD00",cluster:"anguk",neighborhood:"\uC548\uAD6D",group:"culture",address:"\uC11C\uC6B8 \uC885\uB85C\uAD6C \uC728\uACE1\uB85C3\uAE38 4",lat:37.575953,lng:126.983166,description:"\uACF5\uC608 \uC804\uC2DC\uB97C \uAC1C\uC778 \uC790\uC720\uAD00\uB78C\uD560 \uC218 \uC788\uACE0, \uACF5\uC608 \uCCB4\uD5D8\uC740 \uD504\uB85C\uADF8\uB7A8\uBCC4\uB85C \uC2E0\uCCAD\uD574\uC694.",aliases:["\uC11C\uC6B8 \uACF5\uC608 \uBC15\uBB3C\uAD00","SeMoCA","\uC11C\uC6B8\uACF5\uC608\uBC15\uBB3C\uAD00 \uC548\uAD6D"],sourceUrl:"https://craftmuseum.seoul.go.kr/preview/visit",sourceLabel:"\uC11C\uC6B8\uACF5\uC608\uBC15\uBB3C\uAD00",checkedOn:"2026-11-19",instagram:"seoulmuseumofcraftart",booking:{label:"\uACF5\uC608 \uD504\uB85C\uADF8\uB7A8 \uC2E0\uCCAD",url:"https://craftmuseum.seoul.go.kr/progrm/list/1"},event:{title:"\uACF5\uC608\uB3D9\uD589@\uC1FC\uC708\uB3C4 #6. \uC2E4\uB8E8\uC5E3",kind:"exhibition",start:"2026-10-21",end:"2026-12-06",sourceUrl:"https://craftmuseum.seoul.go.kr/exhibit/plan/view/197",note:"\uC11C\uC6B8\uACF5\uC608\uBC15\uBB3C\uAD00 \uC804\uC2DC3\uB3D9 1\uCE35 \uC1FC\uC708\uB3C4 \uAC24\uB7EC\uB9AC\uC5D0\uC11C \uC624\uC138\uB9B0\uACFC \uBC31\uC7AC\uC6D0\uC758 \uACF5\uC608 \uC791\uC5C5\uC744 \uBCFC \uC218 \uC788\uC5B4\uC694.",checkedOn:"2026-11-20"}},{id:"bukchon-culture-center",name:"\uBD81\uCD0C\uBB38\uD654\uC13C\uD130",cluster:"anguk",neighborhood:"\uBD81\uCD0C",group:"culture",address:"\uC11C\uC6B8 \uC885\uB85C\uAD6C \uACC4\uB3D9\uAE38 37",lat:37.578999,lng:126.98669,description:"\uC804\uD1B5 \uD55C\uC625\uC758 \uB9C8\uB2F9\uACFC \uC804\uC2DC\uAD00\uC744 \uB458\uB7EC\uBCF4\uACE0, \uD55C\uC625 \uD574\uC124\uC744 \uB530\uB85C \uC2E0\uCCAD\uD560 \uC218 \uC788\uC5B4\uC694.",aliases:["\uBD81\uCD0C \uBB38\uD654\uC13C\uD130","Bukchon Cultural Center","\uC11C\uC6B8\uACF5\uACF5\uD55C\uC625 \uBD81\uCD0C\uBB38\uD654\uC13C\uD130"],sourceUrl:"https://hanok.seoul.go.kr/front/kor/exp/expCenter.do?tab=1",sourceLabel:"\uC11C\uC6B8\uD55C\uC625\uD3EC\uD138",checkedOn:"2026-11-19",instagram:"bukchon_culture_center",booking:{label:"2026\uB144 \uD55C\uAD6D\uC5B4 \uD55C\uC625 \uD574\uC124 \uC608\uC57D",url:"https://yeyak.seoul.go.kr/web/reservation/selectReservView.do?rsv_svc_id=S251205110536031129",end:"2026-12-31"},closedWeekdays:[1]},{id:"mmca-seoul",name:"\uAD6D\uB9BD\uD604\uB300\uBBF8\uC220\uAD00 \uC11C\uC6B8",cluster:"anguk",neighborhood:"\uC0BC\uCCAD\xB7\uC548\uAD6D",group:"culture",address:"\uC11C\uC6B8 \uC885\uB85C\uAD6C \uC0BC\uCCAD\uB85C 30",lat:37.578541,lng:126.979889,description:"\uC0BC\uCCAD\uB85C\uC758 \uC11C\uC6B8\uAD00\uC5D0\uC11C \uAE30\uD68D\uC804\uC744 \uAD00\uB78C\uD560 \uC218 \uC788\uC5B4\uC694. \uAD00\uB78C\uB8CC\uB294 \uC804\uC2DC\uBCC4\uB85C \uD655\uC778\uD558\uC138\uC694.",aliases:["\uAD6D\uB9BD\uD604\uB300\uBBF8\uC220\uAD00 \uC11C\uC6B8\uAD00","MMCA \uC11C\uC6B8","MMCA Seoul"],sourceUrl:"https://www.mmca.go.kr/visitingInfo/seoulInfo.do",sourceLabel:"\uAD6D\uB9BD\uD604\uB300\uBBF8\uC220\uAD00",checkedOn:"2026-11-19",booking:{label:"\uBBF8\uC220\uAD00 \uACF5\uC2DD \uD2F0\uCF13",url:"https://booking.mmca.go.kr/"},event:{title:"MMCA\xD7LG OLED \uC2DC\uB9AC\uC988 2026",kind:"exhibition",start:"2026-07-31",end:"2026-11-29",sourceUrl:"https://www.mmca.go.kr/exhibitions/exhibitionsDetail.do?exhFlag=2&exhId=202601060002028",admission:"\uBB34\uB8CC",note:"\uAD6D\uB9BD\uD604\uB300\uBBF8\uC220\uAD00 \uC11C\uC6B8 \uC9C0\uD558 1\uCE35 \uC11C\uC6B8\uBC15\uC2A4\uC5D0\uC11C \uAE40 \uD06C\uB9AC\uC2A4\uD2F4 \uC120\uC758 \uC124\uCE58 \uC791\uD488\uC744 \uB9CC\uB0A0 \uC218 \uC788\uC5B4\uC694.",checkedOn:"2026-11-20"},photoFile:"anguk-mmca-exterior.webp"},{id:"seoul-forest",name:"\uC11C\uC6B8\uC232",cluster:"seongsu",neighborhood:"\uC131\uC218",group:"walk",address:"\uC11C\uC6B8 \uC131\uB3D9\uAD6C \uB69D\uC12C\uB85C 273",lat:37.544071,lng:127.042145,description:"\uC11C\uC6B8\uC232 \uC548\uC758 \uB098\uBB34 \uADF8\uB298\uACFC \uC0B0\uCC45\uB85C\uB97C \uB530\uB77C \uAC78\uC744 \uC218 \uC788\uC5B4\uC694. \uC9C0\uB3C4\uB294 \uB9CC\uB0A8 \uC7A5\uC18C\uB85C \uCC3E\uAE30 \uC26C\uC6B4 \uAD70\uB9C8\uC0C1\uC744 \uAC00\uB9AC\uCF1C\uC694.",aliases:["\uC11C\uC6B8\uC232\uACF5\uC6D0","\uC11C\uC6B8\uC232 \uAD70\uB9C8\uC0C1","Seoul Forest"],sourceUrl:"https://parks.seoul.go.kr/park/detailView.do?pIdx=5",sourceLabel:"\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC11C\uC6B8\uC758 \uACF5\uC6D0",checkedOn:"2026-11-19",pinLabel:"\uC11C\uC6B8\uC232 \uAD70\uB9C8\uC0C1",photoFile:"seongsu-seoul-forest.webp"},{id:"gyeongui-line-forest-yeonnam",name:"\uACBD\uC758\uC120\uC232\uAE38 \uC5F0\uB0A8\uB3D9 \uAD6C\uAC04",cluster:"hongdae",neighborhood:"\uC5F0\uB0A8",group:"walk",address:"\uC11C\uC6B8 \uB9C8\uD3EC\uAD6C \uC5F0\uB0A8\uB3D9 \uACBD\uC758\uC120\uC232\uAE38 (\uD64D\uB300\uC785\uAD6C\uC5ED 3\uBC88 \uCD9C\uAD6C \uBC29\uBA74)",lat:37.559397,lng:126.92487,description:"\uD64D\uB300\uC785\uAD6C\uC5ED\uC5D0\uC11C \uC5F0\uB0A8\uB3D9\uC73C\uB85C \uC774\uC5B4\uC9C0\uB294 \uC61B \uCCA0\uAE38 \uC0B0\uCC45\uB85C\uC608\uC694. \uC794\uB514\uBC2D\uC744 \uC9C0\uB098 \uBB3C\uAE38\uC744 \uB530\uB77C \uAC78\uC744 \uC218 \uC788\uC5B4\uC694.",aliases:["\uC5F0\uD2B8\uB7F4\uD30C\uD06C","\uC5F0\uB0A8\uB3D9 \uACBD\uC758\uC120\uC232\uAE38","\uACBD\uC758\uC120\uC232\uAE38 \uC5F0\uB0A8\uAD6C\uAC04","Gyeongui Line Forest Park Yeonnam"],sourceUrl:"https://korean.visitseoul.net/area/%EA%B2%BD%EC%9D%98%EC%84%A0-%EC%88%B2%EA%B8%B8/KOP037160",sourceLabel:"\uC11C\uC6B8\uAD00\uAD11\uC7AC\uB2E8",checkedOn:"2026-11-19",pinLabel:"\uC5F0\uB0A8\uB3D9 \uAD6C\uAC04 \uD64D\uB300\uC785\uAD6C\uC5ED \uBC29\uBA74",photoFile:"yeonnam-gyeongui-forest.webp"},{id:"parsnips-bukchon",name:"\uD30C\uC2A4\uB2D9\uC2A4",cluster:"anguk",neighborhood:"\uBD81\uCD0C",group:"shop",address:"\uC11C\uC6B8 \uC885\uB85C\uAD6C \uACC4\uB3D9\uAE38 84-3",lat:37.581117,lng:126.987018,description:"\uACC4\uB3D9\uAE38\uC5D0\uC11C \uC2DD\uAE30\uC640 \uC0DD\uD65C\uC18C\uD488, \uAC00\uAD6C\uB97C \uD568\uAED8 \uB458\uB7EC\uBCFC \uC218 \uC788\uB294 \uD3B8\uC9D1\uC20D\uC774\uC5D0\uC694.",aliases:["\uD30C\uC2A4\uB2D9\uC2A4 \uBD81\uCD0C","\uD30C\uC2A4\uB2D9\uC2A4 \uACC4\uB3D9","PARSNIPS"],sourceUrl:"https://parsnips.kr/66",sourceLabel:"\uD30C\uC2A4\uB2D9\uC2A4 \uACF5\uC2DD \uB9E4\uC7A5 \uC548\uB0B4",checkedOn:"2026-11-19"}];var Vs=ja.map(e=>{var t;return{...e,civicId:e.id,id:Ca[e.id]||e.id,district:((t=B[e.area])==null?void 0:t.name)||e.district}}),Tt=new Map(Pa.map(e=>[e.id,{...e,area:e.cluster}]));for(let e of Vs){let t=Tt.get(e.id);Tt.set(e.id,t?{...e,...t,area:t.area,civicId:e.civicId,civicSource:e.sourceUrl,tags:[...new Set([...t.tags||[],...e.tags||[]])],facets:[...new Set([...t.facets||[],...e.facets||[]])]}:e)}var Ea=[...Tt.values()];function Va(e,t,a,s){var p;let o=ce(t.url);if(!o)throw Error("\uC778\uC2A4\uD0C0 \uAC8C\uC2DC\uBB3C\xB7\uB9B4\uC2A4 \uB610\uB294 \uC9C0\uC6D0\uD558\uB294 \uC9C0\uB3C4 \uB9C1\uD06C\uB97C \uD655\uC778\uD574 \uC8FC\uC138\uC694.");let i=e.find(d=>ce(d.url)===o),l=e.find(d=>d.id===t.id)||i,c={id:(l==null?void 0:l.id)||s,url:o,note:((p=t.note)==null?void 0:p.trim())||(l==null?void 0:l.note)||(i==null?void 0:i.note)||"",place:a||(l==null?void 0:l.place)||(i==null?void 0:i.place)||""};return{entry:c,duplicate:!!i,updated:[c,...e.filter(d=>d.id!==c.id&&ce(d.url)!==o)]}}var Ae=null,Kt=e=>new Promise((t,a)=>{let s=new FileReader;s.onload=()=>t(s.result),s.onerror=()=>a(Error("\uD30C\uC77C\uC744 \uC77D\uC9C0 \uBABB\uD588\uC5B4\uC694.")),s.readAsDataURL(e)});async function Da(e,t){let a=new Blob([JSON.stringify(e)],{type:"application/json"});if(a.size>33554432)throw Error("\uD55C \uBC88\uC5D0 \uB0B4\uBCF4\uB0BC \uC218 \uC788\uB294 \uD06C\uAE30\uB294 32MB\uC608\uC694. \uC0AC\uC9C4\uC740 \uC6D0\uBCF8\uC744 \uBCC4\uB3C4\uB85C \uBCF4\uAD00\uD574 \uC8FC\uC138\uC694.");if(window.DanduriNative||/DanduriAndroid\/0\.(?:[5-9]|[1-9]\d)/.test(navigator.userAgent)){let i=(await Kt(a)).split(",")[1];Ae={name:t,encoded:i},window.danduriExportInfo=()=>Ae?{name:Ae.name,length:Ae.encoded.length}:null,window.danduriExportChunk=r=>Number.isSafeInteger(r)&&r>=0&&Ae?Ae.encoded.slice(r,r+49152):"",window.danduriExportDone=()=>{Ae=null},location.assign("./save-records");return}let s=URL.createObjectURL(a),o=document.createElement("a");o.href=s,o.download=t,document.body.append(o),o.click(),o.remove(),setTimeout(()=>URL.revokeObjectURL(s),3e4)}var Rt="danduri-pocket-v1",Ds=()=>({pins:[],directory:[],saved:[],imports:[],plans:[],diaries:[]}),nt=null,Gt=!1;function _t(){let e=Ds();try{nt=localStorage.getItem(Rt);let t=JSON.parse(nt||"{}");if(!t||typeof t!="object"||Array.isArray(t))throw Error("invalid pocket");Gt=!1;for(let a of Object.keys(e))if(Array.isArray(t[a]))e[a]=t[a];else if(a in t)throw Error("invalid collection")}catch(t){Gt=!0}return e}function lt(e){if(Gt)throw Error("\uAE30\uC874 \uAE30\uB85D\uC744 \uC77D\uC9C0 \uBABB\uD574 \uB36E\uC5B4\uC4F0\uC9C0 \uC54A\uC558\uC5B4\uC694. \uBE0C\uB77C\uC6B0\uC800 \uC800\uC7A5 \uACF5\uAC04\uC744 \uD655\uC778\uD574 \uC8FC\uC138\uC694.");if(localStorage.getItem(Rt)!==nt)throw Error("\uB2E4\uB978 \uD654\uBA74\uC5D0\uC11C \uAE30\uB85D\uC774 \uBC14\uB00C\uC5C8\uC5B4\uC694. \uCD5C\uC2E0 \uB0B4\uC6A9\uC744 \uBCF4\uACE0 \uB2E4\uC2DC \uC800\uC7A5\uD574 \uC8FC\uC138\uC694.");let t=JSON.stringify(e);localStorage.setItem(Rt,t),nt=t}var Ns="danduri-pocket-photos";function Bs(){return new Promise((e,t)=>{let a=indexedDB.open(Ns,1);a.onupgradeneeded=()=>a.result.createObjectStore("photos"),a.onsuccess=()=>e(a.result),a.onerror=()=>t(a.error)})}async function ve(e,t,a){let s=await Bs();return new Promise((o,i)=>{let r=s.transaction("photos",e==="get"?"readonly":"readwrite"),l=r.objectStore("photos"),c=e==="put"?l.put(a,t):l[e](t);r.oncomplete=()=>{s.close(),o(c.result)},r.onabort=r.onerror=()=>{s.close(),i(r.error||Error("photo"))}})}async function Na(e){if(!e.type.startsWith("image/")||e.size>30*1024*1024)throw Error("30MB \uC774\uD558\uC758 \uC0AC\uC9C4\uC744 \uC120\uD0DD\uD574 \uC8FC\uC138\uC694.");let t=URL.createObjectURL(e);try{let a=new Image;a.src=t,await new Promise((r,l)=>{a.onload=r,a.onerror=l});let s=Math.min(1,1440/Math.max(a.naturalWidth,a.naturalHeight)),o=document.createElement("canvas");o.width=Math.max(1,Math.round(a.naturalWidth*s)),o.height=Math.max(1,Math.round(a.naturalHeight*s));let i=o.getContext("2d");return i.fillStyle="white",i.fillRect(0,0,o.width,o.height),i.drawImage(a,0,0,o.width,o.height),await new Promise((r,l)=>o.toBlob(c=>c?r(c):l(Error("\uC0AC\uC9C4\uC744 \uC77D\uC744 \uC218 \uC5C6\uC5B4\uC694.")),"image/jpeg",.82))}finally{URL.revokeObjectURL(t)}}var Ta="danduri-private-pocket-1",Ka=["pins","directory","saved","imports","plans","diaries"],Ie=e=>typeof e=="string"&&/^[a-zA-Z0-9:_~-]{1,120}$/.test(e),ae=(e,t)=>typeof e=="string"&&e.length<=t,Ts=e=>Array.isArray(e)&&e.length<=100&&e.every(Ie),ct=e=>e&&typeof e=="object"&&!Array.isArray(e),Ks=e=>["shop","cafe","popup","culture","walk","food","other","experience"].includes(e),Ba=(e,t)=>e==null||Array.isArray(e)&&e.length<80&&e.every(a=>ae(a,t)),Rs=e=>typeof e=="string"&&/^\d{4}-\d{2}-\d{2}$/.test(e);function Ft(e){if(!ct(e)||e.format!==Ta||!ct(e.records)||!ct(e.photos))throw Error("\uB2E8\uB458\uC774\uC758 \uAC1C\uC778 \uAE30\uB85D \uBC31\uC5C5 \uD30C\uC77C\uC744 \uC120\uD0DD\uD574 \uC8FC\uC138\uC694.");for(let t of Ka){let a=e.records[t];if(!Array.isArray(a)||a.length>2e4)throw Error("\uBC31\uC5C5\uC758 \uBAA9\uB85D \uD615\uC2DD\uC744 \uD655\uC778\uD574 \uC8FC\uC138\uC694.");for(let s of a){let o=t==="saved"?Ie(s):ct(s)&&Ie(s.id);if(o&&(t==="pins"||t==="directory")&&(o=ae(s.name,180)&&ae(s.group,30)&&ae(s.area,45)&&Number.isFinite(s.lat)&&Number.isFinite(s.lng)&&Math.abs(s.lat)<=90&&Math.abs(s.lng)<=180&&(s.aliases==null||Array.isArray(s.aliases)&&s.aliases.every(i=>ae(i,200)))&&(s.secondaryGroups==null||Array.isArray(s.secondaryGroups)&&s.secondaryGroups.every(i=>ae(i,30)))),o&&(t==="pins"||t==="directory")&&(o=(t==="pins"?s.id.startsWith("pin-"):be(s.id))&&Ks(s.group)&&["address","branch","district","neighborhood","categoryLabel","sourceLabel"].every(i=>s[i]==null||ae(s[i],420))&&Ba(s.tags,120)&&Ba(s.facets,30)&&["sourceUrl","officialUrl","visitorInfoUrl"].every(i=>s[i]==null||ae(s[i],1800)&&/^https?:\/\//.test(s[i]))),o&&t==="diaries"&&(s.stops==null||s.title==null)&&(s.stops==null&&(s.stops=[]),s.title==null&&(s.title="\uC9C0\uB09C \uB370\uC774\uD2B8")),o&&t==="imports"&&(o=!!ce(s.url)&&(!s.note||ae(s.note,500))&&(!s.place||Ie(s.place))),o&&(t==="plans"||t==="diaries")&&(o=ae(s.title,200)&&Ts(s.stops)),o&&t==="diaries"&&(o=Rs(s.date)&&(!s.note||ae(s.note,3e3))&&(!s.photo||Ie(s.photo)&&typeof e.photos[s.photo]=="string")),!o)throw Error("\uC77D\uC744 \uC218 \uC5C6\uB294 \uD56D\uBAA9\uC774 \uC788\uC5B4 \uAE30\uC874 \uAE30\uB85D\uC744 \uADF8\uB300\uB85C \uB450\uC5C8\uC5B4\uC694.")}}for(let[t,a]of Object.entries(e.photos)){if(!Ie(t)||!ae(a,8*1024*1024)||!/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]*={0,2}$/.test(a))throw Error("\uBC31\uC5C5\uC758 \uC0AC\uC9C4 \uD615\uC2DD\uC744 \uD655\uC778\uD574 \uC8FC\uC138\uC694.");let s=atob(a.split(",")[1]);if(s.charCodeAt(s.length-2)!==255||s.charCodeAt(s.length-1)!==217)throw Error("\uBC31\uC5C5\uC758 \uC0AC\uC9C4\uC774 \uC190\uC0C1\uB410\uC5B4\uC694.")}return e}async function Ra(e){let t=JSON.parse(JSON.stringify(e)),a={},s=0;for(let o of new Set(t.diaries.map(i=>i.photo).filter(Boolean))){let i=await ve("get",o);if(!i)throw Error("\uC6D0\uBCF8\uC774 \uC5C6\uB294 \uC0AC\uC9C4\uC774 \uC788\uC5B4 \uBC31\uC5C5\uC744 \uB9CC\uB4E4\uC9C0 \uBABB\uD588\uC5B4\uC694.");if(s+=i.size,s>23*1024*1024)throw Error("\uD604\uC7AC \uC0AC\uC9C4 \uBC31\uC5C5 \uD55C\uB3C4\uB294 23MB\uC608\uC694. \uC0AC\uC9C4 \uC6D0\uBCF8\uC744 \uB530\uB85C \uBCF4\uAD00\uD574 \uC8FC\uC138\uC694.");a[o]=await Kt(i)}await Da({format:Ta,created:new Date().toISOString(),records:t,photos:a},"Danduri-personal-"+new Date().toISOString().slice(0,10)+".json")}async function Ga(e,t,a=ve,s=lt,o=()=>crypto.randomUUID()){Ft(t);let i={},r=[],l=new Map;try{for(let c of Ka){let p=b=>c==="saved"?b:b.id,d=new Set(e[c].map(p)),y=[];for(let b of t.records[c]){if(d.has(p(b)))continue;d.add(p(b));let m=b;if(c==="diaries"&&b.photo){if(!l.has(b.photo)){let x=o(),C=atob(t.photos[b.photo].split(",")[1]),j=new Blob([Uint8Array.from(C,v=>v.charCodeAt(0))],{type:"image/jpeg"});await a("put",x,j),r.push(x),l.set(b.photo,x)}m={...b,photo:l.get(b.photo)}}y.push(m)}i[c]=[...e[c],...y]}s(i)}catch(c){throw await Promise.allSettled(r.map(p=>a("delete",p))),c}Object.assign(e,i)}var _a="danduri-analytics-choice",Ht="danduri-analytics-device";function dt(){try{return localStorage.getItem(_a)==="on"}catch(e){return!1}}function Fa(e){try{localStorage.setItem(_a,e?"on":"off"),e?X("visit"):localStorage.removeItem(Ht)}catch(t){}}function X(e){var t,a;if(!(!dt()||window.DanduriNative||(a=(t=window.webkit)==null?void 0:t.messageHandlers)!=null&&a.danduri||!/^https?:$/.test(location.protocol)))try{let s=JSON.parse(localStorage.getItem(Ht)||"null");if(!s||Date.now()-s.created>40*864e5){let o=crypto.getRandomValues(new Uint8Array(16));o[6]=o[6]&15|64,o[8]=o[8]&63|128;let i=Array.from(o,r=>r.toString(16).padStart(2,"0")).join("");s={id:[i.slice(0,8),i.slice(8,12),i.slice(12,16),i.slice(16,20),i.slice(20)].join("-"),created:Date.now()},localStorage.setItem(Ht,JSON.stringify(s)),e!=="first_visit"&&X("first_visit")}fetch("/api/metrics",{method:"POST",headers:{"Content-Type":"application/json"},credentials:"omit",keepalive:!0,body:JSON.stringify({event:e,device:s.id})}).catch(()=>{})}catch(s){}}async function Ha(e,t){let a=document.createElement("canvas");a.width=864,a.height=1136;let s=a.getContext("2d");s.fillStyle="#fff7e7",s.fillRect(0,0,864,1136),s.fillStyle="#442843",s.fillRect(34,34,796,1068),s.fillStyle="#f5c6d4",s.fillRect(34,34,796,380),s.save(),s.beginPath(),s.rect(34,34,796,380),s.clip(),s.strokeStyle="#fff1dc",s.lineWidth=13;for(let m=-60;m<1e3;m+=106)s.beginPath(),s.moveTo(m,20),s.lineTo(m+135,430),s.stroke();for(let m=80;m<550;m+=90)s.beginPath(),s.moveTo(0,m),s.lineTo(864,m-95),s.stroke();let o=t.slice(0,5),i=o.map(m=>Number(m.lat)),r=o.map(m=>Number(m.lng)),l=i.every(Number.isFinite)&&r.every(Number.isFinite);function c(m,x){let C=Math.min(...x),j=Math.max(...x)-C;return j>0?(m-C)/j:.5}let p=o.map((m,x)=>l?[158+557*c(Number(m.lng),r),346-186*c(Number(m.lat),i)]:[158+x*(557/Math.max(1,o.length-1)),250+50*Math.cos(x)]);s.beginPath(),p.forEach(([m,x],C)=>C?s.lineTo(m,x):s.moveTo(m,x)),s.lineWidth=8,s.lineJoin="round",s.strokeStyle="#63384d",s.stroke(),p.forEach(([m,x],C)=>{s.beginPath(),s.arc(m,x,21,0,Math.PI*2),s.fillStyle="#a52e61",s.fill(),s.lineWidth=4,s.strokeStyle="#fff7e7",s.stroke(),s.fillStyle="#fff7e7",s.textAlign="center",s.textBaseline="middle",s.font="bold 22px sans-serif",s.fillText(String(C+1),m,x+1)}),s.restore();let d=new Image;d.src="./brand.svg";try{await d.decode(),s.fillStyle="#fff7e7",s.fillRect(54,54,162,55),s.drawImage(d,60,61,150,45)}catch(m){}let y=(m,x,C,j,v,I)=>{let M="",P=0;for(let g of m)if(s.measureText(M+g).width>j&&M){if(s.fillText(M,x,C+P*I),++P>=v-1){let A=m.slice(m.indexOf(M)+M.length),L="";for(let V of A){if(s.measureText(L+V+"\u2026").width>j)break;L+=V}L&&s.fillText(L+(L.length<A.length?"\u2026":""),x,C+P*I);return}M=g}else M+=g;M&&s.fillText(M,x,C+P*I)};s.fillStyle="#f2bcd2",s.font="600 27px sans-serif",s.fillText("\uD568\uAED8 \uAC08 \uB370\uC774\uD2B8 \uCF54\uC2A4",72,476),s.fillStyle="#fff7e7",s.font="bold 48px sans-serif",y(e,72,548,700,2,57),s.font="600 31px sans-serif",t.slice(0,5).forEach((m,x)=>s.fillText(x+1+".  "+m.name,76,682+x*61,700)),s.font="500 20px sans-serif",s.fillStyle="#f0d6df",s.fillText(t.length+"\uACF3 \xB7 \uB2E8\uB458\uC774\uC5D0\uC11C \uCF54\uC2A4 \uB9C1\uD06C\uB85C \uC5F4\uC5B4\uC694",74,1008),s.font="20px sans-serif",s.fillText("\uD568\uAED8 \uAC08 \uACF3\uC744 \uCC3E\uACE0, \uD568\uAED8\uD55C \uD558\uB8E8\uB97C \uB0A8\uAE30\uB2E4.",74,1061);let b=await new Promise(m=>a.toBlob(m,"image/png"));if(!b)throw Error("\uCE74\uB4DC\uB97C \uB9CC\uB4E4 \uC218 \uC5C6\uC5B4\uC694.");return b}var za=[{id:"gangseo-greenhouse-art",activity:"\uC2DD\uBB3C\uC6D0\xB7\uC804\uC2DC",area:"gangseo",title:"\uC628\uC2E4 \uC704\uB97C \uAC77\uACE0, \uACB8\uC7AC\uC758 \uC0B0\uC218\uD654\uB97C \uB9CC\uB098\uB294 \uC624\uD6C4",photo:"gangseo-botanic-skywalk.webp",subject:"\uC11C\uC6B8\uC2DD\uBB3C\uC6D0 \uC628\uC2E4 \uC2A4\uCE74\uC774\uC6CC\uD06C",stops:["seoul-park-5e402eac1739","osm-w343346373"],summary:"\uC2DD\uBB3C\uC6D0 \uC628\uC2E4\uC758 \uC2A4\uCE74\uC774\uC6CC\uD06C\uB97C \uAC78\uC740 \uB4A4 \uC591\uCC9C\uD5A5\uAD50\uC5ED \uCABD \uACB8\uC7AC\uC815\uC120\uBBF8\uC220\uAD00\uC73C\uB85C \uAC00\uC694. \uC6D4\uC694\uC77C\uC5D0\uB294 \uC628\uC2E4\uACFC \uBBF8\uC220\uAD00\uC774 \uBAA8\uB450 \uC26C\uC5B4\uC694.",time:150,cost:12e3,costNote:"\uB450 \uC131\uC778 \uC77C\uBC18 \uC785\uC7A5\uB8CC \uAE30\uC900. \uAD50\uD1B5\uBE44\uC640 \uC2DD\uC74C\uB8CC\uB294 \uBCC4\uB3C4\uC608\uC694.",closedWeekdays:[1],checkedOn:"2026-11-19"},{id:"anguk-craft-table",activity:"\uACF5\uC608\xB7\uCCB4\uD5D8",area:"anguk",title:"\uBD81\uCD0C\uC5D0\uC11C \uACF5\uC608\uB97C \uBCF4\uACE0, \uB458\uC774 \uC9C1\uC811 \uB9CC\uB4E4\uAE30",photo:"anguk-craft-museum.webp",subject:"\uC11C\uC6B8\uACF5\uC608\uBC15\uBB3C\uAD00 \uC678\uAD00\uACFC \uC55E\uB9C8\uB2F9",stops:["seoul-museum-of-craft-art","seoul-culture-5371232b12f2"],summary:"\uACF5\uC608\uBC15\uBB3C\uAD00\uC744 \uB458\uB7EC\uBCF8 \uB4A4 \uBD81\uCD0C\uB85C \uC5B8\uB355\uC758 \uD55C\uC625 \uCCB4\uD5D8\uAD00\uC73C\uB85C \uAC78\uC5B4\uC694. \uC694\uC77C\uB9C8\uB2E4 \uCCB4\uD5D8\uC774 \uB2EC\uB77C\uC694. \uC6D0\uD558\uB294 \uC2DC\uAC04\uC740 \uC608\uC57D\uD560 \uC218 \uC788\uACE0 \uD604\uC7A5 \uC811\uC218\uB3C4 \uBC1B\uC544\uC694.",time:110,cost:3e4,costNote:"\uB450 \uC0AC\uB78C\uC758 \uCCB4\uD5D8 \uC7AC\uB8CC\uBE44 \uC608\uC0B0\uC774\uC5D0\uC694. \uC2E4\uC81C \uAE08\uC561\uC740 \uC120\uD0DD\uD55C \uCCB4\uD5D8\uC5D0 \uB530\uB77C \uB2EC\uB77C\uC694.",checkedOn:"2026-11-19"},{id:"seongsu-forest-waterworks",activity:"\uC0B0\uCC45\xB7\uC804\uC2DC",area:"seongsu",title:"\uC11C\uC6B8\uC232\uC5D0\uC11C \uB69D\uC12C\uC758 \uC624\uB798\uB41C \uC815\uC218\uC7A5\uAE4C\uC9C0",photo:"seongsu-forest-deer.webp",subject:"2026\uB144 6\uC6D4 \uC11C\uC6B8\uC232\uC5D0\uC11C \uCD2C\uC601\uD55C \uAF43\uC0AC\uC2B4",stops:["seoul-forest","seoul-culture-053e2b1777db"],summary:"\uC11C\uC6B8\uC232\uC744 \uC0B0\uCC45\uD558\uACE0 \uC218\uB3C4\uBC15\uBB3C\uAD00\uC5D0\uC11C \uC61B \uC815\uC218\uC7A5\uC744 \uB9CC\uB098\uC694. \uB458\uC774 \uC804\uC2DC\uB9CC \uBCFC \uB54C\uB294 \uC608\uC57D \uC5C6\uC774 \uBB34\uB8CC\uB85C \uAD00\uB78C\uD560 \uC218 \uC788\uC5B4\uC694. \uBC15\uBB3C\uAD00\uC740 \uC6D4\uC694\uC77C\uC5D0 \uC26C\uC5B4\uC694.",time:95,cost:0,costNote:"\uC0B0\uCC45\uACFC \uC790\uC720\uAD00\uB78C \uC785\uC7A5\uB8CC \uAE30\uC900. \uAD50\uD1B5\uBE44\uC640 \uC2DD\uC74C\uB8CC\uB294 \uBCC4\uB3C4\uC608\uC694.",closedWeekdays:[1],checkedOn:"2026-11-19"},{id:"hongdae-rail-archive",activity:"\uC0B0\uCC45\xB7\uC804\uC2DC",area:"hongdae",title:"\uD3C9\uC77C \uC5F0\uB0A8 \uC232\uAE38 \uC0B0\uCC45\uACFC \uB3D9\uAD50\uB3D9 \uAE30\uB85D \uC804\uC2DC",photo:"yeonnam-rail-garden.webp",subject:"\uACBD\uC758\uC120\uC232\uAE38 \uC5F0\uB0A8\uB3D9 \uAD6C\uAC04\uC758 \uBB3C\uAC00",stops:["gyeongui-line-forest-yeonnam","seoul-culture-57a0f0a68c98"],summary:"\uC5F0\uB0A8\uB3D9 \uACBD\uC758\uC120\uC232\uAE38\uC744 \uAC78\uC5B4 \uAE40\uB300\uC911\uB3C4\uC11C\uAD00 \uC804\uC2DC\uAD00\uC73C\uB85C \uAC00\uC694. \uC804\uC2DC\uAD00\uC740 \uD3C9\uC77C \uC608\uC57D\uC81C\uB85C \uC6B4\uC601\uD558\uACE0 \uACF5\uD734\uC77C\uC5D0\uB294 \uC26C\uC5B4\uC694. \uAD00\uB78C\uC77C 1\uC8FC \uC804\uAE4C\uC9C0 \uC2E0\uCCAD\uD558\uC138\uC694.",time:100,cost:0,costNote:"\uC0B0\uCC45\uACFC \uC608\uC57D\uD55C \uC804\uC2DC \uAD00\uB78C\uC740 \uBB34\uB8CC\uC608\uC694. \uAD50\uD1B5\uBE44\uC640 \uC2DD\uC74C\uB8CC\uB294 \uBCC4\uB3C4\uC608\uC694.",closedWeekdays:[0,6],scheduleNote:"\uD3C9\uC77C \xB7 \uACF5\uD734\uC77C \uD734\uAD00 \xB7 \uBC29\uBB38 1\uC8FC \uC804\uAE4C\uC9C0 \uC608\uC57D",checkedOn:"2026-11-19"}];var je=[...za,{id:"seongsu-stationery",activity:"\uC18C\uD488\xB7\uCE74\uD398",area:"seongsu",title:"\uC131\uC218\uC5D0\uC11C \uACE0\uB978 \uC791\uC740 \uC120\uBB3C",photo:"seongsu-seoul-forest.webp",subject:"\uC11C\uC6B8\uC232",stops:["seoul-forest","point-of-view-seoul","onion-seongsu"],summary:"\uC11C\uC6B8\uC232\uC5D0\uC11C \uD55C \uBC14\uD034 \uAC77\uACE0, \uC5F0\uBB34\uC7A5\uAE38\uC5D0\uC11C \uC11C\uB85C\uC5D0\uAC8C \uC5B4\uC6B8\uB9AC\uB294 \uBB38\uAD6C\uB97C \uACE0\uB974\uB294 \uC624\uD6C4.",time:150,cost:3e4},{id:"hongdae-notebook",activity:"\uC0B0\uCC45\xB7\uC18C\uD488",area:"hongdae",title:"\uC5F0\uB0A8 \uC232\uAE38\uC5D0\uC11C \uC11C\uAD50 \uBB38\uAD6C\uC810\uAE4C\uC9C0",photo:"yeonnam-gyeongui-forest.webp",subject:"\uACBD\uC758\uC120\uC232\uAE38 \uC5F0\uB0A8\uB3D9 \uAD6C\uAC04",stops:["gyeongui-line-forest-yeonnam","object-seogyo","sangsangmadang-design-square"],summary:"\uC5F0\uB0A8\uB3D9 \uBB3C\uAE38\uC5D0\uC11C \uCD9C\uBC1C\uD574 \uBB38\uAD6C\uC640 \uB3C5\uB9BD \uB514\uC790\uC778 \uC18C\uD488\uC744 \uAD6C\uACBD\uD558\uB294 \uC0B0\uCC45 \uCF54\uC2A4.",time:135,cost:2e4},{id:"anguk-design",activity:"\uACF5\uC608\xB7\uCE74\uD398",area:"anguk",title:"\uC548\uAD6D\uC5D0\uC11C \uB9CC\uB098\uB294 \uC190\uC758 \uCDE8\uD5A5",photo:"anguk-craft-museum.webp",subject:"\uC11C\uC6B8\uACF5\uC608\uBC15\uBB3C\uAD00",stops:["seoul-museum-of-craft-art","parsnips-bukchon","onion-anguk"],summary:"\uACF5\uC608 \uC804\uC2DC\uC640 \uC0DD\uD65C \uC18C\uD488\uC744 \uB458\uB7EC\uBCF4\uACE0 \uD55C\uC625 \uCE74\uD398\uC5D0\uC11C \uC26C\uB294 \uBD81\uCD0C\uC758 \uD558\uB8E8.",time:155,cost:35e3},{id:"seongsu-yeonmujang-lunch",area:"seongsu",title:"\uAC10\uC790\uD0D5 \uD55C \uB0C4\uBE44, \uC5F0\uBB34\uC7A5\uAE38 \uD55C \uBC14\uD034",activity:"\uB9DB\uC9D1\xB7\uC18C\uD488",photo:"seongsu-yeonmujang.webp",subject:"\uC131\uC218\uC5F0\uBC29 \uC778\uADFC \uC5F0\uBB34\uC7A5\uAE38",stops:["somunnan-seongsu-gamjatang","seongsu-yeonbang","nagano-market-seoul"],summary:"\uCC2C\uBC14\uB78C \uBD80\uB294 \uB0A0 \uAC10\uC790\uD0D5\uC73C\uB85C \uB2A6\uC740 \uC810\uC2EC\uC744 \uBA39\uACE0 \uC131\uC218\uC5F0\uBC29 \uB9C8\uB2F9\uC744 \uC9C0\uB098 \uCE90\uB9AD\uD130 \uC18C\uD488\uC744 \uAD6C\uACBD\uD574\uC694. \uC2DD\uB2F9 \uB300\uAE30\uC640 \uC1FC\uD551 \uC2DC\uAC04\uC740 \uC5EC\uC720\uB97C \uB450\uC138\uC694.",time:125,cost:55e3,season:"\uB2A6\uAC00\uC744\xB7\uACA8\uC6B8"},{id:"hongdae-yeonnam-table",area:"hongdae",title:"\uC5F0\uB0A8 \uC232\uAE38 \uB530\uB77C \uD0DC\uAD6D \uC74C\uC2DD \uBA39\uC73C\uB7EC",activity:"\uC0B0\uCC45\xB7\uB9DB\uC9D1",photo:"yeonnam-rail-garden.webp",subject:"\uACBD\uC758\uC120\uC232\uAE38 \uC5F0\uB0A8\uB3D9 \uAD6C\uAC04",stops:["gyeongui-line-forest-yeonnam","tuktuk-noodle-thai","cafe-layered-yeonnam"],summary:"\uD64D\uB300\uC785\uAD6C\uC5ED\uC5D0\uC11C \uC5F0\uB0A8\uB3D9 \uC232\uAE38\uC744 \uAC77\uACE0 \uD22D\uD22D\uB204\uB4E4\uD0C0\uC774\uC5D0\uC11C \uD568\uAED8 \uC2DD\uC0AC\uD574\uC694. \uAC19\uC740 \uACE8\uBAA9 \uB808\uC774\uC5B4\uB4DC\uC5D0\uC11C \uB514\uC800\uD2B8\uB85C \uB9C8\uBB34\uB9AC\uD574\uC694.",time:150,cost:65e3},{id:"anguk-hanok-modern",area:"anguk",title:"\uD55C\uC625\uC5D0\uC11C \uB9CC\uB098 \uC0BC\uCCAD\uB85C \uBBF8\uC220\uAD00\uAE4C\uC9C0",activity:"\uC804\uC2DC\xB7\uCE74\uD398",photo:"anguk-mmca-exterior.webp",subject:"\uAD6D\uB9BD\uD604\uB300\uBBF8\uC220\uAD00 \uC11C\uC6B8 \uC678\uAD00",stops:["onion-anguk","bukchon-culture-center","mmca-seoul"],summary:"\uC5B4\uB2C8\uC5B8 \uC548\uAD6D\uC5D0\uC11C \uB9CC\uB098 \uACC4\uB3D9\uAE38\uC758 \uBD81\uCD0C\uBB38\uD654\uC13C\uD130\uB97C \uB458\uB7EC\uBCF4\uACE0, \uC0BC\uCCAD\uB85C\uC758 \uAD6D\uB9BD\uD604\uB300\uBBF8\uC220\uAD00 \uC11C\uC6B8\uB85C \uAC78\uC5B4\uC694. \uC13C\uD130\uC758 \uC815\uAE30 \uD734\uBB34\uC640 \uBBF8\uC220\uAD00 \uC804\uC2DC \uC77C\uC815\uC740 \uBC29\uBB38 \uC804\uC5D0 \uD655\uC778\uD574\uC694.",time:160,cost:35e3}];var Ge=[{file:"yeonnam-gyeongui-forest.webp",region:"\uC5F0\uB0A8",place:"\uACBD\uC758\uC120\uC232\uAE38 \uC5F0\uB0A8\uB3D9 \uAD6C\uAC04",caption:"\uC5F0\uB0A8\uB3D9 \uACBD\uC758\uC120\uC232\uAE38\uC758 \uBB3C\uAE38\uACFC \uC591\uC606 \uC0B0\uCC45\uB85C",title:"Yeonnam-dong Gyeongui Line Forest Park (1).jpg",author:"Korea Tourism Organization, Lee Bumsu",credit:"\uC0AC\uC9C4 \uC81C\uACF5 \uD55C\uAD6D\uAD00\uAD11\uACF5\uC0AC Lee Bumsu",dateTaken:"2018-05",sourceUrl:"https://commons.wikimedia.org/wiki/File:Yeonnam-dong_Gyeongui_Line_Forest_Park_(1).jpg",originalUrl:"https://upload.wikimedia.org/wikipedia/commons/9/93/Yeonnam-dong_Gyeongui_Line_Forest_Park_%281%29.jpg",license:"\uACF5\uACF5\uB204\uB9AC \uC81C1\uC720\uD615 (KOGL Type 1)",licenseUrl:"https://www.kogl.or.kr/info/licenseType1.do",changes:"\uC6D0\uBCF8\uC744 \uAC00\uB85C 640px\uB85C \uCD95\uC18C\uD558\uACE0 WebP\uB85C \uBCC0\uD658",width:640,height:427},{file:"seongsu-seoul-forest.webp",region:"\uC131\uC218",place:"\uC11C\uC6B8\uC232",caption:"\uC5EC\uB984 \uC11C\uC6B8\uC232\uC5D0\uC11C \uB098\uBB34 \uC0AC\uC774\uB85C \uC774\uC5B4\uC9C0\uB294 \uD3EC\uC7A5 \uC0B0\uCC45\uAE38",title:"Seoul Forest Walk Path.jpg",author:"Qhairy",credit:"Qhairy / Wikimedia Commons",dateTaken:"2026-06-21",sourceUrl:"https://commons.wikimedia.org/wiki/File:Seoul_Forest_Walk_Path.jpg",originalUrl:"https://upload.wikimedia.org/wikipedia/commons/e/e8/Seoul_Forest_Walk_Path.jpg",license:"CC BY 4.0",licenseUrl:"https://creativecommons.org/licenses/by/4.0/",changes:"\uC138\uB85C \uC6D0\uBCF8\uC744 \uAC00\uB85C \uAD6C\uB3C4\uB85C \uC798\uB77C \uAC00\uB85C 640px\uB85C \uCD95\uC18C\uD558\uACE0 WebP\uB85C \uBCC0\uD658",width:640,height:400},{file:"anguk-craft-museum.webp",region:"\uC548\uAD6D",place:"\uC11C\uC6B8\uACF5\uC608\uBC15\uBB3C\uAD00",caption:"\uC11C\uC6B8\uACF5\uC608\uBC15\uBB3C\uAD00 \uC678\uAD00\uACFC \uC55E\uB9C8\uB2F9",title:"Seoul Museum of Craft Art.jpg",author:"*Youngjin",credit:"*Youngjin / Wikimedia Commons",dateTaken:"2024-11-22",sourceUrl:"https://commons.wikimedia.org/wiki/File:Seoul_Museum_of_Craft_Art.jpg",originalUrl:"https://upload.wikimedia.org/wikipedia/commons/b/b3/Seoul_Museum_of_Craft_Art.jpg",license:"CC BY-SA 4.0",licenseUrl:"https://creativecommons.org/licenses/by-sa/4.0/",changes:"\uC6D0\uBCF8\uC744 \uAC00\uB85C 640px\uB85C \uCD95\uC18C\uD558\uACE0 WebP\uB85C \uBCC0\uD658. \uC774 \uC0AC\uC9C4\uC758 \uD30C\uC0DD \uD30C\uC77C\uC5D0\uB3C4 CC BY-SA 4.0 \uC801\uC6A9",width:640,height:480},{file:"seongsu-yeonmujang.webp",region:"\uC131\uC218",place:"\uC131\uC218\uC5F0\uBC29 \uC778\uADFC \uC5F0\uBB34\uC7A5\uAE38",caption:"\uC5F0\uBB34\uC7A5\uAE38\uC744 \uB530\uB77C \uC774\uC5B4\uC9C4 \uC131\uC218\uC758 \uC0C1\uC810\uACFC \uB3C4\uB85C",title:"\uC131\uC218 \uC5F0\uBB34\uC7A5\uAE38 \uAC70\uB9AC1.jpg",author:"Tjwlgns",credit:"Tjwlgns / Wikimedia Commons",dateTaken:"2026-05-23",sourceUrl:"https://commons.wikimedia.org/wiki/File:%EC%84%B1%EC%88%98_%EC%97%B0%EB%AC%B4%EC%9E%A5%EA%B8%B8_%EA%B1%B0%EB%A6%AC1.jpg",originalUrl:"https://upload.wikimedia.org/wikipedia/commons/f/f8/%EC%84%B1%EC%88%98_%EC%97%B0%EB%AC%B4%EC%9E%A5%EA%B8%B8_%EA%B1%B0%EB%A6%AC1.jpg",license:"CC BY 4.0",licenseUrl:"https://creativecommons.org/licenses/by/4.0/",changes:"\uC0AC\uC9C4 \uBE44\uC728\uC744 \uC720\uC9C0\uD574 \uAC00\uB85C 720px\uB85C \uCD95\uC18C\uD558\uACE0 WebP\uB85C \uBCC0\uD658",width:720,height:540},{file:"yeonnam-rail-garden.webp",region:"\uC5F0\uB0A8",place:"\uACBD\uC758\uC120\uC232\uAE38 \uC5F0\uB0A8\uB3D9 \uAD6C\uAC04",caption:"\uC5F0\uB0A8\uB3D9 \uACBD\uC758\uC120\uC232\uAE38\uC758 \uBB3C\uAC00\uC640 \uC0B0\uCC45\uB85C",title:"Yeonnam-dong Gyeongui Line Forest Park (2).jpg",author:"Korea Tourism Organization, Lee Bumsu",credit:"\uC0AC\uC9C4 \uC81C\uACF5 \uD55C\uAD6D\uAD00\uAD11\uACF5\uC0AC Lee Bumsu",dateTaken:"2018-05",sourceUrl:"https://commons.wikimedia.org/wiki/File:Yeonnam-dong_Gyeongui_Line_Forest_Park_(2).jpg",originalUrl:"https://upload.wikimedia.org/wikipedia/commons/4/45/Yeonnam-dong_Gyeongui_Line_Forest_Park_%282%29.jpg",license:"\uACF5\uACF5\uB204\uB9AC \uC81C1\uC720\uD615 (KOGL Type 1)",licenseUrl:"https://www.kogl.or.kr/info/licenseType1.do",changes:"\uC0AC\uC9C4 \uBE44\uC728\uC744 \uC720\uC9C0\uD574 \uAC00\uB85C 768px\uB85C \uCD95\uC18C\uD558\uACE0 WebP\uB85C \uBCC0\uD658",width:768,height:512},{file:"anguk-mmca-exterior.webp",region:"\uC548\uAD6D",place:"\uAD6D\uB9BD\uD604\uB300\uBBF8\uC220\uAD00 \uC11C\uC6B8",caption:"\uC0BC\uCCAD\uB85C \uCABD\uC5D0\uC11C \uBCF8 \uAD6D\uB9BD\uD604\uB300\uBBF8\uC220\uAD00 \uC11C\uC6B8 \uC678\uAD00",title:"MMCA Seoul.jpg",author:"\uC11C\uC6B8\uC5F0\uAD6C\uC6D0",credit:"\uC11C\uC6B8\uC5F0\uAD6C\uC6D0 / \uC0AC\uC9C4\uC73C\uB85C \uBCF8 \uC11C\uC6B8",dateTaken:"2020-02-18",sourceUrl:"https://commons.wikimedia.org/wiki/File:MMCA_Seoul.jpg",originalUrl:"https://upload.wikimedia.org/wikipedia/commons/a/a9/MMCA_Seoul.jpg",license:"CC BY 2.0 KR (\uC6D0\uBCF8 \uC0AC\uC9C4 \uD45C\uAE30)",licenseUrl:"https://creativecommons.org/licenses/by/2.0/kr/",changes:"\uC0AC\uC9C4 \uBE44\uC728\uC744 \uC720\uC9C0\uD574 \uAC00\uB85C 768px\uB85C \uCD95\uC18C\uD558\uACE0 WebP\uB85C \uBCC0\uD658",width:768,height:512,creatorSourceUrl:"https://data.si.re.kr/node/63220",filePageLicenseUrl:"https://creativecommons.org/licenses/by/4.0/"},{file:"seongsu-forest-deer.webp",region:"\uC131\uC218",place:"\uC11C\uC6B8\uC232",caption:"2026\uB144 6\uC6D4 \uC11C\uC6B8\uC232\uC5D0\uC11C \uCC0D\uC740 \uAF43\uC0AC\uC2B4",title:"Sika Deer - Seoul Forest (1).jpg",author:"Drcbrothephotographer",credit:"Drcbrothephotographer / Wikimedia Commons",dateTaken:"2026-06-06",sourceUrl:"https://commons.wikimedia.org/wiki/File:Sika_Deer_-_Seoul_Forest_(1).jpg",originalUrl:"https://upload.wikimedia.org/wikipedia/commons/9/91/Sika_Deer_-_Seoul_Forest_%281%29.jpg",license:"CC BY 4.0",licenseUrl:"https://creativecommons.org/licenses/by/4.0/",changes:"\uC0AC\uC9C4 \uBE44\uC728\uC744 \uC720\uC9C0\uD574 \uAC00\uB85C 768px\uB85C \uCD95\uC18C\uD558\uACE0 WebP\uB85C \uBCC0\uD658",width:768,height:576},{file:"gangseo-botanic-skywalk.webp",region:"\uAC15\uC11C",place:"\uC11C\uC6B8\uC2DD\uBB3C\uC6D0",caption:"\uC11C\uC6B8\uC2DD\uBB3C\uC6D0 \uC628\uC2E4\uC758 \uC2A4\uCE74\uC774\uC6CC\uD06C",title:"\uC11C\uC6B8\uC2DD\uBB3C\uC6D0 \uC2A4\uCE74\uC774\uC6CC\uD06C.jpg",author:"Tjwlgns",credit:"\uC0AC\uC9C4 Tjwlgns",dateTaken:"2026-05-23",sourceUrl:"https://commons.wikimedia.org/wiki/File:%EC%84%9C%EC%9A%B8%EC%8B%9D%EB%AC%BC%EC%9B%90_%EC%8A%A4%EC%B9%B4%EC%9D%B4%EC%9B%8C%ED%81%AC.jpg",originalUrl:"https://upload.wikimedia.org/wikipedia/commons/0/04/%EC%84%9C%EC%9A%B8%EC%8B%9D%EB%AC%BC%EC%9B%90_%EC%8A%A4%EC%B9%B4%EC%9D%B4%EC%9B%8C%ED%81%AC.jpg",license:"CC BY 4.0",licenseUrl:"https://creativecommons.org/licenses/by/4.0/",changes:"\uC6D0\uBCF8\uC744 \uAC00\uB85C 1200px\uB85C \uCD95\uC18C\uD558\uACE0 WebP\uB85C \uBCC0\uD658",width:1200,height:900}];var Wa={home:'<path d="m3 10 9-7 9 7v11h-6v-7H9v7H3z"/>',search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4.5 4.5"/>',map:'<path d="m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16m6-14v16"/>',pin:'<path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.4"/>',ig:'<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.3" cy="6.8" r=".85" fill="currentColor" stroke="none"/>',chevron:'<path d="m9 5 7 7-7 7"/>',down:'<path d="m6 9 6 6 6-6"/>',x:'<path d="m6 6 12 12M18 6 6 18"/>',shop:'<path d="M4 10h16l-1 10H5L4 10Zm4 0V8a4 4 0 0 1 8 0v2"/>',popup:'<path d="M3 8l2-4h14l2 4-1 4c-1 .8-2 .8-3 0-1.4 1-2.6 1-4 0-1.4 1-2.6 1-4 0-1.4 1-2.6 1-4 0l-2-4Zm2 5v7h14v-7"/>',cafe:'<path d="M4 9h13v5c0 4-3 6-6 6s-7-2-7-6V9Zm13 1h2a2.5 2.5 0 0 1 0 5h-2M8 4v2m4-3v3"/>',culture:'<path d="m3 8 9-5 9 5H3Zm2 11h14M7 10v6m5-6v6m5-6v6M3 21h18"/>',walk:'<path d="M12 2 6 10h3l-5 6h7v5h2v-5h7l-5-6h3L12 2Z"/>',food:'<path d="M4 3v5a3 3 0 0 0 6 0V3M7 3v18m12 0V3c-4 2-5 9 0 9"/>',other:'<circle cx="12" cy="12" r="7"/>',all:'<path d="M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h7v7h-7z"/>',heart:'<path d="M20.8 5.9c-2.5-2.8-6.2-2.3-8.8.7-2.6-3-6.3-3.5-8.8-.7-2.3 3 .1 6.3 1.7 8L12 21l7.1-7.1c1.6-1.7 4-5 1.7-8Z"/>',bookmark:'<path d="M6 4h12v17l-6-4-6 4z"/>',book:'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 3v18m3-12h5m-5 4h4"/>',route:'<circle cx="5" cy="6" r="2.5"/><circle cx="19" cy="18" r="2.5"/><path d="M8 6h7a3 3 0 0 1 0 6H9a3 3 0 0 0 0 6h7"/>',sparkle:'<path d="m13 3 2.1 5.9L21 11l-5.9 2.1L13 19l-2.1-5.9L5 11l5.9-2.1L13 3ZM4.5 15.5v5m-2.5-2.5h5"/>',plus:'<path d="M12 5v14M5 12h14"/>',minus:'<path d="M5 12h14"/>',aim:'<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/>',link:'<path d="M10 13a4 4 0 0 0 6 0l3-3a4 4 0 1 0-6-6l-2 2m3 5a4 4 0 0 0-6 0l-3 3a4 4 0 1 0 6 6l2-2"/>',check:'<path d="m4 12 5 5L20 6"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',camera:'<path d="M3 7h4l2-3h6l2 3h4v13H3z"/><circle cx="12" cy="13" r="4"/>',pen:'<path d="m4 16-1 5 5-1L20 8l-4-4L4 16Zm9-9 4 4"/>',share:'<path d="M12 15V3m-4 4 4-4 4 4M5 12v8h14v-8"/>',calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/>',arrow:'<path d="M4 12h15m-6-6 6 6-6 6"/>',list:'<path d="M8 6h12M8 12h12M8 18h12M4 6h.1M4 12h.1M4 18h.1"/>',external:'<path d="M13 3h8v8m0-8L10 14m-2-9H4v15h15v-4"/>',up:'<path d="m6 15 6-6 6 6"/>',trash:'<path d="M3 6h18M9 6V4h6v2M5 6l1 15h12l1-15M10 10v7m4-7v7"/>',lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',layers:'<path d="m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5m-18 4 9 5 9-5"/>',back:'<path d="m14 5-7 7 7 7"/>',image:'<rect x="3" y="3" width="18" height="18" rx="3"/><path d="m4 17 5-5 4 4 3-3 4 4"/><circle cx="15.5" cy="8" r="1.3"/>'},S=(e,t=20)=>'<svg aria-hidden="true" width="'+t+'" height="'+t+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">'+(Wa[e]||Wa.pin)+"</svg>",h=e=>String(e!=null?e:"").replace(/[&<>"']/g,t=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[t]),O=h,ut=e=>{try{let t=new URL(e);return t.protocol==="https:"&&!t.username&&!t.password?t.href:""}catch(t){return""}},T=(e,t)=>ut(e)?'<a class="textlink" data-ext href="'+O(ut(e))+'">'+h(t)+S("external",14)+"</a>":"";var Fs={shop:"#ab4367",cafe:"#a25d36",popup:"#6e5292",culture:"#5c6395",walk:"#467560",food:"#a64b42",other:"#615462"},pt=111200,_e=class{constructor(t,a){var o,i,r;this.el=t,Object.assign(this,a),this.data=((o=window.DanduriMaps)==null?void 0:o[this.area])||((i=window.DanduriMaps)==null?void 0:i.seoul);let s=this.start||((r=this.data)==null?void 0:r.center);this.pose=this.pose||{lng:s[0],lat:s[1],scale:3.5},this.canvas=t.querySelector("canvas"),this.markers=t.querySelector(".markers"),this.pointers=new Map,this.listeners=new AbortController;for(let l of["pointerdown","pointermove","pointerup","pointercancel"])t.addEventListener(l,c=>this.pointer(c),{signal:this.listeners.signal});t.addEventListener("wheel",l=>{l.ctrlKey&&(l.preventDefault(),this.zoom(l.deltaY>0?1.2:.83))},{passive:!1,signal:this.listeners.signal}),this.resized=new ResizeObserver(()=>this.paint()),this.resized.observe(t),this.paint()}destroy(){this.resized.disconnect(),this.listeners.abort()}zoom(t){var a;this.pose.scale=Math.min(this.data===((a=window.DanduriMaps)==null?void 0:a.seoul)?90:12,Math.max(.65,this.pose.scale*t)),this.paint()}recenter(t){this.pose.lng=t.lng,this.pose.lat=t.lat,this.bound(),this.paint()}bound(){var a;let t=(a=this.data)==null?void 0:a.bbox;t&&(this.pose.lng=Math.min(t[2],Math.max(t[0],this.pose.lng)),this.pose.lat=Math.min(t[3],Math.max(t[1],this.pose.lat)))}local(t){let a=this.el.getBoundingClientRect();return[t.clientX-a.left,t.clientY-a.top]}pointer(t){if(t.type==="pointerdown"){if(t.target.closest("button,a"))return;this.el.setPointerCapture(t.pointerId),this.pointers.set(t.pointerId,this.local(t)),this.moved=!1,this.pinch=0;return}let a=this.pointers.get(t.pointerId);if(!a)return;let s=this.local(t);if(t.type==="pointermove"){if(this.pointers.size>=2){let o=[...this.pointers.entries()].find(([r])=>r!==t.pointerId)[1],i=Math.hypot(o[0]-s[0],o[1]-s[1]);this.pinch>0&&i>10&&this.zoom(this.pinch/i),this.pinch=i,this.moved=!0}else{let o=s[0]-a[0],i=s[1]-a[1];(o||i)&&(this.pose.lng-=o*this.pose.scale/this.lon,this.pose.lat+=i*this.pose.scale/pt,this.moved=!0,this.bound(),this.paint())}this.pointers.set(t.pointerId,s)}else this.pointers.delete(t.pointerId),this.pinch=0,t.type==="pointerup"&&!this.moved&&this.onMapPoint&&this.onMapPoint({lng:this.pose.lng+(s[0]-this.w/2)*this.pose.scale/this.lon,lat:this.pose.lat-(s[1]-this.h/2)*this.pose.scale/pt})}paint(){var j,v,I,M,P;let t=this.el.clientWidth,a=this.el.clientHeight;if(t<5||a<5)return;this.w=t,this.h=a,this.lon=pt*Math.cos(this.pose.lat*Math.PI/180);let s=Math.min(devicePixelRatio||1,2),o=this.canvas;(o.width!==Math.round(t*s)||o.height!==Math.round(a*s))&&(o.width=Math.round(t*s),o.height=Math.round(a*s));let i=o.getContext("2d");i.setTransform(s,0,0,s,0,0),i.fillStyle="#f1ebe2",i.fillRect(0,0,t,a);let{lng:r,lat:l,scale:c}=this.pose,p=this.lon,d=g=>(g-r)*p/c+t/2,y=g=>(l-g)*pt/c+a/2;if(this.data){if(!this.data.geomBounds){this.data.geomBounds={};for(let[A,L]of Object.entries(this.data.layers))this.data.geomBounds[A]=L.map(V=>{let ee=1/0,D=1/0,oe=-1/0,W=-1/0;for(let te of V)ee=Math.min(ee,te[0]),oe=Math.max(oe,te[0]),D=Math.min(D,te[1]),W=Math.max(W,te[1]);return[ee,D,oe,W]})}let g=(A,L,V,ee)=>{let D=this.data.layers[A]||[],oe=this.data.geomBounds[A]||[];i.beginPath(),D.forEach((W,te)=>{let re=oe[te];if(!(!W.length||d(re[0])>t+10||d(re[2])<-10||y(re[3])>a+10||y(re[1])<-10)){i.moveTo(d(W[0][0]),y(W[0][1]));for(let ie=1;ie<W.length;ie++)i.lineTo(d(W[ie][0]),y(W[ie][1]));L&&i.closePath()}}),L&&(i.fillStyle=L,i.fill("evenodd")),V&&(i.strokeStyle=V,i.lineWidth=ee,i.stroke())};i.lineCap="round",i.lineJoin="round",g("park","#cbdac3"),g("water","#b2d6d5"),g("river",null,"#abd0cc",2),g("building","#e4dbcf"),g("path",null,"#fdfaf3",1.65),g("road",null,"#dcd1c5",4.5),g("road",null,"#fffaf1",3.2),g("major",null,"#ddc5a8",7.1),g("major",null,"#fff0d0",5.1),i.setLineDash([4,3]),g("rail",null,"#b8abb0",1.35),i.setLineDash([])}((j=this.route)==null?void 0:j.length)>1&&(i.beginPath(),this.route.forEach((g,A)=>A?i.lineTo(d(g.lng),y(g.lat)):i.moveTo(d(g.lng),y(g.lat))),i.lineWidth=2.4,i.strokeStyle="#a13763",i.setLineDash([5,5]),i.stroke(),i.setLineDash([]));let b=this.places.map((g,A)=>({p:g,i:A,px:d(g.lng),py:y(g.lat)})).filter(g=>g.px>=-9&&g.px<=t+9&&g.py>=8&&g.py<=a-12),m=[],x=g=>m.some(A=>g[0]<A[2]&&g[2]>A[0]&&g[1]<A[3]&&g[3]>A[1]),C=[];b.sort((g,A)=>+(A.p.id===this.active)-+(g.p.id===this.active));for(let{p:g,i:A,px:L,py:V}of b){let ee=g.id===this.active,D=g.short||g.name,oe=t-L>=L?"right":"left",W=Math.min(112,D.length*10+12),te=oe==="right"?[L-14,V-23,L+16+W,V+10]:[L-16-W,V-23,L+14,V+10],re=ee||!x(te)&&m.length<4;m.push(re?te:[L-13,V-20,L+13,V+8]);let ie=(I=(v=this.route)==null?void 0:v.findIndex(tt=>tt.id===g.id))!=null?I:-1;C.push('<button type="button" aria-label="'+h(g.name)+' \uC9C0\uB3C4 \uD540" data-place="'+h(g.id)+'" class="marker '+(ee?"chosen ":"")+(re?"with-label ":"")+oe+'" style="left:'+L+"px;top:"+V+"px;--pin:"+Fs[g.group]+'"><i>'+(ie>=0?ie+1:S(g.group,15))+"</i>"+(re?"<span>"+h(D)+"</span>":"")+"</button>")}i.textAlign="center",i.strokeStyle="rgba(249,245,235,.94)",i.lineWidth=3;for(let g of((M=this.data)==null?void 0:M.labels)||[]){let A=d(g.lng),L=y(g.lat);if(A<26||A>t-26||L<16||L>a-32||!g.name||g.name.length>19)continue;let V=[A-g.name.length*4.8,L-9,A+g.name.length*4.8,L+5];if(!x(V)&&(m.push(V),i.font="500 10px sans-serif",i.fillStyle="#756d65",i.strokeText(g.name,A,L),i.fillText(g.name,A,L),m.length>28))break}this.markers.innerHTML=C.reverse().join(""),(P=this.onPose)==null||P.call(this,this.pose)}};var se="https://ohu-collect-seoul.pithyemu2.chatgpt.site",k=e=>document.querySelector(e),Ue=k("#page"),F=k("#sheet"),we=k("#sheet-body"),pe=Ea,f=_t(),Hs=[["home","홈","home"],["events","둘러보기","search"],["saved","\uC800\uC7A5","bookmark"],["plans","\uB370\uC774\uD2B8","route"]],Ze=["home","events","map","us","saved","plans","diary"],ss,os,ns=window.DanduriWeb?se:location.protocol==="https:"&&!window.DanduriNative&&!((os=(ss=window.webkit)==null?void 0:ss.messageHandlers)!=null&&os.danduri)||location.hostname==="127.0.0.1"||location.hostname==="localhost"?location.origin:se,n={tab:"home",area:"seongsu",filter:"all",selected:"",pose:null,map:null,importing:null,pin:null,shared:null,pick:null,dialogKey:""},Qt=new Map,Ve=()=>[...new Map([...pe,...f.pins,...f.directory,...Qt.values()].map(e=>[e.id,e])).values()],U=e=>pe.find(t=>t.id===e)||f.pins.find(t=>t.id===e)||f.directory.find(t=>t.id===e)||Qt.get(e)||ga(e),_=e=>{var t;return((t=G[e])==null?void 0:t.name)||"\uC11C\uC6B8"};function vt(e){e&&(be(e.id)||isPublicPlace(e.id))&&!f.directory.some(t=>t.id===e.id)&&f.directory.push(e)}function Xt(e,t=""){var l;let a=U(t)||f.saved.map(U).find(c=>(c==null?void 0:c.area)===e),s=(l=G[e])==null?void 0:l.center,o=a||(s?{lng:s[0],lat:s[1]}:null),i=$().filter(c=>Dt(c,e)&&(!o||Q(c,o)<3800)),r=o?i.sort((c,p)=>Q(o,c)-Q(o,p)).slice(0,55):i.slice(0,55);return[...new Map([...r,...Ve()].map(c=>[c.id,c])).values()]}var ht=new Map;function Ya(e){if(!ht.has(e)){let t=new Promise((a,s)=>{let o=document.createElement("script");o.src=e,o.onload=a,o.onerror=()=>{ht.delete(e),o.remove(),s(Error("\uC9C0\uB3C4 \uD30C\uC77C\uC744 \uC5F4 \uC218 \uC5C6\uC5B4\uC694. \uC5F0\uACB0 \uD6C4 \uC9C0\uB3C4\uB97C \uB2E4\uC2DC \uC5F4\uC5B4 \uC8FC\uC138\uC694."))},document.head.append(o)});ht.set(e,t)}return ht.get(e)}async function ls(e){var t,a;(t=window.DanduriMaps)!=null&&t.seongsu||await Ya("./maps.js"),e&&!((a=window.DanduriMaps)!=null&&a.seoul)&&await Ya("./search/seoul-map.js")}var zt=0,De=()=>{var e;return((e=crypto.randomUUID)==null?void 0:e.call(crypto))||Date.now().toString(36)+Math.random().toString(36).slice(2)},fe=()=>{let e=new Date;return[e.getFullYear(),String(e.getMonth()+1).padStart(2,"0"),String(e.getDate()).padStart(2,"0")].join("-")},u=(e,t,a="secondary",s="",o="")=>'<button type="button" class="'+a+'" data-act="'+e+'" data-id="'+O(o)+'">'+(s?S(s,17):"")+h(t)+"</button>",kt=(e,t,a,s="",o=!1)=>'<button type="button" class="iconbtn '+(o?"marked":"")+'" data-act="'+e+'" data-id="'+O(s)+'" aria-label="'+O(t)+'" '+(e==="save"?'aria-pressed="'+o+'"':"")+">"+S(a,18)+"</button>",$e=(e,t="",a="")=>'<div class="heading"><div>'+(a?'<p class="eyebrow">'+h(a)+"</p>":"")+"<h1>"+h(e)+"</h1></div>"+t+"</div>",ue=(e,t="")=>'<div class="section-head"><h2>'+h(e)+"</h2><small>"+h(t)+"</small></div>",zs=e=>n.area===e?" active":"",Y=(e,t)=>e.find(a=>a.id===t),N=e=>{let t=k("#toast");t.textContent=e,t.classList.add("show"),clearTimeout(N.timer),N.timer=setTimeout(()=>t.classList.remove("show"),2700)},z=e=>{let t=k("#error");t?t.textContent=e:N(e)},Me='<p id="error" class="status-error" role="alert"></p>',Oe=()=>{try{return lt(f),!0}catch(e){return Object.assign(f,_t()),z((e==null?void 0:e.name)==="QuotaExceededError"?"\uAE30\uAE30 \uC800\uC7A5 \uACF5\uAC04\uC774 \uBD80\uC871\uD574\uC694.":e.message||"\uAE30\uAE30 \uC800\uC7A5 \uACF5\uAC04\uC744 \uD655\uC778\uD574 \uC8FC\uC138\uC694."),!1}};function E(e,t,a=""){n.dialogKey=a,we.innerHTML='<div class="sheet-head"><h2 id="sheet-title">'+h(e)+"</h2>"+kt("close","\uB2EB\uAE30","x")+'</div><div class="sheet-content">'+t+"</div>",F.setAttribute("aria-labelledby","sheet-title"),F.dataset.view=a,placeSheetFooter(a),F.open||F.showModal(),F.scrollTop=0,we.scrollTop=0,(document.activeElement instanceof HTMLInputElement||document.activeElement instanceof HTMLTextAreaElement)&&document.activeElement.blur()}var Se=()=>{F.open&&F.close()},He=[];function H(e,t=!0){var a,s;if(window.DanduriNative&&t&&e!==n.tab&&(He.push(n.tab),He.length>24&&He.shift()),t&&Ze.includes(e)&&location.hash!=="#"+e){let o=window.DanduriNative||(s=(a=window.webkit)==null?void 0:a.messageHandlers)!=null&&s.danduri?"replaceState":"pushState";try{history[o](null,"",location.pathname+"#"+e)}catch(i){}}Se(),n.tab=e,n.pin=null,q(),window.scrollTo({top:0,behavior:"instant"}),coupleState?.signed&&["saved","plans","us"].includes(e)&&refreshCouple()}function Ee(e){Object.hasOwn(G,e)&&(n.area=e,n.mapped=null,n.pose=null,n.selected="",n.filter="all")}function Jt(e){n.selected=e.id,e.area!==n.area&&Ee(e.area),n.selected=e.id}function cs(e){return e.event&&e.event.start<=fe()&&fe()<=e.event.end?e.event:null}var ds=(e,t)=>st(e,t,fe());function ea(e){return e.photoFile?Ge.find(t=>t.file===e.photoFile):Ge.find(t=>t.file.startsWith(e.area==="seongsu"?"seongsu":e.area==="hongdae"?"yeonnam":"anguk")&&(e.name==="\uC11C\uC6B8\uC232"&&t.place==="\uC11C\uC6B8\uC232"||e.name.includes("\uACBD\uC758\uC120\uC232\uAE38")&&t.place.includes("\uACBD\uC758\uC120\uC232\uAE38")||e.name==="\uC11C\uC6B8\uACF5\uC608\uBC15\uBB3C\uAD00"&&t.place==="\uC11C\uC6B8\uACF5\uC608\uBC15\uBB3C\uAD00"))}function Ws(e){let t=ea(e);return'<span class="tile '+O(e.group)+'">'+(t?'<img src="./photos/'+O(t.file)+'" alt="'+O(t.caption)+'">':S(e.group,23))+"</span>"}function wt(e){let t=f.saved.includes(e.id),a=cs(e);return'<article class="place-row">'+Ws(e)+'<button class="row-main" data-act="detail" data-id="'+O(e.id)+'"><strong>'+h(he(e))+'</strong><span class="meta">'+h((a?a.kind==="exhibition"?"\uC804\uC2DC \uC911":"\uD31D\uC5C5 \uC9C4\uD589 \uC911":e.categoryLabel||le[e.group])+" \xB7 "+(e.address||"\uC9C1\uC811 \uCC0D\uC740 \uD540"))+"</span></button>"+kt("save",t?"\uC800\uC7A5 \uD574\uC81C":"\uC7A5\uC18C \uC800\uC7A5","bookmark",e.id,t)+"</article>"}var Ys=()=>'<div class="map-head-actions"><button class="area search-trigger" data-act="search" aria-label="\uC7A5\uC18C \uAC80\uC0C9">'+S("search",16)+'</button><button class="area" data-act="areas">'+S("pin",14)+h(_(n.area))+S("down",13)+"</button></div>";const analysisBridge = () => window.DanduriNative || window.DanduriWeb;

let coupleState = null;
let coupleBusy = false;
let coupleRefreshPending;
let coupleError = false;
let coupleLastRefresh = 0;
let coupleId = 0;
let coupleMonth = "";
let sharedPosts = null;
let sharedPostsSpace = "";
let sharedPostsError = false;
let sharedPostsRequest = 0;
const couplePending = new Map();
const placesBeingSaved = new Set();
window.danduriCoupleResult = (id, raw) => {
  try { couplePending.get(id)?.(JSON.parse(raw)); }
  catch { couplePending.get(id)?.({error:"공동 공간에 연결할 수 없어요."}); }
};
function coupleRequest(payload) {
  if (window.DanduriWeb) return window.DanduriWeb.coupleRequest(payload);
  if (!window.DanduriNative?.coupleRequest || !window.DanduriNative.remoteAnalysisAvailable()) {
    return Promise.resolve({error:"공동 공간은 연결된 앱에서 사용할 수 있어요."});
  }
  return new Promise(resolve => {
    const id = ++coupleId;
    const finish = value => { clearTimeout(timer); couplePending.delete(id); resolve(value); };
    const timer = setTimeout(() => finish({error:"연결이 지연되고 있어요."}), 90_000);
    couplePending.set(id, finish);
    window.DanduriNative.coupleRequest(id,payload?JSON.stringify(payload):null);
  });
}
function refreshCouple() {
  if (coupleRefreshPending) return coupleRefreshPending;
  coupleBusy=true;
  coupleRefreshPending=refreshCoupleState().finally(()=>{
    coupleBusy=false;
    coupleRefreshPending=null;
  });
  return coupleRefreshPending;
}
async function refreshAfterChange() {
  await coupleRefreshPending;
  return refreshCouple();
}
async function refreshCoupleState() {
  const previous=coupleState;
  const awaitingPartner=F.open && n.dialogKey==="couplePartner" && Boolean(k("#couple-invite"));
  const state=await Promise.resolve().then(()=>coupleRequest()).catch(()=>null);
  coupleBusy=false;
  coupleLastRefresh=Date.now();
  coupleError=!state || typeof state.signed!=="boolean";
  if(!coupleError) {
    if(coupleState?.signed && !state.signed) {
      sharedPosts=null;sharedPostsSpace="";eventsData=null;
      Se();showWelcome(true);
      N("로그인이 만료됐어요. 다시 로그인해 주세요.");
    }
    if (previous?.space?.id && previous.space.id!==state.space?.id &&
        F.open && ["sharedSpace","sharedShelf","sharedPosts","sharedPost","sharedCalendar","sharedMemories",
          "savedMap","couplePlace","couplePlan","memory","pickPlan","recommendSavedPlace"].includes(n.dialogKey)) Se();
    coupleState=state;
    for(const place of accountPlaces()) if(!U(place.id)) ta(place);
  }
  if(n.tab==="saved") $s();
  if (F.open && n.dialogKey==="sharedShelf") updateSharedShelf();
  if (!coupleError && F.open && n.dialogKey==="sharedCalendar") openSharedCalendar();
  if(n.tab==="plans") Qs();
  if(n.tab==="us") Js();
  if(n.tab==="home") us();
  updateNotifications();
  if(awaitingPartner && !coupleError && state.space?.people?.length===2 &&
     F.open && n.dialogKey==="couplePartner" && k("#couple-invite")) {
    openCouplePartner();
    N("두 사람이 연결됐어요.");
  }
  if(n.dialogKey==="import" && F.open && (previous?.signed!==coupleState?.signed ||
     previous?.space?.id!==coupleState?.space?.id))qe();
  if(F.open && ["sharedSpace","sharedShelf","sharedPosts"].includes(n.dialogKey)) refreshSharedPosts();
}
function refreshVisibleCouple() {
  if(!document.hidden && navigator.onLine && coupleState?.signed &&
      (coupleError || Date.now()-coupleLastRefresh>2500)) refreshCouple();
}
window.danduriResume=refreshVisibleCouple;
document.addEventListener("visibilitychange",refreshVisibleCouple);
window.addEventListener("online",refreshVisibleCouple);
window.addEventListener("pageshow",event=>{if(event.persisted)refreshVisibleCouple();});
function coupleGate(label) {
  if(coupleState?.space?.people?.length===2) return "";
  if (coupleError) return '<p role="status" class="personal-empty">공동 정보를 불러오지 못했어요.</p>'+u("coupleRefresh","다시 시도","textlink");
  if (!coupleState) {
    if (!coupleBusy) refreshCouple();
    return '<p role="status" class="personal-empty">'+h(label)+'을 불러오는 중이에요. 처음에는 조금 걸릴 수 있어요.</p>';
  }
  return coupleState.signed ? u("couplePartner","연인 연결하기","secondary wide","heart")
    : u("openCoupleLogin","로그인","secondary wide","lock");
}
function staleCoupleNotice() {
  return coupleError ? '<p role="status" class="personal-empty">마지막으로 불러온 정보예요.</p>'+u("coupleRefresh","새로고침","textlink") : "";
}
let coupleInvite = "";
const socialNames = {kakao:"카카오",google:"Google",naver:"네이버"};
const socialOrder = Object.keys(socialNames);
let savedLoginDraft;
let coupleInviteSync;
const coupleInvitePath="/v1/social/couple-invitation";
async function inviteRequest(options={}) {
  const abort=new AbortController();
  const timeout=setTimeout(()=>abort.abort(),3000);
  try {
    const response=await fetch(coupleInvitePath,{...options,cache:"no-store",signal:abort.signal});
    return response.ok?await response.json():{};
  } catch {return {};}
  finally {clearTimeout(timeout);}
}
function persistCoupleInvite(code) {
  coupleInvite=code;
  try {
    if(code) sessionStorage.setItem("danduri:couple-invite",code);
    else sessionStorage.removeItem("danduri:couple-invite");
  } catch {}
  if(!window.DanduriWeb) return;
  const previous=coupleInviteSync||Promise.resolve();
  coupleInviteSync=previous.then(()=>inviteRequest(code?{
    method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({invite:code})
  }:{method:"DELETE"}));
}
async function restoreCoupleInvite() {
  if(coupleInvite || !window.DanduriWeb) return;
  if(coupleInviteSync)await coupleInviteSync;
  const saved=await inviteRequest();
  if(!coupleInvite && /^[a-f0-9]{48}$/.test(saved.invite||""))coupleInvite=saved.invite;
}
function showWelcome(visible) {
  k("#session-startup").hidden = true;
  k("#welcome").hidden = !visible;
  k(".phone").inert = visible;
  k('meta[name="theme-color"]').content="#fcfafb";
  window.DanduriNative?.setWelcomeChrome?.(false);
  if(visible) {
    document.body.classList.remove("auth-gate");
    loadWelcomeProviders();
  }
}
function saveLoginDraft() {
  if(n.dialogKey==="import") {
    savedLoginDraft=Ye();
    try { sessionStorage.setItem("danduri:auth-import",JSON.stringify(savedLoginDraft)); } catch {}
  }
}
function resumeLoginDraft() {
  let draft=savedLoginDraft;
  try {
    draft ||= JSON.parse(sessionStorage.getItem("danduri:auth-import"));
    sessionStorage.removeItem("danduri:auth-import");
  } catch {}
  savedLoginDraft=null;
  if(draft) me("",draft);
}
function socialButtons(providers) {
  return socialOrder.filter(p=>providers?.includes(p)).map(p=>{
    const label={google:"Google로 계속하기",kakao:"카카오 로그인",naver:"네이버 로그인"}[p];
    const content=p==="google"?'<img alt="" width="18" height="18" src="./auth-google.png"> '+label:
      '<img alt="" src="./auth-'+p+(p==="kakao"?".svg":".png")+'">';
    return '<button type="button" class="social-button '+p+'" aria-label="'+label+'" data-social="'+p+'">'+content+'</button>';
  }).join("");
}
let welcomeProviders;
async function loadWelcomeProviders() {
  const list=k("#welcome-providers");
  if(welcomeProviders) return;
  list.innerHTML='<p class="meta" role="status">로그인 방법을 불러오고 있어요.</p>';
  welcomeProviders=coupleRequest({action:"socialOptions"});
  const result=await welcomeProviders.catch(()=>null);
  const ready=Array.isArray(result?.providers) && result.providers.length>0;
  list.innerHTML=ready ? socialButtons(result.providers) :
    '<button type="button" class="secondary wide">로그인 방법 다시 불러오기</button>';
  if(!ready) {
    welcomeProviders=null;
    list.querySelector("button").onclick=loadWelcomeProviders;
  } else list.querySelectorAll("[data-social]").forEach(button=>button.onclick=()=>startProvider(button.dataset.social,false));
}
async function startProvider(provider, link) {
  if(coupleInviteSync) await coupleInviteSync;
  if(window.DanduriNative) {
    if(link) { Je("https://danduri-analysis-beta.onrender.com/together/"); return; }
    window.DanduriNative.startSocial?.(provider);
  } else location.assign("/v1/social/"+provider+"/start"+(link?"?mode=link":""));
}
async function openCoupleLogin(note="") {
  if(!coupleState?.signed) document.body.classList.add("auth-gate");
  showWelcome(false);
  saveLoginDraft();
  E("단둘이 시작하기",'<div class="social-list" id="social-list"><p role="status">로그인 방법을 불러오고 있어요.</p></div>'+
    (note?'<p role="status">'+h(note)+'</p>':'')+
    '<button type="button" class="textlink wide social-login-alt" id="password-entry">아이디로 로그인</button>',"socialLogin");
  k("#password-entry").onclick=()=>openPasswordLogin();
  const options=await coupleRequest({action:"socialOptions"});
  if(n.dialogKey!=="socialLogin" || !F.open) return;
  const list=k("#social-list");
  if(options?.error || options?.status==="unavailable") {
    list.innerHTML='<p role="status">로그인 방법을 불러오지 못했어요.</p><button type="button" class="secondary wide">다시 시도</button>';
    list.querySelector("button").onclick=()=>openCoupleLogin(note);
    return;
  }
  list.innerHTML=socialButtons(options?.providers) ||
    '<p role="status">이전에 만든 아이디로 로그인할 수 있어요.</p>';
  list.querySelectorAll("[data-social]").forEach(button=>button.onclick=()=>startProvider(button.dataset.social,false));
}
function openPasswordLogin(afterLogin) {
  if(!coupleState?.signed) document.body.classList.add("auth-gate");
  showWelcome(false);
  E("단둘이 로그인",'<form id="couple-form"><label class="field">아이디<input name="username" required autocomplete="username" maxlength="32" autocapitalize="none"></label>'+
    '<label class="field">비밀번호<input name="password" type="password" required autocomplete="current-password" maxlength="128"></label>'+
    '<button type="submit" class="primary wide">로그인</button><p role="status"></p></form>'+
    '<button type="button" class="textlink wide" id="social-entry">다른 로그인 방법</button>'+
    T(se+"/together/us.html","기존 계정 복구"),"coupleLogin");
  k("#social-entry").onclick=()=>openCoupleLogin();
  wireCoupleForm(form => ({action:"passwordLogin",username:form.elements.username.value.trim(),password:form.elements.password.value}),()=>{
    if(afterLogin)afterLogin();
    else if(coupleInvite)openCouplePartner(true);else resumeLoginDraft();
  });
}
async function finishSocial() {
  if(!coupleState?.signed) document.body.classList.add("auth-gate");
  showWelcome(false);
  const profile=await fetch("/v1/social/profile",{cache:"no-store"}).then(r=>r.json()).catch(()=>({}));
  if(!socialNames[profile.provider]) return openCoupleLogin("로그인 시간이 지났어요. 다시 시도해 주세요.");
  const linking=Boolean(profile.existing);
  const photo=profile.avatar?'<label class="choice"><input type="checkbox" name="avatar"> '+h(socialNames[profile.provider])+' 프로필 사진 사용</label>':'';
  E(linking?"로그인 방법 연결":"내 프로필 만들기",'<form id="social-finish">'+
    (linking?'<p>현재 단둘이 계정에 '+h(socialNames[profile.provider])+' 로그인을 추가해요.</p>':
      '<label class="field">닉네임<input name="nickname" required maxlength="20" autocomplete="nickname" value="'+O(profile.nickname)+'"></label>'+
      (profile.avatar?'<img class="social-avatar" alt="가져올 프로필 사진" src="'+O(profile.avatar)+'" referrerpolicy="no-referrer">':'')+
      photo)+
    '<p><a class="textlink" href="./social-policy.html#terms" target="_blank" rel="noopener">이용약관</a> · '+
    '<a class="textlink" href="./social-policy.html#privacy" target="_blank" rel="noopener">개인정보 처리방침</a></p>'+
    '<label class="choice"><input name="consent" required type="checkbox"> 이용약관과 개인정보 처리에 동의해요</label>'+
    '<button class="primary wide" type="submit">'+(linking?"연결하기":"가입하기")+'</button><p role="status"></p></form>'+
    (linking?"":'<button class="textlink wide" type="button" id="use-existing">기존 계정 사용하기</button>'),"socialProfile");
  if(!linking)k("#use-existing").onclick=()=>openPasswordLogin(openAccountManagement);
  const form=k("#social-finish");
  form.onsubmit=async event=>{
    event.preventDefault();
    const button=form.querySelector("button"), status=form.querySelector("[role=status]");
    button.disabled=true;
    status.textContent="확인하고 있어요…";
    try {
      const response=await fetch("/v1/social/finish",{method:"POST",cache:"no-store",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({consent:"2026-12-social-v1",nickname:form.elements.nickname?.value.trim(),
          useAvatar:Boolean(form.elements.avatar?.checked)})});
      const value=await response.json();
      if(response.status===401) {await openCoupleLogin("로그인 시간이 지났어요. 다시 시도해 주세요.");return;}
      if(!value.ok) throw Error(value.error==="already_linked" ?
        "이미 가입한 계정이에요. 카카오 로그인을 다시 눌러 주세요." : "연결을 완료하지 못했어요. 다시 시도해 주세요.");
      if(value.grant && /^[0-9a-f]{48}$/.test(value.grant)) {
        E("가입했어요",'<a class="primary wide" href="danduri-auth://return/session?code='+value.grant+'">단둘이 앱으로 돌아가기</a>',"socialReturn");
        return;
      }
      await afterSocialLogin(linking);
    } catch(error) {status.textContent=error.message;}
    finally {button.disabled=false;}
  };
}
async function afterSocialLogin(linking=false) {
  await refreshAfterChange();
  if(!coupleState?.signed || coupleError)
    return openCoupleLogin("로그인 연결을 확인하지 못했어요. 다시 시도해 주세요.");
  document.body.classList.remove("auth-gate");
  showWelcome(false);
  Se();
  if(linking) {openAccountManagement();return;}
  await restoreCoupleInvite();
  if(coupleState?.signed && coupleInvite) openCouplePartner(true);
  else {
    H("home");
    resumeLoginDraft();
  }
}
window.danduriSocialReturn=()=>afterSocialLogin();
async function openInitialScreen() {
  const startup=k("#session-startup"), retry=k(".session-retry");
  const status=startup.querySelector("[role=status]");
  startup.hidden=false;
  retry.hidden=true;
  k(".phone").inert=true;
  status.textContent="단둘이를 열고 있어요.";
  const slow=setTimeout(()=>{
    status.textContent="연결에 시간이 걸리고 있어요.";
    retry.hidden=false;
  }, 4000);
  k("#session-browse").onclick=()=>showWelcome(false);
  k("#session-retry").onclick=()=>openInitialScreen();
  await refreshCouple();
  clearTimeout(slow);
  if(startup.hidden)return;
  if(coupleState?.signed) {
    showWelcome(false);
    if(coupleState.space?.people?.length!==2)await restoreCoupleInvite();
    if(coupleInvite && !F.open) openCouplePartner(true);
  } else if(coupleError && navigator.onLine && (window.DanduriWeb || window.DanduriNative)) {
    status.textContent="연결을 확인해 주세요.";
    retry.hidden=false;
  } else showWelcome(navigator.onLine);
}
async function initWelcome() {
  const query=new URL(location.href).searchParams;
  if(/^#enroll=[A-Za-z0-9_-]{32,128}$/.test(location.hash))
    history.replaceState(null,"",location.pathname+location.search);
  try {
    const saved=sessionStorage.getItem("danduri:couple-invite");
    if(!coupleInvite && /^[a-f0-9]{48}$/.test(saved||""))coupleInvite=saved;
  } catch {}
  k("#welcome-login").onclick=()=>openPasswordLogin();
  if(query.has("social")) {
    const state=query.get("social");
    history.replaceState(null,"",location.pathname+location.hash);
    showWelcome(false);
    if(state==="continue") {await finishSocial();return;}
    if(state==="done") {await afterSocialLogin();return;}
    openCoupleLogin(state==="canceled"?"로그인이 취소됐어요.":"로그인을 완료하지 못했어요. 다시 시도해 주세요.");
    return;
  }
  if(F.open) {showWelcome(false);return;}
  await openInitialScreen();
}
F.addEventListener("close",()=>{
  if(F.open || !document.body.classList.contains("auth-gate"))return;
  document.body.classList.remove("auth-gate");
  if(!coupleState?.signed) showWelcome(true);
});
async function openAccountManagement() {
  E("계정과 로그인",'<p id="account-status" role="status">계정을 확인하고 있어요.</p>',"accountManagement");
  const [account,options]=await Promise.all([coupleRequest({action:"socialManage"}),coupleRequest({action:"socialOptions"})]);
  if(n.dialogKey!=="accountManagement" || !F.open)return;
  const methods=account?.providers || [];
  const controls=methods.map(p=>'<button type="button" class="textlink" data-unlink="'+O(p)+'">'+h(socialNames[p])+' 연결 해제</button>').join("");
  E("계정과 로그인",
    (account?.avatar?'<img class="social-avatar" alt="" src="'+O(account.avatar)+'" referrerpolicy="no-referrer">':'')+
    '<form id="couple-form"><label class="field">닉네임<input name="nickname" required maxlength="20" value="'+O(coupleState?.nickname || "")+'"></label>'+
    '<button type="submit" class="secondary wide">닉네임 저장</button><p role="status"></p></form>'+
    (account?.ok&&window.DanduriWeb?'<div class="social-list">'+socialButtons(options?.providers?.filter(p=>!methods.includes(p)))+'</div>':'')+
    controls+'<button type="button" id="account-logout" class="textlink wide">로그아웃</button>'+
    '<button type="button" id="account-close" class="textlink wide">계정 삭제</button>',"accountManagement");
  wireCoupleForm(form=>({action:"nickname",nickname:form.elements.nickname.value.trim()}),openAccountManagement);
  we.querySelectorAll("[data-social]").forEach(button=>button.onclick=()=>startProvider(button.dataset.social,true));
  we.querySelectorAll("[data-unlink]").forEach(button=>button.onclick=async()=>{
    if(!confirm(socialNames[button.dataset.unlink]+" 로그인 연결을 해제할까요?"))return;
    const reply=await coupleRequest({action:"socialUnlink",provider:button.dataset.unlink});
    if(reply?.ok)openAccountManagement();else N("로그인 방법을 한 가지 이상 남겨 주세요.");
  });
  k("#account-logout").onclick=logOutCouple;
  k("#account-close").onclick=()=>accountConfirmation(true);
}
async function logOutCouple() {
  const reply=await coupleRequest({action:"logout"});
  if(!reply?.ok) {N("로그아웃하지 못했어요.");return;}
  coupleState=null;sharedPosts=null;sharedPostsSpace="";eventsData=null;
  persistCoupleInvite("");
  Se();showWelcome(true);await refreshAfterChange();
}
function accountConfirmation(remove) {
  const label=remove?"계정 삭제":"연결 해제";
  E(label,'<p>'+h(remove?"커플 연결을 먼저 해제해 주세요. 삭제한 계정은 복구할 수 없어요.":"지금 공간의 기록은 연결을 해제하면 보관함으로 이동해요.")+'</p>'+
    '<form id="couple-form"><label class="field">'+label+' 입력<input name="confirmation" required autocomplete="off"></label>'+
    '<button type="submit" class="secondary wide">'+label+'</button><p role="status"></p></form>',"accountConfirmation");
  wireCoupleForm(form=>({action:remove?"deleteAccount":"leave",confirm:form.elements.confirmation.value.trim(),space:coupleState?.space?.id}),
    ()=>{ if(remove){coupleState=null;sharedPosts=null;sharedPostsSpace="";showWelcome(true);}else openCouplePartner(); });
}
function wireCoupleForm(payload, after, onConflict) {
  const form=k("#couple-form");
  form.addEventListener("submit",async event=>{
    event.preventDefault();
    const button=form.elements.namedItem("savePlan") || form.querySelector("button[type=submit]"), status=F.querySelector(".plan-footer [role=status]") || form.querySelector("[role=status]");
    button.disabled=true;
    status.textContent="처리 중이에요…";
    try {
      const request=await payload(form);
      const result=await coupleRequest(request);
      if(request.action==="join" && inviteNeedsLogin(result)) {resumeInviteLogin();return;}
      if(result?.conflict)onConflict?.();
      if(result?.error || result?.status==="unavailable" || !result?.ok) throw Error(result?.error || "연결을 확인해 주세요.");
      if(request.action==="passwordLogin")eventsData=null;
      if(request.action!=="passwordLogin")Se();
      await refreshAfterChange();
      if(request.action==="passwordLogin") {
        if(!coupleState?.signed || coupleError)throw Error("로그인 연결을 확인하지 못했어요.");
        document.body.classList.remove("auth-gate");
        showWelcome(false);
        Se();
      }
      if(n.tab==="events" && !eventsData)loadEvents();
      after?.();
    } catch(error) { status.textContent=error.message; }
    finally {button.disabled=false;}
  });
}
function partnerCard(profile) {
  if(!profile?.nickname)return "";
  return '<div class="partner-card">'+(profile.avatar?
    '<img class="social-avatar" src="'+O(profile.avatar)+'" referrerpolicy="no-referrer" alt="">':
    '<span class="partner-icon" aria-hidden="true">'+S("heart",22)+'</span>')+
    '<strong>'+h(profile.nickname)+'</strong></div>';
}
function renderPartner(target, fallback) {
  target.innerHTML=partnerCard(fallback);
  coupleRequest({action:"socialManage"}).then(value=>{
    if(target.isConnected && value?.partner) target.innerHTML=partnerCard(value.partner);
  });
}
function inviteCode(value) {
  const text=value.normalize("NFKC").replace(/[\u200B-\u200D\uFEFF]/g,"").trim();
  const plain=text.replace(/^(?:#?invite\s*=|=)\s*/i,"").replace(/[\s-]+/g,"");
  if(/^[a-f0-9]{48}$/i.test(plain))return plain.toLowerCase();
  const matches=[...text.matchAll(/(?:초대\s*코드\s*:|#invite\s*=)\s*([a-f0-9]{48})(?![a-f0-9])/gi)];
  const codes=new Set(matches.map(match=>match[1].toLowerCase()));
  return codes.size===1?[...codes][0]:"";
}
function inviteMessage(link, code) {
  return "단둘이 커플 초대\n"+link+"\n\n초대 코드: "+code+
    "\n링크에서 로그인이 다시 나오면, 홈 화면 단둘이의 프로필 → 커플 연결에 코드를 붙여넣어 주세요.";
}
async function copyInviteCode(input, code) {
  if(window.DanduriNative?.copyCoupleInvite){window.DanduriNative.copyCoupleInvite(code);N("초대 코드를 복사했어요.");return;}
  try {await navigator.clipboard.writeText(code);N("초대 코드를 복사했어요.");}
  catch {input.focus();input.select();N("선택한 코드를 복사해 주세요.");}
}
function openIncomingInvite() {
  document.body.classList.add("auth-gate");
  showWelcome(false);
  E("단둘이 커플 초대",'<p>이미 로그인했다면 초대 코드를 복사해 홈 화면의 단둘이를 열어 주세요.</p>'+
    '<label class="field">초대 코드<input id="incoming-couple-code" readonly></label>'+
    '<button type="button" class="primary wide" id="incoming-copy-code">초대 코드 복사</button>'+
    '<button type="button" class="textlink wide" id="incoming-login">이 창에서 로그인하고 연결</button>',"incomingInvite");
  const input=k("#incoming-couple-code");
  input.value=coupleInvite;
  k("#incoming-copy-code").onclick=()=>copyInviteCode(input,input.value);
  k("#incoming-login").onclick=()=>openCoupleLogin();
}
function openCouplePartner(autoPreview=false) {
  if(!coupleState?.signed) return openCoupleLogin();
  const people=coupleState.space?.people || [];
  const connected=people.length===2;
  const partner=people.find(user=>user.seat!==coupleState.space?.seat);
  E(connected?"우리 두 사람":"커플 연결",
    (connected ? '<div id="couple-card"></div>' :
      '<button type="button" id="couple-invite" class="primary wide">상대방 초대</button>'+
      '<div id="couple-share-options"></div><p id="couple-invite-status" role="status"></p>'+
      '<details'+(autoPreview && coupleInvite?' open':'')+'><summary>받은 초대 코드가 있어요</summary>'+
      '<form id="couple-form"><label class="field">초대 코드 또는 링크<textarea name="invite" rows="2" required maxlength="1000" autocapitalize="none" spellcheck="false" placeholder="받은 메시지를 붙여넣어 주세요"></textarea></label>'+
      '<button type="button" id="paste-couple-invite" class="textlink wide">복사한 초대 붙여넣기</button>'+
      '<button type="submit" class="secondary wide">초대 확인</button><p role="status"></p></form></details>')+
    (connected?'<button type="button" class="textlink" id="couple-leave">연결 해제</button>':"")+
    '<button type="button" id="couple-logout" class="textlink">로그아웃</button>',"couplePartner");
  if(connected) {
    renderPartner(k("#couple-card"),partner);
    if(coupleInvite)persistCoupleInvite("");
  } else {
    const form=k("#couple-form");
    k("#paste-couple-invite").onclick=async()=>{
      const field=form.elements.invite;
      try {
        const text=await navigator.clipboard.readText();
        if(text && form.isConnected){field.value=text.slice(0,1000);form.requestSubmit();return;}
      } catch {}
      field.focus();
      form.querySelector("[role=status]").textContent="입력칸을 길게 눌러 붙여넣어 주세요.";
    };
    form.onsubmit=async event=>{
      event.preventDefault();
      const code=inviteCode(form.elements.invite.value);
      const status=form.querySelector("[role=status]");
      if(!code){
        status.textContent = /^https?:\/\/danduri-analysis-beta\.onrender\.com(?:\/together)?\/?$/i.test(form.elements.invite.value.trim())
          ? "이 주소에는 초대 코드가 없어요. 받은 메시지의 초대 코드를 복사해 붙여넣어 주세요."
          : "초대 코드 48자리 또는 초대 메시지 전체를 붙여넣어 주세요.";
        return;
      }
      if(coupleInvite!==code)persistCoupleInvite(code);
      const submit=form.querySelector("[type=submit]");
      submit.disabled=true;
      try {await previewCoupleInvite(code,status);} finally {submit.disabled=false;}
    };
    if(autoPreview && coupleInvite) previewCoupleInvite(coupleInvite,k("#couple-invite-status"));
  }
  if(connected) k("#couple-leave").onclick=()=>accountConfirmation(false);
  const inviteButton=k("#couple-invite");
  if(inviteButton) inviteButton.onclick=async()=>{
    inviteButton.disabled=true;
    const result=await coupleRequest({action:"invite",space:coupleState.space?.id}).catch(()=>null);
    inviteButton.disabled=false;
    const options=k("#couple-share-options");
    if(!options || !inviteButton.isConnected)return;
    const token=result?.token || result?.invite;
    if(!/^[a-f0-9]{48}$/.test(token||"")){N(result?.error || "초대를 만들 수 없어요.");return;}
    const link="https://danduri-analysis-beta.onrender.com/together/#invite="+token;
    const message=inviteMessage(link,token);
    const deadline=Number.isFinite(result.deadline)?new Intl.DateTimeFormat("ko-KR",
      {timeZone:"Asia/Seoul",month:"long",day:"numeric",hour:"numeric",minute:"2-digit"}).format(result.deadline):"";
    options.innerHTML='<label class="field">초대 코드<input id="couple-code" readonly></label>'+
      '<p class="meta">'+(deadline?h(deadline)+"까지 · 한국 시간":"48시간 동안 유효")+'<br>상대가 한 번 수락하면 연결이 완료돼요.</p>'+
      '<button type="button" class="primary wide" id="send-couple-invite">링크와 코드 보내기</button>'+
      '<button type="button" class="secondary wide" id="copy-couple-code">초대 코드만 복사</button>'+
      '<button type="button" class="textlink" id="check-couple-connection">연결 상태 확인</button>';
    const input=k("#couple-code");
    input.value=token;
    inviteButton.hidden=true;
    k("#copy-couple-code").onclick=()=>copyInviteCode(input,token);
    k("#check-couple-connection").onclick=async({currentTarget})=>{
      currentTarget.disabled=true;
      const status=k("#couple-invite-status");
      status.textContent="연결 상태를 확인하고 있어요.";
      await refreshCouple();
      if(!status.isConnected)return;
      currentTarget.disabled=false;
      status.textContent=coupleError?"연결 상태를 확인하지 못했어요. 다시 시도해 주세요.":"상대방의 수락을 기다리고 있어요.";
    };
    k("#send-couple-invite").onclick=async()=>{
      if(window.DanduriNative?.share) {window.DanduriNative.share(link);return;}
      try {
        if(navigator.share && (!navigator.canShare || navigator.canShare({text:message}))) {
          await navigator.share({text:message});
          return;
        }
      } catch(error){if(error.name==="AbortError")return;}
      try {await navigator.clipboard.writeText(message);N("링크와 코드를 복사했어요.");}
      catch {input.focus();input.select();N("선택한 코드를 복사해 주세요.");}
    };
  };
  const logout=k("#couple-logout");
  logout.onclick=logOutCouple;
}
function inviteNeedsLogin(reply) {
  return ["unauthorized","먼저 로그인해 주세요.","로그인이 필요해요."].includes(reply?.error);
}
function resumeInviteLogin() {
  coupleState=null;
  sharedPosts=null;sharedPostsSpace="";
  return openCoupleLogin("같은 계정으로 로그인하면 이 초대로 돌아와요.");
}
async function previewCoupleInvite(code,status) {
  status.textContent="초대를 확인하고 있어요…";
  const preview=await coupleRequest({action:"socialInvitePreview",code});
  if(!status.isConnected)return;
  if(inviteNeedsLogin(preview)){resumeInviteLogin();return;}
  if(preview?.error==="invalid_invitation"){
    persistCoupleInvite("");
    status.textContent={
      own_invite:"내 초대는 내가 수락할 수 없어요. 상대방에게 이 링크를 보내 주세요.",
      expired:"48시간이 지나 초대가 만료됐어요. 상대방에게 새 초대를 받아 주세요.",
      already_connected:"이미 연결된 공간이나 기록이 있는 공간이 있어요. 프로필에서 확인해 주세요.",
      wrong_account:"이 초대를 수락할 수 있는 로그인 계정을 확인해 주세요.",
      unavailable:"이미 사용했거나 더 이상 사용할 수 없는 초대예요."
    }[preview.reason] || "이 초대를 사용할 수 없어요. 상대방에게 받은 가장 최근 링크를 확인해 주세요.";
    return;
  }
  if(!preview?.ok){status.textContent="초대를 확인할 수 없어요. 잠시 후 다시 시도해 주세요.";return;}
  E("커플 연결 확인",partnerCard(preview)+
    '<p>'+(preview?.nickname?h(preview.nickname)+"님이 초대했어요.":"받은 초대로 커플 공간에 연결할까요?")+'</p>'+
    (preview.draft?'<p class="meta">내가 만든 빈 초대 공간을 닫고 이 초대로 연결해요. 개인 저장은 그대로예요.</p>':"")+
    '<form id="couple-form"><button type="submit" class="primary wide">'+(preview.draft?"빈 초대를 닫고 연결하기":"연결하기")+'</button><p role="status"></p></form>',"coupleJoinConfirm");
  wireCoupleForm(()=>({action:"join",token:code,replaceDraft:preview.draft===true}),()=>{
    persistCoupleInvite("");
    E("둘의 공간이 열렸어요",'<div id="couple-card"></div>'+
      '<button type="button" class="primary wide" id="couple-home">홈으로 가기</button>',"coupleJoined");
    renderPartner(k("#couple-card"),preview);
    k("#couple-home").onclick=()=>{Se();H("home");resumeLoginDraft();};
  });
}
function sharedItems(kind) { return (coupleState?.space?.items || []).filter(item=>item.kind===kind); }
function sharedPlaces() {
  const posts = sharedPostsSpace === coupleState?.space?.id ? sharedPosts || [] : [];
  const places = [...posts.flatMap(post => post.places).filter(place => place.source !== "manual"),
    ...sharedItems("heart").map(item => item.body.place)];
  return [...new Map(places.map(place=>[place.id,place])).values()];
}
async function refreshSharedPosts() {
  const space = coupleState?.space;
  if (space?.people?.length !== 2) return;
  const request = ++sharedPostsRequest;
  const result = await coupleRequest({action:"listInstagramPosts"});
  if (request !== sharedPostsRequest || coupleState?.space?.id !== space.id) return;
  if (sharedPostsSpace !== space.id) sharedPosts = null;
  sharedPostsSpace = space.id;
  sharedPostsError = !result?.ok;
  if (result?.ok) sharedPosts = result.posts;
  if (F.open && n.dialogKey==="sharedPosts") renderSharedPosts();
  if (F.open && n.dialogKey==="sharedShelf") updateSharedShelf();
}
function openSharedPosts() {
  if (coupleState?.space?.people?.length!==2) return openSharedSpace();
  E("함께 담은 게시물",roomBack()+'<div id="shared-posts-list"></div>',"sharedPosts");
  renderSharedPosts();
  if (sharedPostsSpace!==coupleState.space.id || !sharedPosts) refreshSharedPosts();
}
function renderSharedPosts() {
  const list=k("#shared-posts-list");
  if(list) list.innerHTML=sharedPostsPage();
}
function sharedPostsPage() {
  if (coupleState?.space?.people?.length !== 2) return "";
  const posts = sharedPostsSpace === coupleState.space.id ? sharedPosts : null;
  const status = sharedPostsError ? '<p role="status" class="personal-empty">게시물을 다시 불러와 주세요.</p>'+u("refreshSharedPosts","다시 시도","textlink") : "";
  return status + (posts?.length ? posts.map(post =>
    personalRow("openSharedPost", post.places.map(place=>place.name).join(" · ") || instagramLabel(post.url),
      post.places.length ? post.places.length+"곳 연결" : "장소를 나중에 추가할 수 있어요", "ig", post.url)).join("") :
    '<p class="personal-empty">'+(posts ? "함께 담은 게시물이 없어요." : sharedPostsError ? "" : "게시물을 불러오는 중이에요…")+'</p>');
}
function instagramLabel(url) {
  return url.includes("/reel/") ? "인스타 릴스" : "인스타 게시물";
}
function instagramUrl(value) {
  const match = Ma(value).match(/^https:\/\/www\.instagram\.com\/(p|reels?)\/([A-Za-z0-9_-]{5,32})\/$/);
  return match ? "https://www.instagram.com/"+(match[1]==="p"?"p":"reel")+"/"+match[2]+"/" : "";
}
function openSharedPost(url) {
  if (sharedPostsSpace !== coupleState?.space?.id) return;
  const post = sharedPosts?.find(entry => entry.url === url);
  if (!post) return;
  const places = post.places.map(place => place.source === "manual" ?
    '<p><strong>'+h(place.name)+'</strong><br>'+h(place.address)+' · 직접 확인</p>'+
      T("https://map.naver.com/p/search/"+encodeURIComponent(place.address),"지도에서 보기") :
    personalRow("couplePlace",place.name,place.address,place.group,place.id)).join("");
  E(instagramLabel(url), u("sharedPosts","함께 담은 게시물로","textlink")+T(url,"원본 게시물 열기")+places+
    u("resumeSharedPost","장소 추가·다시 분석","primary wide","search",url),"sharedPost");
}
function resumeSharedPost(url) {
  me("", {url, raw:url, sharedPost:true});
  const evidence = k("#import-evidence");
  if (evidence) evidence.open = true;
}
async function saveSharedPost(entry, {placeIds = [], manual} = {}) {
  const url = instagramUrl(entry.url);
  if (!url) return false;
  if (!coupleState) await refreshCouple();
  if (!coupleState) { N("공동 공간에 연결하지 못했어요."); return false; }
  if (!coupleState.signed) { openCoupleLogin(); return false; }
  if (coupleState.space?.people?.length !== 2) { openCouplePartner(); return false; }
  const result = await coupleRequest({action:"saveInstagramPost",url,placeIds,manual});
  if (!result?.ok) { N("둘만의 공간에 담지 못했어요. 다시 시도해 주세요."); return false; }
  await refreshSharedPosts();
  return true;
}
function openManualPostPlace(hint) {
  const draft = {...Ye()};
  if (!instagramUrl(draft.url)) return;
  E("지도에서 확인한 장소 추가", '<form id="manual-post-place">'+
    '<label class="field">장소 이름<input name="name" required minlength="2" maxlength="100" value="'+O(hint.slice(0,100))+'"></label>'+
    '<label class="field">확인한 주소<input name="address" required minlength="4" maxlength="180"></label>'+
    '<button class="primary wide" type="submit">공동 저장</button></form>'+u("manualPostBack","게시물로 돌아가기","textlink"),"manualPostPlace");
  k('[data-act="manualPostBack"]').onclick=()=>me("",draft);
  k("#manual-post-place").onsubmit=async event=>{
    event.preventDefault();
    const form = event.currentTarget;
    const button = form.querySelector("button");
    button.disabled=true;
    try {
      const manual = {name:form.elements.name.value,address:form.elements.address.value};
      if (await saveSharedPost(draft,{manual}) && form.isConnected) {
        openSharedPost(instagramUrl(draft.url));
      }
    } finally {button.disabled=false;}
  };
}
let sharedQuery="", sharedCategory="", visitFilter="";
function visitState(id) {
  const matching=sharedItems("plan").filter(item=>item.body.stops?.some(place=>place.id===id));
  if(matching.some(item=>item.body.completed) || sharedItems("heart").some(item=>item.body.place.id===id && item.body.visited))
    return "visited";
  return matching.some(item=>item.body.date>=seoulDay())?"planned":"";
}
function pairReady() {
  return coupleState?.signed && coupleState.space?.people?.length===2;
}
function placeInterests(id) {
  const seats=new Set(sharedItems("heart").filter(item=>item.body.place.id===id).map(item=>item.body.seat));
  const me=coupleState?.space?.seat;
  return {mine:seats.has(me), both:seats.size===2, theirs:[...seats].some(seat=>seat!==me)};
}
function filteredSharedPlaces(places) {
  const query=ye(sharedQuery);
  return places.filter(place=>
    (!sharedCategory || place.group===sharedCategory) &&
    (!visitFilter || (visitFilter==="both"?placeInterests(place.id).both:visitState(place.id)===visitFilter)) &&
    (!query || ye([place.name,place.address,_(place.area)].filter(Boolean).join(" ")).includes(query)));
}
function sharedPlaceRows(places) {
  const results=filteredSharedPlaces(places);
  return results.length ? results.map(place=>
    personalRow("couplePlace",place.name,[place.address || _(place.area),placeInterests(place.id).both?"둘 다 가고 싶어요":"",
      {planned:"방문 예정",visited:"다녀옴"}[visitState(place.id)]].filter(Boolean).join(" · "),place.group,place.id)).join("")
    : '<p class="personal-empty">검색 조건과 일치하는 장소가 없어요.</p>';
}
function updateSharedShelf() {
  const list=k("#shared-place-list");
  if(list) list.innerHTML=sharedPlaceRows(sharedPlaces());
  else if(sharedPlaces().length) openSharedShelf(false);
}
function openSharedShelf(loadPosts=true) {
  if(coupleState?.space?.people?.length!==2) return openSharedSpace();
  E("함께 갈 곳", roomBack()+sharedPlacesPage(),"sharedShelf");
  we.querySelectorAll("[data-visit]").forEach(button=>button.onclick=()=>{
    visitFilter=button.dataset.visit;
    we.querySelectorAll("[data-visit]").forEach(chip=>chip.setAttribute("aria-pressed",String(chip===button)));
    updateSharedShelf();
  });
  const category=k("#shared-category"), map=k("#saved-map");
  if(category) category.onchange=()=>{sharedCategory=category.value;updateSharedShelf();};
  if(map) map.onclick=()=>openSavedMap(filteredSharedPlaces(sharedPlaces()));
  if(loadPosts) refreshSharedPosts();
}
function sharedPlacesPage() {
  const gate=coupleGate("공동 장소");
  if(gate)return gate;
  const places=sharedPlaces();
  const groups=[...new Set(places.map(place=>place.group))].sort();
  const labels={cafe:"카페",food:"음식점",shop:"쇼핑",walk:"산책",culture:"문화",experience:"체험",exhibition:"전시",other:"기타"};
  return staleCoupleNotice()+personalSection("장소 목록",places.length?
    '<button type="button" id="saved-map" class="secondary wide">공동 지도 보기</button>'+
    '<div class="shared-filters"><label class="field">저장한 장소 검색<input id="shared-search" type="search" maxlength="80" value="'+O(sharedQuery)+'" placeholder="이름, 동네, 주소"></label>'+
    '<label class="field">종류<select id="shared-category">'+eventOptions([["","전체"],...groups.map(group=>[group,labels[group]||"기타"])],sharedCategory)+'</select></label></div>'+
    '<div class="shelf-tabs" aria-label="장소 표시">'+[["","전체"],["both","둘 다 가고 싶어요"],["planned","방문 예정"],["visited","다녀옴"]].map(([value,label])=>'<button type="button" data-visit="'+value+'" class="chip" aria-pressed="'+(visitFilter===value)+'">'+label+'</button>').join("")+'</div>'+
    '<div id="shared-place-list" aria-live="polite">'+sharedPlaceRows(places)+'</div>'
    : '<p class="personal-empty">내 장소나 검색 결과에서 함께 갈 곳에 담아 보세요.</p>'+
      u("saved","내 장소에서 고르기","secondary wide","bookmark"));
}
we.addEventListener("input",event=>{
  if(event.target.id!=="shared-search")return;
  sharedQuery=event.target.value;
  updateSharedShelf();
});
async function openSavedMap(places, shared=true) {
  const points=places.filter(place=>Number.isFinite(place.lat)&&Number.isFinite(place.lng));
  if(!points.length)return N("지도에 표시할 장소가 없어요.");
  E(shared?"공동 지도":"내 장소 지도",(shared?u("sharedShelf","함께 갈 곳으로","textlink"):"")+'<p id="saved-map-status" class="meta" role="status">지도를 불러오는 중이에요.</p>'+
    '<div id="saved-map-view" class="mapbox" hidden><canvas aria-hidden="true"></canvas><div class="markers"></div></div>'+
    '<div class="rowactions"><a class="textlink" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a></div>'+
    points.map(place=>personalRow(shared?"couplePlace":"detail",place.name,place.address||_(place.area),place.group,place.id)).join(""),"savedMap");
  await drawPlacesMap(k("#saved-map-view"),k("#saved-map-status"),points,id=>{
    if(shared)openSharedPlace(id);else ze(U(id));
  });
}
async function drawPlacesMap(target,status,places,select) {
  const points=places.filter(place=>Number.isFinite(place.lat)&&Number.isFinite(place.lng));
  status.textContent="지도를 불러오는 중이에요.";
  try {
    await ls(true);
    if(!F.open || !target.isConnected || !points.length)return;
    const lats=points.map(place=>place.lat), lngs=points.map(place=>place.lng);
    const lat=(Math.min(...lats)+Math.max(...lats))/2, lng=(Math.min(...lngs)+Math.max(...lngs))/2;
    const scale=Math.max(7,(Math.max(...lats)-Math.min(...lats))*111200/190,(Math.max(...lngs)-Math.min(...lngs))*88500/230);
    points.forEach(place=>{if(!U(place.id))ta(place);});
    target.hidden=false;
    status.textContent=points.some(place=>place.area==="outside")?"서울 밖 장소는 위치 핀 중심으로 표시돼요.":"";
    n.routeMap?.destroy();
    n.routeMap=new _e(target,{area:"seoul",places:points.slice(0,65),pose:{lat,lng,scale},start:[lng,lat]});
    target.onclick=event=>{
      const id=event.target.closest("[data-id]")?.dataset.id;
      if(points.some(place=>place.id===id)){
        event.stopPropagation();
        select(id);
      }
    };
  } catch { if(status.isConnected)status.textContent="지도 배경을 불러오지 못했어요. 아래 목록에서 장소를 확인할 수 있어요."; }
}
function pickPlanForPlace(place, event) {
  if(!place)return;
  if(!coupleState?.signed)return openCoupleLogin();
  if(!pairReady())return openCouplePartner();
  const today=seoulDay();
  const choices=plansByDate().filter(item=>!item.body.completed && item.body.date>=today &&
    (!event || item.body.date>=event.start && item.body.date<=event.end) &&
    (item.body.stops||[]).length<10 && !item.body.stops?.some(stop=>stop.id===place.id));
  const placeStop={...couplePlacePayload(place),minutes:event?60:45,cost:-1};
  const create=()=>editCouplePlan(null,{
    title:event?.title || he(place).slice(0,68)+" 데이트",
    date:event && event.start>today?event.start:today,
    stops:[placeStop]
  });
  if(!choices.length)return create();
  E("일정에 추가",'<p class="meta">'+h(he(place))+'</p>'+
    choices.map(item=>'<button type="button" class="secondary wide" data-add-plan="'+O(item.id)+'">'+h(item.body.title+" · "+item.body.date)+'</button>').join("")+
    '<button type="button" id="add-new-plan" class="primary wide">새 일정 만들기</button>',"pickPlan");
  we.querySelectorAll("[data-add-plan]").forEach(button=>button.onclick=()=>{
    const item=choices.find(row=>row.id===button.dataset.addPlan);
    if(item)editCouplePlan(item,{add:placeStop});
  });
  k("#add-new-plan").onclick=create;
}
Ue.addEventListener("change",event=>{
  if(event.target.id!=="shared-category")return;
  sharedCategory=event.target.value;
  k("#shared-place-list").innerHTML=sharedPlaceRows(sharedPlaces());
});
function openSharedPlace(id) {
  const place=sharedPlaces().find(place=>place.id===id);
  if(!place)return;
  const entries=sharedItems("heart").filter(item=>item.body.place.id===id);
  const space=coupleState.space;
  const own=entries.find(item=>item.body.seat===space.seat);
  const partnerNotes=entries.filter(item=>item!==own && item.body.note).map(item=>{
    const author=space.people.find(person=>person.seat===item.body.seat)?.nickname || "상대방";
    return '<div class="shared-note"><strong>'+h(author)+'의 메모</strong><p>'+h(item.body.note)+'</p></div>';
  }).join("");
  const saved=U(id) || {...place,address:place.address||"",description:""};
  const interests=placeInterests(id);
  const postSources = sharedPostsSpace === space.id ? (sharedPosts || []).filter(post=>post.places.some(linked=>linked.id===id)).map(post=>post.url) : [];
  const sources=[...new Set([...entries.map(item=>item.body.url).map(instagramUrl).filter(Boolean), ...postSources])];
  E(saved.name,
    u("sharedShelf","함께 갈 곳으로","textlink")+'<p>'+h(saved.address || _(saved.area))+'</p><p class="meta">'+h(entries.map(entry=>space.people.find(p=>p.seat===entry.body.seat)?.nickname).filter(Boolean).join(" · "))+
    (entries.length?" 저장":"")+'</p>'+
    (interests.both?'<p class="shared-interest">둘 다 가고 싶어요</p>':"")+
    '<button type="button" id="place-to-plan" class="primary wide">일정에 추가</button>'+
    (interests.theirs && !interests.mine?u("placeAlsoInterested","나도 가고 싶어요","secondary wide","heart",id):"")+T("https://map.naver.com/p/search/"+encodeURIComponent(place.name+" "+(place.address||"")),"지도에서 보기")+publicPlaceCredit(place)+sources.map((url,index)=>
      T(url,sources.length===1?"원본 게시물 열기":"원본 게시물 "+(index+1)+" 열기")).join("")+partnerNotes+
    '<form id="couple-form"><label class="field">내 메모<textarea name="note" maxlength="180" rows="3">'+h(own?.body.note||"")+'</textarea></label>'+
    '<button type="submit" class="primary wide">메모 저장</button><p role="status"></p></form>'+
    '<button type="button" id="couple-place-detail" class="textlink">장소 상세 보기</button>'+

    (own ? '<button type="button" id="couple-place-remove" class="textlink">내 저장 취소</button>' : ""),"couplePlace");
  const base={action:"heart",space:space.id,place:couplePlacePayload(place),revision:own?.revision||0};
  wireCoupleForm(form=>({...base,note:form.elements.note.value.trim(),url:own?.body.url||"",visited:own?.body.visited===true}),()=>N("메모를 저장했어요."));
  k("#couple-place-detail").onclick=()=>{ta(saved);ze(saved);};
  k("#place-to-plan").onclick=()=>pickPlanForPlace(place);
  const interested=we.querySelector('[data-act="placeAlsoInterested"]');
  if(interested)interested.onclick=async()=>{
    interested.disabled=true;
    ta(saved);
    try {
      if(await saveSharedPlace(id,null) && interested.isConnected) openSharedPlace(id);
    } finally {interested.disabled=false;}
  };
  const remove=k("#couple-place-remove");
  if(remove)remove.onclick=async()=>{
    if(!window.confirm("내 저장과 메모를 지울까요?"))return;
    remove.disabled=true;
    const result=await coupleRequest({...base,remove:true});
    remove.disabled=false;
    if(!result?.ok){N(result?.error||"저장을 취소하지 못했어요.");return;}
    Se();await refreshCouple();
  };
}
async function saveSharedPlace(id, sourceUrl) {
  if(placesBeingSaved.has(id))return;
  placesBeingSaved.add(id);
  try { return await writeSharedPlace(id,sourceUrl); }
  finally { placesBeingSaved.delete(id); }
}
async function writeSharedPlace(id, sourceUrl) {
  const place=U(id);
  if(!place)return;
  if(!coupleState) {
    coupleState=await coupleRequest();
    if(typeof coupleState?.signed!=="boolean") {coupleState=null;N("공동 공간에 연결하지 못했어요.");return;}
  }
  if(!coupleState.signed)return openCoupleLogin();
  if(coupleState.space?.people?.length!==2)return openCouplePartner();
  if(sharedItems("heart").some(item=>item.body.place.id===id&&item.body.seat===coupleState.space.seat)){
    N("이미 함께 갈 곳에 있어요.");return true;
  }
  const result=await coupleRequest({action:"heart",space:coupleState.space.id,place:couplePlacePayload(place),
    url:sourceUrl===null?"":sourceUrl || f.imports.find(entry=>entry.place===id)?.url || ""});
  if(!result?.ok){N(result?.error||"공동 저장을 확인하지 못했어요.");return;}
  N("둘만의 공간에 올렸어요.");await refreshCouple();return true;
}
function couplePlacePayload(place) {
  return {id:place.id,name:he(place),area:place.area,group:place.group,lat:place.lat,lng:place.lng,custom:place.custom===true};
}
function isPublicPlace(id) {
  return /^semas-[A-Za-z0-9]{1,30}$/.test(id);
}
function publicPlaceLabel(place) {
  if (place.source !== "SEMAS") return "";
  return place.source_status === "historic" ? "이전 상가정보 · 방문 전 확인" : "공공 상가정보";
}
function publicPlaceCredit(place) {
  return publicPlaceLabel(place) ? '<p class="meta">'+h(publicPlaceLabel(place)+(place.source_date?" · "+place.source_date:""))+
    (place.registered_name && place.registered_name !== place.name ? " · 공공 등록 상호 "+h(place.registered_name) : "")+"</p>" : "";
}
function changeSharedMonth(step) {
  const month=new Date((coupleMonth||fe().slice(0,7))+"-01T00:00:00Z");
  month.setUTCMonth(month.getUTCMonth()+step);
  coupleMonth=month.toISOString().slice(0,7);openSharedCalendar();
}
function openSharedCalendar() {
  if(coupleState?.space?.people?.length!==2) return openSharedSpace();
  E("우리 캘린더", roomBack()+sharedPlansPage(),"sharedCalendar");
}
function sharedPlansPage() {
  const gate=coupleGate("공동 일정");
  if(gate)return gate;
  const month=coupleMonth||fe().slice(0,7);
  const start=new Date(month+"-01T00:00:00Z");
  const last=new Date(Date.UTC(start.getUTCFullYear(),start.getUTCMonth()+1,0)).getUTCDate();
  const plans=sharedItems("plan").filter(item=>item.body.date.startsWith(month)).sort((a,b)=>a.body.date.localeCompare(b.body.date));
  const days=Array.from({length:last},(_,index)=>{
    const day=index+1, date=month+"-"+String(day).padStart(2,"0");
    return '<span'+(plans.some(plan=>plan.body.date===date)?' class="has-plan"':'')+'>'+day+'</span>';
  }).join("");
  const today=fe();
  const upcoming=plans.filter(item=>item.body.date>=today && !item.body.completed);
  const past=plans.filter(item=>item.body.date<today || item.body.completed).reverse();
  const planRows=items=>items.map(item=>{
    const row=personalRow("coupleEditPlan",item.body.title,
      item.body.date+(item.body.start?" · "+item.body.start:"")+(item.body.completed?" · 다녀옴":""),"route",item.id);
    const memory=memoryForPlan(item);
    return memory?'<div class="personal-saved-row">'+row+u("sharedMemory","추억 보기","textlink","",memory.id)+'</div>':row;
  }).join("");
  return staleCoupleNotice()+'<section class="shared-calendar"><div class="personal-section-head">'+
    u("coupleMonth","이전 달","textlink","",-1)+'<h2>'+h(month)+'</h2>'+u("coupleMonth","다음 달","textlink","",1)+
    '</div><div class="calendar-grid">'+["일","월","화","수","목","금","토"].map(day=>"<b>"+day+"</b>").join("")+
    "<span></span>".repeat(start.getUTCDay())+days+'</div></section>'+
    u("coupleNewPlan","공동 일정 만들기","primary wide personal-primary","route")+
    (upcoming.length || !past.length ? personalSection("예정된 일정",planRows(upcoming) ||
    '<p class="personal-empty">이달에 예정된 일정이 없어요.</p>') : "")+
    (past.length ? personalSection("지난 일정",planRows(past)) : "");
}
async function memoryPhoto(file) {
  const url=URL.createObjectURL(file), image=new Image();
  try {
    image.src=url;
    await image.decode();
    const canvas=document.createElement("canvas");
    const scale=Math.min(1,960/Math.max(image.width,image.height));
    canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));
    const context=canvas.getContext("2d",{alpha:false});
    context.fillStyle="#fff";context.fillRect(0,0,canvas.width,canvas.height);
    context.drawImage(image,0,0,canvas.width,canvas.height);
    for(const quality of [.78,.62,.44]) {
      const jpeg=canvas.toDataURL("image/jpeg",quality);
      if(jpeg.length<=420000)return jpeg;
    }
    throw Error("더 작은 사진을 선택해 주세요.");
  } finally {URL.revokeObjectURL(url);}
}
function memoryForPlan(plan) {
  return plan && sharedItems("diary").find(item=>item.body.from===plan.id);
}
function openMemory(plan, selectedDiary) {
  const space=coupleState.space;
  const diary=selectedDiary || memoryForPlan(plan);
  const body=diary?.body || plan?.body;
  if(!body)return;
  const parts=sharedItems("part").filter(item=>item.body.diary===diary?.id);
  const own=parts.find(item=>item.body.seat===space.seat);
  const other=parts.filter(item=>item!==own);
  const editing=Boolean(own?.body.note || own?.body.album?.length || own?.body.photo);
  E("추억 기록",u("sharedMemories","둘의 일기로","textlink")+'<h3>'+h(body.title)+'</h3><p class="meta">'+h(body.date)+'</p>'+Qe(body.stops||[])+
    other.map(item=>'<p class="shared-note"><strong>'+h(space.people.find(p=>p.seat===item.body.seat)?.nickname||"상대방")+'</strong><br>'+h(item.body.note||"")+'</p>').join("")+
    '<div id="memory-album">'+parts.flatMap(item=>item.body.album||(item.body.photo?[item.id]:[])).map((id,i)=>'<button type="button" class="textlink" data-memory-photo="'+O(id)+'">사진 '+(i+1)+' 보기</button>').join("")+'</div>'+
    (own?.body.note?'<div class="shared-note"><strong>내 기록</strong><p>'+h(own.body.note)+'</p></div>':"")+
    (editing?'<details class="personal-options"><summary>내 기록 수정</summary>':"")+
    '<form id="couple-form"><label class="field">오늘의 기록<textarea name="note" maxlength="1500" rows="3">'+h(own?.body.note||"")+'</textarea></label>'+
    '<label class="field">사진 한 장 추가<input name="photo" type="file" accept="image/*"></label>'+
    '<button type="submit" class="primary wide">추억 저장</button><p role="status"></p></form>'+
    (editing?'</details>':""),"memory");
  const photos=we.querySelectorAll("[data-memory-photo]");
  photos.forEach(button=>button.onclick=async()=>{
    button.disabled=true;
    const result=await coupleRequest({action:"memoryPhoto",space:space.id,part:button.dataset.memoryPhoto});
    if(!button.isConnected || coupleState?.space?.id!==space.id)return;
    if(!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(result?.image||"")){button.disabled=false;N("사진을 불러오지 못했어요.");return;}
    const photo=document.createElement("img");
    photo.src=result.image;photo.alt="공동 추억 사진";photo.className="record-image";
    button.replaceWith(photo);
  });
  photos[0]?.click();
  wireCoupleForm(async form=>{
    const note=form.elements.note.value.trim(), file=form.elements.photo.files[0];
    if(!note && !file && !own?.body.photo)throw Error("짧은 기록이나 사진을 남겨 주세요.");
    if(file && own?.body.album?.length>=3)throw Error("사진은 한 사람당 3장까지 보관할 수 있어요.");
    const photo=file?await memoryPhoto(file):undefined;
    let id=diary?.id;
    if(!id){
      const response=await coupleRequest({action:"planMemory",space:space.id,id:plan.id,revision:plan.revision});
      if(!response?.ok)throw Error(response?.error||"일정을 확인하고 다시 시도해 주세요.");
      id=response.diary;
    }
    return {action:"contribute",diary:id,space:space.id,revision:own?.revision||0,note,
      next:own?.body.next||"",mood:own?.body.mood||"",album:photo?[...(own?.body.album||[]),photo]:undefined};
  },()=>{N("추억을 저장했어요.");openSharedMemories();});
}
function setupDatePlaceSearch(addPlace, stops) {
  const input=k("#date-place-query"), output=k("#date-place-results");
  let sequence=0;
  function syncButtons() {
    output.querySelectorAll("[data-date-add]").forEach(button=>{
      button.disabled=stops.some(place=>place.id===button.dataset.placeId);
      button.textContent=button.disabled?"추가됨":"추가";
    });
  }
  async function search() {
    const query=input.value.trim();
    if(!query){input.focus();return;}
    const request=++sequence;
    input.blur();
    if(k("#date-map-view")?.onclick){n.routeMap?.destroy();n.routeMap=null;}
    output.textContent="장소를 찾는 중이에요…";
    const [indexed, response]=await Promise.all([
      ke().catch(()=>[]),
      coupleRequest({action:"searchCatalog",scope:"date",query}).catch(()=>null)
    ]);
    if(request!==sequence || !output.isConnected)return;
    const local=Mt([...pe,...indexed],query,"","",12);
    const candidates=Array.isArray(response?.candidates)?response.candidates:[];
    const places=Le([...candidates,...local]).slice(0,16);
    const mapped=places.some(place=>Number.isFinite(place.lat)&&Number.isFinite(place.lng));
    output.innerHTML=(mapped?'<details id="date-results-map" class="personal-options"><summary>결과 지도 보기</summary>'+
      '<p id="date-map-status" class="meta" role="status"></p>'+
      '<div id="date-map-view" class="mapbox" hidden><canvas aria-hidden="true"></canvas><div class="markers"></div></div>'+
      '<a class="textlink" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a></details>':"")+
      (places.length?places.map((place,index)=>
        '<div class="date-search-result">'+
        '<div><strong>'+h(he(place))+'</strong><small>'+h([le[place.group],place.address||_(place.area)].filter(Boolean).join(" · "))+'</small>'+
        (place.source_status==="historic"?'<small>이전 상가정보 · 방문 전 확인</small>':"")+'</div>'+
        '<button class="secondary" type="button" data-date-add="'+index+'" data-place-id="'+O(place.id)+'" aria-label="'+O(he(place)+" 일정에 추가")+'">추가</button></div>').join(""):
        '<p class="meta">'+(response && Array.isArray(response.candidates)?"검색 결과가 없어요. 가게 이름이나 동네를 바꿔 보세요.":
          "장소 검색에 연결하지 못했어요. 다시 검색하거나 네이버 지도에서 확인할 수 있어요.")+'</p>'+
        T("https://map.naver.com/p/search/"+encodeURIComponent(query),"네이버 지도에서 검색"));
    const map=k("#date-results-map");
    if(map)map.ontoggle=()=>{
      if(map.open)drawPlacesMap(k("#date-map-view"),k("#date-map-status"),places,id=>{
        output.querySelector('[data-date-add="'+places.findIndex(place=>place.id===id)+'"]')?.focus();
      });
    };
    output.querySelectorAll("[data-date-add]").forEach(button=>button.onclick=()=>{
      addPlace(places[Number(button.dataset.dateAdd)]);
      syncButtons();
    });
    syncButtons();
  }
  input.onkeydown=event=>{
    if(event.key==="Enter" && !event.isComposing && event.keyCode!==229) {
      event.preventDefault();
      search();
    }
  };
  input.oninput=()=>{
    sequence++;
    if(k("#date-map-view")?.onclick){n.routeMap?.destroy();n.routeMap=null;}
    output.textContent="";
  };
  k("#date-place-submit").onclick=search;
  return syncButtons;
}
function drawVisitDetails(stops) {
  const visit=k("#date-visit-info"), costs=k("#date-budget-items");
  visit.closest("details").hidden=!stops.length;
  costs.closest("details").hidden=!stops.length;
  const point=place=>[encodeURIComponent(place.name),place.lat,place.lng].join(",");
  const mapped=place=>place && Number.isFinite(place.lat) && Number.isFinite(place.lng) &&
    Math.abs(place.lat)<=90 && Math.abs(place.lng)<=180;
  const maps="https://map.kakao.com/link/";
  visit.innerHTML=stops.map((place,index)=>{
    const previous=stops[index-1];
    const hasSegment=mapped(previous) && mapped(place);
    const metres=hasSegment?Q(previous,place):null;
    const distance=metres===null?"":metres<50?"50m 미만":metres<950?
      Math.round(metres/10)*10+"m":(metres/1000).toFixed(1)+"km";
    const route=hasSegment?maps+"from/"+point(previous)+"/to/"+point(place):mapped(place)?maps+"to/"+point(place):"";
    const address=place.address || U(place.id)?.address || "";
    const naver="https://map.naver.com/p/search/"+encodeURIComponent([place.name,address||_(place.area)].filter(Boolean).join(" "));
    return '<li><strong>'+h(place.name)+'</strong>'+
      (distance?'<small>이전 장소에서 직선 '+h(distance)+'</small>':"")+
      '<div class="rowactions">'+(route?T(route,hasSegment?"이 구간 길찾기":"이 장소 길찾기"):"")+
      T(naver,"영업시간·휴무 확인")+'</div></li>';
  }).join("");
  costs.innerHTML=stops.map((place,index)=>'<label class="field">'+h(place.name)+
    '<input type="number" min="0" max="1000000" step="1" inputmode="numeric" data-stop-cost="'+index+
    '" placeholder="미정" value="'+(Number.isInteger(place.cost) && place.cost>=0?place.cost:"")+'"></label>').join("");
  updateDateBudget(stops);
}
function updateDateBudget(stops) {
  const known=stops.filter(place=>Number.isInteger(place.cost) && place.cost>=0);
  const subtotal=known.reduce((sum,place)=>sum+place.cost,0);
  const missing=stops.length-known.length;
  k("#date-budget-total").textContent=known.length?
    (missing?"입력한 금액 합계 ":"두 사람 예상 합계 ")+subtotal.toLocaleString("ko-KR")+"원"+(missing?" · 미정 "+missing+"곳":""):
    "비용 미정";
}
function editCouplePlan(item, draft) {
  const body = item?.body || draft;
  const memory=memoryForPlan(item);
  const canDelete=item && coupleState.space.planDeletion===true;
  const stops=(body?.stops||[]).map(place=>({...place}));
  if(draft?.add && stops.length<10 && !stops.some(place=>place.id===draft.add.id))stops.push(draft.add);
  const places=[...new Map([...sharedPlaces(),...accountPlaces(),...savedPlaces(),...stops].map(place=>[place.id,place])).values()];
  E(item?"데이트 코스 편집":draft?.proposal?"데이트 제안하기":"새 데이트 일정",
    u("sharedPlans","우리 캘린더로","textlink")+
    (draft?.proposal?'<p class="meta">저장한 데이트는 두 사람의 캘린더에 바로 표시돼요.</p>':"")+
    (item?.body.completed && coupleState.space.dateExperience?
      '<button type="button" id="plan-memory" class="secondary wide">'+(memory?"사진·추억 보기":"추억 남기기")+'</button>':"")+
    '<form id="couple-form"><label class="field">일정 이름<input name="title" required maxlength="72" value="'+O(body?.title||"")+'"></label>'+
    '<div class="date-grid"><label class="field">날짜<input name="date" type="date" required value="'+O(body?.date||fe())+'"></label>'+
    '<label class="field">출발 시간<input name="start" type="time" value="'+O(body?.start||"")+'"></label></div>'+
    (draft?.suggestedVenue?'<p class="meta">공식 행사 장소 · '+h(draft.suggestedVenue)+'<br>일정에 넣을 장소를 골라 주세요.</p>':"")+
    '<section class="date-place-picker" aria-labelledby="date-places-heading"><h3 id="date-places-heading">방문 장소</h3>'+
    '<ol id="couple-stops" aria-label="방문 순서"></ol>'+
    '<details class="personal-options" hidden><summary>방문 정보·길찾기</summary>'+
    '<ol id="date-visit-info"></ol></details>'+
    '<div class="date-place-query"><label class="field">장소 검색<input id="date-place-query" type="search" maxlength="100" placeholder="연남동 카페, 가게 이름, 주소"></label>'+
    '<button id="date-place-submit" type="button" class="secondary">검색</button></div>'+
    '<div id="date-place-results" aria-live="polite"></div>'+
    (places.length?'<details class="personal-options"><summary>저장한 장소에서 고르기</summary>'+
      '<label class="field">저장한 장소<select id="couple-stop-select"><option value="">장소 선택</option>'+
      places.map(place=>'<option value="'+O(place.id)+'">'+h(place.name)+'</option>').join("")+'</select></label></details>':"")+
    '</section>'+
    '<details class="personal-options" hidden><summary>두 사람 예상 비용</summary>'+
    '<p class="meta">장소별로 두 사람이 쓸 금액을 입력해요. 모르면 비워 두세요.</p>'+
    '<div id="date-budget-items"></div><p id="date-budget-total" role="status"></p></details>'+
    '<label class="field">일정 메모<textarea name="note" maxlength="500" rows="2">'+h(body?.note||"")+'</textarea></label>'+
    '</form><div class="plan-footer"><p role="status"></p>'+
    '<button class="primary wide" type="submit" form="couple-form" name="savePlan">일정 저장</button></div>'+
    (item && coupleState.space.dateExperience && body.date<=seoulDay() ?
      '<button type="button" id="plan-complete" class="textlink">'+(body.completed?"방문 완료 취소":"방문 완료로 표시")+'</button>':"")+
    (item ? '<div class="plan-management"><button type="button" id="plan-reload" class="secondary wide" hidden>최신 일정 열기</button>'+
      (canDelete ? '<button type="button" id="plan-delete" class="textlink" aria-expanded="false" aria-controls="plan-delete-confirm">일정 삭제</button>'+
      '<section id="plan-delete-confirm" hidden><p>이 일정을 두 사람의 캘린더에서 지울까요?</p>'+
      '<div class="personal-actions"><button type="button" id="plan-delete-cancel" class="secondary">취소</button>'+
      '<button type="button" id="plan-delete-apply" class="primary">일정 삭제 확인</button></div><p role="status"></p></section>' : "")+'</div>' : ""),"couplePlan");
  const list=k("#couple-stops");
  const draw=()=>{
    list.innerHTML=stops.map((place,i)=>'<li><strong>'+h(place.name)+'</strong><div>'+
    '<button type="button" data-index="'+i+'" data-step="-1" class="textlink" '+(i===0?'disabled ':'')+'aria-label="'+O(place.name+' 위로')+'">위로</button>'+
    '<button type="button" data-index="'+i+'" data-step="1" class="textlink" '+(i===stops.length-1?'disabled ':'')+'aria-label="'+O(place.name+' 아래로')+'">아래로</button>'+
    '<button type="button" data-remove="'+i+'" class="textlink" aria-label="'+O(place.name+' 빼기')+'">빼기</button></div></li>').join("");
    drawVisitDetails(stops);
  };
  k("#date-budget-items").oninput=({target})=>{
    const stop=stops[Number(target.dataset.stopCost)];
    if(!stop)return;
    stop.cost=target.value && target.validity.valid?target.valueAsNumber:-1;
    updateDateBudget(stops);
  };
  const savedSelect=k("#couple-stop-select");
  const addPlace=place=>{
    if(!place)return false;
    if(stops.some(item=>item.id===place.id)){N("이미 일정에 추가했어요.");return false;}
    if(stops.length>=10){N("방문 장소는 최대 10곳까지 추가할 수 있어요.");return false;}
    stops.push({...couplePlacePayload(place),minutes:45,cost:-1});
    draw();
    N("일정에 추가했어요.");
    return true;
  };
  const syncSearch=setupDatePlaceSearch(addPlace,stops);
  if(savedSelect)savedSelect.onchange=()=>{
    addPlace(places.find(item=>item.id===savedSelect.value));
    savedSelect.value="";
    syncSearch();
  };
  list.onclick=({target})=>{
    if(target.dataset.step){
      const i=Number(target.dataset.index), next=i+Number(target.dataset.step);
      [stops[next],stops[i]]=[stops[i],stops[next]];
      draw();
      (list.querySelector('button[data-index="'+next+'"][data-step="'+target.dataset.step+'"]:enabled') ||
        list.querySelector('button[data-remove="'+next+'"]'))?.focus();
    }else if(target.dataset.remove!==undefined){
      const i=Number(target.dataset.remove);
      stops.splice(i,1);draw();syncSearch();
      (list.querySelector('button[data-remove="'+Math.min(i,stops.length-1)+'"]') || k("#date-place-query")).focus();
    }
  };draw();
  const id=item?.id||crypto.randomUUID();
  const space=coupleState.space.id;
  const form=k("#couple-form");
  const reload=k("#plan-reload");
  const showConflict=()=>{if(reload)reload.hidden=false;};
  wireCoupleForm(form=>{
    if(!stops.length)throw Error("방문할 장소를 하나 이상 골라 주세요.");
    return {action:"plan",space,id,revision:item?.revision||0,title:form.elements.title.value.trim(),
      date:form.elements.date.value,start:form.elements.start.value,note:form.elements.note.value.trim(),stops};
  },()=>{
    coupleMonth=form.elements.date.value.slice(0,7);
    openSharedCalendar();
    N("일정을 저장했어요.");
  },showConflict);
  if(!item)return;
  if(k("#plan-memory"))k("#plan-memory").onclick=()=>openMemory(item);
  if(k("#plan-complete"))k("#plan-complete").onclick=async event=>{
    if(form.elements.namedItem("savePlan").disabled)return;
    const button=event.currentTarget;button.disabled=true;
    const response=await coupleRequest({action:"completePlan",space,id,revision:item.revision,completed:!body.completed});
    if(!button.isConnected)return;
    button.disabled=false;
    if(!response?.ok){if(response?.conflict)showConflict();N(response?.error||"방문 상태를 바꾸지 못했어요.");return;}
    await refreshAfterChange();
    const updated=sharedItems("plan").find(row=>row.id===id);
    if(updated && button.isConnected)editCouplePlan(updated);
    N(body.completed?"방문 완료를 취소했어요.":"방문 완료로 표시했어요.");
  };
  reload.onclick=async()=>{
    if(!window.confirm("이 화면의 편집 내용을 지우고 최신 일정을 열까요?"))return;
    const status=F.querySelector(".plan-footer [role=status]");
    reload.disabled=true;
    const latest=await coupleRequest();
    reload.disabled=false;
    if(n.dialogKey!=="couplePlan" || !form.isConnected)return;
    if(latest?.space?.id!==space){status.textContent="최신 일정을 불러오지 못했어요.";return;}
    coupleState=latest;
    const updated=sharedItems("plan").find(plan=>plan.id===id);
    if(updated){editCouplePlan(updated);return;}
    Se();Qs();N("이미 삭제된 일정이에요.");
  };
  if(!canDelete)return;
  const remove=k("#plan-delete"), confirm=k("#plan-delete-confirm");
  const cancel=k("#plan-delete-cancel"), apply=k("#plan-delete-apply");
  remove.onclick=()=>{
    if(form.querySelector("button[type=submit]").disabled)return;
    remove.setAttribute("aria-expanded","true");confirm.hidden=false;cancel.focus();
  };
  cancel.onclick=()=>{
    confirm.hidden=true;remove.setAttribute("aria-expanded","false");remove.focus();
  };
  apply.onclick=async()=>{
    const save=form.querySelector("button[type=submit]");
    if(save.disabled)return;
    const status=confirm.querySelector("[role=status]");
    apply.disabled=cancel.disabled=save.disabled=true;
    status.textContent="일정을 지우고 있어요…";
    const result=await coupleRequest({action:"deletePlan",space,id,revision:item.revision});
    apply.disabled=cancel.disabled=save.disabled=false;
    if(!result?.ok){
      status.textContent=result?.error||"삭제를 확인하지 못했어요. 다시 시도해 주세요.";
      if(result?.conflict)showConflict();
      return;
    }
    if(form.isConnected)Se();
    await refreshCouple();
    N("일정을 삭제했어요.");
  };
}
function openSharedPlanFromDevice(id) {
  const plan=Y(f.plans,id);
  if(!plan)return;
  if(!coupleState?.signed)return openCoupleLogin();
  if(coupleState.space?.people?.length!==2)return openCouplePartner();
  editCouplePlan(null,{title:plan.title,stops:plan.stops.map(U).filter(Boolean).map(place=>({
    ...couplePlacePayload(place),minutes:45,cost:-1
  }))});
}
function roomBack() {
  return u("sharedSpace","둘만의 공간으로","textlink");
}
function openSharedMemories() {
  if(coupleState?.space?.people?.length!==2) return openSharedSpace();
  const memories=sharedItems("diary").sort((a,b)=>b.body.date.localeCompare(a.body.date));
  E("둘의 일기",roomBack()+personalSection("함께한 날",
    memories.map(item=>personalRow("sharedMemory",item.body.title,item.body.date,"book",item.id)).join("")||
    '<p class="personal-empty">캘린더에서 다녀온 데이트에 사진이나 짧은 일기를 남겨 보세요.</p>')+
    u("sharedPlans","우리 캘린더 열기","secondary wide","calendar"),"sharedMemories");
}
async function openSharedSpace() {
  E("둘만의 공간",'<p role="status">우리 공간을 확인하고 있어요.</p>',"sharedSpace");
  const view=we.firstElementChild;
  await refreshCouple();
  if(!F.open || n.dialogKey!=="sharedSpace" || we.firstElementChild!==view)return;
  const space=coupleState?.space;
  if(coupleError) {
    E("둘만의 공간",'<p role="status">공간을 불러오지 못했어요. 연결을 확인해 주세요.</p>'+
      u("sharedSpace","다시 시도","secondary wide"),"sharedSpace");
    return;
  }
  if(!coupleState?.signed)return openCoupleLogin();
  if(space?.people?.length!==2)return openCouplePartner();
  const profile=space.people.map(person=>'<div class="partner-line">'+
    (person.avatar?'<img src="'+O(person.avatar)+'" alt="" referrerpolicy="no-referrer">':
      '<span class="room-initial" aria-hidden="true">'+h(Array.from(person.nickname||"")[0]||"")+'</span>')+
    '<strong>'+h(person.nickname)+'</strong></div>').join("");
  const next=upcomingPlan();
  E("둘만의 공간",'<div class="room-profile">'+profile+'</div>'+
    personalSection("다음 데이트",next?personalRow("coupleEditPlan",next.body.title,
      [next.body.date,next.body.start].filter(Boolean).join(" · "),"calendar",next.id):
      '<p class="personal-empty">아직 예정된 데이트가 없어요.</p>')+
    u("proposeDate","데이트 제안하기","primary wide","calendar")+
    '<div class="room-links">'+
      personalRow("sharedShelf","함께 갈 곳","추천한 장소와 공동 지도","pin")+
      personalRow("sharedPlans","우리 캘린더","예정된 데이트와 지난 일정","calendar")+
      personalRow("sharedMemories","둘의 일기","다녀온 날에 남긴 글과 사진","book")+
      personalRow("sharedPosts","함께 담은 게시물","저장한 인스타 게시물","ig")+
    '</div>'+u("couplePartner","커플 연결 관리","textlink"),"sharedSpace");
}
function personalPage(title, sections) {
  Ue.innerHTML = '<div class="personal-page"><h1>'+h(title)+'</h1>'+sections+'</div>';
}
function personalSection(title, content, headingAction = "") {
  return '<section class="personal-section"><div class="personal-section-head"><h2>'+
    h(title)+'</h2>'+headingAction+'</div>'+content+'</section>';
}
function personalRow(action, title, description, icon, id = "") {
  return '<button type="button" class="personal-row" data-act="'+O(action)+'" data-id="'+O(id)+'">'+
    '<span class="personal-row-icon">'+S(icon,19)+'</span><span class="personal-row-copy"><strong>'+
    h(title)+'</strong>'+(description?'<small>'+h(description)+'</small>':"")+
    '</span>'+S("chevron",15)+'</button>';
}
function personalOptions(title, content) {
  return '<details class="personal-options"><summary>'+h(title)+'</summary><div>'+content+'</div></details>';
}
function planRow(plan, description = "") {
  return personalRow("plan", plan.title, description || _(plan.area)+" · "+plan.stops.length+"곳", "route", plan.id);
}
function savedPlaces() {
  return f.saved.map(U).filter(Boolean);
}
function accountPlaces() {
  return (coupleState?.personal || []).map(row=>row.place).filter(place=>place?.id && place.name);
}
function personalSaved(id) {
  return coupleState?.signed ? (coupleState.personal || []).some(row=>row.id===id) || f.saved.includes(id) :
    f.saved.includes(id);
}
const personalWrites=new Set();
async function saveAccountPlace(id, copyFromDevice=false) {
  if(personalWrites.has(id)) return;
  const place=U(id);
  if(!place) return;
  if(!coupleState?.signed)return openCoupleLogin();
  const remove=(coupleState.personal || []).some(row=>row.id===id);
  if(copyFromDevice && remove){N("이미 내 보관함에 있어요.");return;}
  if(!copyFromDevice && !remove && f.saved.includes(id)){saveDevicePlace(id);return;}
  personalWrites.add(id);
  try {
    const result=await coupleRequest({action:"personal",place:couplePlacePayload(place),remove});
    if(!result?.ok) {N(result?.error || "내 보관함에 저장하지 못했어요. 연결을 확인해 주세요.");return;}
    N(remove?"내 보관함에서 뺐어요.":"내 보관함에 담았어요.");
    await refreshCouple();
    if(F.open && n.dialogKey==="place:"+id)ze(place);
  }finally{personalWrites.delete(id);}
}
function placeActions(place) {
  const shared=placeInterests(place.id).mine;
  return '<div class="place-actions">'+
    u("save",personalSaved(place.id)?"내 장소에서 빼기":"내 장소에 저장","secondary","bookmark",place.id)+
    (pairReady()?(shared?'<span class="shared-interest">함께 갈 곳에 담음</span>':
      u("sharePersonal","함께 갈 곳에 담기","secondary","heart",place.id))+
      u("planFromPlace","일정에 추가","primary wide","calendar",place.id):"")+
    '</div>';
}
function savedPlaceRow(place, sharing=false) {
  const row=personalRow("detail",he(place),place.address || _(place.area),place.group,place.id);
  if(!sharing || coupleState?.space?.people?.length!==2) return row;
  const sent=placeInterests(place.id).mine;
  return '<div class="personal-saved-row">'+row+(sent?'<small class="meta">함께 담음</small>':
    u("sharePersonal","함께 담기","textlink","",place.id))+'</div>';
}
const seoulDay=()=>new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Seoul",year:"numeric",month:"2-digit",day:"2-digit"}).format();
const dayValue=day=>Date.parse(day+"T00:00:00Z");
function plansByDate() {
  return sharedItems("plan").sort((a,b)=>(a.body.date+(a.body.start||"")).localeCompare(b.body.date+(b.body.start||"")));
}
function coupleStart() {
  return sharedItems("relationship").find(item=>item.id==="settings");
}
function editRelationship() {
  const space=coupleState?.space;
  if(space?.people?.length!==2)return openCouplePartner();
  E("연애 시작일",'<form id="couple-form"><label class="field">함께하기 시작한 날<input type="date" name="since" max="'+O(seoulDay())+'" value="'+O(coupleStart()?.body.since||"")+'"></label>'+
    '<button type="submit" class="primary wide">시작일 저장</button><p role="status"></p></form>',"relationship");
  const revision=coupleStart()?.revision||0;
  wireCoupleForm(form=>({action:"relationship",space:space.id,revision,since:form.elements.since.value}),()=>N("시작일을 저장했어요."));
}
function upcomingPlan() {
  return plansByDate().find(item=>!item.body.completed && item.body.date>=seoulDay());
}
function noticesForAccount() {
  const space=coupleState?.space, notices=[];
  if(coupleState?.signed && coupleInvite && space?.people?.length!==2)
    notices.push({id:"pending-invite",title:"받은 커플 초대가 있어요",act:"couplePartner",time:Date.now()});
  if(space?.people?.length!==2)return notices;
  const cutoff=Date.now()-30*86400_000;
  for(const {kind,id,body,updated,revision} of space.items||[]) {
    if(kind==="connection" && body.seat!==space.seat && updated>=cutoff)
      notices.push({id:"connected",title:"상대가 커플 초대를 수락했어요",act:"couplePartner",time:updated});
    if(kind==="heart" && body.seat!==space.seat && body.savedAt>=cutoff)
      notices.push({id:"place:"+id+":"+body.savedAt,title:"상대가 장소를 저장했어요",detail:body.place.name,act:"couplePlace",key:body.place.id,time:body.savedAt});
    if(kind==="plan" && body.editedBy && body.editedBy!==space.seat && updated>=cutoff)
      notices.push({id:"plan:"+id+":"+revision,title:body.completed?"상대가 방문 완료로 표시했어요":revision===1?"상대가 데이트 일정을 만들었어요":"상대가 데이트 일정을 바꿨어요",
        detail:body.title,act:"coupleEditPlan",key:id,time:updated});
  }
  const next=upcomingPlan(), today=seoulDay();
  if(next && dayValue(next.body.date)-dayValue(today)<=86400_000)
    notices.push({id:"soon:"+next.id+":"+next.body.date,title:next.body.date===today?"오늘 데이트가 있어요":"내일 데이트가 있어요",
      detail:next.body.title,act:"coupleEditPlan",key:next.id,time:Date.now()});
  return notices.sort((a,b)=>b.time-a.time).slice(0,20);
}
function noticeKey() {
  const space=coupleState?.space;
  return space?.id && space?.seat ? "danduri:read:"+space.id+":"+space.seat : "";
}
function updateNotifications() {
  const button=k("#notification-toggle");
  let read=[];
  try {read=JSON.parse(localStorage.getItem(noticeKey()) || "[]");} catch {}
  if(!Array.isArray(read))read=[];
  button.hidden=!coupleState?.signed;
  button.querySelector(".notice-dot").hidden=!noticesForAccount().some(item=>!read.includes(item.id));
}
async function openNotifications() {
  if(Date.now()-coupleLastRefresh>10_000)await refreshCouple();
  if(!coupleState?.signed)return;
  const items=noticesForAccount(), key=noticeKey();
  if(key) try {localStorage.setItem(key,JSON.stringify(items.map(item=>item.id)));} catch {}
  updateNotifications();
  E("알림",staleCoupleNotice()+(items.length?items.map(item=>personalRow(item.act,item.title,item.detail||"","calendar",item.key)).join(""):
    '<p class="personal-empty">새로운 소식이 없어요.</p>'),"notifications");
}
k("#notification-toggle").onclick=openNotifications;
function orderEvents(events) {
  return events.sort((a,b)=>a.end.localeCompare(b.end) || a.start.localeCompare(b.start) || a.title.localeCompare(b.title,"ko"));
}
function eventCards(events,today) {
  return '<div class="event-cards">'+events.map(event=>{
    const ending=event.end===today?"오늘 종료":event.end.slice(5).replace("-",".")+"까지";
    return '<button type="button" class="event-card" data-act="eventDetail" data-id="'+O(event.id)+'">'+
      (event.image?'<img class="event-card-image" src="'+O(event.image)+'" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">':"")+
      '<span class="event-card-copy"><span class="meta">'+h(event.kind+" · "+event.district)+'</span>'+
      '<strong>'+h(event.title)+'</strong><span class="event-ending">'+h(ending)+'</span></span></button>';
  }).join("")+'</div>';
}
function wireEventImages(container) {
  for(const image of container.querySelectorAll(".event-card-image, .event-poster")) {
    const remove=()=>{
      if(image.classList.contains("movie-card-image")) image.replaceWith(moviePosterPlaceholder());
      else image.remove();
    };
    if(image.complete && !image.naturalWidth) remove();
    else image.addEventListener("error",remove,{once:true});
  }
}
function moviePosterPlaceholder() {
  const placeholder=document.createElement("span");
  placeholder.className="movie-card-image movie-poster-placeholder";
  placeholder.textContent="포스터 미제공";
  return placeholder;
}
function eventLoading(label) {
  return '<div role="status"><p class="meta">'+h(label)+'</p>'+
    '<div class="event-cards" aria-hidden="true"><div class="event-placeholder"></div>'+
    '<div class="event-placeholder"></div></div></div>';
}
function homeWeek() {
  const today=seoulDay(), now=new Date(dayValue(today));
  const sunday=new Date(now.getTime()+((7-now.getUTCDay())%7)*86400_000).toISOString().slice(0,10);
  if(!eventsData || eventsDay!==fe() || eventsData.status==="loading")
    return eventLoading("이번 주 행사를 불러오는 중이에요.");
  if(eventsData.status!=="ok")return '<p class="meta">행사 정보를 불러오지 못했어요.</p><button type="button" class="textlink" id="home-events-retry">다시 시도</button>';
  const rows=orderEvents((eventsData.events||[]).filter(event=>event.end>=today && event.start<=sunday)).slice(0,2);
  return rows.length?eventCards(rows,today):
    '<p class="meta">이번 주에 표시할 행사가 없어요.</p>';
}
function recommendSavedPlace(id) {
  const place=U(id);
  if(!place || !pairReady())return;
  const previous=n.dialogKey;
  E("함께 갈 곳에 담기",'<p><strong>'+h(place.name)+'</strong><br>'+h(place.address||_(place.area))+'</p>'+
    '<p class="meta">상대방도 함께 갈 곳 목록과 공동 지도에서 볼 수 있어요.</p>'+
    '<button id="confirm-place-recommendation" type="button" class="primary wide">함께 담기</button>',"recommendSavedPlace");
  const confirm=k("#confirm-place-recommendation");
  confirm.onclick=async()=>{
    confirm.disabled=true;
    try {
      if(await saveSharedPlace(id,null) && confirm.isConnected) {
        if(previous==="place:"+id)ze(place);
        else if(previous.startsWith("event:"))openEvent(previous.slice(6));
        else Se();
      }
    } finally {confirm.disabled=false;}
  };
}
function us() {
  if (!coupleBusy && Date.now()-coupleLastRefresh>60_000 &&
      (window.DanduriWeb || window.DanduriNative?.remoteAnalysisAvailable())) refreshCouple();
  const people=coupleState?.space?.people||[], connected=people.length===2, next=upcomingPlan();
  const since=coupleStart()?.body.since;
  const together= since ? Math.round((dayValue(seoulDay())-dayValue(since))/86400_000)+1 : 0;
  const intro=connected ? '<section class="relationship-line"><div class="partner-line">'+people.map(person=>
    person.avatar?'<img src="'+O(person.avatar)+'" alt="" referrerpolicy="no-referrer">':'').join("")+
    '<div><span class="meta">우리가 함께한 지</span><strong>'+h(people.map(person=>person.nickname).join(" · "))+'</strong></div></div>'+
    (together>0?'<b>D+'+together.toLocaleString("ko-KR")+'</b>':coupleState.space.dateExperience?
      '<button type="button" id="edit-home-since" class="textlink">시작일 설정</button>':"")+'</section>':
    (coupleState?.signed?personalSection("우리 둘의 공간",personalRow("couplePartner","상대방 초대","링크로 함께 시작하기","heart")):"");
  personalPage("홈",
    intro+(connected?'<div class="home-room">'+personalRow("sharedSpace","둘만의 공간",next?"다음 데이트 · "+next.body.title:"함께 갈 곳, 일정, 일기","heart")+'</div>':"")+
    (connected?'<div class="home-quick-actions">'+u("sharedShelf","함께 갈 곳","secondary","pin")+
      u("sharedPlans","우리 캘린더","secondary","calendar")+'</div>':"")+
    '<div class="home-actions">'+u("import","인스타에서 장소 가져오기","home-action","ig")+'</div>'+
    u("search","직접 장소 찾기","textlink","search")+
    (coupleState?.signed?personalSection("이번 주 가볼 만한 곳",homeWeek(),u("events","더 보기","textlink")):""));
  wireEventImages(Ue);
  if(k("#edit-home-since"))k("#edit-home-since").onclick=editRelationship;
  if(k("#home-events-retry"))k("#home-events-retry").onclick=()=>{loadEvents();us();};
  if(coupleState?.signed && (!eventsData || eventsDay!==fe())) loadEvents();
}


const eventsSource = "https://data.seoul.go.kr/dataList/OA-15486/A/1/datasetView.do";
let eventsData = null;
let eventsDay = "";
let eventsRequest = 0;
let discoveryFeed = "events";
const eventFilters = {period:"all",district:"",kind:"",free:false};

function loadEvents() {
  eventsDay = fe();
  eventsData = typeof analysisBridge()?.loadEvents === "function"
    ? {status:"loading",events:[]} : {status:"not_configured",events:[]};
  renderEvents();
  if (eventsData.status === "loading") analysisBridge().loadEvents(++eventsRequest);
}
window.danduriEventsResult = (id, raw) => {
  if (id !== eventsRequest) return;
  try { eventsData = JSON.parse(raw); } catch { eventsData = {status:"unavailable",events:[]}; }
  if (n.tab === "events") renderEvents();
  if (n.tab === "home") us();
};
function eventsPage() {
  if (!eventsData || eventsDay !== fe()) loadEvents();
  else renderEvents();
}
function eventOptions(values, selected) {
  return values.map(([value,label])=>'<option value="'+O(value)+'"'+(selected===value?" selected":"")+'>'+h(label)+'</option>').join("");
}
function eventsInPeriod(events) {
  const today = fe();
  const day = new Date(today+"T00:00:00Z");
  const saturday = new Date(day);
  saturday.setUTCDate(day.getUTCDate()+(day.getUTCDay()===0?-1:6-day.getUTCDay()));
  const sunday = new Date(saturday);
  sunday.setUTCDate(saturday.getUTCDate()+1);
  const last = new Date(Date.UTC(day.getUTCFullYear(),day.getUTCMonth()+1,0)).toISOString().slice(0,10);
  const first = eventFilters.period==="weekend" ? saturday.toISOString().slice(0,10) : today;
  const end = eventFilters.period==="weekend" ? sunday.toISOString().slice(0,10) : eventFilters.period==="month" ? last : eventFilters.period==="today" ? today : "9999-12-31";
  return events.filter(event => event.end>=today && event.end>=first && event.start<=end &&
    (eventFilters.period!=="running" || event.start<=today) &&
    (eventFilters.period!=="upcoming" || event.start>today) &&
    (!eventFilters.district || event.district===eventFilters.district) &&
    (!eventFilters.kind || event.kind===eventFilters.kind) && (!eventFilters.free || event.free));
}
function renderEvents() {
  if (n.tab!=="events") return;
  const events = eventsData.events || [];
  const movies = Array.isArray(eventsData.movies) ? eventsData.movies : [];
  const boxOffice = eventsData.box_office;
  const recentMovies = Array.isArray(boxOffice?.movies) ? boxOffice.movies : [];
  const hasMovies = Boolean(movies.length || recentMovies.length);
  const source = '<p class="personal-empty">'+T(eventsSource,"출처 · 서울 열린데이터광장")+'</p>';
  const showMovies = hasMovies && (discoveryFeed==="movies" || !events.length);
  const explore = hasMovies && events.length ? '<div class="shelf-tabs" aria-label="탐색 종류">'+
    [["events","행사"],["movies","영화"]].map(([feed,label])=>'<button type="button" class="chip" data-feed="'+feed+
      '" aria-pressed="'+((feed==="movies")===Boolean(showMovies))+'">'+label+'</button>').join("")+'</div>' : "";
  function wireFeeds() {
    Ue.querySelectorAll("[data-feed]").forEach(button=>button.onclick=()=>{
      discoveryFeed=button.dataset.feed; renderEvents();
      Ue.querySelector('[aria-pressed="true"][data-feed]')?.focus();
    });
  }
  if (showMovies) {
    const entries=recentMovies.length ? recentMovies : movies;
    const credit=entries.some(movie=>movie.image) ?
      '<aside class="movie-credit" aria-label="영화 데이터 출처"><img src="./tmdb-credit.svg" alt="TMDB" width="56">'+
      '<p>This product uses the TMDB API but is not endorsed or certified by TMDB.</p></aside>' : "";
    const count=value=>Number.isSafeInteger(value)?value.toLocaleString("ko-KR")+"명":"";
    personalPage("둘러보기",explore+'<h2>'+(recentMovies.length?"일별 박스오피스":"국내 상영작")+'</h2>'+
      (recentMovies.length?'<p class="meta">'+h(boxOffice.day)+' 국내 극장 관객 집계 · 영화진흥위원회 KOBIS</p>':"")+
      '<div class="event-cards">'+entries.map(movie=>
      '<button type="button" class="event-card" data-movie="'+O(movie.id)+'">'+
      (movie.image?'<img class="event-card-image movie-card-image" src="'+O(movie.image)+'" alt="" loading="lazy" referrerpolicy="no-referrer">':moviePosterPlaceholder().outerHTML)+
      '<span class="event-card-copy"><strong>'+h(movie.title)+'</strong>'+
      (movie.audience?'<small class="meta">'+h([movie.rank?movie.rank+"위":"",count(movie.audience)+" 관람"]
        .filter(Boolean).join(" · "))+'</small>':"")+'</span></button>').join("")+'</div>'+credit);
    wireEventImages(Ue);
    wireFeeds();
    Ue.querySelectorAll("[data-movie]").forEach(button=>button.onclick=()=>{
      const movie=entries.find(item=>String(item.id)===button.dataset.movie);
      const details=[["개봉일",movie.release],["장르",movie.genres],["상영 시간",movie.runtime?movie.runtime+"분":""],
        ["관람 등급",movie.classification],["감독",movie.directors],["일일 관객",count(movie.audience)],["누적 관객",count(movie.total)],
        ["상영 횟수",movie.showings?movie.showings.toLocaleString("ko-KR")+"회":""]].filter(([,value])=>value);
      E(movie.title,(movie.image?'<img class="event-poster" src="'+O(movie.image)+'" alt="'+O(movie.title)+' 포스터" referrerpolicy="no-referrer">':"")+
        (details.length?'<dl class="event-details">'+details.map(([label,value])=>'<dt>'+h(label)+'</dt><dd>'+h(value)+'</dd>').join("")+'</dl>':"")+
        '<p class="meta">상영 시간과 예매는 극장에서 확인해 주세요.</p>',"movie");
      wireEventImages(F);
    });
    return;
  }
  if (eventsData.status!=="ok") {
    const loading = eventsData.status==="loading";
    if(loading){personalPage("둘러보기",eventLoading("서울 행사 일정을 불러오는 중이에요."));return;}
    const message = eventsData.status==="not_configured"
      ? "서울 행사 목록을 앱에서 아직 볼 수 없어요." : "지금은 행사 일정을 불러올 수 없어요.";
    personalPage("둘러보기",'<p class="personal-empty" role="status">'+message+'</p>'+
      u("retryEvents","다시 불러오기","textlink","")+
      (eventsData.reason==="beta_access_required" ? u("openCoupleLogin","로그인","textlink","lock") : "")+source);
    return;
  }
  const districts = [...new Set(events.map(event=>event.district))].sort((a,b)=>a.localeCompare(b,"ko"));
  const kinds = ["전시","축제","팝업","공연·기타","체험"].filter(kind=>events.some(event=>event.kind===kind));
  if (eventFilters.kind && !kinds.includes(eventFilters.kind)) eventFilters.kind = "";
  if (eventFilters.district && !districts.includes(eventFilters.district)) eventFilters.district = "";
  const freshness = eventsData.stale
    ? '<p class="meta" role="status">'+h(eventsData.as_of || "")+'에 확인한 행사예요. 방문 전 공식 안내를 확인해 주세요.</p>'
    : "";
  personalPage("둘러보기",
    explore+'<div class="events-filters"><label class="field">기간<select id="events-period">'+eventOptions([["all","진행 중·예정"],["running","진행 중"],["upcoming","예정"],["today","오늘"],["weekend","이번 주말"],["month","이번 달"]],eventFilters.period)+'</select></label>'+
    '<label class="field">지역<select id="events-district">'+eventOptions([["","서울 전체"],...districts.map(d=>[d,d])],eventFilters.district)+'</select></label>'+
    '<label class="field">종류<select id="events-kind">'+eventOptions([["","모든 행사"],...kinds.map(kind=>[kind,kind])],eventFilters.kind)+'</select></label>'+
    '<label class="event-free"><input type="checkbox" id="events-free" '+(eventFilters.free?"checked":"")+'> 무료만</label></div>'+
    freshness+'<section id="event-list" aria-live="polite"></section>'+source);
  let visible = 30;
  function showList() {
    const selected = orderEvents(eventsInPeriod(events));
    const today=fe();
    const list = k("#event-list");
    list.innerHTML = selected.length ? eventCards(selected.slice(0,visible),today)
      : '<p class="personal-empty">조건에 맞는 행사가 없어요.</p>';
    wireEventImages(list);
    if (selected.length>visible) {
      list.insertAdjacentHTML("beforeend",'<button type="button" class="secondary wide" id="events-more">행사 더 보기</button>');
      k("#events-more").onclick=()=>{
        const first = visible;
        visible+=30;
        showList();
        list.querySelectorAll('[data-act="eventDetail"]')[first]?.focus({preventScroll:true});
      };
    }
  }
  for (const field of ["period","district","kind","free"]) {
    k("#events-"+field).addEventListener("change", ({target})=>{
      eventFilters[field] = field==="free" ? target.checked : target.value;
      visible=30;
      showList();
    });
  }
  showList();
  wireFeeds();
}
async function openEvent(id) {
  const event = eventsData?.events?.find(item=>item.id===id);
  if (!event || event.end<fe()) return;
  const sheet = "event:"+id;
  const official = event.detail_url || event.url;
  E(event.title,
    (event.image ? '<img id="event-poster" class="event-poster" src="'+O(event.image)+'" alt="'+O(event.title)+' 포스터" decoding="async" referrerpolicy="no-referrer">' : "")+
    '<dl class="event-details"><dt>기간</dt><dd>'+h(event.start+(event.start===event.end?"":" ~ "+event.end))+
    '</dd>'+(event.hours ? '<dt>시간</dt><dd>'+h(event.hours)+'</dd>' : "")+
    '<dt>장소</dt><dd>'+h(event.venue+" · "+event.district)+'</dd><dt>요금</dt><dd>'+h(event.price)+'</dd></dl>'+
    '<div id="event-place" class="event-actions"><button type="button" id="event-plan" class="primary wide">일정에 추가</button><div id="event-nearby"></div></div>'+
    (event.summary ? '<p>'+h(event.summary)+'</p>' : "")+
    (event.booking_url ? T(event.booking_url,"예약 페이지 열기") : "")+
    (official && official!==event.booking_url ? T(official,"공식 행사 안내") : "")+
    (event.url && event.url!==official && !event.booking_url ? T(event.url,"주최 측 페이지") : "")+
    '<p class="personal-empty">'+T(eventsSource,"출처 · 서울 열린데이터광장")+'</p>',sheet);
  wireEventImages(F);
  const target = k("#event-nearby");
  let place;
  k("#event-plan").onclick=()=>{
    if(!coupleState?.signed){openCoupleLogin();return;}
    if(coupleState.space?.people?.length!==2){openCouplePartner();return;}
    const today=fe();
    if(event.end<today){N("종료된 행사예요.");return;}
    if(place){pickPlanForPlace(place,event);return;}
    editCouplePlan(null,{title:event.title,date:event.start>today?event.start:today,suggestedVenue:event.venue});
  };
  if (Number.isFinite(event.lat) && Number.isFinite(event.lng)) {
    try {
      const directory = await ke();
      place = Mt(directory,event.venue,event.district,"",12).find(candidate=>
        (ye(candidate.name)===ye(event.venue) || ye(he(candidate))===ye(event.venue)) && Q(candidate,event)<=250);
    } catch { /* The public event stays readable if the map directory is unavailable. */ }
  }
  if (!target.isConnected || n.dialogKey!==sheet) return;
  if (place) {
    ta(place);
    target.innerHTML = u("nearbyCourse","주변 데이트 코스 만들기","secondary wide","route",place.id)+
      (pairReady() && !placeInterests(place.id).mine?u("sharePersonal","함께 갈 곳에 담기","textlink","heart",place.id):"");
  }
}
function qs(e){X("course_view");let t=e.stops.map(U).filter(Boolean);E(e.title,'<img class="record-image" src="./photos/'+O(e.photo)+'" alt="'+O(e.subject)+'"><span class="tag">\uD3B8\uC9D1\uC2E4 \uCD94\uCC9C \xB7 '+h(_(e.area))+"</span><p>"+h(e.summary)+'</p><p class="meta">\uC57D '+e.time+"\uBD84 \xB7 2\uC778 \uACC4\uD68D \uC608\uC0B0 "+e.cost.toLocaleString("ko-KR")+"\uC6D0. "+h(e.costNote||"\uCCB4\uB958\xB7\uC9C0\uCD9C \uACC4\uD68D \uC608\uC2DC\uC774\uBA70 \uC1FC\uD551 \uAE08\uC561\uC740 \uBCC4\uB3C4\uC608\uC694.")+"</p>"+t.map(wt).join("")+u("keepFeatured","\uB0B4 \uCF54\uC2A4\uC5D0 \uAC00\uC838\uC624\uAE30","primary","route",e.id)+u("shareFeatured","\uC5F0\uC778\uC5D0\uAC8C \uB9C1\uD06C \uACF5\uC720","secondary","share",e.id),"featured")}
function Js() {
  const other=coupleState?.space?.people?.find(user=>user.seat!==coupleState.space?.seat);
  personalPage("프로필",
    (coupleState?.signed ? personalRow("couplePartner",other?"커플 연결 관리":"커플 연결",
      other ? other.nickname+" · 커플 연결됨" : "상대방 초대","heart") : coupleGate("프로필"))+
    (other?personalRow("sharedSpace","둘만의 공간","함께 남긴 기록","book"):"")+
    (coupleState?.signed ? personalRow("accountSettings","계정 관리",coupleState.nickname,"lock") : "")+
    (coupleState?.space?.dateExperience && other?'<button type="button" id="profile-start-date" class="secondary wide">연애 시작일'+
      (coupleStart()?.body.since?" · "+h(coupleStart().body.since):" 설정")+'</button>':"")+
    personalRow("deviceRecords","이 기기 기록","예전에 저장한 코스, 일기, 백업","book")+
    personalOptions("도움말 및 출처",
      personalRow("credits","장소·지도 출처","","map")+
      (window.DanduriWeb ? personalRow("iphoneHelp","iPhone 설치와 공유","","ig") : "")+
      ""));
  if(k("#profile-start-date"))k("#profile-start-date").onclick=editRelationship;
}

function Zs(){var C,j;let e=n.area;B[e]&&!$().length&&ke().then(()=>{n.tab==="map"&&n.area===e&&q()}).catch(()=>{});let t=!!(B[e]||n.mapped);(C=window.DanduriMaps)!=null&&C[t?"seoul":e]||ls(t).then(()=>{n.tab==="map"&&n.area===e&&q()}).catch(v=>{n.tab==="map"&&n.area===e&&N(v.message)});let o=(((j=n.mapped)==null?void 0:j.area)===e?n.mapped.rows:B[e]?Xt(e,n.selected):Ve()).filter(v=>(n.mapped||v.area===n.area)&&ds(v,n.filter)),i=G[n.area].center,r=o.find(v=>v.id===n.selected)||o[0],l=G[n.area],c=n.selected&&r?[r,...o.filter(v=>v.id!==r.id)]:o,p=["all","cafe","shop","exhibition","experience","popup","walk","food","culture"].map(v=>'<button aria-pressed="'+(v===n.filter)+'" class="chip '+(v===n.filter?"active":"")+'" data-act="filter" data-id="'+v+'">'+S(v,14)+h(v==="all"?"\uC804\uCCB4":Ut[v]||le[v])+"</button>").join(""),d=Ge.find(v=>v.file.startsWith(n.area==="seongsu"?"seongsu":n.area==="hongdae"?"yeonnam":"anguk")),y=Ve().find(v=>v.area===n.area&&ea(v)),b=!B[n.area]&&d&&y&&!n.pin&&n.filter==="all"?'<button class="spotlight" data-act="detail" data-id="'+O(y.id)+'"><img alt="'+O(d.caption)+'" src="./photos/'+O(d.file)+'"><span><small>'+h(_(n.area))+" \xB7 \uB3D9\uB124 \uC0B0\uCC45</small><strong>"+h(y.name)+"</strong></span><i>"+S("arrow",18)+"</i></button>":"";Ue.innerHTML=$e("\uB458\uC774 \uAC08 \uC9C0\uB3C4",Ys(),"\uC11C\uC6B8 "+l.district)+'<div class="filters" aria-label="\uC7A5\uC18C \uC885\uB958">'+p+'</div><div class="mapwrap">'+(n.pin?'<div class="pin-mode"><span>\uC9C0\uB3C4\uC5D0\uC11C \uAC00\uAC8C \uC704\uCE58\uB97C \uB20C\uB7EC \uC8FC\uC138\uC694</span>'+u("cancelPin","\uCDE8\uC18C","")+"</div>":"")+'<div class="mapbox" id="map-view" aria-label="\uC11C\uC6B8 '+h(_(n.area))+' \uC7A5\uC18C \uC9C0\uB3C4"><canvas aria-hidden="true"></canvas><div class="markers"></div><div class="map-controls">'+u("plus","","","plus")+u("minus","","","minus")+u("recenter","","","aim")+'</div><div class="map-info"><span class="scale"></span><a class="credit" data-ext href="https://www.openstreetmap.org/copyright">\xA9 OpenStreetMap contributors</a></div></div></div><button class="map-plan" data-act="recommend">'+S("sparkle",21)+"<strong>\uB458\uC774 \uC88B\uC544\uD560 \uCF54\uC2A4 \uC9DC\uAE30</strong>"+S("arrow",18)+"</button>"+b+'<section class="section">'+ue(n.filter==="all"?"\uC774 \uB3D9\uB124\uC5D0\uC11C \uAC00\uBCFC \uACF3":(n.filter==="popup"?"\uD31D\uC5C5":le[n.filter])+" \uB458\uB7EC\uBCF4\uAE30",c.length+"\uACF3")+c.slice(0,36).map(wt).join("")+(c.length?"":'<p class="empty-state">\uC774 \uB3D9\uB124\uC5D0 \uD655\uC778\uD55C \uC7A5\uC18C\uAC00 \uC544\uC9C1 \uC5C6\uC5B4\uC694. \uC778\uC2A4\uD0C0 \uB9C1\uD06C\uB97C \uB2F4\uC544 \uC9C1\uC811 \uD540\uC744 \uCD94\uAC00\uD560 \uC218 \uC788\uC5B4\uC694.</p>')+'</section><section class="section">'+T(se+"/?view=courses","\uC0AC\uB78C\uB4E4\uC774 \uB2E4\uB140\uC628 \uCF54\uC2A4 \uAD6C\uACBD\uD558\uAE30")+(B[n.area]?'<small class="muted">\uC11C\uC6B8 \uAC1C\uC694 \uC9C0\uB3C4 \xB7 \uC8FC\uC694 \uB3C4\uB85C\uC640 \uC704\uCE58</small>':"")+'<div class="section-foot">\uC11C\uC6B8 \uC7A5\uC18C \uC9C0\uB3C4'+u("credits","\uC9C0\uB3C4 \xB7 \uC0AC\uC9C4 \uCD9C\uCC98","")+"</div></section>";let m=k("#map-view");[["plus","\uC9C0\uB3C4 \uD655\uB300"],["minus","\uC9C0\uB3C4 \uCD95\uC18C"],["recenter","\uC774 \uB3D9\uB124 \uB2E4\uC2DC \uBCF4\uAE30"]].forEach(([v,I])=>m.querySelector('[data-act="'+v+'"]').setAttribute("aria-label",I));let x=n.pose||{lng:i[0],lat:i[1],scale:B[n.area]?12:n.area==="hongdae"?5.6:n.area==="anguk"?3.3:3.65};n.map=new _e(m,{area:n.mapped&&new Set(o.map(v=>v.area)).size>1?"seoul":n.area,places:o.slice(0,65),active:r==null?void 0:r.id,pose:x,start:i,onMapPoint:n.pin?so:null,onPose:v=>{n.pose=v;let I=m.querySelector(".scale"),M=v.scale*44,P=M>160?100:M>78?50:25;I.textContent=P+" m",I.style.width=P/v.scale+"px"}})}var Ja=0;function gt(e="",t=""){n.searchMode=e,n.countedSearch=!1;let a=Object.entries(B).map(([s,o])=>'<option value="'+s+'">'+h(o.name)+"</option>").join("");E(e==="import"?"\uAC8C\uC2DC\uBB3C\uC5D0 \uB098\uC628 \uC7A5\uC18C \uCC3E\uAE30":e==="saved"?"\uC800\uC7A5\uD55C \uC7A5\uC18C \uCC3E\uAE30":"\uC11C\uC6B8 \uC7A5\uC18C \uAC80\uC0C9",'<label class="field">\uC7A5\uC18C\xB7\uC9C0\uC810\xB7\uC8FC\uC18C<input id="place-search" type="search" maxlength="85" placeholder="\uC608) \uD504\uB9B3\uCE20 \uB3C4\uD654\uC810, \uC131\uC218 \uCE74\uD398" value="'+O(t)+'"></label><div class="search-filters"><select id="search-district" aria-label="\uC9C0\uC5ED"><option value="">\uC11C\uC6B8 \uC804\uCCB4</option>'+a+'</select><select id="search-category" aria-label="\uC885\uB958"><option value="">\uBAA8\uB4E0 \uC885\uB958</option>'+Object.entries(Ut).map(([s,o])=>'<option value="'+s+'">'+h(o)+"</option>").join("")+'</select></div><div id="search-results" aria-live="polite"></div>'+(e!=="saved"&&analysisBridge()?.remoteAnalysisAvailable?.()?u("publicSearch","공공 상가정보도 검색","secondary wide","search")+'<div id="public-search-results" role="status"></div>':"")+'<div id="provider-search"></div>'+(e==="import"?u("backImport","\uC6D0\uBCF8 \uB9C1\uD06C\uB85C \uB3CC\uC544\uAC00\uAE30","textlink"):""),"search"),aa(t),k("#place-search").focus(),n.providerChecked?Za():fetch("/api/place-provider").then(s=>s.json()).then(s=>{n.providerChecked=!0,n.hasProvider=s.enabled===!0,Za()}).catch(()=>{})}function Za(){let e=k("#provider-search");e&&n.hasProvider&&(e.innerHTML=u("provider","\uCE74\uCE74\uC624\uC5D0\uC11C \uCD94\uAC00 \uAC80\uC0C9","textlink"))}function ta(e){Qt.set(e.id,e)}async function aa(e){var l,c;let t=++Ja,a=((l=k("#search-district"))==null?void 0:l.value)||"",s=((c=k("#search-category"))==null?void 0:c.value)||"",o=k("#search-results");if(!o)return;let i=[...pe,...f.pins,...f.directory],r=(p,d=!1,y=!1)=>{if(t!==Ja||!k("#search-results"))return;let b=n.searchMode==="saved"?Le([...accountPlaces(),...savedPlaces()]):p,m=!!(e.trim()||a||s||n.searchMode==="saved"),x=m?Mt(b,e,a,s,28):pe.slice(0,5);m&&!d&&!n.countedSearch&&(e.trim()||a||s)&&(n.countedSearch=!0,X("place_search")),x.forEach(ta),n.lastResults=x;let C=m?x:pe.slice(0,5);o.innerHTML=(d?'<p class="meta" role="status">\uC11C\uC6B8 \uC7A5\uC18C \uBAA9\uB85D\uC744 \uBD88\uB7EC\uC624\uB294 \uC911\u2026</p>':y?'<p class="meta">\uC774 \uAE30\uAE30\uC5D0 \uC788\uB294 \uC7A5\uC18C\uB97C \uBA3C\uC800 \uBCF4\uC5EC\uB4DC\uB824\uC694.</p>':"")+(m?"":'<p class="meta">\uB3D9\uB124\uB098 \uAC00\uAC8C \uC774\uB984\uC73C\uB85C \uCC3E\uAC70\uB098 \uC9C0\uC5ED\uACFC \uC885\uB958\uB97C \uACE8\uB77C \uBCF4\uC138\uC694.</p>')+(m&&x.length&&!n.searchMode?u("searchMap","\uACB0\uACFC\uB97C \uC9C0\uB3C4\uC5D0\uC11C \uBCF4\uAE30","secondary wide","map"):"")+(C.length?C.map(j=>'<button type="button" class="search-result" data-act="selectResult" data-id="'+O(j.id)+'">'+S(j.group,16)+"<strong>"+h(he(j))+"</strong><small>"+h((j.categoryLabel||le[j.group])+" \xB7 "+(j.address||_(j.area)))+"</small></button>").join(""):'<p class="helperbox">\uAC80\uC0C9 \uACB0\uACFC\uAC00 \uC5C6\uC5B4\uC694. \uC9C0\uC810\uBA85\uC774\uB098 \uB3C4\uB85C\uBA85\uC73C\uB85C \uB2E4\uC2DC \uCC3E\uC544\uBCF4\uC138\uC694.</p>'+(n.searchMode==="import"?u("searchKeepLink","\uC6D0\uBCF8 \uB9C1\uD06C\uB9CC \uC800\uC7A5","secondary wide","link"):u("clearSearch","\uAC80\uC0C9 \uC870\uAC74 \uC9C0\uC6B0\uAE30","textlink")))+(m?'<small class="muted">\uB2E8\uB458\uC774 \uD3B8\uC9D1\uC2E4 \xB7 \uC11C\uC6B8\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \xA9 OpenStreetMap contributors</small>':"")};if(n.searchMode==="saved"){r(i);return}if(!e.trim()&&!a&&!s){r(i),ke().catch(()=>{});return}if($().length){r([...i,...$()]);return}r(i,!0);try{r([...i,...await ke()])}catch(p){r(i,!1,!0)}}function $a(e,t){if(!e.length)return;let a=t||e[0];Ee(a.area),n.selected=a.id;let s=t?[a,...e.filter(l=>l.id!==a.id&&l.area===a.area)]:e;n.mapped={area:a.area,rows:s};let o=!t&&s.length>1,i=s.map(l=>l.lng),r=s.map(l=>l.lat);n.pose=o?{lng:(Math.min(...i)+Math.max(...i))/2,lat:(Math.min(...r)+Math.max(...r))/2,scale:Math.max(4,(Math.max(...i)-Math.min(...i))*88500/310,(Math.max(...r)-Math.min(...r))*111200/235)}:{lng:a.lng,lat:a.lat,scale:4.2},H("map")}function ze(e){X("detail");let t=cs(e),a=e.booking,s=e.sourceUrl,o=ea(e);E(he(e),'<div class="actions"><span class="tag">'+h(le[e.group])+'</span><span class="meta">'+h(_(e.area))+"</span></div>"+'<p class="place-address">'+S("pin",16)+" "+h(e.address||"직접 찍은 위치")+"</p>"+publicPlaceCredit(e)+placeActions(e)+(o?'<img class="record-image" src="./photos/'+O(o.file)+'" alt="'+O(o.caption)+'">':"")+(e.description||e.civicId||e.custom?"<p>"+h(e.description||(e.civicId?"\uC11C\uC6B8\uC2DC \uACF5\uAC1C \uC790\uB8CC\uC5D0 \uC218\uB85D\uB41C \uC7A5\uC18C\uC608\uC694. \uBC29\uBB38 \uAC00\uB2A5 \uC2DC\uAC04\uACFC \uC774\uC6A9 \uC870\uAC74\uC740 \uC6B4\uC601\uCC98\uC5D0\uC11C \uD655\uC778\uD574 \uC8FC\uC138\uC694.":be(e.id)?"2026\uB144 11\uC6D4 14\uC77C \uACF5\uAC1C \uC9C0\uB3C4 \uC790\uB8CC\uC608\uC694. \uBC29\uBB38 \uC804\uC5D0 \uD604\uC7AC \uC704\uCE58\uC640 \uC6B4\uC601 \uC5EC\uBD80\uB97C \uD655\uC778\uD574 \uC8FC\uC138\uC694.":e.custom?"\uC9C1\uC811 \uC704\uCE58\uB97C \uC9C0\uC815\uD55C \uC7A5\uC18C\uC608\uC694.":""))+"</p>":"")+(t?'<div class="helperbox"><b>'+(t.kind==="exhibition"?"\uC9C4\uD589 \uC911\uC778 \uC804\uC2DC":"\uC9C4\uD589 \uC911\uC778 \uD31D\uC5C5")+"</b><p>"+h(t.title)+"</p>"+h(t.start+" ~ "+t.end)+"<br>"+T(t.sourceUrl,"\uD589\uC0AC \uACF5\uC2DD \uC548\uB0B4")+"</div>":e.popupKind==="venue"?'<div class="helperbox">\uD31D\uC5C5\uC774 \uC5F4\uB9AC\uB294 \uACF5\uAC04\uC774\uC5D0\uC694. \uBC29\uBB38\uD560 \uB0A0\uC758 \uD589\uC0AC \uC77C\uC815\uC740 \uC6B4\uC601\uCC98\uC5D0\uC11C \uD655\uC778\uD574 \uC8FC\uC138\uC694.</div>':"")+'<div class="rowactions">'+T("https://map.naver.com/p/search/"+encodeURIComponent(e.address?e.name+" "+e.address:e.name),"\uB124\uC774\uBC84\uC9C0\uB3C4 \uC5F4\uAE30")+(s?T(s,e.sourceLabel||"\uACF5\uC2DD \uC548\uB0B4"):"")+((e.visitorInfoUrl||e.officialUrl)&&(e.visitorInfoUrl||e.officialUrl)!==s?T(e.visitorInfoUrl||e.officialUrl,"\uC6B4\uC601\uCC98 \uD655\uC778"):"")+(!e.custom&&!e.civicId&&!be(e.id)&&!isPublicPlace(e.id)?T(se+"/places/"+encodeURIComponent(e.id),"\uBC29\uBB38 \uD6C4\uAE30 \uBCF4\uAE30"):"")+(a&&(!a.end||fe()<=a.end)?T(a.url||a.sourceUrl||a.link,a.label||"\uACF5\uC2DD \uC608\uC57D\uCC98"):"")+"</div>"+(e.checkedOn?'<small class="muted">\uC7A5\uC18C \uC815\uBCF4 \uD655\uC778 '+h(e.checkedOn)+"</small>":"")+personalOptions("주변 코스와 보관 관리",
    u("nearbyCourse","주변 식당·카페 보기","textlink","route",e.id)+
    u("recommend","여기서 코스 짜기","textlink","sparkle",e.id)+
    (coupleState?.signed && f.saved.includes(e.id) && !accountPlaces().some(place=>place.id===e.id)?
      u("movePrivate","이 기기 장소를 내 계정에 복사","textlink","lock",e.id):"")),"place:"+e.id)}function sa(e,t,a,s,o){return'<div class="empty"><span class="tile">'+S(e,23)+"</span><h3>"+h(t)+"</h3><p>"+h(a)+"</p>"+u(s,o,"smallbtn")+"</div>"}
let personalQuery="";
let personalCategory="";
function $s() {
  const device=savedPlaces();
  const places=[...new Map([...device,...accountPlaces()].map(place=>[place.id,place])).values()];
  const groups=[...new Set(places.map(place=>place.group))].sort();
  if(!groups.includes(personalCategory)) personalCategory="";
  const storedLinks=f.imports.map(link=>{
    const place=U(link.place);
    return '<article class="personal-link"><strong>'+h((place && he(place)) || link.note || "인스타 게시물")+
      '</strong><div class="rowactions">'+T(link.url,"원본 보기")+
      u("editImport",link.place?"장소 수정":"장소 연결","textlink","pin",link.id)+
      u("removeLink","삭제","textlink","",link.id)+'</div></article>';
  }).join("");
  const matching=()=>{
    const query=ye(personalQuery);
    return places.filter(place=>(!personalCategory||personalCategory===place.group) &&
      (!query||ye([he(place),place.address,_(place.area)].filter(Boolean).join(" ")).includes(query)));
  };
  function updateList() {
    const list=k("#personal-place-list");
    if(!list)return;
    list.innerHTML=matching().map(place=>savedPlaceRow(place,true)).join("")||
      '<p class="personal-empty">검색 조건과 일치하는 장소가 없어요.</p>';
  }
  if(k("#personal-search")===document.activeElement && places.length) {
    updateList();
    return;
  }
  const linksOpen=k("#personal-posts")?.open;
  personalPage("저장",
    personalSection("내 장소",
      '<div class="personal-actions">'+u("search","새 장소 찾기","secondary","search")+
      (places.length?'<button type="button" class="textlink" id="personal-map">내 지도 보기</button>':"")+'</div>'+
      (places.length?'<div class="shared-filters"><label class="field">내 장소 검색<input id="personal-search" type="search" maxlength="80" value="'+O(personalQuery)+'" placeholder="이름, 동네, 주소"></label>'+
        '<label class="field">종류<select id="personal-category">'+eventOptions([["","전체"],...groups.map(group=>[group,le[group]||"기타"])],personalCategory)+'</select></label></div>'+
        '<div id="personal-place-list" aria-live="polite"></div>':
        '<p class="personal-empty">가보고 싶은 식당이나 카페를 찾아 저장해 보세요.</p>'))+
    (storedLinks?'<details id="personal-posts" class="personal-options"'+(linksOpen?' open':'')+'><summary>이 기기에 담은 게시물</summary><div>'+storedLinks+'</div></details>':""));
  const input=k("#personal-search"), category=k("#personal-category"), map=k("#personal-map");
  if(input)input.oninput=()=>{personalQuery=input.value;updateList();};
  if(category)category.onchange=()=>{personalCategory=category.value;updateList();};
  if(map)map.onclick=()=>openSavedMap(matching(),false);
  updateList();
}

function Qe(e){return'<ol class="timeline">'+e.map((t,a)=>"<li><b>"+(a+1)+"</b><strong>"+h(t.name)+"</strong><small>"+h(le[t.group]||"\uC7A5\uC18C")+"</small></li>").join("")+"</ol>"}
function Qs() {
  personalPage("데이트",
    personalSection("데이트 준비",u("recommend","AI로 데이트 코스 만들기","primary wide","sparkle")+
      (pairReady()?personalRow("sharedPlans","우리 캘린더","함께 잡은 일정과 지난 데이트","calendar"):
        coupleState?.signed?personalRow("couplePartner","상대방 초대","","heart"):""))+
    (f.plans.length?personalSection("내가 만든 코스",f.plans.map(plan=>planRow(plan)).join("")):""));
}
function openDeviceRecords() {
  const featured=je.filter(course=>f.saved.includes("featured:"+course.id));
  E("이 기기 기록",
    (f.plans.length?personalSection("내가 만든 코스",f.plans.map(plan=>planRow(plan)).join("")):"")+
    (featured.length?personalSection("저장한 추천 코스",featured.map(course=>personalRow("featured",course.title,"","route",course.id)).join("")):"")+
    personalRow("diary","이 기기 일기","","book")+ps("plans")+
    personalRow("backupMenu","개인 기록 백업·복구","","lock"),"deviceRecords");
}
function ps(e){return u("legacy",e==="diary"?"\uAE30\uC874 \uCF54\uC2A4 \uB2E4\uC774\uC5B4\uB9AC \uC5F4\uAE30":"\uAE30\uC874 \uCF54\uC2A4 \uC77C\uC815 \uC5F4\uAE30","action-link","book",e)}function Xs(){Ue.innerHTML=$e("이 기기 일기",u("write","\uC77C\uAE30 \uC4F0\uAE30","area","pen"))+'<section class="section">'+ue("\uC774 \uAE30\uAE30\uC758 \uC77C\uAE30",f.diaries.length+"\uD3B8")+(f.diaries.length?[...f.diaries].sort((e,t)=>t.date.localeCompare(e.date)).map(e=>'<article class="panel"><button class="record-preview" data-act="entry" data-id="'+O(e.id)+'">'+(e.photo?'<img class="tiny-cover photo-load" data-key="'+O(e.photo)+'" alt="\uC77C\uAE30 \uC0AC\uC9C4">':'<span class="tile">'+S("book",24)+"</span>")+'<div><span class="kicker">'+h(e.date+(e.mood?" \xB7 "+e.mood:""))+"</span><strong>"+h(e.title)+'</strong><small class="meta">'+h((e.note||"").slice(0,42))+"</small></div>"+S("chevron",16)+"</button></article>").join(""):sa("book","\uC624\uB298\uC744 \uD55C \uC7A5 \uB0A8\uACA8\uC694","\uB2E4\uB140\uC628 \uCF54\uC2A4\uC5D0 \uC0AC\uC9C4 \uD55C \uC7A5, \uAE30\uC5B5\uD558\uACE0 \uC2F6\uC740 \uB9D0 \uD55C \uC904\uC774\uBA74 \uCDA9\uBD84\uD574\uC694.","write","\uCCAB \uC77C\uAE30 \uC4F0\uAE30"))+ps("diary")+"</section>",oa(Ue)}var We=[];function eo(){for(let e of We)URL.revokeObjectURL(e);We=[]}async function oa(e){for(let t of e.querySelectorAll(".photo-load"))try{let a=await ve("get",t.dataset.key);if(a&&t.isConnected){let s=URL.createObjectURL(a);We.push(s),t.src=s}}catch(a){}}function q(){var e;(e=n.map)==null||e.destroy(),n.map=null,eo(),k("#tabs").innerHTML=Hs.map(([t,a,s])=>'<button type="button" class="tab '+(n.tab===t||t==="home"&&n.tab==="map"||t==="us"&&n.tab==="diary"?"on":"")+'" data-act="'+(t==="us"?"ourHome":t)+'" aria-current="'+(n.tab===t||t==="home"&&n.tab==="map"||t==="us"&&n.tab==="diary"?"page":"false")+'"><i>'+S(s,20)+"</i>"+a+"</button>").join(""),{home:us,events:eventsPage,map:Zs,us:Js,saved:$s,plans:Qs,diary:Xs}[n.tab]()}var Fe="danduri-import-draft-v1";function Xe(e){try{if(e===void 0)return JSON.parse(localStorage.getItem(Fe)||sessionStorage.getItem(Fe)||"null");e?localStorage.setItem(Fe,JSON.stringify(e)):localStorage.removeItem(Fe),sessionStorage.removeItem(Fe)}catch(t){}}var hs="danduri-earlier-imports-v1";function ra(){try{return JSON.parse(localStorage.getItem(hs)||"[]")}catch(e){return[]}}function to(e){let t=Xe(),a=(o,i)=>(o.url||o.raw)===(i.url||i.raw),s=ra().filter(o=>!a(o,e)&&(!t||!a(o,t)));t!=null&&t.raw&&!a(t,e)&&s.unshift(t);try{localStorage.setItem(hs,JSON.stringify(s.slice(0,8)))}catch(o){N("\uAE30\uAE30 \uC800\uC7A5 \uACF5\uAC04\uC744 \uD655\uC778\uD574 \uC8FC\uC138\uC694.")}}function me(e="",t=null){importRequestId++;!e&&!t&&(t=Xe());let a=String(e).slice(0,4200),s=(t==null?void 0:t.url)||ce(a),o=(t==null?void 0:t.note)||a.replace(/https?:\/\/\S+/gi,"").trim().slice(0,500);(e||t)&&to({raw:(t==null?void 0:t.raw)||a,url:s}),n.autoPlace="",n.importing={id:(t==null?void 0:t.id)||"",url:s,raw:(t==null?void 0:t.raw)||e||s,note:o,place:(t==null?void 0:t.place)||""}
  const historyActions = ra().map((entry,index) => u("previousImport",
    "이전 입력 · " + (entry.note || entry.url || entry.raw).slice(0,46), "textlink", "link", String(index))).join("");
  E("인스타에서 담기",
    '<details class="import-options" '+(s ? "" : "open")+'><summary>게시물 링크</summary>'+
    '<label class="field"><span class="visually-hidden">게시물 또는 지도 링크</span><textarea id="ig-url" rows="2" maxlength="3800" placeholder="복사한 링크를 붙여넣어 주세요">'+h((t?.raw)||s||a)+'</textarea></label></details>'+
    (!s && window.DanduriWeb ? u("pasteImportLink","복사한 링크 붙여넣기","secondary wide","link") : "")+
    '<div id="import-analysis" role="status" aria-live="polite"></div><div id="match"></div>'+
    '<details class="import-options" id="import-evidence" '+(!s || o ? "open" : "")+'><summary>캡션·스크린샷으로 장소 찾기</summary>'+
    '<label class="field">게시물 캡션 또는 장소 이름<textarea id="ig-note" rows="2" maxlength="500" placeholder="가게 이름이나 복사한 캡션을 넣어 주세요">'+h(o.slice(0,500))+'</textarea></label>'+
    u("pasteCaption","캡션 붙여넣기","textlink","")+importAnalysisControls()+'</details>'+
    u("importSearch","직접 장소 검색","secondary wide","search")+Me+
    '<details class="import-options"><summary>다른 저장 방법</summary>'+u("keepLink","이 기기에 링크 저장","textlink","link")+
    u("customPin","지도에 직접 찍기","textlink","plus")+historyActions+'<div id="ig-source"></div></details>'+
    '<div class="import-footer">'+u("confirmImport","장소 저장","primary wide","pin")+'<div id="import-plan-action"></div></div>', "import");
  n.importing.sharedPost = !!t?.sharedPost;
  n.importing.placeIds = Array.isArray(t?.placeIds) ? t.placeIds : [];
  qe();
  const save=F.querySelector('[data-act="confirmImport"]');
  save.onclick=async event=>{
    const entry=Ye();
    if (instagramUrl(entry.url) && analysisBridge()?.remoteAnalysisAvailable?.()) {
      event.stopPropagation();
      save.dataset.busy="1";
      save.disabled=true;
      const snapshot={...entry};
      const selection = [...new Set([...entry.placeIds, entry.place].filter(Boolean))];
      const placeIds = selection.filter(id=>be(id)||isPublicPlace(id));
      const extra = selection.map(U).find(place=>place && !be(place.id) && !isPublicPlace(place.id));
      if (extra && !extra.address) {
        delete save.dataset.busy;
        qe();
        N("주소가 있는 장소를 골라 주세요.");
        return;
      }
      try {
        if (await saveSharedPost(snapshot,{placeIds,manual:extra && {name:he(extra),address:extra.address}}) &&
            n.dialogKey === "import" && n.importing === entry && entry.url === snapshot.url) {
          if (selection[0]) Yt(snapshot, selection[0]);
          Xe(null); openSharedPost(instagramUrl(snapshot.url));
        }
      } finally { delete save.dataset.busy; if (save.isConnected) qe(); }
      return;
    }
    if(coupleState?.space?.people?.length!==2)return;
    event.stopPropagation();
    if(!entry.url||!entry.place)return;
    const snapshot={...entry};
    save.dataset.busy="1";
    save.disabled=true;
    try {
      if(await saveSharedPlace(snapshot.place,snapshot.url)) {
        if(n.importing!==entry || n.dialogKey!=="import" || entry.place!==snapshot.place || entry.url!==snapshot.url)return;
        if(Yt(snapshot,snapshot.place)){Se();H("saved");}
      }
    } finally {delete save.dataset.busy;if(save.isConnected)qe();}
  };
  $().length || ke().then(() => { if (F.open && n.dialogKey === "import") qe(); }).catch(() => {});
  if (analysisBridge()?.analysisAvailable?.() && Ma(s).startsWith("https://www.instagram.com/")) {
    const draft = n.importing;
    const request = importRequestId;
    ke().catch(() => null).then(() => {
      if (F.open && n.dialogKey === "import" && n.importing === draft && !draft.place && request === importRequestId) {
        requestImportAnalysis("",Boolean(e && o),!o);
      }
    });
  }
}
function placeSheetFooter(view) {
  F.querySelector(":scope > :is(.import-footer,.plan-footer)")?.remove();
  if (view === "import") F.append(we.querySelector(".import-footer"));
  if (view === "couplePlan") F.append(we.querySelector(".plan-footer"));
}

async function pasteImportLink() {
  const input = k("#ig-url");
  if (!input) return;
  try {
    const text = (await navigator.clipboard.readText()).slice(0,4200);
    if (!input.isConnected) return;
    if (ce(text)) window.danduriReceive(text);
    else N("인스타 게시물이나 지도 링크를 복사해 주세요.");
  } catch {
    if (!input.isConnected) return;
    input.focus();
    N("링크 칸을 길게 눌러 붙여넣어 주세요.");
  }
}
function openIphoneHelp() {
  E("iPhone에서 단둘이 사용하기",
    '<ol class="web-instructions"><li>Safari 공유 메뉴에서 홈 화면에 추가를 선택해요. 웹 앱으로 열기가 보이면 켜 주세요.</li>'+
    '<li>인스타 공유 메뉴에 단둘이가 없으면 링크를 복사하고 단둘이에서 붙여넣어요.</li>'+
    '<li>공유 메뉴에서 바로 열려면 단축어 앱에서 공유 시트 표시를 켜고 URL 또는 텍스트를 받도록 설정해요. 입력을 URL 인코딩하고 아래 주소 뒤에 붙여 URL 열기를 사용해요.</li></ol>'+
    '<label class="field">단축어에 넣을 주소<input readonly value="'+O(location.origin+"/together/#incoming=")+'"></label>',"iphoneHelp");
}
function applyImportCaption(value, field = k("#ig-note")) {
  if (!F.open || n.dialogKey !== "import" || !field?.isConnected) return;
  const caption = String(value || "").trim().slice(0, 500);
  if (!caption) {
    field.focus();
    N("복사한 캡션이 없어요. 장소 이름을 직접 입력할 수도 있어요.");
    return;
  }
  field.value = caption;
  field.dispatchEvent(new Event("input", { bubbles: true }));
}
async function pasteImportCaption() {
  const field = k("#ig-note");
  if (typeof window.DanduriNative?.pasteCaption === "function") {
    window.DanduriNative.pasteCaption();
    return;
  }
  try {
    applyImportCaption(await navigator.clipboard.readText(), field);
  } catch {
    if (!field?.isConnected) return;
    field.focus();
    N("입력칸을 길게 눌러 캡션을 붙여넣어 주세요.");
  }
}
window.danduriPasteCaption = applyImportCaption;


let importRequestId = 0;
let publicSearchRequest = 0;
function requestPublicSearch() {
  const input = k("#place-search"), output = k("#public-search-results");
  if (!input?.value.trim() || !output) return;
  output.dataset.query = input.value;
  output.textContent = "공공 상가정보에서 찾는 중이에요…";
  const id=--publicSearchRequest;
  coupleRequest({action:"searchCatalog",query:input.value.trim()}).then(result=>renderPublicSearch(id,result || {}));
}
function renderPublicSearch(id, result) {
  const output = k("#public-search-results");
  if (id !== publicSearchRequest || !output || output.dataset.query !== k("#place-search")?.value) return;
  const places = (result.candidates || []).filter(place=>isPublicPlace(place.id) && place.source === "SEMAS");
  places.forEach(ta);
  output.innerHTML = places.length ? places.map(place=>personalRow("selectResult", he(place),
    [place.address, publicPlaceLabel(place), place.match_kind === "address" ? "상호 확인 필요" : ""].filter(Boolean).join(" · "),place.group,place.id)).join("") :
    '<p class="meta">'+(result.reason === "beta_access_required" || result.detail==="unauthorized" ? "로그인하면 공공 상가 검색을 쓸 수 있어요." :
      result.status === "unavailable" ? "공공 상가 검색에 연결하지 못했어요." : "공공 상가정보에서 일치하는 곳을 찾지 못했어요.")+"</p>";
}
function importAnalysisControls() {
  if (!analysisBridge()?.analysisAvailable?.()) return "";
  return '<div class="rowactions">' +
    u("analyzeCaption","캡션으로 장소 찾기","textlink","search") +
    u("analyzeCaptionWithAI","AI로 캡션 분석","textlink","sparkle") +
    u("chooseImportImage","스크린샷 선택 (최대 4장)","secondary wide","camera") +
    '<input id="import-screenshot" type="file" accept="image/png,image/jpeg,image/webp" multiple hidden>' +
    '</div>';
}
function requestImportAnalysis(images = [], useAI = false, automatic = false) {
  const image = images.length > 0;
  const view = k("#import-analysis");
  if (!view || !F.open || n.dialogKey !== "import") return;
  const entry = Ye();
  const sourceUrl = Ma(entry.url);
  const url = !image && sourceUrl.startsWith("https://www.instagram.com/") ? sourceUrl : "";
  const caption = image || automatic ? "" : entry.note;
  view.dataset.source = image ? "image" : "text";
  if (image) {
    entry.place = "";
    entry.placeIds = [];
    n.autoPlace = "";
    qe();
  }
  view.classList.remove("has-candidates");
  if (!url && !caption && !image) {
    view.textContent = "인스타 링크나 장소 단서를 넣어 주세요.";
    return;
  }
  analysisBridge().analyzeImport(++importRequestId, JSON.stringify({
    url, caption, ...(image ? {images_base64:images} : {}), use_ai: useAI
  }));
  view.classList.add("is-loading");
  view.textContent = image ? "스크린샷에서 장소를 찾는 중이에요…" : "장소를 찾는 중이에요…";
}
window.danduriRetryRemoteImport = () => requestImportAnalysis();
function showImportSearchHints(view, hints) {
  for (const hint of (Array.isArray(hints) ? hints : []).slice(0,5)) {
    if(typeof hint!=="string" || !hint.trim())continue;
    const button=document.createElement("button");
    button.type="button";
    button.className="textlink";
    button.textContent=hint+" 검색";
    button.onclick=()=>{n.returnImport={...Ye()};gt("import",hint);};
    view.append(button);
    view.insertAdjacentHTML("beforeend", T("https://map.naver.com/p/search/"+encodeURIComponent(hint),"전국 지도에서 검색"));
  }
  if (instagramUrl(Ye().url) && analysisBridge()?.remoteAnalysisAvailable?.()) {
    const hint = (hints || [])[0] || k("#ig-note")?.value.trim() || "";
    if (hint && !(hints || []).length) view.insertAdjacentHTML("beforeend", T("https://map.naver.com/p/search/"+encodeURIComponent(hint),"전국 지도에서 검색"));
    const manual = document.createElement("button");
    manual.type = "button";
    manual.className = "textlink";
    manual.textContent = "지도에서 확인한 장소 직접 추가";
    manual.onclick = () => openManualPostPlace(hint);
    view.append(manual);
  }
}
window.danduriImportResult = async (id, raw) => {
  let result;
  try { result = JSON.parse(raw); } catch { result = { status: "unavailable", reason: "provider_unavailable" }; }
  if (id < 0) { renderPublicSearch(id,result); return; }
  const view = k("#import-analysis");
  if (id !== importRequestId || !view || !F.open || n.dialogKey !== "import") return;
  view.classList.remove("is-loading");
  if (!result.candidates?.length) {
    view.classList.remove("has-candidates");
    const recovery = k("#import-evidence");
    if (recovery) recovery.open = true;
    const reasons = {
      provider_disabled: "링크의 내용을 가져올 수 없어요. 캡션, 스크린샷, 직접 검색으로 이어갈 수 있어요.",
      url_not_authorized: "이 링크는 자동 수집 대상이 아니에요. 캡션을 붙여넣거나 장소를 직접 찾아 주세요.",
      image_analysis_not_configured: "지금은 스크린샷을 분석할 수 없어요. 가게 이름이나 주소를 검색해 주세요.",
      analysis_unavailable: "분석을 끝내지 못했어요. 잠시 뒤 다시 시도하거나 장소를 직접 검색해 주세요.",
      couple_not_enabled: "이 커플 공간에서 아직 분석을 사용할 수 없어요.",
      ai_quota_reached: "오늘의 분석 한도 또는 제공사 한도에 도달했어요. 직접 검색으로 계속할 수 있어요.",
      quota_unavailable: "분석 한도를 확인할 수 없어요. 직접 검색으로 계속할 수 있어요.",
      provider_unavailable: "자동 분석에 연결하지 못했어요. 캡션 붙여넣기와 직접 검색은 계속 사용할 수 있어요.",
      provider_quota_reached: "자동으로 가져올 수 있는 양을 다 썼어요. 스크린샷이나 장소 검색으로 이어갈 수 있어요.",
      provider_recent: "이 링크를 방금 확인했어요. 잠시 뒤 다시 시도하거나 원본 링크를 먼저 저장해 주세요.",
      beta_access_required: "로그인하고 커플을 연결하면 분석을 쓸 수 있어요.",
      image_place_not_read: "스크린샷에서 장소 이름을 읽지 못했어요. 간판이나 위치 태그가 보이는 화면으로 다시 찍거나 캡션을 넣어 주세요.",
      image_place_not_indexed: "장소 이름은 읽었지만 지도에서 일치하는 곳을 찾지 못했어요. 아래 이름으로 직접 검색할 수 있어요.",
      no_catalog_match: "일치하는 장소가 없어요. 지점명이나 주소로 다시 검색해 주세요."
    };
    view.textContent = reasons[result.reason] || "장소 단서를 읽지 못했어요. 캡션이나 장소 이름을 추가해 주세요.";
    showImportSearchHints(view,result.search_hints);
    if (result.reason === "beta_access_required") view.insertAdjacentHTML("beforeend", u("openCoupleLogin","로그인","textlink","lock"));
    return;
  }
  try { await ke(); } catch { view.textContent = "장소 데이터를 불러오지 못했어요."; return; }
  if (id !== importRequestId || !view.isConnected || !F.open) return;
  const choices = result.candidates.slice(0, 12).map(candidate => {
    const place = isPublicPlace(candidate.id) && candidate.source === "SEMAS" ? candidate : ga(candidate.id);
    if (place) ta(place);
    return place;
  }).filter(Boolean);
  if (!choices.length) { view.textContent = "기기의 장소 목록에서 일치하는 장소를 찾지 못했어요."; return; }
  view.classList.add("has-candidates");
  const readPlaces = Array.isArray(result.evidence_places) ? result.evidence_places.filter(value=>typeof value==="string").slice(0,5) : [];
  const isPost = instagramUrl(Ye().url) && analysisBridge()?.remoteAnalysisAvailable?.();
  view.innerHTML = '<h3>'+(isPost ? "게시물에 나온 장소를 골라 주세요" : "어느 장소인가요?")+'</h3>' +
    (readPlaces.length ? '<p class="meta">스크린샷에서 읽은 이름 · '+h(readPlaces.join(" · "))+'</p>' : "")+
    choices.map(place => '<button type="button" class="remote-choice" data-act="'+(isPost ? "postMatch" : "match")+'" data-id="'+O(place.id)+
      '" aria-pressed="'+(isPost ? n.importing.placeIds.includes(place.id) : n.importing.place===place.id)+'"><strong>'+h(he(place))+'</strong><small>'+
      h([({address:"같은 주소 · 상호 확인 필요",similar:"비슷한 이름"})[result.candidates.find(candidate=>candidate.id===place.id)?.match_kind],
        place.address,publicPlaceLabel(place)].filter(Boolean).join(" · "))+
      '</small>'+S("check",18)+'</button>').join("") +
    (choices.some(place=>!isPublicPlace(place.id)) ? '<p class="meta">© OpenStreetMap contributors</p>' : "");
  showImportSearchHints(view,result.search_hints);
  if (view.dataset.source === "image") {
    k("#import-evidence").open = false;
    we.scrollTop = 0;
  }
};
async function resizeImportImage(file) {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const scale = Math.min(1, 1920 / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const context = canvas.getContext("2d");
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.90).split(",")[1];
  } finally {
    URL.revokeObjectURL(url);
  }
}
async function analyzeImportImage(input) {
  const view = k("#import-analysis"), files = Array.from(input.files);
  if (!view || !files.length) return;
  input.value = "";
  const request = ++importRequestId;
  view.classList.remove("is-loading", "has-candidates");
  if (files.length > 4 || files.some(file => file.size > 8_000_000)) {
    view.textContent = "8MB 이하의 스크린샷을 최대 4장 골라 주세요.";
    return;
  }
  view.textContent = "선택한 스크린샷을 준비 중이에요…";
  try {
    const images = [];
    for (const file of files) images.push(await resizeImportImage(file));
    if (!view.isConnected || request !== importRequestId) return;
    if (images.reduce((total, image) => total + image.length, 0) > 4_000_000) {
      view.textContent = "이미지 용량이 커요. 장수를 줄여 다시 골라 주세요.";
      return;
    }
    requestImportAnalysis(images, true);
  } catch {
    if (view.isConnected && request === importRequestId) view.textContent = "이미지를 읽지 못했어요. 캡션을 입력하거나 장소를 검색해 주세요.";
  }
}

function Ye(){let e=n.importing;if(k("#ig-url")){let t=k("#ig-url").value;e.raw=t,e.url=ce(t),e.note=k("#ig-note").value.trim()||t.replace(/https?:\/\/\S+/gi,"").trim().slice(0,500)}return Xe(e),e}function qe(){var r,l;let e=Ye();e.place===n.autoPlace&&(e.place=""),n.autoPlace="";let t=Ia(e.url,e.note,f.imports,U,[pe,$()]),a=t.choices;if(!a.length&&e.note){let c=Aa(e.note,Ve()),p=$().length?Mt($(),e.note,"","",4):[];a=[...new Map([...c,...p].map(d=>[d.id,d])).values()].slice(0,5)}a.forEach(ta),!e.place&&t.selected&&e.url&&!(analysisBridge()?.analysisAvailable?.()&&Ma(e.url).startsWith("https://www.instagram.com/"))&&k("#import-analysis")?.dataset.source!=="image"&&(e.place=t.selected.id,n.autoPlace=e.place);let s=e.place&&U(e.place);s&&!a.some(c=>c.id===s.id)&&(a=[s,...a]),Xe(e);let o=k("#ig-source");o&&(o.innerHTML=e.url?'<div class="source-preview"><span class="tile">'+S("link",18)+"</span><div><strong>"+h(new URL(e.url).hostname.includes("instagram")?e.url.includes("/reel")?"\uC778\uC2A4\uD0C0\uADF8\uB7A8 \uB9B4\uC2A4":"\uC778\uC2A4\uD0C0\uADF8\uB7A8 \uAC8C\uC2DC\uBB3C":"\uACF5\uC720\uBC1B\uC740 \uC9C0\uB3C4 \uB9C1\uD06C")+"</strong><small>"+h(new URL(e.url).pathname)+"</small></div>"+T(e.url,"\uC6D0\uBCF8 \uC5F4\uAE30")+"</div>"+(f.imports.some(c=>c.url===e.url)?'<p class="meta">\uC774\uBBF8 \uB2F4\uC740 \uB9C1\uD06C\uC608\uC694. \uC7A5\uC18C \uC5F0\uACB0\uC744 \uD655\uC778\uD558\uAC70\uB098 \uBC14\uAFC0 \uC218 \uC788\uC5B4\uC694.</p>':""):(r=e.raw)!=null&&r.trim()?'<p class="status-error">\uC778\uC2A4\uD0C0 \uAC8C\uC2DC\uBB3C\xB7\uB9B4\uC2A4 \uB610\uB294 \uC9C0\uB3C4 \uB9C1\uD06C\uB97C \uD655\uC778\uD574 \uC8FC\uC138\uC694.</p>':""),k("#match").innerHTML=a.length?(s?"<h3>"+h(he(s))+', \uC5EC\uAE30\uB97C \uB2F4\uC744\uAE4C\uC694?</h3><p class="meta">'+h(((l=t.selected)==null?void 0:l.id)===s.id?t.reason:"\uC120\uD0DD\uD55C \uC9C0\uC810\uACFC \uC8FC\uC18C\uB97C \uD655\uC778\uD574 \uC8FC\uC138\uC694.")+(t.source?" "+T(t.source,"\uC6B4\uC601\uCC98 \uC548\uB0B4"):"")+"</p>":'<h3>\uC5B4\uB290 \uC7A5\uC18C\uB97C \uB2F4\uC744\uAE4C\uC694?</h3><p class="meta">\uC9C0\uC810\uACFC \uC8FC\uC18C\uB97C \uBCF4\uACE0 \uD558\uB098\uB97C \uACE8\uB77C \uC8FC\uC138\uC694.</p>')+'<div class="choice-list">'+a.map(c=>'<button class="choice '+(e.place===c.id?"active":"")+'" data-act="match" data-id="'+O(c.id)+'">'+S(c.group,17)+"<strong>"+h(he(c))+"</strong><small>"+h(c.address||_(c.area))+"</small>"+(c.id===e.place?S("check",16):"")+"</button>").join("")+"</div>":'<p class="helperbox">'+(e.note?"\uC77C\uCE58\uD558\uB294 \uC7A5\uC18C\uB97C \uCC3E\uC9C0 \uBABB\uD588\uC5B4\uC694. \uC544\uB798\uC5D0\uC11C \uC11C\uC6B8 \uC804\uCCB4\uB97C \uAC80\uC0C9\uD558\uAC70\uB098 \uC6D0\uBCF8 \uB9C1\uD06C\uB97C \uBA3C\uC800 \uB2F4\uC544 \uB450\uC138\uC694.":"링크와 함께 장소 단서가 오지 않았어요. 게시물 캡션을 붙여넣거나 장소 이름을 검색해 주세요.")+"</p>";let i=F.querySelector('[data-act="confirmImport"]');if(i){
  const selected=[...new Set([...e.placeIds,e.place].filter(Boolean))];
  const planAction=k("#import-plan-action");
  if(planAction)planAction.innerHTML=pairReady() && selected.length===1 && U(selected[0])?
    u("planFromPlace","일정에 추가","secondary wide","calendar",selected[0]):"";
  const shared = instagramUrl(e.url) && analysisBridge()?.remoteAnalysisAvailable?.();
  if (shared) {
    const count = selected.length;
    i.disabled = i.dataset.busy==="1" || (e.sharedPost && !count);
    i.textContent = count ? count+"곳 함께 담기" : e.sharedPost ? "추가할 장소를 골라 주세요" : "게시물 함께 담기";
    return;
  }
  i.disabled=!e.url||!s||i.dataset.busy==="1";
  i.textContent=!e.url?"게시물 링크를 입력해 주세요":s?(coupleState?.space?.people?.length===2?"공동 저장":"장소 저장"):"장소를 선택해 주세요";
}}function Yt(e,t){if(!e.url)return z("\uC778\uC2A4\uD0C0 \uAC8C\uC2DC\uBB3C, \uB9B4\uC2A4, \uB124\uC774\uBC84\uC9C0\uB3C4 \uB610\uB294 \uCE74\uCE74\uC624\uB9F5 \uB9C1\uD06C\uB97C \uB123\uC5B4 \uC8FC\uC138\uC694."),!1;let{updated:a,entry:s,duplicate:o}=Va(f.imports,e,t,De()),i=f.imports.find(r=>r.id===s.id);return f.imports=a,t&&vt(U(t)),t&&!f.saved.includes(t)&&f.saved.unshift(t),Oe()?(new URL(s.url).hostname==="www.instagram.com"&&(o||X("source_saved"),t&&!(i!=null&&i.place)&&X("source_linked")),Xe(null),{entry:s,duplicate:o}):null}function ao(){let e=Ye();if(!e.url){z("\uBA3C\uC800 \uC778\uC2A4\uD0C0 \uAC8C\uC2DC\uBB3C\uC774\uB098 \uB9B4\uC2A4 \uB9C1\uD06C\uB97C \uB123\uC5B4 \uC8FC\uC138\uC694.");return}E("\uC0C8 \uC7A5\uC18C \uD540",'<label class="field">\uAC00\uAC8C \uC774\uB984<input id="pin-name" maxlength="45" placeholder="\uAC04\uD310\uC5D0 \uC801\uD78C \uAC00\uAC8C \uC774\uB984" value="'+O(e.note.slice(0,45))+'"></label><label class="field">\uB3D9\uB124<select id="pin-area">'+Object.entries(G).map(([t,a])=>'<option value="'+t+'" '+(t===(rt(e.note)||n.area)?"selected":"")+">"+h(a.name)+"</option>").join("")+'</select></label><label class="field">\uC885\uB958<select id="pin-group">'+Object.entries(le).map(([t,a])=>'<option value="'+t+'">'+h(a)+"</option>").join("")+"</select></label>"+Me+u("positionPin","\uC9C0\uB3C4\uC5D0\uC11C \uC704\uCE58 \uC120\uD0DD","primary","pin"),"pin")}function so(e){let t=n.pin;if(t){if(Q({lat:G[t.area].center[1],lng:G[t.area].center[0]},e)>6500){N("\uC120\uD0DD\uD55C \uB3D9\uB124 \uC548\uC758 \uC704\uCE58\uB97C \uB20C\uB7EC \uC8FC\uC138\uC694.");return}n.pin={...t,...e},E("\uC774 \uC704\uCE58\uC5D0 \uB2F4\uC744\uAE4C\uC694?","<p><b>"+h(t.name)+"</b> \xB7 "+h(_(t.area))+'</p><p class="meta">\uC9C1\uC811 \uC120\uD0DD\uD55C \uC704\uCE58\uB85C \uAE30\uB85D\uD574\uC694.</p><div class="actions grow">'+u("retryPin","\uC704\uCE58 \uB2E4\uC2DC \uC120\uD0DD","secondary")+u("commitPin","\uD540\uACFC \uB9C1\uD06C \uB2F4\uAE30","primary","check")+"</div>","pinConfirm")}}
let aiCourseRequest = 0;
async function openNearbyCourse(id) {
  const anchor = U(id);
  if (!anchor || !Number.isFinite(anchor.lat) || !Number.isFinite(anchor.lng)) {
    N("위치를 확인한 장소에서 코스를 짜 주세요.");
    return;
  }
  const view = "nearby:" + id;
  E("주변 데이트 코스", '<p class="helperbox" role="status">주변 장소를 찾고 있어요.</p>', view);
  const content = k(".sheet-content");
  try {
    const directory = await ke();
    if (!F.open || !content.isConnected) return;
    const options = { food: [], cafe: [], activities: [] };
    for (const place of directory) {
      const group = ["food","cafe"].includes(place.group) ? place.group :
        ["exhibition","experience","culture","walk","popup"].includes(place.group) ? "activities" : "";
      if (!group || place.id === id) continue;
      const distance = Q(anchor, place);
      if (distance > 1500 || !Number.isFinite(distance)) continue;
      if (place.address === anchor.address && he(place) === he(anchor)) continue;
      options[group].push({ place, distance });
    }
    let sections = "";
    let hasOptions = false;
    for (const [group, label] of [["food", "식당"], ["cafe", "카페"]]) {
      const nearest = options[group].sort((a, b) => a.distance - b.distance).slice(0, 3);
      hasOptions ||= nearest.length > 0;
      sections += '<section class="section"><label class="field">' + label +
        '<select id="nearby-' + group + '"><option value="">이 코스에서 건너뛰기</option>' +
        nearest.map(({place, distance}, index) => {
          ta(place);
          return '<option value="' + O(place.id) + '"' + (index === 0 ? ' selected' : '') + '>' +
            h(he(place) + " · " + Vt(distance)) + '</option>';
        }).join("") + '</select></label><p class="meta" id="nearby-' + group + '-address"></p>' +
        (nearest.length ? '' : '<p class="meta">이 범위에서 찾은 ' + label + '이 없어요.</p>') + '</section>';
    }
    const aiCandidates = Object.values(options).flatMap(group => group.sort((a,b)=>a.distance-b.distance).slice(0,6).map(({place})=>{
      ta(place);return place;
    }));
    content.innerHTML = '<p><strong>' + h(he(anchor)) + '</strong></p><p class="meta">' +
      h(anchor.address || "직접 선택한 위치") + '</p><p class="helperbox">선택한 장소에서 직선 1.5km 이내예요. 실제 이동 경로와 영업 여부는 방문 전에 확인해 주세요.</p>' +
      (typeof analysisBridge()?.recommendCourse === "function" && (/^osm-[nwr]\d+$/.test(id) || isPublicPlace(id))
        ? '<form id="ai-course"><div class="date-grid"><label class="field">날짜<input name="day" type="date" required value="'+O(fe())+'"></label>'+
          '<label class="field">출발<input name="start" type="time" required value="14:00"></label>'+
          '<label class="field">시간(분)<input name="minutes" type="number" required min="45" max="720" value="180"></label>'+
          '<label class="field">2인 예산(원)<input name="budget" type="number" required min="0" max="10000000" value="50000"></label></div>'+
          '<button type="submit" class="primary wide">코스 추천받기</button><p role="status"></p></form>' : "")+
      (hasOptions ? '<details class="personal-options"><summary>직접 고르기</summary>'+sections +
      (hasOptions ? Me + u("previewNearby", "코스 미리보기", "secondary wide", "route", id) : '')+'</details>'+
      '<p class="meta">' + T("https://www.openstreetmap.org/copyright", "© OpenStreetMap contributors") + '</p>' : "");
    const form=content.querySelector("#ai-course");
    if(form) form.onsubmit=event=>{
      event.preventDefault();
      const id=++aiCourseRequest, submit=form.querySelector("button"), status=form.querySelector("[role=status]");
      const fields=Object.fromEntries(new FormData(form));
      const preferred=[...new Set([...f.saved,...accountPlaces().map(place=>place.id),...sharedPlaces().map(place=>place.id)])]
        .map(U).filter(place=>place&&place.id!==anchor.id&&Ke([anchor,place])<=1500).slice(0,18);
      submit.disabled=true;
      status.textContent="가까운 장소를 조합하고 있어요…";
      window.danduriCourseResult=(responseId,raw)=>{
        if(responseId!==id||!form.isConnected)return;
        submit.disabled=false;
        let result;
        try {result=JSON.parse(raw);} catch {result={};}
        const ids=result.ids||[];
        const publicOptions = Array.isArray(result.places) ? result.places.filter(place=>place.source==="SEMAS" && isPublicPlace(place.id)) : [];
        const choices = [...new Map([...aiCandidates,...preferred,...publicOptions].map(place=>[place.id,place])).values()];
        if(result.status!=="ok"||ids[0]!==anchor.id||ids.length<2||ids.slice(1).some(key=>!choices.some(place=>place.id===key))){
          status.textContent="추천할 주변 장소를 찾지 못했어요.";
          return;
        }
        publicOptions.forEach(ta);
        showAIPlan(anchor,choices,fields,result);
      };
      analysisBridge().recommendCourse(id,JSON.stringify({...fields,minutes:Number(fields.minutes),budget:Number(fields.budget),
        anchor:anchor.id,include_public:true,preferred:preferred.map(place=>place.id),candidates:aiCandidates.map(place=>place.id)}));
    };
    for (const group of ["food", "cafe"]) {
      const select = content.querySelector("#nearby-" + group);
      if (!select) continue;
      const address = content.querySelector("#nearby-" + group + "-address");
      const showAddress = () => { address.textContent = select.value ? U(select.value)?.address || "" : ""; };
      select.addEventListener("change", showAddress);
      showAddress();
    }
  } catch {
    if (F.open && content.isConnected) {
      content.innerHTML = '<p class="helperbox">서울 장소 목록을 불러오지 못했어요.</p>' +
        u("nearbyCourse", "다시 시도", "secondary wide", "", id);
    }
  }
}
function showAIPlan(anchor, places, fields, result) {
  const choices = result.ids.slice(1).map(id=>'<label class="field">방문 장소<select class="ai-stop"><option value="">제외</option>'+
    eventOptions(places.map(place=>[place.id,he(place)]),id)+'</select></label>').join("");
  E("코스 미리보기",'<p><strong>'+h(he(anchor))+'</strong>에서 출발</p><p>'+h(result.reason)+'</p>'+choices+
    '<p class="meta" id="course-estimate" role="status"></p><p class="meta">거리와 시간은 직선거리 기준이에요. 영업시간과 요금은 방문 전에 확인해 주세요.</p>'+
    '<button type="button" id="ai-save" class="primary wide">공동 일정에 추가</button>',"aiPreview");
  const selectedStops = () => [anchor,...[...F.querySelectorAll(".ai-stop")].map(field=>U(field.value)).filter(Boolean)];
  const refreshEstimate = () => {
    const stops=selectedStops();
    const metres=stops.slice(1).reduce((sum,place,index)=>sum+Q(stops[index],place),0);
    const minutes=Math.ceil(metres/65)+30*stops.length;
    k("#course-estimate").textContent=fields.day+" · "+fields.start+" 출발 · 약 "+Vt(metres)+" · 체류 포함 "+minutes+"분";
    k("#ai-save").disabled=stops.length<2 || new Set(stops.map(place=>place.id)).size!==stops.length;
  };
  F.querySelectorAll(".ai-stop").forEach(field=>field.addEventListener("change",refreshEstimate));
  refreshEstimate();
  k("#ai-save").onclick=async()=>{
    if(!coupleState) await refreshCouple();
    if(!coupleState?.signed){openCoupleLogin();return;}
    if(coupleState.space?.people?.length!==2){openCouplePartner();return;}
    const selected=selectedStops();
    if(selected.length<2||new Set(selected.map(place=>place.id)).size!==selected.length){N("서로 다른 방문 장소를 골라 주세요.");return;}
    editCouplePlan(null,{title:(he(anchor)+"에서 시작하는 데이트").slice(0,72),date:fields.day,start:fields.start,
      stops:selected.map(place=>({...couplePlacePayload(place),minutes:30,cost:-1}))});
  };
}
function previewNearbyCourse(id) {
  const stops = [id, k("#nearby-food").value, k("#nearby-cafe").value].filter(Boolean).map(U);
  if (stops.length < 2 || stops.some(place => !place)) {
    z("함께 갈 식당이나 카페를 한 곳 이상 골라 주세요.");
    return;
  }
  n.pick = { title: (he(stops[0]) + "에서 시작하는 데이트").slice(0, 72),
    area: stops[0].area, stops: stops.map(place => place.id) };
  E("데이트 코스 미리보기", Qe(stops) +
    '<p class="meta">장소 간 직선거리 합 ' + h(Vt(Ke(stops))) + '</p>' +
    '<div class="actions grow">' + u("nearbyCourse", "다시 고르기", "secondary", "", id) +
    u("keepCourse", "우리 코스에 담기", "primary", "route") + '</div>', "nearbyPreview");
}

function bt(e="",t={}){var c;let a=U(e);a&&a.area!==n.area&&Ee(a.area);let s=t.area||n.area,o=t.anchor||(a==null?void 0:a.id)||"",i=t.text||"",r=t.count||3;t.keepSkip||(n.skip=[]);let l=Xt(s,o).filter(p=>p.area===s);E("\uB9DE\uCDA4 \uCF54\uC2A4 \uC9DC\uAE30",'<div class="date-grid"><label class="field">\uB3D9\uB124<select id="rec-area">'+Object.entries(G).map(([p,d])=>'<option value="'+p+'" '+(p===s?"selected":"")+">"+h(d.name)+"</option>").join("")+'</select></label><label class="field">\uC7A5\uC18C \uC218<select id="rec-count">'+[2,3,4].map(p=>'<option value="'+p+'" '+(p===r?"selected":"")+">"+p+"\uACF3</option>").join("")+'</select></label></div><label class="field">\uCD9C\uBC1C\uD560 \uC7A5\uC18C<select id="rec-anchor"><option value="">\uC800\uC7A5\uD55C \uACF3 \uC6B0\uC120 \uCD94\uCC9C</option>'+l.map(p=>'<option value="'+O(p.id)+'" '+(p.id===o?"selected":"")+">"+h(p.name)+"</option>").join("")+'</select></label><label class="field">\uC624\uB298\uC740 \uBB50 \uD558\uACE0 \uC2F6\uC5B4\uC694?<input id="rec-text" value="'+O(i)+'" maxlength="120" placeholder="\uC608) \uC18C\uD488\uC0F5 \uB4E4\uB800\uB2E4\uAC00 \uCEE4\uD53C \uB9C8\uC2DC\uACE0 \uC2F6\uC5B4"></label><div class="inline-tabs">'+["\uC18C\uD488\uC0F5\uACFC \uCE74\uD398","\uBE44 \uC624\uB294 \uB0A0 \uC2E4\uB0B4","\uD31D\uC5C5 \uAD6C\uACBD"].map(p=>u("pref",p,"chip","",p)).join("")+'</div><details><summary>\uB0A0\uC9DC \xB7 \uC2DC\uAC04 \xB7 \uC608\uC0B0 \uC120\uD0DD</summary><label class="field gap">\uBC29\uBB38\uD560 \uB0A0<input id="rec-day" type="date" value="'+O(t.day||fe())+'"></label><div class="date-grid"><label class="field">\uC804\uCCB4 \uC2DC\uAC04 \uC0C1\uD55C(\uBD84)<input id="rec-min" type="number" min="1" placeholder="\uC608) 120" value="'+O(t.min||"")+'"></label><label class="field">2\uC778 \uC608\uC0B0 \uC0C1\uD55C(\uC6D0)<input id="rec-won" type="number" min="0" placeholder="\uC608) 50000" value="'+O((c=t.won)!=null?c:"")+'"></label></div></details>'+Me+u("generate","\uCF54\uC2A4 \uCD94\uCC9C\uBC1B\uAE30","primary wide","sparkle"),"rec")}async function Qa(){var r,l,c,p;let e=k("#rec-text").value.trim(),t=rt(e)||Object.keys(B).find(d=>e.includes(B[d].name))||k("#rec-area").value;if(B[t]&&!$().length){try{await ke()}catch(d){z("\uC11C\uC6B8 \uC7A5\uC18C\uB97C \uBD88\uB7EC\uC624\uC9C0 \uBABB\uD588\uC5B4\uC694. \uC5F0\uACB0\uC744 \uD655\uC778\uD558\uACE0 \uB2E4\uC2DC \uC2DC\uB3C4\uD574 \uC8FC\uC138\uC694.");return}if(!F.open||n.dialogKey!=="rec")return}let a=k("#rec-anchor").value,s=Number(k("#rec-count").value),o=Sa(Xt(t,a),t,a,f.saved,e,s,{date:((r=k("#rec-day"))==null?void 0:r.value)||fe(),time:(l=k("#rec-min"))!=null&&l.value?Number(k("#rec-min").value):null,cost:(c=k("#rec-won"))!=null&&c.value?Number(k("#rec-won").value):null,skip:n.skip||[],visited:f.diaries.slice(0,3).flatMap(d=>d.stops||[])});if(!o.list.length){z(o.reason||"\uC774 \uC870\uAC74\uC73C\uB85C \uBB36\uC744 \uC218 \uC788\uB294 \uC7A5\uC18C\uAC00 \uC5C6\uC5B4\uC694.");return}let i=o.list;i.forEach(ta),n.pick={area:t,stops:i.map(d=>d.id),title:_(t)+"\uC5D0\uC11C \uB458\uC774",reason:o.reason,opts:{area:t,anchor:a,text:e,count:s,day:k("#rec-day").value,min:k("#rec-min").value,won:k("#rec-won").value}},E("\uCD94\uCC9C \uCF54\uC2A4",'<span class="kicker">'+h(_(t))+" \xB7 "+i.length+'\uACF3</span><p class="helperbox">'+S("sparkle",16)+" "+h(o.reason)+"</p>"+Qe(i)+'<div class="meta">\uC7A5\uC18C \uAC04 \uC9C1\uC120\uAC70\uB9AC \uD569 '+Vt(Ke(i))+' \xB7 \uC774\uB3D9\uBD84\uC740 \uC9C1\uC120\uAC70\uB9AC \xD7 1.25, \uBD84\uB2F9 65m \uAC00\uC815\uC774\uC5D0\uC694. \uC2E4\uC81C \uAE38\uC740 \uAE38\uCC3E\uAE30\uC5D0\uC11C \uD655\uC778\uD574\uC694.</div><p class="helperbox">\uC608\uC0C1 \uCD1D '+o.minutes+"\uBD84 (\uCCB4\uB958 "+o.stayMinutes+"\uBD84 \xB7 \uC774\uB3D9 \uCD94\uC815 "+o.walkMinutes+"\uBD84) \xB7 2\uC778 \uACC4\uD68D \uC608\uC0B0 "+(o.cost==null?"\uBBF8\uC815":o.cost.toLocaleString("ko-KR")+"\uC6D0")+"<br>\uD3B8\uC9D1\uC2E4 \uACC4\uD68D\uAC12\uC774\uBA70 \uAD50\uD1B5\xB7\uC1FC\uD551\uBE44\uB294 \uBCC4\uB3C4\uC608\uC694. \uC601\uC5C5\uACFC \uC608\uC57D\uC740 \uC7A5\uC18C\uBCC4 \uC548\uB0B4\uC5D0\uC11C \uD655\uC778\uD574 \uC8FC\uC138\uC694.</p>"+u("alternate","\uB9C8\uC9C0\uB9C9 \uC7A5\uC18C \uBC14\uAFD4\uBCF4\uAE30","textlink","route")+((p=o.unmatched)!=null&&p.length?'<p class="muted">\uC774 \uB3D9\uC120\uC5D0 \uB2F4\uC9C0 \uBABB\uD55C \uCDE8\uD5A5 \xB7 '+h(o.unmatched.join(", "))+"</p>":"")+(i.length<s?'<p class="muted">\uAC00\uAE4C\uC6B4 \uBC94\uC704\uC5D0\uC11C \uCC3E\uC740 '+i.length+"\uACF3\uC744 \uB2F4\uC558\uC5B4\uC694.</p>":"")+'<div class="actions grow">'+u("adjust","\uC870\uAC74 \uBC14\uAFB8\uAE30","secondary")+u("keepCourse","\uC6B0\uB9AC \uCF54\uC2A4\uC5D0 \uB2F4\uAE30","primary","route")+"</div>","recResult")}function ft(e){var s;if(!((s=e==null?void 0:e.stops)!=null&&s.length))return null;e.stops.map(U).filter(Boolean).forEach(vt);let t=f.plans.find(o=>o.title===e.title&&o.stops.join("|")===e.stops.join("|"));if(t)return e.publicNote&&!t.publicNote&&(t.publicNote=e.publicNote,!Oe())?null:t;let a={id:De(),area:e.area,title:e.title,stops:[...e.stops],created:fe(),publicNote:e.publicNote||""};return f.plans.unshift(a),Oe()?(X("plan_created"),a):null}function Pe(e){let t=e.stops.map(U).filter(Boolean);E(e.title,'<div class="kicker">'+h(_(e.area))+" \xB7 "+t.length+"\uACF3</div>"+(e.publicNote?'<p class="helperbox">\uACF5\uC720\uBC1B\uC740 \uBC29\uBB38 \uBA54\uBAA8 \xB7 '+h(e.publicNote)+"</p>":"")+Qe(t)+'<div class="meta">\uC7A5\uC18C \uAC04 \uC9C1\uC120\uAC70\uB9AC \uD569 '+Vt(Ke(t))+'</div><div class="actions grow">'+u("routeMap","\uC9C0\uB3C4\uC5D0\uC11C \uBCF4\uAE30","secondary","map",e.id)+u("sharePlan","\uCF54\uC2A4 \uB9C1\uD06C \uACF5\uC720","secondary","share",e.id)+"</div>"+u("write","\uB2E4\uB140\uC628 \uB0A0 \uC77C\uAE30 \uC4F0\uAE30","primary wide","pen",e.id)+u("couplePlan","\uC5F0\uC778\uACFC \uD568\uAED8 \uC77C\uC815 \uD3B8\uC9D1","secondary wide","heart",e.id)+'<div class="rowactions">'+u("editPlan","\uC774\uB984 \xB7 \uC21C\uC11C \uC218\uC815","textlink","pen",e.id)+u("dropPlan","\uCF54\uC2A4 \uC0AD\uC81C","textlink","trash",e.id)+"</div>","plan:"+e.id)}function Xa(e,t){let a=t||Y(f.plans,e);n.editPlan={...a,stops:[...a.stops]},E("\uCF54\uC2A4 \uD3B8\uC9D1",'<label class="field">\uCF54\uC2A4 \uC774\uB984<input id="plan-title" maxlength="72" value="'+O(a.title)+'"></label><div class="choice-list">'+a.stops.map((s,o)=>{let i=U(s);return'<div class="choice"><strong>'+h(i==null?void 0:i.name)+"</strong>"+(o?kt("moveUp","\uC55E\uC73C\uB85C","up",s):"")+(a.stops.length>1?kt("popStop","\uCF54\uC2A4\uC5D0\uC11C \uBE7C\uAE30","x",s):"")+"</div>"}).join("")+"</div>"+Me+u("applyPlan","\uC218\uC815 \uC800\uC7A5","primary"),"editPlan")}var oo=(e,t)=>se+"/together/index.html#course="+encodeURIComponent(JSON.stringify({title:e.title,stops:e.stops.map(U).filter(Boolean).map(Nt),...t!==void 0?{origin:"visit",note:t}:{}}));function qt(e,t){let a=oo(e,t);n.cardData={title:e.title,stops:e.stops.map(U).filter(Boolean)},X("link_created"),E("\uCF54\uC2A4 \uB9C1\uD06C \uACF5\uC720",'<p class="helperbox">\uB9C1\uD06C\uB97C \uBC1B\uC740 \uC0AC\uB78C\uC740 \uB85C\uADF8\uC778 \uC5C6\uC774 \uCF54\uC2A4\uB97C \uBCF4\uACE0 \uB2F4\uC744 \uC218 \uC788\uC5B4\uC694. \uC0AC\uC9C4\uACFC \uAC1C\uC778 \uC77C\uAE30\uB294 \uAE30\uAE30\uC5D0 \uB0A8\uC544\uC694.</p><label class="field">\uACF5\uC720 \uB9C1\uD06C<input id="share-url" readonly value="'+O(a)+'"></label><div class="actions grow">'+u("copyShare","\uB9C1\uD06C \uBCF5\uC0AC","secondary","link")+u("systemShare","\uACF5\uC720\uD558\uAE30","primary","share")+"</div>"+u("imageCard","\uC2A4\uD1A0\uB9AC\uC6A9 \uC774\uBBF8\uC9C0 \uCE74\uB4DC","secondary wide","image"),"share")}async function ro(){var a,s,o;let{title:e,stops:t}=n.cardData||{};if(t!=null&&t.length)try{let i=await Ha(e,t),r=URL.createObjectURL(i);if(We.push(r),n.cardBlob=i,E("\uCF54\uC2A4 \uC774\uBBF8\uC9C0 \uCE74\uB4DC",'<img class="record-image" style="object-fit:contain;max-height:48vh" alt="\uC120\uD0DD\uD55C \uC7A5\uC18C\uB85C \uB9CC\uB4E0 \uB2E8\uB458\uC774 \uCF54\uC2A4 \uCE74\uB4DC" src="'+O(r)+'"><p class="meta">\uC6D0\uBCF8 \uB9C1\uD06C\uB294 \uB530\uB85C \uBCF5\uC0AC\uD574 \uD568\uAED8 \uBCF4\uB0B4\uC138\uC694. \uC0AC\uC9C4 \uC6D0\uBCF8\uACFC \uB77C\uC774\uC120\uC2A4\uB294 \uC571\uC758 \uCD9C\uCC98 \uBA54\uB274\uC5D0\uC11C \uD655\uC778\uD560 \uC218 \uC788\uC5B4\uC694.</p><a class="primary" download="Danduri-course.png" href="'+O(r)+'">\uC774\uBBF8\uC9C0 \uC800\uC7A5</a>'),window.DanduriNative||(s=(a=window.webkit)==null?void 0:a.messageHandlers)!=null&&s.danduri){let l=k('a[download="Danduri-course.png"]');l&&(l.outerHTML=u("nativeCard","\uC774\uBBF8\uC9C0 \uC800\uC7A5 \xB7 \uB0B4\uBCF4\uB0B4\uAE30","primary","image"))}(o=navigator.canShare)!=null&&o.call(navigator,{files:[new File([i],"Danduri-course.png",{type:"image/png"})]})&&k(".sheet-content").insertAdjacentHTML("beforeend",u("sendCard","\uC774\uBBF8\uC9C0 \uACF5\uC720","secondary","share"))}catch(i){N("\uC774\uBBF8\uC9C0 \uCE74\uB4DC\uB97C \uB9CC\uB4E4\uC9C0 \uBABB\uD588\uC5B4\uC694.")}}function et(e){if(e.includes("osm-")&&!$().length){ke().then(()=>et(e)).catch(()=>N("\uACF5\uC720 \uC7A5\uC18C\uB97C \uBD88\uB7EC\uC624\uC9C0 \uBABB\uD588\uC5B4\uC694. \uC5F0\uACB0\uC744 \uD655\uC778\uD574 \uC8FC\uC138\uC694."));return}let t=it(e,[...pe,...$()]);if(!t){E("\uCF54\uC2A4\uB97C \uC5F4 \uC218 \uC5C6\uC5B4\uC694","<p>\uB9C1\uD06C \uC804\uCCB4\uB97C \uB2E4\uC2DC \uBCF5\uC0AC\uD574 \uC8FC\uC138\uC694.</p>"+u("close","\uB2EB\uAE30","primary"),"invalid");return}n.shared=t,X("link_opened"),E(t.title,'<span class="kicker">'+(t.origin==="visit"?"\uB2E4\uB140\uC628 \uC0AC\uB78C\uC774 \uB098\uB208 \uCF54\uC2A4":"\uACF5\uC720\uBC1B\uC740 \uCF54\uC2A4")+" \xB7 "+t.stops.length+"\uACF3</span>"+(t.publicNote?'<p class="helperbox">\uBC29\uBB38 \uBA54\uBAA8 \xB7 '+h(t.publicNote)+"</p>":"")+Qe(t.stops)+u("copyShared","\uB0B4 \uCF54\uC2A4\uC5D0 \uB2F4\uAE30","primary","route"),"shared")}function yt(e,t=null){var d,y;if(!e)return;let a=t||(e.stops||[]).map(U).filter(Boolean);if(!a.length)return;let s=G[e.area]?e.area:G[a[0].area]?a[0].area:"seongsu",o=!!B[s],i=o?"seoul":s;if(!((d=window.DanduriMaps)!=null&&d[i])){let b=++zt;E("\uB370\uC774\uD2B8 \uC9C0\uB3C4",'<p class="helperbox" role="status">\uC9C0\uB3C4 \uBC14\uD0D5\uC744 \uBD88\uB7EC\uC624\uACE0 \uC788\uC5B4\uC694.</p>',"loadingMap"),ls(o).then(()=>{b===zt&&F.open&&n.dialogKey==="loadingMap"&&yt(e,t)}).catch(m=>{b===zt&&n.dialogKey==="loadingMap"&&N(m.message)});return}let r=G[s],l=314,c=a.reduce((b,m)=>[Math.min(b[0],m.lng),Math.min(b[1],m.lat),Math.max(b[2],m.lng),Math.max(b[3],m.lat)],[1/0,1/0,-1/0,-1/0]),p={lng:(c[0]+c[2])/2,lat:(c[1]+c[3])/2,scale:Math.max(1.6,(c[2]-c[0])*88200/(l-68),(c[3]-c[1])*111200/180)};E(e.title,'<p class="meta">\uBC88\uD638\uB294 \uBC29\uBB38 \uC21C\uC11C\uC608\uC694. \uC810\uC120\uC740 \uC7A5\uC18C \uC0AC\uC774\uC758 \uC9C1\uC120\uC774\uC5D0\uC694.</p><div class="mapwrap" style="margin:0"><div class="mapbox" id="route-view"><canvas></canvas><div class="markers"></div><div class="map-controls">'+u("rplus","+","")+u("rminus","\u2212","")+'</div><div class="map-info"><a data-ext href="https://www.openstreetmap.org/copyright" class="credit">\xA9 OpenStreetMap contributors</a></div></div></div>'+Qe(a)+(t?u("close","\uC9C0\uB3C4 \uB2EB\uAE30","secondary"):u("plan","\uCF54\uC2A4\uB85C \uB3CC\uC544\uAC00\uAE30","secondary","back",e.id)),"rmap:"+e.id),(y=n.routeMap)==null||y.destroy(),n.routeMap=new _e(k("#route-view"),{area:s,start:r.center,places:a,active:"",pose:p,route:a})}function es(e="",t=null){var s;let a=t||{id:De(),date:fe(),plan:e,mood:"",title:"",note:"",photo:null,stops:((s=Y(f.plans,e))==null?void 0:s.stops)||[]};n.draft={...a,stops:[...a.stops]},n.upload=null,n.clearPhoto=!1,E(t?"\uC77C\uAE30 \uC218\uC815":"\uB2E4\uB140\uC628 \uB0A0\uC758 \uC77C\uAE30",'<div class="kicker">'+S("lock",13)+' \uB098\uB9CC \uBCF4\uB294 \uC77C\uAE30</div><div class="date-grid"><label class="field">\uB2E4\uB140\uC628 \uB0A0<input type="date" id="d-date" value="'+O(a.date)+'" max="'+fe()+'"></label><label class="field">\uC624\uB298 \uAE30\uBD84<select id="d-mood"><option value="">\uC120\uD0DD \uC548 \uD568</option>'+["\uC124\uB818","\uD3B8\uC548\uD568","\uC990\uAC70\uC6C0","\uC544\uC26C\uC6C0","\uBFCC\uB4EF\uD568"].map(o=>"<option "+(o===a.mood?"selected":"")+">"+h(o)+"</option>").join("")+'</select></label></div><label class="field">\uB2E4\uB140\uC628 \uCF54\uC2A4<select id="d-plan"><option value="">\uCF54\uC2A4 \uC5C6\uC774 \uAE30\uB85D</option>'+f.plans.map(o=>'<option value="'+O(o.id)+'" '+(o.id===a.plan?"selected":"")+">"+h(o.title)+"</option>").join("")+'</select></label><div id="d-stops"></div><label class="field">\uC81C\uBAA9<input maxlength="72" id="d-title" value="'+O(a.title)+'" placeholder="\uC608) \uC131\uC218\uC5D0\uC11C \uBCF4\uB0B8 \uD1A0\uC694\uC77C"></label><label class="field">\uAE30\uC5B5\uD558\uACE0 \uC2F6\uC740 \uC21C\uAC04<textarea id="d-note" rows="3" maxlength="1800" placeholder="\uC624\uB298 \uB458\uC774 \uAC00\uC7A5 \uC624\uB798 \uBA38\uBB38 \uACF3\uC740 \uC5B4\uB514\uC600\uC5B4\uC694?">'+h(a.note)+"</textarea></label>"+u("diaryDraft","\uC120\uD0DD\uD55C \uC7A5\uC18C\uB85C \uCD08\uC548 \uB9CC\uB4E4\uAE30","smallbtn","sparkle")+'<label class="field">\uC0AC\uC9C4 \uD55C \uC7A5 <span class="photo-in">'+S("camera",19)+'<input id="d-photo" type="file" accept="image/*"></span></label><div id="d-preview"></div>'+Me+u("saveDiary","\uBE44\uACF5\uAC1C\uB85C \uC800\uC7A5","primary wide","book"),"writing"),ms(a.plan,a.stops),a.photo&&(k("#d-preview").innerHTML='<img class="record-image photo-load" data-key="'+O(a.photo)+'" alt="\uCCA8\uBD80\uD55C \uC0AC\uC9C4">'+u("removePhoto","\uC0AC\uC9C4 \uBE7C\uAE30","textlink","x"),oa(k("#d-preview")))}function ms(e,t){let a=Y(f.plans,e),s=(a==null?void 0:a.stops)||n.draft.stops;k("#d-stops").innerHTML=s.length?'<p class="kicker">\uC2E4\uC81C\uB85C \uB4E4\uB978 \uC7A5\uC18C</p><div class="inline-tabs">'+s.map(o=>{var i;return'<label class="chip"><input type="checkbox" name="visited" value="'+O(o)+'" '+(t.includes(o)?"checked":"")+">"+h(((i=U(o))==null?void 0:i.name)||"\uC7A5\uC18C")+"</label>"}).join("")+"</div>":""}function gs(){return[...we.querySelectorAll('[name="visited"]:checked')].map(e=>e.value)}function io(){let e=gs().map(U).filter(Boolean),t=k("#d-mood").value,a=k("#d-date").value;if(!e.length&&!t){z("\uBC29\uBB38\uD55C \uC7A5\uC18C\uB098 \uAE30\uBD84\uC744 \uBA3C\uC800 \uACE8\uB77C \uC8FC\uC138\uC694.");return}let s=[e.length?"\uC624\uB298\uC740 "+e.map(i=>i.name).join(" \u2192 ")+" \uC21C\uC11C\uB85C \uB2E4\uB140\uC654\uB2E4.":"",t?"\uC624\uB298 \uAE30\uC5B5\uD558\uACE0 \uC2F6\uC740 \uAE30\uBD84\uC740 "+t+".":""].filter(Boolean).join(" ");k("#d-title").value||(k("#d-title").value=e.length?_(e[0].area)+"\uC5D0\uC11C \uBCF4\uB0B8 \uD558\uB8E8":a+"\uC758 \uC6B0\uB9AC");let o=k("#d-note");o.value.includes(s)||(o.value=(o.value.trim()?o.value.trim()+`
`:"")+s),o.value=o.value.slice(0,1800),z("\uCD08\uC548\uC744 \uB123\uC5C8\uC5B4\uC694. \uB0B4 \uB9D0\uD22C\uB85C \uACE0\uCE5C \uB4A4 \uC800\uC7A5\uD574\uC694.")}async function no(){let e=n.draft;if(!e)return;let t=k("#d-title").value.trim(),a=k("#d-note").value.trim(),s=k("#d-date").value;if(!s||s>fe()){z("\uC624\uB298\uC774\uB098 \uC9C0\uB09C \uB0A0\uC9DC\uB97C \uACE8\uB77C \uC8FC\uC138\uC694.");return}if(!t&&!a&&!n.upload&&!e.photo){z("\uAE30\uC5B5\uD558\uACE0 \uC2F6\uC740 \uD55C \uC904\uC774\uB098 \uC0AC\uC9C4\uC744 \uB0A8\uACA8 \uC8FC\uC138\uC694.");return}let o=we.querySelector('[data-act="saveDiary"]');o.disabled=!0;let i=null,r={...e,date:s,title:t||s+"\uC758 \uC6B0\uB9AC",note:a,plan:k("#d-plan").value,mood:k("#d-mood").value,stops:gs(),photo:n.clearPhoto?null:e.photo};try{if(n.upload){i=De();let l=await Na(n.upload);await ve("put",i,l),r.photo=i}if(f.diaries=[r,...f.diaries.filter(l=>l.id!==r.id)],!Oe())throw Error("\uC800\uC7A5 \uACF5\uAC04\uC744 \uD655\uC778\uD574 \uC8FC\uC138\uC694.");e.photo&&e.photo!==r.photo&&ve("delete",e.photo).catch(()=>{}),H("diary"),X("journal_written"),N("\uC774 \uAE30\uAE30\uC5D0 \uC77C\uAE30\uB97C \uC800\uC7A5\uD588\uC5B4\uC694.")}catch(l){i&&ve("delete",i).catch(()=>{}),z(l.message||"\uC0AC\uC9C4\uC744 \uC800\uC7A5\uD558\uC9C0 \uBABB\uD588\uC5B4\uC694."),o.disabled=!1}}function lo(e){E(e.title,'<div class="actions"><span class="tag">'+h(e.date)+"</span>"+(e.mood?'<span class="tag">'+h(e.mood)+"</span>":"")+'<span class="meta">'+S("lock",14)+" \uBE44\uACF5\uAC1C</span></div>"+(e.photo?'<img class="record-image photo-load" data-key="'+O(e.photo)+'" alt="\uC774 \uB0A0\uC758 \uC0AC\uC9C4">':"")+'<p class="entry-text">'+h(e.note)+"</p>"+Qe(e.stops.map(U).filter(Boolean))+(e.stops.length?u("repeatDiary","\uC774 \uC7A5\uC18C\uB4E4\uB85C \uB2E4\uC2DC \uB370\uC774\uD2B8","primary wide","route",e.id):"")+(e.stops.length?u("diaryShare","\uB2E4\uB140\uC628 \uCF54\uC2A4 \uB098\uB204\uAE30","secondary wide","share",e.id):"")+'<div class="actions grow">'+u("editDiary","\uC77C\uAE30 \uC218\uC815","secondary","pen",e.id)+u("deleteDiary","\uC77C\uAE30 \uC0AD\uC81C","secondary","trash",e.id)+"</div>","entry"),oa(we)}function ts(){var e,t;E("\uC9C0\uB3C4 \xB7 \uC0AC\uC9C4 \uCD9C\uCC98",'<div class="credit-list"><p>\uC11C\uC6B8 \uAC80\uC0C9 \uC7A5\uC18C \xB7 \xA9 OpenStreetMap contributors. '+T(se+"/together/search/LICENSE-search.txt","\uAC80\uC0C9 \uB370\uC774\uD130 \uCD9C\uCC98\uC640 ODbL \uB77C\uC774\uC120\uC2A4")+" \xB7 "+T(se+"/together/search/index.json","\uC804\uCCB4 OSM \uAC80\uC0C9 \uB370\uC774\uD130")+"</p><p>\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC81C\uACF5 \xB7 "+T("https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do","\uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4 (\uACF5\uACF5\uB204\uB9AC \uC81C1\uC720\uD615)")+" \xB7 "+T("https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do","\uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669")+". \uAC80\uC0C9\xB7\uC9C0\uB3C4 \uBD84\uB958\uC640 \uC7A5\uC18C \uC5F0\uACB0\uC744 \uC704\uD574 \uAC00\uACF5\uD588\uC5B4\uC694.</p><p>\uC9C0\uB3C4 \uB370\uC774\uD130 \xA9 OpenStreetMap contributors \xB7 ODbL 1.0<br>"+T("https://www.openstreetmap.org/copyright","\uC800\uC791\uAD8C\uACFC \uC774\uC6A9 \uC870\uAC74")+" \xB7 "+T(se+"/together/maps.js","\uC774 \uC571\uC758 \uC9C0\uB3C4 \uB370\uC774\uD130")+" \xB7 "+T(se+"/together/maps-LICENSE.txt","\uC9C0\uB3C4 \uB77C\uC774\uC120\uC2A4")+"</p>"+Ge.map(a=>"<p><b>"+h(a.place)+"</b><br>"+h(a.credit)+" \xB7 "+T(a.sourceUrl,"\uC6D0\uBCF8 \uC0AC\uC9C4")+"<br>"+T(a.licenseUrl,a.license)+" \xB7 "+h(a.changes)+"</p>").join("")+"</div>"+(!window.DanduriNative&&!((t=(e=window.webkit)==null?void 0:e.messageHandlers)!=null&&t.danduri)?u("metrics",dt()?"\uC774\uC6A9 \uD1B5\uACC4 \uCC38\uC5EC \uD574\uC81C":"\uC775\uBA85 \uC774\uC6A9 \uD1B5\uACC4 \uCC38\uC5EC (\uC120\uD0DD)","textlink"):""),"credits")}function Je(e){var a,s;let t=ut(e);t&&(window.DanduriNative?window.DanduriNative.open(t):(s=(a=window.webkit)==null?void 0:a.messageHandlers)!=null&&s.danduri?window.webkit.messageHandlers.danduri.postMessage({action:"open",url:t}):window.open(t,"_blank","noopener,noreferrer"))}function co(e){var t,a;window.DanduriNative?window.DanduriNative.legacy(e):(a=(t=window.webkit)==null?void 0:t.messageHandlers)!=null&&a.danduri?window.webkit.messageHandlers.danduri.postMessage({action:"legacy",tab:e}):Je(se+"/#"+e)}function $t(e,t=!1,a=!1){let s=U(e);E(a?"\uC6D0\uBCF8 \uB9C1\uD06C\uB97C \uB2F4\uC558\uC5B4\uC694":t?"\uC800\uC7A5\uD55C \uC7A5\uC18C\uB97C \uD655\uC778\uD588\uC5B4\uC694":"\uB0B4 \uC7A5\uC18C\uC5D0 \uB2F4\uC558\uC5B4\uC694",'<p class="helperbox">'+h(a?"\uC800\uC7A5\uD568\uC5D0\uC11C \uAC00\uAC8C \uC774\uB984\uC744 \uC5F0\uACB0\uD558\uBA74 \uC9C0\uB3C4\uB85C \uBCFC \uC218 \uC788\uC5B4\uC694.":(s?he(s)+" \xB7 ":"")+"\uC544\uC9C1 \uB098\uB9CC \uBCFC \uC218 \uC788\uC5B4\uC694.")+"</p>"+(s?u("coupleSavePlace","둘만의 공간에 올리기","primary wide","bookmark",s.id)+u("nearbyCourse","주변 코스 만들기","secondary wide","route",s.id)+u("movePrivate","\uB85C\uADF8\uC778\uD558\uACE0 \uB0B4 \uACC4\uC815\uC5D0 \uBCF4\uAD00","textlink","lock",s.id):"")+u("close","\uACC4\uC18D \uB458\uB7EC\uBCF4\uAE30","secondary wide"),"saved-receipt")}function uo(e){if(coupleState?.signed&&navigator.onLine)return saveAccountPlace(e);return saveDevicePlace(e)}function saveDevicePlace(e){vt(U(e));let t=f.saved.indexOf(e);if(t<0?(f.saved.unshift(e),X("place_saved")):f.saved.splice(t,1),!Oe())return;let a=F.open&&n.dialogKey==="place:"+e;q(),a&&ze(U(e)),t<0?sessionStorage.getItem("danduri-first-save")?N("\uB0B4 \uC7A5\uC18C\uC5D0 \uC800\uC7A5\uD588\uC5B4\uC694."):(sessionStorage.setItem("danduri-first-save","1"),$t(e)):N("\uBCF4\uAD00\uD568\uC5D0\uC11C \uBE90\uC5B4\uC694.")}async function po(){var a,s;let e=k("#share-url"),t=e.value;if(window.DanduriNative){window.DanduriNative.share(t);return}if((s=(a=window.webkit)==null?void 0:a.messageHandlers)!=null&&s.danduri){window.webkit.messageHandlers.danduri.postMessage({action:"share",url:t});return}if(navigator.share)try{await navigator.share({title:"\uB2E8\uB458\uC774 \uB370\uC774\uD2B8 \uCF54\uC2A4",url:t});return}catch(o){if(o.name==="AbortError")return}await fs()}async function fs(){let e=k("#share-url");try{await navigator.clipboard.writeText(e.value)}catch(t){e.focus(),e.select();try{if(!document.execCommand("copy"))throw Error()}catch(a){N("\uC120\uD0DD\uD55C \uB9C1\uD06C\uB97C \uBCF5\uC0AC\uD574 \uC8FC\uC138\uC694.");return}}N("\uCF54\uC2A4 \uB9C1\uD06C\uB97C \uBCF5\uC0AC\uD588\uC5B4\uC694.")}function ho(e,t){let a={dropPlan:["\uCF54\uC2A4\uB97C \uC0AD\uC81C\uD560\uAE4C\uC694?","\uC774\uBBF8 \uC4F4 \uC77C\uAE30\uB294 \uBCF4\uAD00\uB3FC\uC694.","plans"],deleteDiary:["\uC774 \uC77C\uAE30\uB97C \uC0AD\uC81C\uD560\uAE4C\uC694?","\uC774 \uAE30\uAE30\uC5D0 \uC800\uC7A5\uD55C \uC77C\uAE30\uC640 \uC0AC\uC9C4\uC774 \uC0AD\uC81C\uB3FC\uC694.","diaries"],removeLink:["\uC778\uC2A4\uD0C0 \uB9C1\uD06C\uB97C \uC0AD\uC81C\uD560\uAE4C\uC694?","\uC9C0\uB3C4\uC5D0 \uC800\uC7A5\uD55C \uC7A5\uC18C\uB294 \uBCF4\uAD00\uB3FC\uC694.","imports"]}[e];E(a[0],'<p class="meta">'+a[1]+'</p><div class="actions grow">'+u("close","\uCDE8\uC18C","secondary")+u("confirmDelete","\uC0AD\uC81C","primary","",a[2]+"|"+t)+"</div>","delete")}function mo(e,t,a){var s,o,i;if(e==="ourHome"){H("us");return}if(Ze.includes(e)){H(e);return}switch(e){case"eventDetail":openEvent(t);break;case"retryEvents":loadEvents();break;case"savedSearch":gt("saved");break;case"clearSearch":gt(n.searchMode||"");break;case"searchKeepLink":{if(n.returnImport){if(instagramUrl(n.returnImport.url)&&analysisBridge()?.remoteAnalysisAvailable?.()){me("",n.returnImport); F.querySelector('[data-act="confirmImport"]')?.click();break}let r=Yt(n.returnImport,"");r&&(H("saved"),$t(r.entry.place,r.duplicate,!r.entry.place))}break}case"sharedPlans":openSharedCalendar();break;case"sharedPosts":openSharedPosts();break;case"sharedMemories":openSharedMemories();break;case"deviceRecords":openDeviceRecords();break;case"proposeDate":if(coupleState?.space?.people?.length===2)editCouplePlan(null,{proposal:true});break;case"backupMenu":E("\uAC1C\uC778 \uAE30\uB85D \uBC31\uC5C5\xB7\uBCF5\uAD6C","<p>\uC774 \uAE30\uAE30\uC758 \uC7A5\uC18C\xB7\uCF54\uC2A4\xB7\uC77C\uAE30\uC640 \uC0AC\uC9C4\uC744 \uD30C\uC77C\uB85C \uC800\uC7A5\uD574\uC694. \uC0AC\uC9C4\uACFC \uC77C\uAE30 \uC6D0\uBB38\uC774 \uB2F4\uAE34 \uC554\uD638\uD654\uB418\uC9C0 \uC54A\uC740 JSON\uC774\uC5D0\uC694. \uBCF8\uC778\uB9CC \uC5F4 \uC218 \uC788\uB294 \uACF3\uC5D0 \uBCF4\uAD00\uD558\uACE0, \uBCF5\uAD6C\uB97C \uD655\uC778\uD55C \uB4A4 \uD544\uC694 \uC5C6\uB294 \uD30C\uC77C\uC740 \uB2E4\uC6B4\uB85C\uB4DC \uD3F4\uB354\uC640 \uD734\uC9C0\uD1B5\uC5D0\uC11C \uC9C0\uC6CC \uC8FC\uC138\uC694.</p>"+u("exportPocket","\uBC31\uC5C5 \uD30C\uC77C \uC800\uC7A5","primary wide","lock")+'<label class="field gap">\uAE30\uC874 \uBC31\uC5C5 \uAC00\uC838\uC624\uAE30<input id="restore-file" type="file" accept="application/json,.json"></label>'+Me,"backup");break;case"exportPocket":a.disabled=!0,Ra(f).then(()=>N("\uBC31\uC5C5 \uD30C\uC77C\uC758 \uC800\uC7A5 \uC704\uCE58\uB97C \uD655\uC778\uD574 \uC8FC\uC138\uC694.")).catch(r=>z(r.message)).finally(()=>a.disabled=!1);break;case"restorePocket":{let r=n.restore;if(!r)break;a.disabled=!0,Ga(f,r).then(()=>{n.restore=null,H("saved"),N("\uAE30\uC874 \uAE30\uB85D\uC744 \uC720\uC9C0\uD558\uACE0 \uBC31\uC5C5\uC744 \uD569\uCCE4\uC5B4\uC694.")}).catch(l=>z(l.message)).finally(()=>a.disabled=!1);break}case"repeatDiary":{let r=Y(f.diaries,t);if(r!=null&&r.stops.length){let l=U(r.stops[0]),c=ft({title:(_(l==null?void 0:l.area)||"\uC6B0\uB9AC \uB3D9\uB124")+" \uB2E4\uC2DC \uAC00\uB294 \uB0A0",area:(l==null?void 0:l.area)||n.area,stops:[...r.stops]});c&&(H("plans"),Pe(c))}break}case"cloud":case"accountPlaces":H("saved");break;case"cloudDiary":case"sharedSpace":openSharedSpace();break;case"sharedMemory":{const record=sharedItems("diary").find(item=>item.id===t);if(record)openMemory(null,record);break}case"sharedShelf":openSharedShelf();break;case"movePrivate":saveAccountPlace(t,true);break;case"sharePlaceCouple":saveSharedPlace(t,null);break;case"couplePlan":openSharedPlanFromDevice(t);break;case"nativeCard":{let r=new FileReader;r.onload=()=>{var c,p,d;let l=String(r.result).split(",")[1];window.DanduriNative?window.DanduriNative.saveImage(l):(d=(p=(c=window.webkit)==null?void 0:c.messageHandlers)==null?void 0:p.danduri)==null||d.postMessage({action:"saveImage",data:l})},r.readAsDataURL(n.cardBlob)}break;case"imageCard":ro();break;case"sendCard":navigator.share({files:[new File([n.cardBlob],"Danduri-course.png",{type:"image/png"})]}).catch(()=>{});break;case"metrics":Fa(!dt()),ts();break;case"alternate":{let r=n.pick;if(!r)break;n.skip=[...new Set([...n.skip||[],r.stops.at(-1)])],bt("",{...r.opts,keepSkip:!0}),Qa()}break;case"featured":qs(je.find(r=>r.id===t));break;case"saveFeatured":{let r="featured:"+t;f.saved.includes(r)?f.saved=f.saved.filter(l=>l!==r):f.saved.push(r),Oe()&&(q(),N(f.saved.includes(r)?"\uCD94\uCC9C \uCF54\uC2A4\uB97C \uC800\uC7A5\uD588\uC5B4\uC694.":"\uC800\uC7A5\uD55C \uCF54\uC2A4\uC5D0\uC11C \uBE90\uC5B4\uC694."))}break;case"keepFeatured":{let r=je.find(c=>c.id===t),l=ft(r);l&&(H("plans"),Pe(l))}break;case"shareFeatured":{let r=je.find(l=>l.id===t);qt(r)}break;case"close":Se();break;case"import":me();break;case"search":gt();break;case"provider":{let r=((s=k("#place-search"))==null?void 0:s.value)||"";Je(ns+"/together/lookup.html?q="+encodeURIComponent(r));break}case"importSearch":{let r=Ye();n.returnImport={...r},gt("import",r.note);break}case"backImport":{let r=n.returnImport;r&&me("",r);break}case"publicSearch":requestPublicSearch();break;case"selectResult":{let r=U(t);if(!r)break;if(n.searchMode==="import"&&n.returnImport){let l={...n.returnImport,place:r.id};me("",l)}else if(isPublicPlace(r.id)&&r.area==="outside")ze(r);else $a(n.lastResults?.includes(r)?n.lastResults:[r],r),ze(r);break}case"searchMap":{$a(n.lastResults||[]);break}case"searchPlace":{let r=U(t);r&&(Ee(r.area),n.pose={lng:r.lng,lat:r.lat,scale:2.4},Jt(r),q(),ze(r))}break;case"diaryShare":{let r=Y(f.diaries,t);if(!r)break;let l=_((o=U(r.stops[0]))==null?void 0:o.area)+"\uC5D0\uC11C \uB2E4\uB140\uC628 \uCF54\uC2A4";E("\uB2E4\uB140\uC628 \uCF54\uC2A4 \uB098\uB204\uAE30",'<p class="helperbox">\uB9C1\uD06C\uB97C \uBC1B\uC740 \uB204\uAD6C\uB098 \uC120\uD0DD\uD55C \uC7A5\uC18C\uC640 \uACF5\uAC1C\uC6A9 \uD55C \uC904\uC744 \uBCFC \uC218 \uC788\uC5B4\uC694. \uC77C\uAE30 \uC6D0\uBB38\uACFC \uC0AC\uC9C4\uC740 \uB458\uB9CC\uC758 \uAE30\uB85D\uC73C\uB85C \uB0A8\uC544\uC694.</p>'+r.stops.map(U).filter(Boolean).map(c=>'<label class="choice"><input type="checkbox" name="public-stop" value="'+O(c.id)+'">'+h(he(c))+"</label>").join("")+'<label class="field">\uACF5\uC720\uD560 \uCF54\uC2A4 \uC774\uB984<input id="review-title" value="'+O(l)+'" maxlength="72"></label><label class="field">\uACF5\uAC1C\uC6A9 \uD55C \uC904 <small class="subtle">\uC120\uD0DD</small><input id="review-note" maxlength="240" placeholder="\uB2E4\uC74C \uC0AC\uB78C\uC5D0\uAC8C \uC54C\uB824\uC8FC\uACE0 \uC2F6\uC740 \uC810"></label>'+u("reviewShare","\uACF5\uC720 \uB9C1\uD06C \uB9CC\uB4E4\uAE30","primary","link",t)+u("publishVisit","\uCF54\uC2A4 \uD53C\uB4DC\uC5D0\uB3C4 \uC62C\uB9AC\uAE30","textlink","book",t),"diaryShare")}break;case"reviewShare":case"publishVisit":{let r=Y(f.diaries,t);if(!r)break;let l=k("#review-title").value.trim()||"\uB458\uC774 \uB2E4\uB140\uC628 \uCF54\uC2A4",c=k("#review-note").value.trim(),p=[...we.querySelectorAll('[name="public-stop"]:checked')].map(m=>m.value).filter(m=>r.stops.includes(m));if(!p.length){N("\uACF5\uAC1C\uD560 \uC7A5\uC18C\uB97C \uD55C \uACF3 \uC774\uC0C1 \uC120\uD0DD\uD574 \uC8FC\uC138\uC694.");break}if(e==="reviewShare"){qt({title:l,stops:p},c);break}let d=p.map(U).filter(Boolean),y=(i=d[0])==null?void 0:i.area;if(!y)break;let b={title:l,area:_(y),cover:G[y].cover,category:"\uB3D9\uB124 \uC0B0\uCC45",publicTip:c,stops:d.map(m=>({name:m.name,minutes:0,cost:-1,indoor:m.group!=="walk"}))};Je(se+"/#route-draft="+encodeURIComponent(JSON.stringify(b)))}break;case"areas":E("\uC5B4\uB290 \uB3D9\uB124\uB85C \uAC08\uAE4C\uC694?",'<div class="choice-list">'+Object.entries(G).map(([r,l])=>'<button data-act="area" data-id="'+r+'" class="choice'+zs(r)+'">'+S("pin",18)+"<strong>"+h(l.name)+"</strong><small>"+h(l.district)+"</small></button>").join("")+"</div>","areas");break;case"area":Ee(t),Se(),q();break;case"filter":n.filter=t,n.selected="";{let r=Ve().filter(l=>l.area===n.area&&ds(l,t));if(t==="all"||!r.length)n.pose=null;else{let l=r.reduce((d,y)=>[d[0]+y.lng/r.length,d[1]+y.lat/r.length],[0,0]),c=Math.max(...r.map(d=>Math.abs(d.lng-l[0])*88200/125)),p=Math.max(...r.map(d=>Math.abs(d.lat-l[1])*111200/85));n.pose={lng:l[0],lat:l[1],scale:Math.max(1.8,c,p)}}}q();break;case"detail":{let r=U(t);r&&(Jt(r),ze(r))}break;case"save":uo(t);break;case"plus":n.map.zoom(.72);break;case"minus":n.map.zoom(1.4);break;case"rplus":n.routeMap.zoom(.72);break;case"rminus":n.routeMap.zoom(1.4);break;case"recenter":n.pose=null,q();break;case"nearbyCourse":openNearbyCourse(t);break;case"previewNearby":previewNearbyCourse(t);break;case"recommend":bt(t);break;case"pref":k("#rec-text").value=t;break;case"generate":Qa();break;case"adjust":bt("",n.pick.opts);break;case"keepCourse":{let r=ft(n.pick);r&&(H("plans"),Pe(r),N("\uC6B0\uB9AC \uCF54\uC2A4\uC5D0 \uB2F4\uC558\uC5B4\uC694."))}break;case"plan":{let r=Y(f.plans,t);r&&Pe(r)}break;case"editPlan":Xa(t);break;case"moveUp":case"popStop":{let r=n.editPlan;r.title=k("#plan-title").value;let l=r.stops.indexOf(t);e==="moveUp"&&l>0&&([r.stops[l],r.stops[l-1]]=[r.stops[l-1],r.stops[l]]),e==="popStop"&&r.stops.length>1&&r.stops.splice(l,1),Xa(r.id,r)}break;case"applyPlan":{let r=n.editPlan,l=k("#plan-title").value.trim();if(!l){z("\uC774\uB984\uC744 \uC785\uB825\uD574 \uC8FC\uC138\uC694.");break}let c=Y(f.plans,r.id);if(!c)break;Object.assign(c,r,{title:l}),Oe()&&(q(),Pe(c))}break;case"routeMap":yt(Y(f.plans,t));break;case"sharePlan":qt(Y(f.plans,t));break;case"copyShare":fs();break;case"systemShare":po();break;case"copyShared":{let r=n.shared;if(!r)break;let l=r.stops.map(p=>{vt(p);let d=U(p.id);if(!p.custom||d&&p.name===d.name&&Q(p,d)<12)return p.id;let y={...p,id:d?"pin-"+De():p.id};return f.pins.push(y),y.id}),c=ft({title:r.title,area:r.stops[0].area,stops:l,publicNote:r.publicNote});c&&(H("plans"),Pe(c),N("\uB0B4 \uCF54\uC2A4\uC5D0 \uB2F4\uC558\uC5B4\uC694."))}break;case"chooseImportImage":k("#import-screenshot")?.click();break;case"openCoupleLogin":openCoupleLogin();break;case"accountSettings":openAccountManagement();break;case"coupleRefresh":refreshCouple();break;case"couplePartner":openCouplePartner();break;case"coupleNewPlan":editCouplePlan();break;case"coupleEditPlan":editCouplePlan(sharedItems("plan").find(item=>item.id===t));break;case"couplePlace":openSharedPlace(t);break;case"openSharedPost":openSharedPost(t);break;case"resumeSharedPost":resumeSharedPost(t);break;case"refreshSharedPosts":refreshSharedPosts();break;case"coupleSavePlace":saveSharedPlace(t);break;case"sharePersonal":recommendSavedPlace(t);break;case"planFromPlace":pickPlanForPlace(U(t));break;case"coupleMonth":changeSharedMonth(Number(t));break;case"pasteImportLink":pasteImportLink();break;case"iphoneHelp":openIphoneHelp();break;case"analyzeCaption":requestImportAnalysis();break;case"analyzeCaptionWithAI":requestImportAnalysis("",true);break;case"pasteCaption":pasteImportCaption();break;case"postMatch":{
  const draft=Ye();
  draft.place="";
  draft.placeIds=draft.placeIds.includes(t) ? draft.placeIds.filter(id=>id!==t) : [...draft.placeIds,t];
  qe();
  document.querySelectorAll(".remote-choice").forEach(button=>button.setAttribute("aria-pressed",String(draft.placeIds.includes(button.dataset.id))));
  break;
}case"match":n.autoPlace="",n.importing.place=t,qe(),document.querySelectorAll(".remote-choice").forEach(button=>button.setAttribute("aria-pressed",String(button.dataset.id===t)));break;case"keepLink":case"confirmImport":{let r=Ye();if(e==="confirmImport"&&!r.place){z("\uC5F0\uACB0\uD560 \uC7A5\uC18C\uB97C \uC120\uD0DD\uD574 \uC8FC\uC138\uC694.");break}let l=Yt(r,e==="keepLink"?"":r.place);l&&(H("saved"),$t(l.entry.place,l.duplicate,!l.entry.place))}break;case"previousImport":{let r=ra()[Number(t)];r&&me("",r);break}case"editImport":me("",Y(f.imports,t));break;case"customPin":ao();break;case"positionPin":{let r=k("#pin-name").value.trim(),l=k("#pin-area").value,c=k("#pin-group").value;if(!r){z("\uAC00\uAC8C \uC774\uB984\uC744 \uC785\uB825\uD574 \uC8FC\uC138\uC694.");break}Ee(l),H("map"),n.pin={name:r,area:l,group:c},q()}break;case"cancelPin":n.pin=null,q(),me("",n.importing);break;case"retryPin":Se();break;case"commitPin":{let r=n.pin;if(!r)break;let l=Ve().find(p=>p.name===r.name&&Q(p,r)<45),c=l||{...r,id:"pin-"+De(),custom:!0};l||f.pins.unshift(c),Yt(n.importing,c.id)&&(n.pin=null,H("saved"),N("\uC9C1\uC811 \uCC0D\uC740 \uD540\uC744 \uB2F4\uC558\uC5B4\uC694."))}break;case"write":es(t);break;case"editDiary":es("",Y(f.diaries,t));break;case"diaryDraft":io();break;case"saveDiary":no();break;case"entry":lo(Y(f.diaries,t));break;case"removePhoto":n.upload=null,n.clearPhoto=!0,k("#d-photo").value="",k("#d-preview").innerHTML="";break;case"dropPlan":case"deleteDiary":case"removeLink":ho(e,t);break;case"confirmDelete":{let[r,l]=t.split("|"),c=Y(f[r],l);f[r]=f[r].filter(p=>p.id!==l),Oe()&&(r==="diaries"&&(c!=null&&c.photo)&&ve("delete",c.photo).catch(()=>{}),Se(),q(),N("\uC0AD\uC81C\uD588\uC5B4\uC694."))}break;case"credits":ts();break;case"legacy":co(t);break}}document.addEventListener("click",e=>{let t=e.target.closest("a[data-ext]");if(t){e.preventDefault(),Je(t.getAttribute("href"));return}let a=e.target.closest("[data-place]");if(a){let o=U(a.dataset.place);o&&(F.open||(Jt(o),n.map.active=o.id,n.map.paint()),ze(o));return}let s=e.target.closest("[data-act]");s&&mo(s.dataset.act,s.dataset.id||"",s)});we.addEventListener("input",e=>{if(e.target.id==="ig-note"||e.target.id==="ig-url"){importRequestId++;n.importing.placeIds=[];if(e.target.id==="ig-url"&&instagramUrl(n.importing.url)!==instagramUrl(e.target.value))n.importing.sharedPost=false;const result=k("#import-analysis");if(result)result.textContent=""}e.target.id==="place-search"&&(k("#public-search-results")?.replaceChildren(),clearTimeout(n.searchTimer),n.searchTimer=setTimeout(()=>aa(e.target.value),130)),e.target.id==="ig-note"&&(n.importing.place="",Ye(),clearTimeout(n.matchTimer),n.matchTimer=setTimeout(()=>{k("#ig-note")&&qe()},180)),e.target.id==="ig-url"&&(n.importing.place="",qe())});we.addEventListener("change",e=>{var t;if(e.target.id==="import-screenshot"){analyzeImportImage(e.target);return}if(e.target.id==="restore-file"){let a=e.target.files[0];if(!a)return;if(a.size>32*1024*1024){z("32MB \uC774\uD558\uC758 \uBC31\uC5C5 \uD30C\uC77C\uC744 \uC120\uD0DD\uD574 \uC8FC\uC138\uC694.");return}(a.text?a.text():new Promise((s,o)=>{let i=new FileReader;i.onload=()=>s(i.result),i.onerror=()=>o(Error("\uD30C\uC77C \uC77D\uAE30 \uC2E4\uD328")),i.readAsText(a)})).then(s=>{n.restore=Ft(JSON.parse(s)),E("\uC774 \uAE30\uAE30\uC5D0 \uBCF5\uAD6C","<p>\uC9C0\uAE08 \uC788\uB294 \uC77C\uAE30\uC640 \uC0AC\uC9C4\uC740 \uC720\uC9C0\uD558\uACE0 \uC5C6\uB294 \uD56D\uBAA9\uB9CC \uCD94\uAC00\uD574\uC694. \uACC4\uC815\uC774\uB098 \uC5F0\uC778\uC5D0\uAC8C \uC804\uC1A1\uB418\uC9C0 \uC54A\uC544\uC694.</p>"+u("restorePocket","\uAE30\uC874 \uAE30\uB85D\uC5D0 \uD569\uCE58\uAE30","primary wide")+Me,"backup")}).catch(()=>z("\uB2E8\uB458\uC774 \uAC1C\uC778 \uBC31\uC5C5 JSON \uD30C\uC77C\uC778\uC9C0 \uD655\uC778\uD574 \uC8FC\uC138\uC694."))}if(e.target.id==="rec-area"&&bt("",{area:e.target.value,text:k("#rec-text").value,count:Number(k("#rec-count").value)}),e.target.id==="d-plan"&&ms(e.target.value,((t=Y(f.plans,e.target.value))==null?void 0:t.stops)||[]),e.target.id==="d-photo"&&e.target.files[0]){n.upload=e.target.files[0];let a=URL.createObjectURL(n.upload);We.push(a),k("#d-preview").innerHTML='<img class="record-image" alt="\uC120\uD0DD\uD55C \uC0AC\uC9C4 \uBBF8\uB9AC\uBCF4\uAE30" src="'+O(a)+'">'+u("removePhoto","\uC0AC\uC9C4 \uBE7C\uAE30","textlink","x")}});F.addEventListener("close",()=>{var e;F.open||((e=n.routeMap)==null||e.destroy(),n.routeMap=null)});F.addEventListener("click",e=>{if(e.target===F){let t=F.getBoundingClientRect();(e.clientY<t.top||e.clientX<t.left||e.clientX>t.right)&&Se()}});function consumeIncoming(hash) {
  const codes=new URLSearchParams(hash.slice(1)).getAll("invite");
  if(codes.length===1 && /^[a-f0-9]{48}$/i.test(codes[0])){
    persistCoupleInvite(codes[0].toLowerCase());history.replaceState(null,"",location.pathname+location.search);
    refreshCouple().then(()=>{
      if(coupleState?.signed){showWelcome(false);if(!F.open)openCouplePartner(true);}
      else openIncomingInvite();
    });return true;
  }
  if (!hash.startsWith("#incoming=")) return false;
  history.replaceState(null,"",location.pathname);
  try {
    if (hash.length<=50_500) window.danduriReceive(decodeURIComponent(hash.slice(10)).slice(0,4200));
    else me();
  } catch { me(); }
  return true;
}
k("#brand").addEventListener("click",e=>{e.preventDefault(),H("home")});window.danduriReceive=e=>{let t=String(e||"").match(/https:\/\/ohu-collect-seoul\.pithyemu2\.chatgpt\.site\/together\/(?:index\.html)?(#course=[^\s]+)/);if(t){et(t[1]);return}me(e)};window.danduriBack=()=>{if(F.open)return n.dialogKey==="search"&&n.searchMode==="import"&&n.returnImport?me("",n.returnImport):Se(),!0;if(n.pin)return n.pin=null,q(),!0;if(He.length||n.tab!=="home"){let e=He.pop()||"home";return H(e,!1),history.replaceState(null,"",location.pathname+"#"+e),!0}return!1};X("visit");var de=new URL(location.href),as=de.hash.slice(1);Ze.includes(as)&&(n.tab=as);q();if(consumeIncoming(de.hash)){}else if(de.hash.startsWith("#viewmap="))Promise.resolve(de.hash.includes("osm-")?ke():[]).then(()=>{let e=it("#course="+de.hash.slice(9),[...pe,...$()]);e&&yt({title:e.title,area:e.stops[0].area,id:"preview"},e.stops)}).catch(()=>N("\uACF5\uC720 \uC9C0\uB3C4\uB97C \uBD88\uB7EC\uC624\uC9C0 \uBABB\uD588\uC5B4\uC694."));else if(de.hash.startsWith("#course="))et(de.hash);else if(de.searchParams.has("text")||de.searchParams.has("url")){let e=["title","text","url"].map(t=>de.searchParams.get(t)||"").join(" ").trim();try{history.replaceState(null,"",location.pathname)}catch(t){}window.danduriReceive(e)}window.addEventListener("hashchange",()=>{if(consumeIncoming(location.hash))return;if(location.hash.startsWith("#course="))et(location.hash);else{let e=location.hash.slice(1);Ze.includes(e)?H(e,!1):e||H("home",!1)}});var rs,is;!window.DanduriWeb&&!window.DanduriNative&&!((is=(rs=window.webkit)==null?void 0:rs.messageHandlers)!=null&&is.danduri)&&location.protocol==="https:"&&"serviceWorker"in navigator&&navigator.serviceWorker.register("/sw.js").catch(()=>{});we.addEventListener("change",e=>{["search-district","search-category"].includes(e.target.id)&&aa(k("#place-search").value)});window.danduriNavigate=async e=>{if(e.startsWith("viewmap=")||e.startsWith("course="))if(e.includes("osm-")&&await ke().catch(()=>{}),e.startsWith("course="))et("#"+e);else{let t=it("#course="+e.slice(8),[...pe,...$()]);t&&yt({title:t.title,area:t.stops[0].area},t.stops)}else Ze.includes(e)&&H(e)};function ia(){let e=k("#offline-banner");if(navigator.onLine){e==null||e.remove();return}e||(e=document.createElement("div"),e.id="offline-banner",e.className="netnote",e.setAttribute("role","status"),document.querySelector(".top").after(e)),e.textContent="\uC624\uD504\uB77C\uC778 \xB7 \uD734\uB300\uD3F0\uC5D0 \uB2F4\uC740 \uC7A5\uC18C\uC640 \uC77C\uC815\uC740 \uACC4\uC18D \uBCFC \uC218 \uC788\uC5B4\uC694."}window.addEventListener("online",ia);window.addEventListener("offline",ia);ia();document.documentElement.setAttribute("data-danduri-ready","1");initWelcome().catch(()=>{showWelcome(false);});})();

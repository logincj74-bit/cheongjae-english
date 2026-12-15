(()=>{
const shapes={
 autumn:'<path d="m12 1-3 6-4-2 1 6H2l5 5-1 3 5-1v5h2v-5l5 1-1-3 5-5h-4l1-6-4 2Z"/><path d="M12 7v12m-5-8 5 4 5-4" fill="none" stroke="#765139" stroke-width=".8"/>',
 winter:'<circle cx="12" cy="12" r="8"/>',
 spring:'<path d="M12 22C-2 15 0 2 8 2l4 4 4-4c8 0 10 13-4 20Z"/><path d="M12 7q-3 7 0 14" fill="none" stroke="#ce7394" stroke-width=".7" opacity=".65"/>',
 summer:'<path d="M12 1C10 6 4 12 4 16a8 8 0 0 0 16 0c0-4-6-10-8-15Z"/><path d="M8 12q-3 5 1 7" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/><path d="M17 4v5m-2.5-2.5h5" fill="none" stroke="#edfaff" stroke-width="1.3"/>'
};
const autumnShapes=[shapes.autumn,
 '<path d="M12 15.5C10.8 12.6 7.8 12 3 12.2 1.4 12.3.4 11.4 1 9.7L2 7.7Q2.2 6.5 3.4 6.3 3.5 5.1 4.9 4.9 5.2 3.7 6.8 3.6 7.8 2.3 9.2 2.5 10.5 1.5 11.3 2.5L12 3.8 12.7 2.5Q13.5 1.5 14.8 2.5 16.2 2.3 17.2 3.6 18.8 3.7 19.1 4.9 20.5 5.1 20.6 6.3 21.8 6.5 22 7.7L23 9.7C23.6 11.4 22.6 12.3 21 12.2 16.2 12 13.2 12.6 12 15.5Z"/><path d="M12 14.8C12 18 11.3 20.8 10.7 23" fill="none" stroke="#c49108" stroke-width="1" stroke-linecap="round"/><path d="m12 14-8-6m8 6L6 5.5m6 8.5L9 4m3 10V5m0 9 3-10m-3 10 6-8.5m-6 8.5 8-6" fill="none" stroke="#c69b0c" stroke-width=".45" opacity=".75"/>',
 '<path d="M12 21C0 16 2 3 18 1c5 10 0 17-6 20Z"/><path d="m18 2-7 21m4-15-7 2m5 4 6-3" fill="none" stroke="#754c29" stroke-width=".8"/>'];
function autumnParticle(index){const shape=index%3,palette=Math.floor(index/3)%4;return {kind:['maple','ginkgo','oval'][shape],svg:autumnShapes[shape],color:shape===1?['#ffda00','#ffc800'][Math.floor(index/3)%2]:['#f34435','#a96135','#ffca18','#ed3045'][palette],shade:shape===1?'#e9ae00':['#ce2530','#88502c','#eda609','#c91f38'][palette]};}
// Original botanical shapes and optical shading; no reference-photo pixels are used.
const petalOutlines=[
 'M8 23C3 20 .5 13 3 7 4.3 3.2 7.5 1 11 1.5L12.4 4 14.1 2C18.4 3.1 21.5 7 20.5 12 19.2 18 13.6 22.2 8 23Z',
 'M7 22C2.6 18.4 1.5 12 4.3 6.5 6.2 3 9 1.2 12 2L13.1 4.2 15.4 2.8C20.3 6 21.1 11.5 17.5 16.4 14.6 20.2 10.1 22.2 7 22Z',
 'M6.5 22.5C1.3 17.3 3.1 7 9 2.6 11 .9 13.4 1.5 14.7 3.1L15 5.2 17.2 4C22.4 9.1 19.2 16.8 12.6 20.8 10.7 22 8.5 22.8 6.5 22.5Z'];
function naturalParticle(index,season,prefix='fx'){
 const id=prefix+'-'+season+'-'+index;
 if(season==='spring')return '<defs><radialGradient id="'+id+'" cx="30%" cy="20%" r="90%"><stop stop-color="#fffafc"/><stop offset=".42" stop-color="#fce3eb"/><stop offset=".8" stop-color="#efadc3"/><stop offset="1" stop-color="#d57f9e"/></radialGradient></defs><path d="'+petalOutlines[index%3]+'" fill="url(#'+id+')" stroke="#d78ca6" stroke-opacity=".45" stroke-width=".35"/><g fill="none" stroke="#cf7796" stroke-opacity=".25" stroke-width=".35"><path d="M8 22Q14 13 12.5 4M8 22Q5 11 6.5 6M8 22Q18 15 18 8"/></g><path d="M5 8Q3 15 7 19" fill="none" stroke="#fff" stroke-opacity=".65" stroke-width=".7"/>';
 if(season==='summer')return '<defs><radialGradient id="'+id+'" cx="32%" cy="28%" r="80%"><stop stop-color="#f7fdff" stop-opacity=".9"/><stop offset=".3" stop-color="#a6e5f5" stop-opacity=".2"/><stop offset=".68" stop-color="#53b7d6" stop-opacity=".4"/><stop offset=".9" stop-color="#268daf" stop-opacity=".7"/><stop offset="1" stop-color="#e3faff" stop-opacity=".9"/></radialGradient></defs><path d="M12 2C10.5 6 5 11 5 15.5a7 7 0 0 0 14 0C19 11 13.5 6 12 2Z" fill="url(#'+id+')" stroke="#55a9c6" stroke-width=".45"/><ellipse cx="9" cy="12" rx="1.4" ry="2.7" transform="rotate(30 9 12)" fill="#fff" opacity=".88"/><path d="M10 20q4 1 6-3" fill="none" stroke="#e7fcff" stroke-width=".8" opacity=".8"/>';
 if(season==='winter'){if(index%5===0)return '<g stroke="#bad8e7" stroke-width="1.1" stroke-linecap="round" fill="none"><path d="M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7M9 4l3 3 3-3M9 20l3-3 3 3M4 10l4-1-1-4M17 19l-1-4 4-1M4 14l4 1-1 4M17 5l-1 4 4 1"/></g>';return '<defs><radialGradient id="'+id+'"><stop stop-color="#fff"/><stop offset=".6" stop-color="#f4fbff" stop-opacity=".95"/><stop offset="1" stop-color="#97bccf" stop-opacity=".35"/></radialGradient></defs><circle cx="12" cy="12" r="8" fill="url(#'+id+')" stroke="none"/>';}
 const leaf=autumnParticle(index);return '<defs><linearGradient id="'+id+'" x2=".9" y2="1"><stop stop-color="'+leaf.color+'"/><stop offset="1" stop-color="'+leaf.shade+'"/></linearGradient></defs>'+leaf.svg.replace('<path ','<path fill="url(#'+id+')" ');
}
function particleSettings(index,season,options={}){
 const snow=season==='winter';return {x:((index*47+13)%101)+'%',size:(snow?8+(index%7)*1.3:season==='spring'?16+(index*7)%9:16+(index*7)%9)+'px',opacity:String(snow ? .7+(index%4)*.08 : season==='autumn' ? .9+(index%3)*.04 : .8+(index%3)*.06),duration:((14+(index*3)%13)*({slow:1.5,normal:1,fast:.7}[options.speed]||1))+'s',delay:-(index*1.7%25)+'s',spin:(4+index%6)+'s',sway:(index%2?1:-1)*(24+index*7%65)+'px',tilt:((index*53)%180-90)+'deg',aspect:String(season==='spring'?.65+(index%4)*.1:1)};
}
function particleCount(options={},welcome=false){return Math.round((welcome?28:30)*({light:.55,normal:1,rich:1.6}[options.amount]||1));}

window.CJSeason={naturalParticle,particleSettings,particleCount};
})();
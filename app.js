'use strict';
const screens={explore,learn,lab,scope,cases:challenges,library};
const nav=$('#nav'),toggle=$('#menu');
$('.tools').hidden=false;
nav.innerHTML=Object.entries(navigation).map(([id,name])=>`<a href="#${id}" data-page="${id}">${name}</a>`).join('')+'<i></i>';
function marker(){
 const a=$('[aria-current]',nav),bar=$('i',nav);
 if(!a)return;
 bar.style.transform='translateX('+a.offsetLeft+'px) scaleX('+a.offsetWidth+')';
}
new ResizeObserver(marker).observe(nav);
function menu(open){
 toggle.setAttribute('aria-expanded',open);
 toggle.innerHTML=icon(open?'X':'Menu');
 nav.classList.toggle('open',open);
}
menu(false);
toggle.onclick=()=>{
 menu(!nav.classList.contains('open'));
 if(nav.classList.contains('open'))$('[aria-current]',nav)?.focus({preventScroll:true});
};
document.addEventListener('focusin',e=>{if(nav.classList.contains('open')&&!nav.contains(e.target)&&!toggle.contains(e.target))menu(false)});
document.addEventListener('click',event=>{
 if(nav.classList.contains("open")&&!event.composedPath().includes(toggle))menu(false);
 const a=event.target.closest('a');
 if(a&&a.hash&&a.href===location.href){drawer.close();window.scrollTo(0,0)}
});
$('#close').innerHTML=icon('X');
$('.skip').onclick=e=>{e.preventDefault();main.focus({preventScroll:true})};
$('#close').onclick=dismiss;
drawer.addEventListener('close',()=>{if(!drawer.open)body.replaceChildren()});
drawer.addEventListener('cancel',e=>{e.preventDefault();dismiss()});
drawer.addEventListener('click',e=>{if(e.target===drawer&&e.clientX<drawer.getBoundingClientRect().left)dismiss()});
$('#search').innerHTML=icon('Search');
$('#search').onclick=searchDrawer;
applyTheme(document.documentElement.dataset.theme||(dark.matches?'dark':'light'));
$('#theme').onclick=()=>{
 const t=isDark()?'light':'dark';applyTheme(t);animate($('#theme svg'),[{transform:'rotate(-40deg) scale(.72)'},{transform:'none'}]);
 try{localStorage.setItem('atlas.theme',t)}catch{}
};
dark.onchange=()=>{try{if(!localStorage.getItem('atlas.theme'))applyTheme(dark.matches?'dark':'light')}catch{}};
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&nav.classList.contains('open')){menu(false);toggle.focus()}
 if($('dialog[open]')||e.target.matches('input,textarea,select'))return;
 if(e.key==='/'||((e.ctrlKey||e.metaKey)&&e.key==='k')){e.preventDefault();searchDrawer()}
});
function render(){
 drawer.close();menu(false);life.abort();life=new AbortController();themeEffect=null;
 const [page,key='']=location.hash.slice(1).split('/');
 route=Object.hasOwn(screens,page)?page:'explore';topic=key;
 for(const a of $$('a',nav)){
   if(a.dataset.page===route)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
 }
 marker();document.title=navigation[route]+' · SEM Atlas';
 main.className=route;main.replaceChildren();
 window.scrollTo(0,0);screens[route](key);
 if(document.activeElement===document.body&&location.hash)main.focus({preventScroll:true});
 if(scrollY===0)appear(main,4);
}
if('scrollRestoration' in history)history.scrollRestoration='manual';
window.addEventListener('hashchange',render);render();

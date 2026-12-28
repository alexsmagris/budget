// Pick the icon and colours of the person this phone belongs to, before the page is drawn
try{let l=JSON.parse(localStorage.getItem('budget')||'{}').l;if(location.hash.length>9)l=JSON.parse(atob(location.hash.slice(1).replace(/-/g,'+').replace(/_/g,'/'))).l||l;
if(l==='ballet'){document.documentElement.classList.add('pink');document.querySelector('[rel=manifest]').href='ballet.webmanifest';document.querySelector('[rel=icon]').href='ballet-192.png';document.querySelector('[name=theme-color]').content='#7A2450'}}catch{}

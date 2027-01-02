/* قوافل طبية رسالة – فرع مدينة نصر | motion & interactions */
(function(){
"use strict";
var reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* header shadow */
var hdr=document.querySelector('header.site');
if(hdr){var onS=function(){hdr.classList.toggle('scrolled',window.scrollY>8)};window.addEventListener('scroll',onS,{passive:true});onS();}

/* more dropdown (desktop header) */
var moreEl=document.querySelector('.nav-more'),moreBtn=moreEl?moreEl.querySelector('.nav-more-btn'):null;
function moreClose(){if(moreEl){moreEl.classList.remove('open');if(moreBtn)moreBtn.setAttribute('aria-expanded','false');}}
if(moreEl&&moreBtn){
  moreBtn.addEventListener('click',function(e){
    e.stopPropagation();
    var o=moreEl.classList.toggle('open');
    moreBtn.setAttribute('aria-expanded',o?'true':'false');
  });
  moreEl.querySelectorAll('.nav-more-menu a,.nav-more-menu button').forEach(function(item){
    item.addEventListener('click',function(){moreClose();});
  });
  document.addEventListener('click',function(e){if(!moreEl.contains(e.target))moreClose();});
}

/* mobile menu */
var mm=document.querySelector('.m-menu');
function mmOpen(o){if(!mm)return;mm.classList.toggle('open',o);mm.setAttribute('aria-hidden',o?'false':'true');document.body.style.overflow=o?'hidden':'';document.body.classList.toggle('menu-open',o);var bb=document.querySelector('.burger');if(bb){bb.setAttribute('aria-expanded',o?'true':'false');if(!o&&document.activeElement&&mm.contains(document.activeElement))bb.focus();}if(o){var f=mm.querySelector('.x');if(f)f.focus();}}
document.addEventListener('click',function(e){
  var b=e.target.closest('[data-menu]');if(b){mmOpen(b.getAttribute('data-menu')==='open');}
  if(mm&&mm.classList.contains('open')&&(e.target.classList.contains('scrim')||e.target.closest('.panel a,.panel [data-open-globe]')))mmOpen(false);
});
document.addEventListener('keydown',function(e){if(e.key==='Escape'){moreClose();mmOpen(false);lbClose();}});


var ftr=document.querySelector('footer.site');
var fabx=document.querySelector('.fabx');
if(fabx){
  var fxLast=window.scrollY,fxFoot=false,fxTick=false;
  var fxVis=false;
  fabx.classList.add('hide');
  var fxUpd=function(){
    var y=window.scrollY,down=y>fxLast+4,up=y<fxLast-4;fxLast=y;
    if(down&&y>140)fxVis=false;else if(up&&y>140)fxVis=true;else if(y<=140)fxVis=false;
    fabx.classList.toggle('hide',!fxVis||fxFoot||document.body.classList.contains('menu-open'));
  };
  window.addEventListener('scroll',function(){if(!fxTick){fxTick=true;requestAnimationFrame(function(){fxTick=false;fxUpd();});}},{passive:true});
  if('IntersectionObserver' in window&&ftr){new IntersectionObserver(function(en){fxFoot=en[0].isIntersecting;fxUpd();},{rootMargin:'0px 0px 80px 0px'}).observe(ftr);}
  new MutationObserver(fxUpd).observe(document.body,{attributes:true,attributeFilter:['class']});
  fxUpd();
}

/* reveal on scroll */
var rv=document.querySelectorAll('.rv');
if('IntersectionObserver' in window&&!reduced){
  var io=new IntersectionObserver(function(en){en.forEach(function(x){if(x.isIntersecting){x.target.classList.add('in');io.unobserve(x.target);}});},{threshold:.12,rootMargin:'0px 0px -6% 0px'});
  rv.forEach(function(el){io.observe(el)});
}else{rv.forEach(function(el){el.classList.add('in')});}

/* Round 3.1: html.js marker for CSS entrance animations (content stays visible if JS fails) */
document.documentElement.classList.add('js');
/* pause CSS animations while the tab is hidden */
document.addEventListener('visibilitychange',function(){document.documentElement.classList.toggle('paused',document.hidden);});
/* footer reveal */
var fsite=document.querySelector('footer.site');
if(fsite){
  if('IntersectionObserver' in window&&!reduced){
    var iof=new IntersectionObserver(function(en){en.forEach(function(x){if(x.isIntersecting){x.target.classList.add('f-in');iof.unobserve(x.target);}});},{threshold:.05});
    iof.observe(fsite);
  }else{fsite.classList.add('f-in');}
}

/* count-up */
function fmtCount(v,dec,suf){return v.toLocaleString('en-US',{minimumFractionDigits:dec,maximumFractionDigits:dec})+suf;}
function cnum(el){
  if(el._cnumRaf){cancelAnimationFrame(el._cnumRaf);el._cnumRaf=null;}
  var t=parseFloat(el.getAttribute('data-count')),dec=el.getAttribute('data-dec')|0,suf=el.getAttribute('data-suf')||'';
  if(isNaN(t))return;
  if(reduced){el.textContent=fmtCount(t,dec,suf);el._cnumDone=true;return;}
  var dur=1400,st=null;
  function step(ts){
    if(!st)st=ts;
    var p=Math.min((ts-st)/dur,1),e=1-Math.pow(1-p,3);
    el.textContent=fmtCount(t*e,dec,suf);
    if(p<1){el._cnumRaf=requestAnimationFrame(step);}
    else{el._cnumRaf=null;el._cnumDone=true;el.textContent=fmtCount(t,dec,suf);}
  }
  el._cnumRaf=requestAnimationFrame(step);
}
window.RNC_SET_COUNT=function(el,val){
  if(!el||isNaN(val))return;
  var num=Number(val),dec=el.getAttribute('data-dec')|0,suf=el.getAttribute('data-suf')||'';
  el.setAttribute('data-count',String(num));
  if(el._cnumRaf||el._cnumDone){
    if(el._cnumRaf){cancelAnimationFrame(el._cnumRaf);el._cnumRaf=null;}
    el.textContent=fmtCount(num,dec,suf);
    el._cnumDone=true;
  }
};
var cu=document.querySelectorAll('[data-count]');
if('IntersectionObserver' in window){
  var io2=new IntersectionObserver(function(en){en.forEach(function(x){if(x.isIntersecting){cnum(x.target);io2.unobserve(x.target);}});},{threshold:.4});
  cu.forEach(function(el){io2.observe(el)});
}else{cu.forEach(cnum);}

/* bars animate */
var fills=document.querySelectorAll('.hbar .fill,.bar i[data-h]');
if('IntersectionObserver' in window){
  var io3=new IntersectionObserver(function(en){en.forEach(function(x){
    var el=x.target;
    if(el.hasAttribute('data-w'))el.style.width=el.getAttribute('data-w')+'%';
    if(el.hasAttribute('data-h'))el.style.height=el.getAttribute('data-h')+'%';
    io3.unobserve(el);});},{threshold:.3});
  fills.forEach(function(el){if(!reduced){io3.observe(el);}else{if(el.hasAttribute('data-w'))el.style.width=el.getAttribute('data-w')+'%';if(el.hasAttribute('data-h'))el.style.height=el.getAttribute('data-h')+'%';}});
}

/* filter chips (news/gallery) */
document.addEventListener('click',function(e){
  var c=e.target.closest('[data-filter]');if(!c)return;
  var bar=c.closest('[data-group]');if(!bar)return;
  var g=bar.getAttribute('data-group'),v=c.getAttribute('data-filter');
  document.querySelectorAll('[data-group="'+g+'"] [data-filter]').forEach(function(x){x.classList.toggle('on',x===c)});
  document.querySelectorAll('[data-cat-group="'+g+'"] [data-cat]').forEach(function(it){
    var show=(v==='all'||it.getAttribute('data-cat')===v);
    it.classList.toggle('hide',!show);
  });
});

/* lightbox */
var lb=document.querySelector('.lightbox');
var lbFrom=null;
function lbClose(){if(lb){lb.classList.remove('open');document.body.style.overflow='';if(lbFrom){lbFrom.focus();lbFrom=null;}}}
document.addEventListener('keydown',function(e){var g=e.target.closest&&e.target.closest('.gal-i');if(g&&(e.key==='Enter'||e.key===' ')){e.preventDefault();g.click();}});
document.addEventListener('click',function(e){
  var g=e.target.closest('.gal-i');if(!g||!lb)return;
  var cap=g.getAttribute('data-cap')||'';
  var ph=g.querySelector('.ph');
  var big=lb.querySelector('.lb-in .ph');
  big.className='ph '+ (ph?ph.className.replace('ph','').trim():'');
  big.innerHTML=ph?ph.innerHTML:'';
  var im=big.querySelector('img.gal-img');
  if(im&&im.getAttribute('data-full'))im.src=im.getAttribute('data-full');
  var dt=lb.querySelector('.lb-cap b');
  if(dt)dt.style.display=g.querySelector('.demo-tag')?'':'none';
  lb.querySelector('.lb-cap span').textContent=cap;
  lbFrom=g;lb.classList.add('open');document.body.style.overflow='hidden';var cb=lb.querySelector('.lb-x');if(cb)cb.focus();
});
if(lb){lb.addEventListener('click',function(e){if(e.target===lb||e.target.closest('.lb-x'))lbClose();});}

})();

/* theme toggle (visual identity restyle) */
(function(){
  var MOON='<svg class="ic-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';
  var SUN='<svg class="ic-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M19.1 4.9l-1.6 1.6M6.5 17.5l-1.6 1.6"/></svg>';
  function makeToggle(){
    var b=document.createElement('button');
    b.className='th-toggle';b.type='button';
    b.setAttribute('aria-label','تبديل الوضع');b.title='تبديل الوضع';
    b.innerHTML=MOON+SUN;
    b.addEventListener('click',function(){
      var d=document.documentElement.classList.toggle('dark');
      try{localStorage.setItem('theme',d?'dark':'light')}catch(e){}
    });
    return b;
  }
  var nav=document.querySelector('.nav');
  if(nav){
    var cta=nav.querySelector('.nav-vol,.btn-vol');
    var burger=nav.querySelector('.burger');
    var t=makeToggle();
    if(cta&&cta.parentNode===nav){nav.insertBefore(t,cta.nextSibling);}
    else if(burger&&burger.parentNode===nav){nav.insertBefore(t,burger);}
    else{nav.appendChild(t);}
  }
  var abar=document.querySelector('.adm-bar');
  if(abar){abar.appendChild(makeToggle());}
  var panel=document.querySelector('.m-menu .panel');
  if(panel){
    var t2=makeToggle();
    t2.style.marginTop='.6rem';
    panel.appendChild(t2);
  }
})();

/* volunteer / doctor chooser modal (single shared instance via document event delegation) */
(function(){
  'use strict';
  var modal=null,lastFocus=null;
  var USER_IC='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20.5C7 16.5 3.5 13.3 3.5 9.6A4.6 4.6 0 0 1 12 6.7a4.6 4.6 0 0 1 8.5 2.9c0 3.7-3.5 6.9-8.5 10.9Z"/></svg>';
  var DOC_IC='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 3v5.5a4.5 4.5 0 0 0 9 0V3"/><path d="M7.5 3H4.5M13.5 3h-3"/><path d="M9 13v2a5 5 0 0 0 10 0v-2.5"/><circle cx="19" cy="10.5" r="2"/></svg>';

  function normTxt(s){
    return String(s||'').replace(/[\u064B-\u065F\u0670\u0640]/g,'').trim();
  }

  function isSubmitControl(el){
    var t=(el.getAttribute('type')||'').trim().toLowerCase();
    if(el.tagName==='INPUT')return t==='submit'||t==='reset';
    if(el.tagName==='BUTTON')return t==='submit'||(t===''&&!!el.closest('form'));
    return false;
  }

  function isVolunteerTrigger(el){
    if(!el)return false;
    if((modal&&modal.contains(el))||el.closest('.vol-modal,#vf-grid')||el.hasAttribute('data-vol-direct'))return false;
    if(isSubmitControl(el))return false;
    if(el.hasAttribute('data-vol-chooser'))return true;
    if(el.tagName==='A'){
      var href=(el.getAttribute('href')||'').trim();
      if(/(?:^|\/)volunteer\.html(?:[?#]|$)/i.test(href))return true;
    }
    var label=normTxt(
      (el.textContent||'')+' '+
      (el.getAttribute('aria-label')||'')+' '+
      (el.getAttribute('title')||'')+' '+
      (el.tagName==='INPUT'?(el.value||''):'')
    );
    return label.indexOf('تطوع')!==-1;
  }

  function buildModal(){
    if(modal)return modal;
    var existing=document.querySelector('.vol-modal');
    if(existing&&existing.parentNode)existing.parentNode.removeChild(existing);
    modal=document.createElement('div');
    modal.className='vol-modal';
    modal.setAttribute('role','dialog');
    modal.setAttribute('aria-modal','true');
    modal.setAttribute('aria-labelledby','vol-modal-title');
    modal.setAttribute('aria-hidden','true');
    modal.innerHTML=
      '<div class="vol-modal-box">'+
        '<button type="button" class="vol-modal-x" aria-label="إغلاق">✕</button>'+
        '<h2 class="vol-modal-title" id="vol-modal-title" data-set="vol_modal_title">هتتطوع معنا إزاي؟</h2>'+
        '<p class="vol-modal-sub" data-set="vol_modal_sub">اختر طريقة المشاركة المناسبة ليك</p>'+
        '<div class="vol-split">'+
          '<a class="vol-choice vol-c-user" href="volunteer.html" data-vol-direct>'+
            '<span class="vc-ic">'+USER_IC+'</span>'+
            '<span class="vc-txt"><b data-set="vol_modal_vol_title">متطوع</b><span data-set="vol_modal_vol_desc">انضم لإحدى لجان القافلة</span></span>'+
          '</a>'+
          '<a class="vol-choice vol-c-doc" href="doctor.html" data-vol-direct>'+
            '<span class="vc-ic">'+DOC_IC+'</span>'+
            '<span class="vc-txt"><b data-set="vol_modal_doc_title">طبيب</b><span data-set="vol_modal_doc_desc">شارك في الكشف الطبي</span></span>'+
          '</a>'+
        '</div>'+
      '</div>';
    document.body.appendChild(modal);
    if(typeof window.RNC_APPLY_TEXTS==='function')window.RNC_APPLY_TEXTS(modal);
    modal.addEventListener('click',function(e){
      if(e.target===modal||e.target.closest('.vol-modal-x'))closeChooser();
    });
    return modal;
  }

  function openChooser(trigger){
    buildModal();
    var src=trigger||document.activeElement;
    if(src&&src.closest&&src.closest('.m-menu')&&!document.body.classList.contains('menu-open')){
      src=document.querySelector('.burger')||src;
    }
    lastFocus=src;
    modal.setAttribute('aria-hidden','false');
    void modal.offsetWidth;
    modal.classList.add('open');
    document.body.style.overflow='hidden';
    var xBtn=modal.querySelector('.vol-modal-x');
    if(xBtn)xBtn.focus();
  }

  function closeChooser(){
    if(!modal||!modal.classList.contains('open'))return;
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden','true');
    if(!document.body.classList.contains('menu-open')){
      document.body.style.overflow='';
    }
    if(lastFocus&&typeof lastFocus.focus==='function'){
      var f=lastFocus;
      lastFocus=null;
      if(document.contains(f)&&!(f.closest&&f.closest('.m-menu')&&!document.body.classList.contains('menu-open'))){
        f.focus();
      }else{
        var bb=document.querySelector('.burger');
        if(bb)bb.focus();
      }
    }
  }

  document.addEventListener('keydown',function(e){
    if(e.key==='Escape'&&modal&&modal.classList.contains('open')){
      closeChooser();
      return;
    }
    if(e.key==='Enter'||e.key===' '){
      var t=e.target&&e.target.closest&&e.target.closest('[role="button"],[data-vol-chooser]');
      if(t&&t.tagName!=='A'&&t.tagName!=='BUTTON'&&t.tagName!=='INPUT'&&isVolunteerTrigger(t)){
        e.preventDefault();
        openChooser(t);
      }
    }
  });

  document.addEventListener('click',function(e){
    if(e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
    var el=e.target&&e.target.closest&&e.target.closest('a,button,[role="button"],input[type="button"],[data-vol-chooser]');
    if(!isVolunteerTrigger(el))return;
    e.preventDefault();
    openChooser(el);
  });

  window.openVolunteerChooser=openChooser;
})();

/* contact methods modal (triggered on التواصل معنا / تواصل clicks across all pages) */
(function(){
  'use strict';
  var modal=null,lastFocus=null;
  var DEFAULTS={
    phone:'+20 10 50157677',
    whatsapp:'201050157677',
    email:'quawfelmnasr@gmail.com',
    address:'مقر فرع مدينة نصر (على خرائط جوجل)',
    mapUrl:'https://maps.app.goo.gl/XCT3jmu8VGDptG2g8',
    facebook:'https://www.facebook.com/MedicalConvoys.NasrCity',
    instagram:'https://www.instagram.com/qwafil_tebyah_m.n/',
    linkedin:'https://www.linkedin.com/company/resala-nasr-city',
    tiktok:'https://www.tiktok.com/@qwafil_tebyah_m.n'
  };
  var ICONS={
    wa:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-8 8H4l2.3-2.9A8 8 0 1 1 21 12Z"/></svg>',
    phone:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A15 15 0 0 1 3 6a2 2 0 0 1 2-2Z"/></svg>',
    email:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>',
    map:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-7-5.4-7-11a7 7 0 1 1 14 0c0 5.6-7 11-7 11Z"/><circle cx="12" cy="10" r="2.6"/></svg>',
    fb:'<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M14 8.5V7a1 1 0 0 1 1-1h1.5V3H14a4 4 0 0 0-4 4v1.5H8V12h2v9h4v-9h2.2l.8-3.5z"/></svg>',
    ig:'<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 8.6A3.4 3.4 0 1 0 12 15.4 3.4 3.4 0 0 0 12 8.6Zm0-2A5.4 5.4 0 1 1 12 17.4 5.4 5.4 0 0 1 12 6.6Zm6.9-.3a1.26 1.26 0 1 1-2.52 0 1.26 1.26 0 0 1 2.52 0ZM12 4.2c2.5 0 2.8 0 3.8.06a5.2 5.2 0 0 1 1.8.33 3.1 3.1 0 0 1 1.8 1.8c.22.56.3 1.14.33 1.8.05 1 .06 1.3.06 3.8s0 2.8-.06 3.8a5.2 5.2 0 0 1-.33 1.8 3.1 3.1 0 0 1-1.8 1.8c-.56.22-1.14.3-1.8.33-1 .05-1.3.06-3.8.06s-2.8 0-3.8-.06a5.2 5.2 0 0 1-1.8-.33 3.1 3.1 0 0 1-1.8-1.8 5.2 5.2 0 0 1-.33-1.8c-.05-1-.06-1.3-.06-3.8s0-2.8.06-3.8a5.2 5.2 0 0 1 .33-1.8 3.1 3.1 0 0 1 1.8-1.8c.56-.22 1.14-.3 1.8-.33 1-.05 1.3-.06 3.8-.06M12 2.5c-2.6 0-2.9 0-3.9.06a6.9 6.9 0 0 0-2.3.43 4.9 4.9 0 0 0-2.8 2.8 6.9 6.9 0 0 0-.43 2.3C2.5 9.1 2.5 9.4 2.5 12s0 2.9.06 3.9c.08.84.22 1.6.43 2.3a4.9 4.9 0 0 0 2.8 2.8c.72.2 1.47.35 2.3.43 1 .05 1.3.06 3.9.06s2.9 0 3.9-.06a6.9 6.9 0 0 0 2.3-.43 4.9 4.9 0 0 0 2.8-2.8c.2-.72.35-1.47.43-2.3.05-1 .06-1.3.06-3.9s0-2.9-.06-3.9a6.9 6.9 0 0 0-.43-2.3 4.9 4.9 0 0 0-2.8-2.8 6.9 6.9 0 0 0-2.3-.43C14.9 2.5 14.6 2.5 12 2.5Z"/></svg>',
    li:'<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6.94 8.5H3.56V19.5H6.94V8.5ZM5.25 3.5C4.14 3.5 3.25 4.39 3.25 5.5C3.25 6.6 4.14 7.5 5.25 7.5C6.35 7.5 7.25 6.6 7.25 5.5C7.25 4.39 6.35 3.5 5.25 3.5ZM20.44 13.02C20.44 9.88 18.76 8.22 16.06 8.22C14.12 8.22 13.25 9.29 12.76 10.07V8.5H9.39C9.43 9.48 9.39 19.5 9.39 19.5H12.76V13.36C12.76 13.02 12.79 12.69 12.89 12.45C13.16 11.78 13.78 11.09 14.82 11.09C16.18 11.09 16.73 12.13 16.73 13.65V19.5H20.1V13.26C20.1 13.18 20.44 13.1 20.44 13.02Z"/></svg>',
    tt:'<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16.5 3a4.7 4.7 0 0 0 4 4.6v3a7.7 7.7 0 0 1-4-1.2v5.4a5.6 5.6 0 1 1-5.6-5.6c.3 0 .7 0 1 .1v3.1a2.6 2.6 0 1 0 1.6 2.4V3h3Z"/></svg>'
  };

  function okHttps(u){return /^https:\/\/[^\s"'<>]+$/.test((u||'').trim());}
  function digits(s){return (s||'').replace(/[^\d+]/g,'');}

  function makeItem(cls,href,target,iconSvg,title,valTxt,ltr){
    var a=document.createElement('a');
    a.className='ct-item '+cls;
    a.href=href;
    if(target){a.target=target;a.rel='noopener noreferrer';}
    var ic=document.createElement('span');
    ic.className='ct-ic';
    ic.innerHTML=iconSvg;
    var tx=document.createElement('span');
    tx.className='ct-txt';
    var b=document.createElement('b');
    b.textContent=title;
    var sp=document.createElement('span');
    if(ltr)sp.setAttribute('dir','ltr');
    sp.textContent=valTxt;
    tx.appendChild(b);tx.appendChild(sp);
    a.appendChild(ic);a.appendChild(tx);
    return a;
  }

  function populate(){
    if(!modal)return;
    var S=window.RNC_SETTINGS||{};
    var list=modal.querySelector('.ct-list');
    var soc=modal.querySelector('.ct-social');
    if(!list||!soc)return;
    list.textContent='';
    soc.textContent='';

    var phoneRaw=(S.phone||'').trim()||DEFAULTS.phone;
    var phoneDig=digits(phoneRaw)||digits(DEFAULTS.phone);
    var waDig=(digits(S.whatsapp)||digits(DEFAULTS.whatsapp)).replace(/^\+/,'');
    var waDisplay=(S.whatsapp||'').trim()||DEFAULTS.phone;
    var emailVal=(S.email||'').trim();
    if(!/^[^\s@<>"']+@[^\s@<>"']+$/.test(emailVal))emailVal=DEFAULTS.email;
    var addrVal=(S.address||'').trim()||DEFAULTS.address;

    list.appendChild(makeItem('ct-wa','https://wa.me/'+waDig,'_blank',ICONS.wa,'واتساب',waDisplay,true));
    list.appendChild(makeItem('ct-ph','tel:'+phoneDig,'',ICONS.phone,'الاتصال الهاتفي',phoneRaw,true));
    list.appendChild(makeItem('ct-em','mailto:'+emailVal,'',ICONS.email,'البريد الإلكتروني',emailVal,true));
    list.appendChild(makeItem('ct-mp',DEFAULTS.mapUrl,'_blank',ICONS.map,'مقر الفرع',addrVal,false));

    var socials=[
      {name:'فيسبوك',url:okHttps(S.facebook)?S.facebook:DEFAULTS.facebook,ic:ICONS.fb},
      {name:'إنستجرام',url:okHttps(S.instagram)?S.instagram:DEFAULTS.instagram,ic:ICONS.ig},
      {name:'لينكدإن',url:okHttps(S.linkedin)?S.linkedin:DEFAULTS.linkedin,ic:ICONS.li},
      {name:'تيك توك',url:okHttps(S.tiktok)?S.tiktok:DEFAULTS.tiktok,ic:ICONS.tt}
    ];
    socials.forEach(function(sc){
      var s=document.createElement('a');
      s.className='ct-soc';
      s.href=sc.url;s.target='_blank';s.rel='noopener noreferrer';
      s.setAttribute('aria-label',sc.name);
      s.innerHTML=sc.ic+'<span>'+sc.name+'</span>';
      soc.appendChild(s);
    });
  }

  function buildModal(){
    if(modal)return modal;
    var existing=document.querySelector('.ct-modal');
    if(existing&&existing.parentNode)existing.parentNode.removeChild(existing);
    modal=document.createElement('div');
    modal.className='ct-modal';
    modal.setAttribute('role','dialog');
    modal.setAttribute('aria-modal','true');
    modal.setAttribute('aria-labelledby','ct-modal-title');
    modal.setAttribute('aria-hidden','true');
    var onDonatePage=/(?:^|\/)donate\.html(?:$|[?#])/i.test(location.pathname||'');
    modal.innerHTML=
      '<div class="ct-modal-box">'+
        '<button type="button" class="vol-modal-x ct-modal-x" aria-label="إغلاق">✕</button>'+
        '<h2 class="vol-modal-title" id="ct-modal-title">طرق التواصل معنا</h2>'+
        '<p class="vol-modal-sub">تواصل مع فريق قوافل طبية رسالة – فرع مدينة نصر عبر أي من القنوات الرسمية التالية</p>'+
        '<div class="ct-list"></div>'+
        '<div class="ct-social" aria-label="حسابات التواصل الاجتماعي"></div>'+
        (onDonatePage?'':'<a class="ct-page-link" href="donate.html" data-contact-direct>فتح صفحة التواصل الكاملة ←</a>')+
      '</div>';
    document.body.appendChild(modal);
    populate();
    modal.addEventListener('click',function(e){
      if(e.target===modal||e.target.closest('.ct-modal-x'))closeContact();
    });
    return modal;
  }

  function openContact(trigger){
    buildModal();
    populate();
    var src=trigger||document.activeElement;
    if(src&&src.closest&&src.closest('.m-menu')&&!document.body.classList.contains('menu-open')){
      src=document.querySelector('.burger')||src;
    }
    lastFocus=src;
    modal.setAttribute('aria-hidden','false');
    void modal.offsetWidth;
    modal.classList.add('open');
    document.body.style.overflow='hidden';
    var xBtn=modal.querySelector('.ct-modal-x');
    if(xBtn)xBtn.focus();
  }

  function closeContact(){
    if(!modal||!modal.classList.contains('open'))return;
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden','true');
    if(!document.body.classList.contains('menu-open')){
      document.body.style.overflow='';
    }
    if(lastFocus&&typeof lastFocus.focus==='function'){
      var f=lastFocus;lastFocus=null;
      if(document.contains(f)&&!(f.closest&&f.closest('.m-menu')&&!document.body.classList.contains('menu-open'))){
        f.focus();
      }else{
        var bb=document.querySelector('.burger');
        if(bb)bb.focus();
      }
    }
  }

  function isContactTrigger(el){
    if(!el)return false;
    if((modal&&modal.contains(el))||el.closest('.ct-modal,.vol-modal,.f-contact')||el.hasAttribute('data-contact-direct'))return false;
    if(el.hasAttribute('data-contact-modal'))return true;
    if(el.tagName==='A'){
      var href=(el.getAttribute('href')||'').trim();
      if(/(?:^|\/)donate\.html(?:[?#]|$)/i.test(href))return true;
    }
    return false;
  }

  document.addEventListener('keydown',function(e){
    if(e.key==='Escape'&&modal&&modal.classList.contains('open'))closeContact();
  });
  document.addEventListener('click',function(e){
    if(e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
    var el=e.target&&e.target.closest&&e.target.closest('a,button,[data-contact-modal]');
    if(!isContactTrigger(el))return;
    e.preventDefault();
    openContact(el);
  });

  window.openContactModal=openContact;
  window.RNC_REFRESH_CONTACT=populate;
})();

(function(){
  var RX=/^https?:\/\/([a-z0-9-]+\.)*novisto\.com/i;
  function cut(a){
    var h=a.getAttribute('href');
    if(h&&RX.test(h)){a.removeAttribute('href');a.removeAttribute('target');a.setAttribute('data-nv-cut','');}
    if(a.hasAttribute('data-nv-cut')){a.setAttribute('aria-disabled','true');a.title='Link removed: this is a demo archive, so links to Novisto are switched off.';}
  }
  function sweep(root){
    if(root.nodeType!==1)return;
    if(root.tagName==='A')cut(root);
    var list=root.querySelectorAll?root.querySelectorAll('a[href],a[data-nv-cut]'):[];
    for(var i=0;i<list.length;i++)cut(list[i]);
  }
  new MutationObserver(function(ms){ms.forEach(function(m){
    if(m.type==='attributes')cut(m.target);else m.addedNodes.forEach(sweep);
  });}).observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['href']});
  document.addEventListener('click',function(e){
    var a=e.target.closest&&e.target.closest('a');
    if(a&&(a.hasAttribute('data-nv-cut')||RX.test(a.getAttribute('href')||''))){e.preventDefault();e.stopImmediatePropagation();}
  },true);
  var wo=window.open;window.open=function(u){if(u&&RX.test(String(u)))return null;return wo.apply(window,arguments);};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',function(){sweep(document.body);});else sweep(document.body);
})();

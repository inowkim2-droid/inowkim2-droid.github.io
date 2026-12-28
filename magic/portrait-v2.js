// 그림 대신 사진을 보여 줍니다.
(function(){
  let FILE='', version=0;
  const draw=window.show; let last=null, lens=null;
  function style(c){
    for(const id of ['rank','suit']) Object.assign(document.getElementById(id).style,{transformBox:'fill-box',
      transformOrigin:'center',transform:'scale('+((c&&c.size||100)/100)+')',opacity:(c&&c.alpha||55)/100});
  }
  window.show=function(c){
    const file=c?.photo===2?'/magic/portrait2.webp':'/magic/portrait1.webp';
    if(file!==FILE) load(file);
    last=c; draw(c); style(c); if(lens) lens.style.display=c&&c.rank&&c.suit!=null?'':'none'; };
  function load(file){
  FILE=file;
  const img=new Image(), id=++version;
  img.onerror=()=>{ if(id===version) FILE=''; };
  img.onload=function(){
    if(id!==version)return;
    const v=document.querySelector('svg');
    v.setAttribute('viewBox','0 0 896 1145');
    v.innerHTML='<image href="'+FILE+'" width="896" height="1145"/>'
     +'<g id="lens" fill="#111" opacity=".82" style="filter:blur(.7px)">'
     +'<path d="M464 365Q477 358.5 490 364.5C491 369 489.500 374 486 376.800Q477 380.500 468 376.800C464.500 374 463 369.500 464 365Z"/>'
     +'<path d="M609.700 360.500Q623 351.500 636 359C637.500 364 635 370.500 632 372.500Q623 376 613 372.500C610 369.500 608.500 364.500 609.700 360.500Z"/></g>'
     +'<g font-family="Georgia,serif" font-weight="700" fill="#fff" text-anchor="middle" style="filter:blur(.7px)">'
     +'<text id="suit" x="473" y="370" font-size="14"></text><text id="rank" x="619" y="366" font-size="12"></text></g>';
    lens=document.getElementById('lens');
    window.show(last);
  };
  img.src=FILE;
  }
})();

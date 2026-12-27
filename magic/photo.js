// 아래 사진 파일이 있으면 그림 대신 사진을 보여 줍니다.
(function(){
  const OLD='5ac45b09-6d33-40d9-ba90-eb951fe19686.webp'; let FILE='jack.jpg';
  const draw=window.show; let last=null, lens=null;
  function style(c){
    for(const id of ['rank','suit']) Object.assign(document.getElementById(id).style,{transformBox:'fill-box',
      transformOrigin:'center',transform:'scale('+((c&&c.size||100)/100)+')',opacity:(c&&c.alpha||55)/100});
  }
  window.show=function(c){ last=c; draw(c); style(c); if(lens) lens.style.display=c&&c.rank&&c.suit!=null?'':'none'; };
  const img=new Image();
  img.onload=function(){
    const v=document.querySelector('svg');
    v.setAttribute('viewBox','0 0 896 1145');
    v.innerHTML='<image href="'+FILE+'" width="896" height="1145"/>'
     +'<g id="lens"><circle cx="477" cy="370" r="13" fill="#111" opacity=".85"/><circle cx="623" cy="365" r="13" fill="#111" opacity=".85"/></g>'
     +'<g font-family="Georgia,serif" font-weight="700" fill="#fff" text-anchor="middle" style="filter:blur(.7px)">'
     +'<text id="rank" x="473" y="370" font-size="12"></text><text id="suit" x="619" y="366" font-size="14"></text></g>';
    lens=document.getElementById('lens');
    window.show(last);
  };
  img.onerror=function(){ if(FILE!==OLD){ FILE=OLD; img.src=FILE; } };
  img.src=FILE;
})();

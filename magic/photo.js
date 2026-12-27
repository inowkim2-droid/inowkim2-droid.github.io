// photo.jpg 가 있으면 그림 대신 사진을 보여 줍니다.
(function(){
  const draw=window.show; let last=null, lens=null;
  window.show=function(c){ last=c; draw(c); if(lens) lens.style.display=c&&c.rank&&c.suit!=null?'':'none'; };
  const img=new Image();
  img.onload=function(){
    const v=document.querySelector('svg');
    v.setAttribute('viewBox','0 0 896 1145');
    v.innerHTML='<image href="photo.jpg" width="896" height="1145"/>'
     +'<g id="lens"><circle cx="477" cy="370" r="13" fill="#111" opacity=".85"/><circle cx="623" cy="365" r="13" fill="#111" opacity=".85"/></g>'
     +'<g font-family="Georgia,serif" font-weight="700" fill="#fff" text-anchor="middle">'
     +'<text id="rank" x="477" y="377" font-size="20"></text><text id="suit" x="623" y="373" font-size="23"></text></g>';
    lens=document.getElementById('lens');
    window.show(last);
  };
  img.src='photo.jpg';
})();

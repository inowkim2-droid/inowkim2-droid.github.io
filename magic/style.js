// 숫자 크기와 진하기 조절
(function(){
  const box=document.createElement('div');
  box.innerHTML='<div class="row"><label>숫자 크기 <b id="sizeV">100</b><br><input id="size" type="range" min="50" max="200" step="5" value="100"></label></div>'
   +'<div class="row"><label>진하기 <b id="alphaV">55</b><br><input id="alpha" type="range" min="10" max="100" step="5" value="55"></label></div>';
  $('dark').before(box);
  const label=()=>{ $('sizeV').textContent=$('size').value; $('alphaV').textContent=$('alpha').value; };
  async function save(){
    label();
    if(!CONFIG.url) return;
    const pin=$('pin').value;
    if(pin.length<6){ say('비밀 번호를 6자리 이상 넣으세요'); return; }
    try{
      const r=await fetch(CONFIG.url+'/rest/v1/rpc/set_style',{method:'POST',
        headers:{apikey:CONFIG.key,'Content-Type':'application/json'},
        body:JSON.stringify({p_pin:pin,p_size:+$('size').value,p_alpha:+$('alpha').value})});
      const v=r.ok?await r.json():'error';
      if(v==='ok'){ localStorage.setItem('magic_pin',pin); say('숫자 모양 바꿈'); }
      else say({wrong:'비밀 번호가 다릅니다',locked:'5분 뒤 다시 하세요',short:'6자리 이상 필요'}[v]||'전송 실패');
    }catch(e){ say('인터넷 연결을 확인하세요'); }
  }
  for(const id of ['size','alpha']){ $(id).oninput=label; $(id).onchange=save; }
  if(CONFIG.url) fetch(CONFIG.url+'/rest/v1/magic_card?id=eq.1&select=size,alpha',{headers:{apikey:CONFIG.key},cache:'no-store'})
    .then(r=>r.json()).then(([c])=>{ $('size').value=c.size; $('alpha').value=c.alpha; label(); }).catch(()=>{});
})();

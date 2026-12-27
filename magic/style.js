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
    try{
      const v=await sendMagicCommand('set_style',{p_size:+$('size').value,p_alpha:+$('alpha').value});
      if(v==='ok') say('숫자 모양 바꿈');
      else say(magicCommandError(v));
    }catch(e){ say('인터넷 연결을 확인하세요'); }
  }
  for(const id of ['size','alpha']){ $(id).oninput=label; $(id).onchange=save; }
  if(CONFIG.url) fetch(CONFIG.url+'/rest/v1/magic_card?id=eq.1&select=size,alpha',{headers:{apikey:CONFIG.key},cache:'no-store'})
    .then(r=>r.json()).then(([c])=>{ $('size').value=c.size; $('alpha').value=c.alpha; label(); }).catch(()=>{});
})();

const RANKS=['A','2','3','4','5','6','7','8','9','10','J','Q','K'];
const SUITS=['♠','♥','♣','♦'];
// 카드 숫자 (방향 2개): A ~ K
const RANK_CODES=['↑→','→↑','→→','→↓','↓→','↓↓','↓←','←↓','←←','←↑','↑←','↑↑','↑↓'];
// 무늬 (방향 1개): ↑♠ →♥ ↓♣ ←♦
const SUIT_CODES=['↑','→','↓','←'];
// 위치의 숫자 0 ~ 9 (방향 2개)
const DIGIT_CODES=['↑↑',...RANK_CODES.slice(0,9)];
function parseCard(s){
  const suit=SUIT_CODES.indexOf(s[0]), rank=RANK_CODES.indexOf(s.slice(1,3))+1;
  return rank&&suit>=0 ? {rank,suit} : null;
}
function parsePos(s){
  const a=DIGIT_CODES.indexOf(s.slice(0,2)), b=DIGIT_CODES.indexOf(s.slice(2,4));
  const p=a*10+b;
  return a>=0&&b>=0&&p>=1&&p<=52 ? p : null;
}

function initDirectionGuide(){
  const button=document.getElementById('direction-help');
  const dialog=document.createElement('dialog');
  dialog.id='direction-guide';
  dialog.setAttribute('aria-labelledby','direction-title');
  dialog.style.cssText='box-sizing:border-box;width:min(440px,calc(100% - 28px));max-height:85vh;overflow:auto;padding:18px;border:1px solid #555;border-radius:14px;background:#1d1d1d;color:#eee;text-align:left;line-height:1.5';
  const showCodes=(labels,codes)=>labels.map((label,i)=>`<span><strong>${label}</strong> ${codes[i]}</span>`).join('');
  const grid='display:grid;grid-template-columns:repeat(auto-fit,minmax(72px,1fr));gap:6px 10px';
  dialog.innerHTML=`
    <div style="display:flex;justify-content:space-between;align-items:center;gap:10px">
      <h2 id="direction-title" style="font-size:1.15rem;margin:0">방향키 설명</h2>
      <form method="dialog"><button type="submit" autofocus>닫기</button></form>
    </div>
    <h3>카드 보내기</h3>
    <p>무늬 방향을 한 번, 숫자 방향을 두 번 입력합니다. <strong>A♠는 ↑↑→</strong>, <strong>Q♥는 →↑↑</strong>입니다.</p>
    <div style="${grid}">${showCodes(SUITS,SUIT_CODES)}</div>
    <p>카드 숫자</p>
    <div style="${grid}">${showCodes(RANKS,RANK_CODES)}</div>
    <p>버튼은 왼쪽 무늬를 먼저 누르고 오른쪽 숫자를 눌러 보냅니다.</p>
    <h3>카드 위치 계산</h3>
    <p>카드 방향 세 번에 위치 두 자리를 더합니다. 위치는 01~52를 쓰며, 각 숫자마다 방향 두 번씩 입력합니다.</p>
    <h3>순위 보내기</h3>
    <p>게임 선택 후 검은 화면에서 순위 두 자리를 네 번 밀어 입력합니다. 7위는 <strong>07 → ↑↑↓←</strong>, 100위는 <strong>00 → ↑↑↑↑</strong>입니다.</p>
    <div style="${grid}">${showCodes(DIGIT_CODES.map((_,i)=>i),DIGIT_CODES)}</div>`;
  document.body.append(dialog);
  button.addEventListener('click',()=>dialog.showModal());
}

const pretty=c=>c.slice(0,-1)+SUITS['SHCD'.indexOf(c.slice(-1))];
// 위에서 cut 장을 아래로 옮기면 고른 카드가 pos 번째가 됩니다.
function calc(stack,card,pos){
  const code=RANKS[card.rank-1]+'SHCD'[card.suit];
  const cut=(stack.indexOf(code)+1-pos+52)%52;
  return {card:pretty(code),cut,bottom:stack[(cut+51)%52]};
}

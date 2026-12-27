const RANKS=['A','2','3','4','5','6','7','8','9','10','J','Q','K'];
const SUITS=['♠','♥','♣','♦'];
// 카드 숫자 (방향 2개): A ~ K
const RANK_CODES=['↑→','→↑','→→','→↓','↓→','↓↓','↓←','←↓','←←','←↑','↑←','↑↑','↑↓'];
// 무늬 (방향 1개): ↑♠ →♥ ↓♣ ←♦
const SUIT_CODES=['↑','→','↓','←'];
// 위치의 숫자 0 ~ 9 (방향 2개)
const DIGIT_CODES=['↑↑',...RANK_CODES.slice(0,9)];
function parseCard(s){
  const rank=RANK_CODES.indexOf(s.slice(0,2))+1, suit=SUIT_CODES.indexOf(s[2]);
  return rank&&suit>=0 ? {rank,suit} : null;
}
function parsePos(s){
  const a=DIGIT_CODES.indexOf(s.slice(0,2)), b=DIGIT_CODES.indexOf(s.slice(2,4));
  const p=a*10+b;
  return a>=0&&b>=0&&p>=1&&p<=52 ? p : null;
}
const pretty=c=>c.slice(0,-1)+SUITS['SHCD'.indexOf(c.slice(-1))];
// 위에서 cut 장을 아래로 옮기면 고른 카드가 pos 번째가 됩니다.
function calc(stack,card,pos){
  const code=RANKS[card.rank-1]+'SHCD'[card.suit];
  const cut=(stack.indexOf(code)+1-pos+52)%52;
  return {card:pretty(code),cut,bottom:stack[(cut+51)%52]};
}

import {useState} from 'react';
import {ArrowRight, RotateCcw} from 'lucide-react';
import {magneticForce} from './lorentzPhysics';
import type {Vec} from './physics';

const questions: {charge: 1 | -1; field: Vec; symbol: string; label: string}[] = [
  {charge:1,field:[0,0,-1],symbol:'⊗',label:'Vào mặt giấy'},
  {charge:-1,field:[0,0,-1],symbol:'⊗',label:'Vào mặt giấy'},
  {charge:1,field:[0,0,1],symbol:'⊙',label:'Ra khỏi mặt giấy'},
  {charge:-1,field:[0,0,1],symbol:'⊙',label:'Ra khỏi mặt giấy'},
  {charge:1,field:[1,0,0],symbol:'→',label:'Cùng chiều vận tốc'},
];

const choices = [
  {sign:1, label:'Hướng lên ↑'},
  {sign:-1, label:'Hướng xuống ↓'},
  {sign:0, label:'Bằng 0'},
];

export function LeftHandRule() {
  const [index,setIndex] = useState(0);
  const [answer,setAnswer] = useState<number | null>(null);
  const question = questions[index];
  const expected = Math.sign(magneticForce(question.charge,[1,0,0],question.field)[1]);
  const expectedLabel = choices.find(choice => choice.sign === expected)!.label;
  const explanation = expected === 0 ? 'v song song B nên sin θ = 0. Hạt không chịu lực từ.'
    : question.charge > 0 ? 'Hạt dương nên lực cùng chiều ngón cái của bàn tay trái.'
      : 'Hạt âm nên lực ngược chiều ngón cái của bàn tay trái.';

  return <section className="lorentz-rule" id="lorentz-rule" aria-labelledby="lorentz-rule-title">
    <article className="balance-panel lorentz-rule-copy">
      <h2 id="lorentz-rule-title" tabIndex={-1}>Quy tắc bàn tay trái</h2>
      <ol>
        <li>Xoay bàn tay trái để thành phần của <b className="lorentz-b">B</b> vuông góc với <b className="lorentz-v">v</b> xuyên vào lòng bàn tay.</li>
        <li>Chỉ từ cổ tay đến đầu ngón giữa theo chiều vận tốc <b className="lorentz-v">v</b> của hạt.</li>
        <li>Xòe ngón cái vuông góc. Với <b>q &gt; 0</b>, đó là chiều <b className="lorentz-f">F</b>. Với <b>q &lt; 0</b>, lấy chiều ngược lại.</li>
      </ol>
      <p>Lực đặt tại hạt, vuông góc với cả v và B. Khi v song song hoặc ngược chiều B, lực bằng 0.</p>
    </article>
    <article className="balance-panel lorentz-quiz">
      <div className="balance-panel-head"><h2>Thử xác định chiều lực</h2><span>Câu {index+1}/{questions.length}</span></div>
      <div className="lorentz-quiz-graphic">
        <span className="lorentz-quiz-charge">{question.charge > 0 ? '+q' : '−q'}</span>
        <span className="lorentz-v"><ArrowRight aria-hidden="true" size={30}/> v sang phải</span>
        <span className="lorentz-b"><b aria-hidden="true">{question.symbol}</b> {question.label}</span>
      </div>
      <div className="balance-actions" role="group" aria-label="Chọn chiều lực Lorentz">
        {choices.map(choice => <button key={choice.sign} aria-pressed={answer===choice.sign} onClick={()=>setAnswer(choice.sign)}>{choice.label}</button>)}
      </div>
      <p className="lorentz-answer" role="status">{answer === null ? 'Chọn chiều lực tác dụng lên hạt.' :
        <><strong>{answer === expected ? 'Đúng.' : 'Chưa đúng.'} {expectedLabel}.</strong> {explanation}</>}</p>
      <button className="lorentz-next" onClick={() => {setIndex((index+1)%questions.length);setAnswer(null);}}>
        {index === questions.length-1 ? <><RotateCcw size={14}/>Làm lại</> : <>Câu tiếp theo<ArrowRight size={14}/></>}
      </button>
    </article>
  </section>;
}

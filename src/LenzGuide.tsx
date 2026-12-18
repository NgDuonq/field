import {Play, RefreshCcw} from 'lucide-react';
import {lenzReading, type LenzReading} from './inductionLessonPhysics';

export const currentDirection = (sign:number) => sign > 0 ? 'Ngược chiều kim đồng hồ' : sign < 0 ? 'Cùng chiều kim đồng hồ' : 'Không có dòng';

function fieldDirection(sign:number){
  return sign>0 ? 'hướng về phía nam châm ↑' : 'hướng ra xa nam châm ↓';
}

function RotationDiagram({sign}: {sign:number}){
  const mark=sign>0?'⊙':sign<0?'⊗':'·';
  return <div className="lenz-rotation" aria-hidden="true">
    <span>{sign>0?'↺':sign<0?'↻':'○'}</span>
    <span>{mark}</span>
  </div>;
}

export function LiveLenzGuide({reading, north, velocity}: {reading:LenzReading;north:boolean;velocity:number}){
  const pole=north?'N':'S';
  const signedTrend=reading.fluxRate>0?'tăng':reading.fluxRate<0?'giảm':'không đổi';
  const strengthTrend=velocity<0?'tăng khi nam châm tiến lại gần':velocity>0?'giảm khi nam châm ra xa':'không đổi khi nam châm đứng yên';
  const hasEmf=reading.emf!==0;
  const hasCurrent=reading.inducedDirection!==0;
  const inducedRelation=reading.inducedDirection===reading.externalDirection?'cùng chiều':'ngược chiều';
  return <section className="lesson-note lesson-wide lenz-live-guide" aria-label="Giải thích theo trạng thái">
    <h3>Đọc thí nghiệm theo 3 bước</h3>
    <ol>
      <li><b>Xác định B ngoài.</b> Cực {pole} hướng vào cuộn. B ngoài {fieldDirection(reading.externalDirection)}.</li>
      <li><b>Xét từ thông.</b> Độ lớn từ thông {strengthTrend}. Theo pháp tuyến đã chọn, từ thông có dấu <strong>{signedTrend}</strong>.</li>
      <li><b>Tìm B cảm ứng và chiều dòng.</b> {hasCurrent
        ? <>B cảm ứng {fieldDirection(reading.inducedDirection)}, {inducedRelation} với B ngoài. Chỉ ngón cái tay phải theo B cảm ứng. Các ngón khum chỉ dòng chạy <strong>{currentDirection(reading.inducedDirection).toLowerCase()}</strong>.</>
        : hasEmf ? <>Mạch hở nên I = 0 dù có suất điện động. B cảm ứng do dòng trong cuộn bằng 0.</>
          : <>Từ thông không đổi nên ℰ = 0. Điện kế chỉ 0.</>}</li>
    </ol>
    <div className="lenz-rotation-line">
      <RotationDiagram sign={reading.inducedDirection}/>
      <div><small>Nhìn từ phía nam châm xuống cuộn dây</small>
        <strong>{currentDirection(reading.inducedDirection)}</strong>
        <small>⊙ B cảm ứng hướng về người nhìn · ⊗ hướng ra xa</small>
      </div>
    </div>
  </section>;
}

const cases=[
  {north:true,approach:true},
  {north:true,approach:false},
  {north:false,approach:true},
  {north:false,approach:false},
];

export function LenzCases({onPlay, disabled}: {onPlay:(north:boolean,approach:boolean)=>void;disabled:boolean}){
  return <section className="balance-panel balance-results lenz-cases" aria-labelledby="lenz-cases-title">
    <div className="balance-panel-head"><h2 id="lenz-cases-title">Bốn trường hợp để đối chiếu</h2></div>
    <p className="balance-instruction">Khi mạch kín, nhìn từ phía nam châm xuống cuộn dây. Chọn một trường hợp để chạy thử.</p>
    <div className="lenz-case-grid">
      {cases.map(({north,approach})=>{
        const pole=north?'N':'S';
        const motion=approach?'Tiến lại gần':'Ra xa';
        const reading=lenzReading(.13,approach?-.08:.08,north,true);
        const face=reading.inducedDirection>0?'N':'S';
        return <button key={pole+motion} disabled={disabled} onClick={()=>onPlay(north,approach)}>
          <span><i data-north={north}>{pole}</i>{motion}<Play size={14} aria-hidden="true"/></span>
          <strong>{currentDirection(reading.inducedDirection)}</strong>
          <small>Mặt gần của cuộn là cực {face} · Cuộn {approach?'đẩy':'hút'} nam châm</small>
        </button>;
      })}
    </div>
  </section>;
}

export function LenzPrinciple(){
  return <section className="balance-panel balance-theory lenz-principle" aria-label="Nguyên tắc và ví dụ Lenz">
    <h2>Lenz và dấu trừ trong Faraday</h2>
    <p>Chọn pháp tuyến dương từ cuộn dây lên phía nam châm. Φ₁ là từ thông qua một vòng và N là số vòng dây. Với ℰ = −d(NΦ₁)/dt, dấu trừ thể hiện định luật Lenz. Khi mạch kín, dòng cảm ứng tạo ra từ trường chống lại sự biến thiên từ thông qua cuộn.</p>
    <p><b>Ví dụ.</b> Cực N tiến lại gần nên B ngoài hướng xuống mạnh thêm. Từ thông âm trở nên âm hơn. B cảm ứng hướng lên, nên dòng chạy ngược chiều kim đồng hồ khi nhìn từ phía nam châm.</p>
    <p className="lenz-try"><RefreshCcw size={15} aria-hidden="true"/> Kéo qua cùng một đoạn hai lần với tốc độ khác nhau rồi so sánh trị tuyệt đối của dòng đỉnh.</p>
    <p><a href="https://openstax.org/books/university-physics-volume-2/pages/13-2-lenzs-law" target="_blank" rel="noreferrer">Định luật Lenz và quy tắc nắm tay phải · OpenStax ↗</a></p>
  </section>;
}

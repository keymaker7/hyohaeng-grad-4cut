import { useEffect, useState } from 'react';
import { Copy, Monitor, Printer, QrCode } from 'lucide-react';
import { copyCurrentUrl } from '../utils/inAppBrowser';
import { HYOHAENG_SCHOOL_INFO as school } from '../data/hyohaengContent';
import { generateBoothQrDataUrl } from '../utils/qrGenerator';
import { Modal } from './Modal';

export function TeacherQrModal({close}: {close:()=>void}) {
  const [url, setUrl] = useState(location.origin + location.pathname);
  const [draft, setDraft] = useState(url);
  const [qr, setQr] = useState('');
  const [error, setError] = useState('');
  const [invalid, setInvalid] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [big, setBig] = useState(false);
  const ready = !!qr && draft === url;
  useEffect(() => {
    let live = true;
    setQr(''); setError('');
    generateBoothQrDataUrl(url, {width:960}).then(data => {if (live) setQr(data);})
      .catch(() => {if (live) setError('QR을 만들지 못했어요. 주소를 확인해 주세요.');});
    return () => {live = false;};
  }, [url]);
  return <Modal title={big ? '전자칠판 모드' : '선생님용 QR 포스터'} variant={big ? 'poster presenting' : 'poster'}
    close={() => big ? setBig(false) : close()}>
    <article>
      <div><small>{school.schoolName} · {school.defaultEdition}</small>
        <h2>졸업네컷</h2>
        <time>{school.graduationDate}</time>
        <ol><li>휴대폰 카메라로 QR 찍기</li><li>네 컷 촬영 또는 앨범 선택</li><li>예쁘게 꾸미고 사진 저장</li></ol>
        <strong>{school.motto}</strong>
      </div>
      <figure>{qr ? <img src={qr} alt="효행초 졸업네컷 참여 QR 코드"/> : error || 'QR 준비 중…'}
        <figcaption>{url}</figcaption></figure>
    </article>
    <form noValidate onSubmit={e => {
      e.preventDefault();
      try {
        const parsed = new URL(draft.trim());
        if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password) throw new Error();
        setInvalid(false); setUrl(parsed.href); setDraft(parsed.href);
      } catch {setInvalid(true);}
    }}>
      <label htmlFor="qr-url">학생들이 접속할 부스 주소</label>
      <div><input id="qr-url" type="url" autoComplete="off" value={draft} onChange={e => {setDraft(e.target.value);setInvalid(false);setFeedback('');}}/>
        <button className="secondary"><QrCode size={17}/>적용</button></div>
      {invalid ? <p role="alert" className="error">https://로 시작하는 전체 주소를 입력해 주세요.</p>
        : /^https?:\/\/(localhost|127\.|0\.0\.0\.0|\[::1\])|^null\//i.test(url) ?
          <p className="error">현재 주소는 이 기기 전용이에요. 학생들이 열 수 있는 배포 주소로 바꿔 주세요.</p> :
          !url.startsWith('https:') && <p className="error">모바일 카메라 촬영에는 HTTPS 주소가 필요해요.</p>}
    </form>
    <div className="poster-actions">
      <button disabled={!ready} className="secondary" onClick={async () =>
        setFeedback(await copyCurrentUrl(url) ? '부스 주소를 복사했어요.' : '위 주소를 길게 눌러 복사해 주세요.')}>
        <Copy size={17}/>주소 복사</button>
      <button disabled={!ready} className="secondary" onClick={() => window.print()}><Printer size={17}/>A4 인쇄</button>
      <button disabled={!ready} className="primary" onClick={() => setBig(true)}><Monitor/>전자칠판 전체화면 표시</button>
    </div>
    {!big && feedback && <p className="hint" role="status">{feedback}</p>}
  </Modal>;
}

import { useState } from 'react';
import { Copy, Globe2 } from 'lucide-react';
import { copyCurrentUrl, getInAppBrowserInfo, openInExternalBrowser } from '../utils/inAppBrowser';

export function InAppBanner({hasPhotos = false}: {hasPhotos?:boolean}) {
  const info = getInAppBrowserInfo();
  const [message, setMessage] = useState('');
  if (!info.isInApp) return null;
  return <aside className="in-app">
    <strong>{info.appName}에서 열었네요. 촬영과 저장은 Safari·Chrome에서 더 잘돼요.</strong>
    {hasPhotos && <p>다른 브라우저에는 사진이 옮겨지지 않아요. 먼저 이곳에서 저장해 주세요.</p>}
    <div>
      {info.canAutoOpenExternal && <button onClick={() => {
        try { openInExternalBrowser(); } catch { /* 외부 앱 호출이 차단되면 아래 복사 방법을 안내한다. */ }
        setMessage('열리지 않으면 주소를 복사해 Safari나 Chrome에 붙여 넣어 주세요.');
      }}><Globe2 size={16}/>사파리·크롬으로 바로 열기</button>}
      <button onClick={async () => setMessage(await copyCurrentUrl() ? '부스 주소를 복사했어요.' : '주소창에서 주소를 직접 복사해 주세요.')}>
        <Copy size={16}/>주소 복사
      </button>
    </div>
    {!info.canAutoOpenExternal && <p>우측 상단 ··· 메뉴에서 ‘다른 브라우저로 열기’를 눌러 주세요.</p>}
    {message && <p role="status">{message}</p>}
  </aside>;
}

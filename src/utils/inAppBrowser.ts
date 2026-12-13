// 카카오톡·네이버·인스타그램·밴드 등 인앱 브라우저 감지 및 외부 브라우저(Safari/Chrome) 바로 열기 유틸리티

export interface InAppBrowserInfo {
  isInApp: boolean;
  appName: '카카오톡' | '네이버' | '인스타그램' | '라인' | '밴드' | '페이스북' | '인앱 브라우저' | null;
  isIOS: boolean;
  isAndroid: boolean;
  canAutoOpenExternal: boolean;
}

export function getInAppBrowserInfo(): InAppBrowserInfo {
  if (typeof navigator === 'undefined') {
    return {
      isInApp: false,
      appName: null,
      isIOS: false,
      isAndroid: false,
      canAutoOpenExternal: false,
    };
  }

  const ua = navigator.userAgent || '';
  const isIOS =
    /iPad|iPhone|iPod/i.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isAndroid = /Android/i.test(ua);

  let appName: InAppBrowserInfo['appName'] = null;
  if (/KAKAOTALK|KAKAOSTORY/i.test(ua)) appName = '카카오톡';
  else if (/NAVER\(inapp|NAVER\//i.test(ua)) appName = '네이버';
  else if (/Instagram/i.test(ua)) appName = '인스타그램';
  else if (/Line\//i.test(ua)) appName = '라인';
  else if (/BAND\//i.test(ua)) appName = '밴드';
  else if (/FBAN|FBAV|FB_IAB/i.test(ua)) appName = '페이스북';
  else if (/DaumApps|everytimeApp|Whale\/.*inapp|; wv\)|TikTok|Snapchat/i.test(ua)) {
    appName = '인앱 브라우저';
  }

  const isInApp = appName !== null;
  // 카카오톡(iOS/Android 모두 kakaotalk://web/openExternal 지원) 및 안드로이드(intent:// Chrome 호출 지원)
  const canAutoOpenExternal =
    isInApp && (appName === '카카오톡' || appName === '라인' || isAndroid);

  return {
    isInApp,
    appName,
    isIOS,
    isAndroid,
    canAutoOpenExternal,
  };
}

/**
 * 카카오톡 또는 안드로이드 인앱 브라우저에서 사파리/크롬 외부 브라우저로 즉시 탈출을 시도한다.
 * 자동 전환 스킴이 호출되었으면 true, 수동 안내(우측 상단 ··· → 다른 브라우저로 열기)가 필요하면 false를 반환한다.
 */
export function openInExternalBrowser(targetUrl?: string): boolean {
  if (typeof window === 'undefined') return false;
  const url = targetUrl || window.location.href;
  const info = getInAppBrowserInfo();

  if (info.appName === '카카오톡') {
    window.location.href = `kakaotalk://web/openExternal?url=${encodeURIComponent(url)}`;
    return true;
  }

  if (info.appName === '라인') {
    const sep = url.includes('?') ? '&' : '?';
    window.location.href = `${url}${sep}openExternalBrowser=1`;
    return true;
  }

  if (info.isAndroid) {
    const withoutProtocol = url.replace(/^https?:\/\//i, '');
    const scheme = url.startsWith('https') ? 'https' : 'http';
    window.location.href = `intent://${withoutProtocol}#Intent;scheme=${scheme};package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(url)};end`;
    return true;
  }

  return false;
}

/** 클립보드 주소 복사 (구형 브라우저 textarea 폴백 포함) */
export async function copyCurrentUrl(targetUrl?: string): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  const url = targetUrl || window.location.href;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(url);
      return true;
    }
  } catch {
    /* 아래 폴백으로 진행 */
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = url;
    ta.setAttribute('readonly', 'true');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

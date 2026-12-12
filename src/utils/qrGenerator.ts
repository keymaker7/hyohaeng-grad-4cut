import QRCode from 'qrcode';

// 졸업식 당일 교실 TV·칠판·안내장용 고해상도 QR 코드 DataURL 생성 유틸리티
export async function generateBoothQrDataUrl(
  url: string,
  options?: { darkColor?: string; lightColor?: string; width?: number }
): Promise<string> {
  const targetUrl = url.trim() || window.location.href;
  return QRCode.toDataURL(targetUrl, {
    width: options?.width ?? 420,
    margin: 2,
    errorCorrectionLevel: 'H',
    color: {
      dark: options?.darkColor ?? '#13182b',
      light: options?.lightColor ?? '#ffffff',
    },
  });
}

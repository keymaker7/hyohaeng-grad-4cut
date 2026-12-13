import { Component, type ReactNode } from 'react';
import { Camera } from 'lucide-react';
import { clearPhotoImageCache } from '../engine/canvasComposer';

export class ErrorBoundary extends Component<{children: ReactNode}> {
  state = { failed: false };
  static getDerivedStateFromError() { return {failed:true}; }

  render() {
    if (!this.state.failed) return this.props.children;
    return <main className="booth recovery" role="alert">
      <Camera size={38}/>
      <h1>부스를 다시 열어 주세요</h1>
      <p>화면을 표시하는 중 문제가 생겼어요. 다시 시작하면 저장하지 않은 사진은 사라져요.</p>
      <button className="primary" onClick={() => {
        clearPhotoImageCache();
        this.setState({failed:false});
      }}>부스 다시 시작하기</button>
      <button className="text-btn" onClick={() => location.reload()}>페이지 새로고침</button>
    </main>;
  }
}

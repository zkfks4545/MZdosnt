import { useRef, useEffect } from 'react';
import { initGallery } from './galleryLogic';

function App() {
  const canvasRef = useRef(null);
  const startPanelRef = useRef(null);
  const enterButtonRef = useRef(null);
  const roomLabelRef = useRef(null);
  const artLabelRef = useRef(null);
  const appRef = useRef(null);

  useEffect(() => {
    // Only init if refs are ready
    if (!canvasRef.current || !appRef.current) return;

    const cleanup = initGallery({
      canvas: canvasRef.current,
      startPanel: startPanelRef.current,
      enterButton: enterButtonRef.current,
      roomLabel: roomLabelRef.current,
      artLabel: artLabelRef.current,
      appContainer: appRef.current,
    });
    
    return () => {
      if (cleanup) cleanup();
    };
  }, []);

  return (
    <main id="app" ref={appRef}>
      <canvas id="scene" ref={canvasRef}></canvas>

      <div className="hud top-left" aria-live="polite">
        <span id="roomLabel" ref={roomLabelRef}>Gallery A</span>
        <span id="artLabel" ref={artLabelRef}>가까운 작품 없음</span>
      </div>

      <div className="hud top-right">
        <span>WASD / 방향키 이동</span>
        <span>마우스로 시점 조작</span>
      </div>

      <div className="crosshair" aria-hidden="true"></div>

      <section id="startPanel" className="start-panel" ref={startPanelRef}>
        <div>
          <p className="kicker">Private View</p>
          <h1>First Person Gallery</h1>
          <p className="subtitle">클릭해서 명화 전시장에 입장하세요.</p>
          <button id="enterButton" type="button" ref={enterButtonRef}>입장하기</button>
        </div>
      </section>
    </main>
  );
}

export default App;

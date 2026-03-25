import { useRef } from 'react';
import { useGameEngine } from './useGameEngine';
import './App.css';

const CANVAS_W = 480;
const CANVAS_H = 640;

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { gameState } = useGameEngine(canvasRef);

  return (
    <div className="app">
      <div className="canvas-wrapper">
        <canvas
          ref={canvasRef}
          width={CANVAS_W}
          height={CANVAS_H}
          className="game-canvas"
          style={{ cursor: gameState === 'playing' ? 'none' : 'default' }}
        />
        {gameState === 'playing' && (
          <div className="mobile-hint">← タッチ操作対応 →</div>
        )}
      </div>
    </div>
  );
}

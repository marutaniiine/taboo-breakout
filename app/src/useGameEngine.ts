import { useRef, useCallback, useEffect, useState } from 'react';
import type { Block, Ball, Paddle, Particle, GameState } from './types';
import { LEVELS, BLOCK_COLORS } from './levels';

const CANVAS_W = 480;
const CANVAS_H = 640;
const PADDLE_W = 90;
const PADDLE_H = 14;
const BALL_R = 8;
const BLOCK_GAP = 4;
const BLOCK_TOP = 80;

function buildBlocks(levelIndex: number): Block[] {
  const cfg = LEVELS[levelIndex];
  const colW = (CANVAS_W - BLOCK_GAP * (cfg.cols + 1)) / cfg.cols;
  const rowH = 22;
  const blocks: Block[] = [];

  for (let r = 0; r < cfg.rows; r++) {
    for (let c = 0; c < cfg.cols; c++) {
      const isTaboo = r === cfg.tabooRow && c === cfg.tabooCol;
      const hp = isTaboo ? 99 : 1;
      blocks.push({
        x: BLOCK_GAP + c * (colW + BLOCK_GAP),
        y: BLOCK_TOP + r * (rowH + BLOCK_GAP),
        width: colW,
        height: rowH,
        alive: true,
        taboo: isTaboo,
        hp,
        maxHp: hp,
        color: isTaboo ? '#ffd700' : BLOCK_COLORS[r % BLOCK_COLORS.length],
      });
    }
  }
  return blocks;
}

function buildBall(speed: number): Ball {
  const angle = (-Math.PI / 2) + (Math.random() - 0.5) * 0.6;
  return {
    x: CANVAS_W / 2,
    y: CANVAS_H - 80,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    radius: BALL_R,
  };
}

export function useGameEngine(canvasRef: React.RefObject<HTMLCanvasElement | null>) {
  const [gameState, setGameState] = useState<GameState>('title');
  const [level, setLevel] = useState(0);
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [highScore, setHighScore] = useState(() => {
    try { return parseInt(localStorage.getItem('taboo-breakout-hs') || '0'); } catch { return 0; }
  });

  const stateRef = useRef<GameState>('title');
  const levelRef = useRef(0);
  const scoreRef = useRef(0);
  const livesRef = useRef(3);
  const blocksRef = useRef<Block[]>([]);
  const ballRef = useRef<Ball>(buildBall(LEVELS[0].ballSpeed));
  const paddleRef = useRef<Paddle>({
    x: CANVAS_W / 2 - PADDLE_W / 2,
    y: CANVAS_H - 40,
    width: PADDLE_W,
    height: PADDLE_H,
  });
  const particlesRef = useRef<Particle[]>([]);
  const animFrameRef = useRef<number>(0);
  const tabooFlashRef = useRef(0);
  const mouseXRef = useRef(CANVAS_W / 2);

  const setState = (s: GameState) => {
    stateRef.current = s;
    setGameState(s);
  };

  const spawnParticles = (x: number, y: number, color: string, count: number, big = false) => {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = big ? (2 + Math.random() * 5) : (1 + Math.random() * 3);
      particlesRef.current.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: big ? 60 : 30,
        maxLife: big ? 60 : 30,
        color,
        size: big ? (4 + Math.random() * 6) : (2 + Math.random() * 3),
      });
    }
  };

  const startLevel = useCallback((lvl: number) => {
    levelRef.current = lvl;
    setLevel(lvl);
    blocksRef.current = buildBlocks(lvl);
    ballRef.current = buildBall(LEVELS[lvl].ballSpeed);
    paddleRef.current = {
      x: CANVAS_W / 2 - PADDLE_W / 2,
      y: CANVAS_H - 40,
      width: PADDLE_W,
      height: PADDLE_H,
    };
    particlesRef.current = [];
    tabooFlashRef.current = 0;
    setState('playing');
  }, []);

  const startGame = useCallback(() => {
    scoreRef.current = 0;
    livesRef.current = 3;
    setScore(0);
    setLives(3);
    startLevel(0);
  }, [startLevel]);

  const handleMouseMove = useCallback((e: MouseEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = CANVAS_W / rect.width;
    mouseXRef.current = (e.clientX - rect.left) * scaleX;
  }, [canvasRef]);

  const handleTouchMove = useCallback((e: TouchEvent) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas || e.touches.length === 0) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = CANVAS_W / rect.width;
    mouseXRef.current = (e.touches[0].clientX - rect.left) * scaleX;
  }, [canvasRef]);

  const handleClick = useCallback(() => {
    const s = stateRef.current;
    if (s === 'title' || s === 'gameover' || s === 'cleared' || s === 'tabooBreak') {
      startGame();
    } else if (s === 'levelClear') {
      const next = levelRef.current + 1;
      if (next < LEVELS.length) {
        startLevel(next);
      } else {
        setState('cleared');
      }
    } else if (s === 'paused') {
      setState('playing');
    }
  }, [startGame, startLevel]);

  const handleTouchEnd = useCallback((e: TouchEvent) => {
    e.preventDefault();
    handleClick();
  }, [handleClick]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.addEventListener('mousemove', handleMouseMove);
    canvas.addEventListener('touchmove', handleTouchMove, { passive: false });
    canvas.addEventListener('touchend', handleTouchEnd, { passive: false });
    canvas.addEventListener('click', handleClick);
    return () => {
      canvas.removeEventListener('mousemove', handleMouseMove);
      canvas.removeEventListener('touchmove', handleTouchMove);
      canvas.removeEventListener('touchend', handleTouchEnd);
      canvas.removeEventListener('click', handleClick);
    };
  }, [canvasRef, handleMouseMove, handleTouchMove, handleTouchEnd, handleClick]);

  // Main game loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;

    const drawBackground = () => {
      ctx.fillStyle = '#0a0a1a';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      // subtle grid
      ctx.strokeStyle = 'rgba(255,255,255,0.03)';
      ctx.lineWidth = 1;
      for (let x = 0; x < CANVAS_W; x += 40) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, CANVAS_H); ctx.stroke();
      }
      for (let y = 0; y < CANVAS_H; y += 40) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(CANVAS_W, y); ctx.stroke();
      }
    };

    const drawBlock = (b: Block) => {
      if (!b.alive) return;
      if (b.taboo) {
        // Glowing golden block
        const t = Date.now() / 600;
        const glow = 0.4 + Math.sin(t) * 0.3;
        ctx.save();
        ctx.shadowColor = '#ffd700';
        ctx.shadowBlur = 16 + Math.sin(t) * 8;
        // gold gradient
        const grad = ctx.createLinearGradient(b.x, b.y, b.x, b.y + b.height);
        grad.addColorStop(0, '#fffbe0');
        grad.addColorStop(0.5, '#ffd700');
        grad.addColorStop(1, '#b8860b');
        ctx.fillStyle = grad;
        ctx.fillRect(b.x, b.y, b.width, b.height);
        // border
        ctx.strokeStyle = `rgba(255, 255, 200, ${0.6 + glow * 0.4})`;
        ctx.lineWidth = 2;
        ctx.strokeRect(b.x + 1, b.y + 1, b.width - 2, b.height - 2);
        // skull icon
        ctx.fillStyle = '#000';
        ctx.font = `bold ${b.height * 0.7}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('☠', b.x + b.width / 2, b.y + b.height / 2);
        ctx.restore();
      } else {
        ctx.save();
        ctx.shadowColor = b.color;
        ctx.shadowBlur = 6;
        const grad = ctx.createLinearGradient(b.x, b.y, b.x, b.y + b.height);
        grad.addColorStop(0, lighten(b.color, 40));
        grad.addColorStop(1, b.color);
        ctx.fillStyle = grad;
        ctx.fillRect(b.x, b.y, b.width, b.height);
        ctx.strokeStyle = 'rgba(255,255,255,0.2)';
        ctx.lineWidth = 1;
        ctx.strokeRect(b.x + 0.5, b.y + 0.5, b.width - 1, b.height - 1);
        ctx.restore();
      }
    };

    const drawPaddle = () => {
      const p = paddleRef.current;
      ctx.save();
      ctx.shadowColor = '#0fbcf9';
      ctx.shadowBlur = 12;
      const grad = ctx.createLinearGradient(p.x, p.y, p.x + p.width, p.y);
      grad.addColorStop(0, '#0fbcf9');
      grad.addColorStop(0.5, '#ffffff');
      grad.addColorStop(1, '#0fbcf9');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(p.x, p.y, p.width, p.height, 7);
      ctx.fill();
      ctx.restore();
    };

    const drawBall = () => {
      const b = ballRef.current;
      ctx.save();
      ctx.shadowColor = '#ffffff';
      ctx.shadowBlur = 14;
      const grad = ctx.createRadialGradient(b.x - 2, b.y - 2, 1, b.x, b.y, b.radius);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(1, '#a8d8ff');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const drawParticles = () => {
      particlesRef.current.forEach(p => {
        const alpha = p.life / p.maxLife;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 4;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
    };

    const drawHUD = () => {
      const lvl = levelRef.current;
      const cfg = LEVELS[lvl];
      // Level label
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.font = 'bold 13px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(cfg.label, 10, 20);
      // Score
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 16px monospace';
      ctx.fillText(`SCORE: ${scoreRef.current}`, CANVAS_W / 2, 20);
      // Lives
      ctx.textAlign = 'right';
      ctx.fillStyle = '#ff6b6b';
      ctx.fillText('❤'.repeat(livesRef.current), CANVAS_W - 10, 20);
      // Hint bar at top
      ctx.fillStyle = 'rgba(255,215,0,0.15)';
      ctx.fillRect(0, 28, CANVAS_W, 22);
      ctx.fillStyle = '#ffd700';
      ctx.font = '12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(cfg.hint, CANVAS_W / 2, 43);
    };

    const drawTitle = () => {
      drawBackground();
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      // Title
      ctx.shadowColor = '#ffd700';
      ctx.shadowBlur = 30;
      ctx.fillStyle = '#ffd700';
      ctx.font = 'bold 42px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('TABOO', CANVAS_W / 2, 200);
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = '#0fbcf9';
      ctx.font = 'bold 42px monospace';
      ctx.fillText('BREAKOUT', CANVAS_W / 2, 250);

      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(255,215,0,0.9)';
      ctx.font = '18px sans-serif';
      ctx.fillText('☠ 金色のブロックを壊したら即死 ☠', CANVAS_W / 2, 310);

      // Rule box
      ctx.fillStyle = 'rgba(255,215,0,0.08)';
      ctx.strokeStyle = 'rgba(255,215,0,0.3)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(50, 325, CANVAS_W - 100, 70, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.font = '13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('☆ 普通のブロックを全部壊せばクリア', CANVAS_W / 2, 345);
      ctx.fillText('☆ ボールが落ちると残機-1（3機制）', CANVAS_W / 2, 363);
      ctx.fillText('☆ マウス or タッチでパドルを動かせ', CANVAS_W / 2, 381);

      ctx.fillStyle = '#0fbcf9';
      ctx.font = 'bold 16px sans-serif';
      const pulse = 0.7 + Math.sin(Date.now() / 400) * 0.3;
      ctx.globalAlpha = pulse;
      ctx.fillText('タップ / クリックしてスタート', CANVAS_W / 2, 440);
      ctx.globalAlpha = 1;

      if (highScore > 0) {
        ctx.fillStyle = 'rgba(255,215,0,0.6)';
        ctx.font = '13px monospace';
        ctx.fillText(`BEST: ${highScore}`, CANVAS_W / 2, 470);
      }
      ctx.restore();
    };

    const drawTabooFlash = () => {
      const alpha = Math.min(1, tabooFlashRef.current / 20);
      ctx.save();
      ctx.globalAlpha = alpha * 0.8;
      ctx.fillStyle = '#ff0000';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      ctx.globalAlpha = 1;

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 36px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('⚠ TABOO BREAK! ⚠', CANVAS_W / 2, CANVAS_H / 2 - 30);
      ctx.font = '20px sans-serif';
      ctx.fillText('禁断ブロックを壊した！', CANVAS_W / 2, CANVAS_H / 2 + 10);
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.font = '15px sans-serif';
      ctx.fillText('クリックしてリトライ', CANVAS_W / 2, CANVAS_H / 2 + 50);
      ctx.restore();
    };

    const drawGameOver = () => {
      ctx.save();
      ctx.fillStyle = 'rgba(10,10,26,0.85)';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      ctx.fillStyle = '#ff6b6b';
      ctx.font = 'bold 40px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('GAME OVER', CANVAS_W / 2, CANVAS_H / 2 - 40);
      ctx.fillStyle = '#fff';
      ctx.font = '20px monospace';
      ctx.fillText(`SCORE: ${scoreRef.current}`, CANVAS_W / 2, CANVAS_H / 2 + 10);
      if (scoreRef.current >= highScore) {
        ctx.fillStyle = '#ffd700';
        ctx.font = '16px sans-serif';
        ctx.fillText('NEW HIGH SCORE!', CANVAS_W / 2, CANVAS_H / 2 + 40);
      }
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.font = '15px sans-serif';
      ctx.fillText('クリックしてリトライ', CANVAS_W / 2, CANVAS_H / 2 + 75);
      ctx.restore();
    };

    const drawLevelClear = () => {
      ctx.save();
      ctx.fillStyle = 'rgba(10,10,26,0.85)';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      ctx.shadowColor = '#0be881';
      ctx.shadowBlur = 20;
      ctx.fillStyle = '#0be881';
      ctx.font = 'bold 38px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('LEVEL CLEAR!', CANVAS_W / 2, CANVAS_H / 2 - 40);
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#fff';
      ctx.font = '20px monospace';
      ctx.fillText(`SCORE: ${scoreRef.current}`, CANVAS_W / 2, CANVAS_H / 2 + 10);
      const next = levelRef.current + 1;
      if (next < LEVELS.length) {
        ctx.fillStyle = '#0fbcf9';
        ctx.font = '15px sans-serif';
        const pulse = 0.7 + Math.sin(Date.now() / 400) * 0.3;
        ctx.globalAlpha = pulse;
        ctx.fillText(`クリックして ${LEVELS[next].label} へ`, CANVAS_W / 2, CANVAS_H / 2 + 55);
        ctx.globalAlpha = 1;
      }
      ctx.restore();
    };

    const drawCleared = () => {
      ctx.save();
      ctx.fillStyle = 'rgba(10,10,26,0.9)';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      const t = Date.now() / 800;
      ctx.shadowColor = '#ffd700';
      ctx.shadowBlur = 30 + Math.sin(t) * 10;
      ctx.fillStyle = '#ffd700';
      ctx.font = 'bold 40px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('ALL CLEAR!!', CANVAS_W / 2, CANVAS_H / 2 - 60);
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#fff';
      ctx.font = '22px monospace';
      ctx.fillText(`FINAL SCORE: ${scoreRef.current}`, CANVAS_W / 2, CANVAS_H / 2);
      ctx.fillStyle = '#0be881';
      ctx.font = '16px sans-serif';
      ctx.fillText('禁断ブロックを守り切った！', CANVAS_W / 2, CANVAS_H / 2 + 40);
      if (scoreRef.current >= highScore) {
        ctx.fillStyle = '#ffd700';
        ctx.font = 'bold 16px sans-serif';
        ctx.fillText('🏆 NEW HIGH SCORE!', CANVAS_W / 2, CANVAS_H / 2 + 70);
      }
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.font = '14px sans-serif';
      const pulse = 0.7 + Math.sin(Date.now() / 400) * 0.3;
      ctx.globalAlpha = pulse;
      ctx.fillText('クリックしてもう一度', CANVAS_W / 2, CANVAS_H / 2 + 105);
      ctx.globalAlpha = 1;
      ctx.restore();
    };

    let lastTime = 0;
    const loop = (ts: number) => {
      const dt = Math.min((ts - lastTime) / 16.67, 3);
      lastTime = ts;

      const s = stateRef.current;

      if (s === 'title') {
        drawTitle();
        animFrameRef.current = requestAnimationFrame(loop);
        return;
      }

      if (s === 'tabooBreak') {
        drawBackground();
        drawParticles();
        particlesRef.current.forEach(p => {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vy += 0.1 * dt;
          p.life -= dt;
        });
        particlesRef.current = particlesRef.current.filter(p => p.life > 0);
        if (tabooFlashRef.current > 0) tabooFlashRef.current -= dt;
        drawTabooFlash();
        animFrameRef.current = requestAnimationFrame(loop);
        return;
      }

      if (s === 'gameover') {
        drawBackground();
        drawParticles();
        particlesRef.current.forEach(p => {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vy += 0.1 * dt;
          p.life -= dt;
        });
        particlesRef.current = particlesRef.current.filter(p => p.life > 0);
        drawGameOver();
        animFrameRef.current = requestAnimationFrame(loop);
        return;
      }

      if (s === 'levelClear') {
        drawBackground();
        blocksRef.current.forEach(drawBlock);
        drawParticles();
        particlesRef.current.forEach(p => {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vy += 0.05 * dt;
          p.life -= dt;
        });
        particlesRef.current = particlesRef.current.filter(p => p.life > 0);
        drawLevelClear();
        animFrameRef.current = requestAnimationFrame(loop);
        return;
      }

      if (s === 'cleared') {
        drawBackground();
        drawParticles();
        particlesRef.current.forEach(p => {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.life -= dt;
        });
        particlesRef.current = particlesRef.current.filter(p => p.life > 0);
        drawCleared();
        animFrameRef.current = requestAnimationFrame(loop);
        return;
      }

      if (s !== 'playing') {
        animFrameRef.current = requestAnimationFrame(loop);
        return;
      }

      // --- UPDATE ---
      // Paddle
      const paddle = paddleRef.current;
      const targetX = mouseXRef.current - paddle.width / 2;
      const px = Math.max(0, Math.min(CANVAS_W - paddle.width, targetX));
      paddle.x += (px - paddle.x) * 0.25 * dt * 3;

      // Ball
      const ball = ballRef.current;
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;

      // Wall collisions
      if (ball.x - ball.radius < 0) {
        ball.x = ball.radius;
        ball.vx = Math.abs(ball.vx);
      }
      if (ball.x + ball.radius > CANVAS_W) {
        ball.x = CANVAS_W - ball.radius;
        ball.vx = -Math.abs(ball.vx);
      }
      if (ball.y - ball.radius < 0) {
        ball.y = ball.radius;
        ball.vy = Math.abs(ball.vy);
      }

      // Ball falls out
      if (ball.y + ball.radius > CANVAS_H) {
        livesRef.current -= 1;
        setLives(livesRef.current);
        spawnParticles(ball.x, CANVAS_H - 10, '#ff6b6b', 15);
        if (livesRef.current <= 0) {
          const newHS = Math.max(scoreRef.current, highScore);
          setHighScore(newHS);
          try { localStorage.setItem('taboo-breakout-hs', String(newHS)); } catch {}
          setState('gameover');
        } else {
          ballRef.current = buildBall(LEVELS[levelRef.current].ballSpeed);
        }
        animFrameRef.current = requestAnimationFrame(loop);
        return;
      }

      // Paddle collision
      if (
        ball.vy > 0 &&
        ball.y + ball.radius >= paddle.y &&
        ball.y + ball.radius <= paddle.y + paddle.height + 4 &&
        ball.x >= paddle.x - 4 &&
        ball.x <= paddle.x + paddle.width + 4
      ) {
        const hitPos = (ball.x - paddle.x) / paddle.width; // 0..1
        const angle = -Math.PI / 2 + (hitPos - 0.5) * 1.2;
        const speed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
        ball.vx = Math.cos(angle) * speed;
        ball.vy = Math.sin(angle) * speed;
        ball.y = paddle.y - ball.radius;
        spawnParticles(ball.x, ball.y, '#0fbcf9', 5);
      }

      // Block collisions
      let blocksBroken = 0;
      let tabooHit = false;
      for (const b of blocksRef.current) {
        if (!b.alive) continue;
        if (
          ball.x + ball.radius > b.x &&
          ball.x - ball.radius < b.x + b.width &&
          ball.y + ball.radius > b.y &&
          ball.y - ball.radius < b.y + b.height
        ) {
          // Determine collision side
          const overlapLeft = ball.x + ball.radius - b.x;
          const overlapRight = b.x + b.width - (ball.x - ball.radius);
          const overlapTop = ball.y + ball.radius - b.y;
          const overlapBottom = b.y + b.height - (ball.y - ball.radius);
          const minOverlap = Math.min(overlapLeft, overlapRight, overlapTop, overlapBottom);

          if (b.taboo) {
            // Bounce off but trigger TABOO event
            if (minOverlap === overlapLeft) { ball.vx = -Math.abs(ball.vx); ball.x = b.x - ball.radius; }
            else if (minOverlap === overlapRight) { ball.vx = Math.abs(ball.vx); ball.x = b.x + b.width + ball.radius; }
            else if (minOverlap === overlapTop) { ball.vy = -Math.abs(ball.vy); ball.y = b.y - ball.radius; }
            else { ball.vy = Math.abs(ball.vy); ball.y = b.y + b.height + ball.radius; }

            tabooHit = true;
            spawnParticles(b.x + b.width / 2, b.y + b.height / 2, '#ffd700', 30, true);
            spawnParticles(b.x + b.width / 2, b.y + b.height / 2, '#ff0000', 20, true);
            break;
          } else {
            b.alive = false;
            blocksBroken++;
            if (minOverlap === overlapLeft) { ball.vx = -Math.abs(ball.vx); ball.x = b.x - ball.radius; }
            else if (minOverlap === overlapRight) { ball.vx = Math.abs(ball.vx); ball.x = b.x + b.width + ball.radius; }
            else if (minOverlap === overlapTop) { ball.vy = -Math.abs(ball.vy); ball.y = b.y - ball.radius; }
            else { ball.vy = Math.abs(ball.vy); ball.y = b.y + b.height + ball.radius; }

            scoreRef.current += 10;
            setScore(scoreRef.current);
            spawnParticles(b.x + b.width / 2, b.y + b.height / 2, b.color, 10);
            break;
          }
        }
      }

      if (tabooHit) {
        tabooFlashRef.current = 60;
        setState('tabooBreak');
        const newHS = Math.max(scoreRef.current, highScore);
        setHighScore(newHS);
        try { localStorage.setItem('taboo-breakout-hs', String(newHS)); } catch {}
        animFrameRef.current = requestAnimationFrame(loop);
        return;
      }

      // Check level clear (all non-taboo blocks gone)
      const remaining = blocksRef.current.filter(b => b.alive && !b.taboo);
      if (remaining.length === 0) {
        scoreRef.current += 100 + levelRef.current * 50;
        setScore(scoreRef.current);
        spawnParticles(CANVAS_W / 2, CANVAS_H / 2, '#ffd700', 60, true);
        spawnParticles(CANVAS_W / 2, CANVAS_H / 2, '#0be881', 40, true);
        setState('levelClear');
        animFrameRef.current = requestAnimationFrame(loop);
        return;
      }

      // Update particles
      particlesRef.current.forEach(p => {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 0.1 * dt;
        p.life -= dt;
      });
      particlesRef.current = particlesRef.current.filter(p => p.life > 0);

      // --- DRAW ---
      drawBackground();
      blocksRef.current.forEach(drawBlock);
      drawPaddle();
      drawBall();
      drawParticles();
      drawHUD();

      animFrameRef.current = requestAnimationFrame(loop);
    };

    animFrameRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animFrameRef.current);
  }, [canvasRef]);

  return { gameState, level, score, lives, highScore, startGame };
}

function lighten(hex: string, amount: number): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgb(${Math.min(255, r + amount)},${Math.min(255, g + amount)},${Math.min(255, b + amount)})`;
}

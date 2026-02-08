import { useEffect, useRef } from "react";
import type { GameStateResponse } from "@shared/schema";

interface GameCanvasProps {
  gameState: GameStateResponse | null;
}

export function GameCanvas({ gameState }: GameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Animation Refs
  const animationFrameRef = useRef<number>();
  const bubblesRef = useRef<{ x: number; y: number; speed: number; size: number }[]>([]);
  const trailParticlesRef = useRef<{ x: number; y: number; size: number; alpha: number; speed: number }[]>([]);
  const startTimeRef = useRef<number>(0);
  
  // Game constants
  const SUB_COLOR = "#f1c40f";
  const EXPLOSION_COLOR = "#e74c3c";

  // Initialize bubbles
  useEffect(() => {
    if (!containerRef.current) return;
    const { width, height } = containerRef.current.getBoundingClientRect();
    
    bubblesRef.current = Array.from({ length: 50 }).map(() => ({
      x: Math.random() * width,
      y: Math.random() * height + height,
      speed: 0.5 + Math.random() * 1.5,
      size: 1 + Math.random() * 3
    }));
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !containerRef.current) return;

    const resizeCanvas = () => {
      if (containerRef.current && canvas) {
        const { width, height } = containerRef.current.getBoundingClientRect();
        const dpr = window.devicePixelRatio || 1;
        canvas.width = width * dpr;
        canvas.height = height * dpr;
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;
        
        const ctx = canvas.getContext("2d");
        if (ctx) ctx.scale(dpr, dpr);
      }
    };
    
    window.addEventListener("resize", resizeCanvas);
    resizeCanvas();

    return () => window.removeEventListener("resize", resizeCanvas);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    if (gameState?.status === "flying" && !startTimeRef.current) {
      startTimeRef.current = Date.now();
    }
    if (gameState?.status !== "flying") {
      startTimeRef.current = 0;
    }

    const render = () => {
      const dpr = window.devicePixelRatio || 1;
      const width = canvas.width / dpr;
      const height = canvas.height / dpr;
      
      ctx.clearRect(0, 0, width, height);

      const t = startTimeRef.current ? (Date.now() - startTimeRef.current) / 1000 : 0;
      const maxTime = 10; 
      const progressX = (t % maxTime) / maxTime; 
      
      const subX = 50 + (width - 100) * progressX;
      const subY = 50 + (height - 100) * progressX * 0.8;

      // 1. Draw Background Bubbles
      ctx.fillStyle = "rgba(100, 200, 255, 0.1)";
      bubblesRef.current.forEach(bubble => {
        bubble.y -= bubble.speed * (gameState?.status === "flying" ? 2 : 0.5);
        if (bubble.y < -10) bubble.y = height + 10;
        
        ctx.beginPath();
        ctx.arc(bubble.x, bubble.y, bubble.size, 0, Math.PI * 2);
        ctx.fill();
      });

      // 2. Trail logic
      if (gameState?.status === "flying") {
        if (Math.random() > 0.3) {
          trailParticlesRef.current.push({
            x: subX - 20,
            y: subY,
            size: 2 + Math.random() * 5,
            alpha: 0.6,
            speed: 0.5 + Math.random() * 1
          });
        }
      }

      trailParticlesRef.current = trailParticlesRef.current.filter(p => p.alpha > 0);
      trailParticlesRef.current.forEach(p => {
        p.y -= p.speed;
        p.x -= 1;
        p.alpha -= 0.01;
        
        ctx.save();
        ctx.beginPath();
        ctx.fillStyle = `rgba(173, 216, 230, ${p.alpha})`;
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.beginPath();
        ctx.fillStyle = `rgba(255, 255, 255, ${p.alpha * 0.8})`;
        ctx.arc(p.x - p.size * 0.3, p.y - p.size * 0.3, p.size * 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      if (!gameState) return;

      if (gameState.status === "waiting") {
        ctx.fillStyle = "#fff";
        ctx.font = "bold 24px Rajdhani";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(`PREPARING DIVE...`, width / 2, height / 2 - 20);
        
        if (gameState.timeLeft) {
          ctx.fillStyle = SUB_COLOR;
          ctx.font = "bold 48px Rajdhani";
          ctx.fillText(gameState.timeLeft.toFixed(1) + "s", width / 2, height / 2 + 30);
        }

        drawSubmarine(ctx, 50, 50, 0);
      }
      else if (gameState.status === "flying" || gameState.status === "crashed") {
        if (gameState.status === "crashed") {
          drawExplosion(ctx, subX, subY);
          ctx.fillStyle = EXPLOSION_COLOR;
          ctx.font = "bold 64px Rajdhani";
          ctx.textAlign = "center";
          ctx.fillText(`${gameState.multiplier.toFixed(2)}x`, width / 2, height / 2);
          ctx.fillStyle = "#fff";
          ctx.font = "bold 24px Rajdhani";
          ctx.fillText("CRASHED", width / 2, height / 2 + 40);
        } else {
          drawSubmarine(ctx, subX, subY, 0.4);
          
          ctx.fillStyle = "#fff";
          ctx.font = "bold 80px Rajdhani";
          ctx.textAlign = "center";
          ctx.fillText(`${gameState.multiplier.toFixed(2)}x`, width / 2, height / 2);
        }
      }

      animationFrameRef.current = requestAnimationFrame(render);
    };

    render();

    return () => {
      if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
    };
  }, [gameState]);

  const drawSubmarine = (ctx: CanvasRenderingContext2D, x: number, y: number, angle: number) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    
    ctx.shadowColor = "rgba(0, 0, 0, 0.5)";
    ctx.shadowBlur = 10;

    // Body (Grey upper half)
    ctx.fillStyle = "#7f8c8d";
    ctx.beginPath();
    ctx.ellipse(0, 0, 35, 12, 0, Math.PI, Math.PI * 2);
    ctx.fill();

    // Body (Red lower half)
    ctx.fillStyle = "#c0392b";
    ctx.beginPath();
    ctx.ellipse(0, 0, 35, 12, 0, 0, Math.PI);
    ctx.fill();

    // Tower
    ctx.fillStyle = "#7f8c8d";
    ctx.fillRect(-10, -22, 15, 12);
    
    // Periscope
    ctx.strokeStyle = "#2c3e50";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -22);
    ctx.lineTo(0, -30);
    ctx.lineTo(5, -30);
    ctx.stroke();

    // Propeller tail
    ctx.fillStyle = "#c0392b";
    ctx.beginPath();
    ctx.moveTo(-35, -5);
    ctx.lineTo(-45, -12);
    ctx.lineTo(-45, 12);
    ctx.lineTo(-35, 5);
    ctx.fill();

    ctx.restore();
  };

  const drawExplosion = (ctx: CanvasRenderingContext2D, x: number, y: number) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = EXPLOSION_COLOR;
    
    for (let i = 0; i < 8; i++) {
      ctx.rotate(Math.PI / 4);
      ctx.beginPath();
      ctx.moveTo(10, 0);
      ctx.lineTo(30, 0);
      ctx.lineWidth = 4;
      ctx.stroke();
    }
    
    ctx.beginPath();
    ctx.arc(0, 0, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  return (
    <div 
      ref={containerRef} 
      className={`relative w-full h-full min-h-[400px] overflow-hidden rounded-xl border border-white/10 bg-black/40 backdrop-blur-sm shadow-2xl ${gameState?.status === 'crashed' ? 'shake-screen' : ''}`}
    >
      <canvas ref={canvasRef} className="absolute inset-0 block" />
    </div>
  );
}

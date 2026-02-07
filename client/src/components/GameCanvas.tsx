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
  const startTimeRef = useRef<number>(0);
  
  // Game constants
  const SUB_COLOR = "#f1c40f";
  const TRAIL_COLOR = "rgba(241, 196, 15, 0.3)";
  const GRID_COLOR = "rgba(255, 255, 255, 0.05)";
  const EXPLOSION_COLOR = "#e74c3c";

  // Initialize bubbles
  useEffect(() => {
    if (!containerRef.current) return;
    const { width, height } = containerRef.current.getBoundingClientRect();
    
    bubblesRef.current = Array.from({ length: 50 }).map(() => ({
      x: Math.random() * width,
      y: Math.random() * height + height, // Start below
      speed: 0.5 + Math.random() * 1.5,
      size: 1 + Math.random() * 3
    }));
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !containerRef.current) return;

    // Resize handler
    const resizeCanvas = () => {
      if (containerRef.current && canvas) {
        const { width, height } = containerRef.current.getBoundingClientRect();
        // Handle high DPI displays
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

    // Reset start time on new game
    if (gameState?.status === "flying" && !startTimeRef.current) {
      startTimeRef.current = Date.now();
    }
    if (gameState?.status !== "flying") {
      startTimeRef.current = 0;
    }

    const render = () => {
      const width = canvas.width / (window.devicePixelRatio || 1);
      const height = canvas.height / (window.devicePixelRatio || 1);
      
      // Clear
      ctx.clearRect(0, 0, width, height);

      // 1. Draw Background Bubbles
      ctx.fillStyle = "rgba(100, 200, 255, 0.1)";
      bubblesRef.current.forEach(bubble => {
        bubble.y -= bubble.speed * (gameState?.status === "flying" ? 2 : 0.5); // Move faster when flying
        if (bubble.y < -10) bubble.y = height + 10; // Reset
        
        ctx.beginPath();
        ctx.arc(bubble.x, bubble.y, bubble.size, 0, Math.PI * 2);
        ctx.fill();
      });

      // 2. Draw Grid (Parallax effect optional)
      ctx.strokeStyle = GRID_COLOR;
      ctx.lineWidth = 1;
      
      // Vertical lines
      for (let x = 0; x <= width; x += 50) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
      
      // Horizontal lines
      for (let y = 0; y <= height; y += 50) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }

      // 3. Draw Game State
      if (!gameState) return;

      if (gameState.status === "waiting") {
        // Draw centered countdown or waiting text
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

        // Draw static sub at start position
        drawSubmarine(ctx, 50, 50, 0);
      }
      else if (gameState.status === "flying" || gameState.status === "crashed") {
        // Calculate position based on multiplier/time
        // Logarithmic scale usually: x = time, y = multiplier curve
        // Simple visualization: move down-right
        
        // Progress 0 to 1 based on multiplier growth (visual only)
        // Let's make it look like it's diving deeper
        const t = (Date.now() - (new Date(gameState.startTime || Date.now()).getTime())) / 1000;
        
        // Curve: X linear, Y exponential-ish
        // We clamp it to canvas bounds for the visual "viewport"
        const maxTime = 10; // Seconds to cross screen width approximately
        const progressX = (t % maxTime) / maxTime; 
        
        let x = 50 + (width - 100) * progressX;
        let y = 50 + (height - 100) * progressX * 0.8; // Move down-right

        // If crashed, stop at last position (simplification: we just freeze rendering at crash state ideally)
        if (gameState.status === "crashed") {
           // Shake effect applied via CSS on container, so we just draw static here
        }

        // Draw Curve/Trail
        ctx.beginPath();
        ctx.strokeStyle = TRAIL_COLOR;
        ctx.lineWidth = 3;
        ctx.setLineDash([5, 5]);
        ctx.moveTo(50, 50);
        // Quadratic curve to current pos
        ctx.quadraticCurveTo(x * 0.5, y, x, y);
        ctx.stroke();
        ctx.setLineDash([]);

        // Draw Submarine
        if (gameState.status === "crashed") {
          drawExplosion(ctx, x, y);
          // Text
          ctx.fillStyle = EXPLOSION_COLOR;
          ctx.font = "bold 64px Rajdhani";
          ctx.textAlign = "center";
          ctx.fillText(`${gameState.multiplier.toFixed(2)}x`, width / 2, height / 2);
          ctx.fillStyle = "#fff";
          ctx.font = "bold 24px Rajdhani";
          ctx.fillText("CRASHED", width / 2, height / 2 + 40);
        } else {
          drawSubmarine(ctx, x, y, 0.4); // Angle downwards
          
          // Current Multiplier (Big in center)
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

  // Helper to draw a cute vector submarine
  const drawSubmarine = (ctx: CanvasRenderingContext2D, x: number, y: number, angle: number) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    
    // Glow
    ctx.shadowColor = SUB_COLOR;
    ctx.shadowBlur = 20;

    // Body
    ctx.fillStyle = SUB_COLOR;
    ctx.beginPath();
    ctx.ellipse(0, 0, 30, 15, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cockpit
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(10, -5, 8, 0, Math.PI * 2);
    ctx.fill();

    // Propeller
    ctx.fillStyle = "#e67e22";
    ctx.fillRect(-35, -10, 5, 20);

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

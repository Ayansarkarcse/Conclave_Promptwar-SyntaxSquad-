import { useEffect, useRef } from 'react';

/** Aurora blobs + grid + noise + a lightweight particle field. */
export default function Background({ intensity = 1 }: { intensity?: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const ctx = el.getContext('2d');
    if (!ctx) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let w = 0;
    let h = 0;
    let raf = 0;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const colors = ['139,92,246', '34,211,238', '244,63,94', '255,255,255'];
    type P = { x: number; y: number; vx: number; vy: number; r: number; c: string; a: number };
    let ps: P[] = [];
    const resize = () => {
      w = el.clientWidth;
      h = el.clientHeight;
      el.width = w * dpr;
      el.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.round(Math.min(90, (w * h) / 18000));
      ps = Array.from({ length: count }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.18,
        vy: -Math.random() * 0.25 - 0.05,
        r: Math.random() * 1.6 + 0.3,
        c: colors[Math.floor(Math.random() * colors.length)],
        a: Math.random() * 0.6 + 0.15
      }));
    };
    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      for (const p of ps) {
        p.x += p.vx;
        p.y += p.vy;
        if (p.y < -10) {
          p.y = h + 10;
          p.x = Math.random() * w;
        }
        if (p.x < -10) p.x = w + 10;
        if (p.x > w + 10) p.x = -10;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${p.c},${p.a})`;
        ctx.shadowBlur = 8;
        ctx.shadowColor = `rgba(${p.c},0.8)`;
        ctx.fill();
      }
      // faint constellation lines
      ctx.shadowBlur = 0;
      for (let i = 0; i < ps.length; i++) {
        for (let j = i + 1; j < ps.length; j++) {
          const dx = ps[i].x - ps[j].x;
          const dy = ps[i].y - ps[j].y;
          const d = dx * dx + dy * dy;
          if (d < 9000) {
            ctx.strokeStyle = `rgba(167,139,250,${0.06 * (1 - d / 9000)})`;
            ctx.lineWidth = 0.6;
            ctx.beginPath();
            ctx.moveTo(ps[i].x, ps[i].y);
            ctx.lineTo(ps[j].x, ps[j].y);
            ctx.stroke();
          }
        }
      }
      if (!reduce) raf = requestAnimationFrame(draw);
    };
    resize();
    draw();
    window.addEventListener('resize', resize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-void">
      <div className="aurora" style={{ width: 620, height: 620, left: '-8%', top: '-12%', background: 'radial-gradient(circle, #7c3aed 0%, transparent 65%)', opacity: 0.5 * intensity, animation: 'drift1 22s ease-in-out infinite alternate' }} />
      <div className="aurora" style={{ width: 560, height: 560, right: '-10%', top: '8%', background: 'radial-gradient(circle, #0891b2 0%, transparent 65%)', opacity: 0.42 * intensity, animation: 'drift2 26s ease-in-out infinite alternate' }} />
      <div className="aurora" style={{ width: 640, height: 640, left: '30%', bottom: '-30%', background: 'radial-gradient(circle, #be123c 0%, transparent 65%)', opacity: 0.32 * intensity, animation: 'drift3 30s ease-in-out infinite alternate' }} />
      <div className="grid-bg absolute inset-0" />
      <canvas ref={canvas} className="absolute inset-0 h-full w-full" />
      <div className="noise absolute inset-0" />
      <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse at 50% 120%, transparent 40%, rgba(6,6,11,0.9) 100%)' }} />
      <style>{`
        @keyframes drift1 { to { transform: translate(18vw, 12vh) scale(1.15); } }
        @keyframes drift2 { to { transform: translate(-16vw, 18vh) scale(0.9); } }
        @keyframes drift3 { to { transform: translate(-12vw, -14vh) scale(1.1); } }
        @media (prefers-reduced-motion: reduce) { .aurora { animation: none !important; } }
      `}</style>
    </div>
  );
}

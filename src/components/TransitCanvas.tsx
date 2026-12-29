import { useEffect, useRef } from 'react';
import type { CityData } from '../types/transit';

interface TransitCanvasProps {
  city: CityData;
}

interface PositionedNode {
  id: string;
  label: string;
  px: number;
  py: number;
  glow: number;
  color: string;
}

interface Pulse {
  a: string;
  b: string;
  t: number;
  speed: number;
  color: string;
}

/* =====================================================================
   BACKGROUND CANVAS CONFIG — Yahan se speed / glow / pulses badlein!
   PULSE_COUNT  : Ek time me kitne colored pulses chalenge (4 se 12 best)
   SPEED_MIN    : Pulse ki minimum speed (chhota = slow, bada = tez)
   SPEED_RANGE  : Random extra speed variance
   TAIL_LENGTH  : Moving pulse line ki tail kitni lambi hogi (0.15 - 0.45)
   GLOW_DECAY   : Hub pe pahunchne ke baad glow kitni jaldi fade ho (0.90 - 0.96)
   LINE_OPACITY : Peeche ke halka network lines ki transparency
   ===================================================================== */
const MAP_W = 1280;
const MAP_H = 800;
const PULSE_COUNT = 8;
const SPEED_MIN = 0.0042;
const SPEED_RANGE = 0.0032;
const TAIL_LENGTH = 0.28;
const GLOW_DECAY = 0.935;
const LINE_COLOR = 'rgba(148, 163, 184, 0.24)';
const PALETTE = ['#2563eb', '#06b6d4', '#8b5cf6', '#ec4899', '#f97316', '#10b981', '#0ea5e9'];

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

export function TransitCanvas({ city }: TransitCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let w = 0;
    let h = 0;
    let rafId = 0;
    let lastTime = performance.now();
    let isPaused = document.hidden;
    let nodes: PositionedNode[] = [];
    const nodeMap = new Map<string, PositionedNode>();
    const adjacency = new Map<string, Array<[string, string]>>();
    let pulses: Pulse[] = [];

    const edges = city.edges;

    // Precompute O(1) adjacency lists once per city change
    for (const edge of edges) {
      const [a, b] = edge;
      const listA = adjacency.get(a);
      if (listA) listA.push(edge);
      else adjacency.set(a, [edge]);

      const listB = adjacency.get(b);
      if (listB) listB.push(edge);
      else adjacency.set(b, [edge]);
    }

    const rebuild = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth || 360;
      h = window.innerHeight || 640;

      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Full-bleed cover projection centered on viewport
      const scale = Math.max(w / MAP_W, h / MAP_H);
      const ox = (w - MAP_W * scale) / 2;
      const oy = (h - MAP_H * scale) / 2;

      nodeMap.clear();
      nodes = city.hubs.map((n) => {
        const node: PositionedNode = {
          id: n.id,
          label: n.label,
          px: ox + n.x * MAP_W * scale,
          py: oy + n.y * MAP_H * scale,
          glow: 0,
          color: '#94a3b8',
        };
        nodeMap.set(node.id, node);
        return node;
      });

      pulses = Array.from({ length: Math.min(PULSE_COUNT, edges.length) }, (_, i) => {
        const e = edges[i % edges.length];
        return {
          a: e[0],
          b: e[1],
          t: Math.random(),
          speed: SPEED_MIN + Math.random() * SPEED_RANGE,
          color: PALETTE[i % PALETTE.length],
        };
      });
    };

    const draw = (now: number) => {
      // Delta-time normalization so 60Hz, 90Hz & 120Hz screens run at identical smooth speed
      const dt = Math.min(Math.max((now - lastTime) / 16.667, 0.25), 2.5);
      lastTime = now;

      if (w > 0 && h > 0 && edges.length > 0) {
        ctx.clearRect(0, 0, w, h);

        // Faint network lines
        ctx.strokeStyle = LINE_COLOR;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        for (let i = 0; i < edges.length; i++) {
          const [aId, bId] = edges[i];
          const a = nodeMap.get(aId);
          const b = nodeMap.get(bId);
          if (!a || !b) continue;
          ctx.moveTo(a.px, a.py);
          ctx.lineTo(b.px, b.py);
        }
        ctx.stroke();

        // Smooth ambient transit pulses
        if (!prefersReducedMotion) {
          ctx.lineCap = 'round';
          ctx.lineWidth = 2.4;
          for (let i = 0; i < pulses.length; i++) {
            const p = pulses[i];
            p.t += p.speed * dt;
            const a = nodeMap.get(p.a);
            const b = nodeMap.get(p.b);
            if (!a || !b) continue;

            const et = easeInOut(Math.min(p.t, 1));
            const x = lerp(a.px, b.px, et);
            const y = lerp(a.py, b.py, et);
            const tailT = Math.max(0, p.t - TAIL_LENGTH);
            const tailEt = easeInOut(tailT);
            const tx = lerp(a.px, b.px, tailEt);
            const ty = lerp(a.py, b.py, tailEt);

            ctx.beginPath();
            ctx.strokeStyle = p.color;
            ctx.globalAlpha = 0.55;
            ctx.moveTo(tx, ty);
            ctx.lineTo(x, y);
            ctx.stroke();

            if (p.t >= 1) {
              b.glow = 0.85;
              b.color = p.color;
              const nextEdges = adjacency.get(p.b);
              const chosen =
                nextEdges && nextEdges.length > 0
                  ? nextEdges[Math.floor(Math.random() * nextEdges.length)]
                  : edges[0];
              p.a = p.b;
              p.b = chosen[0] === p.b ? chosen[1] : chosen[0];
              p.t = 0;
              p.color = PALETTE[Math.floor(Math.random() * PALETTE.length)];
            }
          }
          ctx.globalAlpha = 1;
        }

        // Hub dots, arrival glow bursts, and subtle labels
        ctx.font = '600 10px system-ui, sans-serif';
        ctx.textAlign = 'left';
        const decay = Math.pow(GLOW_DECAY, dt);
        for (let i = 0; i < nodes.length; i++) {
          const n = nodes[i];
          if (n.glow > 0.02) {
            ctx.beginPath();
            ctx.fillStyle = n.color;
            ctx.globalAlpha = n.glow * 0.35;
            ctx.arc(n.px, n.py, 5.5 + n.glow * 3, 0, Math.PI * 2);
            ctx.fill();

            ctx.beginPath();
            ctx.globalAlpha = Math.min(0.95, 0.35 + n.glow * 0.6);
            ctx.arc(n.px, n.py, 2.3, 0, Math.PI * 2);
            ctx.fill();
            n.glow *= decay;
          } else {
            ctx.beginPath();
            ctx.fillStyle = 'rgba(100, 116, 139, 0.45)';
            ctx.globalAlpha = 1;
            ctx.arc(n.px, n.py, 2, 0, Math.PI * 2);
            ctx.fill();
          }

          ctx.globalAlpha = 1;
          ctx.fillStyle = 'rgba(71, 85, 105, 0.48)';
          ctx.fillText(n.label, n.px + 5, n.py + 3);
        }
      }

      if (!prefersReducedMotion && !isPaused) {
        rafId = window.requestAnimationFrame(draw);
      }
    };

    const onVisibilityChange = () => {
      isPaused = document.hidden;
      if (!isPaused && !prefersReducedMotion) {
        lastTime = performance.now();
        if (rafId) window.cancelAnimationFrame(rafId);
        rafId = window.requestAnimationFrame(draw);
      } else if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    rebuild();
    draw(performance.now());

    const onResize = () => {
      rebuild();
      if (prefersReducedMotion || isPaused) draw(performance.now());
    };
    window.addEventListener('resize', onResize);
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [city]);

  return (
    <canvas
      id="mapBg"
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 w-full h-full z-0 pointer-events-none opacity-[0.78]"
    />
  );
}

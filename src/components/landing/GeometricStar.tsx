/** Concentric eight-point star rosette, drawn as line work. */
export function GeometricStar({ className }: { className?: string }) {
  const star = (r: number, inner: number) => {
    const pts: string[] = [];
    for (let i = 0; i < 16; i++) {
      const a = (Math.PI / 8) * i - Math.PI / 2;
      const rr = i % 2 === 0 ? r : inner;
      pts.push(`${(500 + rr * Math.cos(a)).toFixed(1)},${(500 + rr * Math.sin(a)).toFixed(1)}`);
    }
    return pts.join(" ");
  };
  const square = (r: number, rot: number) => {
    const pts: string[] = [];
    for (let i = 0; i < 4; i++) {
      const a = (Math.PI / 2) * i + rot;
      pts.push(`${(500 + r * Math.cos(a)).toFixed(1)},${(500 + r * Math.sin(a)).toFixed(1)}`);
    }
    return pts.join(" ");
  };
  return (
    <svg viewBox="0 0 1000 1000" className={className} fill="none" aria-hidden>
      <g stroke="currentColor" strokeWidth="1">
        <circle cx="500" cy="500" r="480" opacity=".25" />
        <circle cx="500" cy="500" r="440" opacity=".15" strokeDasharray="2 10" />
        <polygon className="draw-path" pathLength={1} points={square(420, 0)} opacity=".5" />
        <polygon className="draw-path" pathLength={1} points={square(420, Math.PI / 4)} opacity=".5" />
        <polygon className="draw-path" pathLength={1} points={star(400, 250)} opacity=".7" />
        <polygon className="draw-path" pathLength={1} points={star(300, 190)} opacity=".45" />
        <polygon points={square(220, 0)} opacity=".35" />
        <polygon points={square(220, Math.PI / 4)} opacity=".35" />
        <polygon points={star(200, 120)} opacity=".6" />
        <circle cx="500" cy="500" r="90" opacity=".4" />
        <circle cx="500" cy="500" r="40" opacity=".6" />
        {Array.from({ length: 16 }).map((_, i) => {
          const a = (Math.PI / 8) * i;
          return <line key={i} x1={500 + 90 * Math.cos(a)} y1={500 + 90 * Math.sin(a)} x2={500 + 480 * Math.cos(a)} y2={500 + 480 * Math.sin(a)} opacity=".08" />;
        })}
      </g>
    </svg>
  );
}

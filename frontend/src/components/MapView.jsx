import React, { useState } from 'react';

const NODES = {
  'Warehouse-A': { x: 15, y: 50, type: 'warehouse', color: '#2563eb' },
  'Warehouse-B': { x: 15, y: 75, type: 'warehouse', color: '#2563eb' },
  'Hub-North':   { x: 35, y: 25, type: 'hub', color: '#7c3aed' },
  'Hub-South':   { x: 35, y: 75, type: 'hub', color: '#7c3aed' },
  'Hub-East':    { x: 60, y: 50, type: 'hub', color: '#7c3aed' },
  'Hub-West':    { x: 35, y: 50, type: 'hub', color: '#7c3aed' },
  'Zone-A': { x: 50, y: 15, type: 'zone', color: '#059669' },
  'Zone-B': { x: 55, y: 30, type: 'zone', color: '#059669' },
  'Zone-C': { x: 50, y: 70, type: 'zone', color: '#059669' },
  'Zone-D': { x: 55, y: 85, type: 'zone', color: '#059669' },
  'Zone-E': { x: 75, y: 45, type: 'zone', color: '#059669' },
  'Zone-F': { x: 78, y: 60, type: 'zone', color: '#059669' },
  'Zone-G': { x: 40, y: 38, type: 'zone', color: '#059669' },
  'Zone-H': { x: 42, y: 62, type: 'zone', color: '#059669' },
  'Delivery-1':  { x: 62, y: 10, type: 'delivery', color: '#dc2626' },
  'Delivery-3':  { x: 68, y: 28, type: 'delivery', color: '#dc2626' },
  'Delivery-5':  { x: 63, y: 72, type: 'delivery', color: '#dc2626' },
  'Delivery-7':  { x: 88, y: 42, type: 'delivery', color: '#16a34a' },
  'Delivery-9':  { x: 48, y: 32, type: 'delivery', color: '#dc2626' },
};

const EDGES = [
  ['Warehouse-A', 'Hub-North'], ['Warehouse-A', 'Hub-West'],
  ['Warehouse-B', 'Hub-South'], ['Warehouse-B', 'Hub-East'],
  ['Hub-North', 'Zone-A'], ['Hub-North', 'Zone-B'], ['Hub-North', 'Hub-East'],
  ['Hub-South', 'Zone-C'], ['Hub-South', 'Zone-D'],
  ['Hub-East', 'Zone-E'], ['Hub-East', 'Zone-F'],
  ['Hub-West', 'Zone-G'], ['Hub-West', 'Zone-H'],
  ['Zone-A', 'Delivery-1'], ['Zone-B', 'Delivery-3'],
  ['Zone-C', 'Delivery-5'], ['Zone-E', 'Delivery-7'], ['Zone-G', 'Delivery-9'],
];

export default function MapView({ routes = [], blockedEdges = [] }) {
  const [tooltip, setTooltip] = useState(null);

  const isBlocked = (a, b) => blockedEdges.includes(`${a}-${b}`) || blockedEdges.includes(`${b}-${a}`);
  const isOnRoute = (a, b) => {
    for (const r of routes) {
      if (!r.path) continue;
      for (let i = 0; i < r.path.length - 1; i++) {
        if ((r.path[i] === a && r.path[i+1] === b) || (r.path[i] === b && r.path[i+1] === a)) return true;
      }
    }
    return false;
  };

  return (
    <div className="map-container rounded-2xl w-full h-full relative" style={{ minHeight: 320 }}>
      <svg viewBox="0 0 100 100" className="w-full h-full" style={{ minHeight: 300 }}>
        {/* Grid */}
        {[20,40,60,80].map(v => (
          <React.Fragment key={v}>
            <line x1={v} y1={0} x2={v} y2={100} stroke="#93c5fd" strokeWidth="0.2" strokeDasharray="1,2" opacity="0.3"/>
            <line x1={0} y1={v} x2={100} y2={v} stroke="#93c5fd" strokeWidth="0.2" strokeDasharray="1,2" opacity="0.3"/>
          </React.Fragment>
        ))}

        {/* Edges */}
        {EDGES.map(([a, b], i) => {
          const na = NODES[a], nb = NODES[b];
          const blocked = isBlocked(a, b);
          const onRoute = isOnRoute(a, b);
          return (
            <line key={i}
              x1={na.x} y1={na.y} x2={nb.x} y2={nb.y}
              stroke={blocked ? '#ef4444' : onRoute ? '#2563eb' : '#94a3b8'}
              strokeWidth={blocked ? 0.8 : onRoute ? 1.2 : 0.4}
              strokeDasharray={blocked ? '2,1' : onRoute ? '0' : '0'}
              opacity={blocked ? 0.9 : onRoute ? 1 : 0.5}
              className={onRoute ? 'route-animated' : ''}
            />
          );
        })}

        {/* Nodes */}
        {Object.entries(NODES).map(([name, n]) => (
          <g key={name} style={{ cursor: 'pointer' }}
            onMouseEnter={() => setTooltip({ name, ...n })}
            onMouseLeave={() => setTooltip(null)}>
            <circle cx={n.x} cy={n.y}
              r={n.type === 'warehouse' ? 2.5 : n.type === 'hub' ? 2 : n.type === 'delivery' ? 1.8 : 1.5}
              fill={n.color} opacity={0.9}
            />
            {n.type === 'warehouse' && (
              <circle cx={n.x} cy={n.y} r={3.5} fill="none" stroke={n.color} strokeWidth="0.4" opacity="0.4"/>
            )}
            {n.type !== 'delivery' && (
              <text x={n.x + 3} y={n.y + 1} fontSize="2" fill="#64748b" className="dark:fill-slate-400">{name.replace('-', '\n')}</text>
            )}
          </g>
        ))}
      </svg>

      {/* Legend */}
      <div className="absolute bottom-3 left-3 flex flex-col gap-1 bg-white/80 dark:bg-slate-800/80 backdrop-blur rounded-xl p-2 text-xs">
        {[['#2563eb','Warehouse'],['#7c3aed','Hub'],['#059669','Zone'],['#dc2626','Delivery']].map(([c,l]) => (
          <div key={l} className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: c }}></span>
            <span className="text-slate-600 dark:text-slate-300">{l}</span>
          </div>
        ))}
      </div>

      {/* Tooltip */}
      {tooltip && (
        <div className="absolute top-3 right-3 bg-white dark:bg-slate-800 rounded-xl p-3 shadow-lg border border-slate-200 dark:border-slate-700 text-xs">
          <p className="font-bold text-slate-900 dark:text-white">{tooltip.name}</p>
          <p className="text-slate-500 capitalize">{tooltip.type}</p>
        </div>
      )}
    </div>
  );
}

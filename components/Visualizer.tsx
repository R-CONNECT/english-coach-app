import React from 'react';

interface VisualizerProps {
  isActive: boolean;
  role: 'user' | 'model' | 'idle';
}

const Visualizer: React.FC<VisualizerProps> = ({ isActive, role }) => {
  return (
    <div className="flex items-center justify-center gap-1.5 h-12">
      {isActive ? (
        <>
           {[...Array(5)].map((_, i) => (
             <div
               key={i}
               className={`w-2 rounded-full animate-pulse ${
                 role === 'user' ? 'bg-indigo-500' : 'bg-emerald-500'
               }`}
               style={{
                 height: `${Math.max(20, Math.random() * 100)}%`,
                 animationDuration: `${0.4 + Math.random() * 0.4}s`
               }}
             />
           ))}
        </>
      ) : (
        <div className="flex gap-2">
            <div className="w-3 h-3 rounded-full bg-slate-300"></div>
            <div className="w-3 h-3 rounded-full bg-slate-300"></div>
            <div className="w-3 h-3 rounded-full bg-slate-300"></div>
        </div>
      )}
    </div>
  );
};

export default Visualizer;
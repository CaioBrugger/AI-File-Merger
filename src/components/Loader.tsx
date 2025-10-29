import React, { useState, useEffect, useRef } from 'react';

interface LoaderProps {
  current: number;
  total: number;
  isPaused?: boolean;
}

export const Loader: React.FC<LoaderProps> = ({ current, total, isPaused = false }) => {
  // visualProgress is the percentage width of the bar that the user sees.
  const [visualProgress, setVisualProgress] = useState(0);
  const animationFrameId = useRef<number | null>(null);

  useEffect(() => {
    // Rerun this effect when the current chunk, total chunks, or paused state changes.
    if (total === 0) return;

    // The progress based on COMPLETED chunks. This is our floor.
    const baseProgress = ((current - 1) / total) * 100;
    // The progress when the CURRENT chunk is finished. This is our ceiling.
    const targetProgress = (current / total) * 100;

    // When a new chunk starts, snap the visual progress to the base of the new chunk
    // if it's lagging behind (e.g., on initial load for the chunk).
    if (visualProgress < baseProgress) {
        setVisualProgress(baseProgress);
    }

    if (isPaused) {
      // If paused, cancel any running animation and just stay at the current visual progress.
      if (animationFrameId.current) {
        cancelAnimationFrame(animationFrameId.current);
      }
      return;
    }

    // --- Animation Logic ---
    const DURATION = 15000; // Animate each chunk over an estimated 15 seconds.
    let startTime: number | null = null;
    
    // The starting point for the animation is where the bar currently is.
    const animationStartProgress = Math.max(visualProgress, baseProgress);

    const animate = (timestamp: number) => {
      if (!startTime) startTime = timestamp;
      const elapsedTime = timestamp - startTime;

      // Calculate how much of the DURATION has passed. Capped at 1.
      const timeFraction = Math.min(elapsedTime / DURATION, 1);
      
      // Calculate how much of the chunk's progress bar width we should fill.
      const chunkProgressRange = targetProgress - animationStartProgress;
      
      // We don't want to animate all the way to the end, to leave a "snap" effect for when the chunk completes.
      // So we'll animate up to 95% of the remaining distance for this chunk.
      const animatedProgress = timeFraction * chunkProgressRange * 0.95;

      setVisualProgress(animationStartProgress + animatedProgress);

      if (elapsedTime < DURATION) {
        animationFrameId.current = requestAnimationFrame(animate);
      }
    };

    // Start the animation.
    animationFrameId.current = requestAnimationFrame(animate);

    // Cleanup: cancel the animation frame when the component unmounts or dependencies change.
    return () => {
      if (animationFrameId.current) {
        cancelAnimationFrame(animationFrameId.current);
      }
    };
  }, [current, total, isPaused, visualProgress]);

  const getStatusText = () => {
    if (isPaused) return 'Translation paused...';
    if (total > 0 && current > 0) return `Translating chunk ${current} of ${total}`;
    return 'Preparing translation...';
  };

  const barColor = isPaused ? 'bg-yellow-500' : 'bg-indigo-500';

  return (
    <div className="flex flex-col items-center justify-center p-8 text-slate-400">
      <div className="w-full max-w-md">
        <p className="text-lg font-medium text-center mb-2">
          {isPaused ? 'Paused' : 'AI is translating your document...'}
        </p>
        <div className="w-full bg-slate-700 rounded-full h-2.5 mb-2 overflow-hidden">
          <div 
            // Use a CSS transition to smooth out the jumps between chunks.
            className={`relative h-2.5 rounded-full transition-width duration-300 ease-linear ${barColor}`} 
            style={{ width: `${visualProgress}%` }}
          >
            {!isPaused && (
                 <div
                 className="absolute top-0 left-0 h-full w-full"
                 style={{
                   background: `linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.2), transparent)`,
                   animation: 'shimmer 2s infinite',
                 }}
               />
            )}
          </div>
        </div>
        <p className="text-sm text-center">
          {getStatusText()}
        </p>
      </div>
    </div>
  );
};

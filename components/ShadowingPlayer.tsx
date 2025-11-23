import React, { useRef, useState, useEffect } from 'react';
import { Play, Pause, FastForward, Rewind, Volume2 } from 'lucide-react';

interface ShadowingPlayerProps {
  audioBase64: string | null;
}

const ShadowingPlayer: React.FC<ShadowingPlayerProps> = ({ audioBase64 }) => {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1.0);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);

  useEffect(() => {
    if (audioRef.current && audioBase64) {
      // Changed to audio/wav because the service now converts raw PCM to WAV
      audioRef.current.src = `data:audio/wav;base64,${audioBase64}`;
      audioRef.current.load();
    }
  }, [audioBase64]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  const togglePlay = () => {
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.pause();
    } else {
      audioRef.current.play();
    }
    setIsPlaying(!isPlaying);
  };

  const handleTimeUpdate = () => {
    if (audioRef.current) {
      setCurrentTime(audioRef.current.currentTime);
    }
  };

  const handleLoadedMetadata = () => {
    if (audioRef.current) {
      setDuration(audioRef.current.duration);
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const time = parseFloat(e.target.value);
    if (audioRef.current) {
      audioRef.current.currentTime = time;
      setCurrentTime(time);
    }
  };

  const changeSpeed = (delta: number) => {
    setPlaybackRate(prev => {
      const newRate = Math.max(0.5, Math.min(2.0, prev + delta));
      return parseFloat(newRate.toFixed(1));
    });
  };

  if (!audioBase64) return null;

  return (
    <div className="bg-indigo-900 text-white p-6 rounded-xl shadow-lg w-full">
      <h3 className="text-sm font-semibold uppercase tracking-wider text-indigo-200 mb-4">Native Shadowing Mode</h3>
      
      <audio 
        ref={audioRef} 
        onTimeUpdate={handleTimeUpdate}
        onLoadedMetadata={handleLoadedMetadata}
        onEnded={() => setIsPlaying(false)}
      />

      <div className="flex flex-col gap-4">
        {/* Progress Bar */}
        <div className="w-full flex items-center gap-2">
            <span className="text-xs w-10 text-right">{(currentTime).toFixed(1)}s</span>
            <input 
                type="range" 
                min="0" 
                max={duration || 0} 
                value={currentTime} 
                onChange={handleSeek}
                className="w-full h-1 bg-indigo-700 rounded-lg appearance-none cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:rounded-full"
            />
            <span className="text-xs w-10 text-left">{(duration).toFixed(1)}s</span>
        </div>

        {/* Controls */}
        <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
                <button 
                    onClick={() => changeSpeed(-0.1)} 
                    className="p-2 hover:bg-indigo-800 rounded-full transition-colors"
                    title="Slower"
                >
                    <Rewind className="w-5 h-5" />
                </button>
                <div className="text-xs font-mono bg-indigo-950 px-2 py-1 rounded">
                    {playbackRate}x
                </div>
                <button 
                    onClick={() => changeSpeed(0.1)} 
                    className="p-2 hover:bg-indigo-800 rounded-full transition-colors"
                    title="Faster"
                >
                    <FastForward className="w-5 h-5" />
                </button>
            </div>

            <button 
                onClick={togglePlay}
                className="w-12 h-12 bg-white text-indigo-900 rounded-full flex items-center justify-center hover:bg-indigo-50 transition-transform active:scale-95 shadow-lg"
            >
                {isPlaying ? <Pause className="w-6 h-6 fill-current" /> : <Play className="w-6 h-6 fill-current pl-1" />}
            </button>

            <div className="flex items-center gap-2 text-indigo-200">
                <Volume2 className="w-5 h-5" />
            </div>
        </div>
      </div>
      <p className="text-center text-xs text-indigo-300 mt-4">
          Adjust speed to practice specific phonemes. Repeat along with the audio.
      </p>
    </div>
  );
};

export default ShadowingPlayer;
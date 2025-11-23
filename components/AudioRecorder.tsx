import React, { useState, useRef, useEffect } from 'react';
import { Mic, Square, RefreshCcw } from 'lucide-react';
import Button from './Button';

interface AudioRecorderProps {
  onRecordingComplete: (blob: Blob) => void;
  disabled?: boolean;
  resetKey?: number;
}

const AudioRecorder: React.FC<AudioRecorderProps> = ({ onRecordingComplete, disabled, resetKey }) => {
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [hasRecording, setHasRecording] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (resetKey !== undefined) {
        resetRecording();
    }
  }, [resetKey]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaRecorderRef.current = new MediaRecorder(stream);
      chunksRef.current = [];

      mediaRecorderRef.current.ondataavailable = (e) => {
        if (e.data.size > 0) {
          chunksRef.current.push(e.data);
        }
      };

      mediaRecorderRef.current.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        const url = URL.createObjectURL(blob);
        setAudioUrl(url);
        onRecordingComplete(blob);
        setHasRecording(true);
        stream.getTracks().forEach(track => track.stop()); // Stop mic access
      };

      mediaRecorderRef.current.start();
      setIsRecording(true);
      setRecordingTime(0);
      
      timerRef.current = window.setInterval(() => {
        setRecordingTime(prev => prev + 1);
      }, 1000);

    } catch (err) {
      console.error("Error accessing microphone:", err);
      alert("Microphone access is required to record audio.");
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      if (timerRef.current) clearInterval(timerRef.current);
    }
  };

  const resetRecording = () => {
    setHasRecording(false);
    setRecordingTime(0);
    chunksRef.current = [];
    if (audioUrl) {
        URL.revokeObjectURL(audioUrl);
        setAudioUrl(null);
    }
    if (isRecording) stopRecording();
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="flex flex-col items-center justify-center p-6 bg-white rounded-xl shadow-sm border border-gray-100 w-full max-w-md mx-auto">
      <div className="mb-4 text-2xl font-mono font-medium text-gray-700">
        {formatTime(recordingTime)}
      </div>
      
      <div className="flex gap-4 mb-4">
        {!isRecording && !hasRecording && (
          <Button 
            onClick={startRecording} 
            disabled={disabled}
            variant="danger"
            className="rounded-full w-16 h-16 !p-0 flex items-center justify-center shadow-lg hover:shadow-xl hover:scale-105 transition-all"
          >
            <Mic className="w-8 h-8" />
          </Button>
        )}

        {isRecording && (
          <Button 
            onClick={stopRecording} 
            variant="outline"
            className="rounded-full w-16 h-16 !p-0 flex items-center justify-center border-red-500 text-red-500 animate-pulse"
          >
            <Square className="w-6 h-6 fill-current" />
          </Button>
        )}
      </div>

      {hasRecording && (
        <div className="flex flex-col items-center w-full gap-4 animate-in fade-in slide-in-from-bottom-2">
            <div className="w-full bg-gray-50 p-3 rounded-lg border border-gray-100">
                <audio controls src={audioUrl || ""} className="w-full h-8" />
            </div>

            <div className="flex flex-col items-center">
                <div className="bg-green-100 text-green-800 px-4 py-2 rounded-lg font-medium mb-2 text-sm">
                    Recording Sent
                </div>
                <Button 
                    onClick={resetRecording} 
                    variant="ghost"
                    disabled={disabled}
                    className="text-gray-500 hover:text-indigo-600"
                >
                    <RefreshCcw className="w-4 h-4 mr-2" />
                    Record Again
                </Button>
            </div>
        </div>
      )}

      {!hasRecording && (
        <p className="mt-2 text-sm text-gray-500">
            {isRecording ? "Recording... Click stop when finished." : "Click microphone to start speaking."}
        </p>
      )}
    </div>
  );
};

export default AudioRecorder;
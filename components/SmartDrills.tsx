
import React, { useState, useEffect } from 'react';
import { DrillSession } from '../types';
import { Volume2, CheckCircle2, RefreshCw, ArrowRight } from 'lucide-react';
import Button from './Button';
import { generateSmartDrills } from '../services/geminiService';

interface SmartDrillsProps {
  problemSounds: string[];
}

const SmartDrills: React.FC<SmartDrillsProps> = ({ problemSounds }) => {
  const [drills, setDrills] = useState<DrillSession | null>(null);
  const [loading, setLoading] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);

  const fetchDrills = async () => {
    setLoading(true);
    try {
      const data = await generateSmartDrills(problemSounds);
      setDrills(data);
      setCurrentIndex(0);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDrills();
  }, [problemSounds]);

  const speak = (text: string) => {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-US';
    window.speechSynthesis.speak(utterance);
  };

  if (loading) {
    return (
        <div className="bg-white p-8 rounded-xl border border-gray-100 flex flex-col items-center justify-center min-h-[200px]">
            <RefreshCw className="w-8 h-8 text-indigo-500 animate-spin mb-4" />
            <p className="text-gray-500">Generating personalized drills...</p>
        </div>
    );
  }

  if (!drills) return null;

  const currentPair = drills.pairs[currentIndex];

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
      <div className="bg-indigo-50 p-4 border-b border-indigo-100 flex justify-between items-center">
        <h3 className="font-bold text-indigo-900 flex items-center">
            <CheckCircle2 className="w-5 h-5 mr-2 text-indigo-600" />
            Smart Drills: {currentPair.contrast}
        </h3>
        <span className="text-xs font-mono bg-white px-2 py-1 rounded text-indigo-500">
            {currentIndex + 1} / {drills.pairs.length}
        </span>
      </div>

      <div className="p-8 text-center space-y-8">
        
        {/* The Pair Cards */}
        <div className="flex items-center justify-center gap-4 md:gap-12">
            <div 
                className="group cursor-pointer p-6 bg-white border-2 border-gray-100 rounded-2xl hover:border-indigo-400 hover:shadow-lg transition-all w-40"
                onClick={() => speak(currentPair.wordA)}
            >
                <p className="text-2xl font-bold text-gray-800 mb-2">{currentPair.wordA}</p>
                <Volume2 className="w-5 h-5 mx-auto text-gray-400 group-hover:text-indigo-500" />
            </div>

            <div className="text-gray-300 font-serif italic text-lg">vs</div>

            <div 
                className="group cursor-pointer p-6 bg-white border-2 border-gray-100 rounded-2xl hover:border-teal-400 hover:shadow-lg transition-all w-40"
                onClick={() => speak(currentPair.wordB)}
            >
                <p className="text-2xl font-bold text-gray-800 mb-2">{currentPair.wordB}</p>
                <Volume2 className="w-5 h-5 mx-auto text-gray-400 group-hover:text-teal-500" />
            </div>
        </div>

        {/* Feature 3: Visual/Physical Tip */}
        <div className="bg-slate-50 p-4 rounded-lg inline-block text-left max-w-md">
            <p className="text-sm text-slate-500 uppercase tracking-wider font-bold mb-2 flex items-center">
                👄 Physical Cue
            </p>
            <p className="text-slate-700 leading-relaxed">
                {currentPair.instruction}
            </p>
        </div>

        <div className="flex justify-center gap-4">
             <Button 
                variant="outline" 
                onClick={fetchDrills}
                className="text-gray-500"
            >
                <RefreshCw className="w-4 h-4 mr-2" />
                New Set
            </Button>
            
            <Button 
                onClick={() => setCurrentIndex((prev) => (prev + 1) % drills.pairs.length)}
                className="w-32"
            >
                Next Pair <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
        </div>
      </div>
    </div>
  );
};

export default SmartDrills;

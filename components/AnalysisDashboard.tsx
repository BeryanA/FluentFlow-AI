
import React, { useState } from 'react';
import { AnalysisResult, WordAnalysis } from '../types';
import { AlertCircle, Copy, Brain, Activity, Mic, Volume2, Sparkles, Languages, MessageCircle, Zap, Music } from 'lucide-react';
import Button from './Button';
import { getCoachAdvice, translateText } from '../services/geminiService';
import SmartDrills from './SmartDrills';
import IntonationVisualizer from './IntonationVisualizer';

interface AnalysisDashboardProps {
  result: AnalysisResult;
  targetText: string;
}

const AnalysisDashboard: React.FC<AnalysisDashboardProps> = ({ result, targetText }) => {
  const [selectedWord, setSelectedWord] = useState<WordAnalysis | null>(null);
  const [coachAudio, setCoachAudio] = useState<string | null>(null);
  const [coachText, setCoachText] = useState<string | null>(null);
  const [translatedText, setTranslatedText] = useState<string | null>(null);
  const [showRussian, setShowRussian] = useState(false);
  const [loadingCoach, setLoadingCoach] = useState(false);
  const [loadingTranslation, setLoadingTranslation] = useState(false);
  const [showDrills, setShowDrills] = useState(false);

  const playWordPronunciation = (text: string) => {
    if (!('speechSynthesis' in window)) return;
    
    // Cancel any currently playing speech to avoid overlap/queueing
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-US'; 
    utterance.rate = 0.85; // Slightly slower for clarity
    window.speechSynthesis.speak(utterance);
  };

  const handleGetCoachFeedback = async () => {
    setLoadingCoach(true);
    try {
        const { audio, text } = await getCoachAdvice(result);
        setCoachAudio(audio);
        setCoachText(text);
        // Reset translation state when new advice is fetched
        setTranslatedText(null);
        setShowRussian(false);
    } catch (e) {
        alert("Could not generate coach feedback. Please try again.");
    } finally {
        setLoadingCoach(false);
    }
  };

  const toggleLanguage = async () => {
      if (!showRussian && !translatedText && coachText) {
          setLoadingTranslation(true);
          try {
              const translation = await translateText(coachText, 'Russian');
              setTranslatedText(translation);
          } catch(e) {
              console.error(e);
          } finally {
              setLoadingTranslation(false);
          }
      }
      setShowRussian(!showRussian);
  };

  const getWordStyle = (status: WordAnalysis['status']) => {
    const base = "cursor-pointer transition-all duration-200 border-b-2 border-transparent hover:border-indigo-200";
    switch (status) {
      case 'correct': return `${base} text-gray-700 hover:bg-green-50`;
      case 'error': return `${base} text-red-600 bg-red-50 !border-red-300 hover:bg-red-100 font-medium`;
      case 'omitted': return `${base} text-gray-400 decoration-dashed decoration-2 underline hover:text-gray-600`;
      case 'inserted': return `${base} text-purple-600 bg-purple-50 hover:bg-purple-100`;
      default: return `${base} text-gray-700`;
    }
  };

  const copyPracticeList = () => {
    navigator.clipboard.writeText(result.practiceList.join(', '));
    alert("Practice words copied to clipboard!");
  };

  const getCategoryIcon = (category: string) => {
    const lower = category.toLowerCase();
    if (lower.includes('sound')) return <MessageCircle className="w-5 h-5 text-blue-500" />;
    if (lower.includes('flow') || lower.includes('link')) return <Zap className="w-5 h-5 text-blue-500" />;
    if (lower.includes('rhythm') || lower.includes('intonation')) return <Music className="w-5 h-5 text-purple-500" />;
    return <AlertCircle className="w-5 h-5 text-gray-500" />;
  };

  return (
    <div className="w-full space-y-8 animate-fade-in">
      
      {/* Top Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 flex items-center gap-4">
            <div className="bg-indigo-100 p-3 rounded-full text-indigo-600">
                <Brain className="w-6 h-6" />
            </div>
            <div>
                <p className="text-sm text-gray-500 font-medium">Overall Score</p>
                <p className="text-3xl font-bold text-gray-900">{result.overallScore}%</p>
            </div>
        </div>
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 flex items-center gap-4">
            <div className="bg-sky-100 p-3 rounded-full text-sky-600">
                <Mic className="w-6 h-6" />
            </div>
            <div>
                <p className="text-sm text-gray-500 font-medium">Phoneme Accuracy</p>
                <p className="text-3xl font-bold text-gray-900">{result.phonemeAccuracy}%</p>
            </div>
        </div>
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 flex items-center gap-4">
            <div className="bg-teal-100 p-3 rounded-full text-teal-600">
                <Activity className="w-6 h-6" />
            </div>
            <div>
                <p className="text-sm text-gray-500 font-medium">Flow & Rhythm</p>
                <p className="text-3xl font-bold text-gray-900">{result.linkingScore}%</p>
            </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Main Content Column */}
        <div className="lg:col-span-2 space-y-6">
            
            {/* Interactive Text Area */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
                <div className="flex justify-between items-center mb-4">
                    <h3 className="text-lg font-bold text-gray-800 flex items-center">
                        <AlertCircle className="w-5 h-5 mr-2 text-indigo-600" />
                        Interactive Feedback
                    </h3>
                    <div className="flex items-center text-xs text-indigo-500 bg-indigo-50 px-3 py-1 rounded-full">
                        <Volume2 className="w-3 h-3 mr-1" />
                        Hover to hear correct pronunciation
                    </div>
                </div>
                
                <div className="text-2xl leading-loose font-serif text-gray-800">
                    {result.wordDetails.map((word, idx) => (
                    <span 
                        key={idx} 
                        onClick={() => word.status !== 'correct' && setSelectedWord(word)}
                        onMouseEnter={() => playWordPronunciation(word.word)}
                        className={`inline-block mr-1.5 px-1 rounded ${getWordStyle(word.status)}`}
                        title="Hover to hear, Click error for details"
                    >
                        {word.word}
                    </span>
                    ))}
                </div>

                {/* Error Popup Detail */}
                {selectedWord && (
                    <div className="mt-6 p-4 bg-red-50 border border-red-100 rounded-lg animate-in fade-in slide-in-from-top-2">
                        <div className="flex justify-between items-start mb-2">
                            <div className="flex items-center gap-2">
                                <h4 className="font-bold text-red-800 text-lg">"{selectedWord.word}"</h4>
                                <button 
                                    onClick={() => playWordPronunciation(selectedWord.word)}
                                    className="p-1 hover:bg-red-100 rounded-full text-red-600"
                                    title="Listen again"
                                >
                                    <Volume2 className="w-4 h-4" />
                                </button>
                            </div>
                            <button onClick={() => setSelectedWord(null)} className="text-red-400 hover:text-red-600">&times;</button>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <span className="text-xs font-semibold text-red-500 uppercase tracking-wide">You Said</span>
                                <p className="text-xl font-medium text-gray-800">{selectedWord.userPronunciation || "?"}</p>
                            </div>
                            <div>
                                <span className="text-xs font-semibold text-red-500 uppercase tracking-wide">Error Type</span>
                                <p className="text-gray-800 font-medium">{selectedWord.mistakeType}</p>
                            </div>
                        </div>
                        <div className="mt-4 pt-4 border-t border-red-100">
                            <span className="text-xs font-semibold text-indigo-600 uppercase tracking-wide flex items-center mb-1">
                                <Brain className="w-3 h-3 mr-1"/> Coach's Tip
                            </span>
                            <p className="text-gray-800 text-lg">{selectedWord.specificFeedback}</p>
                        </div>
                    </div>
                )}
            </div>

            {/* Feature 2: Intonation Visualization */}
            <IntonationVisualizer text={targetText} />

            {/* Detailed Report Section (SPECIFIC FIXES) */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-8">
                <div className="flex justify-between items-center mb-6 border-b border-gray-100 pb-2">
                     <h3 className="text-sm font-bold text-gray-900 uppercase tracking-wider">
                        Specific Fixes
                    </h3>
                    <Button 
                        size="sm" 
                        variant="outline" 
                        onClick={() => setShowDrills(!showDrills)}
                        className="text-indigo-600 border-indigo-200 bg-indigo-50 hover:bg-indigo-100"
                    >
                        {showDrills ? 'Hide Drills' : 'Practice Weak Spots'}
                    </Button>
                </div>

                {/* Feature 1: Smart Drills Toggle */}
                {showDrills && (
                    <div className="mb-8 animate-fade-in">
                        <SmartDrills problemSounds={result.problemSounds} />
                    </div>
                )}
                
                <div className="space-y-8">
                    {result.categories.map((cat, idx) => (
                        <div key={idx} className="animate-in fade-in slide-in-from-bottom-2" style={{ animationDelay: `${idx * 100}ms` }}>
                            <div className="flex items-center gap-2 mb-3">
                                {getCategoryIcon(cat.category)}
                                <h4 className="font-bold text-gray-800 text-lg">{cat.category}</h4>
                            </div>
                            <ul className="space-y-3 pl-1">
                                {cat.issues.length > 0 ? cat.issues.map((issue, i) => (
                                    <li key={i} className="flex items-start gap-3 text-gray-600 leading-relaxed">
                                        <div className="w-1.5 h-1.5 rounded-full bg-gray-300 mt-2.5 flex-shrink-0" />
                                        <span>{issue}</span>
                                    </li>
                                )) : (
                                    <li className="text-gray-400 italic pl-5">No specific issues detected in this category.</li>
                                )}
                            </ul>
                        </div>
                    ))}
                </div>
            </div>
        </div>

        {/* Side Panel: Problem Sounds & Practice */}
        <div className="space-y-6">
           
           {/* Coach Audio Feedback Section */}
           <div className="bg-gradient-to-br from-indigo-600 to-violet-700 rounded-xl shadow-lg p-6 text-white transition-all">
                <div className="flex items-center gap-2 mb-3">
                    <Sparkles className="w-5 h-5 text-yellow-300" />
                    <h3 className="font-bold text-lg">Coach's Summary</h3>
                </div>
                
                {!coachAudio ? (
                    <div className="space-y-3">
                        <p className="text-indigo-100 text-sm">
                            Get a personalized audio and text explanation of your mistakes and tips on how to improve.
                        </p>
                        <Button 
                            onClick={handleGetCoachFeedback} 
                            isLoading={loadingCoach}
                            className="w-full bg-white !text-indigo-600 !font-bold hover:bg-indigo-50 border-none"
                        >
                            Hear Coach
                        </Button>
                    </div>
                ) : (
                    <div className="animate-in fade-in">
                        <p className="text-indigo-100 text-sm mb-2 opacity-80">
                            Voice Feedback:
                        </p>
                        <audio 
                            controls 
                            src={`data:audio/wav;base64,${coachAudio}`} 
                            className="w-full h-8 mb-4 rounded opacity-90 hover:opacity-100 transition-opacity"
                            autoPlay
                        />
                        
                        {/* Text Feedback Display */}
                         <div className="bg-indigo-800/50 rounded-lg p-4 mb-3 border border-indigo-500/30">
                            <div className="flex justify-between items-center mb-2">
                                <span className="text-xs font-semibold uppercase tracking-wider text-indigo-200">
                                    Transcript
                                </span>
                                <button 
                                    onClick={toggleLanguage}
                                    disabled={loadingTranslation}
                                    className="flex items-center text-xs bg-indigo-900 hover:bg-indigo-950 text-white px-2 py-1 rounded transition-colors border border-indigo-700"
                                >
                                    <Languages className="w-3 h-3 mr-1" />
                                    {loadingTranslation ? 'Translating...' : (showRussian ? 'Show English' : 'Translate to Russian')}
                                </button>
                            </div>
                            
                            <div className="text-sm leading-relaxed text-indigo-50 h-auto transition-all max-h-64 overflow-y-auto pr-1">
                                {showRussian && translatedText ? translatedText : coachText}
                            </div>
                        </div>

                         <Button 
                            onClick={() => { setCoachAudio(null); setCoachText(null); setShowRussian(false); }} 
                            variant="ghost"
                            size="sm"
                            className="text-indigo-200 hover:text-white w-full hover:bg-white/10"
                        >
                            Close
                        </Button>
                    </div>
                )}
           </div>

           {/* Copyable List */}
            <div className="bg-slate-800 rounded-xl shadow-sm p-6 text-white">
                <div className="flex justify-between items-center mb-4">
                    <h3 className="font-bold">Practice List</h3>
                    <Button variant="ghost" size="sm" onClick={copyPracticeList} className="text-slate-300 hover:text-white hover:bg-slate-700">
                        <Copy className="w-4 h-4" />
                    </Button>
                </div>
                {result.practiceList.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                        {result.practiceList.map((word, idx) => (
                            <span key={idx} className="bg-slate-700 px-2 py-1 rounded text-sm text-slate-200">{word}</span>
                        ))}
                    </div>
                ) : (
                    <p className="text-slate-400 text-sm">No words added to practice list.</p>
                )}
            </div>
        </div>
      </div>
    </div>
  );
};

export default AnalysisDashboard;

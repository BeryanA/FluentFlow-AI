
import React, { useState, useEffect } from 'react';
import { Mic, Send, BookOpen, Volume2, Sparkles, Wand2, RefreshCcw, LayoutDashboard, MessageCircle, TrendingUp, Download } from 'lucide-react';
import AudioRecorder from './components/AudioRecorder';
import AnalysisDashboard from './components/AnalysisDashboard';
import ShadowingPlayer from './components/ShadowingPlayer';
import RoleplayMode from './components/RoleplayMode';
import ProgressStats from './components/ProgressStats';
import Button from './components/Button';
import { analyzePronunciation, generateNativeAudio, blobToBase64, generatePracticeText } from './services/geminiService';
import { AnalysisResult, HistoryEntry } from './types';

const TOPICS = [
  "Daily Life",
  "Business & Career",
  "Travel & Adventure",
  "Religious & Spiritual",
  "Literature & Poetry",
  "Technology & Science",
  "News & Current Events"
];

const DIFFICULTIES = [
  "Beginner (A1-A2)",
  "Intermediate (B1-B2)",
  "Advanced (C1)",
  "Proficiency (C2)"
];

type AppMode = 'coach' | 'roleplay' | 'progress';

function App() {
  const [mode, setMode] = useState<AppMode>('coach');
  const [text, setText] = useState<string>('Usually, the vision of the future is unusually clear. I have seven sieves for the flour.');
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [nativeAudio, setNativeAudio] = useState<string | null>(null);
  const [step, setStep] = useState<number>(1); // 1: Input, 2: Analysis
  const [userAudioUrl, setUserAudioUrl] = useState<string | null>(null);
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);
  
  // Re-recording & Text Gen State
  const [isReRecording, setIsReRecording] = useState(false);
  const [hasNewRecording, setHasNewRecording] = useState(false);
  const [selectedTopic, setSelectedTopic] = useState(TOPICS[0]);
  const [selectedDifficulty, setSelectedDifficulty] = useState(DIFFICULTIES[1]);
  const [isGeneratingText, setIsGeneratingText] = useState(false);

  // PWA Install State
  const [installPrompt, setInstallPrompt] = useState<any>(null);

  useEffect(() => {
    const handleBeforeInstallPrompt = (e: any) => {
      e.preventDefault();
      setInstallPrompt(e);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    };
  }, []);

  const handleInstallClick = () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    installPrompt.userChoice.then((choiceResult: any) => {
      if (choiceResult.outcome === 'accepted') {
        setInstallPrompt(null);
      }
    });
  };

  useEffect(() => {
    if (audioBlob) {
      const url = URL.createObjectURL(audioBlob);
      setUserAudioUrl(url);
      return () => URL.revokeObjectURL(url);
    } else {
      setUserAudioUrl(null);
    }
  }, [audioBlob]);

  const saveToHistory = (res: AnalysisResult) => {
      const entry: HistoryEntry = {
          date: new Date().toISOString(),
          overallScore: res.overallScore,
          phonemeAccuracy: res.phonemeAccuracy,
          linkingScore: res.linkingScore
      };
      
      const existing = localStorage.getItem('fluentFlowHistory');
      const history = existing ? JSON.parse(existing) : [];
      history.push(entry);
      localStorage.setItem('fluentFlowHistory', JSON.stringify(history));
  };

  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setText(e.target.value);
    // Clear native audio if text changes to ensure they stay in sync
    if (nativeAudio) setNativeAudio(null);
  };

  const handleAudioRecorded = (blob: Blob) => {
    setAudioBlob(blob);
  };

  const handleReRecord = (blob: Blob) => {
    setAudioBlob(blob);
    setIsReRecording(false);
    setHasNewRecording(true);
  };

  const handleGenerateText = async () => {
    setIsGeneratingText(true);
    try {
        const generated = await generatePracticeText(selectedTopic, selectedDifficulty);
        setText(generated);
        setNativeAudio(null); // Reset audio since text changed
    } catch (e) {
        console.error(e);
        alert("Could not generate text. Please try again.");
    } finally {
        setIsGeneratingText(false);
    }
  };

  const handleGeneratePreview = async () => {
    if (!text.trim()) return;
    setIsLoadingPreview(true);
    try {
        const audio = await generateNativeAudio(text);
        setNativeAudio(audio);
    } catch (e) {
        console.error(e);
        alert("Could not generate audio preview. Please try again.");
    } finally {
        setIsLoadingPreview(false);
    }
  };

  const handleAnalyze = async () => {
    if (!text.trim() || !audioBlob) {
      alert("Please provide both text and a recording.");
      return;
    }

    setIsAnalyzing(true);
    try {
      // 1. Convert Audio
      const audioBase64 = await blobToBase64(audioBlob);

      let analysisData;
      let ttsAudio = nativeAudio;

      // 2. Optimization: If we already generated preview audio, don't fetch it again.
      if (ttsAudio) {
         analysisData = await analyzePronunciation(text, audioBase64);
      } else {
         // Parallel Requests: Analysis + TTS Generation
         const [analysis, generatedAudio] = await Promise.all([
            analyzePronunciation(text, audioBase64),
            generateNativeAudio(text)
         ]);
         analysisData = analysis;
         ttsAudio = generatedAudio;
      }

      setResult(analysisData);
      setNativeAudio(ttsAudio);
      saveToHistory(analysisData);
      setStep(2);
      setHasNewRecording(false); // Reset new recording flag after analysis

    } catch (error) {
      console.error("Process failed", error);
      alert("Something went wrong. Please check your API key or try again.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const reset = () => {
    setStep(1);
    setResult(null);
    setAudioBlob(null);
    setNativeAudio(null);
    setHasNewRecording(false);
    setIsReRecording(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-20">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
            <div className="flex items-center gap-2 cursor-pointer" onClick={() => setMode('coach')}>
                <div className="bg-indigo-600 p-1.5 rounded-lg">
                    <Mic className="w-5 h-5 text-white" />
                </div>
                <h1 className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-indigo-600 to-violet-600 hidden sm:block">
                    FluentFlow AI
                </h1>
                <h1 className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-indigo-600 to-violet-600 sm:hidden">
                    FluentFlow
                </h1>
            </div>
            
            {/* Nav */}
            <div className="flex items-center gap-2">
                <Button 
                    variant={mode === 'coach' ? 'primary' : 'ghost'} 
                    size="sm"
                    onClick={() => setMode('coach')}
                    className="hidden sm:inline-flex"
                >
                    <LayoutDashboard className="w-4 h-4 mr-2" />
                    Coach
                </Button>
                <Button 
                    variant={mode === 'roleplay' ? 'primary' : 'ghost'} 
                    size="sm"
                    onClick={() => setMode('roleplay')}
                >
                    <MessageCircle className="w-4 h-4 sm:mr-2" />
                    <span className="hidden sm:inline">Roleplay</span>
                </Button>
                 <Button 
                    variant={mode === 'progress' ? 'primary' : 'ghost'} 
                    size="sm"
                    onClick={() => setMode('progress')}
                >
                    <TrendingUp className="w-4 h-4 sm:mr-2" />
                    <span className="hidden sm:inline">Stats</span>
                </Button>

                {/* Install Button */}
                {installPrompt && (
                  <Button 
                    variant="outline" 
                    size="sm"
                    onClick={handleInstallClick}
                    className="border-indigo-200 text-indigo-700 bg-indigo-50 ml-2 animate-pulse"
                  >
                    <Download className="w-4 h-4 sm:mr-2" />
                    <span className="hidden sm:inline">Install App</span>
                  </Button>
                )}
            </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 pt-10">
        
        {/* MODE: COACH (DEFAULT) */}
        {mode === 'coach' && (
            <>
                {step === 1 && (
                <div className="flex flex-col gap-10 animate-fade-in-up">
                    <div className="text-center space-y-4 max-w-2xl mx-auto">
                        <h2 className="text-3xl font-bold text-gray-900">Master Your Pronunciation</h2>
                        <p className="text-lg text-gray-600">
                            Paste your text, generate a practice script, or record your voice to get instant, coach-level feedback.
                        </p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
                        {/* Text Input Section */}
                        <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex flex-col h-full">
                            <div className="flex items-center justify-between mb-3">
                                <label className="flex items-center text-sm font-semibold text-gray-700">
                                    <BookOpen className="w-4 h-4 mr-2" />
                                    Target Text
                                </label>
                            </div>

                            {/* Generator Controls */}
                            <div className="bg-gray-50 p-3 rounded-xl border border-gray-200 mb-4 space-y-3">
                                <div className="flex gap-2">
                                    <div className="flex-1">
                                        <label className="text-xs font-medium text-gray-500 mb-1 block">Topic</label>
                                        <select 
                                            className="w-full text-sm p-2 rounded-lg border border-gray-300 focus:ring-1 focus:ring-indigo-500 outline-none"
                                            value={selectedTopic}
                                            onChange={(e) => setSelectedTopic(e.target.value)}
                                        >
                                            {TOPICS.map(t => <option key={t} value={t}>{t}</option>)}
                                        </select>
                                    </div>
                                    <div className="flex-1">
                                        <label className="text-xs font-medium text-gray-500 mb-1 block">Difficulty</label>
                                        <select 
                                            className="w-full text-sm p-2 rounded-lg border border-gray-300 focus:ring-1 focus:ring-indigo-500 outline-none"
                                            value={selectedDifficulty}
                                            onChange={(e) => setSelectedDifficulty(e.target.value)}
                                        >
                                            {DIFFICULTIES.map(d => <option key={d} value={d}>{d}</option>)}
                                        </select>
                                    </div>
                                </div>
                                <Button 
                                    onClick={handleGenerateText} 
                                    isLoading={isGeneratingText}
                                    variant="outline"
                                    size="sm"
                                    className="w-full bg-white text-indigo-600 hover:bg-indigo-50 border-indigo-200"
                                >
                                    <Wand2 className="w-3 h-3 mr-2" />
                                    Generate Practice Text
                                </Button>
                            </div>

                            <textarea 
                                className="w-full flex-grow p-4 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all resize-none text-lg text-gray-700 leading-relaxed min-h-[200px]"
                                placeholder="Paste text here or generate one above..."
                                value={text}
                                onChange={handleTextChange}
                            />
                            
                            {/* Native Audio Preview Section */}
                            <div className="mt-4 pt-4 border-t border-gray-100 flex flex-col gap-4">
                                <div className="flex justify-between items-center">
                                    <div className="text-xs text-gray-500">
                                        <span className="font-semibold block text-gray-700">Tip:</span> 
                                        Listen before recording to prime your ears.
                                    </div>
                                    {!nativeAudio ? (
                                        <Button 
                                            onClick={handleGeneratePreview} 
                                            disabled={!text.trim() || isLoadingPreview}
                                            variant="secondary"
                                            size="sm"
                                            isLoading={isLoadingPreview}
                                            className="bg-teal-50 text-teal-700 hover:bg-teal-100 border border-teal-200"
                                        >
                                            <Volume2 className="w-4 h-4 mr-2" />
                                            Listen to Native Speaker
                                        </Button>
                                    ) : (
                                        <div className="text-xs text-green-600 font-medium flex items-center bg-green-50 px-2 py-1 rounded">
                                            <Sparkles className="w-3 h-3 mr-1" />
                                            Audio Ready
                                        </div>
                                    )}
                                </div>

                                {nativeAudio && (
                                    <div className="animate-in fade-in slide-in-from-top-2">
                                        <ShadowingPlayer audioBase64={nativeAudio} />
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Recorder Section */}
                        <div className="flex flex-col gap-6">
                            <AudioRecorder onRecordingComplete={handleAudioRecorded} />
                            
                            <div className="bg-indigo-50 p-6 rounded-2xl border border-indigo-100 text-center">
                                <h3 className="font-semibold text-indigo-900 mb-2">Ready to Analyze?</h3>
                                <p className="text-sm text-indigo-600 mb-4">
                                    We will analyze your speech patterns against the text.
                                </p>
                                <Button 
                                    onClick={handleAnalyze} 
                                    disabled={!audioBlob || !text} 
                                    isLoading={isAnalyzing}
                                    className="w-full shadow-indigo-200 shadow-lg"
                                    size="lg"
                                >
                                    Analyze Pronunciation
                                    <Send className="w-4 h-4 ml-2" />
                                </Button>
                            </div>
                        </div>
                    </div>
                </div>
                )}

                {step === 2 && result && (
                <div className="space-y-10 animate-fade-in">
                    
                    <div className="flex justify-end">
                        <Button variant="outline" size="sm" onClick={reset}>New Session</Button>
                    </div>

                    {/* Audio Players Section */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        
                        {/* Native Audio Card */}
                        {nativeAudio && (
                            <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex flex-col h-full">
                                <div className="mb-4">
                                    <h3 className="text-lg font-bold text-gray-900 mb-2 flex items-center">
                                        <Volume2 className="w-5 h-5 mr-2 text-indigo-600" />
                                        Native Model
                                    </h3>
                                    <p className="text-gray-500 text-sm">
                                        Shadowing mode with speed controls.
                                    </p>
                                </div>
                                <div className="mt-auto">
                                    <ShadowingPlayer audioBase64={nativeAudio} />
                                </div>
                            </div>
                        )}

                        {/* User Audio Card / Re-Record */}
                        <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex flex-col h-full relative overflow-hidden">
                            <div className="mb-4 flex justify-between items-start">
                                <div>
                                    <h3 className="text-lg font-bold text-gray-900 mb-2 flex items-center">
                                        <Mic className="w-5 h-5 mr-2 text-teal-600" />
                                        Your Recording
                                    </h3>
                                    <p className="text-gray-500 text-sm">
                                        {isReRecording ? "Read the text below again." : "Listen to your performance or try again."}
                                    </p>
                                </div>
                                {!isReRecording && !hasNewRecording && (
                                    <Button 
                                        variant="ghost" 
                                        size="sm" 
                                        onClick={() => setIsReRecording(true)}
                                        className="text-indigo-600 hover:bg-indigo-50"
                                    >
                                        <RefreshCcw className="w-4 h-4 mr-2" />
                                        Record Again
                                    </Button>
                                )}
                                {isReRecording && (
                                    <Button variant="ghost" size="sm" onClick={() => setIsReRecording(false)}>Cancel</Button>
                                )}
                            </div>
                            
                            <div className="flex-grow flex flex-col items-center justify-center bg-gray-50 rounded-xl border border-gray-100 p-6 min-h-[160px]">
                                {isReRecording ? (
                                    <div className="w-full space-y-4">
                                        <div className="p-4 bg-white rounded-lg border border-gray-200 text-lg leading-relaxed text-gray-700 max-h-48 overflow-y-auto shadow-inner font-serif">
                                            {text}
                                        </div>
                                        <AudioRecorder onRecordingComplete={handleReRecord} />
                                    </div>
                                ) : (
                                    <div className="w-full space-y-4">
                                        {userAudioUrl && <audio controls src={userAudioUrl} className="w-full" />}
                                        
                                        {hasNewRecording && (
                                            <div className="animate-in fade-in slide-in-from-bottom-2">
                                                <div className="text-sm text-green-600 text-center mb-2 font-medium">
                                                    New recording captured!
                                                </div>
                                                <Button 
                                                    onClick={handleAnalyze} 
                                                    isLoading={isAnalyzing}
                                                    className="w-full shadow-lg"
                                                >
                                                    Analyze New Recording
                                                    <Sparkles className="w-4 h-4 ml-2" />
                                                </Button>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Analysis Dashboard */}
                    <div className={isReRecording || hasNewRecording ? "opacity-50 pointer-events-none transition-opacity filter blur-sm" : "transition-opacity"}>
                        <AnalysisDashboard result={result} targetText={text} />
                    </div>
                </div>
                )}
            </>
        )}

        {/* MODE: ROLEPLAY */}
        {mode === 'roleplay' && (
            <div className="animate-fade-in">
                <RoleplayMode />
            </div>
        )}

        {/* MODE: PROGRESS */}
        {mode === 'progress' && (
            <div className="animate-fade-in">
                <ProgressStats />
            </div>
        )}

      </main>
    </div>
  );
}

export default App;

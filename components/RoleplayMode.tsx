
import React, { useState, useRef, useEffect } from 'react';
import { RoleplayMessage, RoleplaySummary, HistoryEntry } from '../types';
import { processRoleplayWithAudio, blobToBase64, endRoleplaySession, generateNativeAudio } from '../services/geminiService';
import AudioRecorder from './AudioRecorder';
import Button from './Button';
import { MessageCircle, User, Bot, LogOut, Award, ThumbsUp, AlertTriangle, Volume2, PlayCircle, Loader2, BookOpen, CheckCircle } from 'lucide-react';

const SCENARIOS = [
    "Ordering Coffee at a Cafe",
    "Job Interview: Tell me about yourself",
    "Checking into a Hotel",
    "Meeting a new neighbor"
];

const RoleplayMode: React.FC = () => {
    const [scenario, setScenario] = useState(SCENARIOS[0]);
    const [messages, setMessages] = useState<RoleplayMessage[]>([]);
    const [processing, setProcessing] = useState(false);
    const [summary, setSummary] = useState<RoleplaySummary | null>(null);
    const [playingCorrectionId, setPlayingCorrectionId] = useState<string | null>(null);
    
    // Auto-scroll to bottom
    const bottomRef = useRef<HTMLDivElement>(null);
    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages, processing]);

    const startScenario = async () => {
        setMessages([
            {
                id: 'init',
                role: 'ai',
                text: `Let's start! Scenario: ${scenario}. I'll begin. Hello! How can I help you today?`
            }
        ]);
        setSummary(null);
    };

    const handleFinishSession = async () => {
        if (messages.length < 2) return;
        setProcessing(true);
        try {
            const result = await endRoleplaySession(messages, scenario);
            setSummary(result);

            // SAVE TO HISTORY for Stats
            const entry: HistoryEntry = {
                date: new Date().toISOString(),
                overallScore: result.score,
                // Use overall score as proxy for sub-scores in roleplay mode to keep graph consistent
                phonemeAccuracy: result.score, 
                linkingScore: result.score,
                source: 'roleplay'
            };
            
            const existing = localStorage.getItem('fluentFlowHistory');
            const history = existing ? JSON.parse(existing) : [];
            history.push(entry);
            localStorage.setItem('fluentFlowHistory', JSON.stringify(history));

        } catch (e) {
            console.error(e);
            alert("Could not generate summary.");
        } finally {
            setProcessing(false);
        }
    };

    const reset = () => {
        setMessages([]);
        setSummary(null);
        setScenario(SCENARIOS[0]);
    };

    const handlePlayAudio = (base64: string, id: string) => {
        if (playingCorrectionId) return;
        setPlayingCorrectionId(id);
        const audio = new Audio(`data:audio/wav;base64,${base64}`);
        audio.onended = () => setPlayingCorrectionId(null);
        audio.play().catch(e => {
            console.error("Playback failed", e);
            setPlayingCorrectionId(null);
        });
    };

    const handlePlayCorrection = async (text: string, id: string) => {
        if (playingCorrectionId) return; 
        setPlayingCorrectionId(id);
        try {
            // Check for valid text
            if (!text || text.trim() === '' || text === 'null') {
                 setPlayingCorrectionId(null);
                 return;
            }
            const audioBase64 = await generateNativeAudio(text);
            const audio = new Audio(`data:audio/wav;base64,${audioBase64}`);
            audio.onended = () => setPlayingCorrectionId(null);
            audio.play();
        } catch (e) {
            console.error(e);
            setPlayingCorrectionId(null);
            alert("Could not generate audio.");
        }
    };

    const handleUserResponse = async (blob: Blob) => {
        setProcessing(true);
        try {
            // 1. Convert Blob to Base64
            const audioBase64 = await blobToBase64(blob);

            // 2. Optimistically add a "Thinking..." placeholder
            const tempId = Date.now().toString();

            // 3. Send to Gemini (Audio In -> Text Transcription + AI Response + Audio Out)
            const result = await processRoleplayWithAudio(messages, audioBase64, scenario);

            // 4. Update messages with User's transcribed text AND AI's response
            const newUserMsg: RoleplayMessage = {
                id: tempId,
                role: 'user',
                text: result.userTranscription || "(Audio Message)",
                audioBase64: audioBase64 // Store user audio for review
            };

            const newAiMsg: RoleplayMessage = {
                id: (Date.now() + 1).toString(),
                role: 'ai',
                text: result.aiResponseText,
                correction: result.correction,
                audioBase64: result.aiAudioBase64
            };

            setMessages(prev => [...prev, newUserMsg, newAiMsg]);

            // 5. Play AI Audio
            if (result.aiAudioBase64) {
                const audio = new Audio(`data:audio/wav;base64,${result.aiAudioBase64}`);
                audio.play().catch(e => console.error("Auto-play failed", e));
            }

        } catch (e) {
            console.error(e);
            alert("Connection error or API issue. Please try again.");
        } finally {
            setProcessing(false);
        }
    };

    // --- VIEW: SUMMARY REPORT ---
    if (summary) {
        return (
            <div className="max-w-3xl mx-auto space-y-6 animate-fade-in pb-20">
                <div className="bg-white p-8 rounded-xl shadow-lg border border-gray-100 text-center">
                    <div className="inline-block p-4 bg-yellow-100 rounded-full mb-4">
                        <Award className="w-12 h-12 text-yellow-600" />
                    </div>
                    <h2 className="text-3xl font-bold text-gray-900 mb-2">Session Complete!</h2>
                    <p className="text-gray-500 mb-6">Scenario: {scenario}</p>
                    
                    <div className="text-6xl font-bold text-indigo-600 mb-8">{summary.score}%</div>

                    <div className="text-left space-y-6">
                        <div className="bg-indigo-50 p-4 rounded-lg border border-indigo-100">
                            <h3 className="font-bold text-indigo-900 mb-2 flex items-center">
                                <ThumbsUp className="w-4 h-4 mr-2" /> 
                                Feedback
                            </h3>
                            <p className="text-indigo-800 leading-relaxed">{summary.feedback}</p>
                        </div>

                        {/* Detailed Grammar Analysis */}
                        <div className="mt-8">
                            <h3 className="text-xl font-bold text-gray-900 mb-4 flex items-center">
                                <BookOpen className="w-5 h-5 mr-2 text-indigo-600" />
                                Detailed Grammar Breakdown
                            </h3>
                            {summary.grammarAnalysis && summary.grammarAnalysis.length > 0 ? (
                                <div className="space-y-4">
                                    {summary.grammarAnalysis.map((item, idx) => (
                                        <div key={idx} className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
                                            {/* Header with Error Type */}
                                            <div className="bg-gray-50 px-4 py-2 border-b border-gray-200 flex justify-between items-center">
                                                <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">
                                                    Error #{idx + 1}
                                                </span>
                                                <span className="text-xs font-semibold text-indigo-600 bg-indigo-50 px-2 py-1 rounded">
                                                    {item.errorType}
                                                </span>
                                            </div>
                                            
                                            <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
                                                {/* Comparison Row */}
                                                <div className="bg-red-50 p-3 rounded-lg border border-red-100">
                                                    <div className="flex items-center text-red-700 text-xs font-bold uppercase mb-1">
                                                        <AlertTriangle className="w-3 h-3 mr-1" /> You Said
                                                    </div>
                                                    <div className="text-red-900 font-medium">{item.original}</div>
                                                </div>

                                                <div className="bg-green-50 p-3 rounded-lg border border-green-100 flex flex-col justify-between">
                                                    <div>
                                                        <div className="flex items-center text-green-700 text-xs font-bold uppercase mb-1">
                                                            <CheckCircle className="w-3 h-3 mr-1" /> Correction
                                                        </div>
                                                        <div className="text-green-900 font-medium">{item.correction}</div>
                                                    </div>
                                                    <Button 
                                                        size="sm" 
                                                        variant="ghost" 
                                                        onClick={() => handlePlayCorrection(item.correction, `grammar-${idx}`)}
                                                        disabled={playingCorrectionId !== null}
                                                        className="mt-2 text-green-700 hover:text-green-900 hover:bg-green-100 self-start"
                                                    >
                                                        {playingCorrectionId === `grammar-${idx}` ? (
                                                            <Loader2 className="w-4 h-4 animate-spin" />
                                                        ) : (
                                                            <>
                                                                <PlayCircle className="w-4 h-4 mr-2" />
                                                                Listen
                                                            </>
                                                        )}
                                                    </Button>
                                                </div>

                                                {/* Explanation Row - Full Width */}
                                                <div className="md:col-span-2 mt-2">
                                                    <div className="text-xs font-bold text-gray-500 uppercase mb-1">
                                                        Why?
                                                    </div>
                                                    <p className="text-gray-700 text-sm leading-relaxed">
                                                        {item.explanation}
                                                    </p>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <p className="text-gray-500 italic">Great job! No major grammar errors detected in this session.</p>
                            )}
                        </div>

                         <div className="bg-teal-50 p-4 rounded-lg border border-teal-100 mt-6">
                            <h3 className="font-bold text-teal-900 mb-2 flex items-center">
                                <MessageCircle className="w-4 h-4 mr-2" />
                                Tips for Next Time
                            </h3>
                            <ul className="list-disc list-inside text-sm text-teal-800 space-y-1">
                                {summary.tips.map((t, i) => <li key={i}>{t}</li>)}
                            </ul>
                        </div>

                        {/* Full Conversation Review */}
                        <div className="mt-8 pt-8 border-t border-gray-100">
                            <h3 className="text-xl font-bold text-gray-900 mb-6 flex items-center">
                                <MessageCircle className="w-5 h-5 mr-2 text-indigo-600" />
                                Full Conversation Review
                            </h3>
                            
                            <div className="space-y-6">
                                {messages.map((msg, index) => {
                                    const isUser = msg.role === 'user';
                                    
                                    return (
                                        <div key={msg.id} className="flex flex-col gap-2">
                                            {/* Label */}
                                            <div className={`text-xs font-bold uppercase tracking-wider flex items-center gap-2 ${isUser ? 'justify-end text-indigo-500' : 'justify-start text-gray-400'}`}>
                                                {isUser ? 'You' : 'Coach'}
                                                {msg.audioBase64 && (
                                                    <button 
                                                        onClick={() => handlePlayAudio(msg.audioBase64!, msg.id)}
                                                        className={`p-1 rounded-full hover:bg-gray-100 transition-colors ${playingCorrectionId === msg.id ? 'text-indigo-600 animate-pulse' : 'text-gray-400'}`}
                                                        title="Replay Audio"
                                                    >
                                                        <Volume2 className="w-3 h-3" />
                                                    </button>
                                                )}
                                            </div>

                                            {/* Bubble */}
                                            <div className={`p-4 rounded-xl max-w-[90%] md:max-w-[80%] relative ${
                                                isUser 
                                                ? 'ml-auto bg-indigo-50 text-indigo-900 rounded-tr-none' 
                                                : 'mr-auto bg-gray-50 text-gray-800 rounded-tl-none border border-gray-200'
                                            }`}>
                                                {msg.text}
                                            </div>
                                            
                                            {!isUser && msg.correction && msg.correction !== 'null' && (
                                                <div className="mx-auto w-full max-w-[90%] md:max-w-[80%] bg-green-50 border border-green-200 rounded-lg p-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                                                    <div>
                                                        <div className="text-xs font-bold text-green-700 uppercase mb-1 flex items-center">
                                                            <Award className="w-3 h-3 mr-1" />
                                                            Better way to say it
                                                        </div>
                                                        <div className="text-green-900 font-medium text-lg">"{msg.correction}"</div>
                                                    </div>
                                                    <Button 
                                                        size="sm" 
                                                        variant="ghost" 
                                                        onClick={() => handlePlayCorrection(msg.correction!, `correction-${msg.id}`)}
                                                        disabled={playingCorrectionId !== null}
                                                        className="text-green-700 hover:text-green-900 hover:bg-green-100 flex-shrink-0"
                                                    >
                                                        {playingCorrectionId === `correction-${msg.id}` ? (
                                                            <Loader2 className="w-5 h-5 animate-spin" />
                                                        ) : (
                                                            <>
                                                                <PlayCircle className="w-5 h-5 mr-2" />
                                                                Listen
                                                            </>
                                                        )}
                                                    </Button>
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>

                    <div className="mt-8 pt-6 border-t border-gray-100 sticky bottom-0 bg-white p-4">
                        <Button onClick={reset} size="lg" className="w-full shadow-xl">Start New Session</Button>
                    </div>
                </div>
            </div>
        );
    }

    // --- VIEW: CHAT INTERFACE ---
    return (
        <div className="max-w-3xl mx-auto space-y-6">
            <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 relative">
                <div className="flex justify-between items-center mb-6">
                    <div>
                        <h2 className="text-xl font-bold text-gray-900 flex items-center">
                            <MessageCircle className="w-6 h-6 mr-2 text-teal-600" />
                            Roleplay Arena
                        </h2>
                        <p className="text-gray-500 text-sm">Practice real-life conversations.</p>
                    </div>
                    
                    {messages.length === 0 ? (
                         <div className="flex gap-2">
                            <select 
                               className="p-2 border rounded-lg text-sm outline-none focus:ring-2 focus:ring-teal-500"
                               value={scenario}
                               onChange={(e) => setScenario(e.target.value)}
                            >
                                {SCENARIOS.map(s => <option key={s} value={s}>{s}</option>)}
                            </select>
                            <Button onClick={startScenario} size="sm">Start</Button>
                       </div>
                    ) : (
                        <Button 
                            onClick={handleFinishSession} 
                            variant="danger" 
                            size="sm"
                            disabled={processing}
                            className="bg-red-50 text-red-600 border border-red-200 hover:bg-red-100 hover:border-red-300"
                        >
                            <LogOut className="w-4 h-4 mr-2" />
                            End Session
                        </Button>
                    )}
                </div>

                <div className="bg-gray-50 rounded-xl border border-gray-200 h-[400px] overflow-y-auto p-4 space-y-4 mb-6 relative">
                    {messages.length === 0 ? (
                        <div className="h-full flex flex-col items-center justify-center text-gray-400 space-y-2">
                            <MessageCircle className="w-12 h-12 opacity-20" />
                            <p>Select a scenario and click Start.</p>
                        </div>
                    ) : (
                        messages.map((msg) => (
                            <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                                <div className={`max-w-[80%] rounded-2xl p-4 ${
                                    msg.role === 'user' 
                                    ? 'bg-indigo-600 text-white rounded-tr-none' 
                                    : 'bg-white border border-gray-200 text-gray-800 rounded-tl-none shadow-sm'
                                }`}>
                                    <div className="flex items-center gap-2 mb-1 opacity-70 text-xs font-bold uppercase tracking-wider">
                                        {msg.role === 'user' ? <User className="w-3 h-3"/> : <Bot className="w-3 h-3"/>}
                                        {msg.role === 'user' ? 'You' : 'Coach AI'}
                                    </div>
                                    <p>{msg.text}</p>
                                    
                                    {msg.correction && msg.correction !== 'null' && (
                                        <div className="mt-2 pt-2 border-t border-indigo-100 text-xs text-indigo-700 bg-indigo-50 p-2 rounded flex items-start gap-1">
                                            <span>💡</span>
                                            <div>
                                                <b>Tip:</b> {msg.correction}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        ))
                    )}
                    <div ref={bottomRef} />
                    
                    {/* Processing Overlay inside chat area */}
                    {processing && (
                        <div className="absolute inset-0 bg-white/50 backdrop-blur-sm flex items-center justify-center rounded-xl z-10">
                            <div className="bg-white p-4 rounded-xl shadow-lg border border-gray-200 flex flex-col items-center animate-in zoom-in-95">
                                <div className="flex space-x-2 mb-2">
                                    <div className="w-2 h-2 bg-indigo-600 rounded-full animate-bounce" style={{animationDelay: '0ms'}}></div>
                                    <div className="w-2 h-2 bg-indigo-600 rounded-full animate-bounce" style={{animationDelay: '150ms'}}></div>
                                    <div className="w-2 h-2 bg-indigo-600 rounded-full animate-bounce" style={{animationDelay: '300ms'}}></div>
                                </div>
                                <span className="text-sm font-medium text-gray-600">
                                    {messages.length > 0 && messages[messages.length-1].role === 'user' ? 'Coach is analyzing...' : 'Listening & Thinking...'}
                                </span>
                            </div>
                        </div>
                    )}
                </div>

                <div className="flex justify-center">
                    {messages.length > 0 && !summary && (
                        <div className="w-full max-w-md transition-all duration-300">
                            {/* Key forces component reset on every message change, ensuring Mic button reappears */}
                           <AudioRecorder 
                                key={messages.length}
                                onRecordingComplete={handleUserResponse} 
                                disabled={processing}
                           />
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default RoleplayMode;

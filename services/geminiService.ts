
import { GoogleGenAI, Type } from "@google/genai";
import { AnalysisResult, DrillSession, IntonationPoint, RoleplayMessage, RoleplaySummary } from '../types';

const getGeminiClient = () => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) {
    throw new Error("API Key is missing. Please set process.env.API_KEY.");
  }
  return new GoogleGenAI({ apiKey });
};

// Helper to convert blob to base64
export const blobToBase64 = (blob: Blob): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result as string;
      const base64 = result.split(',')[1];
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
};

const base64ToBytes = (base64: string): Uint8Array => {
  const binString = atob(base64);
  return Uint8Array.from(binString, (m) => m.codePointAt(0)!);
};

const bytesToBase64 = (bytes: Uint8Array): string => {
  let binary = '';
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
};

// Wraps raw PCM data (16-bit, mono) into a WAV container
const pcmToWav = (pcmData: Uint8Array, sampleRate: number = 24000): Uint8Array => {
  const numChannels = 1;
  const byteRate = sampleRate * numChannels * 2; // 2 bytes per sample (16-bit)
  const blockAlign = numChannels * 2;
  const dataSize = pcmData.length;
  const headerSize = 44;
  const totalSize = headerSize + dataSize;

  const buffer = new ArrayBuffer(totalSize);
  const view = new DataView(buffer);

  const writeString = (offset: number, string: string) => {
    for (let i = 0; i < string.length; i++) {
      view.setUint8(offset + i, string.charCodeAt(i));
    }
  };

  // RIFF chunk
  writeString(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true); // ChunkSize
  writeString(8, 'WAVE');

  // fmt sub-chunk
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true); // Subchunk1Size (16 for PCM)
  view.setUint16(20, 1, true); // AudioFormat (1 for PCM)
  view.setUint16(22, numChannels, true); // NumChannels
  view.setUint32(24, sampleRate, true); // SampleRate
  view.setUint32(28, byteRate, true); // ByteRate
  view.setUint16(32, blockAlign, true); // BlockAlign
  view.setUint16(34, 16, true); // BitsPerSample

  // data sub-chunk
  writeString(36, 'data');
  view.setUint32(40, dataSize, true); // Subchunk2Size

  // Copy PCM data
  new Uint8Array(buffer, 44).set(pcmData);

  return new Uint8Array(buffer);
};

export const generateNativeAudio = async (text: string, voiceName: string = 'Kore'): Promise<string> => {
  try {
    const ai = getGeminiClient();
    // Using flash-preview-tts for high quality speech
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-preview-tts",
      contents: [{ parts: [{ text: text }] }],
      config: {
        responseModalities: ["AUDIO"],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: voiceName }, 
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) throw new Error("No audio data returned");

    // The API returns raw PCM. We must convert it to WAV for the browser <audio> tag.
    const pcmBytes = base64ToBytes(base64Audio);
    const wavBytes = pcmToWav(pcmBytes, 24000); // 24kHz is standard for this model
    return bytesToBase64(wavBytes);

  } catch (error) {
    console.error("TTS Error:", error);
    throw error;
  }
};

export const generatePracticeText = async (topic: string, difficulty: string): Promise<string> => {
  const ai = getGeminiClient();
  const prompt = `
    Generate a short paragraph (approx 50-70 words) for English pronunciation practice.
    Topic: ${topic}
    Difficulty Level: ${difficulty}
    
    Instructions:
    1. Ensure the text flows naturally.
    2. Include a mix of sounds suitable for the difficulty level.
    3. Return ONLY the text to be read. Do not include titles, labels, or quotation marks.
  `;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
    });

    return response.text ? response.text.trim() : "Could not generate text. Please try again.";
  } catch (error) {
    console.error("Text Generation Error:", error);
    throw error;
  }
};

export const getCoachAdvice = async (analysis: AnalysisResult): Promise<{ audio: string; text: string }> => {
  const ai = getGeminiClient();
  
  // 1. Generate the coaching script
  const prompt = `
    You are an expert, encouraging, but precise English pronunciation coach.
    Based on this analysis JSON, give the student a 45-second audio summary.
    
    Analysis Data: ${JSON.stringify(analysis)}

    Instructions for your script:
    1. Start with their Overall Score and a positive opening.
    2. Explicitly explain their top "Problem Sounds" or bad habits (found in 'problemSounds' array).
    3. Pick ONE specific error from 'wordDetails' (that is status='error') and explain exactly how to fix the mouth position for that word physically.
    4. End with a short encouraging closer.
    5. Write ONLY the text to be spoken. No markdown, no "Script:" labels.
  `;

  try {
    const scriptResponse = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
    });

    const scriptText = scriptResponse.text || "You did a great job. Keep practicing your problem sounds and focusing on clear articulation.";

    // 2. Convert script to audio using a distinct 'Coach' voice (Fenrir)
    const audio = await generateNativeAudio(scriptText, 'Fenrir');

    return { audio, text: scriptText };

  } catch (error) {
    console.error("Coach Advice Error:", error);
    throw error;
  }
};

export const translateText = async (text: string, targetLanguage: string = 'Russian'): Promise<string> => {
    const ai = getGeminiClient();
    try {
        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: `Translate the following text into natural, professional ${targetLanguage}. Keep the tone encouraging and instructional.\n\nText: "${text}"`
        });
        return response.text || "Translation failed.";
    } catch (error) {
        console.error("Translation Error:", error);
        return "Could not translate text.";
    }
};

// --- FEATURE 1: SMART DRILLS ---
export const generateSmartDrills = async (problemSounds: string[]): Promise<DrillSession> => {
  const ai = getGeminiClient();
  const prompt = `
    Create a set of "Minimal Pair" drills based on these problem sounds: ${problemSounds.join(", ")}.
    If no specific problems are listed, focus on common TH vs S, V vs W, and R vs L errors.
    
    Output JSON:
    {
      "pairs": [
        { 
          "contrast": "V vs W", 
          "wordA": "Vest", 
          "wordB": "West", 
          "instruction": "Top teeth on bottom lip for V. Round lips for W."
        }
      ]
    }
    Generate exactly 4 pairs.
  `;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            pairs: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  contrast: { type: Type.STRING },
                  wordA: { type: Type.STRING },
                  wordB: { type: Type.STRING },
                  instruction: { type: Type.STRING }
                },
                required: ["contrast", "wordA", "wordB", "instruction"]
              }
            }
          }
        }
      }
    });

    if (!response.text) throw new Error("No drills generated");
    return JSON.parse(response.text) as DrillSession;
  } catch (error) {
    console.error("Drill Gen Error:", error);
    throw error;
  }
};

// --- FEATURE 2: INTONATION ---
export const generateIntonationData = async (text: string): Promise<IntonationPoint[]> => {
  const ai = getGeminiClient();
  const prompt = `
    Analyze the text: "${text}".
    Return a JSON array representing the ideal intonation curve.
    For each word, assign a relative pitch value (0-100) and a boolean for stress.
    High pitch usually indicates stress or questions. Low pitch for sentence ends.
    
    Format: [{"word": "Hello", "pitch": 50, "stress": false}, {"word": "World", "pitch": 80, "stress": true}]
  `;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
           type: Type.ARRAY,
           items: {
             type: Type.OBJECT,
             properties: {
               word: { type: Type.STRING },
               pitch: { type: Type.NUMBER },
               stress: { type: Type.BOOLEAN }
             }
           }
        }
      }
    });
    
    return JSON.parse(response.text || "[]");
  } catch (error) {
    console.error("Intonation Error", error);
    return [];
  }
};

// --- FEATURE 4: ROLEPLAY (UPDATED MULTIMODAL) ---
export const processRoleplayWithAudio = async (
  history: RoleplayMessage[], 
  audioBase64: string, 
  scenario: string
): Promise<{ userTranscription: string, aiResponseText: string, correction: string, aiAudioBase64: string }> => {
  
  const ai = getGeminiClient();
  
  // Format history for context
  const conversation = history.map(h => `${h.role === 'user' ? 'Student' : 'Teacher'}: ${h.text}`).join('\n');
  
  const prompt = `
    You are a friendly, helpful English conversation partner in this scenario: "${scenario}".
    
    Previous Conversation:
    ${conversation}
    
    INPUT: The user has just sent an audio message (attached).
    
    TASKS:
    1. Transcribe EXACTLY what the user said in the audio.
    2. Formulate a natural, conversational response (1-2 sentences).
    3. If the user made a grammar or pronunciation mistake, provide a gentle correction.
    
    OUTPUT JSON:
    {
      "userTranscription": "string",
      "aiResponse": "string",
      "correction": "string or null"
    }
  `;

  try {
    // 1. Send Audio + Prompt to Gemini
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: {
        parts: [
          { text: prompt },
          { 
            inlineData: {
              mimeType: "audio/wav", 
              data: audioBase64 
            }
          }
        ]
      },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            userTranscription: { type: Type.STRING },
            aiResponse: { type: Type.STRING },
            correction: { type: Type.STRING }
          },
          required: ["userTranscription", "aiResponse"]
        }
      }
    });

    if (!response.text) throw new Error("No response from AI");
    
    const data = JSON.parse(response.text);

    // 2. Generate Audio for the AI's response text
    const aiAudioBase64 = await generateNativeAudio(data.aiResponse, 'Puck');

    return {
      userTranscription: data.userTranscription,
      aiResponseText: data.aiResponse,
      correction: data.correction,
      aiAudioBase64: aiAudioBase64
    };

  } catch (error) {
    console.error("Roleplay Error:", error);
    throw error;
  }
};

export const endRoleplaySession = async (history: RoleplayMessage[], scenario: string): Promise<RoleplaySummary> => {
  const ai = getGeminiClient();
  const conversation = history.map(h => `${h.role === 'user' ? 'Student' : 'Teacher'}: ${h.text}`).join('\n');

  const prompt = `
    The student has finished a roleplay session: "${scenario}".
    Here is the transcript:
    ${conversation}

    Provide a final structured summary report.
    1. Give a 'feedback' paragraph summarizing how they did.
    2. Analyze the student's grammar and phrasing. List up to 5 major mistakes.
       For each mistake, provide:
       - 'original': The exact text the student said.
       - 'correction': The corrected version.
       - 'explanation': A detailed grammar rule or explanation of why the original was wrong.
       - 'errorType': Short label (e.g. "Tense", "Preposition", "Word Choice").
    3. List 2 actionable tips for next time.
    4. Give a score (0-100) based on fluency and accuracy.
  `;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            feedback: { type: Type.STRING },
            score: { type: Type.NUMBER },
            grammarAnalysis: { 
                type: Type.ARRAY, 
                items: { 
                    type: Type.OBJECT,
                    properties: {
                        original: { type: Type.STRING },
                        correction: { type: Type.STRING },
                        explanation: { type: Type.STRING },
                        errorType: { type: Type.STRING }
                    },
                    required: ["original", "correction", "explanation", "errorType"]
                } 
            },
            tips: { type: Type.ARRAY, items: { type: Type.STRING } }
          },
          required: ["feedback", "score", "grammarAnalysis", "tips"]
        }
      }
    });

    if (!response.text) throw new Error("No summary generated");
    return JSON.parse(response.text) as RoleplaySummary;

  } catch (error) {
    console.error("End Session Error", error);
    throw error;
  }
};

export const analyzePronunciation = async (text: string, audioBase64: string): Promise<AnalysisResult> => {
  const ai = getGeminiClient();

  const prompt = `
    You are an expert English Pronunciation Coach and Phonetic Analyst.
    Task: Analyze the user's audio recording against the target text: "${text}".
    
    CRITICAL INSTRUCTIONS:
    1. Pass the "usually test": Detect subtle errors in words like "usually", "vision", "measure" (the /ʒ/ sound). Common error: replacing /ʒ/ with /r/ (e.g., "usually" -> "yuer-ly").
    2. Detect: Phoneme substitutions, Omissions (especially possessive 's', past tense 'ed'), and Vowel Insertions (e.g., "sift" -> "sif-tuh").
    3. Feedback Style: PRESCRIPTIVE and PHYSICAL. Do NOT use IPA (International Phonetic Alphabet). Use standard letters.
       - Bad: "You used /v/ instead of /w/."
       - Good: "You bit your lip. Round your lips like you are blowing out a candle instead."
    4. Output must be valid JSON matching the schema provided.
    5. 'categories' field: Organize specific feedback into exactly these three categories:
       - "Problem Sounds"
       - "Flow & Linking"
       - "Rhythm & Intonation"
       Each issue in the category should be a detailed string starting with the topic (e.g., "V vs W: You said 'sew-en' instead of 'seven'...").

    SCORING:
    - overallScore: 0-100 (weighted average).
    - phonemeAccuracy: 0-100 (individual sounds).
    - linkingScore: 0-100 (flow, rhythm, connecting words).
    
    For each word in the text, determine if it was correct, error, omitted, or inserted.
  `;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: {
        parts: [
          { text: prompt },
          {
            inlineData: {
              mimeType: "audio/wav", 
              data: audioBase64
            }
          }
        ]
      },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            overallScore: { type: Type.NUMBER },
            phonemeAccuracy: { type: Type.NUMBER },
            linkingScore: { type: Type.NUMBER },
            problemSounds: { 
              type: Type.ARRAY, 
              items: { type: Type.STRING },
              description: "List of major recurrent bad habits, e.g., 'Replacing TH with D'"
            },
            practiceList: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "List of individual words that were mispronounced"
            },
            categories: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  category: { type: Type.STRING, description: "Problem Sounds, Flow & Linking, or Rhythm & Intonation" },
                  issues: { 
                      type: Type.ARRAY, 
                      items: { type: Type.STRING },
                      description: "Detailed feedback strings. E.g. 'The ZH sound: You replaced this with R...'"
                  }
                }
              }
            },
            wordDetails: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  word: { type: Type.STRING },
                  originalIndex: { type: Type.INTEGER },
                  status: { type: Type.STRING, enum: ["correct", "error", "omitted", "inserted"] },
                  userPronunciation: { type: Type.STRING, description: "Phonetic approximation using standard letters of what user said" },
                  mistakeType: { type: Type.STRING },
                  specificFeedback: { type: Type.STRING, description: "Physical instruction on how to fix it, NO IPA." }
                },
                required: ["word", "status"]
              }
            }
          },
          required: ["overallScore", "phonemeAccuracy", "linkingScore", "problemSounds", "wordDetails", "categories", "practiceList"]
        }
      }
    });

    if (!response.text) {
      throw new Error("No analysis received from Gemini.");
    }

    const result = JSON.parse(response.text) as AnalysisResult;
    result.timestamp = new Date().toISOString();
    return result;
  } catch (error) {
    console.error("Analysis Error:", error);
    throw error;
  }
};

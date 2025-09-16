import React, { useState, useRef, useEffect, memo, createContext, useContext } from 'react';
import { createRoot } from 'react-dom/client';
import { GoogleGenAI } from "@google/genai";
import { gsap } from "gsap";

declare const pdfjsLib: any; // Global for pdf.js from CDN
declare const marked: any; // Global for marked.js from CDN

const API_KEY = process.env.API_KEY;
const ai = new GoogleGenAI({ apiKey: API_KEY });

// --- UTILS ---
const toBase64 = (file: File): Promise<string> => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve((reader.result as string).split(',')[1]);
    reader.onerror = error => reject(error);
});

// --- RENDERER ---
const MarkdownRenderer = ({ content }: { content: string }) => {
    const htmlContent = marked.parse(content || '');
    return <div className="markdown-content" dangerouslySetInnerHTML={{ __html: htmlContent }} />;
};

// --- THEME CONTEXT ---
type Theme = 'light' | 'dark';
const ThemeContext = createContext<{ theme: Theme; toggleTheme: () => void; }>({
    theme: 'light',
    toggleTheme: () => {},
});
const useTheme = () => useContext(ThemeContext);

const ThemeProvider = ({ children }: { children: React.ReactNode }) => {
    const [theme, setTheme] = useState<Theme>('light');
    useEffect(() => {
        document.body.className = `${theme}-theme`;
    }, [theme]);
    const toggleTheme = () => setTheme(prev => (prev === 'light' ? 'dark' : 'light'));
    return <ThemeContext.Provider value={{ theme, toggleTheme }}>{children}</ThemeContext.Provider>;
};

// --- ICONS ---
const Icon = ({ id }: { id: string }) => (
    <svg><use href={`#icon-${id}`} /></svg>
);

// --- USER INFO POPUP ---
const UserInfoPopup = ({ onSubmit }: { onSubmit: (name: string, email: string) => void }) => {
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [emailError, setEmailError] = useState('');
    const popupRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        gsap.from(popupRef.current, {
            opacity: 0,
            scale: 0.9,
            duration: 0.5,
            ease: 'power3.out'
        });
    }, []);
    
    const validateEmail = (email: string) => {
        const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return re.test(String(email).toLowerCase());
    }

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!validateEmail(email)) {
            setEmailError('Please enter a valid and working email address.');
            return;
        }
        setEmailError('');
        onSubmit(name, email);
    };

    return (
        <div className="popup-overlay">
            <div className="popup-content" ref={popupRef}>
                <h2>Welcome to Clinix VCare AI</h2>
                <p>Your personal AI health assistant. Please enter your details to get started.</p>
                <form onSubmit={handleSubmit}>
                    <input
                        type="text"
                        className="styled-input"
                        placeholder="Your Name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        required
                    />
                    <input
                        type="email"
                        className="styled-input"
                        placeholder="Your Email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                    />
                    {emailError && <p className="error-message">{emailError}</p>}
                    <button type="submit" className="styled-button">Continue</button>
                </form>
            </div>
        </div>
    );
};

// --- DASHBOARD ---
const Dashboard = ({ changeView }: { changeView: (view: View) => void }) => {
    const el = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (el.current) {
            gsap.from(el.current.children, {
                opacity: 0,
                y: 30,
                stagger: 0.05,
                duration: 0.5,
                ease: 'power3.out'
            });
        }
    }, []);

    const features = [
        { view: 'qna', icon: 'qna', title: 'Health Q&A', desc: 'Ask our AI any health question for quick, informative answers.' },
        { view: 'symptoms', icon: 'symptoms', title: 'Symptom Checker', desc: 'Describe your symptoms to get an AI-powered analysis of potential conditions.' },
        { view: 'summarizer', icon: 'summarizer', title: 'Report Summarizer', desc: 'Upload a medical report for a quick, detailed summary.' },
        { view: 'diet', icon: 'diet', title: 'AI Diet Planner', desc: 'Get a personalized weekly meal plan based on your health goals.' },
        { view: 'fitness', icon: 'fitness', title: 'AI Fitness Coach', desc: 'Generate a custom workout routine tailored to your fitness level.' },
        { view: 'medication', icon: 'medication', title: 'Know Your Medicine', desc: 'Get easy-to-understand information about any medication.' },
        { view: 'decoder', icon: 'decoder', title: 'Medical Term Decoder', desc: 'Simplify complex medical jargon into plain language.' },
        { view: 'settings', icon: 'settings', title: 'Settings', desc: 'Customize your experience and switch between themes.' }
    ];

    return (
        <div ref={el} className="dashboard-grid">
            {features.map(f => (
                <div key={f.view} className={`feature-card ${f.view}`} onClick={() => changeView(f.view as View)}>
                    <div className="feature-icon-wrapper">
                        <Icon id={f.icon} />
                    </div>
                    <h3>{f.title}</h3>
                    <p>{f.desc}</p>
                </div>
            ))}
        </div>
    );
};


// --- HEALTH Q&A ---
type ChatMessage = { role: 'user' | 'model'; text: string; };
const MemoizedChatMessage = memo(({ msg }: { msg: ChatMessage }) => {
    const el = useRef<HTMLDivElement>(null);
    useEffect(() => {
        gsap.fromTo(el.current,
            { opacity: 0, y: 20, x: msg.role === 'user' ? 20 : -20 },
            { opacity: 1, y: 0, x: 0, duration: 0.5, ease: "power3.out" }
        );
    }, [msg.role]);
    return <div ref={el} className={`chat-message ${msg.role}`}><MarkdownRenderer content={msg.text} /></div>;
});

const HealthQnA = () => {
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [input, setInput] = useState('');
    const [loading, setLoading] = useState(false);
    const chatHistoryRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (chatHistoryRef.current) {
            chatHistoryRef.current.scrollTop = chatHistoryRef.current.scrollHeight;
        }
    }, [messages]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!input.trim() || loading) return;

        const userMessage: ChatMessage = { role: 'user', text: input };
        setMessages(prev => [...prev, userMessage]);
        setInput('');
        setLoading(true);

        try {
            const response = await ai.models.generateContent({
                model: 'gemini-2.5-flash',
                contents: messages.map(m => ({
                    role: m.role,
                    parts: [{ text: m.text }]
                })).concat([{ role: "user", parts: [{ text: input }] }]),
                config: {
                    systemInstruction: `You are a helpful AI assistant for a healthcare app called Clinix VCare AI. Provide general health information. You are not a doctor and you must always advise users to consult a healthcare professional for medical advice, diagnosis, or treatment. Do not provide any diagnostic or treatment advice. Keep your tone supportive and informative. Format your response using Markdown for clarity, including headings, lists, and bold text where appropriate. Do not use emojis.`
                }
            });
            const modelMessage: ChatMessage = { role: 'model', text: response.text };
            setMessages(prev => [...prev, modelMessage]);
        } catch (error) {
            console.error(error);
            setMessages(prev => [...prev, { role: 'model', text: 'Sorry, an error occurred.' }]);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="chat-container">
            <div className="chat-history" ref={chatHistoryRef}>
                {messages.length === 0 && <div className="disclaimer">Welcome to Health Q&A! Ask me anything about health. Remember, I am an AI, not a doctor.</div>}
                {messages.map((msg, index) => <MemoizedChatMessage key={index} msg={msg} />)}
                {loading && <div className="loading-spinner" style={{height: "60px"}}><div className="spinner"></div></div>}
            </div>
            <form onSubmit={handleSubmit} className="chat-input-form">
                <textarea
                    className="styled-textarea"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder="Ask a health question..."
                    rows={1}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSubmit(e); }
                    }}
                />
                <button type="submit" className="send-button" disabled={loading || !input.trim()}><Icon id="send" /></button>
            </form>
        </div>
    );
};

// --- SYMPTOM CHECKER ---
const SymptomChecker = () => {
    const [symptoms, setSymptoms] = useState('');
    const [result, setResult] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const resultRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if(result && resultRef.current) {
            gsap.from(resultRef.current, {
                opacity: 0, y: 20, ease: 'power3.out', duration: 0.5
            });
        }
    }, [result]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!symptoms.trim() || loading) return;
        setLoading(true);
        setResult(null);
        setError(null);

        try {
            const response = await ai.models.generateContent({
                model: 'gemini-2.5-flash',
                contents: `Analyze the following symptoms and provide a potential analysis. Symptoms: "${symptoms}"`,
                config: {
                    systemInstruction: `You are an AI symptom checker. Analyze the user's symptoms and provide a structured analysis in Markdown format. The structure should include: 
1. A "Potential Conditions" section with a list of possibilities.
2. A "Detailed Explanations" section describing each condition briefly.
3. A "Recommendations" section with general advice (e.g., rest, hydration, when to see a doctor).
Do not provide a diagnosis. Start the response directly with the Markdown content. Do not include your own disclaimer. Do not use emojis.`
                }
            });
            setResult(response.text);
        } catch (error) {
            console.error("Symptom checker error:", error);
            setError("Sorry, I couldn't process that. Please try rephrasing your symptoms.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="feature-container">
            <form onSubmit={handleSubmit} className="chat-input-form" style={{border: 'none', padding: 0, marginBottom: '25px'}}>
                <textarea
                    className="styled-textarea"
                    value={symptoms}
                    onChange={(e) => setSymptoms(e.target.value)}
                    placeholder="e.g., 'sore throat, headache, and slight fever for two days'"
                    rows={3}
                />
                <button type="submit" className="styled-button" disabled={loading || !symptoms.trim()}>Analyze</button>
            </form>

            {loading && <div className="loading-spinner"><div className="spinner"></div></div>}
            
            {(result || error) && (
                 <div ref={resultRef}>
                    <div className="disclaimer">
                        <strong>Disclaimer:</strong> This is an AI-generated analysis and not a medical diagnosis. Please consult a healthcare professional for accurate advice.
                    </div>
                    {error && <div className="disclaimer">{error}</div>}
                    {result && <MarkdownRenderer content={result} />}
                </div>
            )}
        </div>
    );
};


// --- REPORT SUMMARIZER ---
const Summarizer = () => {
    const [text, setText] = useState('');
    const [images, setImages] = useState<{ b64: string, mime: string, url: string }[] | null>(null);
    const [isCameraOn, setIsCameraOn] = useState(false);
    const [summary, setSummary] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const [isPdfProcessing, setIsPdfProcessing] = useState(false);
    const [fileError, setFileError] = useState<string | null>(null);
    const videoRef = useRef<HTMLVideoElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const resultRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (typeof pdfjsLib !== 'undefined') {
          pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/2.16.105/pdf.worker.min.js`;
        }
        return () => { // Cleanup: stop camera when component unmounts
            if (videoRef.current && videoRef.current.srcObject) {
                (videoRef.current.srcObject as MediaStream).getTracks().forEach(track => track.stop());
            }
        };
    }, []);

     useEffect(() => {
        if(summary && resultRef.current) {
            gsap.from(resultRef.current, {
                opacity: 0, y: 20, ease: 'power3.out', duration: 0.5
            });
        }
    }, [summary]);

    const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;

        setFileError(null);
        setImages(null);

        if (file.type.startsWith('image/')) {
            const b64 = await toBase64(file);
            setImages([{ b64, mime: file.type, url: URL.createObjectURL(file) }]);
        } else if (file.type === 'application/pdf') {
            setIsPdfProcessing(true);
            const reader = new FileReader();
            reader.onload = async (e) => {
                try {
                    const typedarray = new Uint8Array(e.target?.result as ArrayBuffer);
                    const pdf = await pdfjsLib.getDocument(typedarray).promise;
                    const canvas = canvasRef.current!;
                    const context = canvas.getContext('2d')!;
                    const pageImages: { b64: string; mime: string; url: string; }[] = [];

                    for (let i = 1; i <= pdf.numPages; i++) {
                        const page = await pdf.getPage(i);
                        const viewport = page.getViewport({ scale: 2.0 });
                        canvas.height = viewport.height;
                        canvas.width = viewport.width;
                        await page.render({ canvasContext: context, viewport }).promise;
                        const dataUrl = canvas.toDataURL('image/jpeg');
                        const b64 = dataUrl.split(',')[1];
                        pageImages.push({ b64, mime: 'image/jpeg', url: dataUrl });
                    }
                    setImages(pageImages);

                } catch (error) {
                    console.error("Error processing PDF:", error);
                    setFileError("Could not process PDF. It might be corrupted or protected.");
                } finally {
                    setIsPdfProcessing(false);
                }
            };
            reader.readAsArrayBuffer(file);
        } else {
            setFileError("Unsupported file type. Please upload an image or PDF file.");
        }
        if (fileInputRef.current) fileInputRef.current.value = "";
    };

    const startCamera = async () => {
        setFileError(null);
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
            if (videoRef.current) {
                videoRef.current.srcObject = stream;
            }
            setImages(null);
            setIsCameraOn(true);
        } catch (err) {
            console.error("Error accessing camera:", err);
            setFileError("Could not access camera. Please grant permission.");
        }
    };

    const captureImage = () => {
        if (videoRef.current && canvasRef.current) {
            const context = canvasRef.current.getContext('2d');
            canvasRef.current.width = videoRef.current.videoWidth;
            canvasRef.current.height = videoRef.current.videoHeight;
            context?.drawImage(videoRef.current, 0, 0, videoRef.current.videoWidth, videoRef.current.videoHeight);
            const dataUrl = canvasRef.current.toDataURL('image/jpeg');
            const b64 = dataUrl.split(',')[1];
            setImages([{ b64, mime: 'image/jpeg', url: dataUrl }]);
            (videoRef.current.srcObject as MediaStream).getTracks().forEach(track => track.stop());
            setIsCameraOn(false);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if ((!text.trim() && !images) || loading) return;
        setLoading(true);
        setSummary(null);

        const reportAnalysisInstruction = `You are a medical report analysis AI. Your task is to analyze the provided medical report and generate a detailed, structured summary in Markdown format. Adhere strictly to the following structure and formatting guidelines. The content should change based on the report, but the format must be consistent.

# Detailed Analysis of Health Report

### Normal / Healthy Findings
* *Category*
  * Metric: *Value* (Normal: Range)
    → *Conclusion*.
(Repeat for all normal findings)

---

### Abnormal / Areas of Concern
1. *Concern Title*
   * Metric: *Value* (High/Low; ref Range)
     → *Interpretation*.
     ❗ *Symptoms or implications*.
(Repeat for all abnormal findings)

---

# Conclusions
* One-sentence summary of overall health status.
* The *key problems* are:
  1. *Problem 1*
  2. *Problem 2*
(Bulleted list of primary issues)
* Concluding sentence on manageability.

---

# Action Plan (Recommendations)
### 1. Topic (e.g., Thyroid Health)
* Actionable advice 1.
* Actionable advice 2.

### 2. Topic (e.g., Vitamin Deficiency)
* Actionable advice 1.
* Actionable advice 2.
(Repeat for all necessary action areas)

---

*Final Note*:
A concluding paragraph summarizing the long-term outlook and importance of the action plan.

**IMPORTANT RULES:**
- Use Markdown for all formatting (headings, lists, bold, italics, horizontal rules).
- Be objective and extract data accurately from the report.
- The content MUST be based on the provided report images/text.
- **DO NOT USE ANY EMOJIS.**
- Start the response directly with the main heading. Do not add any preamble or your own disclaimer.
`;
        
        try {
            const parts: any[] = [];
            if (images) {
                images.forEach(img => {
                    parts.push({ inlineData: { data: img.b64, mimeType: img.mime } });
                });
            }
            const userText = `Analyze the attached medical document (${images?.length || 0} pages). Additional context from user: ${text}`;
            parts.push({ text: userText });

            const response = await ai.models.generateContent({
                model: 'gemini-2.5-flash',
                contents: { parts },
                config: {
                    systemInstruction: reportAnalysisInstruction
                }
            });
            setSummary(response.text);
        } catch (error) {
            console.error("Summarizer error:", error);
            setSummary("### Error\n\nSorry, I couldn't process the document. It might be unreadable or the request failed. Please try again.");
        } finally {
            setLoading(false);
        }
    };
    
    return (
        <div className="feature-container">
            <div className="summarizer-input-area">
                <div className="image-input-column">
                    <div className="image-input-container">
                        {isPdfProcessing && (
                            <div className="pdf-processing-overlay">
                                <div className="spinner"></div>
                            </div>
                        )}
                        {isCameraOn ? (
                            <div className="camera-view">
                                <video ref={videoRef} autoPlay playsInline muted></video>
                                <button onClick={captureImage} className="styled-button capture-btn">Capture</button>
                            </div>
                        ) : images ? (
                            <div className="image-preview" onClick={() => { setFileError(null); fileInputRef.current?.click(); }}>
                                <img src={images[0].url} alt="Uploaded preview" />
                                {images.length > 1 && (
                                    <div className="page-count-badge">{images.length} Pages</div>
                                )}
                            </div>
                        ) : (
                            <div className="upload-placeholder">
                                <button onClick={() => fileInputRef.current?.click()} className="upload-btn primary">
                                    <Icon id="upload"/>
                                    <span>Upload File</span>
                                </button>
                                <span className="upload-hint">PNG, JPG, or PDF</span>
                                <div className="or-divider"><span>or</span></div>
                                <button onClick={startCamera} className="upload-btn secondary">
                                    <Icon id="camera"/>
                                    <span>Use Camera</span>
                                </button>
                                <input type="file" ref={fileInputRef} onChange={handleFileChange} accept="image/*,application/pdf" style={{ display: 'none' }} />
                            </div>
                        )}
                        <canvas ref={canvasRef} style={{ display: 'none' }} />
                    </div>
                    {fileError && <p className="file-error-message">{fileError}</p>}
                </div>
                <form onSubmit={handleSubmit} className="summarizer-form">
                    <textarea
                        className="styled-textarea"
                        value={text}
                        onChange={(e) => setText(e.target.value)}
                        placeholder="Or add any additional context or text from the report here..."
                        rows={6}
                    />
                    <button type="submit" className="styled-button" disabled={loading || (!text.trim() && !images)}>Summarize</button>
                </form>
            </div>
             {loading && <div className="loading-spinner"><div className="spinner"></div></div>}
             {summary && (
                <div ref={resultRef}>
                    <div className="disclaimer">
                        <strong>Disclaimer:</strong> This is an AI-generated summary and not a medical interpretation. Consult a healthcare professional for advice.
                    </div>
                     <MarkdownRenderer content={summary} />
                </div>
             )}
        </div>
    );
};

// --- DIET PLANNER ---
const DietPlanner = () => {
    const [goal, setGoal] = useState('');
    const [preferences, setPreferences] = useState('');
    const [result, setResult] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!goal.trim()) return;
        setLoading(true);
        setResult(null);
        const prompt = `Create a 7-day diet plan for the goal of "${goal}". 
        Dietary preferences or restrictions: "${preferences || 'none'}".
        The plan should be healthy, balanced, and varied. 
        Format the response in Markdown with a clear structure for each day, including Breakfast, Lunch, Dinner, and Snacks.
        Provide estimated calorie counts for each meal. Do not use emojis.`;

        try {
            const response = await ai.models.generateContent({ model: 'gemini-2.5-flash', contents: prompt });
            setResult(response.text);
        } catch (error) {
            console.error("Diet planner error:", error);
            setResult("Sorry, I couldn't generate a diet plan. Please try again.");
        } finally {
            setLoading(false);
        }
    };
    
    return (
        <div className="feature-container">
            <form onSubmit={handleSubmit}>
                <div className="form-grid">
                    <div className="form-group">
                        <label htmlFor="goal">Primary Goal</label>
                        <input
                            type="text"
                            id="goal"
                            value={goal}
                            onChange={e => setGoal(e.target.value)}
                            className="styled-input"
                            placeholder="e.g., Weight Loss, Muscle Gain"
                            required
                        />
                    </div>
                </div>
                <div className="form-group" style={{marginBottom: '20px'}}>
                    <label htmlFor="preferences">Preferences / Restrictions</label>
                    <textarea
                        id="preferences"
                        className="styled-textarea"
                        value={preferences}
                        onChange={(e) => setPreferences(e.target.value)}
                        placeholder="e.g., vegetarian, no nuts, gluten-free"
                        rows={3}
                    />
                </div>
                <button type="submit" className="styled-button" disabled={loading || !goal.trim()}>Generate Plan</button>
            </form>
            {loading && <div className="loading-spinner"><div className="spinner"></div></div>}
            {result && (
                 <div>
                    <div className="disclaimer" style={{marginTop: '25px'}}>
                        <strong>Disclaimer:</strong> This is an AI-generated diet plan. Consult with a nutritionist or doctor before starting any new diet.
                    </div>
                    <MarkdownRenderer content={result} />
                </div>
            )}
        </div>
    );
};

// --- FITNESS COACH ---
const FitnessCoach = () => {
    const [goal, setGoal] = useState('');
    const [level, setLevel] = useState('beginner');
    const [equipment, setEquipment] = useState('');
    const [result, setResult] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!goal.trim()) return;
        setLoading(true);
        setResult(null);
        const prompt = `Create a workout plan.
        - Fitness Goal: ${goal}
        - Experience Level: ${level}
        - Available Equipment: ${equipment || 'Bodyweight only'}
        Structure the response in Markdown with sections for Warm-up, Main Workout (with exercises, sets, reps), and Cool-down. Provide brief instructions for each exercise. Do not use emojis.`;

        try {
            const response = await ai.models.generateContent({ model: 'gemini-2.5-flash', contents: prompt });
            setResult(response.text);
        } catch (error) {
            console.error("Fitness coach error:", error);
            setResult("Sorry, I couldn't generate a workout. Please try again.");
        } finally {
            setLoading(false);
        }
    };
    
    return (
        <div className="feature-container">
            <form onSubmit={handleSubmit}>
                 <div className="form-grid">
                    <div className="form-group">
                        <label htmlFor="goal">Fitness Goal</label>
                        <input
                            type="text"
                            id="goal"
                            className="styled-input"
                            value={goal}
                            onChange={(e) => setGoal(e.target.value)}
                            placeholder="e.g., Build Strength, Improve Endurance"
                            required
                        />
                    </div>
                     <div className="form-group">
                        <label htmlFor="level">Experience Level</label>
                        <select id="level" value={level} onChange={e => setLevel(e.target.value)} className="styled-input">
                            <option value="beginner">Beginner</option>
                            <option value="intermediate">Intermediate</option>
                            <option value="advanced">Advanced</option>
                        </select>
                    </div>
                </div>
                 <div className="form-group" style={{marginBottom: '20px'}}>
                    <label htmlFor="equipment">Available Equipment</label>
                    <input
                        id="equipment"
                        className="styled-input"
                        value={equipment}
                        onChange={(e) => setEquipment(e.target.value)}
                        placeholder="e.g., dumbbells, resistance bands, or leave blank for bodyweight"
                    />
                </div>
                <button type="submit" className="styled-button" disabled={loading || !goal.trim()}>Generate Workout</button>
            </form>
             {loading && <div className="loading-spinner"><div className="spinner"></div></div>}
            {result && (
                 <div>
                    <div className="disclaimer" style={{marginTop: '25px'}}>
                        <strong>Disclaimer:</strong> This is an AI-generated workout. Consult with a fitness professional to ensure proper form and safety.
                    </div>
                    <MarkdownRenderer content={result} />
                </div>
            )}
        </div>
    );
};

// --- GENERIC AI TOOL COMPONENT ---
const GenericAITool = ({ title, placeholder, systemInstruction, disclaimer }: { title: string; placeholder: string; systemInstruction: string; disclaimer: string }) => {
    const [input, setInput] = useState('');
    const [result, setResult] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!input.trim() || loading) return;
        setLoading(true);
        setResult(null);

        try {
            const response = await ai.models.generateContent({
                model: 'gemini-2.5-flash',
                contents: input,
                config: { systemInstruction }
            });
            setResult(response.text);
        } catch (error) {
            console.error(`${title} error:`, error);
            setResult("Sorry, an error occurred. Please try again.");
        } finally {
            setLoading(false);
        }
    };
    
    return (
        <div className="feature-container">
            <form onSubmit={handleSubmit} className="chat-input-form" style={{border: 'none', padding: 0, marginBottom: '25px'}}>
                <textarea
                    className="styled-textarea"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder={placeholder}
                    rows={3}
                />
                <button type="submit" className="styled-button" disabled={loading || !input.trim()}>{title}</button>
            </form>

            {loading && <div className="loading-spinner"><div className="spinner"></div></div>}
            
            {result && (
                 <div>
                    <div className="disclaimer">
                        <strong>Disclaimer:</strong> {disclaimer}
                    </div>
                    <MarkdownRenderer content={result} />
                </div>
            )}
        </div>
    );
};


// --- SETTINGS ---
const Settings = () => {
    const { theme, toggleTheme } = useTheme();
    return (
        <div className="settings-container">
            <div className="setting-item">
                <div>
                    <h4>Dark Mode</h4>
                    <p>Switch between light and dark themes.</p>
                </div>
                <label className="theme-toggle-switch">
                    <input type="checkbox" onChange={toggleTheme} checked={theme === 'dark'} />
                    <span className="slider"></span>
                </label>
            </div>
            <div className="setting-item-info">
                <h4>Help Center</h4>
                <p>Welcome to Clinix VCare AI! Use the sidebar to navigate between features like the Health Q&A, Symptom Checker, and more. For the Report Summarizer, you can upload an image, a PDF, or use your camera. All AI-generated information should be considered supplementary and not a replacement for professional medical advice.</p>
            </div>
             <div className="setting-item-info about-creator">
                <h4>About the Creator</h4>
                <p>This application is a testament to the passion and expertise of its creator, <strong>Shreyansh Singh</strong>. Meticulously designed and developed, Clinix VCare AI showcases a deep understanding of user experience, cutting-edge AI integration, and a commitment to building helpful, accessible technology.</p>
            </div>
        </div>
    );
};


// --- APP ---
type View = 'dashboard' | 'qna' | 'symptoms' | 'summarizer' | 'diet' | 'fitness' | 'medication' | 'decoder' | 'settings';
const viewConfig = {
    dashboard: { title: "Dashboard", Component: Dashboard, icon: 'dashboard' },
    qna: { title: "Health Q&A", Component: HealthQnA, icon: 'qna' },
    symptoms: { title: "Symptom Checker", Component: SymptomChecker, icon: 'symptoms' },
    summarizer: { title: "Report Summarizer", Component: Summarizer, icon: 'summarizer' },
    diet: { title: "AI Diet Planner", Component: DietPlanner, icon: 'diet'},
    fitness: { title: "AI Fitness Coach", Component: FitnessCoach, icon: 'fitness'},
    medication: { 
        title: "Know Your Medicine", 
        icon: 'medication',
        Component: () => <GenericAITool 
            title="Get Details"
            placeholder="Enter a medication name or formula (e.g., Paracetamol)"
            systemInstruction="You are a medication information AI assistant. For the given medication name or formula, provide a detailed guide structured in Markdown. The guide must include the following sections with level 2 headings (##): 'Overview', 'Uses and benefits', 'Side effects', 'How to use', 'How drug works', 'Safety advice', and 'Missed dose'. Be comprehensive and clear in simple language. Do not give medical advice. Start the response directly with the medication name as a level 1 heading (# Medication Name). Do not use emojis."
            disclaimer="This is AI-generated information and not a substitute for professional medical advice. Always consult your doctor or pharmacist."
        />
    },
    decoder: { 
        title: "Medical Term Decoder", 
        icon: 'decoder',
        Component: () => <GenericAITool 
            title="Decode"
            placeholder="Enter a complex medical term or phrase..."
            systemInstruction="You are a medical jargon decoder. Explain the user's provided medical term or phrase in simple, plain, easy-to-understand language. Be concise and clear. Do not use emojis."
            disclaimer="This AI-powered explanation is for informational purposes only. Consult a healthcare professional for medical questions."
        />
    },
    settings: { title: "Settings", Component: Settings, icon: 'settings' },
};

const App = () => {
    const [activeView, setActiveView] = useState<View>('dashboard');
    const [showPopup, setShowPopup] = useState(false);
    const [userName, setUserName] = useState<string | null>(null);
    const [isMobileSidebarOpen, setMobileSidebarOpen] = useState(false);
    const appContainerRef = useRef<HTMLDivElement>(null);
    const contentBodyRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const preloader = document.getElementById('preloader')!;
        gsap.to(preloader, {
            y: "-100%", ease: "power3.inOut", duration: 0.8, delay: 1,
            onComplete: () => {
                preloader.style.display = 'none';
                gsap.to(appContainerRef.current, { opacity: 1, duration: 0.5 });
                gsap.from(".sidebar", { x: "-100%", duration: 1, ease: "power3.out" });
                gsap.from(".main-content", { opacity: 0, y: 30, duration: 1, ease: "power3.out" });
                gsap.to(".nav-item", { opacity: 1, y: 0, duration: 0.5, stagger: 0.05, ease: "power3.out", delay: 0.5 });
                setShowPopup(true);
            }
        });
    }, []);

    const handlePopupSubmit = (name: string, email: string) => {
        setUserName(name);
        setShowPopup(false);
        // Email is collected, can be stored or used as needed
    };

    const changeView = (view: View) => {
        if (activeView === view || !contentBodyRef.current) return;
        setMobileSidebarOpen(false); // Close sidebar on mobile
        gsap.to(contentBodyRef.current.children, {
            opacity: 0, y: -20, duration: 0.3, ease: 'power2.in',
            onComplete: () => setActiveView(view)
        });
    };

    const RenderedComponent = viewConfig[activeView].Component;
    
    useEffect(() => {
        if(contentBodyRef.current?.children.length) {
            gsap.from(contentBodyRef.current.children, {
                opacity: 0, y: 20, duration: 0.4, ease: 'power2.out', delay: 0.3
            });
        }
    }, [activeView]);
    
    return (
        <ThemeProvider>
            {showPopup && <UserInfoPopup onSubmit={handlePopupSubmit} />}
            {isMobileSidebarOpen && <div className="mobile-overlay" onClick={() => setMobileSidebarOpen(false)}></div>}
            <div className="app-container" ref={appContainerRef}>
                <aside className={`sidebar ${isMobileSidebarOpen ? 'mobile-open' : ''}`}>
                    <div className="sidebar-header">
                        <h1>Clinix VCare AI</h1>
                        <p>Your Health. Our Intelligence.</p>
                         <button className="sidebar-close-btn" onClick={() => setMobileSidebarOpen(false)}>
                            <Icon id="close" />
                        </button>
                    </div>
                    <nav>
                        <ul className="sidebar-nav">
                            {(Object.keys(viewConfig) as View[]).map(view => (
                                <li key={view} className={`nav-item ${activeView === view ? 'active' : ''}`} onClick={() => changeView(view)}>
                                    <Icon id={viewConfig[view].icon} />
                                    <span>{viewConfig[view].title}</span>
                                </li>
                            ))}
                        </ul>
                    </nav>
                </aside>
                <main className="main-content">
                    <header className="content-header">
                        <button className="menu-toggle" onClick={() => setMobileSidebarOpen(true)}>
                            <Icon id="menu" />
                        </button>
                        <h2>{activeView === 'dashboard' && userName ? `Welcome, ${userName}!` : viewConfig[activeView].title}</h2>
                    </header>
                    <div className="content-body" ref={contentBodyRef}>
                        <RenderedComponent changeView={changeView} />
                    </div>
                </main>
            </div>
        </ThemeProvider>
    );
};

const container = document.getElementById('root');
const root = createRoot(container!);
root.render(<App />);
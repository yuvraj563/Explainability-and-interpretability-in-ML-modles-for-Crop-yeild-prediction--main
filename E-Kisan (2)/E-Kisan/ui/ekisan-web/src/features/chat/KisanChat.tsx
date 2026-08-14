
import { useState, useRef, useEffect } from 'react';
import { Send, Bot, Volume2, Mic, Languages, Loader2, Sparkles, Trash2 } from 'lucide-react';
import { motion } from 'framer-motion';

const API_URL = "http://localhost:8001";

interface Message {
    id: string;
    text: string;
    sender: 'user' | 'bot';
    timestamp: Date;
}

const LANGUAGES = [
    { code: 'en', name: 'English', label: 'English' },
    { code: 'hi', name: 'Hindi', label: 'हिन्दी' },
    { code: 'mr', name: 'Marathi', label: 'मराठी' },
    { code: 'ta', name: 'Tamil', label: 'தமிழ்' },
    { code: 'te', name: 'Telugu', label: 'తెలుగు' },
    { code: 'gu', name: 'Gujarati', label: 'ગુજરાતી' },
    { code: 'kn', name: 'Kannada', label: 'ಕನ್ನಡ' },
    { code: 'bn', name: 'Bengali', label: 'বাংলা' },
    { code: 'pa', name: 'Punjabi', label: 'ਪੰਜਾਬੀ' },
    { code: 'or', name: 'Odia', label: 'ଓଡ଼ିଆ' },
    { code: 'ml', name: 'Malayalam', label: 'മലയാളം' },
];

export function KisanChat() {
    const [messages, setMessages] = useState<Message[]>([
        {
            id: '1',
            text: "Namaste! 🙏 I'm KrishiMitra, your farming assistant. Tell me about your crop or ask me anything about farming!",
            sender: 'bot',
            timestamp: new Date()
        }
    ]);
    const [input, setInput] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [selectedLang, setSelectedLang] = useState(LANGUAGES[0]);
    const [isListening, setIsListening] = useState(false);
    const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
    const [isLangMenuOpen, setIsLangMenuOpen] = useState(false);
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const langMenuRef = useRef<HTMLDivElement>(null);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    };

    useEffect(() => {
        scrollToBottom();
    }, [messages]);

    const handleSend = async () => {
        if (!input.trim()) return;

        const userMessage: Message = {
            id: Date.now().toString(),
            text: input,
            sender: 'user',
            timestamp: new Date()
        };

        setMessages(prev => [...prev, userMessage]);
        setInput('');
        setIsLoading(true);

        try {
            const response = await fetch(`${API_URL}/chat`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    message: userMessage.text,
                    language: selectedLang.name,
                    context: {
                        role: "Expert Farmer",
                        location: "India"
                    }
                })
            });

            if (!response.ok) throw new Error('Network response was not ok');

            const data = await response.json();

            const botMessage: Message = {
                id: (Date.now() + 1).toString(),
                text: data.response,
                sender: 'bot',
                timestamp: new Date()
            };

            setMessages(prev => [...prev, botMessage]);
        } catch (error) {
            console.error('Error:', error);
            setMessages(prev => [...prev, {
                id: (Date.now() + 1).toString(),
                text: "Sorry, I'm having trouble connecting to the server. Please try again.",
                sender: 'bot',
                timestamp: new Date()
            }]);
        } finally {
            setIsLoading(false);
        }
    };

    const startListening = () => {
        if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
            const SpeechRecognition = (window as any).webkitSpeechRecognition || (window as any).SpeechRecognition;
            const recognition = new SpeechRecognition();

            recognition.lang = selectedLang.code === 'en' ? 'en-IN' : `${selectedLang.code}-IN`;
            recognition.continuous = false;
            recognition.interimResults = false;

            recognition.onstart = () => setIsListening(true);

            recognition.onresult = (event: any) => {
                const transcript = event.results[0][0].transcript;
                setInput(transcript);
                setIsListening(false);
            };

            recognition.onerror = () => setIsListening(false);
            recognition.onend = () => setIsListening(false);

            recognition.start();
        } else {
            alert("Voice input is not supported in this browser.");
        }
    };

    // Close language menu on outside click
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (langMenuRef.current && !langMenuRef.current.contains(event.target as Node)) {
                setIsLangMenuOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const clearChat = () => {
        setMessages([
            {
                id: '1',
                text: `Namaste! 🙏 I'm KrishiMitra. I am ready to help you in ${selectedLang.name}.`,
                sender: 'bot',
                timestamp: new Date()
            }
        ]);
    };

    const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);

    useEffect(() => {
        const loadVoices = () => {
            const available = window.speechSynthesis.getVoices();
            setVoices(available);
            // Debug log to see available voices
            if (available.length > 0) {
                console.log("Available voices:", available.map(v => `${v.name} (${v.lang})`));
            }
        };

        loadVoices();

        // Chrome loads voices asynchronously
        window.speechSynthesis.onvoiceschanged = loadVoices;

        return () => {
            window.speechSynthesis.onvoiceschanged = null;
        };
    }, []);

    const stopSpeaking = () => {
        if ('speechSynthesis' in window) {
            window.speechSynthesis.cancel();
            setSpeakingMsgId(null);
        }
    };

    const speak = (msgId: string, text: string) => {
        if ('speechSynthesis' in window) {
            // If already speaking THIS message, stop it
            if (speakingMsgId === msgId) {
                stopSpeaking();
                return;
            }

            window.speechSynthesis.cancel(); // Stop any other message
            setSpeakingMsgId(msgId);

            // Strip HTML tags for speaking
            const cleanText = text.replace(/<[^>]*>/g, '').replace(/\*/g, '');
            const utterance = new SpeechSynthesisUtterance(cleanText);

            const langCode = selectedLang.code; // 'en', 'hi', 'mr' etc.
            const langName = selectedLang.name; // 'Hindi', 'Marathi' etc.

            let voice = null;

            // Priority 1: Match by specific language code (hi-IN, mr-IN)
            voice = voices.find(v => v.lang === `${langCode}-IN`);

            // Priority 2: Match by name including language (e.g., "Google हिन्दी", "Microsoft Marathi")
            // This is crucial because sometimes lang code is just 'hi' or 'mr' without region, or vice versa
            if (!voice) {
                voice = voices.find(v =>
                    v.name.toLowerCase().includes(langName.toLowerCase()) ||
                    v.name.toLowerCase().includes(langCode)
                );
            }

            // Priority 3: Match by partial language code
            if (!voice) voice = voices.find(v => v.lang.startsWith(langCode));

            // Priority 4: Special handling for Marathi -> Hindi fallback
            // Google often has Hindi but not Marathi. Hindi is better than English for Marathi speakers.
            if (!voice && langCode === 'mr') {
                console.log("Marathi voice not found, falling back to Hindi");
                voice = voices.find(v => v.lang.startsWith('hi') || v.name.toLowerCase().includes('hindi'));
            }

            if (voice) {
                utterance.voice = voice;
                utterance.lang = voice.lang;
                console.log(`Speaking in ${voice.name} (${voice.lang})`);
            } else {
                // If no voice found, let browser use default but try to set lang anyway
                utterance.lang = `${langCode}-IN`;
                console.warn(`No specific voice found for ${langCode}, using default.`);
            }

            utterance.rate = 0.9; // Slightly slower for clarity

            utterance.onend = () => setSpeakingMsgId(null);
            utterance.onerror = () => setSpeakingMsgId(null);

            window.speechSynthesis.speak(utterance);
        }
    };

    return (
        <div className="flex flex-col h-[700px] bg-white rounded-2xl shadow-xl overflow-hidden border border-gray-100">
            {/* Header */}
            <div className="bg-gradient-to-r from-emerald-600 to-teal-600 p-4 flex items-center justify-between shadow-md z-10">
                <div className="flex items-center gap-3">
                    <div className="p-2 bg-white/20 rounded-full backdrop-blur-sm">
                        <Sparkles className="w-5 h-5 text-yellow-300" />
                    </div>
                    <div>
                        <h2 className="text-white font-bold text-lg">KrishiMitra</h2>
                        <p className="text-emerald-100 text-xs">AI Farming Assistant</p>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <div className="relative" ref={langMenuRef}>
                        <button
                            onClick={() => setIsLangMenuOpen(!isLangMenuOpen)}
                            className={`p-2 rounded-full text-white transition flex items-center gap-2 border ${isLangMenuOpen ? 'bg-white/20 border-white/40' : 'hover:bg-white/10 border-white/20'
                                }`}
                        >
                            <Languages className="w-4 h-4" />
                            <span className="text-sm font-medium hidden sm:inline">{selectedLang.label}</span>
                        </button>

                        {/* Dropdown */}
                        {isLangMenuOpen && (
                            <motion.div
                                initial={{ opacity: 0, y: 10, scale: 0.95 }}
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                className="absolute right-0 mt-2 w-48 bg-white rounded-xl shadow-2xl border border-gray-100 overflow-hidden z-50 py-1"
                            >
                                {LANGUAGES.map(lang => (
                                    <button
                                        key={lang.code}
                                        onClick={() => {
                                            setSelectedLang(lang);
                                            setIsLangMenuOpen(false);
                                        }}
                                        className={`w-full text-left px-4 py-2 text-sm hover:bg-emerald-50 transition flex items-center justify-between ${selectedLang.code === lang.code ? 'text-emerald-600 font-bold bg-emerald-50' : 'text-gray-700'}`}
                                    >
                                        <span>{lang.name}</span>
                                        <span className="text-gray-400 text-xs">{lang.label}</span>
                                    </button>
                                ))}
                            </motion.div>
                        )}
                    </div>

                    <button onClick={clearChat} className="p-2 text-white/80 hover:bg-white/10 rounded-full transition" title="Clear Chat">
                        <Trash2 className="w-4 h-4" />
                    </button>
                </div>
            </div>

            {/* Messages Area */}
            <div className="flex-1 overflow-y-auto p-4 space-y-6 bg-slate-50 scroll-smooth">
                {messages.map((msg) => (
                    <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        key={msg.id}
                        className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
                    >
                        <div
                            className={`max-w-[85%] rounded-2xl p-4 shadow-sm relative ${msg.sender === 'user'
                                ? 'bg-emerald-600 text-white rounded-tr-none'
                                : 'bg-white text-gray-800 rounded-tl-none border border-gray-100'
                                }`}
                        >
                            {msg.sender === 'bot' && (
                                <>
                                    <div className="absolute -top-6 -left-2 bg-emerald-100 p-1.5 rounded-full border-2 border-white shadow-sm">
                                        <Bot className="w-4 h-4 text-emerald-600" />
                                    </div>
                                    <button
                                        onClick={() => speak(msg.id, msg.text)}
                                        className={`absolute -bottom-8 left-2 p-1.5 rounded-full transition-all ${speakingMsgId === msg.id
                                            ? 'text-emerald-600 bg-emerald-100 shadow-sm scale-110'
                                            : 'text-gray-400 hover:text-emerald-600 hover:bg-emerald-50'
                                            }`}
                                        title={speakingMsgId === msg.id ? "Stop Reading" : "Read Aloud"}
                                    >
                                        <Volume2 className={`w-4 h-4 ${speakingMsgId === msg.id ? 'animate-pulse' : ''}`} />
                                    </button>
                                </>
                            )}

                            <div dangerouslySetInnerHTML={{
                                __html: msg.text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
                                    .replace(/\n\•/g, '<br/>•')
                                    .replace(/\n/g, '<br/>')
                            }} className="leading-relaxed text-sm md:text-base" />

                            <div className={`text-[10px] mt-2 opacity-70 ${msg.sender === 'user' ? 'text-emerald-100' : 'text-gray-400'}`}>
                                {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </div>
                        </div>
                    </motion.div>
                ))}
                {isLoading && (
                    <div className="flex justify-start">
                        <div className="bg-white rounded-2xl rounded-tl-none p-4 shadow-sm border border-gray-100 flex items-center gap-2">
                            <div className="w-2 h-2 bg-emerald-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                            <div className="w-2 h-2 bg-emerald-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                            <div className="w-2 h-2 bg-emerald-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                        </div>
                    </div>
                )}
                <div ref={messagesEndRef} />
            </div>

            {/* Input Area */}
            <div className="p-4 bg-white border-t border-gray-100">
                <div className="relative flex items-center gap-2 bg-gray-50 rounded-full p-2 border border-gray-200 focus-within:border-emerald-500 focus-within:ring-2 focus-within:ring-emerald-100 transition-all shadow-sm">
                    <button
                        onClick={startListening}
                        className={`p-3 rounded-full transition-all ${isListening
                            ? 'bg-red-500 text-white animate-pulse shadow-lg'
                            : 'bg-white text-gray-500 hover:text-emerald-600 shadow-sm border border-gray-100'
                            }`}
                    >
                        {isListening ? <Loader2 className="w-5 h-5 animate-spin" /> : <Mic className="w-5 h-5" />}
                    </button>

                    <input
                        type="text"
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyPress={(e) => e.key === 'Enter' && handleSend()}
                        placeholder={`Ask in ${selectedLang.label} or English...`}
                        className="flex-1 bg-transparent border-none focus:ring-0 text-gray-700 placeholder-gray-400"
                        disabled={isLoading}
                    />

                    <button
                        onClick={handleSend}
                        disabled={!input.trim() || isLoading}
                        className="p-3 bg-emerald-600 text-white rounded-full hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed shadow-md transition-transform active:scale-95"
                    >
                        <Send className="w-5 h-5" />
                    </button>
                </div>
                <div className="text-center mt-2 text-xs text-gray-400">
                    Powered by Google Gemini AI • Supports 10+ Indian Languages
                </div>
            </div>
        </div>
    );
}

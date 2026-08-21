import { useEffect, useState } from 'react';
import { PredictionForm } from './components/PredictionForm';
import { CropSuggestionModal } from './components/CropSuggestionModal';
import { getMetadata, predictYield, getCropRecommendation } from './api';
import type { CropInput, Metadata, PredictionResult, CropSuggestionResponse } from './types';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard, Sprout, ShieldAlert, MessageSquare,
  BarChart3, Menu, X, Leaf, Calendar, Clock, TrendingUp, LogOut, User as UserIcon
} from 'lucide-react';

import { ExplanationDashboard } from './features/explanation/ExplanationDashboard';
import { WeatherAlerts } from './features/weather/WeatherAlerts';
import { KisanChat } from './features/chat/KisanChat';
import { ModelPerformance } from './features/models/ModelPerformance';
import { HistoryDashboard } from './features/history/HistoryDashboard';
import { LineChart, Line, ResponsiveContainer } from 'recharts';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AuthPage } from './components/auth/AuthPage';
import { AdminDashboard } from './features/admin/AdminDashboard';
import { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';

class ErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean, error: Error | null }> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Uncaught error:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="p-8 text-center text-red-600">
          <h1 className="text-2xl font-bold mb-4">Something went wrong.</h1>
          <pre className="bg-red-50 p-4 rounded text-left overflow-auto text-sm">
            {this.state.error?.toString()}
          </pre>
          <button
            onClick={() => window.location.reload()}
            className="mt-4 px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700"
          >
            Reload Page
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

function Dashboard() {
  const { user, logout, loading: authLoading } = useAuth();
  const [metadata, setMetadata] = useState<Metadata | null>(null);
  const [lastInput, setLastInput] = useState<CropInput | null>(null);
  const [prediction, setPrediction] = useState<PredictionResult | null>(null);
  const [activeTab, setActiveTab] = useState<'dashboard' | 'crop' | 'weather' | 'chat' | 'models' | 'history' | 'admin'>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showSuggestionModal, setShowSuggestionModal] = useState(false);
  const [suggestions, setSuggestions] = useState<CropSuggestionResponse | null>(null);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const [loadingPrediction, setLoadingPrediction] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    if (user?.role === 'admin') {
      setActiveTab('admin');
    } else {
      setActiveTab('dashboard');
    }
  }, [user]);

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    getMetadata().then(data => {
      console.log("Loaded Metadata:", data);
      setMetadata(data);
    }).catch(() => console.error("Backend API not connected."));
  }, []);

  if (authLoading) {
    return (
      <div className="h-screen flex items-center justify-center bg-emerald-50">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-600"></div>
      </div>
    );
  }

  const getGreeting = () => {
    const hour = currentTime.getHours();

    if (user?.role === 'admin') {
      const timeGreeting = hour < 12 ? "Good Morning" : hour < 17 ? "Good Afternoon" : "Good Evening";
      return `${timeGreeting}, Admin ${user.username}! 🛡️`;
    }

    if (hour < 12) return "Good Morning, Farmer! 🚜";
    if (hour < 17) return "Good Afternoon, Farmer! ☀️";
    return "Good Evening, Farmer! 🌙";
  };

  const handlePredict = async (data: CropInput) => {
    setLoadingPrediction(true);
    setLastInput(data);
    try {
      const result = await predictYield(data);
      setPrediction(result);
    } catch (err) {
      console.error("Failed to get prediction.");
    } finally {
      setLoadingPrediction(false);
    }
  };

  const handleAISuggest = async () => {
    if (!lastInput) {
      alert("Please make a prediction first to get crop suggestions!");
      return;
    }

    try {
      setShowSuggestionModal(true);
      setLoadingSuggestions(true);
      setSuggestions(null);

      const data = await getCropRecommendation(lastInput);
      setSuggestions(data);
    } catch (err) {
      console.error("Failed to get crop suggestions:", err);
      alert(`Failed to get crop suggestions: ${err instanceof Error ? err.message : 'Unknown error'}`);
      setShowSuggestionModal(false);
    } finally {
      setLoadingSuggestions(false);
    }
  };

  const handleSelectCrop = (crop: string) => {
    if (lastInput) {
      const newInput = { ...lastInput, Crop: crop };
      setLastInput(newInput);
      handlePredict(newInput);
    }
  };

  const trendData = [
    { value: 400 }, { value: 700 }, { value: 500 }, { value: 900 }, { value: 600 }, { value: 800 }
  ];

  let navItems;

  if (user?.role === 'admin') {
    navItems = [
      { id: 'admin', label: 'Admin Panel', icon: ShieldAlert },
    ];
  } else {
    navItems = [
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { id: 'crop', label: 'Yield Prediction', icon: Sprout },
      { id: 'weather', label: 'Weather Alerts', icon: ShieldAlert },
      { id: 'models', label: 'Model Performance', icon: BarChart3 },
      { id: 'history', label: 'History', icon: Clock },
      { id: 'chat', label: 'Ask Kisan AI', icon: MessageSquare },
    ];
  }

  const handleAnalyze = (record: any) => {
    const input: CropInput = {
      Crop: record.Crop,
      Season: record.Season,
      State: record.State,
      Area: record.Area,
      Production: 0,
      Temperature: record.Temperature,
      Annual_Rainfall: record.Annual_Rainfall,
      Fertilizer: record.Fertilizer,
      Pesticide: record.Pesticide,
      Crop_Year: record.Crop_Year || 2024,
      Soil_Type: record.Soil_Type,
      Humidity: record.Humidity,
      Soil_pH: record.Soil_pH
    };

    setLastInput(input);
    setActiveTab('crop');
    handlePredict(input);
  };

  if (!user) {
    return <AuthPage />;
  }

  return (
    <div className="min-h-screen organic-bg font-sans selection:bg-emerald-100 selection:text-emerald-900 flex relative overflow-hidden">

      {/* Sidebar (Desktop) */}
      <aside className="hidden lg:flex w-72 bg-white border-r border-gray-200 flex-col fixed h-full z-20">
        <div className="p-6 border-b border-gray-100 flex items-center space-x-3">
          <div className="p-2 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-xl shadow-lg shadow-emerald-500/20 text-white">
            <Leaf className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-extrabold text-gray-800 tracking-tight">Krishi Sahayak</h1>
        </div>

        <nav className="flex-1 p-4 space-y-2 overflow-y-auto">
          <div className="text-xs font-bold text-gray-400 uppercase tracking-wider px-4 mb-2 mt-4">Modules</div>
          {navItems.map(item => (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id as any)}
              className={`w-full flex items-center space-x-3 px-4 py-3 rounded-xl transition-all font-medium ${activeTab === item.id
                ? 'bg-emerald-50 text-emerald-700 shadow-sm'
                : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                }`}
            >
              <item.icon className={`w-5 h-5 ${activeTab === item.id ? 'text-emerald-500' : 'text-gray-400'}`} />
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="p-4 border-t border-gray-100">
          <button
            onClick={logout}
            className="w-full flex items-center space-x-3 px-4 py-3 rounded-xl transition-all font-medium text-red-500 hover:bg-red-50"
          >
            <LogOut className="w-5 h-5" />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Mobile Header */}
      <div className="lg:hidden fixed top-0 w-full bg-white border-b border-gray-200 z-50 px-4 py-3 flex justify-between items-center shadow-sm">
        <div className="flex items-center space-x-2">
          <Leaf className="w-6 h-6 text-emerald-600" />
          <span className="font-bold text-gray-800 text-lg">Krishi Sahayak</span>
        </div>
        <button onClick={() => setMobileMenuOpen(!mobileMenuOpen)} className="p-2 text-gray-600">
          {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      {/* Mobile Menu Overlay */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 bg-white z-40 pt-16 px-4 pb-6 overflow-y-auto">
          {navItems.map(item => (
            <button
              key={item.id}
              onClick={() => { setActiveTab(item.id as any); setMobileMenuOpen(false); }}
              className={`w-full flex items-center space-x-4 px-4 py-4 rounded-xl text-lg font-medium border ${activeTab === item.id
                ? 'bg-emerald-50 border-emerald-100 text-emerald-800'
                : 'border-transparent text-gray-600'
                }`}
            >
              <item.icon className="w-6 h-6" />
              <span>{item.label}</span>
            </button>
          ))}
          <button
            onClick={logout}
            className="w-full flex items-center space-x-4 px-4 py-4 rounded-xl text-lg font-medium border border-transparent text-red-500"
          >
            <LogOut className="w-6 h-6" />
            <span>Logout</span>
          </button>
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1 lg:ml-72 min-h-screen pt-16 lg:pt-0">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-8 md:py-12">

          {/* Controls Header */}
          <div className="flex justify-between items-center mb-8">
            <div className="space-y-1">
              <h1 className="text-3xl font-black text-gray-900 tracking-tight">
                {getGreeting()}
              </h1>
            </div>
            <div className="flex items-center gap-3 text-gray-500 font-medium">
              <p className="text-sm flex items-center gap-1">
                <UserIcon className="w-4 h-4" />
                {user?.username} ({user?.role})
              </p>
              <div className="w-1 h-1 bg-gray-300 rounded-full"></div>
              <div className="flex items-center gap-1 text-emerald-600 font-bold text-sm bg-emerald-50 px-2 py-0.5 rounded-lg border border-emerald-100">
                <Clock className="w-3.5 h-3.5" />
                {currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </div>
            </div>
          </div>


        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.2 }}
          >
            {activeTab === 'dashboard' && (
              <div className="space-y-8">
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                  <div className="lg:col-span-2 space-y-8">
                    {prediction ? (
                      <>
                        <div className="bg-emerald-900 text-white p-8 rounded-3xl relative overflow-hidden shadow-2xl shadow-emerald-900/20">
                          <div className="relative z-10">
                            <h3 className="text-emerald-200 font-bold uppercase tracking-wider text-xs mb-2">Predicted Yield</h3>
                            <div className="text-6xl font-black mb-1 leading-none">{prediction.predicted_yield.toFixed(2)}</div>
                            <div className="text-xl opacity-80 mb-6">{prediction.unit}</div>

                            {prediction.confidence_interval && (
                              <div className="mb-8 text-sm bg-white/10 px-4 py-2 rounded-xl backdrop-blur inline-block border border-emerald-400/20">
                                Expected Range: <span className="font-bold text-emerald-300 ml-1">{prediction.confidence_interval.lower.toFixed(2)} - {prediction.confidence_interval.upper.toFixed(2)}</span>
                              </div>
                            )}

                            {prediction.total_production !== undefined && prediction.area !== undefined && (
                              <div className="mb-6 p-4 bg-white/5 rounded-xl border border-emerald-400/20">
                                <div className="text-emerald-200 text-xs font-semibold uppercase tracking-wider mb-1">Total Production</div>
                                <div className="flex items-baseline gap-2">
                                  <span className="text-3xl font-bold text-white">{prediction.total_production.toFixed(1)}</span>
                                  <span className="text-sm text-emerald-300">tonnes</span>
                                  <span className="text-xs text-emerald-200/60 ml-2">(from {prediction.area} hectares)</span>
                                </div>
                              </div>
                            )}

                            <div className="flex flex-wrap gap-3">
                              <div className="inline-flex items-center space-x-2 bg-white/10 px-4 py-2 rounded-xl backdrop-blur text-sm border border-white/10">
                                <Leaf className="w-4 h-4" />
                                <span>{lastInput?.Crop}</span>
                              </div>
                              <div className="inline-flex items-center space-x-2 bg-white/10 px-4 py-2 rounded-xl backdrop-blur text-sm border border-white/10">
                                <Calendar className="w-4 h-4" />
                                <span>{lastInput?.Crop_Year}</span>
                              </div>
                            </div>
                          </div>
                          <div className="absolute -right-10 -bottom-10 w-80 h-80 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-full opacity-30 blur-3xl animate-pulse"></div>
                        </div>

                        <ExplanationDashboard prediction={prediction} crop={lastInput?.Crop || "Crop"} />
                      </>
                    ) : (
                      <div className="bg-white p-12 rounded-3xl border border-gray-100 text-center shadow-xl shadow-gray-200/50">
                        <div className="w-24 h-24 bg-emerald-50 rounded-full flex items-center justify-center mx-auto mb-8">
                          <Sprout className="w-12 h-12 text-emerald-500" />
                        </div>
                        <h3 className="text-2xl font-black text-gray-800 mb-3 tracking-tight">Ready for Smart Farming?</h3>
                        <p className="text-gray-500 max-w-sm mx-auto mb-8 text-lg">Input your field details and let our AI calculate your optimal yield and provide irrigation strategies.</p>
                        <button
                          onClick={() => setActiveTab('crop')}
                          className="px-8 py-4 bg-emerald-600 text-white rounded-2xl font-bold hover:bg-emerald-700 transition shadow-lg shadow-emerald-500/20 active:scale-95"
                        >
                          Complete Farm Profile
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="space-y-6">
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="font-black text-gray-800 uppercase text-xs tracking-widest">Quick Actions</h3>
                      <span className="text-[10px] bg-emerald-100 text-emerald-700 px-2 py-1 rounded-full font-bold">NEW</span>
                    </div>

                    <button
                      onClick={() => setActiveTab('chat')}
                      className="w-full premium-glass glow-emerald p-5 rounded-3xl transition-all text-left flex items-center justify-between group"
                    >
                      <div className="flex items-center space-x-4">
                        <div className="p-3 bg-emerald-500 rounded-2xl text-white shadow-lg shadow-emerald-200">
                          <MessageSquare className="w-6 h-6" />
                        </div>
                        <div>
                          <p className="font-bold text-gray-800 group-hover:text-emerald-600 transition-colors">Ask AI Expert</p>
                          <p className="text-xs text-gray-500">Support in Marathi & Hindi</p>
                        </div>
                      </div>
                      <div className="w-16 h-8 opacity-40 group-hover:opacity-100 transition-opacity">
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart data={trendData}>
                            <Line type="monotone" dataKey="value" stroke="#10b981" strokeWidth={2} dot={false} />
                          </LineChart>
                        </ResponsiveContainer>
                      </div>
                    </button>

                    <button
                      onClick={() => setActiveTab('weather')}
                      className="w-full premium-glass glow-blue p-5 rounded-3xl transition-all text-left flex items-center justify-between group"
                    >
                      <div className="flex items-center space-x-4">
                        <div className="p-3 bg-blue-500 rounded-2xl text-white shadow-lg shadow-blue-200">
                          <ShieldAlert className="w-6 h-6" />
                        </div>
                        <div>
                          <p className="font-bold text-gray-800 group-hover:text-blue-600 transition-colors">Weather Risk</p>
                          <p className="text-xs text-gray-500 font-medium">Real-time cyclone alerts</p>
                        </div>
                      </div>
                      <div className="bg-blue-50 px-2 py-1 rounded-lg text-[10px] font-black text-blue-600 uppercase">Live</div>
                    </button>

                    <div className="bg-white p-5 rounded-3xl border border-gray-100 shadow-sm relative overflow-hidden group">
                      <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-3">
                          <div className="p-2 bg-emerald-50 rounded-lg">
                            <TrendingUp className="w-4 h-4 text-emerald-600" />
                          </div>
                          <span className="text-xs font-bold text-gray-400 uppercase tracking-widest">Yield Trend</span>
                        </div>
                        <span className="text-xs font-bold text-emerald-600">+12%</span>
                      </div>
                      <div className="h-16 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart data={trendData}>
                            <Line type="monotone" dataKey="value" stroke="#10b981" strokeWidth={3} dot={false} />
                          </LineChart>
                        </ResponsiveContainer>
                      </div>
                      <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-500/5 rounded-full -mr-8 -mt-8 blur-2xl"></div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'crop' && (
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
                <div className="xl:col-span-5 sticky top-8">
                  <PredictionForm
                    metadata={metadata}
                    onSubmit={handlePredict}
                    loading={loadingPrediction}
                    initialData={lastInput || undefined}
                    onAISuggest={handleAISuggest}
                    hasPrediction={!!prediction}
                  />
                </div>
                <div className="xl:col-span-7">
                  <AnimatePresence mode="wait">
                    {prediction ? (
                      <motion.div
                        key="prediction-result"
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        className="space-y-8"
                      >
                        <div className="bg-emerald-900 text-white p-8 rounded-3xl relative overflow-hidden shadow-2xl shadow-emerald-900/20">
                          <div className="relative z-10 flex justify-between items-center">
                            <div>
                              <h3 className="text-emerald-200 font-bold uppercase tracking-wider text-xs mb-2">Estimated Yield</h3>
                              <div className="text-6xl font-black mb-1 leading-none">{prediction.predicted_yield.toFixed(2)}</div>
                              <div className="text-xl opacity-80 mb-4">{prediction.unit}</div>

                              {prediction.confidence_interval && (
                                <div className="text-xs font-semibold bg-white/10 px-3 py-1.5 rounded-lg backdrop-blur inline-block border border-emerald-400/20 mb-4">
                                  Expected Range: <span className="text-emerald-300 ml-1">{prediction.confidence_interval.lower.toFixed(2)} - {prediction.confidence_interval.upper.toFixed(2)}</span>
                                </div>
                              )}

                              {prediction.total_production !== undefined && prediction.area !== undefined && (
                                <div className="mt-4 pt-4 border-t border-white/20">
                                  <div className="text-emerald-200 text-xs font-semibold uppercase tracking-wider mb-2">Total Production</div>
                                  <div className="flex items-baseline gap-2">
                                    <span className="text-4xl font-bold">{prediction.total_production.toFixed(1)}</span>
                                    <span className="text-base text-emerald-100">tonnes</span>
                                  </div>
                                  <div className="text-xs text-emerald-100/70 mt-1">from {prediction.area} hectares</div>
                                </div>
                              )}
                            </div>

                            <div className="hidden sm:block p-4 bg-white/10 rounded-2xl backdrop-blur border border-white/10">
                              <Sprout className="w-12 h-12 text-emerald-400" />
                            </div>
                          </div>
                          <div className="absolute -right-10 -bottom-10 w-80 h-80 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-full opacity-30 blur-3xl"></div>
                        </div>

                        <ExplanationDashboard prediction={prediction} crop={lastInput?.Crop || "Crop"} />
                      </motion.div>
                    ) : (
                      <motion.div
                        key="no-prediction"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        className="bg-white p-12 rounded-3xl border border-dashed border-gray-200 text-center h-[600px] flex flex-col justify-center items-center"
                      >
                        <div className="w-20 h-20 bg-gray-50 rounded-full flex items-center justify-center mb-6">
                          <BarChart3 className="w-10 h-10 text-gray-300" />
                        </div>
                        <h4 className="text-xl font-bold text-gray-400">Awaiting Prediction</h4>
                        <p className="text-gray-400 mt-2">Fill the form on the left to see detailed analysis</p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            )}

            {activeTab === 'weather' && <WeatherAlerts />}
            {activeTab === 'models' && <ModelPerformance />}
            {activeTab === 'chat' && <KisanChat />}
            {activeTab === 'history' && <HistoryDashboard onAnalyze={handleAnalyze} />}

            {activeTab === 'admin' && <AdminDashboard />}
          </motion.div>
        </AnimatePresence>

      </main >

      {/* AI Crop Suggestion Modal */}
      <CropSuggestionModal
        isOpen={showSuggestionModal}
        onClose={() => setShowSuggestionModal(false)}
        suggestions={suggestions}
        onSelectCrop={handleSelectCrop}
        loading={loadingSuggestions}
      />
    </div >
  );
}

function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <Dashboard />
      </AuthProvider>
    </ErrorBoundary>
  );
}

export default App;

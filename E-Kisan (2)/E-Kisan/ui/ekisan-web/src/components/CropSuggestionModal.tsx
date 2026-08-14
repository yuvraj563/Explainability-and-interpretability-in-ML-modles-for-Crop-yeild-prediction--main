import { motion } from 'framer-motion';
import type { CropSuggestionResponse } from '../types';
import { TrendingUp, Sparkles, X, Loader2, Leaf } from 'lucide-react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  suggestions: CropSuggestionResponse | null;
  onSelectCrop: (crop: string) => void;
  loading: boolean;
}

export function CropSuggestionModal({ isOpen, onClose, suggestions, onSelectCrop, loading }: Props) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="bg-white rounded-3xl max-w-2xl w-full max-h-[85vh] overflow-y-auto shadow-2xl"
      >
        <div className="p-6 border-b border-gray-100 flex justify-between items-center sticky top-0 bg-white rounded-t-3xl">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-gradient-to-br from-amber-400 to-orange-500 rounded-xl text-white">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-black text-gray-900">AI Crop Suggestions</h2>
              <p className="text-sm text-gray-500">Better alternatives for your field</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-xl transition">
            <X className="w-5 h-5 text-gray-400" />
          </button>
        </div>

        <div className="p-6">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-16">
              <Loader2 className="w-10 h-10 text-emerald-500 animate-spin mb-4" />
              <p className="text-gray-500 font-medium">AI is analyzing your field conditions...</p>
              <p className="text-gray-400 text-sm mt-1">This may take 10-20 seconds</p>
            </div>
          ) : suggestions ? (
            <div className="space-y-6">
              <div className="bg-gray-50 rounded-2xl p-4 flex justify-between items-center">
                <div>
                  <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">Current Crop</span>
                  <p className="text-lg font-bold text-gray-800">{suggestions.current_crop}</p>
                </div>
                <div className="text-right">
                  <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">Current Yield</span>
                  <p className="text-lg font-bold text-emerald-600">{suggestions.current_yield.toFixed(2)} t/ha</p>
                </div>
              </div>

              {suggestions.suggestions.length === 0 ? (
                <div className="text-center py-8">
                  <Leaf className="w-12 h-12 text-emerald-300 mx-auto mb-3" />
                  <p className="text-gray-600 font-semibold">Your current crop is already optimal!</p>
                  <p className="text-gray-400 text-sm mt-1">No better alternatives found for your conditions</p>
                </div>
              ) : (
                suggestions.suggestions.map((s, i) => (
                  <div key={i} className="bg-white border border-gray-100 rounded-2xl p-5 shadow-sm hover:shadow-md transition-shadow">
                    <div className="flex justify-between items-start mb-3">
                      <div className="flex items-center gap-3">
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-black text-white ${i === 0 ? 'bg-amber-400' : i === 1 ? 'bg-gray-400' : 'bg-amber-700'}`}>
                          {i + 1}
                        </div>
                        <h3 className="text-lg font-bold text-gray-900">{s.crop}</h3>
                      </div>
                      <div className="flex items-center gap-1 text-emerald-600 font-bold bg-emerald-50 px-3 py-1 rounded-full">
                        <TrendingUp className="w-4 h-4" />
                        +{s.improvement_percentage.toFixed(1)}%
                      </div>
                    </div>

                    <div className="flex gap-4 mb-3 text-sm">
                      <div>
                        <span className="text-gray-400">Yield: </span>
                        <span className="font-bold text-gray-700">{s.predicted_yield.toFixed(2)} t/ha</span>
                      </div>
                      <div>
                        <span className="text-gray-400">Production: </span>
                        <span className="font-bold text-gray-700">{s.total_production.toFixed(1)} tonnes</span>
                      </div>
                    </div>

                    <p className="text-gray-600 text-sm mb-4 leading-relaxed">{s.explanation}</p>

                    <div className="flex flex-wrap gap-2 mb-4">
                      {s.key_factors.map((f, j) => (
                        <span key={j} className="px-3 py-1 bg-emerald-50 text-emerald-700 text-xs font-semibold rounded-full">
                          {f}
                        </span>
                      ))}
                    </div>

                    <button
                      onClick={() => { onSelectCrop(s.crop); onClose(); }}
                      className="w-full py-2.5 bg-emerald-600 text-white rounded-xl font-bold hover:bg-emerald-700 transition active:scale-[0.98]"
                    >
                      Try {s.crop} Instead
                    </button>
                  </div>
                ))
              )}
            </div>
          ) : null}
        </div>
      </motion.div>
    </div>
  );
}

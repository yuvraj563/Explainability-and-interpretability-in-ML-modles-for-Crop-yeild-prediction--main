import { motion } from 'framer-motion';
import type { PredictionResult } from '../../types';
import { TrendingUp, TrendingDown, Info, Beaker } from 'lucide-react';

interface Props {
  prediction: PredictionResult;
  crop: string;
}

export function ExplanationDashboard({ prediction, crop }: Props) {
  const explanation = prediction.explanation || [];
  const whatIf = prediction.what_if || [];

  const maxImpact = Math.max(...explanation.map(e => Math.abs(e.impact)), 0.01);

  return (
    <div className="space-y-6">
      {/* SHAP Explanation */}
      <div className="bg-white rounded-3xl border border-gray-100 p-6 shadow-sm">
        <div className="flex items-center gap-3 mb-6">
          <div className="p-2 bg-violet-50 rounded-xl">
            <Info className="w-5 h-5 text-violet-500" />
          </div>
          <div>
            <h3 className="text-lg font-black text-gray-900">Why This Prediction?</h3>
            <p className="text-sm text-gray-500">AI explainability powered by SHAP analysis</p>
          </div>
        </div>

        <div className="space-y-3">
          {explanation.map((item, i) => {
            const isPositive = item.impact > 0;
            const barWidth = Math.max(Math.abs(item.impact) / maxImpact * 100, 5);

            return (
              <motion.div
                key={i}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.1 }}
                className="flex items-center gap-4"
              >
                <div className="w-28 text-right">
                  <span className="text-sm font-semibold text-gray-700">{item.feature}</span>
                </div>
                <div className="flex-1 flex items-center gap-2">
                  <div className="flex-1 h-8 bg-gray-50 rounded-lg relative overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${barWidth}%` }}
                      transition={{ duration: 0.6, delay: i * 0.1 }}
                      className={`h-full rounded-lg ${isPositive
                        ? 'bg-gradient-to-r from-emerald-400 to-emerald-500'
                        : 'bg-gradient-to-r from-red-400 to-red-500'
                        }`}
                    />
                    <div className="absolute inset-0 flex items-center px-3">
                      <span className="text-xs font-bold text-gray-600 drop-shadow-sm">
                        {String(item.value)}
                      </span>
                    </div>
                  </div>
                  <div className={`flex items-center gap-1 text-xs font-bold min-w-[60px] ${isPositive ? 'text-emerald-600' : 'text-red-500'}`}>
                    {isPositive ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                    {item.impact > 0 ? '+' : ''}{item.impact.toFixed(3)}
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>

        {explanation.length === 0 && (
          <p className="text-gray-400 text-center py-6">No explanation data available for this prediction.</p>
        )}
      </div>

      {/* What-If Analysis */}
      {whatIf.length > 0 && (
        <div className="bg-white rounded-3xl border border-gray-100 p-6 shadow-sm">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 bg-amber-50 rounded-xl">
              <Beaker className="w-5 h-5 text-amber-500" />
            </div>
            <div>
              <h3 className="text-lg font-black text-gray-900">What-If Scenarios</h3>
              <p className="text-sm text-gray-500">See how changes affect your {crop} yield</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {whatIf.map((scenario, i) => {
              const isPositive = scenario.change > 0;
              return (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.15 }}
                  className={`p-4 rounded-2xl border ${isPositive
                    ? 'bg-emerald-50 border-emerald-100'
                    : 'bg-red-50 border-red-100'
                    }`}
                >
                  <p className="text-sm font-semibold text-gray-700 mb-2">{scenario.scenario}</p>
                  <div className="flex items-baseline gap-2">
                    <span className={`text-2xl font-black ${isPositive ? 'text-emerald-600' : 'text-red-500'}`}>
                      {isPositive ? '+' : ''}{scenario.change.toFixed(2)}
                    </span>
                    <span className="text-xs text-gray-500">t/ha change</span>
                  </div>
                  <p className="text-xs text-gray-500 mt-1">
                    New yield: <span className="font-bold">{scenario.new_yield.toFixed(2)} t/ha</span>
                  </p>
                </motion.div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

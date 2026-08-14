import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { BarChart3, Award, Target, TrendingUp } from 'lucide-react';
import { api } from '../../api';

interface ModelMetrics {
  [model: string]: {
    R2: number;
    MAE: number;
    RMSE: number;
  };
}

export function ModelPerformance() {
  const [metrics, setMetrics] = useState<ModelMetrics | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/model_metrics')
      .then(res => setMetrics(res.data))
      .catch(() => console.error("Failed to load model metrics"))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-emerald-500" />
      </div>
    );
  }

  if (!metrics || Object.keys(metrics).length === 0) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-8">
        <div className="bg-white rounded-3xl p-12 text-center border border-gray-100">
          <BarChart3 className="w-12 h-12 text-gray-300 mx-auto mb-4" />
          <h3 className="text-xl font-bold text-gray-400">No Metrics Available</h3>
          <p className="text-gray-400 mt-2">Train models first to see performance data.</p>
        </div>
      </div>
    );
  }

  const models = Object.entries(metrics);
  const bestModel = models.reduce((a, b) => a[1].R2 > b[1].R2 ? a : b);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-8 space-y-8">
      <div className="bg-white rounded-3xl border border-gray-100 p-6 sm:p-8 shadow-sm">
        <div className="flex items-center gap-3 mb-8">
          <div className="p-2 bg-indigo-50 rounded-xl">
            <BarChart3 className="w-5 h-5 text-indigo-500" />
          </div>
          <div>
            <h2 className="text-xl font-black text-gray-900">Model Performance</h2>
            <p className="text-sm text-gray-500">Comparing trained ML models on crop yield prediction</p>
          </div>
        </div>

        {/* Best Model Banner */}
        <div className="bg-gradient-to-r from-emerald-500 to-teal-600 text-white p-5 rounded-2xl mb-8 flex items-center gap-4 shadow-lg shadow-emerald-500/20">
          <Award className="w-8 h-8" />
          <div>
            <p className="text-sm font-semibold text-emerald-100">Best Model (Deployed)</p>
            <p className="text-2xl font-black">{bestModel[0]}</p>
          </div>
          <div className="ml-auto text-right">
            <p className="text-sm text-emerald-100">R² Score</p>
            <p className="text-3xl font-black">{(bestModel[1].R2 * 100).toFixed(1)}%</p>
          </div>
        </div>

        {/* Model Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {models.map(([name, m], i) => {
            const isBest = name === bestModel[0];
            return (
              <motion.div
                key={name}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.1 }}
                className={`rounded-2xl p-5 border ${isBest ? 'border-emerald-200 bg-emerald-50' : 'border-gray-100 bg-white'} shadow-sm`}
              >
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-bold text-gray-800">{name}</h3>
                  {isBest && (
                    <span className="text-xs font-black text-emerald-600 bg-emerald-100 px-2 py-1 rounded-full">BEST</span>
                  )}
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-gray-500 flex items-center gap-2">
                      <Target className="w-3.5 h-3.5" /> R² Score
                    </span>
                    <span className="font-bold text-gray-800">{(m.R2 * 100).toFixed(2)}%</span>
                  </div>
                  <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${m.R2 * 100}%` }}
                      transition={{ duration: 0.8, delay: i * 0.2 }}
                      className={`h-full rounded-full ${isBest ? 'bg-emerald-500' : 'bg-indigo-400'}`}
                    />
                  </div>

                  <div className="flex items-center justify-between pt-2">
                    <span className="text-sm text-gray-500 flex items-center gap-2">
                      <TrendingUp className="w-3.5 h-3.5" /> MAE
                    </span>
                    <span className="font-bold text-gray-800">{m.MAE.toFixed(4)}</span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-sm text-gray-500">RMSE</span>
                    <span className="font-bold text-gray-800">{m.RMSE.toFixed(4)}</span>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

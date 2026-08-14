import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { getHistory, deleteHistoryItem, clearHistory } from '../../api';
import { Clock, Trash2, RefreshCw, Leaf, MapPin, Calendar, BarChart3 } from 'lucide-react';

interface HistoryRecord {
  id: number;
  user_id: number;
  timestamp: string;
  Crop: string;
  State: string;
  Season: string;
  Area: number;
  predicted_yield: number;
  total_production: number;
  details: Record<string, any>;
}

interface Props {
  onAnalyze?: (record: any) => void;
}

export function HistoryDashboard({ onAnalyze }: Props) {
  const [history, setHistory] = useState<HistoryRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchHistory = async () => {
    setLoading(true);
    try {
      const data = await getHistory();
      setHistory(data);
    } catch (err) {
      console.error("Failed to load history:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, []);

  const handleDelete = async (id: number) => {
    try {
      await deleteHistoryItem(String(id));
      setHistory(prev => prev.filter(h => h.id !== id));
    } catch (err) {
      console.error("Failed to delete:", err);
    }
  };

  const handleClearAll = async () => {
    if (!confirm("Are you sure you want to clear all history?")) return;
    try {
      await clearHistory();
      setHistory([]);
    } catch (err) {
      console.error("Failed to clear history:", err);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-emerald-500" />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-8 space-y-6">
      <div className="bg-white rounded-3xl border border-gray-100 p-6 sm:p-8 shadow-sm">
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-orange-50 rounded-xl">
              <Clock className="w-5 h-5 text-orange-500" />
            </div>
            <div>
              <h2 className="text-xl font-black text-gray-900">Prediction History</h2>
              <p className="text-sm text-gray-500">{history.length} total predictions</p>
            </div>
          </div>
          <div className="flex gap-2">
            <button onClick={fetchHistory} className="p-2 hover:bg-gray-100 rounded-xl transition" title="Refresh">
              <RefreshCw className="w-4 h-4 text-gray-400" />
            </button>
            {history.length > 0 && (
              <button onClick={handleClearAll} className="px-3 py-2 text-xs font-bold text-red-500 hover:bg-red-50 rounded-xl transition">
                Clear All
              </button>
            )}
          </div>
        </div>

        {history.length === 0 ? (
          <div className="text-center py-12">
            <Clock className="w-12 h-12 text-gray-200 mx-auto mb-4" />
            <h3 className="text-lg font-bold text-gray-400">No Predictions Yet</h3>
            <p className="text-gray-400 text-sm mt-1">Make your first prediction to see it here</p>
          </div>
        ) : (
          <div className="space-y-4">
            {history.map((record, i) => (
              <motion.div
                key={record.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
                className="bg-gray-50 rounded-2xl p-4 hover:bg-gray-100 transition group"
              >
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-emerald-100 rounded-lg">
                      <Leaf className="w-4 h-4 text-emerald-600" />
                    </div>
                    <div>
                      <h4 className="font-bold text-gray-800">{record.Crop || 'Unknown Crop'}</h4>
                      <p className="text-xs text-gray-400 flex items-center gap-2">
                        <Calendar className="w-3 h-3" />
                        {record.timestamp ? new Date(record.timestamp).toLocaleDateString() : 'N/A'}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-xl font-black text-emerald-600">
                      {typeof record.predicted_yield === 'number' ? record.predicted_yield.toFixed(2) : record.predicted_yield} t/ha
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-3 text-xs text-gray-500">
                  {record.State && (
                    <span className="flex items-center gap-1 bg-white px-2 py-1 rounded-lg">
                      <MapPin className="w-3 h-3" /> {record.State}
                    </span>
                  )}
                  {record.Season && (
                    <span className="bg-white px-2 py-1 rounded-lg">{record.Season}</span>
                  )}
                  {record.Area > 0 && (
                    <span className="bg-white px-2 py-1 rounded-lg">{record.Area} ha</span>
                  )}
                  {record.total_production > 0 && (
                    <span className="bg-emerald-50 text-emerald-700 px-2 py-1 rounded-lg font-semibold">
                      {record.total_production.toFixed(1)} tonnes total
                    </span>
                  )}
                </div>

                <div className="flex gap-2 mt-3 opacity-0 group-hover:opacity-100 transition">
                  {onAnalyze && (
                    <button
                      onClick={() => onAnalyze(record.details || record)}
                      className="text-xs font-bold text-emerald-600 hover:bg-emerald-50 px-3 py-1.5 rounded-lg transition flex items-center gap-1"
                    >
                      <BarChart3 className="w-3 h-3" /> Re-analyze
                    </button>
                  )}
                  <button
                    onClick={() => handleDelete(record.id)}
                    className="text-xs font-bold text-red-500 hover:bg-red-50 px-3 py-1.5 rounded-lg transition flex items-center gap-1"
                  >
                    <Trash2 className="w-3 h-3" /> Delete
                  </button>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

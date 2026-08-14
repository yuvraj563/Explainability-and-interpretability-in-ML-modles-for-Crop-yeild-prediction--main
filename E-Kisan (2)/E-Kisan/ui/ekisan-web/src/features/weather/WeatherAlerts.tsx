import { useState } from 'react';
import { motion } from 'framer-motion';
import { getWeatherAlerts } from '../../api';
import type { WeatherInput, WeatherResult } from '../../types';
import { CloudRain, Wind, Thermometer, AlertTriangle, ShieldCheck, Bug, Droplets, Send } from 'lucide-react';

export function WeatherAlerts() {
  const [input, setInput] = useState<WeatherInput>({
    Temperature: 30,
    Wind_Speed: 15,
    Humidity: 65,
    Rainfall_Expected: 20,
    Storm_Warning: false
  });
  const [result, setResult] = useState<WeatherResult | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    setLoading(true);
    try {
      const data = await getWeatherAlerts(input);
      setResult(data);
    } catch (err) {
      console.error("Weather alert failed:", err);
    } finally {
      setLoading(false);
    }
  };

  const statusColors: Record<string, string> = {
    Safe: 'bg-emerald-500',
    Alert: 'bg-amber-500',
    Warning: 'bg-orange-500',
    Danger: 'bg-red-500'
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-8 space-y-8">
      <div className="bg-white rounded-3xl border border-gray-100 p-6 sm:p-8 shadow-sm">
        <div className="flex items-center gap-3 mb-8">
          <div className="p-2 bg-blue-50 rounded-xl">
            <CloudRain className="w-5 h-5 text-blue-500" />
          </div>
          <div>
            <h2 className="text-xl font-black text-gray-900">Weather Risk Analyzer</h2>
            <p className="text-sm text-gray-500">Enter weather conditions to get farming alerts</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div>
            <label className="flex items-center gap-2 text-sm font-semibold text-gray-600 mb-2">
              <Thermometer className="w-4 h-4 text-red-400" /> Temperature (°C)
            </label>
            <input
              type="number"
              value={input.Temperature}
              onChange={e => setInput({ ...input, Temperature: +e.target.value })}
              className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-200 focus:border-blue-400 transition"
            />
          </div>
          <div>
            <label className="flex items-center gap-2 text-sm font-semibold text-gray-600 mb-2">
              <Wind className="w-4 h-4 text-cyan-400" /> Wind Speed (km/h)
            </label>
            <input
              type="number"
              value={input.Wind_Speed}
              onChange={e => setInput({ ...input, Wind_Speed: +e.target.value })}
              className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-200 focus:border-blue-400 transition"
            />
          </div>
          <div>
            <label className="flex items-center gap-2 text-sm font-semibold text-gray-600 mb-2">
              <Droplets className="w-4 h-4 text-blue-400" /> Humidity (%)
            </label>
            <input
              type="number"
              value={input.Humidity}
              onChange={e => setInput({ ...input, Humidity: +e.target.value })}
              className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-200 focus:border-blue-400 transition"
            />
          </div>
          <div>
            <label className="flex items-center gap-2 text-sm font-semibold text-gray-600 mb-2">
              <CloudRain className="w-4 h-4 text-indigo-400" /> Expected Rainfall (mm)
            </label>
            <input
              type="number"
              value={input.Rainfall_Expected}
              onChange={e => setInput({ ...input, Rainfall_Expected: +e.target.value })}
              className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-200 focus:border-blue-400 transition"
            />
          </div>
        </div>

        <div className="mt-6 flex items-center gap-4">
          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={input.Storm_Warning}
              onChange={e => setInput({ ...input, Storm_Warning: e.target.checked })}
              className="w-5 h-5 rounded border-gray-300 text-red-500 focus:ring-red-200"
            />
            <span className="text-sm font-semibold text-gray-700 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-400" /> Storm Warning Active
            </span>
          </label>
        </div>

        <button
          onClick={handleSubmit}
          disabled={loading}
          className="mt-8 w-full py-3.5 bg-blue-600 text-white rounded-2xl font-bold hover:bg-blue-700 transition flex items-center justify-center gap-2 disabled:opacity-50 shadow-lg shadow-blue-500/20"
        >
          {loading ? (
            <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white" />
          ) : (
            <>
              <Send className="w-4 h-4" /> Analyze Weather Risk
            </>
          )}
        </button>
      </div>

      {result && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-6"
        >
          {/* Status Banner */}
          <div className={`${statusColors[result.status] || 'bg-gray-500'} text-white p-6 rounded-3xl shadow-lg`}>
            <div className="flex items-center gap-3 mb-2">
              <ShieldCheck className="w-6 h-6" />
              <h3 className="text-xl font-black">Status: {result.status}</h3>
            </div>
            <div className="space-y-2 mt-4">
              {result.alerts.map((alert, i) => (
                <p key={i} className="text-sm bg-white/10 px-4 py-2 rounded-xl backdrop-blur">{alert}</p>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            {/* Spray Advisor */}
            <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm">
              <h4 className="text-sm font-black text-gray-400 uppercase tracking-wider mb-3">Spray Advisor</h4>
              <div className={`text-lg font-bold mb-2 ${result.spray_advisor.status === 'Safe' ? 'text-emerald-600' : result.spray_advisor.status === 'Caution' ? 'text-amber-600' : 'text-red-600'}`}>
                {result.spray_advisor.status}
              </div>
              <p className="text-sm text-gray-600">{result.spray_advisor.message}</p>
            </div>

            {/* Pest Risk */}
            <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm">
              <h4 className="text-sm font-black text-gray-400 uppercase tracking-wider mb-3 flex items-center gap-2">
                <Bug className="w-4 h-4" /> Pest & Disease Risk
              </h4>
              <div className={`text-lg font-bold mb-2 ${result.pest_risk.level === 'Low' ? 'text-emerald-600' : result.pest_risk.level === 'Medium' ? 'text-amber-600' : 'text-red-600'}`}>
                {result.pest_risk.level} Risk
              </div>
              <p className="text-sm text-gray-600">Humidity: {result.pest_risk.humidity}%</p>
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
}

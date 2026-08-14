import React from 'react';
import { useForm } from 'react-hook-form';
import type { CropInput, Metadata } from '../types';
import { motion } from 'framer-motion';
import { Sprout, CloudRain, ThermometerSun, Droplets, MapPin, Beaker, FlaskConical, Scale, Info, Calendar } from 'lucide-react';

interface Props {
    metadata: Metadata | null;
    onSubmit: (data: CropInput) => void;
    loading: boolean;
    initialData?: CropInput;
    onAISuggest?: () => void;
    hasPrediction?: boolean;
}

const InputWrapper = ({ label, icon: Icon, children }: any) => (
    <div className="space-y-1.5">
        <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider ml-1">{label}</label>
        <div className="relative group">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <Icon className="h-5 w-5 text-gray-400 group-focus-within:text-emerald-500 transition-colors" />
            </div>
            {children}
        </div>
    </div>
);

export const PredictionForm: React.FC<Props> = ({ metadata, onSubmit, loading, initialData, onAISuggest, hasPrediction }) => {
    const { register, handleSubmit, reset } = useForm<CropInput>({
        defaultValues: initialData || {
            Area: 10,
            Temperature: "Moderate",
            Annual_Rainfall: "Medium Rain",
            Fertilizer: 150,
            Pesticide: 5,
            Humidity: "Normal",
            Soil_pH: 6.5,
            Crop_Year: 2024
        }
    });

    React.useEffect(() => {
        if (initialData) {
            reset(initialData);
        }
    }, [initialData, reset]);

    const inputClasses = "w-full pl-10 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-all outline-none text-gray-700 font-medium placeholder-gray-400";

    return (
        <motion.form
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            onSubmit={handleSubmit(onSubmit)}
            className="bg-white rounded-3xl shadow-xl shadow-emerald-900/5 p-8 h-full border border-gray-100/50"
        >
            <div className="mb-8 pb-6 border-b border-gray-100 flex justify-between items-end">
                <div>
                    <h2 className="text-2xl font-bold text-gray-800 tracking-tight">Yield Prediction</h2>
                    <p className="text-sm text-gray-500 mt-1">Enter your farm details for AI analysis</p>
                </div>
                <Sprout className="w-8 h-8 text-emerald-100" />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-6">
                <InputWrapper label="Crop" icon={Sprout}>
                    <select {...register("Crop")} className={inputClasses}>
                        {metadata?.Crop?.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                    </select>
                </InputWrapper>

                <InputWrapper label="Season" icon={CloudRain}>
                    <select {...register("Season")} className={inputClasses}>
                        {metadata?.Season?.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                    </select>
                </InputWrapper>

                <InputWrapper label="Year" icon={Calendar}>
                    <select {...register("Crop_Year", { valueAsNumber: true })} className={inputClasses}>
                        {Array.from({ length: 27 }, (_, i) => 2000 + i).map(year => (
                            <option key={year} value={year}>{year}</option>
                        ))}
                    </select>
                </InputWrapper>

                <InputWrapper label="State" icon={MapPin}>
                    <select {...register("State")} className={inputClasses}>
                        {metadata?.State?.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                    </select>
                </InputWrapper>

                <InputWrapper label="Soil Type" icon={Sprout}>
                    <select {...register("Soil_Type")} className={inputClasses}>
                        {metadata?.Soil_Type?.length ? metadata.Soil_Type.map(opt => <option key={opt} value={opt}>{opt}</option>) : <option>Unknown</option>}
                    </select>
                </InputWrapper>

                <div className="md:col-span-2 py-2">
                    <div className="h-px bg-gradient-to-r from-transparent via-gray-200 to-transparent"></div>
                </div>

                <InputWrapper label="Area (Hectares)" icon={Scale}>
                    <input type="number" step="0.1" {...register("Area", { valueAsNumber: true })} className={inputClasses} placeholder="10.0" />
                </InputWrapper>

                <InputWrapper label="Rainfall Intensity" icon={CloudRain}>
                    <select {...register("Annual_Rainfall")} className={inputClasses}>
                        <option value="No Rain">No Rain</option>
                        <option value="Light Rain">Light Rain</option>
                        <option value="Medium Rain">Medium Rain</option>
                        <option value="Heavy Rain">Heavy Rain</option>
                    </select>
                </InputWrapper>

                <InputWrapper label="Temperature" icon={ThermometerSun}>
                    <select {...register("Temperature")} className={inputClasses}>
                        <option value="Cold">Cold</option>
                        <option value="Moderate">Moderate</option>
                        <option value="Hot">Hot</option>
                        <option value="Very Hot">Very Hot</option>
                    </select>
                </InputWrapper>

                <InputWrapper label="Humidity" icon={Droplets}>
                    <select {...register("Humidity")} className={inputClasses}>
                        <option value="Low">Low</option>
                        <option value="Normal">Normal</option>
                        <option value="High">High</option>
                    </select>
                </InputWrapper>

                <InputWrapper label="Fertilizer (kg)" icon={FlaskConical}>
                    <input type="number" {...register("Fertilizer", { valueAsNumber: true })} className={inputClasses} />
                </InputWrapper>

                <InputWrapper label="Pesticide (kg)" icon={Beaker}>
                    <input type="number" step="0.1" {...register("Pesticide", { valueAsNumber: true })} className={inputClasses} />
                </InputWrapper>

                <InputWrapper label="Soil pH" icon={Info}>
                    <input type="number" step="0.1" min="0" max="14" {...register("Soil_pH", { valueAsNumber: true })} className={inputClasses} />
                </InputWrapper>
            </div>

            {onAISuggest && hasPrediction && (
                <div className="mt-8">
                    <button
                        type="button"
                        onClick={onAISuggest}
                        className="w-full py-4 px-6 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white font-bold rounded-2xl transition-all flex items-center justify-center gap-3 shadow-lg hover:shadow-xl hover:scale-[1.02] group"
                    >
                        <span className="text-2xl group-hover:scale-110 transition-transform">🤖</span>
                        <span className="text-base">Get AI Crop Suggestion</span>
                    </button>
                    <p className="text-xs text-emerald-600 text-center mt-2 font-medium">
                        Click to get better crop recommendations for your conditions
                    </p>
                </div>
            )}

            <div className="mt-6">
                <button
                    type="submit"
                    disabled={loading}
                    className="relative w-full overflow-hidden rounded-2xl group focus:outline-none focus:ring-4 focus:ring-emerald-200"
                >
                    <div className={`absolute inset-0 w-full h-full transition-all duration-300 ${loading ? 'bg-gray-400' : 'bg-gradient-to-r from-emerald-600 to-teal-600 group-hover:scale-105'}`}></div>
                    <div className="relative px-6 py-4 flex items-center justify-center space-x-3">
                        {loading ? (
                            <div className="w-6 h-6 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        ) : (
                            <>
                                <span className="font-bold text-white text-lg tracking-wide">Predict Yield</span>
                                <Sprout className="w-5 h-5 text-emerald-100" />
                            </>
                        )}
                    </div>
                </button>
            </div>
        </motion.form>
    );
};

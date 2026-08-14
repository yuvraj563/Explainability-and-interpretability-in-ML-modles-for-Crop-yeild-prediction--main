
import React from 'react';
import { Sprout, CloudRain, MessageSquare, BarChart3, ArrowRight } from 'lucide-react';
import { motion } from 'framer-motion';

interface Props {
    setActiveTab: (tab: any) => void;
}

export const FeatureModule: React.FC<Props> = ({ setActiveTab }) => {
    const features = [
        {
            id: 'crop',
            title: 'Yield Prediction',
            desc: 'Predict crop yield based on soil and weather.',
            icon: Sprout,
            color: 'bg-emerald-50 text-emerald-600',
            border: 'hover:border-emerald-200'
        },
        {
            id: 'recommendation',
            title: 'Crop Recommendation',
            desc: 'Find the best crop for your soil conditions.',
            icon: Sprout,
            color: 'bg-lime-50 text-lime-600',
            border: 'hover:border-lime-200'
        },
        {
            id: 'chat',
            title: 'Kisan Chatbot',
            desc: 'Ask our AI expert about farming queries.',
            icon: MessageSquare,
            color: 'bg-indigo-50 text-indigo-600',
            border: 'hover:border-indigo-200'
        },
        {
            id: 'weather',
            title: 'Weather Alerts',
            desc: 'Real-time forecasts and cyclone warnings.',
            icon: CloudRain,
            color: 'bg-blue-50 text-blue-600',
            border: 'hover:border-blue-200'
        },
        {
            id: 'models',
            title: 'Model Performance',
            desc: 'View accuracy metrics of our AI models.',
            icon: BarChart3,
            color: 'bg-purple-50 text-purple-600',
            border: 'hover:border-purple-200'
        }
    ];

    return (
        <div className="space-y-6">
            <h3 className="text-2xl font-bold text-gray-800 tracking-tight">Features & Tools</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {features.map((feature, index) => (
                    <motion.button
                        key={feature.id}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: index * 0.05 }}
                        onClick={() => setActiveTab(feature.id)}
                        className={`bg-white p-6 rounded-3xl border border-gray-100 shadow-sm text-left transition-all group ${feature.border} hover:shadow-lg`}
                    >
                        <div className={`w-12 h-12 rounded-2xl flex items-center justify-center mb-4 ${feature.color} transition-transform group-hover:scale-110`}>
                            <feature.icon className="w-6 h-6" />
                        </div>
                        <h4 className="font-bold text-gray-800 text-lg mb-2">{feature.title}</h4>
                        <p className="text-sm text-gray-400 mb-4">{feature.desc}</p>

                        <div className="flex items-center text-xs font-bold text-gray-300 group-hover:text-gray-600 transition-colors uppercase tracking-wider">
                            <span>Open Tool</span>
                            <ArrowRight className="w-3 h-3 ml-2 group-hover:translate-x-1 transition-transform" />
                        </div>
                    </motion.button>
                ))}
            </div>
        </div>
    );
};

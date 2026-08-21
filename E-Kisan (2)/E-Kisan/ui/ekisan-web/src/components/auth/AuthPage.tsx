import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { Leaf, Eye, EyeOff, ShieldCheck, User, Lock, Mail } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export const AuthPage = () => {
    const { login, register } = useAuth();
    const [activeTab, setActiveTab] = useState<'login' | 'register'>('login');
    const [isAdmin, setIsAdmin] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    // Form State
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [email, setEmail] = useState('');
    const [adminCode, setAdminCode] = useState('');

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setLoading(true);
        try {
            if (activeTab === 'login') {
                await login({ username, password });
            } else {
                await register({
                    username,
                    email,
                    password,
                    role: isAdmin ? 'admin' : 'user',
                    admin_code: isAdmin ? adminCode : undefined
                });
            }
        } catch (err: any) {
            console.error(err);
            let errorMessage = 'Authentication failed. Please check your credentials.';
            if (err.response?.data?.detail) {
                const detail = err.response.data.detail;
                if (typeof detail === 'string') {
                    errorMessage = detail;
                } else if (Array.isArray(detail)) {
                    errorMessage = detail.map((e: any) => e.msg).join(', ');
                } else {
                    errorMessage = JSON.stringify(detail);
                }
            }
            setError(errorMessage);
        } finally {
            setLoading(false);
        }
    };

    const toggleMode = (mode: 'login' | 'register') => {
        setActiveTab(mode);
        setError('');
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-emerald-50 to-teal-100 flex items-center justify-center p-4 relative overflow-hidden">

            {/* Background Decor */}
            <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none">
                <div className="absolute -top-[20%] -left-[10%] w-[50%] h-[50%] bg-emerald-300/20 rounded-full blur-3xl"></div>
                <div className="absolute top-[40%] -right-[10%] w-[40%] h-[60%] bg-teal-300/20 rounded-full blur-3xl"></div>
            </div>

            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-white rounded-[2rem] shadow-2xl shadow-emerald-900/10 w-full max-w-md overflow-hidden relative z-10"
            >
                <div className="p-8 pb-6 text-center">
                    <div className="inline-flex p-3 bg-emerald-50 rounded-2xl mb-4 text-emerald-600">
                        {isAdmin ? <ShieldCheck className="w-8 h-8" /> : <Leaf className="w-8 h-8" />}
                    </div>
                    <h1 className="text-2xl font-black text-gray-800 tracking-tight">
                        {isAdmin ? 'Admin Portal' : 'Krishi Sahayak'}
                    </h1>
                    <p className="text-gray-500 text-sm font-medium mt-1">
                        {activeTab === 'login' ? 'Login to continue' : 'Create your account'}
                    </p>
                </div>

                {/* Tabs */}
                <div className="px-8 mb-6">
                    <div className="bg-gray-100 p-1 rounded-xl flex relative">
                        <motion.div
                            className="absolute top-1 bottom-1 bg-white rounded-lg shadow-sm"
                            initial={false}
                            animate={{
                                x: activeTab === 'login' ? '0%' : '100%',
                                width: '50%'
                            }}
                            transition={{ type: "spring", stiffness: 300, damping: 30 }}
                        />
                        <button
                            onClick={() => toggleMode('login')}
                            className={`flex-1 relative z-10 py-2.5 text-sm font-bold transition-colors ${activeTab === 'login' ? 'text-gray-800' : 'text-gray-500'}`}
                        >
                            <span className="flex items-center justify-center gap-2">Log In</span>
                        </button>
                        <button
                            onClick={() => toggleMode('register')}
                            className={`flex-1 relative z-10 py-2.5 text-sm font-bold transition-colors ${activeTab === 'register' ? 'text-gray-800' : 'text-gray-500'}`}
                        >
                            <span className="flex items-center justify-center gap-2">Register</span>
                        </button>
                    </div>
                </div>

                {/* Form */}
                <div className="px-8 pb-8">
                    <form onSubmit={handleSubmit} className="space-y-4">
                        <AnimatePresence mode="wait">
                            {error && (
                                <motion.div
                                    initial={{ opacity: 0, height: 0 }}
                                    animate={{ opacity: 1, height: 'auto' }}
                                    exit={{ opacity: 0, height: 0 }}
                                    className="bg-red-50 text-red-500 text-sm p-3 rounded-xl border border-red-100 font-medium"
                                >
                                    {error}
                                </motion.div>
                            )}
                        </AnimatePresence>

                        <div className="space-y-4">
                            <div className="space-y-1.5">
                                <label className="text-xs font-bold text-gray-500 uppercase tracking-wider ml-1">Username</label>
                                <div className="relative group">
                                    <User className="absolute left-4 top-3.5 w-5 h-5 text-gray-400 group-focus-within:text-emerald-500 transition-colors" />
                                    <input
                                        type="text"
                                        value={username}
                                        onChange={(e) => setUsername(e.target.value)}
                                        className="w-full bg-gray-50 border border-gray-200 rounded-xl py-3 pl-12 pr-4 outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 transition-all font-medium text-gray-700 placeholder-gray-400"
                                        placeholder="e.g. kisan_user"
                                        required
                                    />
                                </div>
                            </div>

                            <AnimatePresence>
                                {activeTab === 'register' && (
                                    <motion.div
                                        initial={{ opacity: 0, height: 0 }}
                                        animate={{ opacity: 1, height: 'auto' }}
                                        exit={{ opacity: 0, height: 0 }}
                                        className="overflow-hidden space-y-1.5"
                                    >
                                        <label className="text-xs font-bold text-gray-500 uppercase tracking-wider ml-1">Email</label>
                                        <div className="relative group">
                                            <Mail className="absolute left-4 top-3.5 w-5 h-5 text-gray-400 group-focus-within:text-emerald-500 transition-colors" />
                                            <input
                                                type="email"
                                                value={email}
                                                onChange={(e) => setEmail(e.target.value)}
                                                className="w-full bg-gray-50 border border-gray-200 rounded-xl py-3 pl-12 pr-4 outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 transition-all font-medium text-gray-700 placeholder-gray-400"
                                                placeholder="you@example.com"
                                                required={activeTab === 'register'}
                                            />
                                        </div>
                                    </motion.div>
                                )}
                            </AnimatePresence>

                            <div className="space-y-1.5">
                                <label className="text-xs font-bold text-gray-500 uppercase tracking-wider ml-1">Password</label>
                                <div className="relative group">
                                    <Lock className="absolute left-4 top-3.5 w-5 h-5 text-gray-400 group-focus-within:text-emerald-500 transition-colors" />
                                    <input
                                        type={showPassword ? "text" : "password"}
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        className="w-full bg-gray-50 border border-gray-200 rounded-xl py-3 pl-12 pr-12 outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 transition-all font-medium text-gray-700 placeholder-gray-400"
                                        placeholder="••••••••"
                                        required
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword(!showPassword)}
                                        className="absolute right-4 top-3.5 text-gray-400 hover:text-gray-600 transition-colors"
                                    >
                                        {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                                    </button>
                                </div>
                            </div>

                            <AnimatePresence>
                                {activeTab === 'register' && isAdmin && (
                                    <motion.div
                                        initial={{ opacity: 0, height: 0 }}
                                        animate={{ opacity: 1, height: 'auto' }}
                                        exit={{ opacity: 0, height: 0 }}
                                        className="overflow-hidden space-y-1.5"
                                    >
                                        <label className="text-xs font-bold text-emerald-600 uppercase tracking-wider ml-1">Admin Verification Code</label>
                                        <div className="relative group">
                                            <ShieldCheck className="absolute left-4 top-3.5 w-5 h-5 text-emerald-500 group-focus-within:text-emerald-600 transition-colors" />
                                            <input
                                                type="text"
                                                value={adminCode}
                                                onChange={(e) => setAdminCode(e.target.value)}
                                                className="w-full bg-emerald-50 border border-emerald-200 rounded-xl py-3 pl-12 pr-4 outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 transition-all font-bold text-emerald-700 placeholder-emerald-300"
                                                placeholder="Enter Secret Code"
                                                required={activeTab === 'register' && isAdmin}
                                            />
                                        </div>
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </div>

                        <button
                            type="submit"
                            disabled={loading}
                            className={`w-full py-4 rounded-xl font-bold text-lg text-white shadow-lg transform transition-all active:scale-[0.98] ${isAdmin
                                ? 'bg-gradient-to-r from-gray-800 to-gray-900 shadow-gray-900/20 hover:shadow-gray-900/30'
                                : 'bg-gradient-to-r from-emerald-500 to-teal-500 shadow-emerald-500/20 hover:shadow-emerald-500/30'
                                } ${loading ? 'opacity-70 cursor-not-allowed' : ''}`}
                        >
                            {loading ? 'Processing...' : (activeTab === 'login' ? 'Login' : 'Create Account')}
                        </button>
                    </form>

                    <div className="mt-6 pt-6 border-t border-gray-100 flex justify-center">
                        <button
                            onClick={() => {
                                setIsAdmin(!isAdmin);
                                setActiveTab('login'); // Reset to login when switching modes
                                setError('');
                            }}
                            className="text-xs font-bold text-gray-400 hover:text-gray-600 transition-colors flex items-center gap-1.5 uppercase tracking-wider"
                        >
                            {isAdmin ? (
                                <>
                                    <User className="w-3.5 h-3.5" />
                                    Switch to Farmer Login
                                </>
                            ) : (
                                <>
                                    <ShieldCheck className="w-3.5 h-3.5" />
                                    Admin Access
                                </>
                            )}
                        </button>
                    </div>

                    {!isAdmin && (
                        <p className="mt-4 text-center text-[10px] text-gray-400 max-w-[200px] mx-auto leading-relaxed">
                            Tip: Register once, then login using the same username/password.
                        </p>
                    )}

                </div>
            </motion.div>
        </div>
    );
};

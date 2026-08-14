import { useEffect, useState } from 'react';
import { getAdminDashboardStats, getFarmerHistory, deleteAdminHistoryItem, deleteUser } from '../../api';
import type { AdminDashboardStats } from '../../types';
import {
    Users, Sprout, ShieldAlert, TrendingUp,
    Calendar, Search, Trash2, RefreshCw
} from 'lucide-react';
import {
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell
} from 'recharts';

export const AdminDashboard = () => {
    const [stats, setStats] = useState<AdminDashboardStats | null>(null);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');

    const [selectedFarmer, setSelectedFarmer] = useState<any | null>(null);
    const [farmerHistory, setFarmerHistory] = useState<any[]>([]);
    const [historyLoading, setHistoryLoading] = useState(false);

    useEffect(() => {
        loadStats();
    }, []);

    const loadStats = async () => {
        setLoading(true);
        try {
            const data = await getAdminDashboardStats();
            setStats(data);
        } catch (err) {
            console.error("Failed to load admin stats", err);
        } finally {
            setLoading(false);
        }
    };

    const handleDeleteUser = async (userId: number, username: string) => {
        if (!confirm(`Are you sure you want to delete user "${username}"? This will also delete all their history.`)) return;

        try {
            await deleteUser(userId);
            loadStats();
        } catch (err) {
            console.error("Failed to delete user", err);
            alert("Failed to delete user");
        }
    };

    if (loading) {
        return (
            <div className="flex justify-center items-center h-96">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-600"></div>
            </div>
        );
    }

    if (!stats) return <div>Failed to load data.</div>;

    const filteredFarmers = stats.farmers.filter(f =>
        f.username.toLowerCase().includes(searchTerm.toLowerCase()) ||
        f.email.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const COLORS = ['#10b981', '#3b82f6', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];


    const handleViewHistory = async (farmer: any) => {
        setSelectedFarmer(farmer);
        setHistoryLoading(true);
        try {
            const history = await getFarmerHistory(farmer.id);
            setFarmerHistory(history);
        } catch (err) {
            console.error("Failed to load history", err);
        } finally {
            setHistoryLoading(false);
        }
    };

    const handleDeleteHistory = async (itemId: number) => {
        if (!confirm("Are you sure you want to delete this prediction record?")) return;

        try {
            await deleteAdminHistoryItem(itemId);
            setFarmerHistory(prev => prev.filter(h => h.id !== itemId));
        } catch (err) {
            console.error("Failed to delete item", err);
            alert("Failed to delete item");
        }
    };

    return (
        <div className="space-y-8 animate-in fade-in duration-500 relative">
            {/* Header Section */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                    <h2 className="text-2xl font-black text-gray-800 tracking-tight">System Overview</h2>
                    <p className="text-gray-500">Real-time platform insights</p>
                </div>
                <div className="flex gap-3">
                    <button onClick={loadStats} className="px-4 py-2 bg-white border border-gray-200 rounded-xl text-sm font-bold text-gray-600 hover:bg-gray-50 transition-colors flex items-center gap-2">
                        <RefreshCw className="w-4 h-4" />
                        Refresh Data
                    </button>
                </div>
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-white p-6 rounded-3xl border border-blue-100 shadow-sm relative overflow-hidden group">
                    <div className="flex justify-between items-start mb-4 relative z-10">
                        <div className="p-3 bg-blue-50 rounded-2xl text-blue-600 group-hover:scale-110 transition-transform">
                            <Users className="w-6 h-6" />
                        </div>
                        <span className="bg-blue-50 text-blue-700 text-xs font-bold px-3 py-1 rounded-full">Total Users</span>
                    </div>
                    <div className="text-4xl font-black text-gray-800 mb-1 relative z-10">{stats.total_farmers}</div>
                    <div className="text-gray-500 text-sm font-medium relative z-10">Registered Farmers</div>
                    <div className="absolute right-0 bottom-0 opacity-10 transform translate-x-4 translate-y-4">
                        <Users className="w-32 h-32" />
                    </div>
                </div>

                <div className="bg-white p-6 rounded-3xl border border-emerald-100 shadow-sm relative overflow-hidden group">
                    <div className="flex justify-between items-start mb-4 relative z-10">
                        <div className="p-3 bg-emerald-50 rounded-2xl text-emerald-600 group-hover:scale-110 transition-transform">
                            <Sprout className="w-6 h-6" />
                        </div>
                        <span className="bg-emerald-50 text-emerald-700 text-xs font-bold px-3 py-1 rounded-full">Total Activity</span>
                    </div>
                    <div className="text-4xl font-black text-gray-800 mb-1 relative z-10">{stats.total_predictions}</div>
                    <div className="text-gray-500 text-sm font-medium relative z-10">Crop Predictions Made</div>
                    <div className="absolute right-0 bottom-0 opacity-10 transform translate-x-4 translate-y-4">
                        <Sprout className="w-32 h-32" />
                    </div>
                </div>

                <div className="bg-white p-6 rounded-3xl border border-amber-100 shadow-sm relative overflow-hidden group">
                    <div className="flex justify-between items-start mb-4 relative z-10">
                        <div className="p-3 bg-amber-50 rounded-2xl text-amber-600 group-hover:scale-110 transition-transform">
                            <ShieldAlert className="w-6 h-6" />
                        </div>
                        <span className="bg-amber-50 text-amber-700 text-xs font-bold px-3 py-1 rounded-full">System Alerts</span>
                    </div>
                    <div className="text-4xl font-black text-gray-800 mb-1 relative z-10">{stats.active_alerts}</div>
                    <div className="text-gray-500 text-sm font-medium relative z-10">Active Weather Warnings</div>
                    <div className="absolute right-0 bottom-0 opacity-10 transform translate-x-4 translate-y-4">
                        <ShieldAlert className="w-32 h-32" />
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Chart Section */}
                <div className="lg:col-span-1 bg-white p-6 rounded-3xl border border-gray-100 shadow-sm">
                    <div className="flex items-center gap-3 mb-6">
                        <div className="p-2 bg-emerald-50 rounded-lg">
                            <TrendingUp className="w-5 h-5 text-emerald-600" />
                        </div>
                        <h3 className="font-bold text-gray-800">Popular Crops</h3>
                    </div>
                    <div className="h-64">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={stats.crop_distribution.slice(0, 5)} layout="vertical">
                                <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="#f0f0f0" />
                                <XAxis type="number" hide />
                                <YAxis
                                    dataKey="name"
                                    type="category"
                                    tick={{ fontSize: 12, fill: '#6b7280' }}
                                    width={80}
                                    axisLine={false}
                                    tickLine={false}
                                />
                                <Tooltip
                                    cursor={{ fill: 'transparent' }}
                                    contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                                />
                                <Bar dataKey="value" radius={[0, 4, 4, 0]} barSize={20}>
                                    {stats.crop_distribution.slice(0, 5).map((_, index) => (
                                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                    ))}
                                </Bar>
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                {/* Farmer Directory Section */}
                <div className="lg:col-span-2 bg-white p-6 rounded-3xl border border-gray-100 shadow-sm flex flex-col">
                    <div className="flex flex-col sm:flex-row justify-between items-center gap-4 mb-6">
                        <div className="flex items-center gap-3">
                            <div className="p-2 bg-blue-50 rounded-lg">
                                <Users className="w-5 h-5 text-blue-600" />
                            </div>
                            <h3 className="font-bold text-gray-800">Farmer Directory</h3>
                            <span className="bg-gray-100 text-gray-600 text-xs font-bold px-2 py-1 rounded-full">{stats.farmers.length}</span>
                        </div>
                        <div className="relative w-full sm:w-64">
                            <Search className="absolute left-3 top-2.5 w-4 h-4 text-gray-400" />
                            <input
                                type="text"
                                placeholder="Search farmers..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className="w-full bg-gray-50 border border-gray-200 rounded-xl py-2 pl-10 pr-4 text-sm outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all"
                            />
                        </div>
                    </div>

                    <div className="flex-1 overflow-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="border-b border-gray-100">
                                    <th className="pb-3 text-xs font-bold text-gray-400 uppercase tracking-wider pl-4">User Name</th>
                                    <th className="pb-3 text-xs font-bold text-gray-400 uppercase tracking-wider">Email</th>
                                    <th className="pb-3 text-xs font-bold text-gray-400 uppercase tracking-wider">Role</th>
                                    <th className="pb-3 text-xs font-bold text-gray-400 uppercase tracking-wider">Joined</th>
                                    <th className="pb-3 text-xs font-bold text-gray-400 uppercase tracking-wider text-right pr-4">Activity</th>
                                    <th className="pb-3 text-xs font-bold text-gray-400 uppercase tracking-wider text-right pr-4">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                                {filteredFarmers.map((farmer) => (
                                    <tr key={farmer.id} className="group hover:bg-gray-50/50 transition-colors">
                                        <td className="py-3 pl-4">
                                            <div className="flex items-center gap-3">
                                                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-emerald-100 to-teal-100 flex items-center justify-center text-emerald-700 font-bold text-xs">
                                                    {farmer.username.substring(0, 2).toUpperCase()}
                                                </div>
                                                <span className="font-medium text-gray-700 group-hover:text-gray-900">{farmer.username}</span>
                                            </div>
                                        </td>
                                        <td className="py-3 text-sm text-gray-500">{farmer.email}</td>
                                        <td className="py-3 text-sm">
                                            <span className={`px-2 py-1 rounded-full text-xs font-bold ${farmer.role === 'admin' ? 'bg-purple-100 text-purple-700' : 'bg-gray-100 text-gray-600'}`}>
                                                {farmer.role.toUpperCase()}
                                            </span>
                                        </td>
                                        <td className="py-3 text-sm text-gray-500">
                                            <div className="flex items-center gap-1.5">
                                                <Calendar className="w-3.5 h-3.5 text-gray-300" />
                                                {farmer.joined_at}
                                            </div>
                                        </td>
                                        <td className="py-3 text-right pr-4">
                                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700">
                                                {farmer.predictions} predictions
                                            </span>
                                        </td>
                                        <td className="py-3 text-right pr-4">
                                            <button
                                                onClick={() => handleViewHistory(farmer)}
                                                className="text-xs font-bold text-blue-600 hover:text-blue-800 bg-blue-50 hover:bg-blue-100 px-3 py-1.5 rounded-lg transition-colors mr-2"
                                            >
                                                View Details
                                            </button>
                                            <button
                                                onClick={() => handleDeleteUser(farmer.id, farmer.username)}
                                                className="text-xs font-bold text-red-600 hover:text-red-800 bg-red-50 hover:bg-red-100 px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1"
                                                title="Delete User"
                                            >
                                                <Trash2 className="w-3.5 h-3.5" />
                                                Delete
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>

                        {filteredFarmers.length === 0 && (
                            <div className="text-center py-8 text-gray-400 text-sm">
                                No farmers found matching "{searchTerm}"
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Farmer History Modal */}
            {selectedFarmer && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
                    <div className="bg-white rounded-3xl shadow-2xl w-full max-w-4xl max-h-[80vh] overflow-hidden flex flex-col animate-in fade-in zoom-in duration-300">
                        <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-gray-50">
                            <div>
                                <h3 className="text-xl font-bold text-gray-800">{selectedFarmer.username}'s History</h3>
                                <p className="text-sm text-gray-500">{selectedFarmer.email}</p>
                            </div>
                            <button
                                onClick={() => setSelectedFarmer(null)}
                                className="p-2 hover:bg-gray-200 rounded-full transition-colors text-gray-500"
                            >
                                ✕
                            </button>
                        </div>

                        <div className="flex-1 overflow-auto p-6">
                            {historyLoading ? (
                                <div className="flex justify-center p-8">
                                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-600"></div>
                                </div>
                            ) : farmerHistory.length === 0 ? (
                                <div className="text-center py-12 text-gray-400">
                                    <Sprout className="w-12 h-12 mx-auto mb-4 opacity-20" />
                                    <p>No prediction history found for this farmer.</p>
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 gap-4">
                                    {farmerHistory.map((item) => (
                                        <div key={item.id} className="bg-white border boundary-gray-200 rounded-2xl p-4 shadow-sm hover:shadow-md transition-shadow flex justify-between items-center group">
                                            <div className="flex items-center gap-4">
                                                <div className="h-12 w-12 bg-emerald-100 rounded-xl flex items-center justify-center text-2xl">
                                                    🌿
                                                </div>
                                                <div>
                                                    <div className="font-bold text-gray-800">{item.crop}</div>
                                                    <div className="text-sm text-gray-500 mb-1">
                                                        Predicted Yield: <span className="font-semibold text-emerald-600">{item.predicted_yield} tons/ha</span>
                                                    </div>
                                                    <div className="text-xs text-gray-400">
                                                        {new Date(item.timestamp).toLocaleString()}
                                                    </div>
                                                </div>
                                            </div>
                                            <button
                                                onClick={() => handleDeleteHistory(item.id)}
                                                className="px-4 py-2 text-red-600 bg-red-50 hover:bg-red-100 rounded-lg text-sm font-bold opacity-0 group-hover:opacity-100 transition-all"
                                            >
                                                Delete
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        <div className="p-4 border-t border-gray-100 bg-gray-50 flex justify-end">
                            <button
                                onClick={() => setSelectedFarmer(null)}
                                className="px-6 py-2 bg-white border border-gray-300 rounded-xl font-bold text-gray-700 hover:bg-gray-50 transition-colors"
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

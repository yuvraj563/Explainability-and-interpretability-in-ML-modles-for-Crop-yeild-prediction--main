import { createContext, useContext, useState, useEffect } from 'react';
import type { ReactNode } from 'react';
import { loginUser, registerUser, getCurrentUser } from '../api';
import { jwtDecode } from 'jwt-decode';

interface User {
    username: string;
    role: string;
}

interface AuthContextType {
    user: User | null;
    loading: boolean;
    login: (credentials: { username: string, password: string }) => Promise<void>;
    register: (userData: any) => Promise<void>;
    logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
    const [user, setUser] = useState<User | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        checkAuth();
    }, []);

    const checkAuth = async () => {
        const token = localStorage.getItem('token');
        if (token) {
            try {
                const decoded: any = jwtDecode(token);
                // Optional: specific check on expiration
                if (decoded.exp * 1000 < Date.now()) {
                    logout();
                    return;
                }

                // Fetch detailed user info
                const userData = await getCurrentUser();
                setUser(userData);
            } catch (error) {
                console.error("Token invalid or expired", error);
                logout();
            }
        }
        setLoading(false);
    };

    const login = async (credentials: { username: string, password: string }) => {
        const data = await loginUser(credentials);
        localStorage.setItem('token', data.access_token);
        await checkAuth();
    };

    const register = async (userData: any) => {
        const data = await registerUser(userData);
        localStorage.setItem('token', data.access_token);
        await checkAuth();
    };

    const logout = () => {
        localStorage.removeItem('token');
        setUser(null);
    };

    return (
        <AuthContext.Provider value={{ user, loading, login, register, logout }}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
};
